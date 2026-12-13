// Parcours Noter : un compte @example.com voit tout de suite 10 titres à noter, les note sans quitter l'écran,
// voit la réponse et la prévision figée, puis la récompense. Compte anonyme simulé : 5 titres ouverts, 5 floutés
// sous un seul appel à l'e-mail, tout se débloque sans recharger. Feuille « Déjà vu ». Le compte de test est
// créé par l'interface puis supprimé par Profil à la fin.
import { expect, test } from '@playwright/test';
import { creerCompte, motDePasseTest, supprimerCompte } from './compte';

const CAPTURES = '../docs/captures/ux-textes';

type Fenetre = {
  Flair: {
    data: { state: { compte: { anonyme?: boolean } } };
    actions: { vuNoter(id: string, origine: string): Promise<string> };
  };
};

test('10 titres en liste, verrou anonyme, déblocage, récompense, feuille Déjà vu', async ({
  page,
}) => {
  test.setTimeout(300000);
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  const email = `noter.${Date.now()}@example.com`;
  await creerCompte(page, email, motDePasseTest());
  await page.goto('/#noter');
  await page.reload();
  await page.goto('/#noter');
  try {
    await expect(page.locator('[data-ilot="noter"]')).toBeVisible();
    // Plus de bouton intermédiaire : 10 lignes tout de suite.
    const lignes = page.locator('.nt-ligne');
    await expect(lignes).toHaveCount(10, { timeout: 90000 });
    await expect(page.getByRole('button', { name: /titres? de plus$/ })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Noter', exact: true })).toBeVisible();
    await expect(page.locator('[data-ilot="noter"]')).toContainText(
      'Note les films et séries que tu as vus. Chaque note rend tes recommandations plus justes.',
    );
    await expect(lignes.first().locator('.nt-note')).toHaveText([
      'Adoré',
      'Bien',
      'Bof',
      'Pas aimé',
    ]);
    await expect(lignes.first().getByRole('button', { name: 'Pas vu' })).toBeVisible();
    await expect(lignes.first().getByRole('button', { name: 'À voir' })).toBeVisible();
    await expect(lignes.first().getByRole('button', { name: 'Vu, je ne sais plus' })).toBeVisible();

    // Compte anonyme (simulé) : 5 ouverts, 5 floutés sous un seul bloc.
    await page.evaluate(() => {
      (window as unknown as Fenetre).Flair.data.state.compte.anonyme = true;
    });
    await expect(page.locator('[data-verrou]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('.nt-liste:not(.nt-flou) .nt-ligne')).toHaveCount(5);
    await expect(page.locator('.nt-flou .nt-ligne')).toHaveCount(5);
    await expect(page.getByText('5 titres de plus à noter')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Ajouter mon e-mail' })).toHaveCount(1);
    await page.screenshot({ path: `${CAPTURES}/noter-anonyme.png` });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.screenshot({ path: `${CAPTURES}/noter-anonyme-verrou.png` });
    await page.evaluate(() => window.scrollTo(0, 0));

    // Une note : la ligne garde la réponse et la prévision figée.
    await lignes.first().getByRole('button', { name: 'Adoré', exact: true }).click();
    await expect(lignes.first().locator('.nt-l-reponse')).toContainText(
      /^Adoré( · On avait prévu \d,\d : (vu juste|c'est noté, on corrige))?$/,
      { timeout: 15000 },
    );
    await expect(lignes.first().locator('.nt-l-reponse')).toContainText('On avait prévu');

    // Dès que le compte n'est plus anonyme, tout se débloque, sans recharger.
    await page.evaluate(() => {
      (window as unknown as Fenetre).Flair.data.state.compte.anonyme = false;
    });
    await expect(page.locator('[data-verrou]')).toHaveCount(0, { timeout: 5000 });
    await expect(page.locator('.nt-liste .nt-ligne')).toHaveCount(10);

    // Les 9 autres : la récompense arrive, avec la suite et la pub existantes.
    for (let i = 1; i < 10; i++) {
      await page
        .locator('.nt-ligne:not(.nt-ligne-faite) .nt-note[data-etoiles="3"]')
        .first()
        .click();
    }
    await expect(page.getByRole('heading', { name: /goûts ont bougé|^Merci/i })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByRole('button', { name: /^Noter \d+ titres? de plus$/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Voir mes recommandations' })).toBeVisible();
    await page.screenshot({ path: 'e2e/captures/lot1-noter-recompense.png' });

    // Feuille « Déjà vu » : les 4 notes, « Je ne sais plus », « Annuler ».
    const id = await page.evaluate(async () => {
      const a = (
        window as unknown as {
          Flair: { actions: { fileNoter(n: number): Promise<{ id: string }[]> } };
        }
      ).Flair.actions;
      return (await a.fileNoter(1))[0]?.id ?? null;
    });
    expect(id).not.toBeNull();
    await page.evaluate((i) => {
      void (window as unknown as Fenetre).Flair.actions.vuNoter(i as string, 'pour_toi');
    }, id);
    const feuille = page.getByRole('dialog');
    await expect(feuille).toContainText("Tu l'as vu ? Quelle note lui donnes-tu ?");
    await expect(feuille.locator('.vu-note')).toHaveText(['Adoré', 'Bien', 'Bof', 'Pas aimé']);
    await page.screenshot({ path: `${CAPTURES}/deja-vu-feuille.png` });
    await feuille.getByRole('button', { name: 'Annuler' }).click();
    await expect(feuille).toHaveCount(0);
    await page.evaluate((i) => {
      (window as unknown as { __issue: Promise<string> }).__issue = (
        window as unknown as Fenetre
      ).Flair.actions.vuNoter(i as string, 'pour_toi');
    }, id);
    await feuille.locator('.vu-note[data-etoiles="4"]').click();
    await expect(feuille).toContainText(
      /On avait prévu \d,\d : (vu juste|c'est noté, on corrige)\./,
      {
        timeout: 10000,
      },
    );
    await expect(feuille).toHaveCount(0, { timeout: 8000 });
    expect(
      await page.evaluate(() => (window as unknown as { __issue: Promise<string> }).__issue),
    ).toBe('note');
  } finally {
    await supprimerCompte(page);
  }
  expect(erreurs).toEqual([]);
});
