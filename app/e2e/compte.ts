// Comptes de test des parcours e2e : création par l'interface (questionnaire compris), puis suppression par Profil.
// Uniquement des adresses @example.com ; le mot de passe est tiré au hasard à chaque test.
import { expect, type Page } from '@playwright/test';

export function motDePasseTest(): string {
  return `T-${Math.random().toString(36).slice(2)}-${Date.now()}`;
}

export async function creerCompte(page: Page, email: string, mdp: string) {
  await page.goto('/');
  await page.locator('[data-act="dlogin"]').click();
  await page.fill('#a-email', email);
  await page.fill('#a-pass', mdp);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.fill('#a-prenom', 'Testeur');
  await page.fill('#a-pass', mdp);
  await page.fill('#a-pass2', mdp);
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  // Lot 2 : l'accueil (îlot) remplace l'ancien questionnaire : trois coups de cœur suffisent.
  await aimerTrois(page);
  await expect(page.locator('.ac-titre')).toHaveCount(3);
  await page.locator('[data-act="voir-toutes"]').click();
  await expect(page.locator('#view .card').first()).toBeVisible({ timeout: 40000 });
  await passerLaVisite(page, true);
}

/** Questionnaire de l'accueil : « J'adore » trois fois, puis le bouton collé. */
export async function aimerTrois(page: Page, timeout = 30000) {
  const adore = page.getByRole('button', { name: 'J’adore', exact: true });
  await expect(adore.first()).toBeVisible({ timeout });
  for (let i = 0; i < 3; i++) {
    await adore.first().click();
    await page.waitForTimeout(250);
  }
  await page.getByRole('button', { name: 'Voir mes recommandations' }).click();
}

/** La visite guidée (bulle ancrée sur un onglet) peut recouvrir un bouton : on la passe, comme le ferait la personne. */
export async function passerLaVisite(page: Page, attendre = false): Promise<void> {
  const passer = page.getByTestId('visite-bulle').getByRole('button', { name: 'Passer' });
  if (attendre) await passer.waitFor({ state: 'visible', timeout: 15000 }).catch(() => undefined);
  if (await passer.isVisible().catch(() => false)) await passer.click();
}

export async function supprimerCompte(page: Page) {
  await page.goto('/#profil');
  // Lot 3 : chaque réglage du Profil est une ligne repliée ; on ouvre celle qui contient la suppression du compte.
  const champ = page.locator('#del-t');
  await expect(async () => {
    await passerLaVisite(page);
    if (!(await champ.isVisible()))
      await page.locator('details:has(#del-t) > summary').last().click();
    await expect(champ).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 30000 });
  await champ.fill('SUPPRIMER');
  await page.getByRole('button', { name: 'Supprimer définitivement mon compte' }).click();
  // Après suppression : écran de connexion ou démo sans compte, selon l'état de l'appareil.
  await expect(page.locator('[data-form="auth"], [data-act="dlogin"]').first()).toBeVisible({
    timeout: 30000,
  });
}

const URL_SERVEUR = 'https://asiqgjhrxjzstkvlntsq.supabase.co';
const CLE_PUBLIQUE = 'sb_publishable_MfsMwedOuw6OW2-5sBhDXQ_qPjoPWv8';
/** Supprime le compte anonyme de la page (fonction edge « compte », jeton de sa propre session). Renvoie l'identifiant si l'échec. */
export async function supprimerAnonyme(page: Page, orphelins: string[] = []): Promise<void> {
  for (let i = 0; i < 40; i++) {
    if (await page.evaluate(() => !!localStorage.getItem('flair2-auth')).catch(() => false)) break;
    await page.waitForTimeout(250).catch(() => undefined);
  }
  const s = await page
    .evaluate(() => JSON.parse(localStorage.getItem('flair2-auth') ?? 'null'))
    .catch(() => null);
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
  if (!r?.ok) orphelins.push(s.user.id);
}
