// Parcours Noter (lot 1) : un compte @example.com note 10 titres sans quitter l'écran, voit la récompense,
// et la série survit à un re-rendu de l'ancien code. Nécessite window.Flair.actions et l'emplacement data-ilot="noter"
// (M3). Le compte créé est un compte de test : à supprimer ensuite (titres, profil, puis auth.users).
import { expect, test } from '@playwright/test';

const MOTS = ['Adoré', 'Bien', 'Bof', 'Rejeté'];

test("10 titres notés sans quitter l'écran, récompense, survie au re-rendu", async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto('/');
  const email = `flair-e2e-${Date.now()}@example.com`;
  const ok = await page.evaluate(async (e) => {
    const F = (
      window as unknown as { Flair?: { cloud?: { inscrire?: (o: object) => Promise<unknown> } } }
    ).Flair;
    if (!F?.cloud?.inscrire) return 'cloud absent';
    try {
      await F.cloud.inscrire({ email: e, password: 'Test-e2e-12345', prenom: 'Test' });
      return 'ok';
    } catch (err) {
      return `échec ${(err as { code?: string }).code ?? ''}`;
    }
  }, email);
  expect(ok).toBe('ok');
  await page.goto('/#noter');
  await page.reload();
  await page.goto('/#noter');

  const slot = page.locator('[data-ilot="noter"]');
  await expect(slot, 'emplacement noter laissé par M3').toBeVisible();
  const aActions = await page.evaluate(
    () => !!(window as unknown as { Flair?: { actions?: unknown } }).Flair?.actions,
  );
  expect(aActions, 'window.Flair.actions exposé par M3').toBe(true);

  // Accueil : compteur et bouton fixe au-dessus de la barre d'onglets, sans défiler.
  const bouton = page.getByRole('button', { name: /^Noter \d+ titres? de plus$/ });
  await expect(bouton).toBeVisible();
  await bouton.click();

  const url = page.url();
  await expect(page.getByText('1 / 10')).toBeVisible();
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`${i} / 10`, { exact: true })).toBeVisible();
    if (i === 5) {
      // Re-rendu de l'ancien code : la série garde sa place.
      await page.evaluate(() =>
        (
          window as unknown as { Flair: { actions: { rendre?: () => void } } }
        ).Flair.actions.rendre?.(),
      );
      await expect(page.getByText('5 / 10', { exact: true })).toBeVisible();
    }
    // Pas de note prédite pendant la série.
    await expect(page.locator('[data-ilot="noter"]')).not.toContainText(/\d[,.]\d\s*\/10/);
    if (i % 4 === 0) await page.getByRole('button', { name: 'Déjà vu', exact: true }).click();
    else await page.getByRole('button', { name: MOTS[i % 4] as string, exact: true }).click();
  }
  await expect(page.getByRole('heading', { name: /goûts ont bougé|^Merci/i })).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByRole('button', { name: /^Noter \d+ titres? de plus$/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Voir mes recommandations' })).toBeVisible();
  expect(page.url()).toBe(url);
  await page.screenshot({ path: 'e2e/captures/lot1-noter-recompense.png' });
  expect(erreurs).toEqual([]);
});
