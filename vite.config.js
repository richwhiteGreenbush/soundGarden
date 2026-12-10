import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// base './' keeps every URL relative, so dist/ can be uploaded to any folder (e.g. /soundgarden/).
// Two pages: index.html (front page) and play.html (the playground).
// /api is the Slim PHP Sound Library (run it with: npm run api). In production, api/ sits next to the dist files.
const api = {
  '/api': { target: 'http://localhost:8080', changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, '') },
};

export default defineConfig({
  base: './',
  server: { proxy: api },
  preview: { proxy: api },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        play: resolve(import.meta.dirname, 'play.html'),
      },
    },
  },
});
