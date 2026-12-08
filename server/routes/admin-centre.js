import { Router } from 'express';
import { all, get, run, id, now, json, parse, audit } from '../db.js';
import { requireAdmin } from '../auth.js';
import { uploadLimit } from '../storage.js';
import { listDrivers, listFirmware, listSoftware } from '../library.js';

export default function adminCentreRoutes() {
  const router = Router();
  router.use(requireAdmin);

  router.get('/admin/centre/overview', (req, res) => {
    const count = (sql) => get(sql)?.c || 0;
    res.json({
      files: count('SELECT COUNT(*) AS c FROM user_files'),
      storage_bytes: get('SELECT COALESCE(SUM(size_bytes),0) AS c FROM user_files')?.c || 0,
      transfers: count('SELECT COUNT(*) AS c FROM file_transfers'),
      transfers_completed: count("SELECT COUNT(*) AS c FROM file_transfers WHERE status = 'completed'"),
      transfers_failed: count("SELECT COUNT(*) AS c FROM file_transfers WHERE status = 'failed'"),
      firmware: count('SELECT COUNT(*) AS c FROM firmware_packages'),
      firmware_pending: count("SELECT COUNT(*) AS c FROM firmware_packages WHERE status = 'pending'"),
      drivers: count('SELECT COUNT(*) AS c FROM driver_packages'),
      software: count('SELECT COUNT(*) AS c FROM software_packages'),
      backups: count('SELECT COUNT(*) AS c FROM backup_jobs'),
      bundles: count('SELECT COUNT(*) AS c FROM recovery_bundles'),
      security_alerts: count("SELECT COUNT(*) AS c FROM file_security_scans WHERE verdict IN ('warning','blocked')"),
      pin_requests: count("SELECT COUNT(*) AS c FROM pin_recovery_requests WHERE status = 'technician_requested'"),
      upload_limit_bytes: uploadLimit(),
    });
  });

  router.get('/admin/centre/files', (req, res) => {
    const rows = all(
      `SELECT f.id, f.name, f.ext, f.size_bytes, f.scan_status, f.kind, f.created_at, u.name AS user_name
       FROM user_files f LEFT JOIN users u ON u.id = f.user_id ORDER BY f.created_at DESC LIMIT 200`
    );
    res.json({ files: rows });
  });

  router.get('/admin/centre/security-alerts', (req, res) => {
    const rows = all(
      `SELECT s.*, f.name, u.name AS user_name FROM file_security_scans s
       LEFT JOIN user_files f ON f.id = s.file_id LEFT JOIN users u ON u.id = s.user_id
       WHERE s.verdict != 'clean' ORDER BY s.created_at DESC LIMIT 200`
    );
    res.json({
      alerts: rows.map((row) => ({ ...row, checks: parse(row.checks, []) })),
      antivirus_configured: Boolean(process.env.ICEBACK_AV_ENDPOINT),
    });
  });

  router.get('/admin/centre/transfers', (req, res) => {
    const rows = all(
      `SELECT t.*, u.name AS user_name FROM file_transfers t LEFT JOIN users u ON u.id = t.user_id
       ORDER BY t.created_at DESC LIMIT 200`
    );
    const byMethod = all('SELECT method, COUNT(*) AS total FROM file_transfers GROUP BY method');
    res.json({ transfers: rows, by_method: byMethod });
  });

  router.get('/admin/centre/firmware', (req, res) => {
    res.json({ firmware: listFirmware() });
  });

  router.post('/admin/centre/firmware', (req, res) => {
    const body = req.body || {};
    if (!body.manufacturer || !body.model || !body.version || !body.source_url) {
      return res.status(400).json({ error: 'Manufacturer, model, version and the official source URL are required.' });
    }
    if (!/^https:\/\//.test(body.source_url)) {
      return res.status(400).json({ error: 'Firmware sources must be an https manufacturer URL.' });
    }
    const packageId = id();
    run(
      `INSERT INTO firmware_packages (id, manufacturer, model, version, region, os, size_bytes, compatibility, source_name, source_url, signature_status, status, notes, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      packageId,
      String(body.manufacturer).slice(0, 60),
      String(body.model).slice(0, 80),
      String(body.version).slice(0, 60),
      body.region || null,
      body.os || null,
      Number(body.size_bytes) || null,
      body.compatibility || null,
      body.source_name || 'Manufacturer support',
      body.source_url,
      ['verified-by-source', 'not-provided', 'unverified'].includes(body.signature_status) ? body.signature_status : 'not-provided',
      'pending',
      body.notes || null,
      now()
    );
    audit(req.ctx.user.id, 'admin.firmware.add', { packageId });
    return res.status(201).json({ firmware: get('SELECT * FROM firmware_packages WHERE id = ?', packageId) });
  });

  router.post('/admin/centre/firmware/:id/status', (req, res) => {
    const status = String(req.body?.status || '');
    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ error: 'Status must be approved, rejected or pending.' });
    }
    const pkg = get('SELECT * FROM firmware_packages WHERE id = ?', req.params.id);
    if (!pkg) return res.status(404).json({ error: 'Firmware package not found.' });
    run('UPDATE firmware_packages SET status = ? WHERE id = ?', status, pkg.id);
    audit(req.ctx.user.id, 'admin.firmware.status', { firmwareId: pkg.id, status });
    return res.json({ firmware: get('SELECT * FROM firmware_packages WHERE id = ?', pkg.id) });
  });

  router.post('/admin/centre/drivers', (req, res) => {
    const body = req.body || {};
    if (!body.vendor || !body.name || !body.category || !body.source_url) {
      return res.status(400).json({ error: 'Vendor, name, category and official source URL are required.' });
    }
    if (!/^https:\/\//.test(body.source_url)) {
      return res.status(400).json({ error: 'Driver sources must be an https manufacturer URL.' });
    }
    const driverId = id();
    run(
      `INSERT INTO driver_packages (id, vendor, category, name, version, os_support, source_name, source_url, verified, notes, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      driverId,
      String(body.vendor).slice(0, 60),
      String(body.category).slice(0, 40),
      String(body.name).slice(0, 120),
      body.version || 'Latest',
      body.os_support || null,
      body.source_name || 'Manufacturer support',
      body.source_url,
      body.verified ? 1 : 0,
      body.notes || null,
      now()
    );
    audit(req.ctx.user.id, 'admin.driver.add', { driverId });
    return res.status(201).json({ driver: get('SELECT * FROM driver_packages WHERE id = ?', driverId) });
  });

  router.post('/admin/centre/software', (req, res) => {
    const body = req.body || {};
    if (!body.name || !body.vendor || !body.platform || !body.source_url) {
      return res.status(400).json({ error: 'Name, vendor, platform and official source URL are required.' });
    }
    if (!/^https:\/\//.test(body.source_url)) {
      return res.status(400).json({ error: 'Software sources must be an https manufacturer URL.' });
    }
    const softwareId = id();
    run(
      `INSERT INTO software_packages (id, name, vendor, platform, category, version, file_type, source_name, source_url, executable, verified, notes, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      softwareId,
      String(body.name).slice(0, 120),
      String(body.vendor).slice(0, 60),
      String(body.platform).slice(0, 20),
      String(body.category || 'Device utility').slice(0, 40),
      body.version || 'Latest',
      body.file_type || null,
      body.source_name || 'Manufacturer support',
      body.source_url,
      body.executable ? 1 : 0,
      body.verified ? 1 : 0,
      body.notes || null,
      now()
    );
    audit(req.ctx.user.id, 'admin.software.add', { softwareId });
    return res.status(201).json({ software: get('SELECT * FROM software_packages WHERE id = ?', softwareId) });
  });

  router.get('/admin/centre/software', (req, res) => {
    res.json({ software: listSoftware(), drivers: listDrivers() });
  });

  router.post('/admin/centre/limits', (req, res) => {
    const bytes = Number(req.body?.max_upload_bytes);
    if (!Number.isFinite(bytes) || bytes < 1024) {
      return res.status(400).json({ error: 'Upload limit must be at least 1 KB.' });
    }
    run(
      "INSERT INTO meta (key, value) VALUES ('max_upload_bytes', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      String(Math.min(bytes, 200 * 1024 * 1024))
    );
    audit(req.ctx.user.id, 'admin.limits', { max_upload_bytes: bytes });
    return res.json({ max_upload_bytes: uploadLimit() });
  });

  router.get('/admin/centre/bundles', (req, res) => {
    res.json({
      bundles: all(
        `SELECT b.*, u.name AS user_name FROM recovery_bundles b LEFT JOIN users u ON u.id = b.user_id
         ORDER BY b.created_at DESC LIMIT 200`
      ),
    });
  });

  router.get('/admin/centre/pin-requests', (req, res) => {
    res.json({
      requests: all(
        `SELECT p.*, u.name AS user_name FROM pin_recovery_requests p LEFT JOIN users u ON u.id = p.user_id
         ORDER BY p.created_at DESC LIMIT 200`
      ),
    });
  });

  return router;
}

export { json };
