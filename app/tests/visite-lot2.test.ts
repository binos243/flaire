import { describe, expect, it } from 'vitest';
import {
  actionSuivant,
  adresseEnAttente,
  ancre,
  apresNote,
  DEBUT,
  lireEtat,
  nonVerifie,
  passer,
  relancer,
  renvoiPossible,
  suivant,
  typeRenvoi,
} from '../src/ilots/visite/logique';

describe('visite guidée', () => {
  it('parcourt les 3 bulles puis se termine', () => {
    let e = { ...DEBUT };
    expect(ancre(e)).toBe('chiffre');
    e = suivant(e);
    expect(ancre(e)).toBe('noter');
    e = suivant(e);
    expect(ancre(e)).toBe('sure');
    expect(actionSuivant(e)).toBe('finie');
    e = suivant(e);
    expect(e.finie).toBe(true);
    expect(ancre(e)).toBeNull();
    expect(suivant(e)).toEqual(e);
  });
  it('Passer termine la visite, à toute bulle', () => {
    expect(passer({ etape: 0, finie: false }).finie).toBe(true);
    expect(ancre(passer({ etape: 1, finie: false }))).toBeNull();
  });
  it("la bulle Noter ne se ferme qu'à la première note", () => {
    expect(apresNote({ etape: 0, finie: false })).toEqual({ etape: 0, finie: false });
    expect(apresNote({ etape: 1, finie: false })).toEqual({ etape: 2, finie: false });
    expect(apresNote({ etape: 2, finie: false })).toEqual({ etape: 2, finie: false });
    expect(apresNote({ etape: 1, finie: true }).finie).toBe(true);
  });
  it('reprend à la même bulle après un rechargement, jamais après Passer', () => {
    expect(lireEtat(JSON.parse(JSON.stringify({ etape: 1, finie: false })))).toEqual({
      etape: 1,
      finie: false,
    });
    expect(lireEtat({ etape: 0, finie: true }).finie).toBe(true);
    expect(lireEtat(null)).toEqual(DEBUT);
    expect(lireEtat({ etape: 9 })).toEqual(DEBUT);
    expect(lireEtat('x')).toEqual(DEBUT);
  });
  it('« Revoir la visite » repart du début', () => {
    expect(relancer()).toEqual({ etape: 0, finie: false });
  });
});

describe('bandeau de vérification', () => {
  it('anonyme avec une adresse en attente : visible', () => {
    expect(nonVerifie({ is_anonymous: true, new_email: 'a@example.com' })).toBe(true);
    expect(nonVerifie({ is_anonymous: true })).toBe(false);
  });
  it('e-mail non confirmé : visible ; confirmé ou fournisseur : caché', () => {
    expect(
      nonVerifie({ is_anonymous: false, email: 'a@example.com', email_confirmed_at: null }),
    ).toBe(true);
    expect(
      nonVerifie({
        is_anonymous: false,
        email: 'a@example.com',
        email_confirmed_at: '2026-12-11T10:00:00Z',
      }),
    ).toBe(false);
    expect(nonVerifie(null)).toBe(false);
  });
  it('adresse et type de renvoi', () => {
    expect(adresseEnAttente({ new_email: 'n@example.com', email: 'o@example.com' })).toBe(
      'n@example.com',
    );
    expect(typeRenvoi({ new_email: 'n@example.com' })).toBe('email_change');
    expect(typeRenvoi({ email: 'o@example.com' })).toBe('signup');
  });
  it('« Renvoyer » actif après 30 s', () => {
    expect(renvoiPossible(0, 29999)).toBe(false);
    expect(renvoiPossible(0, 30000)).toBe(true);
  });
});
