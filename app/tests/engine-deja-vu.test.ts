/* Statut « Déjà vu » (lot 1, mission M2) : vu sans note.
   Jamais compté comme une note, exclu à vie de Pour toi, de Noter et des rangées, et signal d'apprentissage
   de poids DEJA_VU_POIDS (choisi par validation croisée, docs/moteur-deja-vu.md : 0). */

import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  DEJA_VU_BONUS,
  DEJA_VU_GRILLE,
  DEJA_VU_POIDS,
  engine as E,
  type Title,
} from '../src/engine/engine';

interface Data {
  SEED: Title[];
  pool: Title[];
}
const here = dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const scenarios = req(join(here, 'engine-scenarios.cjs')) as { loadData: (d: string) => Data };
const data = scenarios.loadData(resolve(here, '..', '..', 'js'));

const dejaVu = (t: Title): Title => ({ ...t, statut: 'deja_vu', note: null, etoiles: null });
const SEED = data.SEED;
/* Un titre noté sur quatre passe pour « Déjà vu sans note ». */
const marques = new Set(
  SEED.filter((t) => E.isRated(t))
    .filter((_t, i) => i % 4 === 0)
    .map((t) => t.id),
);
const avecDejaVu = SEED.map((t) => (marques.has(t.id) ? dejaVu(t) : t));
const sansEux = SEED.filter((t) => !marques.has(t.id));

describe('Déjà vu : jamais une note', () => {
  it('isRated faux, même avec une note ou des étoiles restées dans le document', () => {
    expect(E.isRated({ id: 'a', statut: 'deja_vu' })).toBe(false);
    expect(E.isRated({ id: 'b', statut: 'deja_vu', note: 9, etoiles: 4 })).toBe(false);
    expect(E.isRated({ id: 'c', statut: 'vu', note: 9 })).toBe(true);
  });

  it('le compteur de notes (model.n) et le n de evaluate ne changent pas', () => {
    expect(marques.size).toBeGreaterThan(15);
    expect(E.train(avecDejaVu).n).toBe(E.train(sansEux).n);
    const ev = E.evaluate(avecDejaVu),
      ev0 = E.evaluate(sansEux);
    expect(ev.n).toBe(ev0.n);
    expect(ev.details.some((d) => marques.has(d.id))).toBe(false);
    // même avec un signal non nul, le n reste celui des seuls titres notés
    expect(E.evaluate(avecDejaVu, { dejaVuPoids: 0.3 }).n).toBe(ev0.n);
  });

  it('absent de la justesse affichée (honesty) et des statistiques par trait', () => {
    const prev = avecDejaVu.map((t) => ({ ...t, prev: { m: 7 } }));
    const h = E.honesty(prev);
    expect(h.pairs.some((p) => marques.has(p.id))).toBe(false);
    expect(h.n).toBe(E.honesty(sansEux.map((t) => ({ ...t, prev: { m: 7 } }))).n);
    expect(E.traitStats(avecDejaVu)).toEqual(E.traitStats(sansEux));
  });
});

describe('Déjà vu : exclu à vie de Noter, de Pour toi et des rangées', () => {
  const cands = data.pool.slice(0, 150);
  const exclus = new Set(cands.filter((_t, i) => i % 3 === 0).map((t) => t.id));
  const titres = cands.map((t) => (exclus.has(t.id) ? dejaVu(t) : t));
  const model = E.train(SEED);

  it('absent de la file Noter (queue)', () => {
    const q = E.queue(model, titres, 500);
    expect(q.length).toBe(cands.length - exclus.size);
    expect(q.some((t) => exclus.has(t.id))).toBe(false);
  });

  it('absent de toutes les rangées (Pour toi, Valeur sûre, Nouveautés…)', () => {
    for (const toutAcces of [true, false]) {
      const shelves = E.rows(model, titres, { toutAcces: toutAcces, seed: 'x' });
      expect(shelves.length).toBeGreaterThan(0);
      for (const s of shelves) expect(s.items.some((x) => exclus.has(x.t.id))).toBe(false);
    }
  });

  it('absent du planificateur d’abonnement', () => {
    for (const e of E.planner(model, titres))
      expect(e.titres.some((x) => exclus.has(x.t.id))).toBe(false);
  });
});

describe('Déjà vu : signal d’apprentissage conforme au poids choisi', () => {
  it('le poids retenu fait partie de la grille mesurée, et vaut 0', () => {
    expect(DEJA_VU_GRILLE).toEqual([0, 0.1, 0.2, 0.3]);
    expect(DEJA_VU_GRILLE).toContain(DEJA_VU_POIDS);
    expect(DEJA_VU_POIDS).toBe(0);
  });

  it('avec le poids retenu (0), un Déjà vu n’apprend rien : modèle et validation identiques à son absence', () => {
    expect(E.target(dejaVu(SEED[0]!))).toBeNull();
    const m = E.train(avecDejaVu),
      m0 = E.train(sansEux);
    expect(m.mu).toEqual(m0.mu);
    expect(m.S).toEqual(m0.S);
    expect(m.mean).toBe(m0.mean);
    expect(m.rows.some((r) => marques.has(r.t.id))).toBe(false);
    const ev = E.evaluate(avecDejaVu),
      ev0 = E.evaluate(sansEux);
    expect(ev.acc).toBe(ev0.acc);
    expect(ev.mae).toBe(ev0.mae);
  });

  it('avec un poids w > 0 (mesure seulement) : pseudo-note = moyenne + bonus, poids w, jamais un voisin', () => {
    const w = 0.2;
    const m = E.train(avecDejaVu, 1, null, { dejaVuPoids: w }),
      m0 = E.train(sansEux);
    const dv = m.rows.filter((r) => marques.has(r.t.id));
    expect(dv.length).toBe(marques.size);
    for (const r of dv) {
      expect(r.w).toBe(w);
      expect(r.seen).toBe(false);
      expect(r.y).toBeCloseTo(m0.mean + DEJA_VU_BONUS, 12);
    }
    expect(m.n).toBe(m0.n);
    expect(m.mean).toBe(m0.mean);
    expect(m.mu).not.toEqual(m0.mu);
    // un Déjà vu n'est jamais cité comme titre proche
    const p = E.predict(m, data.pool[0]!);
    expect(p.nearAll.some((n) => marques.has(n.id))).toBe(false);
  });
});
