// Lot 6 : zones tactiles d'au moins 44 x 44 px (Profil, import, liens TMDB / JustWatch, petites cartes).
import { expect, type Locator, test } from '@playwright/test';
import { creerCompte, motDePasseTest, supprimerCompte } from './compte';

async function mesure(l: Locator) {
  return l.first().evaluate((el) => {
    for (let p = el.parentElement; p; p = p.parentElement)
      if (p instanceof HTMLDetailsElement) p.open = true;
    const r = el.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), t: el.outerHTML.slice(0, 80) };
  });
}

test('zones tactiles >= 44 px', async ({ page }) => {
  test.setTimeout(240000);
  await creerCompte(page, `lot6z.${Date.now()}@example.com`, motDePasseTest());
  const trouves: string[] = [];
  try {
    await page.goto('/#profil');
    // Ouvre tous les réglages repliés.
    await expect(page.locator('details > summary').first()).toBeVisible({ timeout: 30000 });
    const cibles: [string, Locator][] = [
      ['grille stricte', page.locator('label.sw:has([data-act="strict"])')],
      ['tout le catalogue', page.locator('label.sw:has([data-act="tout"])')],
      ['TMDB', page.locator('.pf-pied a[href*="themoviedb"]')],
      ['JustWatch', page.locator('.pf-pied a[href*="justwatch"]')],
      ['Importer (texte)', page.locator('button[data-act="import"]')],
      ['Importer (ligne)', page.locator('.pf-ligne:has-text("Importer mon historique")')],
    ];
    for (const [nom, l] of cibles) {
      if (!(await l.count())) {
        trouves.push(`${nom}: ABSENT`);
        continue;
      }
      let m = await mesure(l);
      for (let i = 0; i < 10 && m.w === 0; i++) {
        await page.waitForTimeout(500);
        m = await mesure(l);
      }
      trouves.push(`${nom}: ${m.w}x${m.h}`);
      expect(m.h, nom).toBeGreaterThanOrEqual(44);
      expect(m.w, nom).toBeGreaterThanOrEqual(44);
    }
    // Petites cartes : tout bouton / lien ouvrant une fiche, sur Profil et Pour toi.
    await page.goto('/#pourtoi');
    const cartes = page.locator('.pt-cards .ct, .pt-cards .pbtn');
    await expect(cartes.first()).toBeVisible({ timeout: 30000 });
    const dims = await cartes.evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return [Math.round(r.width), Math.round(r.height)];
      }),
    );
    trouves.push(
      `petites cartes: ${dims.length} boutons, min ${Math.min(...dims.map((d) => d[0]!))}x${Math.min(...dims.map((d) => d[1]!))}`,
    );
    for (const [w, h] of dims) {
      expect(w).toBeGreaterThanOrEqual(44);
      expect(h).toBeGreaterThanOrEqual(44);
    }
    for (const hash of ['#profil', '#pourtoi', '#/']) {
      await page.goto('/' + hash);
      await page.waitForTimeout(2500);
      const petits = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('button, a[href], input, [role="button"]')]
          .filter((e) => e.offsetParent !== null)
          .map((e) => {
            const r = e.getBoundingClientRect();
            return { w: Math.round(r.width), h: Math.round(r.height), t: e.outerHTML.slice(0, 90) };
          })
          .filter((x) => x.w < 44 || x.h < 44),
      );
      trouves.push(`${hash}: ${JSON.stringify(petits)}`);
    }
  } finally {
    console.log('MESURES\n' + trouves.join('\n'));
    await supprimerCompte(page).catch((e) => console.log('SUPPR ECHEC', e));
  }
});
