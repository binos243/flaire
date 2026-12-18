// Profil (lot 3, F2) : fonctions pures. Textes : docs/lot3-textes.md, section 3.

import { goutsOf, type Title } from '../../engine/engine';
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
  return e === 4 ? 'Adoré' : e === 3 ? 'Bien' : e === 2 ? 'Bof' : e === 1 ? 'Pas aimé' : '';
}

/** Longueur de la barre de l'ADN en pixels (sur 60 de chaque côté du zéro). */
export function longueurBarre(effet: number): number {
  return Math.min(58, Math.max(6, Math.round(Math.abs(effet) * 30)));
}

/** Titre du bloc avant 10 prévisions vérifiées. */
export function texteAvantJustesse(_n: number): string {
  return 'Note des titres que tu as vus : à chaque note, tu vois si on avait vu juste.';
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

/* ---------- « Ce que tu aimes » : ce qui plaît d'abord, ce qui plaît moins ensuite ---------- */

/** Un trait en mots simples, dit pour ce qui plaît (`aime`) et pour ce qui plaît moins (`moins`). */
export const MOTS_GOUTS: Readonly<Record<string, { aime: string; moins: string }>> = {
  eni: { aime: 'Les énigmes à résoudre', moins: 'Les énigmes compliquées' },
  ruse: { aime: 'Les malins qui gagnent par la tête', moins: 'Les jeux de malins' },
  emp: { aime: 'Le suspense qui serre le ventre', moins: 'Les menaces qui s’installent' },
  com: { aime: 'Les comédies chaleureuses', moins: 'Les comédies' },
  ado: { aime: 'Le surnaturel et les ados', moins: 'Le surnaturel' },
  act: { aime: 'L’action et le grand spectacle', moins: 'Les films d’action' },
  sat: { aime: 'L’humour qui pique', moins: 'La satire' },
  proc: {
    aime: 'Une affaire bouclée à chaque épisode',
    moins: 'Les affaires bouclées par épisode',
  },
  lent: { aime: 'Les histoires qui prennent leur temps', moins: 'Les rythmes lents' },
  tot: { aime: 'Les mystères vite expliqués', moins: 'Un mystère expliqué trop tôt' },
  ryt: { aime: 'Un coup de théâtre à chaque épisode', moins: 'Les coups de théâtre à répétition' },
  real: { aime: 'Les enquêtes réalistes avec une chute', moins: 'Les enquêtes réalistes' },
  fin: { aime: 'Les histoires qui ont une vraie fin', moins: 'Les histoires bouclées' },
  rom: { aime: 'Les histoires d’amour', moins: 'Les romances' },
  emo: { aime: 'Les histoires qui serrent le cœur', moins: 'Les drames larmoyants' },
  peur: { aime: 'Les frissons et l’épouvante', moins: 'Les films qui font peur' },
  feel: { aime: 'Les titres qui font du bien', moins: 'Les titres trop gentils' },
};

export interface Gout {
  k: string;
  texte: string;
  /** Fort : effet d'au moins un point sur la note. */
  fort: boolean;
}
export interface Gouts {
  /** Ce qui plaît : les 3 plus forts, toujours devant. */
  aime: Gout[];
  /** Ce qui plaît moins : 2 au plus, toujours derrière. */
  moins: Gout[];
}
interface LigneMin {
  k: string;
  sens: 'monte' | 'baisse';
  sur: boolean;
  effet: number;
  force: 'beaucoup' | 'un_peu';
}

/** Les goûts d'après l'ADN : le positif d'abord (3 lignes), le négatif ensuite (2 lignes), les traits sûrs avant les autres. */
export function gouts(lignes: readonly LigneMin[]): Gouts {
  const par = (sens: 'monte' | 'baisse', max: number, cle: 'aime' | 'moins'): Gout[] => {
    const tous = lignes.filter((l) => l.sens === sens && MOTS_GOUTS[l.k]);
    const surs = tous.filter((l) => l.sur);
    const base = (surs.length >= (sens === 'monte' ? 1 : 0) ? surs : tous).slice();
    return base
      .sort((a, b) => Math.abs(b.effet) - Math.abs(a.effet))
      .slice(0, max)
      .map((l) => ({
        k: l.k,
        texte: (MOTS_GOUTS[l.k] as { aime: string; moins: string })[cle],
        fort: l.force === 'beaucoup',
      }));
  };
  const aime = par('monte', 3, 'aime');
  // le négatif ne montre que des traits sûrs : une barre pâle ne doit jamais dire « tu n'aimes pas »
  const moins = par('baisse', 2, 'moins').filter((g) => lignes.some((l) => l.k === g.k && l.sur));
  return { aime, moins };
}

/* ---------- « On a vu juste » : seulement les réussites ---------- */

/** Au moins 6 sur 10 pour montrer le chiffre ; en dessous on ne montre que les réussites, sans chiffre. */
export const SEUIL_CHIFFRE = 6;
export function montrerChiffre(x: number | null): x is number {
  return x !== null && x >= SEUIL_CHIFFRE;
}

/** Genres TMDB courants (films et séries), pour nommer un genre « pas ton genre ». */
const GENRES: Record<number, string> = {
  28: 'Action',
  12: 'Aventure',
  16: 'Animation',
  35: 'Comédie',
  80: 'Policier',
  99: 'Documentaire',
  18: 'Drame',
  10751: 'Famille',
  14: 'Fantastique',
  36: 'Historique',
  27: 'Horreur',
  10402: 'Musique',
  9648: 'Mystère',
  10749: 'Romance',
  878: 'Science-fiction',
  10770: 'Téléfilm',
  53: 'Thriller',
  10752: 'Guerre',
  37: 'Western',
  10759: 'Action et aventure',
  10762: 'Enfants',
  10763: 'Actualités',
  10764: 'Télé-réalité',
  10765: 'Science-fiction et fantastique',
  10766: 'Feuilleton',
  10767: 'Talk-show',
  10768: 'Guerre et politique',
};
const PHRASES_GOUTS: Record<string, string> = {
  'lent-': 'Tu n’aimes pas quand ça traîne',
  'act-': 'Pas trop d’action',
  'peur-': 'Pas trop de violence ni de frayeurs',
  'rom-': 'Pas trop de romance',
  'sat-': 'Pas trop d’ironie',
  'tot-': 'Tu n’aimes pas qu’on dévoile l’énigme trop tôt',
  'proc-': 'Pas une affaire différente à chaque épisode',
  'fin+': 'Une fin réussie compte beaucoup pour toi',
  'ryt+': 'Tu adores les retournements',
  'ruse+': 'Un personnage brillant te plaît',
};

/** « 1 fois », « 3 fois ». */
export const nbFois = (n: number): string => n + ' fois';

/** Une ligne par goût retenu des raisons données en notant (vide : on n'affiche pas la section). */
export function lignesGouts(titres: Title[]): { cle: string; texte: string }[] {
  const out: { cle: string; texte: string }[] = [];
  for (const l of goutsOf(titres).liste) {
    if (l.cle.startsWith('genre:')) {
      const nom = GENRES[Number(l.cle.slice(6))];
      if (nom) out.push({ cle: l.cle, texte: `Moins de : ${nom} (pas ton genre, ${nbFois(l.n)})` });
      continue;
    }
    const phrase = PHRASES_GOUTS[l.cle + (l.sens > 0 ? '+' : '-')];
    if (phrase) out.push({ cle: l.cle, texte: `${phrase} (${nbFois(l.n)})` });
  }
  return out;
}
