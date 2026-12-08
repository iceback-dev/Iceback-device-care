import { Router } from 'express';
import { get, audit } from '../db.js';
import { requireUser } from '../auth.js';
import { compatibilityVerdict, listDrivers, listFirmware, listSoftware } from '../library.js';

const withCompatibility = (pkg, device) => ({ ...pkg, compatibility_check: compatibilityVerdict(pkg, device) });

export default function libraryRoutes() {
  const router = Router();

  router.get('/library/firmware', requireUser, (req, res) => {
    const device = req.query.device_id
      ? get('SELECT * FROM devices WHERE id = ? AND user_id = ?', String(req.query.device_id), req.ctx.user.id)
      : null;
    const manufacturer = String(req.query.manufacturer || '').toLowerCase();
    const model = String(req.query.model || '').toLowerCase();
    let rows = listFirmware().filter((row) => row.status === 'approved');
    if (manufacturer) rows = rows.filter((row) => row.manufacturer.toLowerCase() === manufacturer);
    if (model) rows = rows.filter((row) => row.model.toLowerCase().includes(model));
    res.json({
      firmware: rows.map((row) => withCompatibility(row, device)),
      device: device ? { id: device.id, brand: device.brand, model: device.model } : null,
      policy: 'ICEBACK links only to manufacturer-sourced packages. Nothing is installed automatically.',
    });
  });

  router.get('/library/drivers', requireUser, (req, res) => {
    const category = String(req.query.category || '').toLowerCase();
    const os = String(req.query.os || '').toLowerCase();
    let rows = listDrivers();
    if (category) rows = rows.filter((row) => row.category.toLowerCase() === category);
    if (os) rows = rows.filter((row) => String(row.os_support || '').toLowerCase().includes(os));
    res.json({
      drivers: rows,
      categories: [...new Set(listDrivers().map((row) => row.category))],
    });
  });

  router.get('/library/software', requireUser, (req, res) => {
    const platform = String(req.query.platform || '').toLowerCase();
    let rows = listSoftware();
    if (platform) rows = rows.filter((row) => row.platform === platform);
    res.json({
      software: rows.map((row) => ({ ...row, executable: Boolean(row.executable), verified: Boolean(row.verified) })),
      platforms: [...new Set(listSoftware().map((row) => row.platform))],
    });
  });

  /** Compatibility gate: an incompatible firmware choice is refused, never offered. */
  router.post('/library/firmware/:id/check', requireUser, (req, res) => {
    const pkg = get('SELECT * FROM firmware_packages WHERE id = ?', req.params.id);
    if (!pkg) return res.status(404).json({ error: 'Firmware package not found.' });
    if (pkg.status !== 'approved') return res.status(403).json({ error: 'This firmware package is not approved for customers yet.' });
    const device = req.body?.device_id
      ? get('SELECT * FROM devices WHERE id = ? AND user_id = ?', req.body.device_id, req.ctx.user.id)
      : null;
    const verdict = compatibilityVerdict(pkg, device);
    audit(req.ctx.user.id, 'firmware.check', { firmwareId: pkg.id, ok: verdict.ok });
    return res.status(verdict.ok ? 200 : 409).json({
      verdict,
      package: pkg,
      steps: verdict.ok
        ? [
            `Confirm the model code on the device matches ${pkg.compatibility || pkg.model}.`,
            `Open the official source: ${pkg.source_name}.`,
            'Download through the manufacturer tool only — never a mirror or third-party repack.',
            pkg.signature_status === 'verified-by-source'
              ? 'Verify the checksum the manufacturer publishes before installing.'
              : 'This manufacturer does not publish a public hash; install only through their official tool.',
            'Back up the device first. A failed flash can erase local data.',
          ]
        : [],
    });
  });

  return router;
}
