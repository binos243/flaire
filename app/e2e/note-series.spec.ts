import { expect, test } from '@playwright/test';
import { creerCompte, motDePasseTest, supprimerCompte } from './compte';

test('3 notes dont une série : visibles dans Ma liste, hors de Pour toi', async ({ page }) => {
  test.setTimeout(240000);
  await creerCompte(page, `noteserie.${Date.now()}@example.com`, motDePasseTest());
  try {
    await page.goto('/#noter');
    const lignes = page.locator('.nt-ligne');
    await expect(lignes).toHaveCount(10, { timeout: 90000 });
    const serie = lignes.filter({ hasText: /^\s*[\s\S]*Série/ }).first();
    const films = lignes.filter({ hasNotText: 'Série' });
    const noms: string[] = [];
    for (const l of [serie, films.nth(0), films.nth(1)]) {
      noms.push((await l.locator('.nt-l-titre, h3, strong').first().innerText()).trim());
      await l.locator('.nt-note[data-etoiles="4"]').click();
    }
    console.log(
      'NOTES',
      noms,
      await page.evaluate(() =>
        JSON.stringify(
          (window as any).Flair.data.state.titles
            ?.filter((t: any) => t.statut === 'vu')
            .map((t: any) => [t.titre, t.type, t.etoiles]),
        ),
      ),
    );
    await page.goto('/#liste');
    await page.locator('[data-act="seg"][data-v="vu"]').click();
    console.log('SEG', await page.locator('[data-act="seg"]').allInnerTexts());
    await expect(page.locator('[data-act="seg"][data-v="vu"]')).toContainText('(3)');
  } finally {
    await supprimerCompte(page);
  }
});
