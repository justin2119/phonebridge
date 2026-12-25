import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import electron from 'vite-plugin-electron/simple';

const protocolEntry = fileURLToPath(new URL('../../packages/protocol/src/index.ts', import.meta.url));
const alias = { '@phonebridge/protocol': protocolEntry };

export default defineConfig({
  resolve: { alias },
  plugins: [
    react(),
    electron({
      main: {
        entry: 'src/main/index.ts',
        vite: { resolve: { alias } },
      },
      preload: {
        input: 'src/preload/index.ts',
        vite: { resolve: { alias } },
      },
    }),
  ],
  build: { outDir: 'dist' },
});
