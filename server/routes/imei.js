import { Router } from 'express';
import { all, run, id, now, json, parse, audit } from '../db.js';
import { requireUser } from '../auth.js';
import { lookupImei } from '../imei.js';

export default function imeiRoutes() {
  const router = Router();

  router.post('/imei/check', requireUser, async (req, res) => {
    const raw = req.body?.imei;
    if (!raw || String(raw).replace(/\D/g, '').length < 6) {
      return res.status(400).json({ error: 'Enter the IMEI number printed on the device or shown by *#06#.' });
    }
    const result = await lookupImei(raw);
    const checkId = id();
    run(
      'INSERT INTO imei_checks (id, user_id, imei, result, created_at) VALUES (?,?,?,?,?)',
      checkId,
      req.ctx.user.id,
      result.imei,
      json(result),
      now()
    );
    audit(req.ctx.user.id, 'imei.check', { valid: result.checkDigitValid });
    return res.json({ id: checkId, ...result });
  });

  router.get('/imei/history', requireUser, (req, res) => {
    const rows = all(
      'SELECT id, imei, result, created_at FROM imei_checks WHERE user_id = ? ORDER BY created_at DESC LIMIT 25',
      req.ctx.user.id
    );
    res.json({
      checks: rows.map((row) => {
        const result = parse(row.result, {});
        return {
          id: row.id,
          imei: row.imei,
          valid: Boolean(result.checkDigitValid),
          identity: result.identity || null,
          created_at: row.created_at,
        };
      }),
    });
  });

  return router;
}
