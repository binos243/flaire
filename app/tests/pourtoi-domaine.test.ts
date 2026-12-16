/* Domaine de validité et mélange films / séries (16/12/2026, retour d'Aubin sur ses recommandations). */

import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { engine as E, type Title } from '../src/engine/engine';
import { bienRecu, MELANGE_MIN, pagePourToi } from '../src/engine/pourtoi';

const here = dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const scenarios = req(join(here, 'engine-scenarios.cjs')) as {
  loadData: (d: string) => { SEED: Title[]; pool: Title[] };
};
const data = scenarios.loadData(resolve(here, '..', '..', 'js'));
const seedIds = new Set(data.SEED.map((t) => t.id));
const MAINTENANT = Date.parse('2026-12-16T12:00:00Z');
/* Catalogue : tous les titres sont établis (sortis il y a 2 ans), un sur 4 est peu connu ou mal reçu. */
const CATALOGUE: Title[] = data.pool
  .filter((t) => !seedIds.has(t.id))
  .map((t, i) => ({
    ...t,
    sortie: '2024-06-01',
    votes: i % 4 === 0 ? 120 : 5000,
    vote: i % 8 === 1 ? 6.1 : 7.4,
  }));
const MODEL = E.train(data.SEED);
const page = (o: Record<string, unknown> = {}) =>
  pagePourToi({
    model: MODEL,
    titres: data.SEED.concat(CATALOGUE),
    maintenant: MAINTENANT,
    jour: '2026-12-16',
    ...o,
  });

describe('domaine de validité', () => {
  it('bienRecu : assez de votes et une note publique d’au moins 6,6', () => {
    expect(bienRecu({ votes: 65, vote: 6.7 } as Title)).toBe(false);
    expect(bienRecu({ votes: 104, vote: 6.3 } as Title, true)).toBe(false);
    expect(bienRecu({ votes: 104, vote: 7.1 } as Title, true)).toBe(true);
    expect(bienRecu({ votes: 6995, vote: 5.9 } as Title)).toBe(false);
    expect(bienRecu({ votes: 1500, vote: 7.5 } as Title)).toBe(true);
  });
  it('ni le carrousel ni les rangées ne montrent un titre peu connu ou mal reçu', () => {
    const p = page();
    const montres = [...p.carrousel, ...p.rangees.flatMap((r) => r.items)];
    expect(montres.length).toBeGreaterThan(10);
    expect(montres.filter((c) => !bienRecu(c.t)).map((c) => c.t.titre)).toEqual([]);
  });
});

describe('mélange films et séries', () => {
  it('sans choix Films ou Séries : au moins 2 de chaque sur 5', () => {
    const c = page().carrousel;
    expect(c.length).toBe(5);
    expect(c.filter((x) => x.t.type === 'serie').length).toBeGreaterThanOrEqual(MELANGE_MIN);
    expect(c.filter((x) => x.t.type !== 'serie').length).toBeGreaterThanOrEqual(MELANGE_MIN);
  });
  it('le choix Séries de l’accueil est respecté', () => {
    const c = page({ format: 'series' }).carrousel;
    expect(c.every((x) => x.t.type === 'serie')).toBe(true);
  });
});
