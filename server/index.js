import http from 'node:http';
import { createApp } from './app.js';

const port = Number(process.env.PORT || 3000);
const app = createApp();

async function start() {
  const server = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    const express = (await import('express')).default;
    const path = await import('node:path');
    app.use(express.static(path.resolve('dist')));
    app.get('*', (req, res) => res.sendFile(path.resolve('dist/index.html')));
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: { server } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(port, '0.0.0.0', () => {
    console.log(`[iceback] ICEBACK DEVICE CARE listening on http://0.0.0.0:${port}`);
  });
}

start().catch((error) => {
  console.error('[iceback] failed to start:', error);
  process.exit(1);
});
