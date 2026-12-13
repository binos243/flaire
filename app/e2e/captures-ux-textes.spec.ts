// Captures mobiles (390 × 844) de la refonte des textes : arrivée, révélation, visite (bulles 1 et 3), Pour toi et Ensemble
// sans e-mail. Lancé seulement avec PW_CAPTURES=1 ; un compte anonyme est créé sur le vrai serveur, puis supprimé.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { supprimerAnonyme } from './compte';

test.skip(!process.env.PW_CAPTURES, 'captures : définir PW_CAPTURES=1');
test.use({ deviceScaleFactor: 2 });

const DOSSIER = fileURLToPath(new URL('../../docs/captures/ux-textes/', import.meta.url));
mkdirSync(DOSSIER, { recursive: true });
const ORPHELINS: string[] = [];
test.afterAll(() => {
  expect(ORPHELINS).toEqual([]);
});

test('captures ux-textes', async ({ page }) => {
  test.setTimeout(240000);
  const bulle = page.getByTestId('visite-bulle');
  const photo = async (nom: string) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${DOSSIER}${nom}.png` });
  };
  try {
    await page.goto('/');
    await expect(page.locator('.ac-tuile').first()).toBeVisible({ timeout: 20000 });
    await photo('arrivee');
    for (let i = 0; i < 3; i++) await page.locator('.ac-tuile').nth(i).click();
    await page.getByRole('button', { name: 'Voir mes recommandations' }).click();
    await expect(page.locator('.ac-titre')).toHaveCount(3);
    await page.waitForTimeout(800);
    await photo('revelation');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await photo('revelation-bas');
    await page.locator('[data-act="sans-email"]').click();
    await expect(page.locator('.pt-big:not(.pt-gris)').first()).toBeVisible({ timeout: 60000 });
    await expect(bulle).toHaveAttribute('data-etape', 'chiffre', { timeout: 30000 });
    await photo('visite-bulle-1');
    await bulle.getByRole('button', { name: 'Suivant' }).click();
    await bulle.getByRole('button', { name: 'Suivant' }).click();
    await expect(bulle).toHaveAttribute('data-etape', 'noter');
    await photo('visite-bulle-3');
    await bulle.getByRole('button', { name: 'Passer' }).click();
    await expect(bulle).toHaveCount(0);
    await page.evaluate(() => {
      const y =
        document.querySelector('[data-verrou="pour_toi"]')?.getBoundingClientRect().top ?? 0;
      window.scrollBy(0, y - 200);
    });
    await page.waitForTimeout(400);
    await photo('pour-toi-anonyme');
    await page.goto('/#ensemble');
    await expect(page.locator('[data-so="exemple"]')).toBeVisible({ timeout: 30000 });
    await page.waitForTimeout(500);
    await photo('ensemble-anonyme');
  } finally {
    await supprimerAnonyme(page, ORPHELINS);
  }
});
