// Lot 4 : parcours d'une personne invitée par lien de couple, jusqu'à « Garde tes résultats ».
import { expect, test } from '@playwright/test';
import { creerCompte, motDePasseTest, supprimerAnonyme, supprimerCompte } from './compte';

test('Invité par lien de couple : prénom gardé, un seul départ, résultats à garder', async ({
  browser,
}) => {
  test.setTimeout(240000);
  const ctxA = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const ctxC = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const a = await ctxA.newPage();
  const c = await ctxC.newPage();
  const evenements: string[] = [];
  c.on('request', (r) => {
    if (r.url().includes('/rpc/evenement')) evenements.push(r.postData() ?? '');
  });
  try {
    await creerCompte(a, `lot4j.${Date.now()}@example.com`, motDePasseTest());
    await a.goto('/#ensemble');
    const msg = await a.evaluate(async () => {
      let texte = '';
      (navigator as unknown as { share: (d: { text: string }) => Promise<void> }).share = async (
        d,
      ) => {
        texte = d.text;
      };
      document.querySelector<HTMLElement>('[data-act="invite"]')?.click();
      await new Promise((r) => setTimeout(r, 300));
      return texte;
    });
    const lien = (msg.match(/(http\S+#\/i\/[A-Z0-9]+)/) ?? [])[1] as string;
    expect(lien).toBeTruthy();

    await c.goto(lien);
    await expect(c.locator('[data-so="invitation"]')).toContainText('Testeur', { timeout: 30000 });
    await c.getByRole('button', { name: 'Commencer' }).click();
    await expect(c.locator('[data-so="bandeau-invite"]')).toContainText('Testeur');
    await expect(c.getByRole('button', { name: 'Je commence' })).toHaveCount(0);
    const tuiles = c.locator('.ac-tuile');
    await expect(tuiles.first()).toBeVisible({ timeout: 30000 });
    for (let i = 0; i < 3; i++) await tuiles.nth(i).click();
    await c.getByRole('button', { name: 'Voir mes recommandations' }).click();
    await expect(
      c.getByRole('heading', { name: 'Débloque toutes tes recommandations' }),
    ).toBeVisible({
      timeout: 30000,
    });
    await expect(c.locator('[data-so="bandeau-invite"]')).toContainText('Testeur');
    expect(evenements.join('')).toContain('"invitation_questionnaire_termine"');
    await c.screenshot({ path: '../docs/captures/lot4/invite-garder.png' });
    await supprimerAnonyme(c).catch(() => undefined);
  } finally {
    await supprimerCompte(a).catch(() => undefined);
    await ctxA.close();
    await ctxC.close();
  }
});
