/* Audit 1.1 : trois goûts opposés (romance sur Netflix, polar, cinéma d'auteur) ne se partagent pas plus
   d'1 titre sur 5 dans le carrousel. Mesuré sur le moteur et le catalogue de test, sans serveur. */
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { engine as E, type Title } from '../src/engine/engine';
import { estEtabli, pagePourToi } from '../src/engine/pourtoi';

const here = dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const scenarios = req(join(here, 'engine-scenarios.cjs')) as {
  loadData: (d: string) => { SEED: Title[]; pool: Title[] };
};
const data = scenarios.loadData(resolve(here, '..', '..', 'js'));
const MAINTENANT = Date.parse('2026-12-11T12:00:00Z');

const genres = (t: Title) => t.genreIds ?? [];
const PROFILS: Record<string, { aime: (t: Title) => boolean; plateformes: string[] }> = {
  romance: { aime: (t) => genres(t).includes(10749), plateformes: ['Netflix'] },
  polar: { aime: (t) => genres(t).includes(80) || genres(t).includes(53), plateformes: [] },
  auteur: {
    aime: (t) => genres(t).includes(18) && !genres(t).includes(10749) && (t.votes ?? 0) < 20000,
    plateformes: [],
  },
};

function carrouselDe(nom: string): string[] {
  const p = PROFILS[nom] as (typeof PROFILS)[string];
  const notes: Title[] = data.pool
    .filter((t) => t.tmdb || t.id)
    .slice(0, 400)
    .map((t, i) => ({
      ...t,
      statut: 'vu',
      etoiles: p.aime(t) ? 4 : i % 3 === 0 ? 1 : 2,
      maj: 1,
    }));
  const vus = new Set(notes.map((t) => t.id));
  const model = E.train(notes);
  const ouverts = data.pool
    .filter((t) => !vus.has(t.id))
    .map((t) => ({ ...t, statut: 'candidat' }));
  const titres = notes.concat(ouverts);
  const page = pagePourToi({
    model,
    titres,
    plateformes: p.plateformes,
    maintenant: MAINTENANT,
    jour: '2026-12-11',
  });
  return page.carrousel.map((c) => c.id);
}

describe('carrousel : trois goûts opposés', () => {
  const lots = Object.fromEntries(Object.keys(PROFILS).map((n) => [n, carrouselDe(n)]));
  it('chaque carrousel a 5 titres établis', () => {
    for (const ids of Object.values(lots)) expect(ids.length).toBe(5);
    const parId = new Map(data.pool.map((t) => [t.id, t]));
    const hors = Object.values(lots)
      .flat()
      .filter((id) => !estEtabli(parId.get(id) as Title, MAINTENANT));
    expect(hors).toEqual([]);
  });
  it('deux profils ne partagent pas plus d’1 titre sur 5', () => {
    const noms = Object.keys(lots);
    for (let i = 0; i < noms.length; i++)
      for (let j = i + 1; j < noms.length; j++) {
        const a = lots[noms[i] as string] as string[];
        const b = new Set(lots[noms[j] as string] as string[]);
        expect(a.filter((x) => b.has(x)).length, `${noms[i]} / ${noms[j]}`).toBeLessThanOrEqual(1);
      }
  });
});
