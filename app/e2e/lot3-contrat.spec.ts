// Lot 3, F0 : contrat entre l'ancien code et les îlots (docs/lot3-plan.md, section 4).
// Un compte @example.com est créé par l'interface puis supprimé par Profil à la fin.
import { expect, test } from '@playwright/test';
import { creerCompte, motDePasseTest, supprimerCompte } from './compte';

type T = {
  id: string;
  titre: string;
  statut: string;
  prev?: unknown;
  origine?: string;
  jeRegardeLe?: number;
};
type Actions = {
  jeRegarde(id: string, o?: object): Promise<unknown>;
  pasPourMoi(id: string, o?: string): Promise<unknown>;
  noter(id: string, e: number, o: string): Promise<unknown>;
  fileNoter(n: number): Promise<{ id: string }[]>;
  modele(): unknown;
};
const lire = (id: string) =>
  `(() => (window.Flair.data.state.titles.find((t) => t.id === ${JSON.stringify(id)})))()`;

test('Je regarde, note du lendemain, Pas pour moi, route #flairplus', async ({ page }) => {
  test.setTimeout(240000);
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await creerCompte(page, `lot3.${Date.now()}@example.com`, motDePasseTest());

  // Deux titres ouverts distincts.
  const ids = await page.evaluate(() =>
    (window as unknown as { Flair: { data: { state: { titles: T[] } } } }).Flair.data.state.titles
      .filter((t) => t.statut === 'candidat')
      .slice(0, 2)
      .map((t) => t.id),
  );
  expect(ids.length).toBe(2);
  const [a, b] = ids as [string, string];
  const act = (f: string, ...args: unknown[]) =>
    page.evaluate(
      ([f2, args2]) =>
        (window as unknown as { Flair: { actions: Record<string, (...x: unknown[]) => unknown> } })
          .Flair.actions[f2 as string]!(...(args2 as unknown[])),
      [f, args] as const,
    );
  expect(
    await page.evaluate(
      () => (window as unknown as { Flair: { actions: Actions } }).Flair.actions.modele() !== null,
    ),
  ).toBe(true);

  // 1. Je regarde fige la prévision, avec l'origine pour_toi.
  await act('jeRegarde', a, { origine: 'pour_toi', zone: 'carrousel', rang: 1 });
  await expect
    .poll(async () => (await page.evaluate(lire(a))) as T)
    .toMatchObject({ statut: 'je_regarde', origine: 'pour_toi' });
  const t1 = (await page.evaluate(lire(a))) as T;
  expect(t1.prev).toBeTruthy();
  expect(typeof t1.jeRegardeLe).toBe('number');

  // 2. La note du lendemain garde l'origine pour_toi et la prévision figée.
  await act('noter', a, 4, 'lendemain');
  await expect.poll(async () => ((await page.evaluate(lire(a))) as T).statut).toBe('vu');
  const t2 = (await page.evaluate(lire(a))) as T;
  expect(t2.origine).toBe('pour_toi');
  expect(t2.prev).toEqual(t1.prev);

  // 3. Pas pour moi : disparaît de Pour toi et de Noter, mais la recherche le trouve.
  await act('pasPourMoi', b, 'pour_toi');
  await expect.poll(async () => ((await page.evaluate(lire(b))) as T).statut).toBe('pas_pour_moi');
  await page.goto('/#pour-toi');
  await expect(page.locator('#view .card').first()).toBeVisible({ timeout: 20000 });
  await expect(page.locator(`#view [data-id="${b}"]`)).toHaveCount(0);
  const file = (await act('fileNoter', 40)) as { id: string }[];
  expect(file.map((t) => t.id)).not.toContain(b);
  const titreB = ((await page.evaluate(lire(b))) as T).titre;
  await page.goto('/#chercher');
  await page.fill('#q', titreB);
  await page.getByRole('button', { name: 'Chercher', exact: true }).click();
  await expect(page.locator(`#view [data-id="${b}"]`).first()).toBeVisible();

  // 4. Interrupteur éteint et personne non abonnée : #flairplus renvoie vers Pour toi.
  await page.goto('/#flairplus');
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#pour-toi');
  await expect(page.locator('[data-ilot="flairplus"]')).toHaveCount(0);

  await supprimerCompte(page);
  expect(erreurs).toEqual([]);
});
