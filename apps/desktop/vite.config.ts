import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import electron from 'vite-plugin-electron/simple';

export default defineConfig({
  resolve: {
    alias: {
      '@phonebridge/protocol': new URL('../../packages/protocol/src/index.ts', import.meta.url).pathname,
    },
  },
  plugins: [
    react(),
    electron({
      main: { entry: 'src/main/index.ts' },
      preload: { input: 'src/preload/index.ts' },
    }),
  ],
  build: { outDir: 'dist' },
});
