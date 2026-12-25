import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import electron from 'vite-plugin-electron/simple';

const protocolEntry = fileURLToPath(new URL('../../packages/protocol/src/index.ts', import.meta.url));
const alias = { '@phonebridge/protocol': protocolEntry };

// Main and preload both have an index.ts entry, so give each a distinct output name.
// Electron's package.json#main is dist-electron/main.js and the preload path in main/index.ts is dist-electron/preload.js.
const electronOutput = (name: string) => ({
  build: {
    rollupOptions: {
      output: {
        format: 'cjs' as const,
        entryFileNames: name,
      },
    },
  },
});

export default defineConfig({
  resolve: { alias },
  plugins: [
    react(),
    electron({
      main: {
        entry: 'src/main/index.ts',
        vite: {
          resolve: { alias },
          ...electronOutput('main.js'),
        },
      },
      preload: {
        input: 'src/preload/index.ts',
        vite: {
          resolve: { alias },
          ...electronOutput('preload.js'),
        },
      },
    }),
  ],
  build: { outDir: 'dist' },
});
