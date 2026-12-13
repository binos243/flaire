// Questionnaire de l'accueil : de l'arrivée à la révélation en moins de 2 minutes, avec au moins 3 recommandations.
import { expect, test } from '@playwright/test';

test('questionnaire une question à la fois : révélation en moins de 2 minutes', async ({
  page,
}) => {
  const debut = Date.now();
  await page.goto('/');
  await expect(page.getByText(/Question 1 sur/)).toBeVisible({ timeout: 30000 });
  await expect(page.getByRole('button', { name: 'Encore 2 titres à aimer' })).toBeVisible();
  const adore = page.getByRole('button', { name: 'J’adore', exact: true });
  const pasVu = page.getByRole('button', { name: 'Pas vu', exact: true });
  await pasVu.click();
  await expect(page.getByText(/Question 2 sur/)).toBeVisible();
  for (let i = 0; i < 2; i++) {
    await adore.click();
    await page.waitForTimeout(250);
  }
  await page.getByRole('button', { name: 'Voir mes recommandations' }).click();
  await expect(page.getByRole('heading', { name: /Tes premières recommandations/ })).toBeVisible();
  await expect(page.locator('[data-info="parce-que"]')).toContainText('Parce que tu as adoré');
  expect(await page.locator('.ac-titre').count()).toBeGreaterThanOrEqual(3);
  expect(Date.now() - debut).toBeLessThan(120000);
});
