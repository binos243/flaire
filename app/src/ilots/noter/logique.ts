// Logique pure du parcours Noter (sans DOM) : enchaînement de la série, annulation, « Tes goûts ont bougé ».
import type { Etoiles, Resume, Titre, Trait } from '../actions';

export const TAILLE_SERIE = 10;
/** Écart de poids (sur l'échelle des traits) en dessous duquel les goûts sont dits « confirmés ». */
export const SEUIL_TRAIT = 0.05;

export type Genre = 'note' | 'deja_vu' | 'pas_vu' | 'envie';

export interface Reponse {
  id: string;
  genre: Genre;
  etoiles?: Etoiles;
  /** État du titre avant l'action, rendu à `annuler` (connu une fois l'action terminée). */
  avant?: unknown;
}

export interface Serie {
  titres: Titre[];
  /** Toujours égal à `reponses.length`. */
  index: number;
  reponses: Reponse[];
  /** `resume()` pris avant la première réponse. */
  avant: Resume | null;
  debut: number;
  /** Aides sous les 3 boutons discrets : seulement la toute première série de la personne. */
  premiere: boolean;
}

export function demarrer(
  titres: Titre[],
  avant: Resume | null,
  debut: number,
  premiere = false,
): Serie {
  return { titres: titres.slice(0, TAILLE_SERIE), index: 0, reponses: [], avant, debut, premiere };
}

export function terminee(s: Serie): boolean {
  return s.index >= s.titres.length;
}

export function courant(s: Serie): Titre | null {
  return s.titres[s.index] ?? null;
}

/** Enregistre la réponse au titre courant et passe au suivant. */
export function repondre(s: Serie, genre: Genre, etoiles?: Etoiles): Serie {
  const t = courant(s);
  if (!t) return s;
  const r: Reponse = etoiles ? { id: t.id, genre, etoiles } : { id: t.id, genre };
  return { ...s, index: s.index + 1, reponses: [...s.reponses, r] };
}

export function memoriserAvant(s: Serie, id: string, avant: unknown): Serie {
  return { ...s, reponses: s.reponses.map((r) => (r.id === id ? { ...r, avant } : r)) };
}

/** Retire la dernière réponse : le titre revient à l'écran. */
export function annuler(s: Serie): { serie: Serie; reponse: Reponse | null } {
  const reponse = s.reponses[s.reponses.length - 1] ?? null;
  if (!reponse) return { serie: s, reponse: null };
  return {
    serie: { ...s, index: s.index - 1, reponses: s.reponses.slice(0, -1) },
    reponse,
  };
}

export interface Compteurs {
  notes: number;
  deja_vu: number;
  pas_vu: number;
  envie: number;
}

export function compteurs(s: Serie): Compteurs {
  const c: Compteurs = { notes: 0, deja_vu: 0, pas_vu: 0, envie: 0 };
  for (const r of s.reponses) {
    if (r.genre === 'note') c.notes++;
    else c[r.genre]++;
  }
  return c;
}

export const MOTS: { etoiles: Etoiles; mot: string }[] = [
  { etoiles: 4, mot: 'Adoré' },
  { etoiles: 3, mot: 'Bien' },
  { etoiles: 2, mot: 'Bof' },
  { etoiles: 1, mot: 'Rejeté' },
];

export function motDe(etoiles: Etoiles): string {
  return MOTS.find((m) => m.etoiles === etoiles)?.mot ?? '';
}

export function texteReponse(r: Reponse): string {
  if (r.genre === 'note' && r.etoiles) return `Noté : ${motDe(r.etoiles)}.`;
  if (r.genre === 'deja_vu') return 'Déjà vu.';
  if (r.genre === 'pas_vu') return 'Pas vu.';
  return 'Envie de le voir.';
}

export function libelleBouton(n: number): string {
  if (n <= 1) return 'Noter 1 titre de plus';
  return `Noter ${n} titres de plus`;
}

/** Fiabilité en « fois sur 10 », ou null si pas encore mesurable. */
export function foisSur10(f: number | null | undefined): number | null {
  if (f === null || f === undefined || Number.isNaN(f)) return null;
  return Math.max(0, Math.min(10, Math.round(f * 10)));
}

export type Bouge =
  | { sorte: 'plus' | 'moins'; trait: string }
  | { sorte: 'stable' }
  | { sorte: 'merci' };

export interface Comparaison {
  bouge: Bouge;
  fiabiliteAvant: number | null;
  fiabiliteApres: number | null;
}

function poids(traits: Trait[], libelle: string): number {
  return traits.find((t) => t.libelle === libelle)?.poids ?? 0;
}

/** Compare le profil avant et après la série : le trait qui a le plus bougé, ou « se confirme », ou « Merci ». */
export function comparer(
  avant: Resume | null,
  apres: Resume | null,
  reponsesUtiles: number,
): Comparaison {
  const base = {
    fiabiliteAvant: foisSur10(avant?.fiabilite),
    fiabiliteApres: foisSur10(apres?.fiabilite),
  };
  if (reponsesUtiles < 3 || !apres) return { ...base, bouge: { sorte: 'merci' } };
  const av = avant?.traits ?? [];
  const libelles = new Set([...av, ...apres.traits].map((t) => t.libelle));
  let meilleur: { trait: string; delta: number } | null = null;
  for (const l of libelles) {
    const delta = poids(apres.traits, l) - poids(av, l);
    if (!meilleur || Math.abs(delta) > Math.abs(meilleur.delta)) meilleur = { trait: l, delta };
  }
  if (!meilleur || Math.abs(meilleur.delta) < SEUIL_TRAIT)
    return { ...base, bouge: { sorte: 'stable' } };
  return {
    ...base,
    bouge: { sorte: meilleur.delta > 0 ? 'plus' : 'moins', trait: meilleur.trait },
  };
}

export function titreRecompense(c: Comparaison, taille: number): string {
  if (c.bouge.sorte === 'merci') return 'Merci.';
  return taille < TAILLE_SERIE ? 'Merci, tes goûts ont bougé' : 'Tes goûts ont bougé';
}

/** Ligne du trait, avec « qu'avant » (retour du test des maquettes). */
export function ligneTrait(b: Bouge): string {
  if (b.sorte === 'plus') return `Tu aimes un peu plus ${b.trait} qu'avant.`;
  if (b.sorte === 'moins') return `Tu aimes un peu moins ${b.trait} qu'avant.`;
  if (b.sorte === 'stable') return 'Tes goûts se confirment.';
  return 'Tes réponses sont prises en compte.';
}

export function ligneFiabilite(c: Comparaison): string {
  const { fiabiliteAvant: a, fiabiliteApres: b } = c;
  if (b === null) return 'Ton profil se précise.';
  if (a === null || a === b) return `Fiabilité de ton profil : ${b} fois sur 10`;
  return `Fiabilité de ton profil : ${a} → ${b} fois sur 10`;
}
