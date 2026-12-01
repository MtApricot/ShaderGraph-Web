import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { blendImportPlugin } from './scripts/blendImportMiddleware.mjs';

export default defineConfig({
  plugins: [react(), blendImportPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    hmr: {
      host: 'localhost',
      port: 5173,
      clientPort: 5173,
      protocol: 'ws'
    }
  }
});