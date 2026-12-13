// Lot 4, bloc 4 : import Netflix. Relais TMDB simulé dans la page seulement. Compte @example.com supprimé à la fin.
import { expect, test } from '@playwright/test';
import { creerCompte, motDePasseTest, supprimerCompte } from './compte';

const CAPTURES = '../docs/captures/lot4';
const N = 40;

function csv(): string {
  const l = [
    'Profile Name,Start Time,Duration,Attributes,Title,Supplemental Video Type,Device Type,Bookmark,Latest Bookmark,Country',
  ];
  for (let i = 1; i <= N; i++) {
    l.push(
      `Moi,2026-01-${String((i % 27) + 1).padStart(2, '0')} 20:00:00,01:35:00,,Film Import ${i},,TV,01:35:00,Not latest view,FR`,
    );
    // une ligne en double et une bande-annonce : ni l'une ni l'autre ne compte
    l.push(`Moi,2026-02-01 20:00:00,01:20:00,,Film Import ${i},,TV,01:20:00,Not latest view,FR`);
  }
  l.push('Moi,2026-03-01 20:00:00,00:02:00,,Film Import 1,TRAILER,TV,00:02:00,Not latest view,FR');
  return l.join('\n');
}

test('Import Netflix : titres reconnus en Déjà vu, sans doublon, second import sans effet', async ({
  page,
}) => {
  test.setTimeout(150000);
  let appels = 0;
  await page.route('**/functions/v1/tmdb**', async (route, req) => {
    if (req.method() === 'OPTIONS') return route.fallback();
    const u = new URL(req.url());
    const q = u.searchParams.get('query') ?? '';
    const m = /Film Import (\d+)/.exec(q);
    if (!u.searchParams.get('path')?.includes('search') || !m) return route.fallback();
    appels++;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({
        results: [
          {
            id: 900000 + Number(m[1]),
            media_type: 'movie',
            title: q,
            original_title: q,
            release_date: '2020-05-05',
            overview: '',
            genre_ids: [],
          },
        ],
      }),
    });
  });
  const evenements: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/rpc/evenement')) evenements.push(r.postData() ?? '');
  });
  try {
    await creerCompte(page, `lot4i.${Date.now()}@example.com`, motDePasseTest());
    const importer = async (rouvrir: boolean) => {
      if (rouvrir) {
        await page.reload();
        await page.goto('/#profil');
        await page.locator('[data-so="ligne-import"]').click();
        await expect(page.getByRole('dialog', { name: 'Importer mon historique' })).toBeVisible();
        await page.locator('[data-so="source-netflix"]').click();
      }
      await page.locator('[data-so="fichier"]').setInputFiles({
        name: 'ViewingActivity.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(csv()),
      });
      await expect(page.locator('[data-so="titre-resultat"]'))
        .toBeVisible({ timeout: 60000 })
        .catch(async (e) => {
          console.log(
            'ETAT',
            await page.locator('[data-so="import"]').innerText(),
            'appels',
            appels,
          );
          throw e;
        });
    };
    await page.goto('/#profil');
    await page.locator('[data-so="ligne-import"]').click();
    await page.locator('[data-so="source-netflix"]').click();
    // Un mauvais fichier est refusé avec le nom attendu.
    await page
      .locator('[data-so="fichier"]')
      .setInputFiles({ name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('a,b\n1,2') });
    await expect(
      page.getByText('Ce fichier n’est pas reconnu. Choisis ViewingActivity.csv.'),
    ).toBeVisible();
    await page.screenshot({ path: `${CAPTURES}/import.png` });
    await importer(false);
    await expect(page.locator('[data-so="titre-resultat"]')).toHaveText(
      `${N} titres marqués Déjà vu`,
    );
    await page.screenshot({ path: `${CAPTURES}/import-resultat.png` });
    expect(appels).toBeLessThanOrEqual(N);
    const ids = await page.evaluate(() =>
      (
        window as unknown as {
          Flair: {
            data: {
              state: {
                titles: { id: string; source?: string; statut?: string; etoiles?: number }[];
              };
            };
          };
        }
      ).Flair.data.state.titles
        .filter((t) => t.source === 'import')
        .map((t) => `${t.id}|${t.statut}|${t.etoiles ?? ''}`),
    );
    expect(ids).toHaveLength(N);
    expect(new Set(ids.map((x) => x.split('|')[0])).size).toBe(N);
    expect(ids.every((x) => x.endsWith('|deja_vu|'))).toBe(true);
    // Un second import du même fichier n'ajoute rien.
    await importer(true);
    await expect(page.locator('[data-so="titre-resultat"]')).toHaveText('0 titres marqués Déjà vu');
    await expect(
      page.getByText(`${N} titres étaient déjà dans Flair. On n’a rien changé.`),
    ).toBeVisible();
    const noms = evenements.join('');
    for (const e of [
      'import_commence',
      'import_fichier_choisi',
      'import_fichier_refuse',
      'import_progression',
      'import_termine',
    ])
      expect(noms).toContain(`"${e}"`);
    expect(noms).not.toContain('Film Import');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  } finally {
    await supprimerCompte(page).catch(() => undefined);
  }
});
