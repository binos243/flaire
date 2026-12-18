/* Signal « voisins TMDB » (ceux qui ont aimé X ont aimé Y) : inactif sans listes, monte avec des adorés,
   descend avec des titres ratés, joue aussi dans le sens symétrique, et sert l'explication. */

import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { engine as E, POIDS_VOISINS, type Title } from '../src/engine/engine';

interface Data {
  SEED: Title[];
  pool: Title[];
}
const here = dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const scenarios = req(join(here, 'engine-scenarios.cjs')) as { loadData: (d: string) => Data };
const data = scenarios.loadData(resolve(here, '..', '..', 'js'));

/* Les titres notés de la base, chacun avec une clé TMDB fabriquée (movie:1000 + i). */
const notes: Title[] = data.SEED.filter((t) => E.isRated(t)).map((t, i) => ({
  ...t,
  tmdb: { id: 1000 + i, media: 'movie' },
}));
const cle = (t: Title) => E.cleOf(t) as string;
const y = (t: Title) => (E.target(t) as { y: number }).y;
const tries = [...notes].sort((a, b) => y(b) - y(a));
const adores = tries.slice(0, 5);
const rates = tries.slice(-5);
/* Trois titres du catalogue dont la note de base est au milieu de l'échelle (ni plafonnée ni plancher). */
const m0 = E.train(notes, 1);
const base = data.pool
  .filter((t) => t.t)
  .map((t) => ({ t, m: E.predict(m0, t).m }))
  .sort((p, q) => Math.abs(p.m - 6.5) - Math.abs(q.m - 6.5))
  .slice(0, 3)
  .map((x) => x.t);
const cible = (i: number): Title => ({
  ...base[i]!,
  id: 'cible-' + i,
  tmdb: { id: 9000 + i, media: 'movie' },
});
const A = cible(0); // cité par des adorés
const B = cible(1); // cité par des titres ratés
const C = cible(2); // ne cite que dans le sens symétrique

/* Chaque titre noté reçoit une liste : les remplissages sont des clés sans effet. */
function avecVoisins(): Title[] {
  return notes.map((r) => {
    const v: string[] = [];
    if (adores.includes(r)) v.push(cle(A));
    if (rates.includes(r)) v.push(cle(B));
    for (let i = v.length; i < 40; i++) v.push('movie:5' + String(i).padStart(3, '0'));
    return { ...r, voisins: v };
  });
}

describe('voisins TMDB', () => {
  it('sans aucun voisins : inactif, note identique à avant', () => {
    expect(notes.length).toBeGreaterThanOrEqual(15);
    const m = E.train(notes, 1);
    expect(m.voisins?.actif).toBe(false);
    const p = E.predict(m, A);
    expect(p.voisins ?? null).toBeNull();
    // même résultat qu'un modèle dont le signal est retiré à la main
    const m2 = { ...m, voisins: null };
    expect(E.predict(m2, A).m).toBe(p.m);
  });

  it('inactif sous 10 titres avec voisins, ou sous 60 % des notés', () => {
    const peu = avecVoisins().map((t, i) => (i < 9 ? t : { ...t, voisins: undefined }));
    expect(E.train(peu, 1).voisins?.actif).toBe(false);
    const quelques = avecVoisins().map((t, i) =>
      i < notes.length * 0.5 ? t : { ...t, voisins: undefined },
    );
    expect(E.train(quelques, 1).voisins?.actif).toBe(false);
  });

  it('un titre cité par des adorés monte, un titre cité par des ratés descend', () => {
    const sans = E.train(notes, 1),
      avec = E.train(avecVoisins(), 1);
    expect(avec.voisins?.actif).toBe(true);
    const a0 = E.predict(sans, A).m,
      b0 = E.predict(sans, B).m;
    const pa = E.predict(avec, A),
      pb = E.predict(avec, B);
    expect(pa.m).toBeGreaterThan(a0 + 0.3);
    expect(pb.m).toBeLessThan(b0 - 0.3);
    expect(pa.voisins!.den).toBeGreaterThan(0);
    expect(pa.voisins!.aimes.length).toBeGreaterThan(0);
    expect(pa.voisins!.aimes.length).toBeLessThanOrEqual(2);
    expect(pb.voisins!.aimes).toEqual([]);
  });

  it('le sens symétrique compte : les voisins du titre lui-même', () => {
    const avec = E.train(avecVoisins(), 1);
    const sans = E.train(notes, 1);
    const nu = E.predict(avec, C); // aucune liste ne cite C, C ne cite personne
    expect(nu.voisins!.den).toBe(0);
    const cite = { ...C, voisins: adores.map(cle) };
    const pc = E.predict(avec, cite);
    expect(pc.voisins!.den).toBeGreaterThan(0);
    expect(pc.m).toBeGreaterThan(nu.m + 0.3);
    const mauvais = E.predict(avec, { ...C, voisins: rates.map(cle) });
    expect(mauvais.m).toBeLessThan(nu.m - 0.3);
    // sans den, le mélange s'applique quand même (mesuré) : la note n'est pas celle du modèle seul
    expect(Math.abs(nu.m - E.predict(sans, C).m)).toBeGreaterThan(0);
    expect(POIDS_VOISINS).toBe(0.7);
  });

  it('le titre ne se compte pas lui-même (r === h)', () => {
    const ts = avecVoisins();
    const r = ts[0]!;
    const m = E.train(ts, 1);
    const p = E.predict(m, { ...r, voisins: [cle(r)] });
    expect(p.voisins).not.toBeNull();
    expect(Number.isFinite(p.m)).toBe(true);
  });

  it('explain() commence par « Parce que tu as aimé »', () => {
    const avec = E.train(avecVoisins(), 1);
    const p = E.predict(avec, A);
    const phrase = E.explain(p, A);
    expect(phrase.startsWith('Parce que tu as aimé ')).toBe(true);
    expect(phrase).toContain(p.voisins!.aimes[0]!);
    // signal défavorable : pas de « Parce que »
    expect(E.explain(E.predict(avec, B), B)).not.toContain('Parce que tu as aimé');
  });
});
