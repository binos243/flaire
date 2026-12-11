import { expect, type Page, test } from '@playwright/test';

const LIVE = 'https://binos243.github.io/flaire/';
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
  await expect(page.locator('#d-h')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  return page.locator('#d-grid').innerText();
}

test('même premier écran que le site en ligne, sans erreur', async ({ page, browser }) => {
  const errors: string[] = [];
  const local = await firstScreen(page, '/', 'nouvelle', errors);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const livePage = await ctx.newPage();
  const live = await firstScreen(livePage, LIVE, 'en-ligne', errors);
  await ctx.close();
  expect(await page.locator('#d-h').textContent()).toBe('Touche 3 titres que tu adores.');
  expect(local).toBe(live);
  expect(errors).toEqual([]);
});

test('la démo sans compte donne des recommandations', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.location().url.includes(KNOWN_404)) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  const tiles = page.locator('[data-act="dpick"]');
  await expect(tiles.first()).toBeVisible();
  for (let i = 0; i < 3; i++) await tiles.nth(i).click();
  await expect(page.locator('#d-prog')).toContainText('3');
  await expect(page.locator('#d-results [role="listitem"]').first()).toBeVisible();
  expect(await page.locator('#d-results [role="listitem"]').count()).toBeGreaterThan(0);
  await page.screenshot({ path: `${OUT}/demo-resultats.png` });
  expect(errors).toEqual([]);
});
