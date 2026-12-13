// @vitest-environment node
// Questionnaire d'accueil refait : chaque question est choisie par gain d'information (comme la file « Noter »),
// et quatre profils simulés très différents obtiennent quatre séries de recommandations différentes.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { engine as E, type Title } from '../src/engine/engine';
import {
  cibleAffichee,
  coeursDe,
  fini,
  modeleQuestions,
  prochaine,
  QUESTIONS_MAX,
  type Repondu,
} from '../src/engine/questions';

const here = dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const sc = req(join(here, 'engine-scenarios.cjs')) as {
  loadData: (d: string) => { pool: Title[] };
};
const pool = sc.loadData(resolve(here, '..', '..', 'js')).pool;
const lib: Record<string, unknown> = {};
vm.runInNewContext(readFileSync(join(here, '../src/legacy/library.js'), 'utf8'), { window: lib });
const connus = (lib.Flair as { ONBOARD: string[] }).ONBOARD;

const aime = (k: string[]) => (t: Title) => k.some((x) => E.tv(t, x) >= 2);
const PROFILS: Record<string, (t: Title) => boolean> = {
  comedie: aime(['com']),
  enquete: aime(['eni', 'real', 'proc']),
  surnaturel: aime(['ado']),
  action: aime(['act']),
};

/** Une personne simulée répond « J'adore » à ce qui lui plaît, « Bof » au reste (elle l'a vu). */
function parcours(plait: (t: Title) => boolean) {
  const reponses: Repondu[] = [];
  const posees: Title[] = [];
  const gains: number[] = [];
  const tops: string[][] = [];
  const top3 = () => {
    const picks = posees.filter((t) => reponses.find((r) => r.id === t.id)?.r === 'adore');
    const cands = pool.filter((t) => !reponses.some((r) => r.id === t.id));
    return E.demo(picks, cands, { n: 12, minYear: 2010 })
      .items.slice(0, 3)
      .map((x) => x.t.id);
  };
  while (!fini(reponses)) {
    const q = prochaine(pool, posees, reponses, { connus });
    if (!q) break;
    posees.push(q.t);
    gains.push(q.gain);
    reponses.push({ id: q.t.id, r: plait(q.t) ? 'adore' : 'bof' });
    tops.push(top3());
  }
  return { reponses, posees, gains, tops, final: top3() };
}

describe('questions de l’accueil', () => {
  const res = Object.fromEntries(Object.entries(PROFILS).map(([k, f]) => [k, parcours(f)]));

  it('chaque question est un titre connu, jamais posé deux fois, avec un gain d’information positif', () => {
    for (const [nom, p] of Object.entries(res)) {
      expect(new Set(p.posees.map((t) => t.id)).size, nom).toBe(p.posees.length);
      expect(p.posees.length, nom).toBeLessThanOrEqual(QUESTIONS_MAX);
      for (const g of p.gains) expect(g, nom).toBeGreaterThan(0);
      expect(
        p.posees.every((t) => connus.includes(t.id)),
        nom,
      ).toBe(true);
    }
  });

  it('le gain d’information baisse à mesure qu’on apprend (même critère que la file Noter)', () => {
    const m0 = modeleQuestions([], []);
    const t = pool.find((x) => x.id === 'gone-girl-2014') as Title;
    const avant = E.infoGain(m0, t);
    const m1 = modeleQuestions([t], [{ id: t.id, r: 'adore' }]);
    expect(E.infoGain(m1, t)).toBeLessThan(avant);
  });

  it('chaque réponse « J’adore » change les trois premières recommandations (au moins 6 fois sur 10)', () => {
    let changes = 0;
    let total = 0;
    for (const p of Object.values(res)) {
      let prec: string[] = [];
      p.reponses.forEach((r, i) => {
        if (r.r !== 'adore') return;
        total++;
        if (prec.join() !== (p.tops[i] ?? []).join()) changes++;
        prec = p.tops[i] ?? [];
      });
      void prec;
    }
    expect(total).toBeGreaterThan(4);
    expect(changes / total).toBeGreaterThanOrEqual(0.6);
  });

  it('quatre profils très différents : quatre séries de trois recommandations différentes, jamais le même premier titre', () => {
    const tops = Object.values(res).map((p) => p.final);
    for (const t of tops) expect(t).toHaveLength(3);
    const noms = Object.keys(res);
    for (let i = 0; i < tops.length; i++)
      for (let j = i + 1; j < tops.length; j++) {
        const a = tops[i] as string[];
        const b = tops[j] as string[];
        expect(a.join(), `${noms[i]} / ${noms[j]}`).not.toBe(b.join());
        expect(a[0], `${noms[i]} / ${noms[j]} : premier titre`).not.toBe(b[0]);
        expect(
          a.filter((x) => b.includes(x)).length,
          `${noms[i]} / ${noms[j]} : titres communs`,
        ).toBeLessThanOrEqual(1);
      }
  });

  it('s’arrête : 3 coups de cœur après 6 réponses, 2 après 8, 12 au plus', () => {
    const r = (s: string): Repondu[] =>
      s
        .split('')
        .map((c, i) => ({ id: `t${i}`, r: c === 'a' ? 'adore' : c === 'b' ? 'bof' : 'pas_vu' }));
    expect(fini(r('aabbbb'))).toBe(false);
    expect(fini(r('aaabbb'))).toBe(true);
    expect(fini(r('aabbbbbb'))).toBe(true);
    expect(fini(r('abbbbbbb'))).toBe(false);
    expect(fini(r('bbbbbbbbbbbb'))).toBe(true);
    expect(coeursDe(r('aab'))).toBe(2);
    expect(cibleAffichee(r('bb'))).toBe(8);
    expect(cibleAffichee(r('bbbbbbbbbb'))).toBe(11);
  });

  it('respecte les plateformes et le format choisis', () => {
    const q = prochaine(pool, [], [], { connus, plats: ['Netflix'], format: 'series' });
    expect(q?.t.type).toBe('serie');
    expect((q?.t.plateformes ?? []).includes('Netflix')).toBe(true);
  });
});
