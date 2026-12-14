import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({
  plugins: [tailwindcss()],
  cacheDir: process.env.VITE_TEST_RUN === 'true' ? 'node_modules/.vite-e2e' : 'node_modules/.vite',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '^/api/': process.env.API_PROXY_TARGET || 'http://127.0.0.1:5000' },
  },
  build: { chunkSizeWarningLimit: 650 },
});
