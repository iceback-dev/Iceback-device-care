import { Router } from 'express';
import { all, get, run, id, now, audit, notify } from '../db.js';
import { requireUser } from '../auth.js';
import { readFile, sha256 } from '../storage.js';

const SCOPES = {
  photos: { label: 'Photos', restorable: true, note: 'Photos still present in the device gallery or cloud album can be copied back. Deleted photos are not recoverable.' },
  videos: { label: 'Videos', restorable: true, note: 'Videos that exist in the gallery can be restored. Videos deleted before the backup are not included.' },
  documents: { label: 'Documents', restorable: true, note: 'Documents are restored as files. App-internal databases are not part of this scope.' },
  contacts: { label: 'Contacts', restorable: true, note: 'Contacts restore as vCard. Contacts deleted before the backup are not in the archive.' },
  device_backup: { label: 'Supported device backup', restorable: true, note: 'Uses the manufacturer backup (Smart Switch, Apple Devices, OEM tool). Restoring a different model is not supported.' },
  diagnostic_reports: { label: 'Exported diagnostic reports', restorable: true, note: 'Reports are read-only records; restoring simply re-adds the PDF/ZIP to your files.' },
};

export default function backupRoutes() {
  const router = Router();

  router.get('/backup/scopes', requireUser, (req, res) => {
    res.json({
      scopes: Object.entries(SCOPES).map(([code, meta]) => ({ code, ...meta })),
      limits: [
        'A backup can only contain data that still exists on the device when it runs.',
        'Overwritten or deleted data cannot be promised back — no tool can recover what is gone.',
        'Factory-reset devices lose local data unless a backup was made first.',
        'App logins, banking tokens and DRM content are not part of any backup.',
      ],
    });
  });

  router.get('/backup/jobs', requireUser, (req, res) => {
    const jobs = all('SELECT * FROM backup_jobs WHERE user_id = ? ORDER BY created_at DESC LIMIT 50', req.ctx.user.id);
    const restores = all('SELECT * FROM restore_jobs WHERE user_id = ? ORDER BY created_at DESC LIMIT 50', req.ctx.user.id);
    res.json({
      backups: jobs.map((job) => ({ ...job, verified: Boolean(job.verified) })),
      restores: restores.map((job) => ({ ...job })),
    });
  });

  router.post('/backup/jobs', requireUser, (req, res) => {
    const scopes = Array.isArray(req.body?.scopes) ? req.body.scopes.filter((s) => SCOPES[s]) : [];
    if (scopes.length === 0) return res.status(400).json({ error: 'Choose at least one item to back up.' });
    const device = req.body?.device_id
      ? get('SELECT * FROM devices WHERE id = ? AND user_id = ?', req.body.device_id, req.ctx.user.id)
      : null;
    if (req.body?.device_id && !device) return res.status(404).json({ error: 'Device not found on your account.' });

    const jobId = id();
    run(
      'INSERT INTO backup_jobs (id, user_id, device_id, scope, status, file_id, size_bytes, verified, note, created_at) VALUES (?,?,?,?,?,?,?,0,?,?)',
      jobId,
      req.ctx.user.id,
      device ? device.id : null,
      scopes.join(','),
      req.body?.file_id ? 'ready' : 'planned',
      req.body?.file_id || null,
      Number(req.body?.size_bytes) || 0,
      String(req.body?.note || '').slice(0, 400) || null,
      now()
    );
    audit(req.ctx.user.id, 'backup.create', { jobId, scopes });
    return res.status(201).json({
      backup: get('SELECT * FROM backup_jobs WHERE id = ?', jobId),
      what_can_be_restored: scopes.map((scope) => ({ scope, ...SCOPES[scope] })),
      what_cannot: [
        'Data deleted or overwritten before the backup ran.',
        'App passwords and banking tokens.',
        'Anything the manufacturer backup does not include for that model.',
      ],
    });
  });

  router.post('/backup/jobs/:id/complete', requireUser, (req, res) => {
    const job = get('SELECT * FROM backup_jobs WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!job) return res.status(404).json({ error: 'Backup job not found.' });
    if (job.status === 'completed') return res.status(409).json({ error: 'This backup is already completed.' });
    const fileId = req.body?.file_id || job.file_id;
    const file = fileId ? get('SELECT * FROM user_files WHERE id = ? AND user_id = ?', fileId, req.ctx.user.id) : null;
    if (!file) return res.status(400).json({ error: 'Upload the backup archive to your files first, then attach it here.' });

    const buffer = readFile(file.storage_path);
    const verified = Boolean(buffer) && sha256(buffer) === file.sha256;
    run(
      "UPDATE backup_jobs SET status = 'completed', file_id = ?, size_bytes = ?, verified = ?, completed_at = ? WHERE id = ?",
      file.id,
      file.size_bytes,
      verified ? 1 : 0,
      now(),
      job.id
    );
    audit(req.ctx.user.id, 'backup.complete', { jobId: job.id, verified });
    return res.json({
      backup: get('SELECT * FROM backup_jobs WHERE id = ?', job.id),
      verification: {
        verified,
        detail: verified
          ? 'SHA-256 of the stored archive matches the checksum recorded at upload.'
          : 'The archive checksum does not match — re-upload the backup before relying on it.',
      },
    });
  });

  router.post('/backup/jobs/:id/restore', requireUser, (req, res) => {
    const job = get('SELECT * FROM backup_jobs WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!job) return res.status(404).json({ error: 'Backup job not found.' });
    if (job.status !== 'completed') return res.status(409).json({ error: 'Only a completed backup can be restored.' });
    if (!job.verified) return res.status(409).json({ error: 'This backup failed verification. Re-upload it before restoring.' });
    const restoreId = id();
    run(
      'INSERT INTO restore_jobs (id, user_id, backup_id, device_id, status, note, created_at) VALUES (?,?,?,?,?,?,?)',
      restoreId,
      req.ctx.user.id,
      job.id,
      req.body?.device_id || job.device_id,
      'planned',
      'Restore is performed by you on the device with the manufacturer tool; ICEBACK prepares the archive and steps.',
      now()
    );
    audit(req.ctx.user.id, 'backup.restore', { restoreId, backupId: job.id });
    return res.status(201).json({
      restore: get('SELECT * FROM restore_jobs WHERE id = ?', restoreId),
      steps: [
        'Download the backup archive from My Files.',
        'Open the manufacturer restore tool (Smart Switch, Apple Devices, OEM tool) and select the archive.',
        'Confirm on the device. Restoring across a different model is not supported.',
        'Check a few files afterwards; anything not in the archive cannot be restored.',
      ],
    });
  });

  return router;
}

export { SCOPES };
