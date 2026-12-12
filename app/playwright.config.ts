import { defineConfig } from '@playwright/test';

// Port et dossier de construction réglables (FLAIR_PORT, FLAIR_OUT) : deux personnes peuvent lancer les e2e en parallèle.
const port = process.env.FLAIR_PORT || '4173';
const sortie = process.env.FLAIR_OUT || 'dist';

export default defineConfig({
  // Une relance : les parcours avec compte dépendent du vrai serveur et de l'ancien accueil (réécrit au lot 2).
  retries: 1,
  testDir: 'e2e',
  timeout: 90000,
  use: {
    viewport: { width: 390, height: 844 },
    baseURL: `http://localhost:${port}`,
  },
  webServer: {
    command: `npx vite build --outDir ${sortie} && npx vite preview --outDir ${sortie} --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    timeout: 120000,
  },
});
