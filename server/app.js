import express from 'express';
import { ensureAdminKey } from './auth.js';
import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import diagnosticsRoutes from './routes/diagnostics.js';
import deviceRoutes from './routes/devices.js';
import imeiRoutes from './routes/imei.js';
import repairRoutes from './routes/repairs.js';
import billingRoutes from './routes/billing.js';
import supportRoutes from './routes/support.js';
import adminRoutes from './routes/admin.js';

export function createApp() {
  ensureAdminKey();

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true, service: 'iceback', time: new Date().toISOString() }));

  app.use('/api', authRoutes());
  app.use('/api', catalogRoutes());
  app.use('/api', diagnosticsRoutes());
  app.use('/api', deviceRoutes());
  app.use('/api', imeiRoutes());
  app.use('/api', repairRoutes());
  app.use('/api', billingRoutes());
  app.use('/api', supportRoutes());
  app.use('/api', adminRoutes());

  app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown endpoint.' }));

  app.use((err, req, res, next) => {
    console.error('[iceback] request failed:', err.message);
    if (res.headersSent) return next(err);
    res.status(500).json({ error: 'Something went wrong on the server. Please retry.' });
  });

  return app;
}
