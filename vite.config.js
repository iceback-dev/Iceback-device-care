import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Hosts the sandbox preview proxy uses. The sandbox host id rotates, so we
// allow the whole preview domain (and the public origin) rather than one host.
const allowedHosts = ['localhost', '127.0.0.1'];
if (process.env.BASE44_SANDBOX_HOST_DOMAIN) {
  allowedHosts.push(`.${process.env.BASE44_SANDBOX_HOST_DOMAIN}`);
}
if (process.env.BASE44_PUBLIC_HOST_SUFFIX) {
  allowedHosts.push(`.${process.env.BASE44_PUBLIC_HOST_SUFFIX}`);
}

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts,
    hmr: process.env.BASE44_PUBLIC_HOST_SUFFIX
      ? { clientPort: 443, protocol: 'wss' }
      : undefined,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
