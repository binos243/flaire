/* Audit du 14/12, vague 2 : règles du moteur (sans serveur, données de test seulement). */
import { describe, expect, it } from 'vitest';
import { engine as E, fourchette, SANS_PLUS, type Title } from '../src/engine/engine';
import { titreParfaitPossible } from '../src/engine/personnages';
import { adn, archetype, phrase } from '../src/engine/profil';

const titre = (id: string, extra: Partial<Title> = {}): Title => ({
  id,
  titre: id,
  type: 'film',
  t: { eni: 2, ryt: 2, fin: 3 },
  genreIds: [18],
  ...extra,
});

describe('2.7 « Vu, sans plus »', () => {
  const sansPlus = titre('a', { statut: 'deja_vu', source: 'accueil' });

  it('compte comme une note moyenne, sous le seuil « Bien », sans être une note', () => {
    expect(E.target(sansPlus)).toEqual({ y: SANS_PLUS.y, w: SANS_PLUS.w });
    expect(SANS_PLUS.y).toBeLessThan(E.LIKE);
    expect(E.isRated(sansPlus)).toBe(false);
    // un Déjà vu ordinaire n'apprend toujours rien
    expect(E.target(titre('b', { statut: 'deja_vu' }))).toBeNull();
  });

  it('pèse dans le modèle mais pas dans la justesse', () => {
    const notes = [
      titre('c', { statut: 'vu', note: 9 }),
      titre('d', { statut: 'vu', note: 8 }),
      titre('e', { statut: 'vu', note: 3, t: { act: 3 } }),
    ];
    expect(E.train([...notes, sansPlus]).n).toBe(4);
    expect(E.evaluate([...notes, sansPlus]).n).toBe(3);
  });

  it('ne devient jamais le titre parfait', () => {
    const ref = titre('intouchables-2011', { tmdb: { id: 77338, media: 'movie' } });
    expect(titreParfaitPossible(ref, [])).toBe(true);
    expect(titreParfaitPossible(ref, [{ ...ref, statut: 'a_voir' }])).toBe(true);
    expect(titreParfaitPossible(ref, [{ ...ref, statut: 'vu', etoiles: 4 }])).toBe(true);
    expect(titreParfaitPossible(ref, [{ ...ref, statut: 'deja_vu', source: 'accueil' }])).toBe(
      false,
    );
    expect(titreParfaitPossible(ref, [{ ...ref, statut: 'deja_vu' }])).toBe(false);
    expect(titreParfaitPossible(ref, [{ ...ref, statut: 'vu', etoiles: 3 }])).toBe(false);
    // même fiche TMDB sous un autre identifiant
    expect(
      titreParfaitPossible(ref, [{ ...ref, id: 'autre-id', statut: 'deja_vu', source: 'accueil' }]),
    ).toBe(false);
    expect(titreParfaitPossible(null, [])).toBe(false);
  });
});

describe('2.2 « Comme X »', () => {
  const titanic = titre('titanic-1997', {
    titre: 'Titanic',
    statut: 'vu',
    etoiles: 4,
    t: { fin: 3 },
    genreIds: [18, 10749],
  });
  const comedie = titre('comedie', {
    titre: 'Comédie',
    t: { com: 3, fin: 3 },
    genreIds: [35, 10749],
  });

  it('jamais « Titanic, comédie chaleureuse » : un seul trait commun, pas de titre cité', () => {
    const model = E.train([titanic], 0.5, E.priorsFromQuestionnaire(null));
    const p = E.predict(model, comedie);
    expect(p.comme).toEqual([]);
    expect(E.explain(p, comedie)).not.toContain('Titanic');
  });

  it('cite X noté Bien ou Adoré qui partage 2 traits forts, avec ces traits', () => {
    const drame = titre('drame', { titre: 'Drame', t: { fin: 3 }, genreIds: [18, 10749] });
    const model = E.train([titanic], 0.5, E.priorsFromQuestionnaire(null));
    const p = E.predict(model, drame);
    expect(p.comme.map((c) => c.titre)).toEqual(['Titanic']);
    expect(p.comme[0]?.traits).toEqual(expect.arrayContaining(['rom', 'emo']));
    expect(E.explain(p, drame)).toMatch(/, comme Titanic\.$/);
  });

  it('jamais un titre noté Bof ni un « Vu, sans plus »', () => {
    const drame = titre('drame', { titre: 'Drame', t: { fin: 3 }, genreIds: [18, 10749] });
    for (const x of [
      { ...titanic, etoiles: 2 },
      { ...titanic, statut: 'deja_vu', etoiles: null, source: 'accueil' },
    ]) {
      const p = E.predict(E.train([x], 0.5, E.priorsFromQuestionnaire(null)), drame);
      expect(p.comme).toEqual([]);
      expect(E.explain(p, drame)).not.toContain('Titanic');
    }
  });
});

describe('2.0 traits tirés de TMDB', () => {
  it('romance, émotion, frisson et feel-good viennent des genres et des mots-clés', () => {
    expect(E.tv(titre('r', { genreIds: [10749, 18] }), 'rom')).toBe(2);
    expect(E.tv(titre('r', { genreIds: [10749, 18], kw: ['love triangle'] }), 'rom')).toBe(3);
    expect(E.tv(titre('e', { genreIds: [18], kw: ['grief'] }), 'emo')).toBe(2);
    expect(E.tv(titre('h', { genreIds: [27] }), 'peur')).toBe(3);
    expect(E.tv(titre('f', { genreIds: [35, 10751] }), 'feel')).toBe(2);
    expect(E.tv(titre('f', { genreIds: [35, 27] }), 'feel')).toBe(0);
    // une étiquette posée à la main garde la priorité
    expect(E.tv(titre('x', { genreIds: [27], t: { peur: 1 } }), 'peur')).toBe(1);
  });

  it('nouveau venu : priors à 0 sur chaque trait ; la grille d’Aubin reste à son compte', () => {
    const p = E.priorsFromQuestionnaire(null);
    for (const f of E.FEATS) if (f.k !== 'b') expect(p[f.k]).toBe(0);
    const aubin = E.train([]);
    expect(aubin.mu[E.FEATS.findIndex((f) => f.k === 'act')]).toBeCloseTo(-2.2);
  });
});

describe('2.3 traits à la volée hors bibliothèque', () => {
  /* Un film d'auteur aimé, trouvé par la recherche : ni étiquette ni ADN déduit à l'ajout. */
  const auteur: Title = {
    id: 'drive-my-car',
    titre: 'Drive My Car',
    type: 'film',
    genreIds: [18],
    kw: ['grief', 'theater', 'road trip'],
    statut: 'vu',
    etoiles: 4,
  };
  it('ses traits sont déduits et comptent dans le modèle', () => {
    expect(E.tv(auteur, 'fin')).toBe(3);
    expect(E.tv(auteur, 'emo')).toBe(2);
    const x = E.feats(auteur);
    expect(x.filter((v, i) => i > 0 && v > 0).length).toBeGreaterThan(1);
    const model = E.train([auteur], 0.5, E.priorsFromQuestionnaire(null));
    const voisin = E.predict(model, { id: 'v', type: 'film', genreIds: [18], kw: ['grief'] });
    expect(voisin.nearAll[0]?.id).toBe('drive-my-car');
    expect(voisin.hors).toContain('Prévision faite avec peu d’informations');
  });
});

describe('2.9 identifiant des titres sans lettres latines', () => {
  /* tmdb.js chargé à part, avec un faux réseau (aucun appel) : la recherche rend Drive My Car (titre japonais). */
  async function chercher(results: unknown[]): Promise<{ id: string | null }[]> {
    const { readFileSync } = await import('node:fs');
    const vm = await import('node:vm');
    const ctx: Record<string, unknown> = {
      window: { Flair: { engine: E, CONFIG: {}, cloud: { token: () => 'x' } } },
      fetch: async () => ({ status: 200, ok: true, json: async () => ({ results }) }),
      setTimeout,
      clearTimeout,
      URLSearchParams,
      Promise,
    };
    ctx.self = ctx;
    vm.createContext(ctx);
    vm.runInContext(readFileSync(new URL('../src/legacy/tmdb.js', import.meta.url), 'utf8'), ctx);
    const F = (ctx.window as { Flair: { tmdb: { searchMedia: (...a: unknown[]) => unknown } } })
      .Flair;
    return (await F.tmdb.searchMedia('movie', 'drive', null)) as { id: string | null }[];
  }
  it('Drive My Car prend l’identifiant TMDB, un titre latin garde le sien', async () => {
    const r = await chercher([
      {
        id: 758866,
        title: 'Drive My Car',
        original_title: 'ドライブ・マイ・カー',
        release_date: '2021-08-20',
      },
      { id: 530385, title: 'Midsommar', original_title: 'Midsommar', release_date: '2019-07-03' },
    ]);
    expect(r.map((x) => x.id)).toEqual(['tmdb-movie-758866', 'midsommar-2019']);
  });
});

describe('2.6 fourchette sous 15 notes', () => {
  it('« entre 7 et 9 » sous 15 notes, note précise ensuite', () => {
    expect(fourchette({ m: 8, sd: 1.2 }, 5)).toEqual([7, 9]);
    expect(fourchette({ m: 8, sd: 1.2 }, 15)).toBeNull();
    expect(fourchette({ m: 9.8, sd: 0.2 }, 3)).toEqual([9, 10]);
  });
  it('« Valeur sûre » seulement si la fourchette est étroite', () => {
    const notes = Array.from({ length: 5 }, (_x, i) =>
      titre(`n${i}`, { statut: 'vu', note: 9, t: { eni: 3, ryt: 3, fin: 3 } }),
    );
    const model = E.train(notes, 1, E.priorsFromQuestionnaire(null));
    for (const id of ['x1', 'x2', 'x3']) {
      const p = E.predict(
        model,
        titre(id, { t: { eni: 3, ryt: 3, fin: 3 }, vote: 8, votes: 5000 }),
      );
      const f = fourchette(p, model.n) as [number, number];
      if (p.sure) expect(f[1] - f[0]).toBeLessThanOrEqual(2);
    }
  });
});

describe('2.4 le portrait vient des titres aimés', () => {
  it('une fan de Bridgerton lit « romance »', () => {
    const romances = ['a', 'b', 'c', 'd', 'e'].map((id) =>
      titre(`rom-${id}`, {
        type: 'serie',
        statut: 'vu',
        etoiles: 4,
        t: { fin: 2 },
        genreIds: [18],
        genres: ['romance', 'drame'],
        tags: ['romance', 'mariage'],
      }),
    );
    const polars = ['a', 'b', 'c'].map((id) =>
      titre(`pol-${id}`, {
        statut: 'vu',
        etoiles: 2,
        t: { real: 3, ryt: 2, fin: 3 },
        genreIds: [80, 53],
      }),
    );
    const titres = [...romances, ...polars];
    const model = E.train(titres, 1, E.priorsFromQuestionnaire(null));
    const a = adn(model, titres);
    const rom = a.lignes.find((l) => l.k === 'rom');
    expect(rom?.sens).toBe('monte');
    expect(rom?.soutien.aimes).toBe(5);
    expect(phrase(model, titres.length, titres).attire).toContain('histoires d’amour');
  });

  it('« Aucun des deux » partout : aucune affirmation tirée des duels', () => {
    const reponses = Object.fromEntries(Object.keys(E.QUESTIONS).map((k) => [k, -1]));
    const priors = E.priorsFromQuestionnaire({ reponses });
    const coeurs = ['a', 'b', 'c'].map((id) =>
      titre(`c-${id}`, {
        type: 'serie',
        statut: 'vu',
        etoiles: 4,
        t: { fin: 1, ryt: 1 },
        genreIds: [99],
      }),
    );
    const model = E.train(coeurs, 0.5, priors);
    const p = phrase(model, 3, coeurs);
    expect(p.decroche).toBeNull();
    expect(p.attire).toBeNull();
    expect(archetype(model, 3, coeurs)?.cle).toBe('curieux');
    expect(adn(model, coeurs).lignes.filter((l) => l.sur)).toEqual([]);
  });
});
