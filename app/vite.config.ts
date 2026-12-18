declare const process: { env: Record<string, string | undefined> };

import { resolve } from 'node:path';
import preact from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';

/* Numéro de version de chaque construction : l'appli le compare à version.json pour se recharger si elle est en retard. */
const VERSION = Date.now().toString(36);

export default defineConfig({
  base: process.env.FLAIR_BASE ?? '/',
  define: { __VERSION__: JSON.stringify(VERSION) },
  plugins: [
    preact(),
    {
      name: 'version-json',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'version.json',
          source: JSON.stringify({ v: VERSION }),
        });
      },
    },
  ],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        admin: resolve(__dirname, 'admin.html'),
        adminCourt: resolve(__dirname, 'admin/index.html'),
      },
    },
  },
  server: { fs: { allow: ['..'] } },
  test: { include: ['tests/**/*.test.ts'] },
});
