// État de l'accueil : écrit à chaque toucher (clé flair2_accueil), relu après un rechargement.

import type { ReponseDuel } from '../../engine/duels';
import type { Title } from '../../engine/engine';
import { boite, ecrire, lire } from '../store';

export type EtatPick = 'coeur' | 'vu';
export interface Pick {
  id: string;
  e: EtatPick;
}
export type Format = 'films' | 'series' | 'les deux';
export type Etape = 'grille' | 'revelation' | 'fini';

export interface EtatAccueil {
  v: 1;
  etape: Etape;
  redo: boolean;
  /** Date du premier toucher (durée de l'accueil). */
  debut: number;
  picks: Pick[];
  /** Copie des titres absents du catalogue local (trouvés par la recherche). */
  titres: Record<string, Title>;
  lien: { src: string | null; titre: string | null; id: string | null } | null;
  epoque: number | null;
  format: Format | null;
  plats: string[] | null;
  duels: ReponseDuel[];
  duelsTotal: number | null;
  /** Titres posés en question et réponse « Pas vu ». */
  montres?: string[];
  /** Titres montrés sur « Tes premières recommandations » : ajoutés à la base de la personne. */
  recos?: string[];
  decu: string | null;
  decuPasse: boolean;
  /** Révélation : titres écartés (Déjà vu) et gardés (Envie). */
  vus: string[];
  envies: string[];
  /** Réponses aux duels venues du serveur (autre navigateur), quand les duels eux-mêmes manquent. */
  reponses: Record<string, number> | null;
  garde: 'plus_tard' | null;
  /** E-mail demandé : adresse, instant de l'envoi, type de code attendu. */
  email: { adresse: string; envoye: number; connu: boolean } | null;
  confirme: boolean;
  revoila: boolean;
  lienExpire: boolean;
  uid: string | null;
  /** Événements déjà envoyés une fois. */
  evts: Record<string, boolean>;
}

export function neuf(redo = false): EtatAccueil {
  return {
    v: 1,
    etape: 'grille',
    redo,
    debut: 0,
    picks: [],
    titres: {},
    lien: null,
    epoque: null,
    format: null,
    plats: null,
    duels: [],
    duelsTotal: null,
    decu: null,
    decuPasse: false,
    vus: [],
    envies: [],
    reponses: null,
    garde: null,
    email: null,
    confirme: false,
    revoila: false,
    lienExpire: false,
    uid: null,
    evts: {},
  };
}

const texte = (v: unknown): v is string => typeof v === 'string';
const listeTextes = (v: unknown): v is string[] => Array.isArray(v) && v.every(texte);
/** Vrai si l'état lu sur l'appareil a la bonne forme partout où l'écran s'y fie. */
export function etatValide(e: unknown): e is EtatAccueil {
  if (!e || typeof e !== 'object') return false;
  const x = e as Record<string, unknown>;
  const dans = (v: unknown, l: unknown[]) => v === null || l.indexOf(v) >= 0;
  return (
    x.v === 1 &&
    dans(x.etape, ['grille', 'revelation', 'fini']) &&
    x.etape !== null &&
    Array.isArray(x.picks) &&
    x.picks.every(
      (p) =>
        !!p &&
        typeof p === 'object' &&
        texte((p as Pick).id) &&
        ((p as Pick).e === 'coeur' || (p as Pick).e === 'vu'),
    ) &&
    !!x.titres &&
    typeof x.titres === 'object' &&
    !Array.isArray(x.titres) &&
    (x.plats === null || x.plats === undefined || listeTextes(x.plats)) &&
    listeTextes(x.vus) &&
    listeTextes(x.envies) &&
    Array.isArray(x.duels) &&
    x.duels.every(
      (d) =>
        !!d &&
        typeof d === 'object' &&
        texte((d as { a: unknown }).a) &&
        texte((d as { b: unknown }).b),
    ) &&
    (x.reponses == null ||
      (typeof x.reponses === 'object' &&
        Object.values(x.reponses as object).every((n) => typeof n === 'number'))) &&
    (x.montres == null || listeTextes(x.montres)) &&
    (x.recos == null || listeTextes(x.recos)) &&
    (x.decu === null || texte(x.decu)) &&
    (x.epoque === null || typeof x.epoque === 'number') &&
    dans(x.format, ['films', 'series', 'les deux'])
  );
}
function charger(): EtatAccueil {
  const e = lire<unknown>('accueil', null);
  if (e === null) return neuf();
  if (etatValide(e)) return { ...neuf(), ...e };
  // état abîmé : on repart d'un accueil vide, et on efface ce qui était gardé
  const n = neuf();
  ecrire('accueil', n);
  return n;
}

export const accueil = boite<EtatAccueil>(charger());

export function maj(
  f: Partial<EtatAccueil> | ((e: EtatAccueil) => Partial<EtatAccueil>),
): EtatAccueil {
  const cur = accueil.get();
  const n = { ...cur, ...(typeof f === 'function' ? f(cur) : f) };
  ecrire('accueil', n);
  accueil.set(n);
  return n;
}
export function repartir(redo = false): void {
  const n = neuf(redo);
  ecrire('accueil', n);
  accueil.set(n);
}
/** Relit l'état écrit par un autre onglet ou après un rechargement forcé. */
export function relire(): void {
  accueil.set(charger());
}
