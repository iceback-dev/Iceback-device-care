import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { dbPath, get } from './db.js';

/**
 * Private file storage for the File & Device Transfer Centre.
 * Files live outside the served bundle and are only reachable through an
 * authenticated download route or a short-lived signed token.
 */
export const storageRoot = process.env.ICEBACK_STORAGE_DIR || path.join(path.dirname(dbPath), 'storage');

export const MAX_UPLOAD_BYTES = Number(process.env.ICEBACK_MAX_UPLOAD_BYTES || 25 * 1024 * 1024);

/** Administrators can lower the limit from the admin dashboard; the env value is the ceiling. */
export function uploadLimit() {
  const row = get("SELECT value FROM meta WHERE key = 'max_upload_bytes'");
  const configured = Number(row?.value);
  if (Number.isFinite(configured) && configured > 0) return Math.min(configured, MAX_UPLOAD_BYTES);
  return MAX_UPLOAD_BYTES;
}

export const ALLOWED_EXTENSIONS = {
  pdf: { mime: 'application/pdf', label: 'PDF document' },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', label: 'Word document' },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', label: 'Excel workbook' },
  txt: { mime: 'text/plain', label: 'Text file' },
  log: { mime: 'text/plain', label: 'Diagnostic log' },
  csv: { mime: 'text/csv', label: 'CSV data' },
  jpg: { mime: 'image/jpeg', label: 'JPEG image' },
  jpeg: { mime: 'image/jpeg', label: 'JPEG image' },
  png: { mime: 'image/png', label: 'PNG image' },
  zip: { mime: 'application/zip', label: 'ZIP archive' },
  tar: { mime: 'application/x-tar', label: 'TAR archive' },
  md5: { mime: 'text/plain', label: 'Checksum file' },
  json: { mime: 'application/json', label: 'JSON report' },
  bin: { mime: 'application/octet-stream', label: 'Firmware package (manufacturer supplied)' },
  img: { mime: 'application/octet-stream', label: 'Disk image (manufacturer supplied)' },
  odin: { mime: 'application/octet-stream', label: 'Samsung ODIN package (manufacturer supplied)' },
  kdz: { mime: 'application/octet-stream', label: 'LG KDZ firmware (manufacturer supplied)' },
  ofp: { mime: 'application/octet-stream', label: 'OPPO/Realme OFP firmware (manufacturer supplied)' },
  tft: { mime: 'application/octet-stream', label: 'Sony TFT firmware (manufacturer supplied)' },
};

const EXECUTABLE_EXTENSIONS = new Set(['exe', 'msi', 'apk', 'bat', 'cmd', 'sh', 'ps1', 'dmg', 'pkg', 'jar', 'scr', 'com']);
const SUSPICIOUS_NAMES = [/^\./, /(^|[/\\])\.\.([/\\]|$)/, /[<>:"|?*\u0000]/, /(autorun|setup)\.(inf|bat|cmd|exe)$/i];

export function extOf(name) {
  const parts = String(name || '').split('.');
  return parts.length > 1 ? parts.pop().toLowerCase() : '';
}

export function safeFileName(name) {
  const base = path.basename(String(name || 'file')).replace(/[^\w.\- ]+/g, '_').trim();
  return base.slice(0, 120) || 'file';
}

export function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/** Sniff the real type from the first bytes so a renamed executable cannot pass as a PDF. */
export function sniffType(buffer) {
  const head = buffer.subarray(0, 8);
  if (head.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  if (head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04) return 'zip-container';
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'jpg';
  if (head.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'png';
  if (head[0] === 0x7f && head[1] === 0x45 && head[2] === 0x4c && head[3] === 0x46) return 'elf-binary';
  if (head.subarray(0, 2).toString('latin1') === 'MZ') return 'windows-executable';
  if (head.subarray(0, 4).toString('hex') === 'cafebabe') return 'java-class';
  const text = buffer.subarray(0, 512).toString('utf8');
  if (/^[\x09\x0a\x0d\x20-\x7e]*$/.test(text)) return 'text';
  return 'binary';
}

/** Read the central directory of a ZIP in memory without extracting anything. */
export function inspectZip(buffer) {
  const entries = [];
  let offset = 0;
  while (offset + 30 <= buffer.length) {
    if (buffer.readUInt32LE(offset) !== 0x04034b50) break;
    const method = buffer.readUInt16LE(offset + 8);
    const compressed = buffer.readUInt32LE(offset + 18);
    const nameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);
    const name = buffer.subarray(offset + 30, offset + 30 + nameLen).toString('utf8');
    entries.push({ name, method, compressed });
    offset += 30 + nameLen + extraLen + compressed;
  }
  return entries;
}

/**
 * Real security checks that need no third-party key: type verification, size,
 * executable detection, path traversal in archives and SHA-256.
 * A remote antivirus engine is optional; when it is not configured the report
 * says so instead of pretending the file was scanned.
 */
export function scanBuffer({ name, buffer }) {
  const ext = extOf(name);
  const checks = [];
  let risk = 'clean';

  const allowed = ALLOWED_EXTENSIONS[ext];
  checks.push({
    id: 'extension',
    label: 'File type on the approved list',
    pass: Boolean(allowed),
    detail: allowed ? allowed.label : `.${ext || 'unknown'} is not an approved upload type.`,
  });
  if (!allowed) risk = 'blocked';

  const sniffed = sniffType(buffer);
  const mismatch =
    (ext === 'pdf' && sniffed !== 'pdf') ||
    (ext === 'png' && sniffed !== 'png') ||
    ((ext === 'jpg' || ext === 'jpeg') && sniffed !== 'jpg') ||
    (ext === 'zip' && sniffed !== 'zip-container');
  checks.push({
    id: 'magic',
    label: 'Real file signature matches the extension',
    pass: !mismatch,
    detail: mismatch ? `The file content looks like ${sniffed}, not .${ext}.` : `Signature: ${sniffed}.`,
  });
  if (mismatch && risk !== 'blocked') risk = 'suspicious';

  const executable = EXECUTABLE_EXTENSIONS.has(ext) || sniffed === 'windows-executable' || sniffed === 'elf-binary';
  checks.push({
    id: 'executable',
    label: 'Not an executable payload',
    pass: !executable,
    detail: executable ? 'This file can run code on a computer. ICEBACK never executes uploads.' : 'No executable payload detected.',
  });
  if (executable) risk = 'blocked';

  const sizeOk = buffer.length <= uploadLimit();
  checks.push({
    id: 'size',
    label: 'Within the upload size limit',
    pass: sizeOk,
    detail: `${buffer.length} bytes (limit ${uploadLimit()}).`,
  });
  if (!sizeOk) risk = 'blocked';

  const suspiciousName = SUSPICIOUS_NAMES.some((re) => re.test(name));
  checks.push({
    id: 'name',
    label: 'Safe file name',
    pass: !suspiciousName,
    detail: suspiciousName ? 'The file name contains a hidden or traversal pattern.' : 'No traversal or hidden-name pattern.',
  });
  if (suspiciousName) risk = risk === 'blocked' ? risk : 'warning';

  if (sniffed === 'zip-container') {
    const entries = inspectZip(buffer);
    const traversal = entries.filter((entry) => entry.name.includes('..') || entry.name.startsWith('/'));
    const nestedExecutables = entries.filter((entry) => EXECUTABLE_EXTENSIONS.has(extOf(entry.name)));
    checks.push({
      id: 'archive',
      label: 'ZIP archive inspected without extracting',
      pass: traversal.length === 0,
      detail: `${entries.length} entries; ${traversal.length} unsafe paths; ${nestedExecutables.length} executable entries.`,
    });
    if (traversal.length) risk = 'warning';
  }

  return {
    verdict: risk,
    checks,
    sha256: sha256(buffer),
    bytes: buffer.length,
    sniffed,
    antivirus: process.env.ICEBACK_AV_ENDPOINT
      ? { configured: true, result: 'queued' }
      : { configured: false, note: 'No antivirus endpoint configured — static checks only.' },
  };
}

export function userDir(userId) {
  const dir = path.join(storageRoot, String(userId).replace(/[^\w-]/g, '_'));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function writeFile(userId, fileId, name, buffer) {
  const dir = userDir(userId);
  const target = path.join(dir, `${fileId}-${safeFileName(name)}`);
  fs.writeFileSync(target, buffer, { mode: 0o600 });
  return target;
}

export function readFile(storagePath) {
  if (!storagePath) return null;
  const resolved = path.resolve(storagePath);
  if (!resolved.startsWith(path.resolve(storageRoot))) return null;
  if (!fs.existsSync(resolved)) return null;
  return fs.readFileSync(resolved);
}

export function removeFile(storagePath) {
  if (!storagePath) return;
  const resolved = path.resolve(storagePath);
  if (!resolved.startsWith(path.resolve(storageRoot))) return;
  try {
    fs.unlinkSync(resolved);
  } catch {
    /* already gone */
  }
}
