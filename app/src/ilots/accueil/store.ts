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

function charger(): EtatAccueil {
  const e = lire<EtatAccueil | null>('accueil', null);
  return e && e.v === 1 ? { ...neuf(), ...e } : neuf();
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
