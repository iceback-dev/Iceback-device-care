import crypto from 'node:crypto';
import { Router } from 'express';
import { all, get, run, id, now, json, parse, audit } from '../db.js';
import { requireUser } from '../auth.js';
import {
  ALLOWED_EXTENSIONS,
  MAX_UPLOAD_BYTES,
  uploadLimit,
  extOf,
  inspectZip,
  readFile,
  removeFile,
  safeFileName,
  scanBuffer,
  sha256,
  sniffType,
  writeFile,
} from '../storage.js';

const publicFile = (row) => ({
  id: row.id,
  folder_id: row.folder_id,
  name: row.name,
  ext: row.ext,
  mime: row.mime,
  size_bytes: row.size_bytes,
  sha256: row.sha256,
  kind: row.kind,
  status: row.status,
  scan_status: row.scan_status,
  scan_detail: parse(row.scan_detail, null),
  type_label: ALLOWED_EXTENSIONS[row.ext]?.label || 'File',
  created_at: row.created_at,
});

const accessLog = (userId, fileId, action, detail) => {
  run(
    'INSERT INTO file_access_logs (id, user_id, file_id, action, detail, created_at) VALUES (?,?,?,?,?,?)',
    id(),
    userId,
    fileId || null,
    action,
    detail || null,
    now()
  );
};

function usageFor(userId) {
  const row = get('SELECT COALESCE(SUM(size_bytes),0) AS used, COUNT(*) AS files FROM user_files WHERE user_id = ?', userId);
  return { used_bytes: row?.used || 0, file_count: row?.files || 0, limit_bytes: uploadLimit() * 40 };
}

export default function fileRoutes() {
  const router = Router();

  router.get('/files', requireUser, (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    const folderId = req.query.folder_id ? String(req.query.folder_id) : null;
    let rows = all('SELECT * FROM user_files WHERE user_id = ? ORDER BY created_at DESC', req.ctx.user.id);
    if (folderId) rows = rows.filter((row) => row.folder_id === folderId);
    if (search) rows = rows.filter((row) => row.name.toLowerCase().includes(search));
    const folders = all('SELECT * FROM file_folders WHERE user_id = ? ORDER BY name', req.ctx.user.id);
    res.json({
      files: rows.map(publicFile),
      folders,
      usage: usageFor(req.ctx.user.id),
      allowed_types: Object.entries(ALLOWED_EXTENSIONS).map(([ext, meta]) => ({ ext, ...meta })),
      max_upload_bytes: uploadLimit(),
    });
  });

  router.post('/files/folders', requireUser, (req, res) => {
    const name = String(req.body?.name || '').trim().slice(0, 60);
    if (!name) return res.status(400).json({ error: 'Give the folder a name.' });
    const folderId = id();
    run(
      'INSERT INTO file_folders (id, user_id, name, parent_id, created_at) VALUES (?,?,?,?,?)',
      folderId,
      req.ctx.user.id,
      name,
      req.body?.parent_id || null,
      now()
    );
    accessLog(req.ctx.user.id, null, 'folder.create', name);
    return res.status(201).json({ folder: get('SELECT * FROM file_folders WHERE id = ?', folderId) });
  });

  router.delete('/files/folders/:id', requireUser, (req, res) => {
    const folder = get('SELECT * FROM file_folders WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!folder) return res.status(404).json({ error: 'Folder not found.' });
    run('UPDATE user_files SET folder_id = NULL WHERE folder_id = ? AND user_id = ?', folder.id, req.ctx.user.id);
    run('DELETE FROM file_folders WHERE id = ?', folder.id);
    accessLog(req.ctx.user.id, null, 'folder.delete', folder.name);
    return res.json({ ok: true });
  });

  router.post('/files/upload', requireUser, (req, res) => {
    const body = req.body || {};
    const name = safeFileName(body.name);
    if (!body.data_base64) return res.status(400).json({ error: 'No file content was received.' });
    let buffer;
    try {
      buffer = Buffer.from(String(body.data_base64), 'base64');
    } catch {
      return res.status(400).json({ error: 'The upload could not be decoded.' });
    }
    if (buffer.length === 0) return res.status(400).json({ error: 'The file is empty.' });
    if (buffer.length > uploadLimit()) {
      return res.status(413).json({ error: `Files above ${Math.round(uploadLimit() / 1024 / 1024)} MB are not accepted.` });
    }

    const scan = scanBuffer({ name, buffer });
    if (scan.verdict === 'blocked') {
      return res.status(422).json({
        error: 'This file failed the security checks and was not stored.',
        scan,
      });
    }

    const fileId = id();
    const storagePath = writeFile(req.ctx.user.id, fileId, name, buffer);
    const ext = extOf(name);
    const folderId = body.folder_id && get('SELECT id FROM file_folders WHERE id = ? AND user_id = ?', body.folder_id, req.ctx.user.id)
      ? body.folder_id
      : null;

    run(
      `INSERT INTO user_files (id, user_id, folder_id, name, ext, mime, size_bytes, sha256, storage_path, kind, status, scan_status, scan_detail, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      fileId,
      req.ctx.user.id,
      folderId,
      name,
      ext,
      ALLOWED_EXTENSIONS[ext]?.mime || 'application/octet-stream',
      buffer.length,
      scan.sha256,
      storagePath,
      body.kind === 'import' ? 'import' : 'upload',
      'ready',
      scan.verdict,
      json(scan),
      now()
    );

    run(
      'INSERT INTO file_security_scans (id, user_id, file_id, verdict, checks, sha256, created_at) VALUES (?,?,?,?,?,?,?)',
      id(),
      req.ctx.user.id,
      fileId,
      scan.verdict,
      json(scan.checks),
      scan.sha256,
      now()
    );

    accessLog(req.ctx.user.id, fileId, 'upload', `${name} (${buffer.length} bytes)`);
    audit(req.ctx.user.id, 'file.upload', { fileId, name, bytes: buffer.length, verdict: scan.verdict });
    return res.status(201).json({ file: publicFile(get('SELECT * FROM user_files WHERE id = ?', fileId)), scan });
  });

  router.get('/files/security/scans', requireUser, (req, res) => {
    const rows = all(
      `SELECT s.*, f.name FROM file_security_scans s LEFT JOIN user_files f ON f.id = s.file_id
       WHERE s.user_id = ? ORDER BY s.created_at DESC LIMIT 100`,
      req.ctx.user.id
    );
    res.json({
      scans: rows.map((row) => ({ ...row, checks: parse(row.checks, []) })),
      antivirus_configured: Boolean(process.env.ICEBACK_AV_ENDPOINT),
    });
  });

  router.get('/files/history', requireUser, (req, res) => {
    const rows = all(
      `SELECT l.*, f.name FROM file_access_logs l LEFT JOIN user_files f ON f.id = l.file_id
       WHERE l.user_id = ? ORDER BY l.created_at DESC LIMIT 100`,
      req.ctx.user.id
    );
    res.json({ history: rows });
  });

  router.get('/files/:id', requireUser, (req, res) => {
    const row = get('SELECT * FROM user_files WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!row) return res.status(404).json({ error: 'File not found.' });
    const buffer = readFile(row.storage_path);
    const previewable = ['txt', 'log', 'csv', 'json', 'md5'].includes(row.ext) || ['jpg', 'jpeg', 'png'].includes(row.ext);
    let preview = null;
    if (buffer && previewable && ['txt', 'log', 'csv', 'json', 'md5'].includes(row.ext)) {
      preview = buffer.subarray(0, 4000).toString('utf8');
    }
    return res.json({
      file: publicFile(row),
      preview,
      previewable,
      archive_entries: buffer && row.ext === 'zip' ? inspectZip(buffer).slice(0, 100) : null,
    });
  });

  router.get('/files/:id/download', requireUser, (req, res) => {
    const row = get('SELECT * FROM user_files WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!row) return res.status(404).json({ error: 'File not found.' });
    const buffer = readFile(row.storage_path);
    if (!buffer) return res.status(410).json({ error: 'The stored file is no longer available.' });
    accessLog(req.ctx.user.id, row.id, 'download', row.name);
    res.setHeader('Content-Type', row.mime || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${row.name}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(buffer);
  });

  /** Short-lived link so a download can be handed to a companion app. */
  router.post('/files/:id/link', requireUser, (req, res) => {
    const row = get('SELECT * FROM user_files WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!row) return res.status(404).json({ error: 'File not found.' });
    const token = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    run(
      'INSERT INTO file_download_tokens (token, file_id, user_id, expires_at, created_at) VALUES (?,?,?,?,?)',
      token,
      row.id,
      req.ctx.user.id,
      expiresAt,
      now()
    );
    accessLog(req.ctx.user.id, row.id, 'link.create', 'temporary download link');
    return res.json({ token, expires_at: expiresAt, url: `/api/files/download/${token}` });
  });

  router.get('/files/download/:token', (req, res) => {
    const link = get('SELECT * FROM file_download_tokens WHERE token = ?', req.params.token);
    if (!link) return res.status(404).json({ error: 'This download link is not valid.' });
    if (new Date(link.expires_at).getTime() < Date.now()) {
      run('DELETE FROM file_download_tokens WHERE token = ?', link.token);
      return res.status(410).json({ error: 'This download link has expired.' });
    }
    const row = get('SELECT * FROM user_files WHERE id = ?', link.file_id);
    const buffer = row ? readFile(row.storage_path) : null;
    if (!row || !buffer) return res.status(410).json({ error: 'The file is no longer available.' });
    accessLog(link.user_id, row.id, 'download.token', row.name);
    res.setHeader('Content-Type', row.mime || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${row.name}"`);
    return res.send(buffer);
  });

  router.patch('/files/:id', requireUser, (req, res) => {
    const row = get('SELECT * FROM user_files WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!row) return res.status(404).json({ error: 'File not found.' });
    const name = req.body?.name ? safeFileName(req.body.name) : row.name;
    const folderId =
      req.body?.folder_id === undefined
        ? row.folder_id
        : req.body.folder_id && get('SELECT id FROM file_folders WHERE id = ? AND user_id = ?', req.body.folder_id, req.ctx.user.id)
          ? req.body.folder_id
          : null;
    run(
      'UPDATE user_files SET name = ?, ext = ?, folder_id = ? WHERE id = ?',
      name,
      extOf(name),
      folderId,
      row.id
    );
    accessLog(req.ctx.user.id, row.id, 'rename', `${row.name} → ${name}`);
    return res.json({ file: publicFile(get('SELECT * FROM user_files WHERE id = ?', row.id)) });
  });

  router.delete('/files/:id', requireUser, (req, res) => {
    const row = get('SELECT * FROM user_files WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!row) return res.status(404).json({ error: 'File not found.' });
    removeFile(row.storage_path);
    run('DELETE FROM user_files WHERE id = ?', row.id);
    run('DELETE FROM file_security_scans WHERE file_id = ?', row.id);
    accessLog(req.ctx.user.id, null, 'delete', row.name);
    audit(req.ctx.user.id, 'file.delete', { fileId: row.id, name: row.name });
    return res.json({ ok: true });
  });

  return router;
}

export { publicFile, accessLog, usageFor, sniffType, sha256 };
