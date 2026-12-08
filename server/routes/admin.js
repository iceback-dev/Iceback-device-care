import { Router } from 'express';
import { all, get, run, now, notify, audit } from '../db.js';
import { requireAdmin } from '../auth.js';
import { createLicense as makeLicense, publicLicense } from '../licenses.js';

export default function adminRoutes() {
  const router = Router();
  router.use(requireAdmin);

  router.get('/admin/stats', (req, res) => {
    const count = (sql) => get(sql)?.c || 0;
    res.json({
      customers: count("SELECT COUNT(*) AS c FROM users WHERE role = 'customer'"),
      licenses: count('SELECT COUNT(*) AS c FROM license_keys'),
      active_licenses: count("SELECT COUNT(*) AS c FROM license_keys WHERE status = 'active' AND expires_at > datetime('now')"),
      diagnostics: count('SELECT COUNT(*) AS c FROM diagnostics'),
      repairs: count('SELECT COUNT(*) AS c FROM repairs'),
      open_repairs: count("SELECT COUNT(*) AS c FROM repairs WHERE status NOT IN ('completed','cancelled')"),
      technicians: count("SELECT COUNT(*) AS c FROM technicians WHERE status = 'approved'"),
      pending_technicians: count("SELECT COUNT(*) AS c FROM technicians WHERE status = 'pending'"),
      pending_payments: count("SELECT COUNT(*) AS c FROM payments WHERE status = 'pending'"),
      revenue_cents: get("SELECT COALESCE(SUM(amount_cents),0) AS c FROM payments WHERE status = 'verified'")?.c || 0,
      open_tickets: count("SELECT COUNT(*) AS c FROM tickets WHERE status != 'closed'"),
    });
  });

  router.get('/admin/licenses', (req, res) => {
    const rows = all('SELECT * FROM license_keys ORDER BY created_at DESC LIMIT 200');
    res.json({ licenses: rows.map(publicLicense) });
  });

  router.post('/admin/licenses', (req, res) => {
    const { plan, days, activations, note, storeKey } = req.body || {};
    if (!plan) return res.status(400).json({ error: 'Choose a plan for the new key.' });
    const created = makeLicense({
      plan,
      days,
      activations,
      note,
      createdBy: req.ctx.user.id,
      storeKey: Boolean(storeKey),
    });
    return res.status(201).json({ key: created.key, license: created.license });
  });

  router.post('/admin/licenses/:id/status', (req, res) => {
    const status = String(req.body?.status || '');
    if (!['active', 'suspended', 'revoked'].includes(status)) {
      return res.status(400).json({ error: 'Status must be active, suspended or revoked.' });
    }
    const license = get('SELECT * FROM license_keys WHERE id = ?', req.params.id);
    if (!license) return res.status(404).json({ error: 'License not found.' });
    run('UPDATE license_keys SET status = ? WHERE id = ?', status, license.id);
    if (status !== 'active' && license.bound_user_id) {
      notify(license.bound_user_id, 'License status changed', `Your license is now ${status}. Contact support if this is unexpected.`);
    }
    audit(req.ctx.user.id, 'license.status', { licenseId: license.id, status });
    return res.json({ license: publicLicense(get('SELECT * FROM license_keys WHERE id = ?', license.id)) });
  });

  router.get('/admin/users', (req, res) => {
    const rows = all(
      `SELECT u.id, u.name, u.role, u.created_at,
        (SELECT COUNT(*) FROM license_keys l WHERE l.bound_user_id = u.id) AS licenses
       FROM users u ORDER BY u.created_at DESC LIMIT 200`
    );
    res.json({ users: rows });
  });

  router.get('/admin/payments', (req, res) => {
    const rows = all(
      `SELECT p.*, u.name AS user_name FROM payments p LEFT JOIN users u ON u.id = p.user_id
       ORDER BY p.created_at DESC LIMIT 200`
    );
    res.json({ payments: rows });
  });

  router.post('/admin/payments/:id/verify', (req, res) => {
    const payment = get('SELECT * FROM payments WHERE id = ?', req.params.id);
    if (!payment) return res.status(404).json({ error: 'Payment not found.' });
    if (payment.status !== 'pending') {
      return res.status(409).json({ error: `This payment is already ${payment.status}.` });
    }
    const approve = req.body?.approve !== false;

    if (!approve) {
      run("UPDATE payments SET status = 'rejected', verified_at = ? WHERE id = ?", now(), payment.id);
      notify(payment.user_id, 'Payment could not be verified', 'Contact support with your payment reference.');
      audit(req.ctx.user.id, 'payment.reject', { paymentId: payment.id });
      return res.json({ payment: get('SELECT * FROM payments WHERE id = ?', payment.id) });
    }

    const created = makeLicense({
      plan: payment.plan,
      note: `Purchased via ${payment.method} (${payment.reference || 'no reference'})`,
      createdBy: req.ctx.user.id,
      bindUserId: payment.user_id,
      storeKey: true,
    });
    run(
      "UPDATE payments SET status = 'verified', license_id = ?, verified_at = ? WHERE id = ?",
      created.license.id,
      now(),
      payment.id
    );
    notify(
      payment.user_id,
      'Payment verified — your license key is ready',
      `Key: ${created.key}. Open the License page to see your plan and devices.`
    );
    audit(req.ctx.user.id, 'payment.verify', { paymentId: payment.id, licenseId: created.license.id });
    return res.json({
      payment: get('SELECT * FROM payments WHERE id = ?', payment.id),
      license: created.license,
      key: created.key,
    });
  });

  router.get('/admin/technicians', (req, res) => {
    const rows = all(
      `SELECT t.*, u.name AS account_name FROM technicians t LEFT JOIN users u ON u.id = t.user_id
       ORDER BY t.created_at DESC LIMIT 200`
    );
    res.json({ technicians: rows });
  });

  router.post('/admin/technicians/:id/status', (req, res) => {
    const status = String(req.body?.status || '');
    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ error: 'Status must be approved, rejected or pending.' });
    }
    const tech = get('SELECT * FROM technicians WHERE id = ?', req.params.id);
    if (!tech) return res.status(404).json({ error: 'Technician not found.' });
    run('UPDATE technicians SET status = ? WHERE id = ?', status, tech.id);
    notify(tech.user_id, 'Technician application updated', `Your application is now ${status}.`);
    audit(req.ctx.user.id, 'technician.status', { technicianId: tech.id, status });
    return res.json({ technician: get('SELECT * FROM technicians WHERE id = ?', tech.id) });
  });

  router.get('/admin/repairs', (req, res) => {
    res.json({ repairs: all('SELECT * FROM repairs ORDER BY created_at DESC LIMIT 200') });
  });

  router.get('/admin/audit', (req, res) => {
    res.json({ logs: all('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200') });
  });

  return router;
}
