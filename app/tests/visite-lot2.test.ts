import { describe, expect, it } from 'vitest';
import {
  actionSuivant,
  adresseEnAttente,
  ancre,
  compteur,
  DEBUT,
  ETAPES,
  lireEtat,
  nonVerifie,
  passer,
  relancer,
  renvoiPossible,
  suivant,
  texteBulle,
  typeRenvoi,
} from '../src/ilots/visite/logique';

describe('visite guidée', () => {
  it('parcourt les 6 bulles, une par écran, puis se termine', () => {
    expect(ETAPES).toEqual(['chiffre', 'pour-toi', 'noter', 'ensemble', 'liste', 'profil']);
    let e = { ...DEBUT };
    for (const nom of ETAPES) {
      expect(ancre(e)).toBe(nom);
      e = suivant(e);
    }
    expect(e.finie).toBe(true);
    expect(ancre(e)).toBeNull();
    expect(suivant(e)).toEqual(e);
  });
  it('la dernière bulle termine la visite', () => {
    expect(actionSuivant({ etape: 4, finie: false })).toBe('vue');
    expect(actionSuivant({ etape: 5, finie: false })).toBe('finie');
  });
  it('Passer termine la visite, à toute bulle', () => {
    expect(passer({ etape: 0, finie: false }).finie).toBe(true);
    expect(ancre(passer({ etape: 3, finie: false }))).toBeNull();
  });
  it('compteur et textes définitifs', () => {
    expect(compteur({ etape: 0, finie: false })).toBe('1 sur 6');
    expect(compteur({ etape: 5, finie: false })).toBe('6 sur 6');
    expect(texteBulle('chiffre', '9,2')).toBe(
      "9,2, c'est la note qu'on pense que tu lui donneras, d'après tes goûts.",
    );
    expect(texteBulle('noter', null)).toBe(
      'Noter : note ce que tu as déjà vu. Chaque note rend tes recommandations plus justes.',
    );
    expect(texteBulle('profil', null)).toBe(
      'Profil : ton portrait de spectateur, tes plateformes et tes réglages.',
    );
  });
  it('reprend à la même bulle après un rechargement, jamais après Passer', () => {
    expect(lireEtat(JSON.parse(JSON.stringify({ etape: 4, finie: false })))).toEqual({
      etape: 4,
      finie: false,
    });
    expect(lireEtat({ etape: 0, finie: true }).finie).toBe(true);
    expect(lireEtat(null)).toEqual(DEBUT);
    expect(lireEtat({ etape: 9 })).toEqual(DEBUT);
    expect(lireEtat('x')).toEqual(DEBUT);
  });
  it('« Revoir la visite » repart de la bulle 1', () => {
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
