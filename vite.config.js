import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the React app runs on :5173 and proxies API and uploaded media to the hosted Node server.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'https://cinenova-api-inky.onrender.com',
      '/uploads': 'https://cinenova-api-inky.onrender.com',
    },
  },
  build: { outDir: 'dist', sourcemap: false },
});
