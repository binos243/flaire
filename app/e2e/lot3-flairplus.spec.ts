// Lot 3, F2 : Flair+ (page, essai, achat, annulation, offre à 30 notes). Compte @example.com créé par l'interface,
// supprimé à la fin même en échec. Le serveur de paiement est simulé dans la page du test seulement (lot3-simul.ts).
import { expect, type Page, test } from '@playwright/test';
import { creerCompte, motDePasseTest, supprimerCompte } from './compte';
import { GRATUIT, type Moi, nouvelleSimul, simuler } from './lot3-simul';

test.use({ deviceScaleFactor: 2 });
const CAPTURES = '../docs/captures/lot3';
const dans7Jours = (): string => new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();

async function ouvrir(page: Page, hash: string) {
  await page.evaluate((h) => {
    location.hash = h;
  }, hash);
}

test('achat de l’essai, retour, puis annulation par le portail : 3 touchers au plus', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(240000);
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  const essai: Moi = {
    actif: true,
    statut: 'essai',
    fin_periode: dans7Jours(),
    essai_possible: false,
    debloque_jusqua: null,
  };
  const sim = nouvelleSimul({
    interrupteurs: { flairplus_actif: true, pub_active: false, sponsorise_actif: false },
    moiApres: essai,
    moiApresPortail: { ...GRATUIT, essai_possible: false, statut: 'annule' },
  });
  await simuler(page, sim, baseURL as string);
  try {
    await creerCompte(page, `lot3f.${Date.now()}@example.com`, motDePasseTest());
    await page.goto('/#profil');
    let touchers = 0;
    const toucher = async (loc: ReturnType<Page['locator']>) => {
      touchers++;
      await loc.click();
    };

    // Profil : la ligne Flair+ propose la page (non abonné, interrupteur allumé).
    const ligne = page.locator('#view button.pf-ligne', { hasText: 'Voir ce que Seriiz+ ajoute.' });
    await expect(ligne).toBeVisible({ timeout: 30000 });
    await toucher(ligne);

    // Page Flair+ : dans l'ordre de la maquette, sans alertes ni « Préviens-moi ».
    const page_ = page.locator('[data-fp="page"]');
    await expect(page_.getByRole('heading', { name: 'Seriiz+', level: 1 })).toBeVisible();
    await expect(page_).toContainText('Ce qui reste gratuit pour toujours');
    await expect(page_).toContainText('Ce que Seriiz+ ajoute');
    await expect(page_).toContainText('Essaie 7 jours');
    await expect(page_).toContainText('puis 19,99 € par an (1,67 € par mois)');
    await expect(page_).toContainText('puis 2,99 € par mois');
    await expect(page_).not.toContainText(/alerte|Préviens-moi/i);
    // Barre fixe « Essayer 7 jours » au-dessus de la barre d'onglets.
    const barre = page.locator('[data-fp="barre"]');
    await expect(barre).toBeVisible();
    const bb = (await barre.boundingBox()) as { y: number; height: number };
    const tabs = (await page.locator('.tabs').boundingBox()) as { y: number };
    expect(bb.y + bb.height).toBeLessThanOrEqual(tabs.y + 1);
    await page.screenshot({ path: `${CAPTURES}/flairplus.png` });

    // Achat de l'essai : paiement intercepté, retour sur ?flairplus=merci.
    await toucher(page.locator('[data-fp="barre-essai"]'));
    await expect(page.locator('[data-fp="merci"], [data-fp="verif"]').first()).toBeVisible({
      timeout: 20000,
    });
    await expect(page.locator('[data-fp="merci"]')).toContainText(
      'Ton essai commence. Il finit le',
      {
        timeout: 20000,
      },
    );
    expect(sim.paiements).toEqual([{ formule: 'annuel', essai: true }]);

    // Retour à Pour toi, puis Profil : la ligne dit l'essai.
    await page
      .locator('[data-fp="merci"]')
      .getByRole('button', { name: 'Retour à Pour toi' })
      .click();
    await expect.poll(() => page.evaluate(() => location.hash)).toBe('#pour-toi');
    await ouvrir(page, '#profil');
    const ligneEssai = page.locator('#view details.pf-ligne', { hasText: 'Essai Seriiz+, encore' });
    await expect(ligneEssai).toBeVisible({ timeout: 20000 });
    await expect(ligneEssai).toContainText('encore 6 jours');

    // Annulation : 2 touchers (la ligne, puis « Gérer mon abonnement »), portail intercepté.
    touchers = 0;
    await toucher(ligneEssai.locator('summary'));
    await toucher(ligneEssai.getByRole('button', { name: 'Gérer mon abonnement' }));
    await expect(
      page.locator('#view button.pf-ligne', { hasText: 'Voir ce que Seriiz+ ajoute.' }),
    ).toBeVisible({
      timeout: 20000,
    });
    expect(sim.portails).toBe(1);
    expect(touchers).toBeLessThanOrEqual(3);
    expect(await page.evaluate(() => location.hash)).toBe('#profil');
    expect(erreurs).toEqual([]);
  } finally {
    await supprimerCompte(page).catch(() => undefined);
  }
});

test('abonné : page Seriiz+ et ligne du Profil ; sans essai, deux prix', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(240000);
  const actif: Moi = {
    actif: true,
    statut: 'actif',
    fin_periode: dans7Jours(),
    essai_possible: false,
    debloque_jusqua: null,
  };
  const sim = nouvelleSimul({
    interrupteurs: { flairplus_actif: true, pub_active: false, sponsorise_actif: false },
    moi: { ...GRATUIT, essai_possible: false },
  });
  await simuler(page, sim, baseURL as string);
  try {
    await creerCompte(page, `lot3g.${Date.now()}@example.com`, motDePasseTest());
    // Sans droit à l'essai : deux prix sans l'essai, et aucune barre fixe.
    await page.goto('/#flairplus');
    const p = page.locator('[data-fp="page"]');
    await expect(p).toContainText('19,99 € par an', { timeout: 30000 });
    await expect(p).toContainText('2,99 € par mois');
    await expect(p).toContainText('sans durée minimale');
    await expect(page.locator('[data-fp="barre"]')).toHaveCount(0);
    // Abonné : bandeau, gestion, liste.
    sim.moi = actif;
    // Un simple changement de hash ne relit pas l'abonnement : on recharge, comme un retour dans l'appli.
    await page.reload();
    await expect(page.locator('[data-fp="merci-abonne"]')).toContainText(
      "Merci d'être là. Tout est débloqué.",
      {
        timeout: 30000,
      },
    );
    await expect(p).toContainText('Gérer mon abonnement');
    await expect(p).toContainText('Plus de filtres');
    await expect(p).toContainText('Modifier mon avatar');
    await expect(p).toContainText('Mes statistiques');
    await expect(p).not.toContainText(/alerte|Préviens-moi/i);
    await page.screenshot({ path: `${CAPTURES}/flairplus-abonne.png` });
    // Profil : « Flair+ actif », crayon de l'avatar (palette), pas de feuille Flair+.
    await ouvrir(page, '#profil');
    await expect(
      page.locator('#view details.pf-ligne', { hasText: 'Seriiz+ actif' }),
    ).toBeVisible();
    // Non abonné avec interrupteur allumé : le crayon ouvre la feuille d'une fonction.
    sim.moi = { ...GRATUIT, essai_possible: false };
    await page.goto('/#profil');
    await expect(
      page.locator('#view button.pf-ligne', { hasText: 'Voir ce que Seriiz+ ajoute.' }),
    ).toBeVisible({
      timeout: 30000,
    });
  } finally {
    await supprimerCompte(page).catch(() => undefined);
  }
});

test('offre d’essai : aucune avant 30 notes, une à 30 notes à la place de la bannière', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(300000);
  const sim = nouvelleSimul({
    interrupteurs: { flairplus_actif: true, pub_active: false, sponsorise_actif: false },
    retourPaiement: `${baseURL}/?flairplus=annule`,
  });
  await simuler(page, sim, baseURL as string);
  try {
    await creerCompte(page, `lot3h.${Date.now()}@example.com`, motDePasseTest());
    // Le nombre de notes lu par l'écran de récompense est piloté depuis le test.
    await page.evaluate(() => {
      const w = window as unknown as {
        __notes: number;
        Flair: { actions: { resume(): unknown } };
      };
      w.__notes = 5;
      w.Flair.actions.resume = () => ({ notes: w.__notes, fiabilite: null, traits: [] });
    });
    const serie = async (apres: number) => {
      // La liste de 10 titres s'affiche à l'arrivée : plus de bouton avant la série.
      await expect(page.locator('.nt-ligne').first()).toBeVisible({ timeout: 90000 });
      for (let i = 0; i < 10; i++) {
        if (i === 9)
          await page.evaluate(
            (n) => ((window as unknown as { __notes: number }).__notes = n),
            apres,
          );
        await page
          .locator('.nt-ligne:not(.nt-ligne-faite) .nt-note[data-etoiles="3"]')
          .first()
          .click();
      }
      await expect(page.locator('.nt-recompense')).toBeVisible({ timeout: 30000 });
    };
    await ouvrir(page, '#noter');
    await serie(15);
    await expect(page.locator('.nt-recompense')).toContainText(/\S/);
    await page.waitForTimeout(1500);
    await expect(page.locator('[data-fp="offre"]')).toHaveCount(0);
    // Passage de 25 à 35 notes : l'offre arrive.
    await page.evaluate(() => ((window as unknown as { __notes: number }).__notes = 25));
    await page
      .getByRole('button', { name: /^Noter \d+ titres de plus$/ })
      .first()
      .click();
    await expect(page.locator('.nt-ligne').first()).toBeVisible({ timeout: 90000 });
    for (let i = 0; i < 10; i++) {
      if (i === 9)
        await page.evaluate(() => ((window as unknown as { __notes: number }).__notes = 35));
      await page
        .locator('.nt-ligne:not(.nt-ligne-faite) .nt-note[data-etoiles="3"]')
        .first()
        .click();
    }
    const offre = page.locator('[data-fp="offre"]');
    await expect(offre).toBeVisible({ timeout: 30000 });
    await expect(offre).toContainText('Tu as noté 30 titres');
    await expect(offre).toContainText('Pour te remercier : 7 jours de Seriiz+, sans carte.');
    await page.getByRole('button', { name: 'Essayer 7 jours' }).click();
    await expect.poll(() => sim.paiements.length).toBe(1);
    expect(sim.paiements[0]).toEqual({ formule: 'annuel', essai: true });
    // Retour annulé : message clair, bouton pour revoir les prix.
    await expect(page.locator('[data-fp="annule"]')).toContainText(
      "Paiement annulé. Rien n'a été prélevé.",
      {
        timeout: 20000,
      },
    );
    await page.getByRole('button', { name: 'Revoir les prix' }).click();
    await expect(page.locator('[data-fp="page"]')).toContainText('Essaie 7 jours');
  } finally {
    await supprimerCompte(page).catch(() => undefined);
  }
});
