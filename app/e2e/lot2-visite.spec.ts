// Visite guidée et bandeau de vérification (lot 2, F2). Compte @example.com créé par l'interface puis supprimé par Profil.
// L'état de l'utilisateur (e-mail confirmé ou non) est simulé en interceptant GET /auth/v1/user.
import { expect, type Page, test } from '@playwright/test';

const URL_SERVEUR = 'https://asiqgjhrxjzstkvlntsq.supabase.co';
const CLE_PUBLIQUE = 'sb_publishable_MfsMwedOuw6OW2-5sBhDXQ_qPjoPWv8';
const ORPHELINS: string[] = [];

async function lireSession(
  page: Page,
): Promise<{ access_token: string; user: { id: string } } | null> {
  return page.evaluate(() => {
    try {
      return JSON.parse(localStorage.getItem('flair2-auth') ?? 'null');
    } catch {
      return null;
    }
  });
}
/** Supprime le compte de test par la fonction edge « compte » (jeton de sa propre session). */
async function supprimerCompte(page: Page) {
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

/** Compte anonyme du nouvel accueil : 3 coups de cœur, révélation, puis Pour toi. */
async function arriverDansPourToi(page: Page) {
  await page.goto('/');
  const tuiles = page.locator('.ac-tuile');
  await expect(tuiles.first()).toBeVisible({ timeout: 20000 });
  for (let i = 0; i < 3; i++) await tuiles.nth(i).click();
  await page.getByRole('button', { name: 'Voir mes recommandations' }).click();
  await expect(page.getByRole('heading', { name: /Tes premières recommandations/ })).toBeVisible();
  await page.locator('[data-act="sans-email"]').click();
  await expect(page.locator('[data-ilot="pourtoi"] .pt-big').first()).toBeVisible({
    timeout: 40000,
  });
}

const bulle = (page: Page) => page.getByTestId('visite-bulle');

/** Captures pour relecture (seulement si PW_SHOTS est défini). */
async function capture(page: Page, nom: string) {
  if (process.env.PW_SHOTS) await page.screenshot({ path: `${process.env.PW_SHOTS}/${nom}.png` });
}

async function etatVisite(page: Page) {
  return page.evaluate(() => {
    const k = Object.keys(localStorage).find(
      (x) => x.startsWith('flair2_visite:') && x !== 'flair2_visite:appareil',
    );
    return k ? JSON.parse(localStorage.getItem(k) as string) : null;
  });
}

test('visite guidée : reprise, bulle Noter fermée à la première note, Passer, Revoir ; bandeau de vérification', async ({
  page,
}) => {
  test.setTimeout(300000);
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));

  // Utilisateur Auth simulé : anonyme avec une adresse en attente tant que `verifie` est faux.
  let verifie = false;
  await page.route('**/auth/v1/user', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const r = await route.fetch();
    const j = await r.json();
    await route.fulfill({
      response: r,
      json: verifie
        ? {
            ...j,
            is_anonymous: false,
            email: 'visite@example.com',
            new_email: null,
            email_confirmed_at: new Date().toISOString(),
          }
        : { ...j, is_anonymous: true, new_email: 'visite@example.com', email_confirmed_at: null },
    });
  });
  let renvois = 0;
  await page.route('**/auth/v1/resend', async (route) => {
    renvois++;
    await route.fulfill({ status: 200, json: {} });
  });

  await arriverDansPourToi(page);
  await page.goto('/#pour-toi');

  // Première entrée dans Pour toi : bulle 1 sur la note de la première grande carte, avec Passer.
  await expect(bulle(page)).toHaveAttribute('data-etape', 'chiffre', { timeout: 30000 });
  await expect(bulle(page)).toContainText(
    /^\d,\d, c'est la note qu'on pense que tu lui donneras, d'après tes goûts\./,
  );
  const noteCarte = await page.locator('.pt-big .pt-note b, .pt-big .pt-note').first().innerText();
  const chiffre = (await bulle(page).innerText()).match(/^(\d,\d)/)?.[1];
  expect(noteCarte).toContain(chiffre as string);
  await expect(bulle(page).getByRole('button', { name: 'Passer' })).toBeVisible();
  await expect(bulle(page)).toContainText('1 sur 6');
  await capture(page, 'visite-1');

  // Bandeau : un seul dans Pour toi, présent tant que l'e-mail n'est pas confirmé.
  await expect(page.getByTestId('bandeau-verif')).toHaveCount(1);
  await expect(page.getByTestId('bandeau-verif')).toContainText(
    'Vérifie ton e-mail pour débloquer Ensemble',
  );

  // Reprise après rechargement : même bulle.
  await page.reload();
  await expect(bulle(page)).toHaveAttribute('data-etape', 'chiffre', { timeout: 30000 });

  // Une bulle par écran : aucune ne change d'écran, aucune ne bloque.
  await bulle(page).getByRole('button', { name: 'Suivant' }).click();
  await expect(bulle(page)).toHaveAttribute('data-etape', 'pour-toi');
  await expect(bulle(page)).toContainText('Pour toi : nos recommandations, faites pour toi');
  await expect(bulle(page)).toContainText('2 sur 6');
  expect((await etatVisite(page)).etape).toBe(1);
  await page.reload();
  await expect(bulle(page)).toHaveAttribute('data-etape', 'pour-toi', { timeout: 30000 });
  await bulle(page).getByRole('button', { name: 'Suivant' }).click();
  await expect(bulle(page)).toHaveAttribute('data-etape', 'noter');
  await expect(bulle(page)).toContainText(
    'Noter : note ce que tu as déjà vu. Chaque note rend tes recommandations plus justes.',
  );
  await capture(page, 'visite-3');
  await expect(page).toHaveURL(/#pour-toi$/);
  // Elle ne bloque pas : un onglet reste cliquable pendant la bulle, et la bulle reste ancrée sur son onglet.
  await page.locator('.tabs a[data-route="liste"]').click();
  await expect(page).toHaveURL(/#liste$/);
  await expect(bulle(page)).toHaveAttribute('data-etape', 'noter');
  await bulle(page).getByRole('button', { name: 'Suivant' }).click();
  await expect(page).toHaveURL(/#liste$/);
  await expect(bulle(page)).toHaveAttribute('data-etape', 'ensemble');
  await expect(bulle(page)).toContainText('Ensemble : trouve quoi regarder à deux ou entre amis.');
  await bulle(page).getByRole('button', { name: 'Suivant' }).click();
  await expect(bulle(page)).toHaveAttribute('data-etape', 'liste');
  await expect(bulle(page)).toContainText(
    'Ma liste : ce que tu veux voir, ce que tu regardes, ce que tu as noté.',
  );
  await bulle(page).getByRole('button', { name: 'Suivant' }).click();
  await expect(bulle(page)).toHaveAttribute('data-etape', 'profil');
  await expect(bulle(page)).toContainText('6 sur 6');
  await expect(bulle(page)).toContainText(
    'Profil : ton portrait de spectateur, tes plateformes et tes réglages.',
  );
  // La dernière bulle mène à Noter.
  await bulle(page).getByRole('button', { name: 'Noter mes premiers titres' }).click();
  await expect(page).toHaveURL(/#noter$/);
  await expect(bulle(page)).toHaveCount(0);
  expect((await etatVisite(page)).finie).toBe(true);

  // Une ancre introuvable laisse la place à la bulle suivante : la note de la carte n'existe pas hors de Pour toi.
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find(
      (x) => x.startsWith('flair2_visite:') && x !== 'flair2_visite:appareil',
    ) as string;
    localStorage.setItem(k, JSON.stringify({ etape: 0, finie: false }));
  });
  await page.goto('/#liste');
  await page.reload();
  await expect(bulle(page)).toHaveAttribute('data-etape', 'pour-toi', { timeout: 15000 });
  await expect(page).toHaveURL(/#liste$/);
  await bulle(page).getByRole('button', { name: 'Passer' }).click();
  await expect(bulle(page)).toHaveCount(0);
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(bulle(page)).toHaveCount(0);

  // Revoir la visite (Profil).
  await page.goto('/#profil');
  await page.getByRole('button', { name: 'Revoir la visite' }).click();
  await expect(page.getByText('La visite recommence.')).toBeVisible();
  await expect(page).toHaveURL(/#pour-toi$/);
  await expect(bulle(page)).toHaveAttribute('data-etape', 'chiffre', { timeout: 15000 });
  await bulle(page).getByRole('button', { name: 'Passer' }).click();
  await expect(bulle(page)).toHaveCount(0);
  expect((await etatVisite(page)).finie).toBe(true);

  // Bandeau dans Ensemble : « Renvoyer » inactif avant 30 s, actif ensuite ; refus serveur de la liaison.
  await page.goto('/#ensemble');
  const bandeau = page.getByTestId('bandeau-verif');
  await expect(bandeau).toBeVisible({ timeout: 20000 });
  await expect(
    page.getByText("Ensemble sert à choisir à deux. On vérifie que c'est bien toi."),
  ).toBeVisible();
  await expect(bandeau.getByRole('button', { name: "Changer d'adresse" })).toBeVisible();
  const renvoyer = bandeau.getByRole('button', { name: 'Renvoyer le lien' });
  await expect(renvoyer).toBeDisabled();

  // Compte anonyme : jamais vide. Un exemple marqué « Exemple », un seul bouton qui ouvre « Garde tes résultats ».
  await expect(page.locator('[data-so="exemple"][data-onglet="couple"]')).toBeVisible();
  await expect(page.getByText('Vos goûts se ressemblent')).toBeVisible();
  await expect(page.locator('.so-ex-badge')).toHaveText('Exemple');
  await expect(page.locator('.so-ex-affiches li')).toHaveCount(3);
  await expect(page.locator('#p-code')).toHaveCount(0);
  await capture(page, 'ensemble-anonyme');
  await page.getByRole('button', { name: 'Ajouter mon e-mail' }).click();
  await expect(page.getByRole('dialog', { name: 'Garde tes résultats' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Garde tes résultats' })).toBeVisible();
  await page.locator('.pt-voile').click({ position: { x: 5, y: 5 } });
  await expect(page.getByRole('dialog', { name: 'Garde tes résultats' })).toHaveCount(0);
  // Compte non anonyme dont l'e-mail n'est pas confirmé : le formulaire revient, avec le bandeau.
  await page.evaluate(() => {
    const F = (window as unknown as { Flair: Record<string, any> }).Flair;
    F.data.state.compte.anonyme = false;
    F.actions.rendre();
  });

  await page.route('**/rest/v1/rpc/lier_partenaire', (route) =>
    route.fulfill({ status: 403, json: { code: '42501', message: 'email_non_verifie' } }),
  );
  await page.fill('#p-code', 'ABCDEF');
  await page.getByRole('button', { name: 'Lier nos comptes' }).click();
  await expect(page.locator('#p-err')).toContainText('Vérifie ton e-mail pour rejoindre');

  await expect(renvoyer).toBeEnabled({ timeout: 40000 });
  await renvoyer.click();
  await expect(bandeau).toContainText('Lien envoyé.');
  expect(renvois).toBe(1);
  await expect(renvoyer).toBeDisabled();

  // Après la vérification : le bandeau disparaît au retour au premier plan.
  verifie = true;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByTestId('bandeau-verif')).toHaveCount(0, { timeout: 15000 });
  // Mon compte est vérifié : le refus parle de l'autre personne.
  await page.getByRole('button', { name: 'Lier nos comptes' }).click();
  await expect(page.locator('#p-err')).toContainText(
    'Cette personne doit d’abord vérifier son e-mail.',
  );
  await page.goto('/#pour-toi');
  await page.reload();
  await expect(page.locator('[data-ilot="pourtoi"] .pt-big').first()).toBeVisible({
    timeout: 30000,
  });
  await expect(page.getByTestId('bandeau-verif')).toHaveCount(0);

  await supprimerCompte(page);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  expect(erreurs).toEqual([]);
});
