// Lot 3, F2 : interrupteurs éteints. « Flair+ », « 2,99 », « 19,99 » et « essai » n'apparaissent sur aucune route,
// et #flairplus renvoie vers Pour toi. Les interrupteurs sont lus dans la page du test (jamais allumés en vrai).
import { expect, test } from '@playwright/test';
import { creerCompte, motDePasseTest, supprimerCompte } from './compte';
import { nouvelleSimul, simuler } from './lot3-simul';

const ROUTES = ['pour-toi', 'noter', 'ensemble', 'chercher', 'liste', 'profil'];

test('interrupteurs éteints : aucune trace de Seriiz+, #flairplus renvoie vers Pour toi', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(240000);
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await simuler(page, nouvelleSimul(), baseURL as string);
  try {
    await creerCompte(page, `lot3i.${Date.now()}@example.com`, motDePasseTest());
    for (const r of ROUTES) {
      await page.evaluate((h) => {
        location.hash = h;
      }, `#${r}`);
      await expect.poll(() => page.evaluate(() => location.hash)).toBe(`#${r}`);
      await page.waitForTimeout(800);
      const texte = await page.locator('body').innerText();
      expect(texte, `route ${r}`).not.toMatch(/Flair\+|2,99|19,99|essai/i);
      expect(texte, `route ${r}`).not.toMatch(/Sponsorisé/);
    }
    // Profil : aucune ligne Flair+ ni crayon d'avatar.
    await page.evaluate(() => {
      location.hash = '#profil';
    });
    await expect(page.locator('[data-pf="profil"]')).toBeVisible({ timeout: 30000 });
    await expect(page.locator('[data-pf="crayon"]')).toHaveCount(0);
    await expect(page.locator('[data-ilot="flairplus-ligne"] > *')).toHaveCount(0);
    // La route #flairplus renvoie vers Pour toi, sans message.
    await page.evaluate(() => {
      location.hash = '#flairplus';
    });
    await expect.poll(() => page.evaluate(() => location.hash)).toBe('#pour-toi');
    await expect(page.locator('[data-ilot="flairplus"]')).toHaveCount(0);
    // Même par adresse directe, après rechargement.
    await page.goto('/#flairplus');
    await expect
      .poll(() => page.evaluate(() => location.hash), { timeout: 20000 })
      .toBe('#pour-toi');
    expect(erreurs).toEqual([]);
  } finally {
    await supprimerCompte(page).catch(() => undefined);
  }
});
