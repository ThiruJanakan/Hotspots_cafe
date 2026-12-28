import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const pwaHeadersPlugin = () => ({
  name: 'pwa-dev-headers',
  configureServer(server) {
    server.middlewares.use('/sw.js', (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Service-Worker-Allowed', '/');
      next();
    });
    server.middlewares.use('/manifest.webmanifest', (_req, res, next) => {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      next();
    });
  }
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), pwaHeadersPlugin()],
  server: {
    port: 5173,
    host: true
  }
});
