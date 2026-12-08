import { Router } from 'express';
import { all, get, run, id, now, json, parse, audit, notify } from '../db.js';
import { requireUser } from '../auth.js';

/**
 * Screen PIN Recovery.
 * Only official, ownership-verified workflows are supported. ICEBACK never
 * claims an IMEI can reveal or replace a screen lock, and never bypasses one.
 */
const METHODS = {
  change_pin: {
    label: 'Change my existing screen PIN (device unlocked)',
    platforms: ['android', 'iphone'],
    requires_unlocked: true,
    data_loss: 'none',
    steps: [
      'You must be holding the unlocked device with the current PIN or passcode.',
      'Android: Settings > Security > Screen lock > enter the current PIN > choose a new one.',
      'iPhone: Settings > Face ID & Passcode (or Touch ID & Passcode) > Change Passcode > enter the current passcode.',
      'Write the new PIN somewhere safe. ICEBACK never sees or stores it.',
    ],
  },
  forgotten_android: {
    title: 'Forgotten Android PIN / pattern / password',
    platforms: ['android'],
    requires_unlocked: false,
    data_loss: 'device reset erases local data',
    steps: [
      'Official path: Google Find My Device (find.google.com) with your own Google account. "Secure device" can set a temporary screen lock on a device that is still signed in.',
      'If the device is offline, the manufacturer find service (Samsung Find, Xiaomi Cloud) may still reach it.',
      'If no account is signed in, the only supported route is a factory reset through the device recovery mode, which erases all local data.',
      'A reset phone still asks for the previous Google account (FRP). You must sign in with that account — ICEBACK cannot and will not bypass it.',
      'Carry proof of purchase to a manufacturer service centre if the account is unrecoverable.',
    ],
  },
  forgotten_iphone: {
    title: 'Forgotten iPhone passcode',
    platforms: ['iphone'],
    requires_unlocked: false,
    data_loss: 'full-device erase',
    steps: [
      'Official path: iCloud.com/find > Erase This Device, using the Apple Account that owns the iPhone. This erases the device and removes the passcode.',
      'Alternative: put the iPhone in recovery mode and restore it with Finder or the Apple Devices app, then set it up again.',
      'After an erase, Activation Lock still requires the Apple Account that owned the device. Only that owner can remove it.',
      'Apple cannot recover the passcode, and no tool can read it from the device. A backup made before the lock is the only way back to the data.',
      'Never use a third-party "unlock" service — it cannot work on a modern iPhone and risks the device and your account.',
    ],
  },
  technician_assistance: {
    title: 'Technician assistance (in person, with proof of ownership)',
    platforms: ['android', 'iphone'],
    requires_unlocked: false,
    data_loss: 'depends on the chosen path',
    steps: [
      'A technician can verify your ownership documents and guide the official reset or account recovery.',
      'The technician cannot read your PIN, and cannot bypass FRP or Activation Lock.',
      'Book through the repair marketplace; the request is tracked with a report you can keep.',
    ],
  },
  managed_device: {
    title: 'Managed device remote management (organisation-owned only)',
    platforms: ['android', 'iphone'],
    requires_unlocked: false,
    data_loss: 'organisation policy decides',
    steps: [
      'Only for devices already enrolled in your organisation\'s Android Enterprise or Apple MDM.',
      'The organisation admin uses the MDM console to reset the passcode or clear the device — the manufacturer-approved remote management path.',
      'This is not available for personally owned devices, and ICEBACK never performs it on your behalf.',
    ],
  },
};

export default function pinRoutes() {
  const router = Router();

  router.get('/pin/methods', requireUser, (req, res) => {
    const brand = String(req.query.brand || '').toLowerCase();
    const platform = brand.includes('apple') ? ['android', 'iphone'] : ['android', 'iphone'];
    res.json({
      methods: Object.entries(METHODS)
        .filter(([, meta]) => meta.platforms.some((p) => platform.includes(p)))
        .map(([code, meta]) => ({ code, ...meta })),
      policy: [
        'An IMEI cannot reveal or remotely replace a screen PIN — any service that claims this is false.',
        'ICEBACK never bypasses FRP, Activation Lock or account ownership.',
        'Changing a PIN is only possible on an unlocked device by its owner.',
        'A forgotten PIN is resolved through the official account recovery or a full reset that erases data.',
      ],
    });
  });

  router.get('/pin/requests', requireUser, (req, res) => {
    res.json({
      requests: all(
        'SELECT * FROM pin_recovery_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
        req.ctx.user.id
      ),
    });
  });

  router.post('/pin/requests', requireUser, (req, res) => {
    const body = req.body || {};
    const brand = String(body.brand || '').trim();
    const model = String(body.model || '').trim();
    const method = METHODS[body.method] ? body.method : null;
    if (!brand || !model) return res.status(400).json({ error: 'Choose the device manufacturer and model first.' });
    if (!method) return res.status(400).json({ error: 'Choose a supported recovery method.' });
    const lockType = ['pin', 'password', 'pattern', 'passcode'].includes(body.lock_type) ? body.lock_type : 'pin';
    if (METHODS[method].platforms.includes('iphone') && /iphone|ipad/i.test(model) === false && method === 'forgotten_iphone') {
      return res.status(400).json({ error: 'The iPhone passcode path needs an iPhone model.' });
    }

    const device = body.device_id
      ? get('SELECT * FROM devices WHERE id = ? AND user_id = ?', body.device_id, req.ctx.user.id)
      : null;

    const report = {
      brand,
      model,
      lock_type: lockType,
      method,
      method_title: METHODS[method].title,
      data_loss: METHODS[method].data_loss,
      steps: METHODS[method].steps,
      warnings: [
        'Never share your PIN, passcode or account password with anyone, including a technician.',
        'An IMEI cannot unlock a device or reveal its PIN.',
        'A factory reset erases local data; back up first if the device still starts.',
      ],
      generated_at: new Date().toISOString(),
    };

    const requestId = id();
    run(
      `INSERT INTO pin_recovery_requests (id, user_id, device_id, brand, model, method, lock_type, status, report, note, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      requestId,
      req.ctx.user.id,
      device ? device.id : null,
      brand.slice(0, 60),
      model.slice(0, 80),
      method,
      lockType,
      method === 'technician_assistance' ? 'technician_requested' : 'guidance',
      JSON.stringify(report),
      String(body.note || '').slice(0, 500) || null,
      now(),
      now()
    );
    audit(req.ctx.user.id, 'pin.request', { requestId, method });
    return res.status(201).json({ request: get('SELECT * FROM pin_recovery_requests WHERE id = ?', requestId), report });
  });

  router.post('/pin/requests/:id/status', requireUser, (req, res) => {
    const row = get('SELECT * FROM pin_recovery_requests WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!row) return res.status(404).json({ error: 'Recovery request not found.' });
    const status = ['guidance', 'technician_requested', 'in_progress', 'resolved', 'cancelled'].includes(req.body?.status)
      ? req.body.status
      : null;
    if (!status) return res.status(400).json({ error: 'Unsupported status.' });
    run('UPDATE pin_recovery_requests SET status = ?, updated_at = ? WHERE id = ?', status, now(), row.id);
    audit(req.ctx.user.id, 'pin.status', { requestId: row.id, status });
    return res.json({ request: get('SELECT * FROM pin_recovery_requests WHERE id = ?', row.id) });
  });

  return router;
}

export { METHODS };
