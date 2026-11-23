import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Read API_PORT from the root .env so the proxy follows the API port.
  const env = loadEnv(mode, '..', '');
  const apiPort = env.API_PORT || '4100';
  return {
    plugins: [react()],
    server: {
      port: 5174,
      strictPort: true,
      proxy: {
        '/api': `http://localhost:${apiPort}`,
      },
    },
  };
});
