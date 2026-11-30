import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import configuredUrls from './backend.config.json' with { type: 'json' };

const backendUrls: Readonly<Record<string, string>> = configuredUrls;

export default defineConfig(({ command, mode }) => {
  const stages = ['dev', 'test', 'beta', 'release'];
  const profile = loadEnv(mode, '.', 'BIFANG_STAGE').BIFANG_STAGE ??
    (stages.includes(mode) ? mode : command === 'serve' ? 'dev' : 'release');
  if (!stages.includes(profile)) throw new Error('BIFANG_STAGE 应为 dev、test、beta 或 release');
  return {
    plugins: [react()],
    clearScreen: false,
    server: { host: '127.0.0.1', port: 1420, strictPort: true },
    define: {
      __BIFANG_API_BASE_URL__: JSON.stringify(Object.hasOwn(backendUrls, profile) ? backendUrls[profile] : null),
    },
  };
});
