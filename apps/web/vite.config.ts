import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const repoRoot = resolve(__dirname, '../..');

export default defineConfig({
  envDir: repoRoot,
  envPrefix: ['VITE_'],
  plugins: [react()],
  server: {
    /** Escucha en IPv4 para que http://127.0.0.1:5173 y http://localhost:5173 funcionen igual */
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
  },
});