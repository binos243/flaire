/* Profil (lot 3, mission M1) : ADN, archétype, phrase, avatar, « vu juste » et déception.
   « Vu juste » et déception sont vérifiés sur le fixture partagé avec le test SQL de public.flair_titres(). */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { engine as E, type Title } from '../src/engine/engine';
import {
  ARCHETYPES,
  adn,
  archetype,
  avatar,
  classer,
  deception,
  detailTrait,
  estVuJuste,
  FRAGMENTS,
  foisSur10,
  PHRASE_VARIANTES,
  phrase,
  TRAITS_PROFIL,
  verification,
  verifiee,
  vuJuste,
} from '../src/engine/profil';

const here = dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const scenarios = req(join(here, 'engine-scenarios.cjs')) as {
  loadData: (d: string) => { SEED: Title[] };
};
const SEED = scenarios.loadData(resolve(here, '..', '..', 'js')).SEED;
const MODEL = E.train(SEED);
const N = SEED.filter((t) => E.isRated(t)).length;

interface Cas {
  id: string;
  maj: number;
  doc: Record<string, unknown>;
  attendu: { note: boolean; recommande: boolean; aime: boolean | null; decu: boolean | null };
}
const FIX = JSON.parse(readFileSync(join(here, 'fixtures', 'recommandes.json'), 'utf8')) as {
  cas: Cas[];
  totaux: {
    notes: number;
    recommandes: number;
    aimes: number;
    decus: number;
    vuJuste: { v: number; n: number; aimes: number; dernieres: string[] };
    deception: { v: number; n: number; decus: number };
  };
};
const LIGNES = FIX.cas.map((c) => ({ id: c.id, doc: c.doc, maj: c.maj }));

describe('vu juste et déception : conformes à flair_titres() (fixture partagé)', () => {
  it.each(FIX.cas.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    const r = classer(c.doc, c.maj);
    expect({ note: r.note, recommande: r.recommande, aime: r.aime, decu: r.decu }).toEqual(
      c.attendu,
    );
  });

  it('totaux', () => {
    const T = FIX.totaux;
    expect(LIGNES.filter((l) => classer(l.doc, l.maj).note).length).toBe(T.notes);
    const vj = vuJuste(LIGNES);
    expect(vj.n).toBe(T.vuJuste.n);
    expect(vj.aimes).toBe(T.vuJuste.aimes);
    expect(vj.v!).toBeCloseTo(T.vuJuste.v, 4);
    expect(vj.dernieres.map((d) => d.id)).toEqual(T.vuJuste.dernieres);
    const de = deception(LIGNES);
    expect(de.n).toBe(T.deception.n);
    expect(de.decus).toBe(T.deception.decus);
    expect(de.v!).toBeCloseTo(T.deception.v, 4);
    expect(foisSur10(vj.v)).toBe(6);
    expect(foisSur10(de.v)).toBe(3);
  });

  it('marche aussi sur les titres de l’appli (doc à plat) et sans recommandé', () => {
    const titres = FIX.cas.map((c) => ({ id: c.id, ...c.doc, maj: c.doc.maj ?? c.maj }) as Title);
    expect(vuJuste(titres).aimes).toBe(FIX.totaux.aimes);
    expect(deception(titres).decus).toBe(FIX.totaux.decus);
    expect(vuJuste([])).toEqual({ v: null, n: 0, aimes: 0, dernieres: [] });
    expect(deception(SEED).n).toBe(0); // titres seed : jamais recommandés
  });

  it('les 5 dernières : prévu, réel, aimé', () => {
    const d = vuJuste(LIGNES).dernieres[0]!;
    expect(d).toMatchObject({ id: 'r30', prevu: 9, reel: 10, aime: true });
    const r26 = vuJuste(LIGNES).dernieres.find((x) => x.id === 'r26')!;
    expect(r26.reel).toBe(6.5); // 3 étoiles converties
  });
});

describe('ADN', () => {
  const a = adn(MODEL, SEED);

  it('17 lignes dans l’ordre du Profil (13 + 4 tirées de TMDB), 3 traits forts et sûrs', () => {
    expect(a.lignes.map((l) => l.k)).toEqual(TRAITS_PROFIL.map((t) => t.k));
    expect(a.lignes).toHaveLength(17);
    expect(a.forts.length).toBeLessThanOrEqual(3);
    a.forts.forEach((l) => {
      expect(l.sur).toBe(true);
    });
  });

  it('sens, « beaucoup » dès un point, sûr si l’intervalle ne contient pas 0', () => {
    const w = Object.fromEntries(E.weights(MODEL).map((x) => [x.k, x]));
    a.lignes.forEach((l) => {
      const x = w[l.k]!;
      expect(l.sens).toBe(x.mean >= 0 ? 'monte' : 'baisse');
      expect(l.force).toBe(Math.abs(x.mean) >= 1 ? 'beaucoup' : 'un_peu');
      expect(l.sur).toBe(x.lo > 0 || x.hi < 0);
    });
  });

  it('détail : titres, adorés, ratés (traitStats)', () => {
    const st = E.traitStats(SEED).find((s) => s.k === 'eni')!;
    const l = a.lignes.find((x) => x.k === 'eni')!;
    expect(l.detail.titres).toBe(st.n);
    expect(l.detail.adores).toBe(Math.round(st.love * st.n));
    expect(detailTrait(l)).toMatch(/^Sur tes \d+ titres où il pèse : \d+ adorés, /);
    expect(detailTrait({ ...l, detail: { titres: 0, adores: 0, rates: 0 } })).toBe(
      'Pas encore de titre noté avec ce trait.',
    );
    expect(detailTrait({ ...l, detail: { titres: 4, adores: 2, rates: 1 } })).toBe(
      'Sur tes 4 titres où il pèse : 2 adorés, 1 raté',
    );
  });
});

describe('archétype, phrase, avatar', () => {
  it('12 archétypes ; aucun avant 3 notes ; provisoire avant 10', () => {
    expect(Object.keys(ARCHETYPES)).toHaveLength(12);
    expect(archetype(MODEL, 2)).toBeNull();
    expect(archetype(MODEL, 5)!.provisoire).toBe(true);
    const ar = archetype(MODEL, N)!;
    expect(ar.provisoire).toBe(false);
    expect(ar.nom).toBe(ARCHETYPES[ar.cle].nom);
  });

  it('paires du tableau de lot3-textes.md', () => {
    const avec = (m: Record<string, number>) => {
      const base = E.train([]);
      const mu = base.mu.slice();
      E.FEATS.forEach((f, i) => {
        mu[i] = i === 0 ? mu[i]! : (m[f.k] ?? -0.2);
      });
      return { ...base, mu };
    };
    expect(archetype(avec({ eni: 1.5, real: 1.2 }), 20)!.cle).toBe('detective');
    expect(archetype(avec({ ruse: 1.5, eni: 1.2 }), 20)!.cle).toBe('stratege');
    expect(archetype(avec({ emp: 1.5, ryt: 1.2 }), 20)!.cle).toBe('nerfs');
    expect(archetype(avec({ real: 1.5, ryt: 1.2 }), 20)!.cle).toBe('chutes');
    expect(archetype(avec({ com: 1.5 }), 20)!.cle).toBe('bonne_humeur');
    expect(archetype(avec({ fin: 1.5, ado: 0.2 }), 20)!.cle).toBe('aller_au_bout');
    expect(archetype(avec({}), 20)!.cle).toBe('curieux');
  });

  it('phrase en trois temps, fragments recopiés, sans nombre', () => {
    const p = phrase(MODEL, N);
    expect(p.lignes).toHaveLength(3);
    expect(p.attire).toMatch(/^Tu aimes .+ et .+\.$/);
    expect(p.decroche).toMatch(/^Tu décroches quand .+\.$/);
    expect(p.dix).toMatch(/^Ton 10 : .+\.$/);
    const frags = Object.values(FRAGMENTS).map((f) => f.attire);
    expect(frags.some((f) => p.attire!.includes(f))).toBe(true);
    expect(phrase(MODEL, 1).lignes).toEqual([PHRASE_VARIANTES.rien]);
  });

  it('avatar déterministe', () => {
    expect(avatar(MODEL)).toEqual(avatar(E.train(SEED)));
    const v = avatar(MODEL);
    expect(v.forme).toBeGreaterThanOrEqual(0);
    expect(v.forme).toBeLessThan(6);
  });

  it('aucun texte avec « soir », « % » ni jargon', () => {
    const tout = [
      ...Object.values(ARCHETYPES).flatMap((x) => [x.nom, x.phrase]),
      ...Object.values(FRAGMENTS).flatMap((x) => [x.attire, x.decroche, x.plus || '']),
      ...TRAITS_PROFIL.flatMap((t) => [t.nom, t.ligne]),
      ...Object.values(PHRASE_VARIANTES),
      ...phrase(MODEL, N).lignes,
    ];
    tout.forEach((s) => {
      expect(s.toLowerCase()).not.toMatch(
        /soir|%|modèle|intervalle|erreur moyenne|algorithme|score/,
      );
    });
  });
});

describe('On a vu juste : les prévisions vérifiées par les notes (section 7)', () => {
  const doc = (o: Record<string, unknown>) => ({
    id: 'x',
    titre: 'Titre',
    statut: 'vu',
    etoiles: 4,
    prev: { m: 8.4 },
    origine: 'noter',
    source: 'tmdb',
    maj: 1000,
    ...o,
  });
  it('écart d au plus 1,5 point avec la note convertie', () => {
    expect(E.noteFromStars(4)).toBe(9);
    expect(estVuJuste(7.5, 9)).toBe(true);
    expect(estVuJuste(7.4, 9)).toBe(false);
    expect(verifiee(doc({ prev: { m: 8.4 } }))?.juste).toBe(true);
    expect(verifiee(doc({ prev: { m: 6.1 } }))?.juste).toBe(false);
    expect(verifiee(doc({ etoiles: 1, prev: { m: 3.5 } }))?.juste).toBe(true);
  });
  it('compte les notes faites depuis Noter, la recherche ou le Profil, pas seulement les recommandés', () => {
    for (const origine of ['noter', 'chercher', 'pour_toi', 'ma_liste', 'profil'])
      expect(verifiee(doc({ origine }))).not.toBeNull();
  });
  it('exclut l accueil, l import, la démo et les titres sans prévision figée', () => {
    expect(verifiee(doc({ source: 'accueil', origine: undefined }))).toBeNull();
    expect(verifiee(doc({ origine: 'accueil' }))).toBeNull();
    expect(verifiee(doc({ origine: 'import' }))).toBeNull();
    expect(verifiee(doc({ source: 'import' }))).toBeNull();
    expect(verifiee(doc({ source: 'questionnaire' }))).toBeNull();
    expect(verifiee(doc({ source: 'demo' }))).toBeNull();
    expect(verifiee(doc({ prev: undefined }))).toBeNull();
    expect(verifiee(doc({ statut: 'deja_vu', etoiles: undefined }))).toBeNull();
  });
  it('proportion et 5 dernières', () => {
    const titres = Array.from({ length: 7 }, (_, i) =>
      doc({ id: `v${i}`, maj: 1000 + i, prev: { m: i < 2 ? 3 : 8.4 } }),
    );
    const v = verification(titres);
    expect(v.n).toBe(7);
    expect(v.justes).toBe(5);
    expect(v.v).toBeCloseTo(5 / 7, 5);
    expect(v.dernieres.map((d) => d.id)).toEqual(['v6', 'v5', 'v4', 'v3', 'v2']);
    expect(verification([])).toEqual({ v: null, n: 0, justes: 0, dernieres: [] });
  });
});
