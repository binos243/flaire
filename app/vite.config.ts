declare const process: { env: Record<string, string | undefined> };

import preact from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: process.env.FLAIR_BASE ?? '/',
  plugins: [preact()],
  server: { fs: { allow: ['..'] } },
  test: { include: ['tests/**/*.test.ts'] },
});
