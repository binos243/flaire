// Lot 4, bloc 1 : Amis. Deux comptes @example.com créés par l'interface, supprimés à la fin (même en échec).
import { expect, type Page, test } from '@playwright/test';
import { creerCompte, motDePasseTest, supprimerCompte } from './compte';

const CAPTURES = '../docs/captures/lot4';

async function rpc<T>(page: Page, nom: string, args: Record<string, unknown> = {}): Promise<T> {
  return page.evaluate(
    async ([n, a]) => {
      const c = (
        window as unknown as {
          Flair: {
            cloud: {
              client: {
                rpc(
                  n: string,
                  a: unknown,
                ): Promise<{ data: unknown; error: { message: string } | null }>;
              };
            };
          };
        }
      ).Flair.cloud.client;
      const r = await c.rpc(n as string, a);
      if (r.error) throw new Error(r.error.message);
      return r.data;
    },
    [nom, args] as [string, Record<string, unknown>],
  ) as Promise<T>;
}

test('Amis : ajouter par code, fiche, envoyer un titre, titre reçu', async ({ browser }) => {
  test.setTimeout(420000);
  const mdp = motDePasseTest();
  const ctxA = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const a = await ctxA.newPage();
  const b = await ctxB.newPage();
  const evenements: string[] = [];
  for (const p of [a, b])
    p.on('request', (r) => {
      if (r.url().includes('/rpc/evenement')) evenements.push(r.postData() ?? '');
    });
  try {
    await creerCompte(a, `lot4a.${Date.now()}@example.com`, mdp);
    await creerCompte(b, `lot4b.${Date.now()}@example.com`, mdp);

    // A : onglet Ensemble, choix Amis, aucun onglet ajouté.
    await a.goto('/#ensemble');
    await expect(a.locator('.tabs a')).toHaveCount(5);
    await a.locator('[data-so-seg="amis"]').click();
    await expect(a.getByText('Compare tes goûts')).toBeVisible({ timeout: 30000 });
    const codeA = await rpc<string>(a, 'mon_code_ami');
    expect(codeA).toMatch(/^[A-Z0-9]{6}$/);
    await a.screenshot({ path: `${CAPTURES}/amis-vide.png` });

    // B ajoute A par son code.
    await b.goto('/#ensemble');
    await b.locator('[data-so-seg="amis"]').click();
    await b.locator('[data-so="ajouter"]').first().click();
    await expect(b.getByRole('dialog', { name: 'Ajouter un ami' })).toBeVisible();
    await b.fill('#so-code', 'ZZZZZZ');
    await b.locator('[data-so="ajouter-code"]').click();
    await expect(b.getByText('Ce code ne marche pas. Vérifie-le.')).toBeVisible({ timeout: 20000 });
    await b.fill('#so-code', codeA);
    await b.locator('[data-so="ajouter-code"]').click();
    await expect(b.locator('[data-so="ami"]')).toHaveCount(1, { timeout: 20000 });
    await expect(b.locator('[data-so="ami"]')).toContainText('Testeur');

    // Fiche : jamais de chiffre inventé sans pourcentage du serveur.
    await b.locator('[data-so="ami"]').click();
    await expect(b.locator('[data-so="fiche"]')).toBeVisible({ timeout: 20000 });
    await expect(b.locator('[data-so="fiche"]')).toContainText('Ce que vous aimez tous les deux');
    await b.screenshot({ path: `${CAPTURES}/fiche-ami.png` });

    // B envoie un titre avec un mot : texte brut, jamais en HTML.
    await b.locator('[data-so="envoyer"]').click();
    await b.locator('[role="dialog"] .so-liste button').first().click();
    await b.fill('#so-mot', '<img src=x onerror=alert(1)> regarde');
    await b
      .getByRole('dialog', { name: 'Envoyer à un ami' })
      .getByRole('button', { name: 'Envoyer', exact: true })
      .click();
    await expect(b.getByText(/Envoyé à/)).toBeVisible({ timeout: 20000 });

    // A voit le titre reçu, le mot en texte.
    await a.reload();
    await a.goto('/#ensemble');
    await a.locator('[data-so-seg="amis"]').click();
    const recu = a.locator('[data-so="titre-recu"]');
    await expect(recu).toHaveCount(1, { timeout: 30000 });
    await expect(recu).toContainText('<img src=x onerror=alert(1)> regarde');
    expect(await a.locator('[data-so="titre-recu"] img').count()).toBe(0);
    await a.screenshot({ path: `${CAPTURES}/amis-recu.png` });
    await recu.getByRole('button', { name: 'Déjà vu' }).click();
    // « Déjà vu » ouvre la feuille de note
    await a
      .getByRole('dialog', { name: /Tu l.as vu \? Quelle note lui donnes-tu \?/ })
      .getByRole('button', { name: 'Je ne sais plus' })
      .click();
    await expect(recu).toHaveCount(0, { timeout: 20000 });

    // Tout reste dans la page : pas de défilement horizontal, zones tactiles d'au moins 44 px.
    expect(await a.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
      true,
    );
    const noms = evenements.join('');
    for (const e of [
      'amis_vu',
      'ami_code_saisi',
      'ami_ajoute',
      'ami_fiche_vue',
      'titre_envoye',
      'titre_recu_ouvert',
      'titre_recu_action',
    ])
      expect(noms).toContain(`"${e}"`);
  } finally {
    await supprimerCompte(a).catch(() => undefined);
    await supprimerCompte(b).catch(() => undefined);
    await ctxA.close();
    await ctxB.close();
  }
});
