// Lot 3, F1 : la question du lendemain (feuille du bas de Pour toi). Compte @example.com créé puis supprimé.
// L'horloge de la page est avancée de 6 h (Playwright clock) ; rien n'est modifié dans les données à la main.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import { creerCompte, motDePasseTest, supprimerAnonyme } from './compte';

test.use({ deviceScaleFactor: 2 });

const CAPTURES = fileURLToPath(new URL('../../docs/captures/lot3/', import.meta.url));
mkdirSync(CAPTURES, { recursive: true });
const ORPHELINS: string[] = [];
test.afterAll(() => {
  if (ORPHELINS.length) console.log(`COMPTES NON SUPPRIMES : ${ORPHELINS.join(', ')}`);
  expect(ORPHELINS).toEqual([]);
});

type Ev = { nom: string; props: Record<string, unknown> };
function ecouterEvenements(page: Page): Ev[] {
  const evs: Ev[] = [];
  page.on('request', (r) => {
    if (!r.url().includes('/rest/v1/rpc/evenement') || r.method() !== 'POST') return;
    try {
      const b = JSON.parse(r.postData() ?? '{}');
      evs.push({ nom: b.p_nom, props: b.p_props ?? {} });
    } catch {
      /* corps illisible : ignoré */
    }
  });
  return evs;
}
type Etat = { id: string; titre: string; statut: string; origine?: string; prev?: { m?: number } };
const etatDe = (page: Page, id: string) =>
  page.evaluate(
    (i) =>
      (
        window as unknown as { Flair: { data: { state: { titles: Etat[] } } } }
      ).Flair.data.state.titles.find((t) => t.id === i) ?? null,
    id,
  );

test('question du lendemain : 6 h après, une seule par visite, prévu contre réel', async ({
  page,
}) => {
  test.setTimeout(420000);
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  const evs = ecouterEvenements(page);
  await creerCompte(page, `lendemain.${Date.now()}@example.com`, motDePasseTest());
  try {
    await page.goto('about:blank');
    await page.goto('/#pour-toi');
    const grandes = page.locator('.pt-big:not(.pt-gris)');
    await expect(grandes.first()).toBeVisible({ timeout: 90000 });
    const passer = page.getByTestId('visite-bulle').getByRole('button', { name: 'Passer' });
    if (await passer.isVisible().catch(() => false)) await passer.click();

    // Deux « Je regarde », le plus ancien d'abord. Aucune question tout de suite (moins de 6 h).
    const ids = await grandes.evaluateAll((l) => l.map((e) => e.getAttribute('data-id') as string));
    expect(ids.length).toBeGreaterThanOrEqual(2);
    const [a, b] = ids as [string, string];
    await grandes.nth(0).getByRole('button', { name: 'Je regarde ce titre' }).click();
    await expect.poll(async () => (await etatDe(page, a))?.statut).toBe('je_regarde');
    await page.waitForTimeout(1200);
    await grandes.nth(1).getByRole('button', { name: 'Je regarde ce titre' }).click();
    await expect.poll(async () => (await etatDe(page, b))?.statut).toBe('je_regarde');
    await page.goto('/#profil');
    await page.goto('/#pour-toi');
    await expect(grandes.first()).toBeVisible();
    await page.waitForTimeout(2500);
    await expect(page.locator('section.ld[role="dialog"]')).toHaveCount(0);
    expect(evs.some((e) => e.nom === 'question_lendemain')).toBe(false);

    // L'horloge avance de 6 h : une visite plus tard, une seule question (la plus ancienne).
    await page.clock.install();
    await page.clock.fastForward('06:01:00');
    const dep = evs.length;
    await page.goto('/#profil');
    await page.goto('/#pour-toi');
    const question = page.locator('section.ld[role="dialog"]');
    await expect(question).toBeVisible({ timeout: 30000 });
    await expect(question).toHaveCount(1);
    const titreA = ((await etatDe(page, a)) as Etat).titre;
    const titre = titreA.length <= 17 ? `Alors, ${titreA} ?` : "Alors, il t'a plu ?";
    await expect(question.getByRole('heading')).toHaveText(titre);
    for (const mot of ['Adoré', 'Bien', 'Bof', 'Pas aimé'])
      await expect(question.getByRole('button', { name: mot, exact: true })).toBeVisible();
    await expect(question.getByRole('button', { name: 'Pas encore fini' })).toBeVisible();
    await expect(question.getByRole('button', { name: 'Finalement, pas regardé' })).toBeVisible();
    await expect(question.getByRole('button', { name: "J'ai arrêté" })).toBeVisible();
    await expect(question.getByRole('button', { name: 'Fermer', exact: true })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${CAPTURES}lendemain.png` });
    expect(evs.slice(dep).filter((e) => e.nom === 'question_lendemain')).toEqual([
      { nom: 'question_lendemain', props: { action: 'vue' } },
    ]);

    // Adoré : la note garde l'origine pour_toi, la ligne « prévu contre réel » s'affiche, la feuille se ferme.
    const prevu = ((await etatDe(page, a)) as Etat).prev?.m as number;
    await question.getByRole('button', { name: 'Adoré', exact: true }).click();
    await expect.poll(async () => (await etatDe(page, a))?.statut).toBe('vu');
    expect(((await etatDe(page, a)) as Etat).origine).toBe('pour_toi');
    const attendu = `Flair avait prévu ${(Math.round(prevu * 10) / 10).toFixed(1).replace('.', ',')}. Vu juste.`;
    await expect(page.getByRole('status').filter({ hasText: attendu })).toBeVisible();
    await expect(page.locator('section.ld[role="dialog"]')).toHaveCount(0, { timeout: 15000 });
    expect(evs.some((e) => e.nom === 'note' && e.props.origine === 'lendemain')).toBe(true);
    expect(evs.some((e) => e.nom === 'question_lendemain' && e.props.action === 'note')).toBe(true);

    // Une seule question par visite : la seconde attend la visite suivante.
    await page.goto('/#profil');
    await page.goto('/#pour-toi');
    await expect(grandes.first()).toBeVisible();
    await page.waitForTimeout(3000);
    await expect(page.locator('section.ld[role="dialog"]')).toHaveCount(0);
    expect(erreurs).toEqual([]);
  } finally {
    await supprimerAnonyme(page, ORPHELINS);
  }
});
