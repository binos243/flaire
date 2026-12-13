/* Duels de l'accueil (lot 2, mission M1) : choix par le moteur, réponses traduites en entrées existantes,
   et option priors de demo() (sans elle, sortie inchangée ; rapport : docs/moteur-duels.md). */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  AMBIANCES,
  choisirDuels,
  DUELS_MAX,
  DUELS_MIN,
  modeleAccueil,
  priorsDuels,
  type ReponseDuel,
  reponsesDuels,
  TITRE_COURT,
} from '../src/engine/duels';
import { engine as E, type Title } from '../src/engine/engine';

const here = dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const scenarios = req(join(here, 'engine-scenarios.cjs')) as {
  loadData: (d: string) => { pool: Title[] };
  FROZEN_ISO: string;
};
const POOL = scenarios.loadData(resolve(here, '..', '..', 'js')).pool;
const golden = JSON.parse(readFileSync(join(here, 'fixtures', 'engine-golden.json'), 'utf8')) as {
  demo: { picks: string[]; items: { id: string; slot: string }[] }[];
};
const byId: Record<string, Title> = {};
POOL.forEach((t) => {
  byId[t.id] = t;
});
const picks = ['dark-2017', 'breaking-bad-2008', 'inception-2010'].map((id) => byId[id]!);
const exclure = picks.map((t) => t.id);
const ids = (r: ReturnType<typeof E.demo>) => r.items.map((x) => x.t.id);

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(scenarios.FROZEN_ISO));
});
afterAll(() => {
  vi.useRealTimers();
});

describe('choix des duels', () => {
  it('exemples récents seulement : aucun titre d’avant l’année voulue, jamais « à twist »', () => {
    const ds = choisirDuels(modeleAccueil(picks), POOL, [], { exclure, minYear: 2010 });
    expect(ds.length).toBeGreaterThanOrEqual(DUELS_MIN);
    ds.forEach((d) => {
      [d.titreA, d.titreB].forEach((t) => {
        expect(Number(t.annee)).toBeGreaterThanOrEqual(2010);
      });
    });
    expect(AMBIANCES.map((x) => x.texte).join(' ')).not.toMatch(/twist/);
    expect(AMBIANCES.find((x) => x.k === 'real')?.texte).toBe(
      'Les thrillers réalistes à rebondissements',
    );
  });

  it('3 à 5 duels, deux ambiances différentes, chacune avec un titre court du catalogue', () => {
    const ds = choisirDuels(modeleAccueil(picks), POOL, [], { exclure });
    expect(ds.length).toBeGreaterThanOrEqual(DUELS_MIN);
    expect(ds.length).toBeLessThanOrEqual(DUELS_MAX);
    const vues = new Set<string>();
    ds.forEach((d) => {
      expect(d.a.k).not.toBe(d.b.k);
      expect(d.titreA.id).not.toBe(d.titreB.id);
      [d.titreA, d.titreB].forEach((t) => {
        expect(POOL).toContain(t);
        expect((t.titre || '').length).toBeLessThanOrEqual(TITRE_COURT);
        expect(exclure).not.toContain(t.id);
      });
      expect(E.tv(d.titreA, d.a.k)).toBeGreaterThanOrEqual(2);
      expect(E.tv(d.titreB, d.b.k)).toBeGreaterThanOrEqual(2);
      [d.a.k, d.b.k].forEach((k) => {
        expect(vues.has(k)).toBe(false); // une ambiance n'apparaît qu'une fois
        vues.add(k);
      });
    });
    // classés par gain d'information, comme la file « Noter »
    const g = ds.map((d) => d.gain);
    expect(g).toEqual([...g].sort((p, q) => q - p));
    expect(ds[0]!.gain).toBe(
      Math.max(
        E.infoGain(modeleAccueil(picks), ds[0]!.titreA),
        E.infoGain(modeleAccueil(picks), ds[0]!.titreB),
      ),
    );
  });

  it('les duels changent après chaque réponse, quelle qu’elle soit', () => {
    const choix: ReponseDuel['choix'][] = ['a', 'passe', 'deux', 'aucun', 'b'];
    const deja: ReponseDuel[] = [];
    const total = choisirDuels(modeleAccueil(picks), POOL, [], { exclure }).length;
    let avant = choisirDuels(modeleAccueil(picks), POOL, deja, { exclure });
    for (let i = 0; i < total; i++) {
      const d = avant[0]!;
      deja.push({ a: d.a.k, b: d.b.k, choix: choix[i]! });
      const apres = choisirDuels(modeleAccueil(picks, deja), POOL, deja, { exclure });
      expect(apres.length).toBe(total - deja.length);
      const montrees = new Set(deja.flatMap((r) => [r.a, r.b]));
      apres.forEach((x) => {
        expect(montrees.has(x.a.k) || montrees.has(x.b.k)).toBe(false);
      });
      if (apres.length) expect([apres[0]!.a.k, apres[0]!.b.k]).not.toEqual([d.a.k, d.b.k]);
      avant = apres;
    }
    expect(avant).toEqual([]);
  });

  it('les coups de cœur changent ce qui manque au profil', () => {
    const autres = ['friends-1994', 'the-hangover-2009', 'bridgerton-2020'].map((id) => byId[id]!);
    const a = choisirDuels(modeleAccueil(picks), POOL, [], { exclure }).map((d) => d.a.k + d.b.k);
    const b = choisirDuels(modeleAccueil(autres), POOL, [], {
      exclure: autres.map((t) => t.id),
    }).map((d) => d.a.k + d.b.k);
    expect(a).not.toEqual(b);
  });

  it('nombre demandé respecté et borné à 3..5', () => {
    const m = modeleAccueil(picks);
    expect(choisirDuels(m, POOL, [], { total: 3 }).length).toBe(3);
    expect(choisirDuels(m, POOL, [], { total: 9 }).length).toBe(5);
    expect(choisirDuels(m, POOL, [], { total: 1 }).length).toBe(3);
  });
});

describe('réponses traduites en entrées existantes du moteur', () => {
  it('a, b, les deux, aucun : ±1 dans questionnaire.reponses', () => {
    expect(reponsesDuels([{ a: 'eni', b: 'act', choix: 'a' }])).toEqual({ eni: 1, act: -1 });
    expect(reponsesDuels([{ a: 'eni', b: 'act', choix: 'b' }])).toEqual({ eni: -1, act: 1 });
    expect(reponsesDuels([{ a: 'com', b: 'sat', choix: 'deux' }])).toEqual({ com: 1, sat: 1 });
    expect(reponsesDuels([{ a: 'com', b: 'sat', choix: 'aucun' }])).toEqual({ com: -1, sat: -1 });
    expect(
      reponsesDuels([
        { a: 'eni', b: 'act', choix: 'a' },
        { a: 'eni', b: 'ruse', choix: 'a' },
        { a: 'eni', b: 'com', choix: 'a' },
      ]).eni,
    ).toBe(2); // borné à +2, comme le questionnaire
  });

  it('le point de départ est exactement priorsFromQuestionnaire', () => {
    const deja: ReponseDuel[] = [
      { a: 'eni', b: 'act', choix: 'a' },
      { a: 'com', b: 'sat', choix: 'aucun' },
    ];
    const p = priorsDuels(deja);
    expect(p).toEqual(
      E.priorsFromQuestionnaire({ reponses: { eni: 1, act: -1, com: -1, sat: -1 } }),
    );
    expect(p.eni).toBeCloseTo(E.QUESTIONS.eni!, 12);
    expect(p.act).toBeCloseTo(-E.QUESTIONS.act!, 12);
    // et il change la révélation
    expect(ids(E.demo(picks, POOL, { priors: p }))).not.toEqual(ids(E.demo(picks, POOL)));
  });

  it('« Je ne connais pas » est sans effet', () => {
    const passes: ReponseDuel[] = AMBIANCES.slice(0, 10).map((x, i, l) => ({
      a: x.k,
      b: l[(i + 1) % l.length]!.k,
      choix: 'passe',
    }));
    expect(reponsesDuels(passes)).toEqual({});
    expect(priorsDuels(passes)).toEqual(E.priorsFromQuestionnaire({ reponses: {} }));
    const avec = [{ a: 'eni', b: 'act', choix: 'a' } as ReponseDuel];
    expect(priorsDuels([...avec, ...passes])).toEqual(priorsDuels(avec));
    expect(E.demo(picks, POOL, { priors: priorsDuels(passes) })).toEqual(E.demo(picks, POOL));
  });
});

describe('demo() sans option priors : inchangé', () => {
  it('même sortie avec priors absent, undefined ou null', () => {
    const ref = E.demo(picks, POOL, { n: 12 });
    expect(E.demo(picks, POOL, { n: 12, priors: undefined })).toEqual(ref);
    expect(E.demo(picks, POOL, { n: 12, priors: null })).toEqual(ref);
  });

  it('mêmes titres, dans le même ordre, que le fichier golden du moteur d’origine', () => {
    const g = golden.demo[0]!;
    expect(g.picks).toEqual(exclure);
    const r = E.demo(picks, POOL, { n: 12 });
    expect(r.items.map((x) => ({ id: x.t.id, slot: x.slot }))).toEqual(
      g.items.map((x) => ({ id: x.id, slot: x.slot })),
    );
  });
});
