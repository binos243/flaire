// Profil (lot 3, F2) : fonctions pures. Textes : docs/lot3-textes.md, section 3.
import type { Archetype, CleArchetype } from '../../engine/profil';

/** Archétype gardé dans `profil.reglages.archetype` : la clé et le nombre de notes au moment du choix. */
export interface Garde {
  cle: CleArchetype;
  n: number;
}

export interface Choix {
  /** Clé à afficher, ou null (pas encore 3 notes). */
  cle: CleArchetype | null;
  /** Nouvelle valeur à écrire dans les réglages, ou null si rien ne change. */
  sauver: Garde | null;
  /** Vrai si le portrait vient de changer (« Nouveau portrait »). */
  change: boolean;
}

/**
 * L'archétype ne change qu'après une série de 10 notes ou une prévision vérifiée (`recalcul`).
 * Avant 10 notes (portrait provisoire), il suit l'ADN. Sans valeur gardée, on garde la première calculée.
 */
export function arbitrer(
  garde: Garde | null,
  courant: Pick<Archetype, 'cle' | 'provisoire'> | null,
  notes: number,
  recalcul: boolean,
): Choix {
  if (!courant) return { cle: garde?.cle ?? null, sauver: null, change: false };
  if (courant.provisoire || !garde) {
    const identique = garde?.cle === courant.cle && garde.n === notes;
    return {
      cle: courant.cle,
      sauver: identique ? null : { cle: courant.cle, n: notes },
      change: false,
    };
  }
  const serie = Math.floor(notes / 10) > Math.floor(garde.n / 10);
  if (!recalcul && !serie) return { cle: garde.cle, sauver: null, change: false };
  if (courant.cle === garde.cle)
    return {
      cle: garde.cle,
      sauver: garde.n === notes ? null : { cle: garde.cle, n: notes },
      change: false,
    };
  return { cle: courant.cle, sauver: { cle: courant.cle, n: notes }, change: true };
}

/** Lecture sûre de la valeur gardée. */
export function lireGarde(v: unknown): Garde | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as { cle?: unknown; n?: unknown };
  return typeof o.cle === 'string' && typeof o.n === 'number'
    ? { cle: o.cle as CleArchetype, n: o.n }
    : null;
}

export type Etat = 'debutant' | 'provisoire' | 'complet';
export function etatProfil(notes: number): Etat {
  return notes < 3 ? 'debutant' : notes < 10 ? 'provisoire' : 'complet';
}

export const fr1 = (v: number): string => (Math.round(v * 10) / 10).toString().replace('.', ',');

/** Mot de la note de la personne (étoiles 1 à 4, ou note sur 10 convertie). */
export function motReel(etoiles: number | null, reel: number | null): string {
  const e =
    etoiles ?? (reel === null ? null : reel >= 8.5 ? 4 : reel >= 6.5 ? 3 : reel >= 4 ? 2 : 1);
  return e === 4 ? 'Adoré' : e === 3 ? 'Bien' : e === 2 ? 'Bof' : e === 1 ? 'Rejeté' : '';
}

/** Longueur de la barre de l'ADN en pixels (sur 60 de chaque côté du zéro). */
export function longueurBarre(effet: number): number {
  return Math.min(58, Math.max(6, Math.round(Math.abs(effet) * 30)));
}

/** Texte de justesse avant 10 prédictions vérifiées. */
export function texteAvantJustesse(n: number): string {
  if (n <= 0) return 'Touche Je regarde, puis note. Tu verras si Flair a vu juste.';
  const reste = 10 - n;
  return reste === 1
    ? 'Flair a vu juste ? Encore 1 titre pour le mesurer.'
    : `Flair a vu juste ? Encore ${reste} titres pour le mesurer.`;
}

/** Ligne de déception (3.7) : seulement avec 10 recommandés notés et un indicateur fiable. */
export function ligneDeception(
  d: { v: number | null; n: number },
  fiable: boolean,
  fois: (v: number | null) => number | null,
): { titre: string; trop: boolean } | null {
  if (!fiable || d.n < 10 || d.v === null) return null;
  const x = fois(d.v);
  if (x === null) return null;
  return {
    titre:
      x === 0 ? "Aucun de ses conseils ne t'a déçu." : `Ses conseils t'ont déçu ${x} fois sur 10`,
    trop: x > 3,
  };
}

/** Teintes proposées par le crayon de l'avatar (Flair+). */
export const TEINTES_AVATAR = [350, 20, 45, 140, 210, 280] as const;
