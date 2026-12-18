// Contrat entre l'ancien code et l'îlot Noter (docs/lot1-plan.md, section 7) : seul canal vers `window.Flair.actions`.
export type Statut = 'deja_vu' | 'passe' | 'a_voir';
/** Statuts du lot 3, posés par les actions dédiées (jamais par `marquer`). */
export type StatutLot3 = 'je_regarde' | 'pas_pour_moi';
export type Etoiles = 1 | 2 | 3 | 4;

export interface Titre {
  id: string;
  titre: string;
  annee?: number | null;
  type?: 'film' | 'serie' | string;
  /** URL complète de l'affiche (TMDB), ou absente. */
  poster?: string | null;
  /** Plateformes où le voir (noms connus de `LogoPlateforme`). */
  plateformes?: string[];
  /** Vrai si le titre est un « Déjà vu » sans note. */
  dejaVu?: boolean;
}

export interface Trait {
  libelle: string;
  poids: number;
}

export interface Resume {
  notes: number;
  /** 0 à 1 ; null tant que moins de 10 prédictions sont vérifiées. */
  fiabilite: number | null;
  /** Les 3 traits les plus forts. */
  traits: Trait[];
}

/** Copie de l'état d'un titre prise avant l'action ; opaque pour l'îlot, rendue telle quelle à `annuler`. */
export type Avant = unknown;

export interface OptionsJeRegarde {
  origine?: string;
  /** Zone de l'écran pour la mesure (`carrousel`, `rangee`, `fiche`…). */
  zone?: string;
  rang?: number;
  aDeux?: boolean;
}

export interface FlairActions {
  fileNoter(n: number): Promise<Titre[]>;
  noter(id: string, etoiles: Etoiles, origine: string): Promise<Avant | undefined>;
  /** Les raisons données après une note : corrigent l'ADN du titre et pèsent sur ses voisins. */
  raisons(id: string, raisons: string[]): Promise<void>;
  marquer(id: string, statut: Statut, origine: string): Promise<Avant | undefined>;
  annuler(id: string, avant: Avant): Promise<unknown>;
  resume(): Resume | Promise<Resume>;
  /** Modèle de la personne (opaque pour les îlots : le passer aux fonctions de `engine/*`), ou null. */
  modele(): unknown | null;
  jeRegarde(id: string, o?: OptionsJeRegarde): Promise<Avant | undefined>;
  pasPourMoi(id: string, origine?: string): Promise<Avant | undefined>;
  trier(
    ids: string[],
    statut?: 'deja_vu' | 'pas_pour_moi',
  ): Promise<{ id: string; avant: Avant }[]>;
  reporter(id: string): Promise<unknown>;
  pasRegarde(id: string): Promise<Avant | undefined>;
  arrete(id: string): Promise<Avant | undefined>;
  decouvrir(o?: { focus?: string; depuisMois?: number }): Promise<unknown[]>;
  /** Remplit les voisins TMDB des titres notés et des candidats (jamais pendant une découverte) ; rend le nombre de titres remplis. */
  remplirVoisins?(): Promise<number>;
  choisirPlateformes(liste: string[]): Promise<boolean>;
  relire(): Promise<number>;
  /** Note prévue figée du titre (sur 10), lue après la note ; null sans prévision. */
  prevision(id: string): number | null | Promise<number | null>;
  /** Le titre tel que l'affichent les feuilles (affiche, titre, année), ou null s'il est inconnu. */
  titre(id: string): Titre | null;
  /**
   * « Déjà vu » partout : ouvre la feuille de note. `origine` est l'écran d'où l'on vient (`pour_toi`, `ma_liste`…).
   * `'note'` : noté ; `'vu'` : « Je ne sais plus » (Déjà vu sans note) ; `'annule'` : rien n'a changé.
   */
  vuNoter(id: string, origine: string): Promise<'note' | 'vu' | 'annule'>;
  /**
   * Point d'entrée unique de l'e-mail : ouvre « Garde tes résultats » en feuille. `raison` : l'écran d'où l'on vient
   * (`noter`, `pour_toi`, `ensemble`, `profil`…). Rend vrai quand le compte a son e-mail (tout se débloque sans recharger).
   */
  garder?(raison: string): Promise<boolean>;
  /** Vrai si le compte connecté est l'administrateur (boutons du Profil). */
  estAdmin?(): boolean;
  /** Déconnecte le compte et vide les clés locales de la session. */
  deconnecter?(): void;
}

interface FlairGlobal {
  actions?: FlairActions;
  mesure?: { ev?: (nom: string, props?: Record<string, unknown>) => void };
}

function flair(): FlairGlobal {
  return ((window as unknown as { Flair?: FlairGlobal }).Flair ?? {}) as FlairGlobal;
}

export function actions(): FlairActions | null {
  return flair().actions ?? null;
}

/** Événement de mesure : jamais de donnée personnelle dans les propriétés. */
export function mesure(nom: string, props?: Record<string, unknown>): void {
  try {
    flair().mesure?.ev?.(nom, props);
  } catch {
    /* la mesure ne casse jamais l'appli */
  }
}
