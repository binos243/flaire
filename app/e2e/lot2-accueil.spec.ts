// Accueil sans compte (lot 2, F1) : de l'arrivée au compte gardé. Les comptes anonymes sont créés sur le vrai serveur,
// puis supprimés en fin de test par la fonction edge « compte » (jeton de leur propre session).
import { expect, type Page, test } from '@playwright/test';

const URL_SERVEUR = 'https://asiqgjhrxjzstkvlntsq.supabase.co';
const CLE_PUBLIQUE = 'sb_publishable_MfsMwedOuw6OW2-5sBhDXQ_qPjoPWv8';
const UA_TIKTOK_ANDROID =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A.230805.001) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 musical_ly_2023 BytedanceWebview/d8a21c6';
const UA_TIKTOK_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_30.1.0 Safari/604.1';
const ORPHELINS: string[] = [];

type Session = { access_token: string; user: { id: string } } | null;
async function lireSession(page: Page): Promise<Session> {
  return page.evaluate(() => {
    try {
      return JSON.parse(localStorage.getItem('flair2-auth') ?? 'null');
    } catch {
      return null;
    }
  });
}
/** Captures pour relecture (seulement si PW_SHOTS est défini). */
async function capture(page: Page, nom: string) {
  if (process.env.PW_SHOTS)
    await page.screenshot({ path: `${process.env.PW_SHOTS}/${nom}.png`, fullPage: true });
}
async function supprimerAnonyme(page: Page, attendre = true): Promise<void> {
  // le compte anonyme s'ouvre en tâche de fond : on lui laisse le temps d'exister avant de le supprimer
  for (let i = 0; attendre && i < 40; i++) {
    if (await lireSession(page).catch(() => null)) break;
    await page.waitForTimeout(250).catch(() => undefined);
  }
  const s = await lireSession(page).catch(() => null);
  if (!s?.access_token) return;
  const r = await fetch(`${URL_SERVEUR}/functions/v1/compte`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: CLE_PUBLIQUE,
      Authorization: `Bearer ${s.access_token}`,
    },
    body: JSON.stringify({ action: 'supprimer' }),
  }).catch(() => null);
  if (!r?.ok) ORPHELINS.push(s.user.id);
}
test.afterAll(() => {
  if (ORPHELINS.length) console.log(`COMPTES NON SUPPRIMES : ${ORPHELINS.join(', ')}`);
  expect(ORPHELINS).toEqual([]);
});

/** Trois coups de cœur, puis le bouton collé : la révélation. */
async function jusquaRevelation(page: Page) {
  await page.goto('/');
  const tuiles = page.locator('.ac-tuile');
  await expect(tuiles.first()).toBeVisible({ timeout: 20000 });
  for (let i = 0; i < 3; i++) await tuiles.nth(i).click();
  await expect(page.locator('.ac-jauge b')).toHaveText('Premier aperçu');
  await page.getByRole('button', { name: 'Voir mes recommandations' }).click();
  await expect(page.getByRole('heading', { name: /Tes premières recommandations/ })).toBeVisible();
  await expect(page.locator('.ac-titre')).toHaveCount(3);
}

test.describe('accueil sans compte', () => {
  test.afterEach(async ({ page }) => {
    await supprimerAnonyme(page);
  });

  test('parcours complet en moins de 2 minutes, pauses comprises', async ({ page }) => {
    const debut = Date.now();
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Note ce que tu as vu. Découvre ce que tu vas aimer.' }),
    ).toBeVisible();
    await expect(page.getByText('Gratuit, sans inscription.')).toBeVisible();
    await capture(page, 'arrivee');
    await page.getByRole('button', { name: 'Je commence' }).click();
    const tuiles = page.locator('.ac-tuile');
    await expect(page.getByRole('button', { name: 'Encore 3 titres à choisir' })).toBeVisible();
    for (let i = 0; i < 3; i++) {
      await page.waitForTimeout(700); // pause humaine
      await tuiles.nth(i).click();
    }
    await expect(page.locator('.ac-jauge b')).toHaveText('Premier aperçu');
    await expect(page.getByText('Où regardes-tu ?')).toBeVisible();
    await expect(page.locator('.ac-plat').first()).toHaveText('Toutes les plateformes');
    await expect(page.locator('.ac-plat img')).toHaveCount(7);
    await expect(page.getByRole('button', { name: 'Aucun', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Depuis 2010' }).click();
    await page.getByRole('button', { name: 'Séries', exact: true }).click();
    await page.getByRole('button', { name: /Netflix/ }).click();
    await expect(page.locator('.ac-jauge b')).toHaveText('Ça se précise');
    for (let i = 0; i < 5; i++) {
      const carte = page.locator('[data-duel="a"]');
      if (!(await carte.isVisible().catch(() => false))) break;
      await page.waitForTimeout(600);
      await carte.click();
      await page.waitForTimeout(400);
    }
    await capture(page, 'duels-fin');
    await expect(page.getByText('Un titre qui t’a déçu récemment ?')).toBeVisible();
    await page.getByRole('button', { name: 'Passer' }).click();
    await expect(page.locator('.ac-jauge b')).toHaveText('On te connaît bien');
    await page.getByRole('button', { name: 'Voir mes recommandations' }).click();
    await expect(
      page.getByRole('heading', { name: /Tes premières recommandations/ }),
    ).toBeVisible();
    await expect(page.locator('.ac-titre')).toHaveCount(3);
    await expect(page.locator('.ac-titre .ac-note b').first()).toHaveText(/^\d,\d$/);
    await expect(page.locator('.ac-profil')).not.toContainText('Tu regardes surtout');
    await capture(page, 'revelation');
    // un seul appel à l'action : « Débloque toutes tes recommandations »
    await expect(
      page.getByRole('heading', { name: 'Débloque toutes tes recommandations' }),
    ).toBeVisible();
    await expect(page.getByText('Continuer avec mon e-mail')).toHaveCount(1);
    await expect(page.getByText('Garde tes résultats')).toHaveCount(0);
    await expect(page.locator('[data-act="voir-toutes"]')).toHaveCount(0);
    // Déjà vu : la feuille de note s'ouvre quand le titre est connu, sinon il est remplacé aussitôt
    const avant = await page.locator('.ac-titre h2').allTextContents();
    await page.locator('[data-act="deja-vu"]').first().click();
    const feuille = page.getByText(/Tu l.as vu \? Quelle note lui donnes-tu \?/);
    await expect(feuille.or(page.getByText('Remplacé.'))).toBeVisible();
    if (await feuille.isVisible())
      await page.getByRole('button', { name: 'Je ne sais plus' }).click();
    await expect(page.locator('.ac-titre h2').first()).not.toHaveText(avant[0] ?? '');
    const apres = await page.locator('.ac-titre h2').allTextContents();
    expect(apres).toHaveLength(3);
    expect(apres).not.toContain(avant[0]);
    await page.locator('[data-act="sans-email"]').click();
    await expect(page).toHaveURL(/#pour-toi/, { timeout: 30000 });
    await expect(page.locator('[data-ilot="accueil"]')).toHaveCount(0);
    await expect(page.locator('#view .card').first()).toBeVisible({ timeout: 30000 });
    // le compte est anonyme et garde ses réponses
    const s = await lireSession(page);
    expect(s?.user.id).toBeTruthy();
    expect(Date.now() - debut).toBeLessThan(120000);
  });

  test('un rechargement au milieu ramène au même écran, aux mêmes réponses', async ({ page }) => {
    await page.goto('/');
    const tuiles = page.locator('.ac-tuile');
    await expect(tuiles.first()).toBeVisible();
    await tuiles.nth(0).click();
    await tuiles.nth(1).click();
    await tuiles.nth(2).click();
    await tuiles.nth(3).click();
    await tuiles.nth(3).click(); // « Vu, sans plus »
    await page.getByRole('button', { name: 'Depuis 2000' }).click();
    await page.getByRole('button', { name: 'Films', exact: true }).click();
    const etats = () =>
      page.locator('.ac-tuile').evaluateAll((l) => l.map((x) => x.getAttribute('data-etat')));
    const avant = await etats();
    expect(avant.slice(0, 4)).toEqual(['coeur', 'coeur', 'coeur', 'vu']);
    await expect(page.locator('.ac-jauge b')).toHaveText('Ça se précise');
    await capture(page, 'grille-reglages');
    await page.reload();
    await expect(page.locator('.ac-tuile').first()).toBeVisible();
    expect(await etats()).toEqual(avant);
    await expect(page.getByRole('button', { name: 'Depuis 2000' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('button', { name: 'Films', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // révélation, puis rechargement : même écran
    await page.getByRole('button', { name: 'Voir mes recommandations' }).click();
    await expect(page.locator('.ac-titre')).toHaveCount(3);
    const titres = await page.locator('.ac-titre h2').allTextContents();
    await page.reload();
    await expect(page.locator('.ac-titre')).toHaveCount(3);
    expect(await page.locator('.ac-titre h2').allTextContents()).toEqual(titres);
  });

  test('un lien de vidéo met son titre en coup de cœur', async ({ page }) => {
    await page.goto('/?titre=tv-70523&src=tt-v12');
    const dark = page.locator('.ac-tuile[data-id="dark-2017"]');
    await expect(dark).toHaveAttribute('data-etat', 'coeur', { timeout: 2000 });
    await expect(page.getByText('Tu viens pour lui')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Tu viens pour Dark ? On part de là.' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Je continue' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Encore 2 titres à choisir' })).toBeVisible();
    // un titre inconnu ou faux est ignoré en silence
    await page.evaluate(() => localStorage.removeItem('flair2_accueil'));
    await page.goto('/?titre=tv-abc&src=tt-v12');
    await expect(page.getByRole('heading', { name: /Note ce que tu as vu/ })).toBeVisible();
    await expect(page.locator('.ac-tuile[data-etat="coeur"]')).toHaveCount(0);
  });

  test('un lien de vidéo : le titre reste en cœur après un rechargement', async ({ page }) => {
    await page.goto('/?titre=tv-70523&src=tt-v12');
    await expect(page.locator('.ac-tuile[data-id="dark-2017"]')).toHaveAttribute(
      'data-etat',
      'coeur',
    );
    await page.reload();
    await expect(page.locator('.ac-tuile[data-id="dark-2017"]')).toHaveAttribute(
      'data-etat',
      'coeur',
    );
  });
});

test.describe('navigateur intégré', () => {
  test.use({ userAgent: UA_TIKTOK_ANDROID });
  test.afterEach(async ({ page }) => {
    await supprimerAnonyme(page);
  });
  test('TikTok : aucun bouton Google, « Ouvre dans ton navigateur » en tête', async ({ page }) => {
    await jusquaRevelation(page);
    await expect(page.getByRole('button', { name: /Ouvre dans ton navigateur/ })).toBeVisible();
    await expect(page.getByText(/Google/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Continuer avec mon e-mail' })).toBeVisible();
    const noms = await page.locator('.ac-garde .col button').allTextContents();
    expect(noms[0]).toMatch(/Ouvre dans ton navigateur/);
  });
});

test.describe('code de reprise', () => {
  test('les réponses créées dans un navigateur sont relues dans un autre, mêmes titres', async ({
    browser,
  }) => {
    const ctxA = await browser.newContext({
      userAgent: UA_TIKTOK_IPHONE,
      viewport: { width: 390, height: 844 },
      baseURL: process.env.PW_BASE ?? 'http://localhost:4173',
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const a = await ctxA.newPage();
    const ctxB = await browser.newContext({
      viewport: { width: 390, height: 844 },
      baseURL: process.env.PW_BASE ?? 'http://localhost:4173',
    });
    try {
      await jusquaRevelation(a);
      const titresA = await a.locator('.ac-titre h2').allTextContents();
      await a.getByRole('button', { name: 'Copier le lien' }).click();
      await expect(a.getByRole('button', { name: 'Lien copié' })).toBeVisible({ timeout: 30000 });
      const lien = await a.evaluate(() => navigator.clipboard.readText());
      expect(lien).toMatch(/reprise=[A-Z0-9]{10}/);
      const b = await ctxB.newPage();
      await b.goto(lien);
      await expect(b.getByRole('heading', { name: 'Te revoilà' })).toBeVisible({ timeout: 30000 });
      await expect(b.getByText('Tes résultats sont là. Rien à refaire.')).toBeVisible();
      await expect(b.locator('.ac-titre')).toHaveCount(3);
      expect(await b.locator('.ac-titre h2').allTextContents()).toEqual(titresA);
      expect(b.url()).not.toContain('reprise=');
    } finally {
      await supprimerAnonyme(a);
      await ctxA.close();
      await ctxB.close();
    }
  });
});

test.describe('F3 : défauts des 4 profils', () => {
  test.afterEach(async ({ page }) => {
    await supprimerAnonyme(page);
  });

  test('Canal+ : pas trois « Hors abonnement », et la phrase ne redemande pas les abonnements', async ({
    page,
  }) => {
    await page.goto('/');
    const tuiles = page.locator('.ac-tuile');
    await expect(tuiles.first()).toBeVisible({ timeout: 20000 });
    for (let i = 0; i < 3; i++) await tuiles.nth(i).click();
    await page.getByRole('button', { name: /Canal\+/ }).click();
    await page.getByRole('button', { name: 'Voir mes recommandations' }).click();
    await expect(page.locator('.ac-titre')).toHaveCount(3);
    const hors = await page.locator('.ac-titre .ac-tag').count();
    const info = await page.locator('[data-info="aucune-plateforme"]').count();
    expect(hors < 3 || info === 1).toBe(true);
    if (info === 1) expect(hors).toBe(0);
    await expect(page.locator('.ac-profil')).not.toContainText('Dis-nous où tu regardes');
    await expect(page.locator('.ac-profil')).not.toContainText('Tu fuis');
  });

  test('la révélation a une sortie : le bouton mène à Pour toi, barre d’onglets visible', async ({
    page,
  }) => {
    await jusquaRevelation(page);
    await page.locator('[data-act="sans-email"]').click();
    await expect(page.locator('[data-ilot="pourtoi"] .pt-big').first()).toBeVisible({
      timeout: 40000,
    });
    await expect(page.locator('nav.tabs')).toBeVisible();
  });

  test('un état abîmé sur l’appareil repart d’un accueil vide, sans planter', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.ac-tuile').first()).toBeVisible({ timeout: 20000 });
    await page.evaluate(() =>
      localStorage.setItem(
        'flair2_accueil',
        JSON.stringify({
          v: 1,
          etape: 'revelation',
          plats: {},
          picks: [{ id: 'dark-2017', e: 'coeur' }],
        }),
      ),
    );
    await page.reload();
    await expect(page.locator('.ac-tuile').first()).toBeVisible({ timeout: 20000 });
    await expect(page.locator('.ac-tuile[data-etat="coeur"]')).toHaveCount(0);
    const gardé = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('flair2_accueil') ?? '{}'),
    );
    expect(gardé.plats).toBeNull();
  });

  test('« Plus de titres » ajoute des affiches, et la recherche reste sous la jauge', async ({
    page,
  }) => {
    await page.goto('/');
    const tuiles = page.locator('.ac-tuile');
    await expect(tuiles.first()).toBeVisible({ timeout: 20000 });
    await expect(tuiles).toHaveCount(18);
    await page.getByRole('button', { name: 'Plus de titres' }).click();
    await expect.poll(() => tuiles.count()).toBeGreaterThan(18);
    const champ = page.getByLabel('Cherche un titre');
    await champ.click();
    await champ.fill('Dark');
    await page.waitForTimeout(600);
    const jauge = await page.locator('.ac-jauge').boundingBox();
    const boite = await page.locator('.ac-recherche').boundingBox();
    expect((boite?.y ?? 0) + 1).toBeGreaterThanOrEqual((jauge?.y ?? 0) + (jauge?.height ?? 0));
  });
});

test.describe('réseau et e-mail', () => {
  test.afterEach(async ({ page }, info) => {
    await supprimerAnonyme(page, !info.title.includes('bloqué par le réseau'));
  });

  test('compte anonyme bloqué par le réseau : aucun message, parcours utilisable', async ({
    page,
  }) => {
    await page.route('**/auth/v1/signup**', (r) => r.abort());
    await jusquaRevelation(page);
    await capture(page, 'revelation-hors-ligne');
    await expect(page.locator('[role="alert"]')).toHaveCount(0);
    await expect(page.locator('.banner')).toHaveCount(0);
    const texte = await page.locator('body').innerText();
    expect(texte).not.toMatch(/erreur|n’a pas marché|impossible|échec/i);
    expect(await lireSession(page)).toBeNull();
  });

  test('conversion par e-mail : écran « Regarde tes e-mails » et champ du code', async ({
    page,
  }) => {
    await jusquaRevelation(page);
    let requete: { email?: string } | null = null;
    await page.route('**/auth/v1/user**', async (route) => {
      const req = route.request();
      if (req.method() !== 'PUT') return route.continue();
      requete = req.postDataJSON();
      const s = await lireSession(page);
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: s?.user.id,
          aud: 'authenticated',
          role: 'authenticated',
          email: '',
          new_email: 'lea@example.com',
          is_anonymous: true,
          email_change_sent_at: new Date().toISOString(),
          app_metadata: {},
          user_metadata: {},
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }),
      });
    });
    await page.getByRole('button', { name: 'Continuer avec mon e-mail' }).click();
    await expect(page.getByRole('heading', { name: 'Ton adresse e-mail' })).toBeVisible();
    await page.getByLabel('Ton adresse e-mail').fill('lea@exemple');
    await page.getByRole('button', { name: 'Envoyer le lien' }).click();
    await expect(page.getByText('Cette adresse n’a pas l’air bonne.')).toBeVisible();
    await page.getByLabel('Ton adresse e-mail').fill('lea@example.com');
    await page.getByRole('button', { name: 'Envoyer le lien' }).click();
    await expect(page.getByRole('heading', { name: 'Regarde tes e-mails' })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText('On a envoyé un lien et un code à lea@example.com.')).toBeVisible();
    await expect(page.getByLabel('Code à 6 chiffres')).toBeVisible();
    await capture(page, 'email-envoye');
    await expect(page.getByRole('button', { name: 'Valider le code' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Renvoyer dans \d+ s/ })).toBeVisible();
    expect(requete).toMatchObject({ email: 'lea@example.com' });
    // un rechargement ramène sur le même écran
    await page.reload();
    await expect(page.getByLabel('Code à 6 chiffres')).toBeVisible();
  });

  test('envoi d’e-mails pas encore ouvert : message clair, résultats gardés', async ({ page }) => {
    await jusquaRevelation(page);
    await page.route('**/auth/v1/user**', (route) => {
      if (route.request().method() !== 'PUT') return route.continue();
      return route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 400,
          msg: 'Email address "lea@example.com" is not authorized',
        }),
      });
    });
    await page.getByRole('button', { name: 'Continuer avec mon e-mail' }).click();
    await page.getByLabel('Ton adresse e-mail').fill('lea@example.com');
    await page.getByRole('button', { name: 'Envoyer le lien' }).click();
    await expect(
      page.getByText(
        'L’envoi d’e-mails n’est pas encore ouvert. Tes résultats restent gardés sur ce téléphone.',
      ),
    ).toBeVisible({ timeout: 30000 });
  });
});
