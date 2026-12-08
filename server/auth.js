import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { dbPath, get, run, id, now } from './db.js';
import { createLicense, licenseByKey, licenseState, publicLicense } from './licenses.js';

const SESSION_DAYS = 30;
const COOKIE = 'icb_session';

export function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

export function setSessionCookie(res, token) {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`
  );
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

const SESSION_DAYS = 30;

export function createSessionToken(user, license) {
  const token = crypto.randomBytes(32).toString('hex');
  run(
    'INSERT INTO sessions (token, user_id, license_id, created_at, expires_at) VALUES (?,?,?,?,?)',
    token,
    user.id,
    license ? license.id : null,
    now(),
    new Date(Date.now() + SESSION_DAYS * 86400000).toISOString()
  );
  return token;
}

export function currentUser(req) {
  const token = parseCookies(req)[COOKIE];
  if (!token) return null;
  const session = get('SELECT * FROM sessions WHERE token = ?', token);
  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) {
    run('DELETE FROM sessions WHERE token = ?', token);
    return null;
  }
  const user = get('SELECT * FROM users WHERE id = ?', session.user_id);
  if (!user) return null;
  const license = session.license_id
    ? get('SELECT * FROM license_keys WHERE id = ?', session.license_id)
    : null;
  return { user, license, session };
}

export function requireUser(req, res, next) {
  const ctx = currentUser(req);
  if (!ctx) return res.status(401).json({ error: 'Activate a license key to continue.' });
  req.ctx = ctx;
  next();
}

export function requireAdmin(req, res, next) {
  const ctx = currentUser(req);
  if (!ctx) return res.status(401).json({ error: 'Admin license key required.' });
  if (ctx.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only.' });
  req.ctx = ctx;
  next();
}

/** Resolve or create the customer bound to a license key. */
export function activateLicense(rawKey, name, label) {
  const license = licenseByKey(rawKey);
  if (!license) return { error: 'That license key was not found. Check the key and try again.' };

  const state = licenseState(license);
  if (state.status === 'revoked') return { error: 'This license key has been revoked.' };
  if (state.status === 'suspended') return { error: 'This license key is suspended. Contact support.' };
  if (state.status === 'expired') return { error: 'This license key has expired. Renew it to continue.' };
  if (license.activations_used >= license.activations_limit) {
    return {
      error: `This license has used all ${license.activations_limit} activation(s). Deactivate a device or upgrade the plan.`,
    };
  }

  let user = license.bound_user_id ? get('SELECT * FROM users WHERE id = ?', license.bound_user_id) : null;
  if (!user) {
    const userId = id();
    run(
      'INSERT INTO users (id, name, email, role, created_at) VALUES (?,?,?,?,?)',
      userId,
      name?.trim() || (license.plan === 'admin' ? 'Administrator' : 'ICEBACK Customer'),
      null,
      license.plan === 'admin' ? 'admin' : 'customer',
      now()
    );
    user = get('SELECT * FROM users WHERE id = ?', userId);
    run('UPDATE license_keys SET bound_user_id = ? WHERE id = ?', userId, license.id);
  }

  if (license.activations_used >= license.activations_limit) {
    return {
      error: `This license has used all ${license.activations_limit} activation(s). Free one from the License page or upgrade the plan.`,
    };
  }

  run(
    'INSERT INTO activations (id, license_id, user_id, label, created_at) VALUES (?,?,?,?,?)',
    id(),
    license.id,
    user.id,
    'Web session',
    now()
  );
  run(
    'UPDATE license_keys SET activations_used = activations_used + 1, last_activated_at = ? WHERE id = ?',
    now(),
    license.id
  );

  const fresh = get('SELECT * FROM license_keys WHERE id = ?', license.id);
  const token = createSessionToken(user, fresh);
  return { user, license: publicLicense(fresh), token };
}

/**
 * First run: mint the workshop administrator key. The key is written to the
 * app's own data folder (never to git, never to logs) so the owner can collect it.
 */
export function ensureAdminKey() {
  const existing = get("SELECT id FROM license_keys WHERE plan = 'admin' LIMIT 1");
  if (existing) return null;
  const { key } = createLicense({
    plan: 'admin',
    days: 3650,
    activations: 20,
    note: 'Workshop administrator key (generated on first run)',
    createdBy: 'system',
  });
  const dir = path.dirname(dbPath);
  try {
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'bootstrap-admin-key.txt');
    fs.writeFileSync(file, `${key}\n`, { mode: 0o600 });
    console.log(`[iceback] Workshop admin license created. Key file: ${file}`);
  } catch (err) {
    console.error('[iceback] Could not write admin key file:', err.message);
  }
  return key;
}
