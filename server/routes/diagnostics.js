import { Router } from 'express';
import { all, get, run, id, now, json, parse, audit } from '../db.js';
import { requireUser } from '../auth.js';
import { diagnose, fullCheck, buildBundle } from '../autofix.js';
import { planUpdate, buildUpdateBundle } from '../updates.js';

function sendZip(res, name, buffer) {
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  res.setHeader('Content-Length', buffer.length);
  res.send(buffer);
}

export default function diagnosticsRoutes() {
  const router = Router();

  router.post('/autofix/diagnose', requireUser, (req, res) => {
    const body = req.body || {};
    const result = diagnose({
      category: body.category,
      brand: body.brand,
      model: body.model,
      osVersion: body.osVersion,
      problemId: body.problemId,
      text: body.text,
      answers: body.answers,
    });

    if (!result.matched) {
      return res.status(422).json({
        error: 'I could not match that description to a known problem. Pick the closest problem below.',
        suggestions: result.suggestions,
      });
    }

    const recordId = id();
    run(
      `INSERT INTO diagnostics (id, user_id, device_id, category, brand, model, os_version, problem_id, answers, result, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      recordId,
      req.ctx.user.id,
      body.deviceId || null,
      result.device.category,
      result.device.brand,
      result.device.model,
      result.device.osVersion,
      result.problem.id,
      json(result.answers),
      json(result),
      now()
    );
    audit(req.ctx.user.id, 'autofix.diagnose', { problem: result.problem.id, confidence: result.confidence });

    return res.json({ id: recordId, ...result });
  });

  router.get('/autofix/check', requireUser, (req, res) => {
    res.json(fullCheck(String(req.query.category || 'android')));
  });

  router.get('/diagnostics', requireUser, (req, res) => {
    const rows = all(
      'SELECT id, category, brand, model, problem_id, result, created_at FROM diagnostics WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
      req.ctx.user.id
    );
    res.json({
      diagnostics: rows.map((row) => {
        const result = parse(row.result, {});
        return {
          id: row.id,
          category: row.category,
          brand: row.brand,
          model: row.model,
          problem: result.problem || { id: row.problem_id, title: row.problem_id },
          confidence: result.confidence || 0,
          created_at: row.created_at,
        };
      }),
    });
  });

  router.get('/diagnostics/:id', requireUser, (req, res) => {
    const row = get('SELECT * FROM diagnostics WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!row) return res.status(404).json({ error: 'Report not found.' });
    return res.json({ id: row.id, created_at: row.created_at, ...parse(row.result, {}) });
  });

  router.get('/diagnostics/:id/bundle', requireUser, (req, res) => {
    const row = get('SELECT * FROM diagnostics WHERE id = ? AND user_id = ?', req.params.id, req.ctx.user.id);
    if (!row) return res.status(404).json({ error: 'Report not found.' });
    const diagnosis = parse(row.result, null);
    if (!diagnosis) return res.status(409).json({ error: 'This report has no stored diagnosis.' });
    const bundle = buildBundle(diagnosis, { name: req.ctx.user.name });
    audit(req.ctx.user.id, 'autofix.bundle', { diagnostic: row.id });
    return sendZip(res, bundle.name, bundle.buffer);
  });

  router.post('/updates/plan', requireUser, (req, res) => {
    const body = req.body || {};
    if (!body.brand || !body.model) {
      return res.status(400).json({ error: 'Choose the device brand and model first.' });
    }
    const plan = planUpdate({
      brand: body.brand,
      model: body.model,
      category: body.category,
      currentVersion: body.currentVersion,
      targetVersion: body.targetVersion,
    });
    const planId = id();
    run(
      'INSERT INTO update_plans (id, user_id, brand, model, current_version, result, created_at) VALUES (?,?,?,?,?,?,?)',
      planId,
      req.ctx.user.id,
      plan.brand,
      plan.model,
      plan.currentVersion,
      json(plan),
      now()
    );
    return res.json({ id: planId, ...plan });
  });

  router.post('/updates/bundle', requireUser, (req, res) => {
    const body = req.body || {};
    const plan = planUpdate({
      brand: body.brand,
      model: body.model,
      category: body.category,
      currentVersion: body.currentVersion,
      targetVersion: body.targetVersion,
    });
    const bundle = buildUpdateBundle(plan);
    audit(req.ctx.user.id, 'updates.bundle', { brand: plan.brand, model: plan.model });
    return sendZip(res, bundle.name, bundle.buffer);
  });

  router.get('/updates/history', requireUser, (req, res) => {
    const rows = all(
      'SELECT id, brand, model, current_version, result, created_at FROM update_plans WHERE user_id = ? ORDER BY created_at DESC LIMIT 25',
      req.ctx.user.id
    );
    res.json({
      updates: rows.map((row) => {
        const result = parse(row.result, {});
        return {
          id: row.id,
          brand: row.brand,
          model: row.model,
          current_version: row.current_version,
          status: result.status,
          created_at: row.created_at,
        };
      }),
    });
  });

  return router;
}
