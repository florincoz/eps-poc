import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // Each frontend keeps its own dependency cache so the dev servers can run side by side.
  cacheDir: '../../node_modules/.vite/dashboard-app',
  server: { port: 5174, strictPort: true },
});
