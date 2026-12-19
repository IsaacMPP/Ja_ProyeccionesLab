import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  base: './',
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, 'src/shared'),
      '@data': path.resolve(__dirname, 'src/data'),
      '@renderer': path.resolve(__dirname, 'src/renderer'),
      '@projection': path.resolve(__dirname, 'src/projection'),
      '@modules': path.resolve(__dirname, 'src/modules'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        operator: path.resolve(__dirname, 'index.html'),
        projection: path.resolve(__dirname, 'projection.html'),
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
