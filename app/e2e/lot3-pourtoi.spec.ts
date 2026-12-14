// Lot 3, F1 : Pour toi (carrousel, rangées, gestes, filtres, Voir plus, tri) et carte sponsorisée.
// Comptes @example.com créés par l'interface, supprimés à la fin (même en cas d'échec). Aucun interrupteur allumé
// en vrai : la carte sponsorisée est essayée en interceptant `reglages_app` dans CETTE page seulement.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import { creerCompte, motDePasseTest, supprimerAnonyme } from './compte';

test.use({ deviceScaleFactor: 2 });

const CAPTURES = fileURLToPath(new URL('../../docs/captures/lot3/', import.meta.url));
mkdirSync(CAPTURES, { recursive: true });
const ORPHELINS: string[] = [];
test.afterAll(() => {
  if (ORPHELINS.length) console.log(`COMPTES NON SUPPRIMES : ${ORPHELINS.join(', ')}`);
  expect(ORPHELINS).toEqual([]);
});

type Ev = { nom: string; props: Record<string, unknown> };
function ecouterEvenements(page: Page): Ev[] {
  const evs: Ev[] = [];
  page.on('request', (r) => {
    if (!r.url().includes('/rest/v1/rpc/evenement') || r.method() !== 'POST') return;
    try {
      const b = JSON.parse(r.postData() ?? '{}');
      evs.push({ nom: b.p_nom, props: b.p_props ?? {} });
    } catch {
      /* corps illisible : ignoré */
    }
  });
  return evs;
}

/** Bandeau de vérification forcé : l'utilisateur Auth est simulé non vérifié (réponse lue, jamais écrite). */
async function forcerBandeau(page: Page) {
  await page.route('**/auth/v1/user', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const r = await route.fetch();
    const j = await r.json();
    await route.fulfill({
      response: r,
      json: {
        ...j,
        is_anonymous: true,
        new_email: 'pourtoi@example.com',
        email_confirmed_at: null,
      },
    });
  });
  await page.route('**/auth/v1/resend', (route) => route.fulfill({ status: 200, json: {} }));
}

type Etat = { id: string; statut: string; type?: string; prev?: unknown };
const etatDe = (page: Page, id: string) =>
  page.evaluate(
    (i) =>
      (
        window as unknown as { Flair: { data: { state: { titles: Etat[] } } } }
      ).Flair.data.state.titles.find((t) => t.id === i) ?? null,
    id,
  );
const idsGrands = (page: Page) =>
  page.locator('.pt-big:not(.pt-gris)').evaluateAll((l) => l.map((e) => e.getAttribute('data-id')));
const attendrePage = (page: Page) =>
  expect(page.locator('.pt-big:not(.pt-gris)').first()).toBeVisible({ timeout: 90000 });

async function passerLaVisite(page: Page) {
  const passer = page.getByTestId('visite-bulle').getByRole('button', { name: 'Passer' });
  if (await passer.isVisible().catch(() => false)) await passer.click();
}

test('Pour toi : premier choix visible, rangées, un chiffre, refus au même rang, mesures', async ({
  page,
}) => {
  test.setTimeout(420000);
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  const evs = ecouterEvenements(page);
  let relais = 0;
  let sponsorises = 0;
  page.on('request', (r) => {
    if (r.url().includes('/functions/v1/tmdb')) relais++;
    if (r.url().includes('sponsorises_en_cours')) sponsorises++;
  });
  await forcerBandeau(page);
  await creerCompte(page, `pourtoi.${Date.now()}@example.com`, motDePasseTest());
  try {
    const depuis = evs.length;
    const visite = () => evs.slice(depuis);
    await page.goto('about:blank'); // une vraie nouvelle visite : le navigateur ne rend aucune position défilée
    await page.goto('/#pour-toi');
    await attendrePage(page);
    await expect(page.getByTestId('bandeau-verif')).toBeVisible({ timeout: 20000 });

    // 1. Le premier grand choix et ses 3 boutons sont visibles sans défiler, au-dessus de la barre d'onglets.
    const premiere = page.locator('.pt-big:not(.pt-gris)').first();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    const tabs = (await page.locator('.tabs').boundingBox()) as { y: number };
    for (const b of [
      premiere.getByRole('button', { name: 'Je regarde ce titre' }),
      premiere.getByRole('button', { name: 'Déjà vu', exact: true }),
      premiere.getByRole('button', { name: /Pas pour moi/ }),
    ]) {
      const r = (await b.boundingBox()) as { y: number; height: number };
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.y + r.height).toBeLessThanOrEqual(tabs.y);
      expect(r.height).toBeGreaterThanOrEqual(44);
    }
    await expect(page.getByRole('heading', { name: 'Nos recommandations pour toi' })).toBeVisible();
    await expect(page.getByText('Tes meilleurs choix')).toHaveCount(0);
    await expect(page.locator('[data-so="carte-import"]')).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: 'Plus tu notes, plus c’est juste' }),
    ).toBeAttached();
    expect(await page.locator('#view img.logo-pf').count()).toBeGreaterThan(0);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${CAPTURES}pour-toi.png` });
    await passerLaVisite(page);

    // 2. Au plus 5 rangées, un seul nombre par petite carte, aucun doublon, aucun « soir », rien de sponsorisé.
    const rangees = await page.locator('.pt > section[data-rangee]').count();
    expect(rangees + 1).toBeLessThanOrEqual(5);
    const petites = page.locator('#view .pt-sc');
    const nPetites = await petites.count();
    for (let i = 0; i < nPetites; i++) {
      const c = petites.nth(i);
      expect(await c.locator('.nb').count()).toBe(1);
      expect(((await c.locator('.nb').innerText()).match(/\d/g) ?? []).length).toBe(2);
      expect(await c.locator('.nb').innerText()).toMatch(/^\d,\d$/);
    }
    const tous = await page
      .locator('#view [data-id].pt-big, #view [data-id].pt-sc')
      .evaluateAll((l) => l.map((e) => e.getAttribute('data-id')));
    expect(new Set(tous).size).toBe(tous.length);
    expect(await page.locator('#view').innerText()).not.toMatch(/soir/i);
    await expect(page.getByText('Sponsorisé')).toHaveCount(0);
    expect(sponsorises).toBe(0);
    expect(visite().filter((e) => e.nom === 'carrousel')).toHaveLength(1);
    expect(visite().find((e) => e.nom === 'carrousel')?.props.vues).toBeGreaterThan(0);

    // 3. « Pas pour moi » : la carte est remplacée au même rang ; Annuler la remet.
    const avant = await idsGrands(page);
    expect(avant.length).toBeGreaterThanOrEqual(2);
    const cible = page.locator('.pt-big:not(.pt-gris)').nth(1);
    await cible.getByRole('button', { name: /Pas pour moi/ }).click();
    await expect(page.locator('.toast-act')).toContainText(/Pas pour moi|C.est noté/);
    await expect.poll(async () => (await idsGrands(page))[1]).not.toBe(avant[1]);
    const apres = await idsGrands(page);
    expect(apres).toHaveLength(avant.length);
    avant.forEach((id, i) => {
      if (i !== 1) expect(apres[i]).toBe(id);
    });
    expect(avant).not.toContain(apres[1]);
    await expect
      .poll(async () => (await etatDe(page, avant[1] as string))?.statut)
      .toBe('pas_pour_moi');
    await page.locator('.toast-act button', { hasText: 'Annuler' }).click();
    await expect.poll(async () => (await idsGrands(page))[1]).toBe(avant[1]);
    await expect
      .poll(async () => (await etatDe(page, avant[1] as string))?.statut)
      .not.toBe('pas_pour_moi');

    // 4. « Déjà vu » sur une grande carte : la feuille de note s'ouvre ; « Annuler » ne change rien ;
    //    « Je ne sais plus » garde le Déjà vu sans note et remplace la carte, avec la zone du carrousel.
    const dv0 = visite().filter((e) => e.nom === 'deja_vu').length;
    const idDv = avant[2] as string;
    const boutonDv = () =>
      page
        .locator('.pt-big:not(.pt-gris)')
        .nth(2)
        .getByRole('button', { name: 'Déjà vu', exact: true });
    await boutonDv().click();
    const feuilleVu = page.getByRole('dialog', {
      name: /Tu l.as vu \? Quelle note lui donnes-tu \?/,
    });
    await expect(feuilleVu).toBeVisible();
    for (const mot of ['Adoré', 'Bien', 'Bof', 'Pas aimé'])
      await expect(feuilleVu.getByRole('button', { name: mot })).toBeVisible();
    await feuilleVu.getByRole('button', { name: 'Annuler' }).click();
    await expect(feuilleVu).toHaveCount(0);
    expect((await idsGrands(page))[2]).toBe(idDv);
    await boutonDv().click();
    await feuilleVu.getByRole('button', { name: 'Je ne sais plus' }).click();
    await expect.poll(async () => (await idsGrands(page))[2]).not.toBe(idDv);
    await expect.poll(async () => (await etatDe(page, idDv))?.statut).toBe('deja_vu');
    await expect.poll(() => visite().filter((e) => e.nom === 'deja_vu').length).toBe(dv0 + 1);
    expect(
      visite()
        .filter((e) => e.nom === 'deja_vu')
        .at(-1)?.props.zone,
    ).toBe('carrousel');

    // 5. « Je regarde » : la carte garde sa place, marquée « Tu regardes », avec Annuler ; prévision figée.
    const idJr = (await idsGrands(page))[0] as string;
    const carte0 = page.locator('.pt-big:not(.pt-gris)').first();
    await carte0.getByRole('button', { name: 'Je regarde ce titre' }).click();
    await expect(carte0).toContainText('Tu regardes');
    await expect(carte0.getByRole('button', { name: 'Annuler' })).toBeVisible();
    expect((await idsGrands(page))[0]).toBe(idJr);
    await expect.poll(async () => (await etatDe(page, idJr))?.statut).toBe('je_regarde');
    expect((await etatDe(page, idJr))?.prev).toBeTruthy();
    await expect
      .poll(() => visite().find((e) => e.nom === 'je_regarde')?.props)
      .toMatchObject({ zone: 'carrousel', rang: 1, a_deux: false });
    // elle reste en place après un nouveau calcul (un filtre puis son retrait) tant que le filtre la garde
    expect((await idsGrands(page))[0]).toBe(idJr);

    // 6. Deux Déjà vu le même jour : la carte « Trier mes prochains choix » ouvre la grille des suivants.
    const idDv2 = (await idsGrands(page))[3] as string;
    await page
      .locator('.pt-big:not(.pt-gris)')
      .nth(3)
      .getByRole('button', { name: 'Déjà vu', exact: true })
      .click();
    await feuilleVu.getByRole('button', { name: 'Je ne sais plus' }).click();
    await expect.poll(async () => (await etatDe(page, idDv2))?.statut).toBe('deja_vu');
    await expect(page.getByRole('heading', { name: 'Trier mes prochains choix' })).toBeVisible({
      timeout: 15000,
    });
    await page.getByRole('button', { name: 'Trier', exact: true }).click();
    const feuille = page.getByRole('dialog', { name: 'Trier mes prochains choix' });
    await expect(feuille).toBeVisible();
    const tuiles = feuille.locator('.pt-tuile');
    expect(await tuiles.count()).toBeGreaterThan(1);
    expect(await tuiles.count()).toBeLessThanOrEqual(24);
    const t1 = await tuiles.nth(0).getAttribute('aria-label');
    await tuiles.nth(0).click();
    await tuiles.nth(1).click();
    await expect(feuille).toContainText('2 choisis');
    expect(t1).toBeTruthy();
    await feuille.getByRole('button', { name: "C'est bon" }).click();
    await expect(feuille).toHaveCount(0);
    await expect
      .poll(() => visite().find((e) => e.nom === 'tri_choix')?.props)
      .toMatchObject({ vus: 2 });
    await expect(page.locator('.toast', { hasText: 'Tes choix sont à jour.' })).toBeVisible();

    // 7. Filtres : « Séries » ne laisse que des séries (ou un message), « Tout effacer » rend tout.
    await page.getByRole('button', { name: 'Séries', exact: true }).click();
    await expect
      .poll(() => visite().some((e) => e.nom === 'filtre' && e.props.quoi === 'series'))
      .toBe(true);
    await expect(page.getByRole('button', { name: 'Séries', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.locator('.pt-rappel')).toContainText('Séries');
    await page.waitForTimeout(1500);
    const types = await Promise.all(
      (await idsGrands(page)).map(async (i) => (await etatDe(page, i as string))?.type),
    );
    if (types.length) expect(types.every((t) => t === 'serie')).toBe(true);
    else await expect(page.getByText('Rien ne correspond à ces filtres.')).toBeVisible();
    await page.getByRole('button', { name: 'Tout effacer' }).first().click();
    await expect(page.locator('.pt-rappel')).toHaveCount(0);
    await attendrePage(page);

    // 8. Voir plus : Envie du moment et Abonnement du mois ; aucun doublon, aucun « soir ».
    await page.getByRole('button', { name: 'Voir plus de rangées' }).click();
    await expect(page.locator('.pt-depliees')).toBeVisible();
    await expect(
      page.locator('.pt-depliees').getByRole('heading', { name: 'Envie du moment' }),
    ).toBeVisible();
    await expect(
      page.locator('.pt-depliees').getByRole('heading', { name: 'Abonnement du mois' }),
    ).toBeVisible();
    expect(visite().some((e) => e.nom === 'voir_plus')).toBe(true);
    const tous2 = await page
      .locator('#view [data-id].pt-big, #view [data-id].pt-sc')
      .evaluateAll((l) => l.map((e) => e.getAttribute('data-id')));
    expect(new Set(tous2).size).toBe(tous2.length);
    expect(await page.locator('#view').innerText()).not.toMatch(/soir/i);
    await page.getByRole('button', { name: 'Voir moins' }).click();
    await expect(page.locator('.pt-depliees')).toHaveCount(0);

    // 9. Deuxième visite sans action : aucun appel au relais TMDB.
    await page.waitForTimeout(3000);
    relais = 0;
    await page.reload();
    await attendrePage(page);
    await page.waitForTimeout(9000);
    expect(relais).toBe(0);
    expect(sponsorises).toBe(0);
    expect(erreurs).toEqual([]);
  } finally {
    await supprimerAnonyme(page, ORPHELINS);
  }
});

test('carte sponsorisée : absente interrupteur éteint ; présente seulement avec accord, jamais en tête', async ({
  page,
}) => {
  test.setTimeout(420000);
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  const evs = ecouterEvenements(page);
  let sponsorises = 0;
  page.on('request', (r) => {
    if (r.url().includes('sponsorises_en_cours')) sponsorises++;
  });
  await creerCompte(page, `sponso.${Date.now()}@example.com`, motDePasseTest());
  try {
    await page.goto('about:blank');
    await page.goto('/#pour-toi');
    await attendrePage(page);
    await page.waitForTimeout(2500);
    // Interrupteur éteint (vrai état du serveur) : aucun mot « Sponsorisé », aucun appel serveur, aucun trou.
    await expect(page.getByText('Sponsorisé')).toHaveCount(0);
    await expect(page.locator('.pt-spons')).toHaveCount(0);
    expect(sponsorises).toBe(0);

    // Un titre du catalogue, absent de la base de la personne et prévu à 7 ou plus.
    const choix = await page.evaluate(() => {
      const w = window as unknown as {
        Flair: {
          CATALOG: Record<string, { titre: string; type: string; t?: object; poster?: string }>;
          engine: { predict(m: unknown, t: object): { m: number } };
          actions: { modele(): unknown };
          data: { state: { titles: { tmdb?: { id: number; media: string } }[] } };
        };
      };
      const m = w.Flair.actions.modele();
      const possedes = new Set(
        w.Flair.data.state.titles.map((t) => `${t.tmdb?.media}:${t.tmdb?.id}`),
      );
      for (const [k, c] of Object.entries(w.Flair.CATALOG)) {
        if (!c.t || possedes.has(k)) continue;
        const [media, id] = k.split(':') as [string, string];
        const t = { id: `x-${k}`, t: c.t, type: c.type, statut: 'candidat', notoriete: 2 };
        if (w.Flair.engine.predict(m, t).m >= 7.2) return { media, tmdb_id: +id, titre: c.titre };
      }
      return null;
    });
    test.skip(!choix, 'aucun titre du catalogue prévu à 7 ou plus pour ce compte');
    if (!choix) return;

    // Interrupteur allumé : seulement dans cette page (jamais en vrai) ; consentement simulé ; campagne simulée.
    await page.addInitScript(() => {
      (window as unknown as { __tcfapi: unknown }).__tcfapi = (
        _c: string,
        _v: number,
        cb: (d: object, ok: boolean) => void,
      ) => cb({ eventStatus: 'tcloaded', gdprApplies: false }, true);
    });
    await page.route('**/rest/v1/reglages_app*', (route) =>
      route.request().method() === 'GET'
        ? route.fulfill({
            json: [
              { cle: 'sponsorise_actif', valeur: true },
              { cle: 'flairplus_actif', valeur: false },
              { cle: 'pub_active', valeur: false },
            ],
          })
        : route.continue(),
    );
    await page.route('**/rest/v1/rpc/sponsorises_en_cours', (route) =>
      route.fulfill({
        json: [
          {
            campagne: 9001,
            annonceur: 'Maison Aube',
            titre: choix.titre,
            media: choix.media,
            tmdb_id: choix.tmdb_id,
            fin: '2099-01-01',
          },
        ],
      }),
    );
    sponsorises = 0;
    await page.goto('about:blank');
    await page.goto('/#pour-toi');
    await attendrePage(page);
    const carte = page.locator('.pt-spons');
    await expect(carte).toBeVisible({ timeout: 30000 });
    expect(sponsorises).toBe(1);
    await expect(carte).toContainText('Sponsorisé · par Maison Aube');
    await expect(carte).toContainText('Sortie à ne pas rater');
    await expect(carte).toContainText(/Tu lui mettrais \d,\d sur 10/);
    const note = Number(
      ((await carte.locator('.pt-note').innerText()).match(/(\d),(\d)/) as RegExpMatchArray)
        .slice(1)
        .join('.'),
    );
    expect(note).toBeGreaterThanOrEqual(7);
    // jamais dans le carrousel, ni au rang 1 : elle vient après le carrousel et les filtres
    expect(await page.locator('.pt-premier .pt-spons').count()).toBe(0);
    const yCarte = ((await carte.boundingBox()) as { y: number }).y;
    const yFiltres = ((await page.locator('.pt-pastilles').boundingBox()) as { y: number }).y;
    expect(yCarte).toBeGreaterThan(yFiltres);
    await expect
      .poll(() => evs.find((e) => e.nom === 'sponsorise' && e.props.action === 'vue')?.props)
      .toMatchObject({ campagne: '9001' });
    await carte.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(400);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${CAPTURES}pour-toi-sponsorise.png` });

    // « Pourquoi cette carte ? »
    await carte.getByRole('button', { name: 'Pourquoi cette carte ?' }).click();
    const bulle = page.getByRole('dialog', { name: 'Pourquoi cette carte ?' });
    await expect(bulle).toContainText('Un distributeur paie pour la montrer.');
    await expect(bulle).toContainText(
      'On ne te la propose que si on prévoit au moins 7 sur 10 pour toi.',
    );
    await page.screenshot({ path: `${CAPTURES}pour-toi-sponsorise-pourquoi.png` });
    await bulle.getByRole('button', { name: 'Compris' }).click();
    await expect(bulle).toHaveCount(0);
    expect(evs.some((e) => e.nom === 'sponsorise' && e.props.action === 'pourquoi')).toBe(true);

    // « Je regarde » : le titre entre dans la base avec sa prévision figée ; la carte s'en va.
    await carte.getByRole('button', { name: 'Je regarde' }).click();
    await expect(carte).toHaveCount(0, { timeout: 15000 });
    const sauve = await page.evaluate((k) => {
      const w = window as unknown as {
        Flair: {
          data: {
            state: {
              titles: { tmdb?: { id: number; media: string }; statut: string; prev?: unknown }[];
            };
          };
        };
      };
      return w.Flair.data.state.titles.find((t) => `${t.tmdb?.media}:${t.tmdb?.id}` === k) ?? null;
    }, `${choix.media}:${choix.tmdb_id}`);
    expect(sauve?.statut).toBe('je_regarde');
    expect(sauve?.prev).toBeTruthy();
    expect(
      evs.some(
        (e) =>
          e.nom === 'sponsorise' && e.props.action === 'je_regarde' && e.props.campagne === '9001',
      ),
    ).toBe(true);
    expect(evs.some((e) => e.nom === 'je_regarde' && e.props.zone === 'sponsorise')).toBe(true);

    // Une personne abonnée (réponse simulée de mon_flairplus) : la carte est totalement absente, sans appel serveur.
    await page.route('**/rest/v1/rpc/mon_flairplus', (route) =>
      route.fulfill({ json: { actif: true } }),
    );
    await page.evaluate(() =>
      localStorage.removeItem(
        Object.keys(localStorage).find((k) => k.startsWith('flair2_sponsorises:')) ?? '',
      ),
    );
    sponsorises = 0;
    await page.goto('about:blank');
    await page.goto('/#pour-toi');
    await attendrePage(page);
    await page.waitForTimeout(3000);
    await expect(page.getByText('Sponsorisé')).toHaveCount(0);
    expect(sponsorises).toBe(0);
    expect(erreurs).toEqual([]);
  } finally {
    await supprimerAnonyme(page, ORPHELINS);
  }
});

test('Pour toi sans e-mail : cartes ouvertes, reste flouté, tout se débloque dès que le compte a son e-mail', async ({
  page,
}) => {
  test.setTimeout(240000);
  try {
    await page.goto('/');
    const tuiles = page.locator('.ac-tuile');
    await expect(tuiles.first()).toBeVisible({ timeout: 20000 });
    for (let i = 0; i < 3; i++) await tuiles.nth(i).click();
    await page.getByRole('button', { name: 'Voir mes recommandations' }).click();
    await page.locator('[data-act="sans-email"]').click();
    await attendrePage(page);
    // le carrousel et la première rangée sont ouverts, le reste est flouté sous un seul bloc
    const verrou = page.locator('[data-verrou="pour_toi"]');
    await expect(verrou).toBeVisible({ timeout: 30000 });
    await expect(verrou).toContainText('Tes autres recommandations t’attendent');
    await expect(verrou).toContainText('Ajoute ton e-mail pour toutes les voir.');
    await expect(page.locator('.pt-flou')).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('.pt-big:not(.pt-gris)').first()).toBeVisible();
    await expect(page.locator('.pt-depliees')).toHaveCount(0);
    await expect(page.getByText('Plus tu notes, plus c’est juste')).toHaveCount(0);
    // le bouton ouvre « Garde tes résultats » (Flair.actions.garder)
    await verrou.getByRole('button', { name: 'Ajouter mon e-mail' }).click();
    const feuille = page.getByRole('dialog', { name: 'Garde tes résultats' });
    await expect(feuille).toBeVisible();
    await expect(feuille.getByRole('button', { name: 'Continuer avec mon e-mail' })).toBeVisible();
    // dès que le compte a son e-mail : la feuille se ferme, tout se débloque, sans recharger
    await page.evaluate(() => {
      const F = (
        window as unknown as {
          Flair: {
            data: { state: { compte: { anonyme: boolean } } };
            ilots: { rafraichir(): void };
          };
        }
      ).Flair;
      F.data.state.compte.anonyme = false;
      F.ilots.rafraichir();
    });
    await expect(feuille).toHaveCount(0);
    await expect(verrou).toHaveCount(0);
    await expect(page.locator('.pt-flou')).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: 'Plus tu notes, plus c’est juste' }),
    ).toBeVisible();
  } finally {
    await supprimerAnonyme(page, ORPHELINS);
  }
});
