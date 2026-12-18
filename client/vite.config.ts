import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
export default defineConfig(({ mode }) => {
  const envDir = path.resolve(import.meta.dirname, '..');
  const env = loadEnv(mode, envDir, ['PORT', 'CLIENT_URL']);
  const client = new URL(env.CLIENT_URL || 'http://127.0.0.1:5182');
  return {
    envDir,
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'react-core',
                test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              },
            ],
          },
        },
      },
    },
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        shared: path.resolve(envDir, 'shared/src/index.ts'),
        '@': path.resolve(import.meta.dirname, 'src'),
      },
    },
    server: {
      port: Number(client.port || 5173),
      host: client.hostname === '127.0.0.1' ? '127.0.0.1' : 'localhost',
      strictPort: true,
      proxy: { '/api': { target: 'http://127.0.0.1:' + (env.PORT || 5108), changeOrigin: true } },
    },
  };
});
