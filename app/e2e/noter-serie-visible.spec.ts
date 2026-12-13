// Régression « la note d'une série n'apparaît nulle part » : 3 notes dont une série dans Noter, puis
// Ma liste (Notés), compteur du Profil (résumé) et rechargement. Compte @example.com créé puis supprimé.
import { expect, test } from '@playwright/test';
import { creerCompte, motDePasseTest, supprimerCompte } from './compte';

test('3 notes dont une série : Ma liste, compteur et rechargement les gardent', async ({
  page,
}) => {
  test.setTimeout(240000);
  await creerCompte(page, `noteserie.${Date.now()}@example.com`, motDePasseTest());
  try {
    await page.goto('/#noter');
    const lignes = page.locator('.nt-ligne');
    await expect(lignes).toHaveCount(10, { timeout: 90000 });
    const serie = lignes.filter({ hasText: 'Série' }).first();
    const films = lignes.filter({ hasNotText: 'Série' });
    const noms: string[] = [];
    for (const l of [serie, films.nth(0), films.nth(1)]) {
      noms.push((await l.locator('.nt-l-titre, h3, strong').first().innerText()).trim());
      await l.locator('.nt-note[data-etoiles="4"]').click();
    }
    const fenetre = () =>
      (
        window as unknown as {
          Flair: { actions: { resume(): Promise<{ notes: number }> } };
        }
      ).Flair.actions.resume();
    const verifier = async () => {
      await page.goto('/#liste');
      await page.locator('[data-act="seg"][data-v="vu"]').click();
      // 3 coups de cœur du questionnaire + 3 notes
      await expect(page.locator('[data-act="seg"][data-v="vu"]')).toContainText('(6)', {
        timeout: 20000,
      });
      for (const n of noms) await expect(page.locator('#view')).toContainText(n);
      expect((await page.evaluate(fenetre)).notes).toBe(6);
    };
    await verifier();
    await page.reload();
    await verifier();
  } finally {
    await supprimerCompte(page);
  }
});
