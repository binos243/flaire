// Lot 3, F2 : Profil, blocs 1 à 4. Compte @example.com créé par l'interface, supprimé à la fin même en échec.
// L'ADN fort est forcé dans la page seulement (modèle remplacé en mémoire) : aucune donnée serveur truquée.
import { expect, type Page, test } from '@playwright/test';
import { creerCompte, motDePasseTest, supprimerCompte } from './compte';
import { nouvelleSimul, simuler } from './lot3-simul';

test.use({ deviceScaleFactor: 2 });
const CAPTURES = '../docs/captures/lot3';
const INTERDITS = /modèle|intervalle|%|erreur moyenne/i;

type Act = Record<string, (...x: unknown[]) => Promise<unknown>>;

/** 12 titres recommandés puis notés par la voie « Je regarde » : ce sont de vraies prédictions vérifiées. */
async function semerPredictions(page: Page, etoiles: number[]): Promise<void> {
  const ids = (await page.evaluate(async (n) => {
    const a = (
      window as unknown as {
        Flair: { actions: { fileNoter(n: number): Promise<{ id: string }[]> } };
      }
    ).Flair.actions;
    return (await a.fileNoter(n)).map((t) => t.id);
  }, etoiles.length)) as string[];
  expect(ids.length).toBeGreaterThanOrEqual(etoiles.length);
  for (let i = 0; i < etoiles.length; i++) {
    await page.evaluate(
      async ([id, e]) => {
        const a = (window as unknown as { Flair: { actions: Act } }).Flair.actions;
        await a.jeRegarde?.(id, { origine: 'pour_toi', zone: 'carrousel', rang: 1 });
        await a.noter?.(id, e, 'lendemain');
      },
      [ids[i], etoiles[i]] as [string, number],
    );
  }
}

/** Remplace le modèle en mémoire : trois traits forts et sûrs, les autres pâles (l'ADN a toujours 13 lignes). */
async function forcerAdn(page: Page): Promise<void> {
  await page.evaluate(() => {
    const a = (
      window as unknown as { Flair: { actions: { modele(): { mu: number[]; S: number[][] } } } }
    ).Flair.actions;
    const m = structuredClone(a.modele());
    m.mu = m.mu.map((_, k) =>
      k === 1 ? 1.8 : k === 2 ? 1.4 : k === 9 ? -1.3 : k === 0 ? m.mu[0]! : 0.3,
    );
    m.S = m.S.map((ligne, k) =>
      ligne.map((v, j) => (j === k && k > 0 ? (k === 1 || k === 2 || k === 9 ? 0.01 : 0.6) : v)),
    );
    a.modele = () => m;
  });
}

const tout = (page: Page) => page.locator('#view').innerText();

test('Profil replié avec 13 traits, ADN ouvert, déception visible seulement si fiable', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(420000);
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  const sim = nouvelleSimul();
  await simuler(page, sim, baseURL as string);
  try {
    await creerCompte(page, `lot3p.${Date.now()}@example.com`, motDePasseTest());
    // 14 titres vérifiés dont 4 ratés (3 ou 4 étoiles : aimés ; 1 ou 2 : déçus).
    await semerPredictions(page, [4, 4, 3, 4, 3, 3, 4, 4, 3, 2, 1, 3, 4, 2]);
    await forcerAdn(page);
    await page.evaluate(() => {
      location.hash = '#noter';
    });
    await page.evaluate(() => {
      location.hash = '#profil';
    });
    const bloc = page.locator('[data-pf="profil"]');
    await expect(bloc).toBeVisible({ timeout: 30000 });
    await expect(bloc).toHaveAttribute('data-etat', 'complet');
    await expect(page.locator('[data-pf="archetype"]')).toHaveText(/\S/);

    // Replié : 3 traits forts, le bloc « vu juste » finit au-dessus de la barre d'onglets.
    await expect(page.locator('#adn .pf-trait')).toHaveCount(3);
    const justesse = page.locator('#justesse');
    await expect(justesse).toContainText(/On a vu juste \d+ fois sur 10 pour toi/);
    await expect(justesse).toContainText('Sur tes 14 prévisions vérifiées.');
    // Le bloc peut être redessiné une fois quand les données arrivent : on mesure avec une nouvelle tentative.
    await expect(async () => {
      await page.evaluate(() => window.scrollTo(0, 0));
      const fin = await page.locator('#justesse').boundingBox();
      const tabs = await page.locator('.tabs').boundingBox();
      expect(fin).not.toBeNull();
      expect(tabs).not.toBeNull();
      expect((fin?.y ?? 0) + (fin?.height ?? 0)).toBeLessThanOrEqual(tabs?.y ?? 0);
    }).toPass({ timeout: 15000 });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(await tout(page)).not.toMatch(INTERDITS);
    // Aucune trace de Flair+ ni de taux de déception tant que rien n'est ouvert.
    expect(await tout(page)).not.toContain('Seriiz+');
    expect(await tout(page)).not.toMatch(/déçu/i);
    await page.screenshot({ path: `${CAPTURES}/profil.png` });

    // ADN ouvert : les 13 traits, dans l'ordre du tableau, un détail au toucher.
    await page.getByRole('button', { name: 'Voir tout ce que tu aimes' }).click();
    await expect(page.locator('#adn .pf-trait')).toHaveCount(13);
    await expect(page.locator('#adn .pf-nom').first()).toHaveText('Énigme');
    await expect(page.locator('#adn .pf-nom').last()).toHaveText('Vraie fin');
    await page.locator('#adn .pf-trait-l').first().click();
    await expect(page.locator('#adn .pf-detail')).toContainText(
      /Sur tes \d+ titres où il pèse|Pas encore de titre noté/,
    );
    expect(await tout(page)).not.toMatch(INTERDITS);
    await page.screenshot({ path: `${CAPTURES}/profil-adn-ouvert.png`, fullPage: true });
    await page.getByRole('button', { name: 'Replier' }).first().click();

    // 5 dernières prédictions : déception absente tant que l'indicateur n'est pas fiable.
    await page.getByRole('button', { name: 'Voir mes 5 dernières prévisions' }).click();
    await expect(page.locator('[data-pf="preds"] li')).toHaveCount(5);
    await expect(page.locator('[data-pf="preds"] li').first()).toContainText(/Prévu .* · .* · /);
    await page.waitForTimeout(1500);
    await expect(page.locator('[data-pf="deception"]')).toHaveCount(0);
    expect(await tout(page)).not.toMatch(/déçu/i);

    // Fiable : après rechargement (le résultat est gardé 5 minutes), la ligne apparaît dans la liste seulement.
    sim.deceptionFiable = true;
    await page.reload();
    await forcerAdn(page);
    await page.evaluate(() => {
      location.hash = '#noter';
    });
    await page.evaluate(() => {
      location.hash = '#profil';
    });
    await expect(page.locator('[data-pf="profil"]')).toBeVisible({ timeout: 30000 });
    expect(await tout(page)).not.toMatch(/déçu/i);
    await page.getByRole('button', { name: 'Voir mes 5 dernières prévisions' }).click();
    const dec = page.locator('[data-pf="deception"]');
    await expect(dec).toBeVisible({ timeout: 20000 });
    await expect(dec).toContainText(
      /Ses conseils t'ont déçu \d+ fois sur 10|Aucun de ses conseils/,
    );
    await expect(dec).toContainText('Déçu : tu as mis moins de 6 sur 10.');
    expect(await tout(page)).not.toMatch(INTERDITS);
    expect(erreurs).toEqual([]);
  } finally {
    await supprimerCompte(page).catch(() => undefined);
  }
});

test('Profil débutant et provisoire : pas d’archétype avant 3 notes, premier portrait sous 10', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(240000);
  await simuler(page, nouvelleSimul(), baseURL as string);
  try {
    await creerCompte(page, `lot3q.${Date.now()}@example.com`, motDePasseTest());
    await page.evaluate(() => {
      const w = window as unknown as { Flair: { actions: { resume(): unknown } } };
      w.Flair.actions.resume = () => ({ notes: 1, fiabilite: null, traits: [] });
    });
    await page.evaluate(() => {
      location.hash = '#noter';
    });
    await page.evaluate(() => {
      location.hash = '#profil';
    });
    const bloc = page.locator('[data-pf="profil"]');
    await expect(bloc).toHaveAttribute('data-etat', 'debutant', { timeout: 30000 });
    await expect(bloc).toContainText('Pas encore assez de notes pour te cerner.');
    await expect(bloc.getByRole('link', { name: 'Note 10 titres' })).toBeVisible();
    await expect(bloc).toContainText(
      'Note 10 titres pour voir ce qui fait monter ou baisser ta note.',
    );
    await expect(bloc).toContainText(
      'Note 10 titres pour voir ce qui fait monter ou baisser ta note.',
    );
    await expect(bloc).toContainText(
      'Note des titres que tu as vus : à chaque note, tu vois si on avait vu juste.',
    );
    await page.screenshot({ path: `${CAPTURES}/profil-debutant.png` });

    // 3 à 9 notes : premier portrait.
    await page.evaluate(() => {
      const w = window as unknown as { Flair: { actions: { resume(): unknown } } };
      w.Flair.actions.resume = () => ({ notes: 6, fiabilite: null, traits: [] });
    });
    await page.evaluate(() => {
      location.hash = '#noter';
    });
    await page.evaluate(() => {
      location.hash = '#profil';
    });
    await expect(bloc).toHaveAttribute('data-etat', 'provisoire', { timeout: 30000 });
    await expect(bloc).toContainText('Premier portrait');
    await expect(bloc).toContainText('Il se précisera avec tes notes.');
    expect(await tout(page)).not.toMatch(INTERDITS);
  } finally {
    await supprimerCompte(page).catch(() => undefined);
  }
});
