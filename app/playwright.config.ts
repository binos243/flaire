import { defineConfig } from '@playwright/test';

export default defineConfig({
  // Une relance : les parcours avec compte dépendent du vrai serveur et de l'ancien accueil (réécrit au lot 2).
  retries: 1,
  testDir: 'e2e',
  timeout: 90000,
  use: {
    viewport: { width: 390, height: 844 },
    baseURL: 'http://localhost:4173',
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
    timeout: 120000,
  },
});
