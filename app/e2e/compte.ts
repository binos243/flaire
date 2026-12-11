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
  await expect(page.locator('[data-act="qnext"]')).toBeVisible({ timeout: 30000 });
  // Défaut connu de l'ancien accueil (réécrit au lot 2) : le questionnaire revient à l'étape 1 si l'on répond
  // pendant la synchronisation qui suit la création du compte. On attend qu'elle soit finie.
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);
  await expect(page.locator('.q-step')).toHaveText('Étape 1 sur 3');
  for (const etape of [2, 3]) {
    await page.locator('[data-act="qnext"]').dispatchEvent('click');
    await expect(page.locator('.q-step')).toHaveText(`Étape ${etape} sur 3`);
  }
  for (let i = 0; i < 6; i++) {
    await page
      .locator('.otile:not(.done) [data-act="qnote"][data-v="4"]')
      .first()
      .dispatchEvent('click');
    await expect(page.locator('.otile.done')).toHaveCount(i + 1);
  }
  await page.locator('[data-act="qfinish"]').click();
  await expect(page.locator('#view .card').first()).toBeVisible({ timeout: 40000 });
}

export async function supprimerCompte(page: Page) {
  await page.goto('/#profil');
  await page.fill('#del-t', 'SUPPRIMER');
  await page.getByRole('button', { name: 'Supprimer définitivement mon compte' }).click();
  // Après suppression : écran de connexion ou démo sans compte, selon l'état de l'appareil.
  await expect(page.locator('[data-form="auth"], [data-act="dlogin"]').first()).toBeVisible({
    timeout: 30000,
  });
}
