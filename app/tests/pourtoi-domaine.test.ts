/* Domaine de validité, mélange films / séries (16/12/2026), lassitude et recherche quotidienne (18/12/2026). */

import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { engine as E, type Title } from '../src/engine/engine';
import {
  avecPreuve,
  bienRecu,
  type Carte,
  genresHorsGout,
  MELANGE_MIN,
  pagePourToi,
  reculerVus,
  VUS_JOURS_LIBRES,
} from '../src/engine/pourtoi';
import { decouverteVoulue } from '../src/ilots/pourtoi/logique';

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

describe('toujours les mêmes titres', () => {
  it('un titre montré plus de 2 jours sans réaction recule', () => {
    const l = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => ({ id }));
    expect(reculerVus(l, null).map((x) => x.id)).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g']);
    expect(reculerVus(l, { a: VUS_JOURS_LIBRES }).map((x) => x.id)[0]).toBe('a');
    expect(
      reculerVus(l, { a: VUS_JOURS_LIBRES + 2 })
        .map((x) => x.id)
        .indexOf('a'),
    ).toBe(5);
  });
  it('le haut de page change quand ses titres ont été montrés plusieurs jours', () => {
    const avant = page().carrousel.map((c) => c.id);
    const vus = Object.fromEntries(avant.map((id) => [id, VUS_JOURS_LIBRES + 3]));
    const apres = page({ vus }).carrousel.map((c) => c.id);
    /* au plus les films ou séries que le mélange doit garder faute d'autres */
    expect(apres.filter((id) => avant.includes(id)).length).toBeLessThanOrEqual(1); // un seul peut rester faute de remplaçant dans ce petit jeu de titres
  });
  it('une recherche de nouveaux titres par jour, même avec une grosse réserve', () => {
    const t = Date.parse('2026-12-18T10:00:00Z');
    const page0 = { elargir: false, aSeptOuPlus: 300 };
    expect(decouverteVoulue(page0, null, t, false)).toBe('quotidien');
    expect(decouverteVoulue(page0, { jour: '2026-12-17', ts: t - 864e5 }, t, false)).toBe(
      'quotidien',
    );
    const ceJour = decouverteVoulue(page0, null, t, false) && { jour: '', ts: t };
    expect(ceJour).toBeTruthy();
    expect(decouverteVoulue(page0, null, t, true)).toBe(null);
  });
});

describe('goûts lus dans les notes (18/12)', () => {
  const note = (id: string, g: number[], etoiles: number, annee = 2020) =>
    ({
      id,
      titre: id,
      type: 'serie',
      statut: 'vu',
      etoiles,
      genreIds: g,
      annee,
    }) as unknown as Title;
  it('un genre noté souvent et presque jamais adoré est écarté, un genre adoré reste', () => {
    const ts = [
      ...Array.from({ length: 10 }, (_, i) => note(`a${i}`, [9648], 4)),
      ...Array.from({ length: 5 }, (_, i) => note(`b${i}`, [28], 2)),
      note('c', [28], 4),
    ];
    const hg = genresHorsGout(ts);
    expect(hg.has(28)).toBe(true);
    expect(hg.has(9648)).toBe(false);
    expect(hg.has(16)).toBe(true); // animation jamais adorée
  });
  it('sous 15 notes, rien n est écarté', () => {
    expect(genresHorsGout([note('x', [28], 1)]).size).toBe(0);
  });
  it('avecPreuve garde les titres cités, sauf s il en manque', () => {
    const c = (id: string, den: number) =>
      ({ id, p: { voisins: { den, y: 8, aimes: [] } } }) as unknown as Carte;
    expect(avecPreuve([c('a', 2), c('b', 0), c('c', 1)], 2).map((x) => x.id)).toEqual(['a', 'c']);
    expect(avecPreuve([c('a', 2), c('b', 0)], 2).map((x) => x.id)).toEqual(['a', 'b']);
  });
});
