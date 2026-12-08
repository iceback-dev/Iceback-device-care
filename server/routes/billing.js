import { Router } from 'express';
import { all, get, run, id, now, notify, audit } from '../db.js';
import { requireUser } from '../auth.js';
import { PLANS, listActivations, publicLicense } from '../licenses.js';

const PAYMENT_METHODS = ['ecocash', 'onemoney', 'stripe', 'bank_transfer', 'cash'];

export default function billingRoutes() {
  const router = Router();

  router.get('/license', requireUser, (req, res) => {
    const license = req.ctx.license;
    res.json({
      license: publicLicense(license),
      activations: license ? listActivations(license.id) : [],
      plans: Object.values(PLANS).filter((plan) => plan.code !== 'admin'),
    });
  });

  router.post('/license/deactivate', requireUser, (req, res) => {
    const license = req.ctx.license;
    if (!license) return res.status(404).json({ error: 'No license on this session.' });
    const activation = get(
      'SELECT * FROM activations WHERE id = ? AND license_id = ?',
      String(req.body?.activation_id || ''),
      license.id
    );
    if (!activation) return res.status(404).json({ error: 'Activation not found.' });
    run('DELETE FROM activations WHERE id = ?', activation.id);
    run('UPDATE license_keys SET activations_used = MAX(0, activations_used - 1) WHERE id = ?', license.id);
    audit(req.ctx.user.id, 'license.deactivate', { activationId: activation.id });
    return res.json({ license: publicLicense(get('SELECT * FROM license_keys WHERE id = ?', license.id)) });
  });

  router.post('/payments/request', requireUser, (req, res) => {
    const { plan, method, reference } = req.body || {};
    const planDef = PLANS[plan];
    if (!planDef || plan === 'admin') {
      return res.status(400).json({ error: 'Choose a subscription plan.' });
    }
    if (!PAYMENT_METHODS.includes(method)) {
      return res.status(400).json({ error: 'Choose a payment method.' });
    }
    const paymentId = id();
    run(
      `INSERT INTO payments (id, user_id, plan, amount_cents, currency, method, reference, status, created_at)
       VALUES (?,?,?,?,'USD',?,?, 'pending', ?)`,
      paymentId,
      req.ctx.user.id,
      plan,
      planDef.price_cents,
      method,
      String(reference || '').slice(0, 120) || null,
      now()
    );
    const admins = all("SELECT id FROM users WHERE role = 'admin'");
    for (const admin of admins) {
      notify(
        admin.id,
        'New payment awaiting verification',
        `${req.ctx.user.name} submitted ${planDef.name} via ${method}. Reference: ${reference || 'none'}.`
      );
    }
    audit(req.ctx.user.id, 'payment.request', { plan, method, amount: planDef.price_cents });
    return res.status(201).json({ payment: get('SELECT * FROM payments WHERE id = ?', paymentId) });
  });

  router.get('/payments', requireUser, (req, res) => {
    const rows =
      req.ctx.user.role === 'admin'
        ? all('SELECT * FROM payments ORDER BY created_at DESC LIMIT 100')
        : all('SELECT * FROM payments WHERE user_id = ? ORDER BY created_at DESC', req.ctx.user.id);
    res.json({ payments: rows });
  });

  return router;
}
