import { Router } from 'express';
import { all, get, run, id, now, audit } from '../db.js';
import { requireUser } from '../auth.js';

const METHODS = {
  android_usb: {
    label: 'Android USB (authorized companion app)',
    platforms: ['android'],
    steps: [
      'Connect the phone with a data-capable USB cable and unlock it yourself.',
      'Approve the "Allow access to device data" / file transfer prompt on the phone.',
      'The ICEBACK companion app (or MTP in Windows Explorer) exposes Internal storage and SD card.',
      'Copy the prepared files into the folder you choose. Nothing is written until you confirm on the phone.',
    ],
  },
  android_wireless: {
    label: 'Android wireless (supported wireless transfer)',
    platforms: ['android'],
    steps: [
      'Both devices must be on the same Wi-Fi network.',
      'Use the manufacturer or companion app wireless transfer feature (for example Smart Switch wireless transfer).',
      'Confirm the pairing code on the phone.',
      'ICEBACK prepares the file list; the phone still authorises every write.',
    ],
  },
  android_adb: {
    label: 'Android ADB (developer option, USB debugging)',
    platforms: ['android'],
    steps: [
      'Enable Developer options and USB debugging yourself.',
      'Accept the RSA fingerprint prompt on the phone.',
      'Run the adb commands from the transfer script on your computer.',
      'Disable USB debugging again when finished.',
    ],
  },
  ios_usb: {
    label: 'iPhone / iPad (Finder or Apple Devices app)',
    platforms: ['iphone'],
    steps: [
      'Connect the iPhone with a cable and tap "Trust" — the passcode is entered on the phone only.',
      'Open Finder (macOS) or the Apple Devices app (Windows).',
      'Use the Files tab of an app that supports file sharing, or the Photos section.',
      'iOS only allows access to app-shared documents; system files are not transferable.',
    ],
  },
  mac_usb: {
    label: 'macOS (Finder / shared folder)',
    platforms: ['macbook'],
    steps: [
      'Mount the target volume or connect the external drive.',
      'Copy the prepared files to the destination folder.',
      'Eject the volume before disconnecting.',
    ],
  },
  windows_usb: {
    label: 'Windows (MTP / Explorer)',
    platforms: ['windows'],
    steps: [
      'Connect the phone or drive with a data cable.',
      'Open File Explorer and select the device.',
      'Copy the prepared files to the chosen folder.',
      'Safely remove the device when the copy completes.',
    ],
  },
};

const transferPublic = (row) => ({
  id: row.id,
  device_id: row.device_id,
  direction: row.direction,
  method: row.method,
  method_label: METHODS[row.method]?.label || row.method,
  item_count: row.item_count,
  total_bytes: row.total_bytes,
  consent: Boolean(row.consent),
  status: row.status,
  instructions: row.instructions,
  failure_reason: row.failure_reason,
  created_at: row.created_at,
  updated_at: row.updated_at,
});

function addHistory(transferId, userId, event, detail) {
  run(
    'INSERT INTO file_transfer_history (id, transfer_id, user_id, event, detail, created_at) VALUES (?,?,?,?,?,?)',
    id(),
    transferId,
    userId,
    event,
    detail || null,
    now()
  );
}

export default function transferRoutes() {
  const router = Router();

  router.get('/transfers/methods', requireUser, (req, res) => {
    res.json({
      methods: Object.entries(METHODS).map(([code, meta]) => ({ code, label: meta.label, platforms: meta.platforms })),
    });
  });

  router.get('/transfers', requireUser, (req, res) => {
    const rows = all('SELECT * FROM file_transfers WHERE user_id = ? ORDER BY created_at DESC LIMIT 100', req.ctx.user.id);
    const history = all(
      'SELECT * FROM file_transfer_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 200',
      req.ctx.user.id
    );
    const stats = {
      total: rows.length,
      completed: rows.filter((row) => row.status === 'completed').length,
      failed: rows.filter((row) => row.status === 'failed').length,
      awaiting_consent: rows.filter((row) => row.status === 'awaiting_consent').length,
      bytes: rows.reduce((sum, row) => sum + (row.total_bytes || 0), 0),
    };
    res.json({ transfers: rows.map(transferPublic), history, stats });
  });

  router.post('/transfers', requireUser, (req, res) => {
    const body = req.body || {};
    const method = METHODS[body.method];
    if (!method) return res.status(400).json({ error: 'Choose a supported transfer method.' });
    const direction = body.direction === 'import' ? 'import' : 'export';
    const device = body.device_id
      ? get('SELECT * FROM devices WHERE id = ? AND user_id = ?', body.device_id, req.ctx.user.id)
      : null;
    if (body.device_id && !device) return res.status(404).json({ error: 'Device not found on your account.' });
    if (device && !method.platforms.includes(device.category)) {
      return res.status(400).json({ error: `${method.label} does not apply to ${device.category}.` });
    }

    const fileIds = Array.isArray(body.file_ids) ? body.file_ids.slice(0, 100) : [];
    const files = fileIds
      .map((fileId) => get('SELECT * FROM user_files WHERE id = ? AND user_id = ?', fileId, req.ctx.user.id))
      .filter(Boolean);

    if (direction === 'export' && files.length === 0) {
      return res.status(400).json({ error: 'Select at least one file to send to the device.' });
    }

    const transferId = id();
    const instructions = [
      ...method.steps.map((step, index) => `${index + 1}. ${step}`),
      direction === 'import'
        ? 'When the phone shows the files, download them and upload them here to keep a copy.'
        : `Files prepared: ${files.map((file) => file.name).join(', ') || 'none'}.`,
      'ICEBACK never performs the device write itself; the phone or computer authorises every transfer.',
    ].join('\n');

    run(
      `INSERT INTO file_transfers (id, user_id, device_id, direction, method, item_count, total_bytes, consent, status, instructions, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,0,'awaiting_consent',?,?,?)`,
      transferId,
      req.ctx.user.id,
      device ? device.id : null,
      direction,
      body.method,
      files.length,
      files.reduce((sum, file) => sum + (file.size_bytes || 0), 0),
      instructions,
      now(),
      now()
    );
    addHistory(transferId, req.ctx.user.id, 'created', `${direction} via ${method.label}`);
    audit(req.ctx.user.id, 'transfer.create', { transferId, direction, method: body.method });

    return res.status(201).json({ transfer: transferPublic(get('SELECT * FROM file_transfers WHERE id = ?', transferId)) });
  });

  /** Every transfer needs explicit customer approval before anything is prepared for the device. */
  router.post('/transfers/:id/consent', requireUser, (req, res) => {
    const row = get('SELECT * FROM file_transfers WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!row) return res.status(404).json({ error: 'Transfer not found.' });
    if (row.status !== 'awaiting_consent') {
      return res.status(409).json({ error: `This transfer is already ${row.status}.` });
    }
    if (req.body?.approve === false) {
      run("UPDATE file_transfers SET status = 'declined', updated_at = ? WHERE id = ?", now(), row.id);
      addHistory(row.id, req.ctx.user.id, 'declined', 'Customer declined the transfer.');
      return res.json({ transfer: transferPublic(get('SELECT * FROM file_transfers WHERE id = ?', row.id)) });
    }
    run("UPDATE file_transfers SET consent = 1, status = 'ready', updated_at = ? WHERE id = ?", now(), row.id);
    addHistory(row.id, req.ctx.user.id, 'consented', 'Customer approved the transfer.');
    return res.json({ transfer: transferPublic(get('SELECT * FROM file_transfers WHERE id = ?', row.id)) });
  });

  /** The customer reports the real outcome after running it on their own device. */
  router.post('/transfers/:id/result', requireUser, (req, res) => {
    const row = get('SELECT * FROM file_transfers WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!row) return res.status(404).json({ error: 'Transfer not found.' });
    if (row.status !== 'ready') return res.status(409).json({ error: 'Approve the transfer before reporting a result.' });
    const success = req.body?.success !== false;
    const reason = success ? null : String(req.body?.reason || 'Transfer failed on the device.').slice(0, 400);
    run(
      'UPDATE file_transfers SET status = ?, failure_reason = ?, updated_at = ? WHERE id = ?',
      success ? 'completed' : 'failed',
      reason,
      now(),
      row.id
    );
    addHistory(row.id, req.ctx.user.id, success ? 'completed' : 'failed', reason || 'Transfer completed on the device.');
    return res.json({ transfer: transferPublic(get('SELECT * FROM file_transfers WHERE id = ?', row.id)) });
  });

  return router;
}

export { METHODS };
