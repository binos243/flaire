// @vitest-environment node
// Lot 4 : liens, mot, pourcentage, ADN partagé, groupes (fonctions sans écran).
import { describe, expect, it } from 'vitest';
import type { Title } from '../src/engine/engine';
import {
  attire,
  comparerAdn,
  construirePartage,
  ecartesGroupe,
  lireLien,
  motPropre,
  normaliserCode,
  phraseGouts,
  pourcentage,
  titreEnvoye,
} from '../src/ilots/social/logique';
import { codeDe } from '../src/ilots/social/serveur';

describe('liens et codes', () => {
  it('lit les quatre formes de lien', () => {
    expect(lireLien('#/ami/ab12cd')).toEqual({ type: 'ami', code: 'AB12CD' });
    expect(lireLien('#/compare/ABCDEF')).toEqual({ type: 'compare', code: 'ABCDEF' });
    expect(lireLien('#/i/XYZ234')).toEqual({ type: 'couple', code: 'XYZ234' });
    expect(lireLien('#/groupe/ABCD1234')).toEqual({ type: 'groupe', code: 'ABCD1234' });
  });
  it('refuse le reste', () => {
    expect(lireLien('#profil')).toBeNull();
    expect(lireLien('#/ami/a')).toBeNull();
    expect(lireLien('#/inconnu/ABCDEF')).toBeNull();
    expect(lireLien('#/ami/<script>')).toBeNull();
  });
  it('normalise un code tapé', () => {
    expect(normaliserCode(' ab-12 cd ')).toBe('AB12CD');
  });
});

describe('mot et pourcentage', () => {
  it('garde un texte brut de 80 signes au plus', () => {
    expect(motPropre('  a \n  b  ')).toBe('a b');
    expect(motPropre('x'.repeat(200))).toHaveLength(80);
    expect(motPropre('<b>gras</b>')).toBe('<b>gras</b>');
  });
  it('arrondit à 5 près et ne dit rien sans nombre', () => {
    expect(pourcentage(74)).toBe(75);
    expect(pourcentage(null)).toBeNull();
    expect(pourcentage(100)).toBe(95);
    expect(phraseGouts(90, 25)).toBe('Vos goûts se ressemblent');
    expect(phraseGouts(90, 10)).toBe('10 titres en commun');
    expect(phraseGouts(80, 40)).toBe('40 titres en commun');
    expect(phraseGouts(undefined, 0)).toBeNull();
  });
});

describe('ADN partagé', () => {
  const lignes = [
    { k: 'eni', effet: 1.23 },
    { k: 'ruse', effet: 0.8 },
    { k: 'com', effet: -0.4 },
  ];
  it('ne publie que 13 nombres, un archétype et une phrase', () => {
    const p = construirePartage(lignes, 'Le Limier', 'phrase', { teinte: 3 });
    expect(p.adn).toEqual({ eni: 1.2, ruse: 0.8, com: -0.4 });
    expect(Object.keys(p).sort()).toEqual(['adn', 'archetype', 'avatar', 'phrase']);
  });
  it('trouve ce qui est commun et ce qui sépare', () => {
    const r = comparerAdn(lignes, { eni: 1, ruse: 0.1, com: 0.9 });
    expect(r.communs).toEqual(['eni']);
    expect(r.separent).toEqual(['com']);
    expect(attire(['eni', 'ruse'])).toBe(
      'les mystères qui obsèdent et les esprits les plus malins',
    );
  });
});

describe('groupes', () => {
  const t = (id: string, tmdb?: number): Title =>
    ({ id, titre: id, tmdb: tmdb ? { media: 'movie', id: tmdb } : undefined }) as unknown as Title;
  it('écarte par id ou par clé TMDB, sans dire qui', () => {
    const r = ecartesGroupe([t('a'), t('b', 7), t('c'), t('d', 9)], {
      a_eviter: ['a', 'movie:7'],
      deja_vus: ['movie:9'],
    });
    expect(r).toEqual({ ids: ['a', 'b', 'd'], evites: 2, vus: 1 });
  });
  it('un titre envoyé ne porte que des champs sûrs', () => {
    const o = titreEnvoye({
      id: 'x',
      titre: 'T',
      annee: 2020,
      type: 'film',
      poster: 'http://x',
      secret: 1,
    } as unknown as Title);
    expect(o).toEqual({ id: 'x', titre: 'T', annee: 2020, type: 'film' });
  });
});

describe('erreurs du serveur', () => {
  it('reconnaît les codes stables', () => {
    expect(codeDe({ message: 'social_reserve' })).toBe('social_reserve');
    expect(codeDe({ message: 'Failed to fetch' })).toBe('reseau');
    expect(codeDe({ message: 'autre chose' })).toBe('inconnue');
  });
});

import { messagePartage, nombresSurCarte, textesCarte } from '../src/ilots/partage/cartes';

describe('cartes à partager', () => {
  const base = { format: 'story' as const, adresse: 'flair.example/app' };
  it('« Mon portrait » et « Compare-toi à moi » ne portent aucun chiffre', () => {
    expect(
      nombresSurCarte(
        textesCarte({
          ...base,
          modele: 'adn',
          archetype: 'Le Limier',
          traits: [{ nom: 'Énigme', force: 'beaucoup' }],
        }),
      ),
    ).toBe(0);
    expect(nombresSurCarte(textesCarte({ ...base, modele: 'compare' }))).toBe(0);
  });
  it('« Nous deux » porte un seul chiffre, même avec trois titres et des prénoms', () => {
    const b = textesCarte({
      ...base,
      modele: 'couple',
      pct: 75,
      titres: ['Un', 'Deux', 'Trois'],
      attire: 'la comédie sans cynisme',
      prenoms: ['Léa', 'Karim'],
    });
    expect(nombresSurCarte(b)).toBe(0);
    expect(b.some((x) => x.texte.includes('Vos goûts se ressemblent'))).toBe(true);
    expect(b.some((x) => /%/.test(x.texte))).toBe(false);
  });
  it('le message de partage reprend le lien', () => {
    expect(messagePartage({ ...base, modele: 'compare' }, 'http://x/#/compare/ABC')).toContain(
      '#/compare/ABC',
    );
  });
});
