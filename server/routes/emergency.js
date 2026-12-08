import crypto from 'node:crypto';
import { Router } from 'express';
import { all, get, run, id, now, json, parse, audit, notify } from '../db.js';
import { requireUser } from '../auth.js';
import { diagnose } from '../autofix.js';
import { PROBLEM_MAP } from '../knowledge.js';

/**
 * Phone Not Working Centre — emergency triage.
 * Each entry maps to a real AutoFix tree where one exists; entries without a
 * tree carry their own triage steps and always end in a technician hand-off.
 */
const EMERGENCY = [
  { key: 'wont_start', title: "Phone won't start", map: 'bootloop', risk: 'high', categories: ['android', 'iphone'], note: 'A phone that shows nothing at all is usually power, charge or board level — not software.' },
  { key: 'stuck_logo', title: 'Stuck on logo', map: 'bootloop', risk: 'medium', categories: ['android', 'iphone'] },
  { key: 'restarting', title: 'Randomly restarting', map: 'bootloop', risk: 'medium', categories: ['android', 'iphone'] },
  { key: 'no_signal', title: 'No signal', map: 'network_issue', risk: 'low', categories: ['android', 'iphone'] },
  { key: 'sim_not_detected', title: 'SIM not detected', map: 'network_issue', risk: 'medium', categories: ['android', 'iphone'] },
  { key: 'mobile_data', title: 'Mobile data not working', map: 'network_issue', risk: 'low', categories: ['android', 'iphone'] },
  { key: 'wifi', title: 'Wi-Fi problems', map: 'network_issue', risk: 'low', categories: ['android', 'iphone', 'windows', 'macbook'] },
  { key: 'charging', title: 'Charging problems', map: 'charging_issue', risk: 'medium', categories: ['android', 'iphone', 'windows', 'macbook'] },
  { key: 'black_screen', title: 'Black screen', map: 'black_screen', risk: 'high', categories: ['android', 'iphone'] },
  { key: 'touch', title: 'Touchscreen problems', map: 'touch_issue', risk: 'medium', categories: ['android', 'iphone'] },
  { key: 'flashing_failure', title: 'Flashing failure', map: 'update_failed', risk: 'high', categories: ['android'] },
  { key: 'corruption', title: 'Software corruption', map: 'bootloop', risk: 'high', categories: ['android', 'iphone', 'windows', 'macbook'] },
  { key: 'storage', title: 'Storage problems', map: 'storage_full', risk: 'medium', categories: ['android', 'iphone', 'windows', 'macbook'] },
  { key: 'overheating', title: 'Overheating', map: 'overheating', risk: 'high', categories: ['android', 'iphone', 'windows', 'macbook'] },
];

const EXTRA_STEPS = {
  wont_start: ['Charge for 30 minutes with a known-good charger and cable before assuming a fault.', 'Try a forced restart for the model (most Androids: hold power 20 seconds; iPhone 8+: volume up, volume down, hold side button).', 'If there is no vibration, no logo and no charge indicator, treat it as hardware and book a technician.'],
  flashing_failure: ['Do not retry the same flash blindly — read the error code in the log first.', 'Confirm the firmware matches the exact model code and region.', 'A failed flash often needs the official recovery tool in download mode; do not use a third-party "repair box".'],
  corruption: ['Stop using the device so data is not overwritten.', 'Boot into safe mode or recovery if available and back up what you can.', 'Plan a factory reset only after the backup step; a reset erases local data.'],
};

export default function emergencyRoutes() {
  const router = Router();

  router.get('/emergency/problems', requireUser, (req, res) => {
    res.json({
      problems: EMERGENCY.map((item) => ({
        key: item.key,
        title: item.title,
        risk: item.risk,
        categories: item.categories,
        has_tree: Boolean(PROBLEM_MAP[item.map]),
      })),
    });
  });

  /** Upload a diagnostic log (text) so the diagnosis can reference it. */
  router.post('/emergency/logs', requireUser, (req, res) => {
    const name = String(req.body?.name || 'diagnostic-log.txt').slice(0, 120);
    const content = String(req.body?.content || '');
    if (!content.trim()) return res.status(400).json({ error: 'Paste or upload the diagnostic log content first.' });
    if (content.length > 400_000) return res.status(413).json({ error: 'That log is larger than 400 KB. Trim it to the error section.' });
    const logId = id();
    run(
      'INSERT INTO diagnostic_logs (id, user_id, device_id, problem_id, name, content, sha256, created_at) VALUES (?,?,?,?,?,?,?,?)',
      logId,
      req.ctx.user.id,
      req.body?.device_id || null,
      req.body?.problem_id || null,
      name,
      content,
      crypto.createHash('sha256').update(content).digest('hex'),
      now()
    );
    audit(req.ctx.user.id, 'emergency.log', { logId, name });
    return res.status(201).json({ log: { id: logId, name, sha256: crypto.createHash('sha256').update(content).digest('hex') } });
  });

  router.get('/emergency/logs', requireUser, (req, res) => {
    res.json({
      logs: all(
        'SELECT id, device_id, problem_id, name, sha256, created_at FROM diagnostic_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
        req.ctx.user.id
      ),
    });
  });

  router.post('/emergency/diagnose', requireUser, (req, res) => {
    const body = req.body || {};
    const entry = EMERGENCY.find((item) => item.key === body.problem_key);
    if (!entry) return res.status(400).json({ error: 'Choose one of the listed problems.' });
    const category = entry.categories.includes(body.category) ? body.category : entry.categories[0];

    const result = diagnose({
      category,
      brand: body.brand,
      model: body.model,
      problemId: entry.map,
      answers: body.answers || {},
      text: body.notes,
    });
    if (!result.matched) return res.status(422).json({ error: 'That problem could not be triaged. Pick the closest entry.' });

    const diagnosisId = id();
    const report = {
      ...result,
      emergency: { key: entry.key, title: entry.title, extra_steps: EXTRA_STEPS[entry.key] || [] },
      repair_options: [
        { id: 'self', label: 'Self-guided repair', detail: 'Download the fix bundle and run the listed steps yourself.' },
        { id: 'technician', label: 'Technician repair', detail: 'Raise a repair request and let an approved technician quote.' },
        { id: 'recovery', label: 'Recovery / reflash', detail: 'Use the official recovery path for your model in Flash & Recovery.' },
      ],
    };
    run(
      `INSERT INTO diagnostics (id, user_id, device_id, category, brand, model, os_version, problem_id, answers, result, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      diagnosisId,
      req.ctx.user.id,
      body.device_id || null,
      category,
      result.device.brand,
      result.device.model,
      result.device.osVersion,
      result.problem.id,
      json(result.answers),
      json(report),
      now()
    );
    if (body.log_id) {
      const log = get('SELECT * FROM diagnostic_logs WHERE id = ? AND user_id = ?', body.log_id, req.ctx.user.id);
      if (log) run('UPDATE diagnostic_logs SET problem_id = ? WHERE id = ?', entry.map, log.id);
    }
    audit(req.ctx.user.id, 'emergency.diagnose', { key: entry.key, diagnosisId });
    return res.json({ id: diagnosisId, ...report });
  });

  return router;
}

export { EMERGENCY };
