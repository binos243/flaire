// @vitest-environment node
// Lot 4, mission B : importation d'historique (Netflix, Letterboxd, Trakt) et rapprochement limité à 150 appels par minute.
// Toutes les données sont fabriquées (aucun vrai extrait) ; la recherche TMDB et l'horloge sont simulées.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { lireCsv } from '../src/import/csv';
import { fusionnerLetterboxd, parseLetterboxd } from '../src/import/letterboxd';
import { nomDeSerie, parseNetflix } from '../src/import/netflix';
import {
  APPELS_PAR_MINUTE,
  type CandidatTmdb,
  creerFile,
  type Horloge,
  type RechercheTmdb,
  rapprocher,
} from '../src/import/rapprocher';
import { parseTrakt } from '../src/import/trakt';
import { etoilesDepuisNote10, type LigneImport } from '../src/import/types';

const ICI = dirname(fileURLToPath(import.meta.url));
const netflix500 = readFileSync(join(ICI, 'fixtures/import/netflix-500.csv'), 'utf8');

/** Horloge virtuelle : attendre fait avancer le temps sans attendre pour de vrai. */
function horlogeVirtuelle(): Horloge & { t: number } {
  const h = {
    t: 1_000_000,
    maintenant: () => h.t,
    attendre: async (ms: number) => {
      h.t += ms;
    },
  };
  return h;
}

const numero = (titre: string): number => Number(/(\d{3})\b/.exec(titre)?.[1] ?? '0');

/** Fausse recherche TMDB : un résultat par titre, sauf ceux dont le numéro est multiple de 10 (introuvables). */
function fausseRecherche(
  horloge: { t: number },
  appels: { titre: string; t: number }[],
): RechercheTmdb {
  return async (q) => {
    appels.push({ titre: q.titre, t: horloge.t });
    const n = numero(q.titre);
    if (n % 10 === 0) return [];
    const c: CandidatTmdb = {
      id: 1000 + n,
      media: q.media ?? 'movie',
      titre: q.titre,
      annee: 2020,
    };
    return [c];
  };
}

describe('csv', () => {
  it('lit guillemets, virgules, retours à la ligne et BOM', () => {
    const l = lireCsv('﻿a,b\r\n"x, y","il dit ""oui"""\n"deux\nlignes",z\n');
    expect(l).toEqual([
      ['a', 'b'],
      ['x, y', 'il dit "oui"'],
      ['deux\nlignes', 'z'],
    ]);
  });
});

describe('Netflix', () => {
  it('reconnaît une série derrière « Saison » ou « Season », sinon un film', () => {
    expect(nomDeSerie('Les Ombres : Saison 2 : Le départ')).toBe('Les Ombres');
    expect(nomDeSerie('Shadows: Season 1: "Chapter 4"')).toBe('Shadows');
    expect(nomDeSerie('Shadows: Limited Series: Episode 3')).toBe('Shadows');
    expect(nomDeSerie('Nom : sous-titre : Saison 3 : Épisode 1')).toBe('Nom : sous-titre');
    expect(nomDeSerie('Mission: Impossible')).toBeNull();
    expect(nomDeSerie('Un film tout simple')).toBeNull();
  });

  it('500 lignes : 160 titres, sans doublon, sans bande-annonce, sans aperçu, sans profil enfants', () => {
    const r = parseNetflix(netflix500);
    expect(r.total).toBe(500);
    expect(r.lignes).toHaveLength(160);
    expect(r.lignes.filter((l) => l.media === 'movie')).toHaveLength(100);
    expect(r.lignes.filter((l) => l.media === 'tv')).toHaveLength(60);
    const cles = r.lignes.map((l) => `${l.media}:${l.titre.toLowerCase()}`);
    expect(new Set(cles).size).toBe(160);
    expect(r.ignorees).toEqual({
      bandesAnnonces: 40,
      apercus: 30,
      profilsExclus: 40,
      doublons: 230,
    });
    expect(r.profils.find((p) => p.nom === 'Léa (Enfants)')?.garde).toBe(false);
    expect(r.lignes.every((l) => l.etoiles === null && l.source === 'netflix')).toBe(true);
    expect(r.lignes.some((l) => l.titre.includes(', saison spéciale'))).toBe(true);
  });

  it('on peut choisir les profils à garder', () => {
    const r = parseNetflix(netflix500, { profils: ['Léa (Enfants)'] });
    expect(r.lignes).toHaveLength(10);
    expect(r.lignes.every((l) => l.media === 'tv')).toBe(true);
  });
});

describe('Letterboxd', () => {
  const ratings = [
    'Date,Name,Year,Letterboxd URI,Rating',
    '2024-01-02,Film Fictif A,2019,https://boxd.it/aaa,4.5',
    '2024-01-03,"Film, Fictif B",2021,https://boxd.it/bbb,2',
    '2024-01-04,Film Fictif C,2018,https://boxd.it/ccc,0.5',
    '2024-01-05,Film Fictif D,2022,https://boxd.it/ddd,3.5',
    '2024-01-06,,2022,https://boxd.it/eee,3',
  ].join('\n');
  const watched = [
    'Date,Name,Year,Letterboxd URI',
    '2024-02-01,Film Fictif A,2019,https://boxd.it/aaa',
    '2024-02-02,Film Fictif E,2020,https://boxd.it/fff',
  ].join('\n');

  it('note sur 5 vers 1 à 4 étoiles', () => {
    const r = parseLetterboxd(ratings);
    expect(r.fichier).toBe('ratings');
    expect(r.ignorees).toBe(1);
    const par = Object.fromEntries(r.lignes.map((l) => [l.titre, l.etoiles]));
    expect(par).toEqual({
      'Film Fictif A': 4,
      'Film, Fictif B': 2,
      'Film Fictif C': 1,
      'Film Fictif D': 3,
    });
    expect(etoilesDepuisNote10(7)).toBe(3);
    expect(etoilesDepuisNote10(0)).toBeNull();
  });

  it('films vus sans note : Déjà vu ; fusion avec les notes sans doublon', () => {
    const w = parseLetterboxd(watched);
    expect(w.fichier).toBe('watched');
    expect(w.lignes.every((l) => l.etoiles === null)).toBe(true);
    const tout = fusionnerLetterboxd(parseLetterboxd(ratings), w);
    expect(tout).toHaveLength(5);
    expect(tout.find((l) => l.titre === 'Film Fictif A')?.etoiles).toBe(4);
    expect(tout.find((l) => l.titre === 'Film Fictif E')?.etoiles).toBeNull();
  });

  it('un fichier qui n’est pas de Letterboxd est signalé', () => {
    expect(parseLetterboxd('a,b\n1,2').fichier).toBe('inconnu');
  });
});

describe('Trakt', () => {
  const historique = [
    {
      id: 1,
      watched_at: '2024-03-01T20:00:00.000Z',
      type: 'movie',
      movie: { title: 'Film Fictif T1', year: 2020, ids: { tmdb: 9001 } },
    },
    {
      id: 2,
      watched_at: '2024-03-02T20:00:00.000Z',
      type: 'episode',
      episode: { season: 1, number: 1 },
      show: { title: 'Série Fictive T2', year: 2019, ids: { tmdb: 9002 } },
    },
    {
      id: 3,
      watched_at: '2024-03-03T20:00:00.000Z',
      type: 'episode',
      episode: { season: 1, number: 2 },
      show: { title: 'Série Fictive T2', year: 2019, ids: { tmdb: 9002 } },
    },
  ];
  const notes = [
    {
      rated_at: '2024-04-01T10:00:00.000Z',
      rating: 9,
      type: 'movie',
      movie: { title: 'Film Fictif T1', year: 2020, ids: { tmdb: 9001 } },
    },
    {
      rated_at: '2024-04-02T10:00:00.000Z',
      rating: 5,
      type: 'show',
      show: { title: 'Série Fictive T3', year: 2021, ids: { tmdb: 9003 } },
    },
    {
      rated_at: '2024-04-03T10:00:00.000Z',
      rating: 7,
      type: 'season',
      season: { number: 1 },
      show: { title: 'Série Fictive T2', ids: { tmdb: 9002 } },
    },
    'n’importe quoi',
  ];

  it('historique et notes réunis : un titre une fois, notes 1 à 10 vers étoiles', () => {
    const r = parseTrakt({ history: historique, ratings: notes });
    const par = Object.fromEntries(r.lignes.map((l) => [l.titre, [l.media, l.tmdbId, l.etoiles]]));
    expect(par).toEqual({
      'Film Fictif T1': ['movie', 9001, 4],
      'Série Fictive T2': ['tv', 9002, null],
      'Série Fictive T3': ['tv', 9003, 2],
    });
    expect(r.ignorees).toBe(2);
  });

  it('accepte un simple tableau', () => {
    expect(parseTrakt(historique).lignes).toHaveLength(2);
    expect(parseTrakt(null).lignes).toEqual([]);
  });
});

describe('file limitée à 150 appels par minute', () => {
  it('250 appels : jamais plus de 150 dans une fenêtre d’une minute, tous exécutés dans l’ordre', async () => {
    const h = horlogeVirtuelle();
    const file = creerFile({ horloge: h });
    const ordre: number[] = [];
    const debuts: number[] = [];
    await Promise.all(
      Array.from({ length: 250 }, (_, i) =>
        file.executer(async () => {
          debuts.push(h.t);
          ordre.push(i);
        }),
      ),
    );
    expect(ordre).toEqual(Array.from({ length: 250 }, (_, i) => i));
    expect(APPELS_PAR_MINUTE).toBe(150);
    for (const t of debuts)
      expect(debuts.filter((d) => d > t - 60_000 && d <= t).length).toBeLessThanOrEqual(150);
    expect(debuts[149]).toBe(debuts[0]);
    expect((debuts[150] ?? 0) - (debuts[0] ?? 0)).toBeGreaterThanOrEqual(60_000);
  });
});

describe('rapprochement', () => {
  const lignes = parseNetflix(netflix500).lignes;

  it('500 lignes Netflix : titres reconnus en Déjà vu, sans doublon d’id, non reconnus listés, 150 appels par minute', async () => {
    const h = horlogeVirtuelle();
    const appels: { titre: string; t: number }[] = [];
    const catalogue = lignes
      .filter((l) => l.media === 'movie' && numero(l.titre) >= 1 && numero(l.titre) <= 5)
      .map((l) => ({
        id: `cat-${numero(l.titre)}`,
        titre: l.titre,
        annee: 2020,
        tmdb: { id: 1000 + numero(l.titre), media: 'movie' },
      }));
    const bibliotheque = [6, 7, 8].map((n) => ({
      id: `bib-${n}`,
      tmdb: { id: 1000 + n, media: 'movie' },
    }));
    const suivi: number[] = [];
    const r = await rapprocher(lignes, {
      recherche: fausseRecherche(h, appels),
      catalogue,
      bibliotheque,
      horloge: h,
      progres: (fait) => suivi.push(fait),
    });
    // 160 titres : 5 du catalogue local (sans appel), 155 recherches, dont 16 introuvables (numéro multiple de 10).
    expect(appels).toHaveLength(155);
    expect(r.appels).toBe(155);
    expect(r.nonReconnus).toHaveLength(16);
    expect(r.nonReconnus.every((n) => n.raison === 'introuvable')).toBe(true);
    expect(r.dejaPresents).toBe(3);
    expect(r.reconnus).toHaveLength(160 - 16 - 3);
    expect(r.restantes).toEqual([]);
    expect(new Set(r.reconnus.map((t) => t.id)).size).toBe(r.reconnus.length);
    expect(new Set(r.reconnus.map((t) => `${t.tmdb.media}:${t.tmdb.id}`)).size).toBe(
      r.reconnus.length,
    );
    expect(
      r.reconnus.every(
        (t) => t.statut === 'deja_vu' && t.etoiles === null && t.source === 'import',
      ),
    ).toBe(true);
    expect(r.reconnus.filter((t) => t.type === 'serie')).toHaveLength(60 - 6 - 0);
    for (const a of appels) {
      expect(appels.filter((b) => b.t > a.t - 60_000 && b.t <= a.t).length).toBeLessThanOrEqual(
        150,
      );
    }
    expect(
      Math.max(...appels.map((a) => a.t)) - Math.min(...appels.map((a) => a.t)),
    ).toBeGreaterThanOrEqual(60_000);
    expect(suivi.at(-1)).toBe(160);
  });

  it('un titre déjà cherché n’est pas rappelé, un identifiant fourni (Trakt) non plus', async () => {
    const h = horlogeVirtuelle();
    const appels: { titre: string; t: number }[] = [];
    const doublon: LigneImport = {
      source: 'netflix',
      titre: 'Film Test 011',
      annee: null,
      media: 'movie',
      etoiles: null,
      quand: null,
      tmdbId: null,
    };
    const trakt: LigneImport = {
      source: 'trakt',
      titre: 'Film Test 012',
      annee: 2020,
      media: 'movie',
      etoiles: 4,
      quand: null,
      tmdbId: 7777,
    };
    const r = await rapprocher([doublon, { ...doublon }, trakt], {
      recherche: fausseRecherche(h, appels),
      horloge: h,
    });
    expect(appels).toHaveLength(1);
    expect(r.reconnus).toHaveLength(2);
    expect(r.reconnus.find((t) => t.tmdb.id === 7777)).toMatchObject({
      statut: 'vu',
      etoiles: 4,
      origine: 'trakt',
    });
  });

  it('une erreur réseau est retentée puis la ligne est signalée en erreur', async () => {
    const h = horlogeVirtuelle();
    let n = 0;
    const r = await rapprocher(
      [
        {
          source: 'netflix',
          titre: 'Film Test 021',
          annee: null,
          media: 'movie',
          etoiles: null,
          quand: null,
          tmdbId: null,
        },
      ],
      {
        recherche: async () => {
          n++;
          throw new Error('réseau');
        },
        horloge: h,
      },
    );
    expect(n).toBe(3);
    expect(r.nonReconnus).toHaveLength(1);
    expect(r.nonReconnus[0]?.raison).toBe('erreur');
  });

  it('interruption puis reprise : les lignes restantes sont rendues', async () => {
    const h = horlogeVirtuelle();
    const appels: { titre: string; t: number }[] = [];
    const signal = { aborted: false };
    const base = fausseRecherche(h, appels);
    const r1 = await rapprocher(lignes.slice(0, 40), {
      recherche: async (q) => {
        if (appels.length === 9) signal.aborted = true;
        return base(q);
      },
      horloge: h,
      signal,
    });
    expect(r1.restantes.length).toBeGreaterThan(0);
    expect(r1.restantes.length + r1.reconnus.length + r1.nonReconnus.length).toBe(40);
    const r2 = await rapprocher(r1.restantes, { recherche: base, horloge: h });
    expect(r2.restantes).toEqual([]);
    expect(
      r1.reconnus.length + r2.reconnus.length + r1.nonReconnus.length + r2.nonReconnus.length,
    ).toBe(40);
  });

  it('Letterboxd : un film avec étoiles est « vu » ; l’année doit correspondre à un an près', async () => {
    const h = horlogeVirtuelle();
    const l: LigneImport = {
      source: 'letterboxd',
      titre: 'Film Test 031',
      annee: 2019,
      media: 'movie',
      etoiles: 3,
      quand: null,
      tmdbId: null,
    };
    const r = await rapprocher([l], {
      recherche: async () => [{ id: 31, media: 'movie', titre: 'Film Test 031', annee: 2010 }],
      horloge: h,
    });
    expect(r.reconnus).toHaveLength(0);
    expect(r.nonReconnus).toHaveLength(1);
    const ok = await rapprocher([l], {
      recherche: async () => [{ id: 31, media: 'movie', titre: 'Film Test 031', annee: 2020 }],
      horloge: h,
    });
    expect(ok.reconnus[0]).toMatchObject({
      statut: 'vu',
      etoiles: 3,
      type: 'film',
      id: 'film-test-031-2020',
    });
  });
});
