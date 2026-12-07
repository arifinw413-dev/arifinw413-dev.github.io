import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // The backend (server/) runs on 3001. Proxying /api keeps the browser same-origin (no CORS setup needed).
  server: {
    port: 5173,
    host: true,
    // The backend's Chromium profile (server/data) holds files locked by Windows (EBUSY); never watch them.
    watch: { ignored: ['**/server/**'] },
    proxy: { '/api': { target: 'http://127.0.0.1:3001', changeOrigin: true } },
  },
  preview: { proxy: { '/api': { target: 'http://127.0.0.1:3001', changeOrigin: true } } },
});
