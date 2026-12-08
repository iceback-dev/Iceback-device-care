import { Router } from 'express';
import { all, get, run, id, now, audit } from '../db.js';
import { requireUser } from '../auth.js';

const publicDevice = (row) => ({
  id: row.id,
  label: row.label,
  category: row.category,
  brand: row.brand,
  model: row.model,
  os_version: row.os_version,
  imei: row.imei,
  status: row.status,
  tracking_consent: Boolean(row.tracking_consent),
  last_lat: row.last_lat,
  last_lng: row.last_lng,
  last_seen_at: row.last_seen_at,
  created_at: row.created_at,
});

export default function deviceRoutes() {
  const router = Router();

  router.get('/devices', requireUser, (req, res) => {
    const rows = all('SELECT * FROM devices WHERE user_id = ? ORDER BY created_at DESC', req.ctx.user.id);
    res.json({ devices: rows.map(publicDevice) });
  });

  router.post('/devices', requireUser, (req, res) => {
    const body = req.body || {};
    if (!body.label || !body.category) {
      return res.status(400).json({ error: 'A device name and category are required.' });
    }
    const deviceId = id();
    run(
      `INSERT INTO devices (id, user_id, label, category, brand, model, os_version, imei, status, tracking_consent, created_at)
       VALUES (?,?,?,?,?,?,?,?, 'active', ?, ?)`,
      deviceId,
      req.ctx.user.id,
      String(body.label).slice(0, 80),
      body.category,
      body.brand || null,
      body.model || null,
      body.os_version || null,
      body.imei ? String(body.imei).replace(/\D/g, '') : null,
      body.tracking_consent ? 1 : 0,
      now()
    );
    audit(req.ctx.user.id, 'device.register', { deviceId });
    res.status(201).json({ device: publicDevice(get('SELECT * FROM devices WHERE id = ?', deviceId)) });
  });

  router.patch('/devices/:id', requireUser, (req, res) => {
    const row = get('SELECT * FROM devices WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!row) return res.status(404).json({ error: 'Device not found.' });
    const body = req.body || {};
    run(
      `UPDATE devices SET label = ?, status = ?, tracking_consent = ? WHERE id = ? AND user_id = ?`,
      body.label ? String(body.label).slice(0, 80) : row.label,
      body.status || row.status,
      body.tracking_consent === undefined ? row.tracking_consent : body.tracking_consent ? 1 : 0,
      row.id,
      req.ctx.user.id
    );
    return res.json({ device: publicDevice(get('SELECT * FROM devices WHERE id = ?', row.id)) });
  });

  /** Consent-based check-in: the owner shares a location from their own browser. */
  router.post('/devices/:id/checkin', requireUser, (req, res) => {
    const row = get('SELECT * FROM devices WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!row) return res.status(404).json({ error: 'Device not found.' });
    if (!row.tracking_consent) {
      return res.status(403).json({ error: 'Enable location consent for this device before checking in.' });
    }
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ error: 'A valid latitude and longitude are required.' });
    }
    run('UPDATE devices SET last_lat = ?, last_lng = ?, last_seen_at = ? WHERE id = ?', lat, lng, now(), row.id);
    audit(req.ctx.user.id, 'device.checkin', { deviceId: row.id });
    return res.json({ device: publicDevice(get('SELECT * FROM devices WHERE id = ?', row.id)) });
  });

  router.delete('/devices/:id', requireUser, (req, res) => {
    const row = get('SELECT id FROM devices WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!row) return res.status(404).json({ error: 'Device not found.' });
    run('DELETE FROM devices WHERE id = ?', row.id);
    audit(req.ctx.user.id, 'device.delete', { deviceId: row.id });
    res.json({ ok: true });
  });

  return router;
}
