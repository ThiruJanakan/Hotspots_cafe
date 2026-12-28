import { defineConfig, loadEnv } from 'vite';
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

const createApiProxy = (target) => ({
  '/api': {
    target: target || 'http://localhost:5000',
    changeOrigin: true
  }
});

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const apiProxy = createApiProxy(env.VITE_DEV_PROXY_TARGET);

  return {
    plugins: [react(), tailwindcss(), pwaHeadersPlugin()],
    server: {
      port: 5173,
      host: true,
      proxy: apiProxy
    },
    preview: {
      port: 4173,
      host: true,
      proxy: apiProxy
    }
  };
});
