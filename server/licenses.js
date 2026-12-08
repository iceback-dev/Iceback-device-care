import crypto from 'node:crypto';
import { get, all, run, id, now, audit } from './db.js';

export const PLANS = {
  trial: {
    code: 'trial',
    name: 'Trial',
    price_cents: 0,
    days: 3,
    activations: 1,
    blurb: '3 days, 1 device. Full AutoFix diagnostics and reports.',
  },
  pro_monthly: {
    code: 'pro_monthly',
    name: 'Pro Monthly',
    price_cents: 900,
    days: 30,
    activations: 3,
    blurb: 'All centres, unlimited AutoFix packages, 3 devices.',
  },
  pro_yearly: {
    code: 'pro_yearly',
    name: 'Pro Yearly',
    price_cents: 8900,
    days: 365,
    activations: 5,
    blurb: 'Best value. 5 devices, priority queue, all future tools.',
  },
  one_time: {
    code: 'one_time',
    name: 'Workshop One-Time',
    price_cents: 14900,
    days: 3650,
    activations: 10,
    blurb: '10 devices, 10 years. For repair shops and technicians.',
  },
  admin: {
    code: 'admin',
    name: 'Administrator',
    price_cents: null,
    days: 3650,
    activations: 99,
    blurb: 'Internal operator licence. Issues and manages all keys.',
  },
};

export const PLAN_LIST = Object.values(PLANS).filter((p) => p.code !== 'admin');

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeKey(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function hashKey(raw) {
  return crypto.createHash('sha256').update(normalizeKey(raw)).digest('hex');
}

function randomGroup(len = 4) {
  let out = '';
  const bytes = crypto.randomBytes(len);
  for (let i = 0; i < len; i += 1) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

export function formatKey() {
  return `ICB-${randomGroup()}-${randomGroup()}-${randomGroup()}-${randomGroup()}`;
}

export function createLicense({ plan = 'trial', days, activations, note, createdBy, bindUserId, storeKey } = {}) {
  const planDef = PLANS[plan] || PLANS.trial;
  const durationDays = Number(days || planDef.days);
  const limit = Number(activations || planDef.activations);
  let key = formatKey();
  let hash = hashKey(key);
  while (get('SELECT id FROM license_keys WHERE key_hash = ?', hash)) {
    key = formatKey();
    hash = hashKey(key);
  }
  const createdAt = now();
  const expiresAt = new Date(Date.now() + durationDays * 86400000).toISOString();
  const licenseId = id();
  run(
    `INSERT INTO license_keys
      (id, key_hash, key_last4, plan, days, activations_limit, activations_used, status, expires_at, created_at, note, bound_user_id, created_by, key_display)
     VALUES (?,?,?,?,?,?,0,'active',?,?,?,?,?,?)`,
    licenseId,
    hash,
    key.slice(-4),
    plan,
    durationDays,
    limit,
    expiresAt,
    createdAt,
    note || null,
    bindUserId || null,
    createdBy || null,
    storeKey ? key : null
  );
  audit(createdBy || null, 'license.created', { licenseId, plan, days: durationDays, activations: limit });
  return { key, license: getLicense(licenseId) };
}

export function getLicense(licenseId) {
  return get('SELECT * FROM license_keys WHERE id = ?', licenseId);
}

export function licenseByKey(raw) {
  return get('SELECT * FROM license_keys WHERE key_hash = ?', hashKey(raw));
}

export function licenseState(row) {
  if (!row) return { status: 'missing', days_left: 0 };
  if (row.status === 'revoked') return { status: 'revoked', days_left: 0 };
  if (row.status === 'suspended') return { status: 'suspended', days_left: 0 };
  const msLeft = new Date(row.expires_at).getTime() - Date.now();
  const daysLeft = Math.max(0, Math.ceil(msLeft / 86400000));
  return { status: msLeft <= 0 ? 'expired' : 'active', days_left: daysLeft };
}

export function publicLicense(row) {
  if (!row) return null;
  const state = licenseState(row);
  return {
    id: row.id,
    key: row.key_display || null,
    plan: row.plan,
    plan_name: PLANS[row.plan]?.name || row.plan,
    last4: row.key_last4,
    masked_key: `ICB-****-****-****-${row.key_last4}`,
    status: state.status,
    days_left: state.days_left,
    expires_at: row.expires_at,
    activations_limit: row.activations_limit,
    activations_used: row.activations_used,
    created_at: row.created_at,
    bound_user_id: row.bound_user_id,
    note: row.note,
  };
}

export function listActivations(licenseId) {
  return all(
    'SELECT id, label, created_at FROM activations WHERE license_id = ? ORDER BY created_at DESC',
    licenseId
  );
}
