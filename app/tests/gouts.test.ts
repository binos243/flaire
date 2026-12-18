/* Goûts durables : les raisons données en notant pèsent sur toutes les recommandations futures. */
import { describe, expect, it } from 'vitest';
import { engine as E, goutsOf, type Title } from '../src/engine/engine';

let n = 0;
function titre(over: Partial<Title>): Title {
  n++;
  return {
    id: 't' + n,
    titre: 'Titre ' + n,
    type: 'film',
    annee: 2020,
    tmdb: { id: 100 + n, media: 'movie' },
    t: { eni: 1, ruse: 1, emp: 1, lent: 1, ryt: 1 },
    genreIds: [18],
    vote: 7.2,
    votes: 4000,
    ...over,
  };
}
const note = (y: number, over: Partial<Title> = {}) => titre({ note: y, statut: 'vu', ...over });

function jeu(raisons?: string[]): Title[] {
  return [
    note(3, { t: { lent: 3, ryt: 0, eni: 1 }, raisons }),
    note(3, { t: { lent: 3, ryt: 0, eni: 1 }, raisons }),
    note(3, { t: { lent: 3, ryt: 1, eni: 1 }, raisons }),
    note(8, { t: { lent: 0, ryt: 3, eni: 2 } }),
    note(8, { t: { lent: 0, ryt: 2, eni: 2 } }),
    note(7, { t: { lent: 1, ryt: 2, eni: 1 } }),
  ];
}
const lent = titre({ t: { lent: 3, ryt: 0, eni: 1 } });
const vif = titre({ t: { lent: 0, ryt: 2, eni: 1 } });
const prev = (ts: Title[], c: Title) => E.predict(E.train(ts, 1), c);

describe('goûts tirés des raisons', () => {
  it('« trop long » fait baisser un titre lent, pas un titre vif', () => {
    const avec = jeu(['trop long']);
    const sans = jeu();
    expect(prev(avec, lent).m).toBeLessThanOrEqual(prev(sans, lent).m - 0.5);
    expect(prev(avec, lent).gouts?.cle).toBe('lent');
    expect(prev(avec, vif).gouts).toBeUndefined();
    expect(prev(avec, vif).m).toBeCloseTo(prev(sans, vif).m, 10);
  });

  it('sans aucune raison : rien ne change et gouts est absent', () => {
    const ts = jeu();
    expect(goutsOf(ts).liste).toEqual([]);
    const p = prev(ts, lent);
    expect('gouts' in p).toBe(false);
    expect(E.train(ts, 1).gouts?.pref).toEqual({});
  });

  it('« pas mon genre » baisse un candidat policier, sauf si la personne adore souvent le policier', () => {
    const polar = titre({ genreIds: [80], t: { eni: 1, ruse: 1, lent: 1, ryt: 1 } });
    const base = (y: number) =>
      note(y, { genreIds: [80], raisons: y < 5 ? ['pas mon genre'] : [] });
    const aime = [note(8), note(8), note(7), note(5), base(3)];
    const sans = aime.map((t) => ({ ...t, raisons: [] }));
    expect(prev(aime, polar).m).toBeLessThan(prev(sans, polar).m);
    expect(prev(aime, polar).gouts?.cle).toBe('genre');
    const adore = [base(9), base(9), base(9), base(3), note(6), note(6), note(5)];
    expect(goutsOf(adore).pen[80]).toBeUndefined();
    expect(prev(adore, polar).gouts).toBeUndefined();
  });

  it('goutsOf compte les fois', () => {
    const ts = [
      note(3, { raisons: ['trop long', 'pas assez rythmé'] }),
      note(4, { raisons: ['trop long', 'personnages agaçants'] }),
      note(9, { raisons: ['génial retournement'], statut: 'vu' }),
      note(3, { raisons: ['pas mon genre'], genreIds: [80, 18] }),
    ];
    const g = goutsOf(ts);
    const l = (k: string) => g.liste.find((x) => x.cle === k);
    expect(l('lent')).toEqual({ cle: 'lent', sens: -1, n: 3 });
    expect(l('ryt')).toEqual({ cle: 'ryt', sens: 1, n: 2 }); // rythme + retournement
    expect(g.pref.lent).toBeCloseTo(-1.05, 10);
    expect(g.liste.some((x) => x.cle === 'genre:80' && x.n === 1)).toBe(true);
    expect(g.liste.some((x) => x.cle.includes('agaçants'))).toBe(false);
  });
});
