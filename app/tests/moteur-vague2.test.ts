/* Audit du 14/12, vague 2 : règles du moteur (sans serveur, données de test seulement). */
import { describe, expect, it } from 'vitest';
import { engine as E, SANS_PLUS, type Title } from '../src/engine/engine';
import { titreParfaitPossible } from '../src/engine/personnages';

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
