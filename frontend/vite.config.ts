import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(rootDir, 'src') },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4004',
      '/uploads': 'http://localhost:4004',
      '/health': 'http://localhost:4004',
    },
  },
  build: {
    // The backend serves the built dashboard from api/dist.
    outDir: path.resolve(rootDir, '../api/dist'),
    emptyOutDir: true,
  },
});
