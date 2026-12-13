import { expect, test } from '@playwright/test';
import { creerCompte, motDePasseTest, supprimerCompte } from './compte';

const OUT = '/tmp/claude-0/s/564602802141/scratchpad/lot1-code';
const KNOWN_404 = '/rest/v1/rpc/evenement';

test.use({ deviceScaleFactor: 2 });

test('cartes à un seul chiffre, Déjà vu, 5 onglets, actions', async ({ page }) => {
  test.setTimeout(240000);
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => {
    if (
      m.type() === 'error' &&
      !m.location().url.includes(KNOWN_404) &&
      !/supabase|tmdb|Failed to load/.test(m.location().url + m.text())
    )
      erreurs.push(m.text());
  });
  const email = `m3.${Date.now()}@example.com`;
  await creerCompte(page, email, motDePasseTest());
  try {
    // Barre à 5 onglets, loupe en haut
    await expect(page.locator('.tabs a')).toHaveText([
      'Pour toi',
      'Noter',
      'Ensemble',
      'Ma liste',
      'Profil',
    ]);
    await expect(page.locator('a.loupe[aria-label="Chercher un titre"]')).toBeVisible();

    // Un seul nombre par carte, ni pourcentage ni « Pari »
    const cartes = page.locator('#view .card');
    const n = await cartes.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const c = cartes.nth(i);
      expect(await c.locator('.nb').count()).toBe(1);
      const txt = await c.innerText();
      expect(txt).not.toMatch(/%|Pari|chances d/);
      expect((txt.match(/\d,\d/g) || []).length).toBe(1);
    }
    // Badge Valeur sûre : zone tactile de 44 px
    for (const b of await page.locator('#view .bdg:visible').all()) {
      const r = await b.boundingBox();
      expect(r?.height).toBeGreaterThanOrEqual(44);
    }
    const oeil = await page.locator('#view .eyeb').first().boundingBox();
    expect(oeil?.width).toBeGreaterThanOrEqual(44);
    expect(oeil?.height).toBeGreaterThanOrEqual(44);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${OUT}/pour-toi.png` });

    // window.Flair.actions : les 8 fonctions du lot 1 (le lot 3 en ajoute d'autres)
    const noms = await page.evaluate(() =>
      Object.keys((window as unknown as { Flair: { actions: object } }).Flair.actions).sort(),
    );
    expect(noms).toEqual(
      expect.arrayContaining([
        'annuler',
        'fileNoter',
        'marquer',
        'noter',
        'ouvrir',
        'rendre',
        'resume',
        'valeurSurePerso',
      ]),
    );

    // Déjà vu depuis une carte : disparaît de Pour toi, de Noter et de la recherche, jamais compté comme note
    const notesAvant = await page.evaluate(
      () =>
        (
          window as unknown as { Flair: { actions: { resume(): { notes: number } } } }
        ).Flair.actions.resume().notes,
    );
    const premiere = cartes.first();
    const id = await premiere.locator('.eyeb').getAttribute('data-id');
    const titre = (await premiere.locator('.ct').innerText()).trim();
    await premiere.locator('.eyeb').click();
    // « Déjà vu » ouvre la feuille de note ; « Je ne sais plus » garde le Déjà vu sans note
    const feuilleVu = page.getByRole('dialog', {
      name: /Tu l.as vu \? Quelle note lui donnes-tu \?/,
    });
    await expect(feuilleVu).toBeVisible();
    await feuilleVu.getByRole('button', { name: 'Je ne sais plus' }).click();
    await expect(feuilleVu).toHaveCount(0);
    await expect(page.locator(`#view .card [data-id="${id}"]`)).toHaveCount(0);
    const file = await page.evaluate(async () => {
      const a = (
        window as unknown as {
          Flair: { actions: { fileNoter(n: number): Promise<{ id: string }[]> } };
        }
      ).Flair.actions;
      return (await a.fileNoter(60)).map((t) => t.id);
    });
    expect(file).toContain(id); // un Déjà vu sans note passe en tête de Noter (« Tu l'as vu : quelle note ? »)
    await page.goto('/#chercher');
    await page.fill('#q', titre.slice(0, 12));
    await page.getByRole('button', { name: 'Chercher', exact: true }).click();
    await expect(page.locator('#view .lrow').filter({ hasText: titre })).toHaveCount(0);
    const notesApres = await page.evaluate(
      () =>
        (
          window as unknown as { Flair: { actions: { resume(): { notes: number } } } }
        ).Flair.actions.resume().notes,
    );
    expect(notesApres).toBe(notesAvant);

    // Noter : l'emplacement de l'îlot
    await page.goto('/#noter');
    await expect(page.locator('[data-ilot="noter"]')).toHaveCount(1);

    // Fiche
    await page.goto('/#pour-toi');
    await expect(page.locator('#view .card').first()).toBeVisible();
    await page.locator('#view .card .pbtn').first().click();
    await expect(page.locator('#sheet .fbar')).toBeVisible();
    await expect(page.locator('#sheet .vphrase')).toContainText('Tu lui mettrais');
    await expect(page.locator('.toast-act')).toHaveCount(0, { timeout: 10000 });
    await page.waitForTimeout(600);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${OUT}/fiche.png` });
    await page.keyboard.press('Escape');

    // Ensemble sans partenaire : invitation, code après « Inviter »
    await page.goto('/#ensemble');
    await expect(page.getByRole('heading', { name: 'Regarder à deux' })).toBeVisible();
    await expect(page.locator('#my-code')).toHaveCount(0);
    await page.getByRole('button', { name: 'Inviter', exact: true }).click();
    await expect(page.locator('#my-code')).toBeVisible();
    await page.screenshot({ path: `${OUT}/ensemble.png` });
    expect(erreurs).toEqual([]);
  } finally {
    await supprimerCompte(page);
  }
});
