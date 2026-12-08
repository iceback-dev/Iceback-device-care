import { Router } from 'express';
import { all, get, run, id, now, notify, audit } from '../db.js';
import { requireUser } from '../auth.js';

const REPAIR_STATUSES = ['requested', 'quoted', 'accepted', 'in_progress', 'completed', 'cancelled'];

function technicianFor(userId) {
  return get("SELECT * FROM technicians WHERE user_id = ? AND status = 'approved'", userId);
}

export default function repairRoutes() {
  const router = Router();

  router.get('/repairs', requireUser, (req, res) => {
    const { user } = req.ctx;
    let rows;
    if (user.role === 'admin') {
      rows = all('SELECT * FROM repairs ORDER BY created_at DESC LIMIT 100');
    } else {
      const tech = technicianFor(user.id);
      rows = tech
        ? all(
            'SELECT * FROM repairs WHERE user_id = ? OR technician_id = ? ORDER BY created_at DESC LIMIT 100',
            user.id,
            tech.id
          )
        : all('SELECT * FROM repairs WHERE user_id = ? ORDER BY created_at DESC LIMIT 100', user.id);
    }
    res.json({ repairs: rows });
  });

  router.post('/repairs', requireUser, (req, res) => {
    const body = req.body || {};
    if (!body.device_label || !body.problem) {
      return res.status(400).json({ error: 'Describe the device and the problem so a technician can quote.' });
    }
    const repairId = id();
    run(
      `INSERT INTO repairs (id, user_id, device_label, problem, status, created_at, updated_at)
       VALUES (?,?,?,?, 'requested', ?, ?)`,
      repairId,
      req.ctx.user.id,
      String(body.device_label).slice(0, 120),
      String(body.problem).slice(0, 2000),
      now(),
      now()
    );
    audit(req.ctx.user.id, 'repair.create', { repairId });
    res.status(201).json({ repair: get('SELECT * FROM repairs WHERE id = ?', repairId) });
  });

  router.post('/repairs/:id/quote', requireUser, (req, res) => {
    const tech = technicianFor(req.ctx.user.id);
    const repair = get('SELECT * FROM repairs WHERE id = ?', req.params.id);
    if (!repair) return res.status(404).json({ error: 'Repair request not found.' });
    if (!tech && req.ctx.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only approved technicians can quote on repairs.' });
    }
    const amount = Number(req.body?.amount_cents);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Enter the quote amount in cents, for example 2500 for $25.00.' });
    }
    run(
      "UPDATE repairs SET status = 'quoted', quote_cents = ?, quote_note = ?, technician_id = ?, updated_at = ? WHERE id = ?",
      Math.round(amount),
      String(req.body?.note || '').slice(0, 500),
      tech ? tech.id : repair.technician_id,
      now(),
      repair.id
    );
    notify(repair.user_id, 'New quote on your repair', `A technician quoted ${(amount / 100).toFixed(2)} USD. Open My Repairs to review.`);
    audit(req.ctx.user.id, 'repair.quote', { repairId: repair.id, amount });
    return res.json({ repair: get('SELECT * FROM repairs WHERE id = ?', repair.id) });
  });

  router.post('/repairs/:id/status', requireUser, (req, res) => {
    const repair = get('SELECT * FROM repairs WHERE id = ?', req.params.id);
    if (!repair) return res.status(404).json({ error: 'Repair request not found.' });
    const tech = technicianFor(req.ctx.user.id);
    const isOwner = repair.user_id === req.ctx.user.id;
    const isTech = tech && repair.technician_id === tech.id;
    if (!isOwner && !tech && req.ctx.user.role !== 'admin') {
      return res.status(403).json({ error: 'You cannot update this repair.' });
    }
    const status = String(req.body?.status || '');
    if (!REPAIR_STATUSES.includes(status)) {
      return res.status(400).json({ error: `Status must be one of: ${REPAIR_STATUSES.join(', ')}.` });
    }
    if (repair.user_id === req.ctx.user.id && !['accepted', 'cancelled'].includes(status)) {
      return res.status(403).json({ error: 'Customers can accept or cancel a repair; progress is set by the technician.' });
    }
    run(
      'UPDATE repairs SET status = ?, progress_note = ?, updated_at = ? WHERE id = ?',
      status,
      req.body?.note ? String(req.body.note).slice(0, 1000) : repair.progress_note,
      now(),
      repair.id
    );
    notify(repair.user_id, 'Repair status updated', `Your repair is now: ${status.replace('_', ' ')}.`);
    audit(req.ctx.user.id, 'repair.status', { repairId: repair.id, status });
    return res.json({ repair: get('SELECT * FROM repairs WHERE id = ?', repair.id) });
  });

  router.post('/technicians/apply', requireUser, (req, res) => {
    const body = req.body || {};
    if (!body.name || !body.skills) {
      return res.status(400).json({ error: 'Your name and the device types you repair are required.' });
    }
    const existing = get('SELECT * FROM technicians WHERE user_id = ?', req.ctx.user.id);
    if (existing) {
      return res.status(409).json({ error: `You already have a technician application (${existing.status}).` });
    }
    const techId = id();
    run(
      `INSERT INTO technicians (id, user_id, name, city, phone, skills, status, rating, jobs_done, created_at)
       VALUES (?,?,?,?,?,?, 'pending', 0, 0, ?)`,
      techId,
      req.ctx.user.id,
      String(body.name).slice(0, 80),
      String(body.city || '').slice(0, 80),
      String(body.phone || '').slice(0, 40),
      String(body.skills).slice(0, 500),
      now()
    );
    audit(req.ctx.user.id, 'technician.apply', { technicianId: techId });
    res.status(201).json({ technician: get('SELECT * FROM technicians WHERE id = ?', techId) });
  });

  router.get('/technicians/me', requireUser, (req, res) => {
    res.json({ technician: get('SELECT * FROM technicians WHERE user_id = ?', req.ctx.user.id) || null });
  });

  return router;
}

