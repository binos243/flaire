import { describe, expect, test } from 'vitest';
import type { Resume, Titre } from '../src/ilots/actions';
import {
  annuler,
  comparer,
  compteurs,
  courant,
  demarrer,
  libelleBouton,
  libelleCompteur,
  ligneFiabilite,
  ligneReponse,
  ligneTrait,
  MOTS,
  memoriserAvant,
  nbOuverts,
  OUVERTS_ANONYME,
  repondre,
  repondreA,
  reponseDe,
  terminee,
  texteReponse,
  titreRecompense,
  titreVerrou,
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
    expect(texteReponse({ id: 'a', genre: 'deja_vu' })).toBe('Vu, je ne sais plus.');
    expect(texteReponse({ id: 'a', genre: 'pas_vu' })).toBe('Pas vu.');
    expect(texteReponse({ id: 'a', genre: 'envie' })).toBe('Gardé dans À voir.');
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
    expect(ligneTrait(c.bouge)).toBe('Tu aimes un peu plus les thrillers sombres qu’avant.');
    expect(ligneTrait({ sorte: 'moins', trait: 'Ça traîne' })).toBe(
      'Tu aimes un peu moins les histoires qui traînent qu’avant.',
    );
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

describe('liste de 10 titres, réponses dans n importe quel ordre', () => {
  test('les 4 mots', () => {
    expect(MOTS.map((m) => m.mot)).toEqual(['Adoré', 'Bien', 'Bof', 'Pas aimé']);
  });
  test('répondre à une ligne précise, sans toucher aux autres', () => {
    let s = demarrer(titres(10), null, 1);
    s = repondreA(s, 't7', 'note', 3);
    expect(reponseDe(s, 't7')?.etoiles).toBe(3);
    expect(reponseDe(s, 't0')).toBeNull();
    expect(courant(s)?.id).toBe('t0');
    expect(s.index).toBe(1);
    // une ligne ne reçoit qu'une réponse
    expect(repondreA(s, 't7', 'note', 1)).toBe(s);
  });
  test('série finie : 10 réponses, ou 5 sans e-mail', () => {
    let s = demarrer(titres(10), null, 1);
    for (let i = 0; i < 5; i++) s = repondreA(s, `t${i}`, 'pas_vu');
    expect(terminee(s)).toBe(false);
    expect(terminee(s, true)).toBe(true);
    for (let i = 5; i < 10; i++) s = repondreA(s, `t${i}`, 'envie');
    expect(terminee(s)).toBe(true);
  });
  test('verrou anonyme : 5 ouverts, puis tout s ouvre', () => {
    const s = demarrer(titres(10), null, 1);
    expect(OUVERTS_ANONYME).toBe(5);
    expect(nbOuverts(s, true)).toBe(5);
    expect(nbOuverts(s, false)).toBe(10);
    expect(nbOuverts(demarrer(titres(3), null, 1), true)).toBe(3);
    expect(titreVerrou(5)).toBe('5 titres de plus à noter');
    expect(titreVerrou(1)).toBe('1 titre de plus à noter');
  });
  test('la ligne garde la réponse et la prévision figée', () => {
    expect(ligneReponse({ id: 'a', genre: 'note', etoiles: 4, prevu: 8.4 })).toBe(
      'Adoré · On avait prévu 8,4 : vu juste',
    );
    expect(ligneReponse({ id: 'a', genre: 'note', etoiles: 1, prevu: 6.1 })).toBe(
      'Pas aimé · On avait prévu 6,1 : on ajuste',
    );
    expect(ligneReponse({ id: 'a', genre: 'note', etoiles: 3, prevu: null })).toBe('Bien');
    expect(ligneReponse({ id: 'a', genre: 'pas_vu' })).toBe('Pas vu');
    expect(ligneReponse({ id: 'a', genre: 'envie' })).toBe('À voir');
    expect(ligneReponse({ id: 'a', genre: 'deja_vu' })).toBe('Vu, je ne sais plus');
  });
  test('mémoriser la prévision après la note', () => {
    let s = demarrer(titres(3), null, 1);
    s = repondreA(s, 't1', 'note', 4);
    s = memoriserAvant(s, 't1', { statut: 'candidat' }, 8.4);
    expect(reponseDe(s, 't1')?.prevu).toBe(8.4);
  });
  test('compteur', () => {
    expect(libelleCompteur(0)).toBe('0 titre noté');
    expect(libelleCompteur(1)).toBe('1 titre noté');
    expect(libelleCompteur(12)).toBe('12 titres notés');
  });
});
