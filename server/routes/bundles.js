import { Router } from 'express';
import { all, get, run, id, now, parse, audit } from '../db.js';
import { requireUser } from '../auth.js';
import { zipFiles } from '../zip.js';
import { scanBuffer, sha256, writeFile } from '../storage.js';
import { listDrivers, listFirmware } from '../library.js';

const text = (title, lines) => `# ${title}\n\n${lines.join('\n')}\n`;

export default function bundleRoutes() {
  const router = Router();

  router.get('/bundles', requireUser, (req, res) => {
    res.json({
      bundles: all('SELECT * FROM recovery_bundles WHERE user_id = ? ORDER BY created_at DESC LIMIT 50', req.ctx.user.id),
    });
  });

  router.post('/bundles', requireUser, (req, res) => {
    const body = req.body || {};
    const kind = body.kind === 'repair' ? 'repair' : 'diagnostic';
    const diagnosis = body.diagnostic_id
      ? get('SELECT * FROM diagnostics WHERE id = ? AND user_id = ?', body.diagnostic_id, req.ctx.user.id)
      : null;
    if (body.diagnostic_id && !diagnosis) return res.status(404).json({ error: 'Diagnostic report not found.' });
    if (!diagnosis) return res.status(400).json({ error: 'Choose a diagnostic report to package.' });

    const result = parse(diagnosis.result, {});
    const device = body.device_id
      ? get('SELECT * FROM devices WHERE id = ? AND user_id = ?', body.device_id, req.ctx.user.id)
      : null;
    const logs = all(
      'SELECT name, content, sha256, created_at FROM diagnostic_logs WHERE user_id = ? AND (problem_id = ? OR device_id IS NOT NULL) ORDER BY created_at DESC LIMIT 10',
      req.ctx.user.id,
      diagnosis.problem_id
    );

    const firmware = listFirmware()
      .filter((pkg) => (device?.brand ? pkg.manufacturer.toLowerCase() === String(device.brand).toLowerCase() : true))
      .slice(0, 5);
    const drivers = listDrivers().slice(0, 8);

    const files = [];
    files.push({
      name: 'README.txt',
      data: text('ICEBACK recovery bundle', [
        `Generated: ${new Date().toISOString()}`,
        `Kind: ${kind}`,
        `Problem: ${result.problem?.title || diagnosis.problem_id}`,
        `Device: ${[result.device?.brand, result.device?.model].filter(Boolean).join(' ') || diagnosis.category}`,
        '',
        'Nothing in this archive installs itself. Run only the steps you understand.',
        'ICEBACK never bypasses screen locks, FRP or account ownership.',
      ]),
    });
    files.push({
      name: 'report/diagnosis-report.md',
      data: text('Diagnosis report', [
        `Confidence: ${result.confidence ?? 0}%`,
        `Risk: ${result.problem?.risk || 'unknown'}`,
        '',
        '## Ranked causes',
        ...(result.causes || []).map((cause) => `- ${cause.rank}. ${cause.title} — ${cause.confidence}%: ${cause.detail || ''}`),
        '',
        '## Steps',
        ...(result.steps || []).map((step, index) => `${index + 1}. ${step.title}: ${step.detail || ''}`),
        '',
        `Escalate: ${result.escalate || 'Book a technician if the steps do not resolve it.'}`,
      ]),
    });
    files.push({
      name: 'device/compatibility.txt',
      data: text('Device compatibility', [
        `Category: ${diagnosis.category}`,
        `Brand: ${diagnosis.brand || 'not recorded'}`,
        `Model: ${diagnosis.model || 'not recorded'}`,
        `Registered device: ${device ? `${device.label} (${device.brand || ''} ${device.model || ''})` : 'none selected'}`,
        '',
        'Firmware references (official sources only):',
        ...firmware.map((pkg) => `- ${pkg.manufacturer} ${pkg.model} — ${pkg.version} (${pkg.region || 'region varies'}) — ${pkg.source_url} [signature: ${pkg.signature_status}]`),
      ]),
    });
    files.push({
      name: 'logs/error-logs.txt',
      data: text('Diagnostic logs', logs.length ? logs.flatMap((log) => [`## ${log.name} (${log.created_at})`, log.content || '(empty)', `SHA-256: ${log.sha256}`]) : ['No uploaded logs were attached to this report.']),
    });
    files.push({
      name: 'drivers/driver-references.txt',
      data: text('Driver references', drivers.map((driver) => `- ${driver.vendor} ${driver.name} (${driver.category}) — ${driver.source_name}: ${driver.source_url}`)),
    });
    files.push({
      name: 'docs/recovery-documentation.md',
      data: text('Official recovery documentation', [
        '- Android: use the manufacturer recovery tool and the official support page for your model.',
        '- iPhone: use Finder or the Apple Devices app; iOS restores are signed by Apple only.',
        '- Windows: Windows Update or the OEM recovery partition; never a third-party ISO.',
        '- MacBook: macOS Recovery (Command-R on Intel, power button on Apple silicon).',
      ]),
    });
    if ((result.commands || []).length) {
      const ext = diagnosis.category === 'windows' ? 'ps1' : diagnosis.category === 'macbook' ? 'sh' : 'sh';
      files.push({
        name: `scripts/approved-repair.${ext}`,
        data: text('Approved repair script', [
          'Review each command before running it. Commands come from the AutoFix tree for this problem.',
          '',
          ...result.commands.map((command) => `# ${command}`),
        ]),
      });
    }
    files.push({
      name: 'INSTALL.txt',
      data: text('Installation instructions', [
        '1. Read README.txt and the diagnosis report.',
        '2. Back up the device before any reset or flash step.',
        '3. Run the approved script only if your platform is listed and you understand every command.',
        '4. Re-test the fault after the steps and record the result in ICEBACK.',
        '5. If the fault remains, raise a repair request for a technician.',
      ]),
    });

    const archive = zipFiles(files);
    const scan = scanBuffer({ name: `iceback-${kind}-bundle.zip`, buffer: archive });
    const fileId = id();
    const fileName = `iceback-${kind}-bundle-${Date.now()}.zip`;
    const storagePath = writeFile(req.ctx.user.id, fileId, fileName, archive);
    run(
      `INSERT INTO user_files (id, user_id, folder_id, name, ext, mime, size_bytes, sha256, storage_path, kind, status, scan_status, scan_detail, created_at)
       VALUES (?,?,NULL,?,?,?,?,?,?,?, 'ready', ?, ?, ?)`,
      fileId,
      req.ctx.user.id,
      fileName,
      'zip',
      'application/zip',
      archive.length,
      scan.sha256,
      storagePath,
      'bundle',
      scan.verdict,
      JSON.stringify(scan),
      now()
    );

    const bundleId = id();
    run(
      'INSERT INTO recovery_bundles (id, user_id, device_id, kind, title, file_id, size_bytes, sha256, created_at) VALUES (?,?,?,?,?,?,?,?,?)',
      bundleId,
      req.ctx.user.id,
      device ? device.id : null,
      kind,
      `${kind === 'repair' ? 'Repair' : 'Diagnostic'} bundle — ${result.problem?.title || diagnosis.problem_id}`,
      fileId,
      archive.length,
      scan.sha256,
      now()
    );
    audit(req.ctx.user.id, 'bundle.create', { bundleId, fileId, kind });
    return res.status(201).json({
      bundle: get('SELECT * FROM recovery_bundles WHERE id = ?', bundleId),
      file: { id: fileId, name: fileName, size_bytes: archive.length, sha256: scan.sha256 },
      entries: files.map((file) => file.name),
    });
  });

  router.get('/bundles/:id/download', requireUser, (req, res) => {
    const bundle = get('SELECT * FROM recovery_bundles WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!bundle) return res.status(404).json({ error: 'Bundle not found.' });
    const file = get('SELECT * FROM user_files WHERE id = ?', bundle.file_id);
    if (!file) return res.status(410).json({ error: 'The bundle file is no longer available.' });
    return res.redirect(302, `/api/files/${file.id}/download`);
  });

  return router;
}

export { sha256 };
