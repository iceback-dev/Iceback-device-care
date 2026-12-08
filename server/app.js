import express from 'express';
import { ensureAdminKey } from './auth.js';
import { ensureLibrary } from './library.js';
import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import diagnosticsRoutes from './routes/diagnostics.js';
import deviceRoutes from './routes/devices.js';
import imeiRoutes from './routes/imei.js';
import repairRoutes from './routes/repairs.js';
import billingRoutes from './routes/billing.js';
import supportRoutes from './routes/support.js';
import adminRoutes from './routes/admin.js';
import fileRoutes from './routes/files.js';
import transferRoutes from './routes/transfers.js';
import libraryRoutes from './routes/library.js';
import emergencyRoutes from './routes/emergency.js';
import networkRoutes from './routes/network.js';
import backupRoutes from './routes/backup.js';
import bundleRoutes from './routes/bundles.js';
import pinRoutes from './routes/pin.js';
import adminCentreRoutes from './routes/admin-centre.js';

export function createApp() {
  ensureAdminKey();
  ensureLibrary();

  const app = express();
  app.disable('x-powered-by');

  // File uploads arrive as base64 JSON and need a larger body than the rest of the API.
  const bigJson = express.json({ limit: '30mb' });
  app.use('/api', (req, res, next) => (req.path.startsWith('/files') ? bigJson(req, res, next) : next()));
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
  app.use('/api', fileRoutes());
  app.use('/api', transferRoutes());
  app.use('/api', libraryRoutes());
  app.use('/api', emergencyRoutes());
  app.use('/api', networkRoutes());
  app.use('/api', backupRoutes());
  app.use('/api', bundleRoutes());
  app.use('/api', pinRoutes());
  app.use('/api', adminRoutes());
  app.use('/api', adminCentreRoutes());

  app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown endpoint.' }));

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = Number(err.status || err.statusCode);
    if (status >= 400 && status < 500) {
      const message =
        err.type === 'entity.too.large'
          ? 'That request is too large. Files above the upload limit are refused.'
          : 'The request could not be processed. Check the values and try again.';
      return res.status(status).json({ error: message });
    }
    console.error('[iceback] request failed:', err.message);
    res.status(500).json({ error: 'Something went wrong on the server. Please retry.' });
  });

  return app;
}
