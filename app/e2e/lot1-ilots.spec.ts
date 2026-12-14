// Îlots du lot 1 (M4b) : bande-annonce, bulle Valeur sûre, bandeau d'installation.
// Les services de l'ancien code (relais TMDB, RPC, actions) sont pilotés par interception réseau
// ou par `window.Flair`. Le test « fiche d'un titre français » complet attend le branchage
// de `<div data-ilot="ba">` dans la fiche (M3) : ici l'emplacement est posé à la main.
import { expect, type Page, test } from '@playwright/test';

test.use({ locale: 'fr-FR' });
const KNOWN_404 = '/rest/v1/rpc/evenement';

function videosFr() {
  return {
    results: [
      { key: 'ENenenen001', site: 'YouTube', type: 'Trailer', iso_639_1: 'en' },
      { key: 'FRfrfrfr001', site: 'YouTube', type: 'Trailer', iso_639_1: 'fr' },
    ],
  };
}

async function prepare(page: Page) {
  const erreurs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.location().url.includes(KNOWN_404)) erreurs.push(m.text());
  });
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, body: '' }));
  await page.route('**/rest/v1/rpc/evenement', (r) => r.fulfill({ status: 204, body: '' }));
  return erreurs;
}

test('fiche d’un titre français : la vidéo fr s’ouvre sur youtube-nocookie, au toucher seulement', async ({
  page,
}) => {
  const erreurs = await prepare(page);
  let appelsVideos = 0;
  let url = '';
  await page.route('**/functions/v1/tmdb**', (r) => {
    appelsVideos++;
    url = r.request().url();
    return r.fulfill({ json: videosFr(), headers: { 'access-control-allow-origin': '*' } });
  });
  await page.route('https://www.youtube-nocookie.com/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<html><body>lecteur</body></html>' }),
  );
  await page.goto('/');
  await expect(page.locator('.ac-hero h1')).toBeVisible();
  await page.evaluate(() => {
    const F = (
      window as unknown as {
        Flair: { cloud: { token: () => string }; ilots: { monter(r: Element): void } };
      }
    ).Flair;
    F.cloud.token = () => 'jeton-test';
    const d = document.createElement('div');
    d.id = 'fiche-test';
    d.innerHTML =
      '<div data-ilot="ba" data-media="movie" data-tmdb="70523" data-titre="Nuit Blanche" data-langue-originale="fr"></div>';
    document.body.append(d);
    F.ilots.monter(d);
  });
  await expect(page.getByRole('button', { name: 'Voir la bande-annonce' })).toBeVisible();
  expect(appelsVideos).toBe(0);
  await expect(page.locator('iframe[src*="youtube"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Voir la bande-annonce' }).click();
  const iframe = page.locator('iframe[src*="youtube-nocookie.com/embed/FRfrfrfr001"]');
  await expect(iframe).toBeVisible();
  expect(url).toContain('/movie/70523/videos');
  expect(erreurs).toEqual([]);
});

test('bulle Valeur sûre : chiffre perso, chiffre des testeurs, aucun chiffre', async ({ page }) => {
  await prepare(page);
  let rpc: unknown = { v: 0.8, n: 120, personnes: 12 };
  await page.route('**/rest/v1/rpc/valeur_sure_collectif', (r) =>
    r.fulfill({ json: rpc, headers: { 'access-control-allow-origin': '*' } }),
  );
  await page.goto('/');
  await expect(page.locator('.ac-hero h1')).toBeVisible();
  const ouvrir = (perso: { v: number; n: number }) =>
    page.evaluate((p) => {
      const F = (
        window as unknown as {
          Flair: Record<string, unknown> & {
            ilots: { ouvrirValeurSure(a: string, b: string): void };
            actions?: object;
          };
        }
      ).Flair;
      F.actions = { ...(F.actions || {}), valeurSurePerso: () => p };
      F.ilots.ouvrirValeurSure('t1', 'pour_toi');
    }, perso);
  const bulle = page.getByTestId('bulle-valeur-sure');

  await ouvrir({ v: 0.8, n: 14 });
  await expect(bulle).toContainText('tu les as aimés 8 fois sur 10');
  await expect(bulle).toContainText('Sur tes 14 titres vérifiés.');
  await page.keyboard.press('Escape');
  await expect(bulle).toHaveCount(0);

  await ouvrir({ v: 1, n: 3 });
  await expect(bulle).toContainText('les testeurs de Seriiz les ont aimés 8 fois sur 10');
  await page.mouse.click(190, 60); // toucher hors de la feuille
  await expect(bulle).toHaveCount(0);

  rpc = { v: 0.8, n: 12, personnes: 3 };
  await ouvrir({ v: 1, n: 3 });
  await expect(bulle).toContainText('Seriiz est très confiant pour ce titre.');
  await expect(bulle).not.toContainText('fois sur 10');
  await bulle.getByRole('button', { name: 'Compris' }).click();
  await expect(bulle).toHaveCount(0);
});

test('bandeau d’installation : absent aux visites 1 et 2, présent à la 3e', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const bandeau = (p: Page) => p.getByRole('region', { name: 'Installer Seriiz' });
  for (const visite of [1, 2, 3]) {
    const page = await ctx.newPage(); // nouvel onglet = nouvelle session, localStorage partagé
    await prepare(page);
    await page.goto('/');
    await expect(page.locator('.ac-hero h1')).toBeVisible();
    if (visite < 3) await expect(bandeau(page)).toHaveCount(0);
    else {
      await expect(bandeau(page)).toBeVisible();
      await bandeau(page).getByRole('button', { name: 'Fermer' }).click();
      await expect(bandeau(page)).toHaveCount(0);
    }
    await page.close();
  }
  const page = await ctx.newPage();
  await prepare(page);
  await page.goto('/');
  await expect(page.locator('.ac-hero h1')).toBeVisible();
  await expect(bandeau(page)).toHaveCount(0); // refus mémorisé
  await ctx.close();
});
