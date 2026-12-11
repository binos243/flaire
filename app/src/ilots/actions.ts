// Contrat entre l'ancien code et l'îlot Noter (docs/lot1-plan.md, section 7) : seul canal vers `window.Flair.actions`.
export type Statut = 'deja_vu' | 'passe' | 'a_voir';
export type Etoiles = 1 | 2 | 3 | 4;

export interface Titre {
  id: string;
  titre: string;
  annee?: number | null;
  type?: 'film' | 'serie' | string;
  /** URL complète de l'affiche (TMDB), ou absente. */
  poster?: string | null;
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

export interface FlairActions {
  fileNoter(n: number): Titre[] | Promise<Titre[]>;
  noter(id: string, etoiles: Etoiles, origine: string): Promise<Avant | undefined>;
  marquer(id: string, statut: Statut, origine: string): Promise<Avant | undefined>;
  annuler(id: string, avant: Avant): Promise<unknown>;
  resume(): Resume | Promise<Resume>;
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
