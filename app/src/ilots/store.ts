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
