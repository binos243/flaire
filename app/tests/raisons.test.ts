/* Raisons de déception : l'ADN est corrigé, et les voisins d'un titre raté « expliqué » sont peu pénalisés. */
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { engine as E, type Title } from '../src/engine/engine';

interface Data {
  SEED: Title[];
  pool: Title[];
}
const here = dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const scenarios = req(join(here, 'engine-scenarios.cjs')) as { loadData: (d: string) => Data };
const data = scenarios.loadData(resolve(here, '..', '..', 'js'));

const notes: Title[] = data.SEED.filter((t) => E.isRated(t)).map((t, i) => ({
  ...t,
  tmdb: { id: 1000 + i, media: 'movie' },
}));
const cle = (t: Title) => E.cleOf(t) as string;
const y = (t: Title) => (E.target(t) as { y: number }).y;
const rates = [...notes].sort((a, b) => y(a) - y(b)).slice(0, 5);
const m0 = E.train(notes, 1);
const cand = data.pool
  .filter((t) => t.t)
  .map((t) => ({ t, m: E.predict(m0, t).m }))
  .sort((p, q) => Math.abs(p.m - 6.5) - Math.abs(q.m - 6.5))[0]!.t;
const C: Title = { ...cand, id: 'cible', tmdb: { id: 9000, media: 'movie' } };
const rate0 = rates[0]!;

function jeu(raisons?: string[]): Title[] {
  return notes.map((r) => {
    const v: string[] = [];
    if (r === rate0) v.push(cle(C));
    for (let i = v.length; i < 40; i++) v.push('movie:5' + String(i).padStart(3, '0'));
    return { ...r, voisins: v, raisons: r === rate0 && raisons ? raisons : [] };
  });
}
const prevoir = (ts: Title[]) => E.predict(E.train(ts, 1), C).m;

describe('raisons de déception', () => {
  it('« trop violent » met peur à 3', () => {
    expect(E.applyReasons({ ...notes[0]!, t: {} } as Title, ['trop violent']).peur).toBe(3);
  });

  it('une raison précise pénalise moins les voisins que « pas mon genre »', () => {
    expect(y(rate0)).toBeLessThan(E.train(notes, 1).mean);
    const long = prevoir(jeu(['trop long']));
    const genre = prevoir(jeu(['pas mon genre']));
    expect(long).toBeGreaterThan(genre);
  });

  it('sans raison : poids 1, prédiction identique à avant', () => {
    const m = E.train(jeu(), 1);
    expect(m.voisins?.actif).toBe(true);
    Object.values(m.voisins?.poids ?? {}).forEach((w) => {
      expect(w).toBe(1);
    });
    expect(E.predict(m, C).m).toBe(
      E.predict({ ...m, voisins: { ...m.voisins!, poids: undefined } }, C).m,
    );
  });
});
