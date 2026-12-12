// Lot 4, blocs 2 et 3 (et 5) : groupes, invitation par lien, chacun balaie, cartes. Deux comptes @example.com
// créés par l'interface, supprimés à la fin (même en échec).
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

test('Groupes, invitation du partenaire par lien, chacun balaie, cartes', async ({ browser }) => {
  test.setTimeout(300000);
  const mdp = motDePasseTest();
  const ctxA = await browser.newContext({
    viewport: { width: 390, height: 844 },
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const ctxC = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const a = await ctxA.newPage();
  const b = await ctxB.newPage();
  const c = await ctxC.newPage();
  const evenements: string[] = [];
  b.on('console', (m) => m.type() === 'error' && console.log('B console:', m.text()));
  b.on('pageerror', (e) => console.log('B pageerror:', e.message));
  for (const p of [a, b, c])
    p.on('request', (r) => {
      if (r.url().includes('/rpc/evenement')) evenements.push(r.postData() ?? '');
    });
  try {
    await creerCompte(a, `lot4g.${Date.now()}@example.com`, mdp);
    await creerCompte(b, `lot4h.${Date.now()}@example.com`, mdp);

    // ---- Groupes ----
    await a.goto('/#ensemble');
    await a.locator('[data-so-seg="groupes"]').click();
    await expect(a.getByText('Choisir à plusieurs')).toBeVisible({ timeout: 30000 });
    await a.locator('[data-so="creer-groupe"]').first().click();
    await a.fill('#so-gn', 'Soirée du jeudi');
    await a
      .getByRole('dialog', { name: 'Nouveau groupe' })
      .getByRole('button', { name: 'Créer' })
      .click();
    const invite = a.getByRole('dialog', { name: 'Inviter dans le groupe' });
    await expect(invite).toBeVisible({ timeout: 20000 });
    const codeG = ((await invite.innerText()).match(/Code du groupe : ([A-Z0-9]{8})/) ??
      [])[1] as string;
    expect(codeG).toBeTruthy();
    await a.screenshot({ path: `${CAPTURES}/groupe-invite.png` });
    await invite
      .getByRole('button', { name: /Copier le message|Envoyer le lien/ })
      .first()
      .waitFor();
    await a.keyboard.press('Escape');

    await b.goto('/#ensemble');
    await b.locator('[data-so-seg="groupes"]').click();
    await b.getByRole('button', { name: "J'ai un code de groupe" }).first().click();
    await b.fill('#so-gc', 'ZZZZZZZZ');
    await b.getByRole('button', { name: 'Rejoindre' }).click();
    await expect(b.getByText('Ce code ne marche pas. Vérifie-le.')).toBeVisible({ timeout: 20000 });
    await b.fill('#so-gc', codeG);
    await b.getByRole('button', { name: 'Rejoindre' }).click();
    await expect(b.locator('[data-so="groupe-ligne"]')).toHaveCount(1, { timeout: 20000 });

    await a.reload();
    await a.goto('/#ensemble');
    await a.locator('[data-so-seg="groupes"]').click();
    await a.locator('[data-so="groupe-ligne"]').click();
    await expect(a.getByText('2 personnes').first()).toBeVisible({ timeout: 20000 });
    await expect(a.getByRole('heading', { name: 'Pour le groupe' })).toBeVisible();
    await a.screenshot({ path: `${CAPTURES}/groupe.png` });
    // Les contraintes ne disent jamais qui : seulement des identifiants de titres.
    const idg = (await rpc<{ id: string }[]>(a, 'mes_groupes'))[0]?.id as string;
    const contraintes = await rpc<Record<string, unknown>>(a, 'groupe_contraintes', { p_id: idg });
    expect(Object.keys(contraintes).sort()).toEqual(['a_eviter', 'deja_vus', 'membres']);
    expect((contraintes.a_eviter as unknown[]).every((x) => typeof x === 'string')).toBe(true);

    // Ajouter un titre depuis sa fiche.
    await a.goto('/#chercher');
    await a.goto('/#liste');
    await a.goto('/#pour-toi');
    await expect(a.locator('[data-act="open"]').first()).toBeVisible({ timeout: 40000 });
    await a.locator('[data-act="open"]').first().click();
    await a.locator('[data-so="titre-groupe"]').click();
    await a
      .getByRole('dialog', { name: 'Ajouter à un groupe' })
      .getByRole('button', { name: /Soirée du jeudi/ })
      .click();
    await expect(a.getByText('Ajouté à Soirée du jeudi.')).toBeVisible({ timeout: 20000 });

    // ---- Invitation du partenaire par lien ----
    await a.goto('/#ensemble');
    await a.locator('[data-so-seg="couple"]').click();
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

    // Une personne sans compte voit l'arrivée, avec le prénom, avant tout questionnaire.
    await c.goto(lien);
    await expect(c.locator('[data-so="invitation"]')).toContainText("t'invite à regarder à deux", {
      timeout: 30000,
    });
    await expect(c.locator('[data-so="invitation"]')).toContainText('Testeur');
    await expect(c.getByRole('button', { name: 'Commencer' })).toBeVisible();
    await c.screenshot({ path: `${CAPTURES}/invitation-recue.png` });

    // B (compte vérifié) accepte : comptes liés, puis Chacun balaie chez les deux.
    await b.goto(lien);
    await expect(b.locator('[data-so="invitation"]')).toBeVisible({ timeout: 30000 });
    await b.locator('[data-so="accepter"]').click();
    await expect(b.getByText(/Comptes liés/)).toBeVisible({ timeout: 30000 });
    await b.goto('/#ensemble');
    await expect(b.locator('[data-so="chacun-balaie"]')).toBeVisible({ timeout: 30000 });
    await b.screenshot({ path: `${CAPTURES}/couple.png` });
    await b.locator('[data-so="balayer"]').click();
    const carte = b.locator('[data-so="carte"]');
    const premiere = await carte.waitFor({ timeout: 20000 }).then(
      () => true,
      () => false,
    );
    if (premiere) {
      await expect(b.getByText('ne voit jamais tes refus').first()).toBeVisible();
      await b.screenshot({ path: `${CAPTURES}/couple-balayage.png` });
      for (let i = 0; i < 25; i++) {
        if (await b.getByText('Tu as fini').isVisible()) break;
        await b
          .locator('[data-so="envie"]')
          .click({ timeout: 10000 })
          .catch(() => undefined);
        await b.waitForTimeout(150);
      }
      await expect(b.getByText('Tu as fini')).toBeVisible({ timeout: 30000 });
    } else await expect(b.getByText(/Vous avez fait le tour/)).toBeVisible();
    const lignes = await b.evaluate(async () => {
      const cl = (
        window as unknown as {
          Flair: {
            cloud: {
              client: {
                from(t: string): {
                  select(
                    c: string,
                  ): Promise<{ data: unknown[] | null; error: { message: string } | null }>;
                };
              };
            };
          };
        }
      ).Flair.cloud.client;
      const r = await cl.from('couple_balayage').select('titre_id');
      return r.error ? `ERR ${r.error.message}` : (r.data?.length ?? 0);
    });
    expect(lignes).toBeGreaterThan(0);
    // Jamais le refus de l'autre : couple_matchs ne rend que des titres que les deux ont voulus.
    const matchs = await rpc<unknown[]>(b, 'couple_matchs');
    expect(Array.isArray(matchs)).toBe(true);

    // ---- Cartes à partager ----
    await a.goto('/#profil');
    await a.locator('[data-so="ligne-carte"]').click();
    const feuille = a.getByRole('dialog', { name: 'Ta carte' });
    await expect(feuille).toBeVisible();
    await a.locator('[data-so="modele-compare"]').click();
    await expect(a.locator('canvas.so-apercu')).toBeVisible({ timeout: 20000 });
    await a.screenshot({ path: `${CAPTURES}/carte.png` });
    const [dl] = await Promise.all([
      a.waitForEvent('download', { timeout: 20000 }),
      a.locator('[data-so="carte-partager"]').click(),
    ]);
    expect(dl.suggestedFilename()).toBe('flair.png');
    await a.locator('[data-so="carte-lien"]').click();
    await expect(a.getByText('Lien copié.')).toBeVisible();

    // B quitte le groupe ; A reste.
    await b.reload();
    await b.goto('/#ensemble');
    await b.locator('[data-so-seg="groupes"]').click();
    await b.locator('[data-so="groupe-ligne"]').click();
    await b.getByRole('button', { name: 'Quitter le groupe' }).click();
    await b
      .getByRole('dialog', { name: 'Quitter le groupe' })
      .getByRole('button', { name: 'Quitter', exact: true })
      .click();
    await expect(b.getByText('Choisir à plusieurs')).toBeVisible({ timeout: 20000 });

    expect(await a.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
      true,
    );
    const noms = evenements.join('');
    for (const e of [
      'groupes_vu',
      'groupe_cree',
      'groupe_rejoint',
      'groupe_pour_le_groupe_vu',
      'groupe_titre_ajoute',
      'groupe_quitte',
      'invitation_partenaire_envoyee',
      'invitation_ouverte',
      'couple_lie',
      'couple_balayage_commence',
      'carte_creee',
      'carte_partagee',
      'carte_lien_copie',
    ])
      expect(noms).toContain(`"${e}"`);
  } finally {
    await supprimerCompte(a).catch(() => undefined);
    await supprimerCompte(b).catch(() => undefined);
    await ctxA.close();
    await ctxB.close();
    await ctxC.close();
  }
});
