// Logique pure du parcours Noter (sans DOM) : enchaînement de la série, annulation, « Tes goûts ont bougé ».
import type { Etoiles, Resume, Titre, Trait } from '../actions';
import { etaitJuste, fr1 } from '../vu/logique';

export const TAILLE_SERIE = 10;
/** Sans e-mail (compte anonyme) : seuls les 5 premiers titres de la liste sont ouverts. */
export const OUVERTS_ANONYME = 5;
/** Écart de poids (sur l'échelle des traits) en dessous duquel les goûts sont dits « confirmés ». */
export const SEUIL_TRAIT = 0.05;

export type Genre = 'note' | 'deja_vu' | 'pas_vu' | 'envie';

export interface Reponse {
  id: string;
  genre: Genre;
  etoiles?: Etoiles;
  /** État du titre avant l'action, rendu à `annuler` (connu une fois l'action terminée). */
  avant?: unknown;
  /** Note prévue figée avant la note (sur 10), connue une fois la note écrite ; null sans prévision. */
  prevu?: number | null;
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

/** Nombre de titres ouverts : tous, ou les 5 premiers sans e-mail. */
export function nbOuverts(s: Serie, anonyme: boolean): number {
  return anonyme ? Math.min(OUVERTS_ANONYME, s.titres.length) : s.titres.length;
}

/** Série finie : tous les titres ouverts ont une réponse (sans e-mail : les 5 premiers). */
export function terminee(s: Serie, anonyme = false): boolean {
  return s.titres.slice(0, nbOuverts(s, anonyme)).every((t) => reponseDe(s, t.id));
}

export function reponseDe(s: Serie, id: string): Reponse | null {
  return s.reponses.find((r) => r.id === id) ?? null;
}

/** Premier titre sans réponse, ou null. */
export function courant(s: Serie): Titre | null {
  return s.titres.find((t) => !reponseDe(s, t.id)) ?? null;
}

/** Enregistre la réponse à un titre de la liste (dans n'importe quel ordre). */
export function repondreA(s: Serie, id: string, genre: Genre, etoiles?: Etoiles): Serie {
  if (!s.titres.some((t) => t.id === id) || reponseDe(s, id)) return s;
  const r: Reponse = etoiles ? { id, genre, etoiles } : { id, genre };
  return { ...s, index: s.reponses.length + 1, reponses: [...s.reponses, r] };
}

/** Enregistre la réponse au premier titre sans réponse. */
export function repondre(s: Serie, genre: Genre, etoiles?: Etoiles): Serie {
  const t = courant(s);
  return t ? repondreA(s, t.id, genre, etoiles) : s;
}

export function memoriserAvant(s: Serie, id: string, avant: unknown, prevu?: number | null): Serie {
  return {
    ...s,
    reponses: s.reponses.map((r) =>
      r.id === id ? { ...r, avant, ...(prevu === undefined ? {} : { prevu }) } : r,
    ),
  };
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
  { etoiles: 1, mot: 'Pas aimé' },
];

export function motDe(etoiles: Etoiles): string {
  return MOTS.find((m) => m.etoiles === etoiles)?.mot ?? '';
}

export function texteReponse(r: Reponse): string {
  if (r.genre === 'note' && r.etoiles) return `Noté : ${motDe(r.etoiles)}.`;
  if (r.genre === 'deja_vu') return 'Vu, je ne sais plus.';
  if (r.genre === 'pas_vu') return 'Pas vu.';
  return 'Gardé dans À voir.';
}

/** Ce que la ligne garde après la réponse : « Adoré · On avait prévu 8,4 : vu juste ». */
export function ligneReponse(r: Reponse): string {
  if (r.genre === 'deja_vu') return 'Vu, je ne sais plus';
  if (r.genre === 'pas_vu') return 'Pas vu';
  if (r.genre === 'envie') return 'À voir';
  const mot = r.etoiles ? motDe(r.etoiles) : '';
  if (!r.etoiles || r.prevu === null || r.prevu === undefined) return mot;
  // prévision loin de la note : on le dit, et on ajuste (audit 2.6)
  return etaitJuste(r.prevu, r.etoiles)
    ? `${mot} · On avait prévu ${fr1(r.prevu)} : vu juste`
    : `${mot} · On avait prévu ${fr1(r.prevu)} : on ajuste`;
}

/** Titre du bloc de la liste : « N titres notés ». */
export function libelleCompteur(n: number): string {
  return n <= 1 ? `${n} titre noté` : `${n} titres notés`;
}

/** Bloc d'appel à l'e-mail sous les titres floutés. */
export function titreVerrou(n: number): string {
  return n === 1 ? '1 titre de plus à noter' : `${n} titres de plus à noter`;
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

const GOUT_NOM: Readonly<Record<string, string>> = {
  'Énigme ou jeu à règles': 'les énigmes et les jeux à règles',
  'Le plus malin de la pièce': 'les histoires où le plus malin gagne',
  "L'emprise": 'les histoires d’emprise',
  "L'emprise en film": 'les films d’emprise',
  'Comédie chaleureuse': 'les comédies chaleureuses',
  'Adolescence et surnaturel': 'le surnaturel chez les ados',
  "Grand spectacle d'action": 'le grand spectacle d’action',
  'Satire ou ironie': 'l’ironie et la satire',
  'Une affaire par épisode': 'les affaires résolues en un épisode',
  'Ça traîne': 'les histoires qui traînent',
  'Énigme dévoilée trop tôt': 'les mystères révélés trop tôt',
  'Un retournement par épisode': 'un retournement à chaque épisode',
  'Enquête réaliste à retournement': 'les enquêtes réalistes avec une chute',
  'Histoire bouclée': 'les histoires qui ont une vraie fin',
  'Format série': 'les séries',
  'Au moins un moteur': 'les histoires qui avancent',
  'Un tueur présent': 'les histoires de tueur',
  "Pas d'énigme au centre": 'les histoires sans énigme',
  'Personne ne gagne par la ruse': 'les histoires sans coup de malin',
  "Pas d'emprise": 'les histoires sans emprise',
  "Pas d'emprise en film": 'les films sans emprise',
  'Pas de comédie chaleureuse': 'les histoires moins drôles',
  'Pas de surnaturel adolescent': 'les histoires sans surnaturel',
  "Pas de grand spectacle d'action": 'les histoires calmes',
  'Pas de satire': 'les histoires sans ironie',
  'Pas une affaire par épisode': 'les histoires qui durent toute la saison',
  'Ne traîne pas': 'les histoires qui vont droit au but',
  "L'énigme tient jusqu'au bout": 'les mystères gardés jusqu’à la fin',
  'Peu de retournements': 'les histoires sans coup de théâtre',
  "Plus qu'une simple enquête": 'les histoires qui vont plus loin qu’une enquête',
  'Pas de vraie fin': 'les histoires sans vraie fin',
  'Format film': 'les films',
  'Aucun moteur': 'les histoires sans fil conducteur',
  'Aucun tueur': 'les histoires sans tueur',
};

/** Ligne du trait, avec « qu'avant » : le trait est dit en français courant, jamais avec son libellé technique. */
export function ligneTrait(b: Bouge): string {
  if (b.sorte === 'stable') return 'Tes goûts se confirment.';
  if (b.sorte === 'plus' || b.sorte === 'moins') {
    const nom = GOUT_NOM[b.trait] ?? (/^[a-zà-ÿ]/.test(b.trait) ? b.trait : '');
    if (!nom) return 'Tes goûts ont un peu bougé.';
    return `Tu aimes un peu ${b.sorte === 'plus' ? 'plus' : 'moins'} ${nom} qu’avant.`;
  }
  return 'Tes réponses sont prises en compte.';
}

export function ligneFiabilite(c: Comparaison): string {
  const { fiabiliteAvant: a, fiabiliteApres: b } = c;
  if (b === null) return 'Ton profil se précise.';
  if (a === null || a === b) return `Fiabilité de ton profil : ${b} fois sur 10`;
  return `Fiabilité de ton profil : ${a} → ${b} fois sur 10`;
}
