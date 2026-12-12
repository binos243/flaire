// @vitest-environment node
// Lot 3, F2 : fonctions pures de Flair+ (textes 3.9 et 4), de l'offre d'essai, du Profil et de la pub volontaire.
import { describe, expect, it } from 'vitest';
import { foisSur10 } from '../src/engine/profil';
import {
  aFlairplus,
  codeErreur,
  dateLongue,
  estDebloque,
  heureCourte,
  joursRestants,
  ligneProfil,
  lireMoi,
  messageErreur,
  palierOffre,
  rappelEssai,
  urlSure,
} from '../src/ilots/flairplus/logique';
import {
  arbitrer,
  etatProfil,
  ligneDeception,
  longueurBarre,
  motReel,
  texteAvantJustesse,
} from '../src/ilots/profil/logique';
import { pubVolontaireAutorisee } from '../src/pub';

const NOW = Date.parse('2026-12-20T10:00:00Z');
const jours = (n: number) => new Date(NOW + n * 24 * 3600 * 1000 + 3600 * 1000).toISOString();

describe('lecture de mon_flairplus', () => {
  it('faux au moindre doute', () => {
    expect(lireMoi(null)).toEqual({
      actif: false,
      statut: null,
      finPeriode: null,
      essaiPossible: false,
      debloqueJusqua: null,
    });
    expect(lireMoi({ actif: 'oui', essai_possible: 1 }).actif).toBe(false);
  });
  it('jours restants et dates', () => {
    expect(joursRestants(jours(6), NOW)).toBe(6);
    expect(joursRestants(jours(-1), NOW)).toBeNull();
    expect(joursRestants(null, NOW)).toBeNull();
    expect(dateLongue('2027-01-11T12:00:00Z')).toBe('11 janvier');
    expect(heureCourte('2026-12-21T13:05:00')).toBe('13 h 05');
  });
  it('déblocage de 24 h : pas un abonnement', () => {
    const m = lireMoi({ actif: false, debloque_jusqua: jours(1) });
    expect(estDebloque(m, NOW)).toBe(true);
    expect(aFlairplus(m, NOW)).toBe(true);
    expect(m.actif).toBe(false);
    expect(estDebloque(lireMoi({ debloque_jusqua: jours(-2) }), NOW)).toBe(false);
  });
});

describe('ligne Flair+ du Profil (3.9)', () => {
  const m = (o: Record<string, unknown>) => lireMoi({ actif: true, ...o });
  it('interrupteur éteint : aucune ligne, sauf pour un abonné', () => {
    expect(ligneProfil(lireMoi({}), false, NOW)).toBeNull();
    expect(ligneProfil(m({ statut: 'actif' }), false, NOW)?.titre).toBe('Flair+ actif');
  });
  it('non abonné, interrupteur allumé', () => {
    expect(ligneProfil(lireMoi({}), true, NOW)).toMatchObject({
      titre: 'Flair+',
      sous: 'Voir ce que Flair+ ajoute.',
      gerer: false,
    });
  });
  it('essai : jours restants, 1 jour, dernier jour', () => {
    expect(ligneProfil(m({ statut: 'essai', fin_periode: jours(4) }), true, NOW)?.titre).toBe(
      'Essai Flair+, encore 4 jours',
    );
    expect(ligneProfil(m({ statut: 'essai', fin_periode: jours(1) }), true, NOW)?.titre).toBe(
      'Essai Flair+, encore 1 jour',
    );
    expect(ligneProfil(m({ statut: 'essai', fin_periode: jours(0) }), true, NOW)?.titre).toBe(
      'Essai Flair+, dernier jour',
    );
  });
  it('impayé et déblocage', () => {
    expect(ligneProfil(m({ statut: 'impaye' }), true, NOW)).toMatchObject({
      titre: 'Flair+ : paiement à mettre à jour',
      gerer: true,
    });
    const d = ligneProfil(lireMoi({ debloque_jusqua: '2026-12-21T09:30:00' }), true, NOW);
    expect(d?.titre).toBe("Flair+ jusqu'à demain, 9 h 30");
  });
  it('aucun mot interdit', () => {
    for (const t of [
      ligneProfil(m({ statut: 'essai', fin_periode: jours(3) }), true, NOW)?.titre,
      ligneProfil(m({ statut: 'actif' }), true, NOW)?.titre,
    ])
      expect(t).not.toMatch(/modèle|intervalle|%|erreur moyenne/i);
  });
});

describe('rappel J-2 et offre d’essai', () => {
  it('rappel : seulement en essai, à 2 jours ou moins', () => {
    expect(rappelEssai(lireMoi({ actif: true, statut: 'essai', fin_periode: jours(2) }), NOW)).toBe(
      true,
    );
    expect(rappelEssai(lireMoi({ actif: true, statut: 'essai', fin_periode: jours(5) }), NOW)).toBe(
      false,
    );
    expect(rappelEssai(lireMoi({ actif: true, statut: 'actif', fin_periode: jours(1) }), NOW)).toBe(
      false,
    );
  });
  it('aucune offre avant 30 notes, une à 30, une relance à 60', () => {
    expect(palierOffre(5, 15)).toBeNull();
    expect(palierOffre(20, 29)).toBeNull();
    expect(palierOffre(25, 35)).toBe(30);
    expect(palierOffre(30, 40)).toBeNull();
    expect(palierOffre(55, 65)).toBe(60);
    expect(palierOffre(5, 65)).toBe(30);
  });
});

describe('erreurs de paiement (4.4)', () => {
  it('codes et messages', () => {
    expect(codeErreur(null, null)).toBe('reseau');
    expect(codeErreur(403, 'essai_impossible')).toBe('essai_impossible');
    expect(codeErreur(409, 'deja_abonne')).toBe('deja_abonne');
    expect(codeErreur(403, 'non_verifie')).toBe('non_verifie');
    expect(codeErreur(502, 'stripe')).toBe('ouverture');
    expect(codeErreur(400, 'requete')).toBe('inattendu');
    expect(messageErreur('deja_abonne')).toBe('Tu es déjà abonné à Flair+.');
    expect(messageErreur('essai_impossible', { dejaAbonne: true })).toBe(
      'Tu as déjà eu ton essai de 7 jours.',
    );
    expect(messageErreur('essai_impossible', { notes: 12 })).toBe("L'essai arrive après 30 notes.");
    expect(messageErreur('reseau')).toBe('Pas de connexion. Réessaie dans un instant.');
  });
  it('seules les pages de Stripe ou de l’appli sont ouvertes', () => {
    const o = 'http://localhost:4175';
    expect(urlSure('https://checkout.stripe.com/c/pay/x', o)).toContain('checkout.stripe.com');
    expect(urlSure('https://billing.stripe.com/p/session/x', o)).toContain('billing.stripe.com');
    expect(urlSure('http://localhost:4175/?flairplus=merci', o)).toContain('flairplus=merci');
    expect(urlSure('https://stripe.com.evil.example/x', o)).toBeNull();
    expect(urlSure('javascript:alert(1)', o)).toBeNull();
    expect(urlSure(42, o)).toBeNull();
  });
});

describe('pub volontaire, éteinte', () => {
  const base = {
    pubActive: true,
    flairplusActif: true,
    abonne: false,
    debloque: false,
    compteVerifie: true,
  };
  it('rien tant que pub_active est faux', () => {
    expect(pubVolontaireAutorisee({ ...base, pubActive: false })).toBe(false);
    expect(pubVolontaireAutorisee({ ...base, flairplusActif: false })).toBe(false);
  });
  it('jamais pour un abonné, un déblocage en cours ou un compte non vérifié', () => {
    expect(pubVolontaireAutorisee({ ...base, abonne: true })).toBe(false);
    expect(pubVolontaireAutorisee({ ...base, debloque: true })).toBe(false);
    expect(pubVolontaireAutorisee({ ...base, compteVerifie: false })).toBe(false);
    expect(pubVolontaireAutorisee(base)).toBe(true);
  });
});

describe('Profil : archétype gardé', () => {
  const det = { cle: 'detective' as const, provisoire: false };
  const str = { cle: 'stratege' as const, provisoire: false };
  it('pas d’archétype avant 3 notes', () => {
    expect(arbitrer(null, null, 2, false)).toEqual({ cle: null, sauver: null, change: false });
    expect(etatProfil(2)).toBe('debutant');
    expect(etatProfil(3)).toBe('provisoire');
    expect(etatProfil(10)).toBe('complet');
  });
  it('provisoire sous 10 notes : suit l’ADN', () => {
    expect(
      arbitrer({ cle: 'stratege', n: 4 }, { cle: 'detective', provisoire: true }, 6, false),
    ).toEqual({
      cle: 'detective',
      sauver: { cle: 'detective', n: 6 },
      change: false,
    });
  });
  it('ne change qu’après une série de 10 ou une prévision vérifiée', () => {
    const garde = { cle: 'detective' as const, n: 12 };
    expect(arbitrer(garde, str, 15, false)).toEqual({
      cle: 'detective',
      sauver: null,
      change: false,
    });
    expect(arbitrer(garde, str, 20, false)).toMatchObject({ cle: 'stratege', change: true });
    expect(arbitrer(garde, str, 15, true)).toMatchObject({ cle: 'stratege', change: true });
    expect(arbitrer(garde, det, 15, true)).toMatchObject({ cle: 'detective', change: false });
  });
  it('première valeur gardée', () => {
    expect(arbitrer(null, det, 12, false)).toMatchObject({
      cle: 'detective',
      sauver: { cle: 'detective', n: 12 },
    });
  });
});

describe('Profil : textes et mesures', () => {
  it('justesse avant 10 prédictions', () => {
    expect(texteAvantJustesse(0)).toBe(
      'Touche Je regarde, puis note. Tu verras si Flair a vu juste.',
    );
    expect(texteAvantJustesse(6)).toBe('Flair a vu juste ? Encore 4 titres pour le mesurer.');
    expect(texteAvantJustesse(9)).toBe('Flair a vu juste ? Encore 1 titre pour le mesurer.');
  });
  it('mots de la note', () => {
    expect(motReel(4, 9)).toBe('Adoré');
    expect(motReel(null, 7)).toBe('Bien');
    expect(motReel(1, null)).toBe('Rejeté');
    expect(motReel(null, null)).toBe('');
  });
  it('barres bornées', () => {
    expect(longueurBarre(0.1)).toBe(6);
    expect(longueurBarre(-1.5)).toBe(45);
    expect(longueurBarre(9)).toBe(58);
  });
  it('déception : seulement fiable et avec 10 recommandés notés', () => {
    const d = { v: 0.2, n: 12 };
    expect(ligneDeception(d, false, foisSur10)).toBeNull();
    expect(ligneDeception({ v: 0.2, n: 9 }, true, foisSur10)).toBeNull();
    expect(ligneDeception(d, true, foisSur10)).toEqual({
      titre: "Ses conseils t'ont déçu 2 fois sur 10",
      trop: false,
    });
    expect(ligneDeception({ v: 0.5, n: 12 }, true, foisSur10)?.trop).toBe(true);
    expect(ligneDeception({ v: 0, n: 12 }, true, foisSur10)?.titre).toBe(
      "Aucun de ses conseils ne t'a déçu.",
    );
  });
});
