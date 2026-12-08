import { Router } from 'express';
import { get, run, audit } from '../db.js';
import {
  activateLicense,
  clearSessionCookie,
  currentUser,
  setSessionCookie,
  parseCookies,
} from '../auth.js';
import { createLicense, publicLicense } from '../licenses.js';

export default function authRoutes() {
  const router = Router();

  router.get('/me', (req, res) => {
    const ctx = currentUser(req);
    if (!ctx) return res.json({ user: null, license: null });
    return res.json({
      user: { id: ctx.user.id, name: ctx.user.name, role: ctx.user.role, created_at: ctx.user.created_at },
      license: publicLicense(ctx.license),
    });
  });

  router.post('/auth/activate', (req, res) => {
    const { key, name } = req.body || {};
    if (!key) return res.status(400).json({ error: 'Enter your license key to continue.' });
    const result = activateLicense(key, name);
    if (result.error) return res.status(400).json({ error: result.error });
    setSessionCookie(res, result.token);
    audit(result.user.id, 'license.activated', { plan: result.license.plan });
    return res.json({
      user: { id: result.user.id, name: result.user.name, role: result.user.role },
      license: result.license,
    });
  });

  router.post('/auth/trial', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const { key } = createLicense({
      plan: 'trial',
      note: `Self-service trial (${name || 'guest'})`,
      storeKey: true,
    });
    const result = activateLicense(key, name);
    if (result.error) return res.status(400).json({ error: result.error });
    setSessionCookie(res, result.token);
    audit(result.user.id, 'license.trial', { key: result.license.licenseId || null });
    return res.json({ user: result.user, license: result.license, trialKey: key });
  });

  router.post('/auth/logout', (req, res) => {
    const token = parseCookies(req).icb_session;
    if (token) run('DELETE FROM sessions WHERE token = ?', token);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  router.get('/license', (req, res) => {
    const ctx = currentUser(req);
    if (!ctx) return res.status(401).json({ error: 'Activate a license key to continue.' });
    const activations = get(
      'SELECT COUNT(*) AS total FROM activations WHERE license_id = ?',
      ctx.license?.id || ''
    );
    return res.json({
      license: publicLicense(ctx.license),
      activations: activations?.total || 0,
    });
  });

  return router;
}
