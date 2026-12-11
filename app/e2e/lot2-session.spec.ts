import { expect, test } from '@playwright/test';

// Session factice (jeton non valide côté serveur) : on vérifie seulement le cloisonnement des deux applis.
const SESSION = JSON.stringify({
  access_token: 'a.b.c',
  refresh_token: 'refresh-test',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: '00000000-0000-0000-0000-000000000001', is_anonymous: false },
});

test("la session du site en ligne (flair-auth) n'est ni copiée ni modifiée", async ({ page }) => {
  await page.addInitScript((s) => {
    if (!localStorage.getItem('flair-auth')) localStorage.setItem('flair-auth', s);
  }, SESSION);
  await page.goto('/');
  await expect(page.locator('#d-h, #view').first()).toBeVisible();
  const r = await page.evaluate(() => ({
    ancienne: localStorage.getItem('flair-auth'),
    nouvelle: localStorage.getItem('flair2-auth'),
  }));
  expect(r.ancienne).toBe(SESSION);
  expect(r.nouvelle === null || !r.nouvelle.includes('refresh-test')).toBe(true);
});
