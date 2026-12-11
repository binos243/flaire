import { expect, type Page, test } from '@playwright/test';

const DOMAINES_PUB = /googlesyndication|doubleclick|fundingchoicesmessages|adtrafficquality/;
type W = { Flair: { ilots: { monter: (r: Document) => void }; cloud: { client: unknown } } };
const REGIE = /googlesyndication|doubleclick|adtrafficquality/;

async function preparer(page: Page, pubActive: boolean, cmp?: 'accepte' | 'refuse') {
  const vues: string[] = [];
  page.on('request', (r) => {
    if (DOMAINES_PUB.test(r.url())) vues.push(r.url());
  });
  await page.route('**/rest/v1/reglages_app*', (r) =>
    r.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([{ cle: 'pub_active', valeur: pubActive }]),
    }),
  );
  if (cmp) {
    // Fausse CMP : répond tout de suite par le choix voulu (aucun accès réseau réel).
    await page.route('**/fundingchoicesmessages.google.com/**', (r) =>
      r.fulfill({
        contentType: 'text/javascript',
        body: `window.__tcfapi=function(c,v,cb){cb({eventStatus:'useractioncomplete',gdprApplies:true,purpose:{consents:{'1':${cmp === 'accepte'}}}},true)};`,
      }),
    );
  }
  // Rien n'atteint jamais une vraie régie pendant les tests.
  await page.route(REGIE, (r) => r.abort());
  return vues;
}

async function monter(page: Page, url: string, lieu: string) {
  await page.goto(url);
  await page.waitForFunction(
    () =>
      !!(window as unknown as W).Flair?.ilots?.monter &&
      !!(window as unknown as W).Flair?.cloud?.client,
  );
  await page.evaluate((l) => {
    const d = document.createElement('div');
    d.id = 'test-pub';
    d.dataset.ilot = 'pub';
    d.dataset.lieu = l;
    document.body.appendChild(d);
    (window as unknown as W).Flair.ilots.monter(document);
  }, lieu);
  await page.waitForTimeout(1500);
}

test("pub_active faux : aucune requête vers les domaines pub, rien à l'écran", async ({ page }) => {
  const vues = await preparer(page, false);
  await monter(page, '/?pubclient=ca-pub-1', 'recompense');
  expect(vues).toEqual([]);
  await expect(page.locator('#test-pub [data-pub]')).toHaveCount(0);
});

test("écran Noter : aucune requête, rien à l'écran", async ({ page }) => {
  const vues = await preparer(page, true, 'accepte');
  await monter(page, '/?pubclient=ca-pub-1', 'noter');
  expect(vues).toEqual([]);
  await expect(page.locator('#test-pub [data-pub]')).toHaveCount(0);
});

test('consentement refusé : ni AdSense ni requête régie, emplacement absent', async ({ page }) => {
  const vues = await preparer(page, true, 'refuse');
  await monter(page, '/?pubclient=ca-pub-1', 'recompense');
  // Seule la CMP (stubbée) a été demandée ; aucun domaine de la régie.
  expect(vues.filter((u) => REGIE.test(u))).toEqual([]);
  await expect(page.locator('#test-pub [data-pub]')).toHaveCount(0);
});

test("mode d'essai local : fausse annonce « Publicité », aucune requête externe", async ({
  page,
}) => {
  const vues = await preparer(page, false);
  await monter(page, '/?pubtest=1', 'recompense');
  expect(vues).toEqual([]);
  const bloc = page.locator('#test-pub [data-pub]');
  await expect(bloc).toBeVisible();
  await expect(bloc).toContainText('Publicité');
  await page.screenshot({ path: 'e2e/captures/pub-essai.png' });
});
