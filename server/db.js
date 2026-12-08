import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export const dbPath =
  process.env.ICEBACK_DB_PATH ||
  (process.env.VERCEL ? '/tmp/iceback.db' : path.join(process.cwd(), 'data', 'iceback.db'));

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  role TEXT NOT NULL DEFAULT 'customer',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS license_keys (
  id TEXT PRIMARY KEY,
  key_hash TEXT NOT NULL UNIQUE,
  key_last4 TEXT NOT NULL,
  plan TEXT NOT NULL,
  days INTEGER NOT NULL,
  activations_limit INTEGER NOT NULL DEFAULT 1,
  activations_used INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  expires_at TEXT,
  created_at TEXT NOT NULL,
  last_activated_at TEXT,
  note TEXT,
  bound_user_id TEXT,
  created_by TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  license_id TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activations (
  id TEXT PRIMARY KEY,
  license_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  label TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  label TEXT NOT NULL,
  category TEXT NOT NULL,
  brand TEXT,
  model TEXT,
  os_version TEXT,
  imei TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  tracking_consent INTEGER NOT NULL DEFAULT 0,
  last_lat REAL,
  last_lng REAL,
  last_seen_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS diagnostics (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_id TEXT,
  category TEXT NOT NULL,
  brand TEXT,
  model TEXT,
  os_version TEXT,
  problem_id TEXT NOT NULL,
  answers TEXT,
  result TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS update_plans (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  current_version TEXT,
  result TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS imei_checks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  imei TEXT NOT NULL,
  result TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS repairs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  technician_id TEXT,
  device_label TEXT NOT NULL,
  problem TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  quote_cents INTEGER,
  quote_note TEXT,
  progress_note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS technicians (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  city TEXT,
  phone TEXT,
  skills TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  rating REAL NOT NULL DEFAULT 0,
  jobs_done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL,
  author TEXT NOT NULL,
  role TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  plan TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  method TEXT NOT NULL,
  reference TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  license_id TEXT,
  created_at TEXT NOT NULL,
  verified_at TEXT
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT,
  action TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT
);

/* ---- File & Device Transfer Centre ---- */
CREATE TABLE IF NOT EXISTS file_folders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  parent_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_files (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  folder_id TEXT,
  name TEXT NOT NULL,
  ext TEXT,
  mime TEXT,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  sha256 TEXT,
  storage_path TEXT,
  kind TEXT NOT NULL DEFAULT 'upload',
  status TEXT NOT NULL DEFAULT 'ready',
  scan_status TEXT NOT NULL DEFAULT 'pending',
  scan_detail TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS file_download_tokens (
  token TEXT PRIMARY KEY,
  file_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS file_access_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  file_id TEXT,
  action TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS file_security_scans (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  file_id TEXT NOT NULL,
  verdict TEXT NOT NULL,
  checks TEXT,
  sha256 TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS file_transfers (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_id TEXT,
  direction TEXT NOT NULL,
  method TEXT NOT NULL,
  item_count INTEGER NOT NULL DEFAULT 0,
  total_bytes INTEGER NOT NULL DEFAULT 0,
  consent INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'awaiting_consent',
  instructions TEXT,
  failure_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS file_transfer_history (
  id TEXT PRIMARY KEY,
  transfer_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  event TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS firmware_packages (
  id TEXT PRIMARY KEY,
  manufacturer TEXT NOT NULL,
  model TEXT NOT NULL,
  version TEXT NOT NULL,
  region TEXT,
  os TEXT,
  size_bytes INTEGER,
  compatibility TEXT,
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  signature_status TEXT NOT NULL DEFAULT 'not-provided',
  status TEXT NOT NULL DEFAULT 'pending',
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS driver_packages (
  id TEXT PRIMARY KEY,
  vendor TEXT NOT NULL,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  version TEXT,
  os_support TEXT,
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  verified INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS software_packages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  vendor TEXT NOT NULL,
  platform TEXT NOT NULL,
  category TEXT NOT NULL,
  version TEXT,
  file_type TEXT,
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  executable INTEGER NOT NULL DEFAULT 0,
  verified INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS backup_jobs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_id TEXT,
  scope TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'planned',
  file_id TEXT,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  verified INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  created_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS restore_jobs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  backup_id TEXT NOT NULL,
  device_id TEXT,
  status TEXT NOT NULL DEFAULT 'planned',
  note TEXT,
  created_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS diagnostic_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_id TEXT,
  problem_id TEXT,
  name TEXT NOT NULL,
  content TEXT,
  sha256 TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recovery_bundles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_id TEXT,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  file_id TEXT,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  sha256 TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS network_diagnostics (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_id TEXT,
  issue TEXT NOT NULL,
  answers TEXT,
  report TEXT NOT NULL,
  consent INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pin_recovery_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_id TEXT,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  method TEXT NOT NULL,
  lock_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'guidance',
  report TEXT NOT NULL,
  technician_id TEXT,
  note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`);

// Keys issued directly to a customer are kept so that customer can see their
// own key again; bulk workshop keys stay hash-only.
try {
  db.exec('ALTER TABLE license_keys ADD COLUMN key_display TEXT');
} catch {
  /* column already present */
}

const clean = (params) => params.map((p) => (p === undefined ? null : p));

export function all(sql, ...params) {
  return db.prepare(sql).all(...clean(params));
}

export function get(sql, ...params) {
  return db.prepare(sql).get(...clean(params));
}

export function run(sql, ...params) {
  return db.prepare(sql).run(...clean(params));
}

export const now = () => new Date().toISOString();
export const id = () => crypto.randomUUID();

export function json(value) {
  return JSON.stringify(value ?? null);
}

export function parse(value, fallback = null) {
  if (value === null || value === undefined || value === '') return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function audit(actorId, action, detail) {
  run(
    'INSERT INTO audit_logs (id, actor_id, action, detail, created_at) VALUES (?,?,?,?,?)',
    id(),
    actorId || null,
    action,
    typeof detail === 'string' ? detail : JSON.stringify(detail ?? null),
    now()
  );
}

export function notify(userId, title, body) {
  run(
    'INSERT INTO notifications (id, user_id, title, body, read, created_at) VALUES (?,?,?,?,0,?)',
    id(),
    userId,
    title,
    body || null,
    now()
  );
}
