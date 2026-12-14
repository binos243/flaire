// État partagé des îlots Preact. Il vit hors des composants pour survivre aux re-rendus de l'ancien code.
// Toute clé locale commence par `flair2_` (la prévisualisation partage le domaine avec le site en ligne).
export const PREFIXE_CLE = 'flair2_';

export function cle(nom: string): string {
  return `${PREFIXE_CLE}${nom}`;
}

export function lire<T>(nom: string, defaut: T): T {
  try {
    const v = localStorage.getItem(cle(nom));
    return v === null ? defaut : (JSON.parse(v) as T);
  } catch {
    return defaut;
  }
}

export function ecrire(nom: string, valeur: unknown): void {
  try {
    localStorage.setItem(cle(nom), JSON.stringify(valeur));
  } catch {
    /* navigation privée : on garde l'état en mémoire seulement */
  }
}

/** Petite boîte d'état observable : l'ancien code ouvre une bulle, l'îlot l'affiche. */
export type Ecouteur<T> = (v: T) => void;
export function boite<T>(initial: T) {
  let v = initial;
  const ecouteurs = new Set<Ecouteur<T>>();
  return {
    get: () => v,
    set(n: T) {
      v = n;
      for (const e of ecouteurs) e(v);
    },
    ecouter(e: Ecouteur<T>) {
      ecouteurs.add(e);
      return () => ecouteurs.delete(e);
    },
  };
}

/** Bulle « Valeur sûre » ouverte (identifiant du titre), ou null. */
export const bulleValeurSure = boite<{ titreId: string; ecran: string } | null>(null);
/** Série Noter en cours : survit aux re-rendus de l'ancien code. */
export const serieNoter = boite<{ ids: string[]; index: number; debut: number } | null>(null);

// ---- Visite guidée et bandeau de vérification (lot 2, F2) ----
import { DEBUT, type EtatVisite, lireEtat, type UtilisateurAuth } from './visite/logique';

/** Identifiant du compte connecté (ou anonyme), pour les clés propres à chaque compte ; null tant qu'il est inconnu. */
export function idCompte(): string | null {
  const w = window as unknown as {
    Flair?: { data?: { state?: { compte?: { userId?: string | null } } } };
  };
  return w.Flair?.data?.state?.compte?.userId || null;
}

const cleVisite = (uid: string): string => `visite:${uid}`;

/** État de la visite du compte courant, relu depuis l'appareil. */
// Une fois par appareil : après la première visite, aucun autre compte ni nouvelle connexion ne la relance.
const CLE_VISITE_APPAREIL = 'visite:appareil';
export function chargerVisite(uid: string | null): EtatVisite {
  if (!uid) return { ...DEBUT };
  const brut = lire<unknown>(cleVisite(uid), null);
  if (brut === null && lire<unknown>(CLE_VISITE_APPAREIL, null) !== null)
    return { ...DEBUT, finie: true };
  return lireEtat(brut);
}
export function gardeVisite(uid: string, e: EtatVisite): void {
  ecrire(cleVisite(uid), e);
  ecrire(CLE_VISITE_APPAREIL, 1);
}
/** Vrai si une visite a déjà été commencée ou finie pour ce compte (une clé existe). */
export function visiteConnue(uid: string): boolean {
  return (
    lire<unknown>(cleVisite(uid), null) !== null ||
    lire<unknown>(CLE_VISITE_APPAREIL, null) !== null
  );
}

/** Visite en cours : `uid` du compte et état. null tant qu'elle n'a pas démarré. */
export const visite = boite<{ uid: string; etat: EtatVisite } | null>(null);
/** Dernier utilisateur Auth lu (bandeau de vérification) ; null = pas de compte ou lecture impossible. */
export const utilisateurAuth = boite<UtilisateurAuth | null>(null);

// ---- Lot 3 : contrat avec l'ancien code ----
/** Compteur de changements de données : l'ancien code l'incrémente (`Flair.ilots.rafraichir`), les îlots montés le lisent. */
export const donnees = boite<number>(0);
