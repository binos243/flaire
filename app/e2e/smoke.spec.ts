import { expect, type Page, test } from '@playwright/test';
import { supprimerAnonyme } from './compte';

// La RPC « evenement » (mesure.js) n'existe pas encore sur le serveur : 404 connu, à retirer une fois la migration appliquée.
const KNOWN_404 = '/rest/v1/rpc/evenement';
const OUT = 'e2e/captures';

async function firstScreen(page: Page, url: string, name: string, errors: string[]) {
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.location().url.includes(KNOWN_404))
      errors.push(`${name}: ${m.text()} ${m.location().url}`);
  });
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await page.goto(url);
  await expect(page.locator('.ac-hero h1')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  return page.locator('.ac-grille').first().innerText();
}

test('premier écran : l’accueil, sans erreur', async ({ page }) => {
  const errors: string[] = [];
  await firstScreen(page, '/', 'nouvelle', errors);
  expect(await page.locator('.ac-hero h1').textContent()).toBe(
    'Note ce que tu as vu. Découvre ce que tu vas aimer.',
  );
  expect(errors).toEqual([]);
});

test('la démo sans compte donne des recommandations', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.location().url.includes(KNOWN_404)) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  const tiles = page.locator('.ac-tuile');
  await expect(tiles.first()).toBeVisible();
  for (let i = 0; i < 3; i++) await tiles.nth(i).click();
  await page.getByRole('button', { name: 'Voir mes recommandations' }).click();
  await expect(page.locator('.ac-titre')).toHaveCount(3);
  await page.screenshot({ path: `${OUT}/demo-resultats.png` });
  expect(errors).toEqual([]);
  await supprimerAnonyme(page);
});
