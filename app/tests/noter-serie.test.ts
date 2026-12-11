import { describe, expect, test } from 'vitest';
import type { Resume, Titre } from '../src/ilots/actions';
import {
  annuler,
  comparer,
  compteurs,
  courant,
  demarrer,
  libelleBouton,
  ligneFiabilite,
  ligneTrait,
  memoriserAvant,
  repondre,
  terminee,
  texteReponse,
  titreRecompense,
} from '../src/ilots/noter/logique';

const titres = (n: number): Titre[] =>
  Array.from({ length: n }, (_, i) => ({ id: `t${i}`, titre: `Titre ${i}`, annee: 2020 }));
const resume = (f: number | null, traits: [string, number][]): Resume => ({
  notes: 12,
  fiabilite: f,
  traits: traits.map(([libelle, poids]) => ({ libelle, poids })),
});

describe('enchaînement de la série', () => {
  test('un titre à la fois, jusqu à la fin', () => {
    let s = demarrer(titres(10), null, 1);
    expect(courant(s)?.id).toBe('t0');
    for (let i = 0; i < 10; i++) {
      expect(terminee(s)).toBe(false);
      s = repondre(s, 'note', 3);
      expect(s.index).toBe(s.reponses.length);
    }
    expect(terminee(s)).toBe(true);
    expect(courant(s)).toBeNull();
    expect(repondre(s, 'deja_vu')).toBe(s);
  });
  test('la série est plafonnée à 10 et peut être plus courte', () => {
    expect(demarrer(titres(14), null, 1).titres).toHaveLength(10);
    const s = demarrer(titres(6), null, 1);
    expect(s.titres).toHaveLength(6);
    expect(libelleBouton(6)).toBe('Noter 6 titres de plus');
    expect(libelleBouton(1)).toBe('Noter 1 titre de plus');
  });
  test('compteurs de la série', () => {
    let s = demarrer(titres(10), null, 1);
    s = repondre(s, 'note', 4);
    s = repondre(s, 'note', 1);
    s = repondre(s, 'deja_vu');
    s = repondre(s, 'pas_vu');
    s = repondre(s, 'envie');
    expect(compteurs(s)).toEqual({ notes: 2, deja_vu: 1, pas_vu: 1, envie: 1 });
  });
});

describe('annulation', () => {
  test('retire la dernière réponse et ramène le titre', () => {
    let s = demarrer(titres(10), null, 1);
    s = repondre(s, 'note', 4);
    s = repondre(s, 'envie');
    s = memoriserAvant(s, 't1', { statut: null });
    const { serie, reponse } = annuler(s);
    expect(reponse).toMatchObject({ id: 't1', genre: 'envie', avant: { statut: null } });
    expect(serie.index).toBe(1);
    expect(courant(serie)?.id).toBe('t1');
    expect(serie.reponses).toHaveLength(1);
  });
  test('rien à annuler au premier titre', () => {
    const s = demarrer(titres(3), null, 1);
    expect(annuler(s)).toEqual({ serie: s, reponse: null });
  });
  test('texte de la barre d annulation', () => {
    expect(texteReponse({ id: 'a', genre: 'note', etoiles: 4 })).toBe('Noté : Adoré.');
    expect(texteReponse({ id: 'a', genre: 'deja_vu' })).toBe('Déjà vu.');
    expect(texteReponse({ id: 'a', genre: 'pas_vu' })).toBe('Pas vu.');
    expect(texteReponse({ id: 'a', genre: 'envie' })).toBe('Envie de le voir.');
  });
});

describe('« Tes goûts ont bougé »', () => {
  const avant = resume(0.5, [
    ['les thrillers sombres', 0.4],
    ['les comédies', 0.3],
  ]);
  test('trait en hausse', () => {
    const apres = resume(0.6, [
      ['les thrillers sombres', 0.6],
      ['les comédies', 0.3],
    ]);
    const c = comparer(avant, apres, 8);
    expect(c.bouge).toEqual({ sorte: 'plus', trait: 'les thrillers sombres' });
    expect(ligneTrait(c.bouge)).toBe("Tu aimes un peu plus les thrillers sombres qu'avant.");
    expect(ligneFiabilite(c)).toBe('Fiabilité de ton profil : 5 → 6 fois sur 10');
  });
  test('trait en baisse, y compris un trait sorti du top 3', () => {
    const apres = resume(0.5, [['les thrillers sombres', 0.4]]);
    const c = comparer(avant, apres, 5);
    expect(c.bouge).toEqual({ sorte: 'moins', trait: 'les comédies' });
  });
  test('trait nouveau', () => {
    const apres = resume(0.5, [
      ['les thrillers sombres', 0.4],
      ['les comédies', 0.3],
      ['la science-fiction', 0.5],
    ]);
    expect(comparer(avant, apres, 5).bouge).toEqual({
      sorte: 'plus',
      trait: 'la science-fiction',
    });
  });
  test('pas de changement net : les goûts se confirment', () => {
    const c = comparer(
      avant,
      resume(
        0.5,
        avant.traits.map((t) => [t.libelle, t.poids + 0.01]),
      ),
      6,
    );
    expect(c.bouge).toEqual({ sorte: 'stable' });
    expect(ligneTrait(c.bouge)).toBe('Tes goûts se confirment.');
    expect(ligneFiabilite(c)).toBe('Fiabilité de ton profil : 5 fois sur 10');
  });
  test('moins de 3 notes : « Merci. »', () => {
    const c = comparer(avant, resume(0.9, [['x', 1]]), 2);
    expect(c.bouge).toEqual({ sorte: 'merci' });
    expect(titreRecompense(c, 10)).toBe('Merci.');
  });
  test('fiabilité non mesurable et titres', () => {
    const c = comparer(null, resume(null, [['x', 1]]), 5);
    expect(c.fiabiliteApres).toBeNull();
    expect(ligneFiabilite(c)).toBe('Ton profil se précise.');
    expect(titreRecompense(c, 10)).toBe('Tes goûts ont bougé');
    expect(titreRecompense(c, 6)).toBe('Merci, tes goûts ont bougé');
  });
  test('aucun résumé après : Merci', () => {
    expect(comparer(avant, null, 9).bouge).toEqual({ sorte: 'merci' });
  });
});
