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

test('Profil : ce que tu aimes, ce qui plaît moins, on a vu juste (réussites seulement)', async ({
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

    // Jusqu'à 3 lignes positives puis le bloc « plaît moins » .
    const nAime = await page.locator('#adn .pf-aime li').count();
    expect(nAime).toBeGreaterThanOrEqual(1);
    expect(nAime).toBeLessThanOrEqual(3);
    await expect(page.locator('#adn .pf-moins')).toContainText('Ce qui te plaît moins');
    await expect(page.locator('[data-pf="adn-vide"]')).toHaveCount(0);
    const justesse = page.locator('#justesse');
    await expect(justesse).toContainText(/On a vu juste( \d+ fois sur 10 pour toi)?/);
    expect(await tout(page)).not.toMatch(INTERDITS);
    expect(await tout(page)).not.toContain('Seriiz+');
    expect(await tout(page)).not.toMatch(/déçu/i);
    await page.screenshot({ path: `${CAPTURES}/profil.png` });

    // Seulement les réussites : chaque ligne porte la marque « Vu juste ».
    const lignes = page.locator('[data-pf="preds"] li');
    expect(await lignes.count()).toBeGreaterThan(0);
    await expect(lignes.first()).toContainText(/Prévu .* · /);
    await expect(page.locator('[data-pf="preds"] [aria-label="Vu juste"]')).toHaveCount(
      await lignes.count(),
    );
    await expect(page.locator('[data-pf="deception"]')).toHaveCount(0);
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
    await expect(page.locator('[data-pf="adn-vide"]')).toHaveText(
      'Note 10 titres pour voir ce que tu aimes.',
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
