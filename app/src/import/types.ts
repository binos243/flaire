/* Import d'historique (lot 4, §7) : types et outils communs. Modules purs : aucun réseau, aucun DOM, aucune horloge. */

export type SourceImport = 'netflix' | 'letterboxd' | 'trakt';
export type MediaTmdb = 'movie' | 'tv';

/** Une ligne reconnue dans un fichier, avant rapprochement avec TMDB. */
export interface LigneImport {
  source: SourceImport;
  titre: string;
  annee: number | null;
  /** Film ou série quand la source le dit (Netflix : série si « Saison » dans le titre). */
  media: MediaTmdb | null;
  /** 1 à 4 si la source donne une note, sinon null (le titre sera « Déjà vu » sans note). */
  etoiles: number | null;
  /** Date ISO de dernière vue ou de note, si connue. */
  quand: string | null;
  /** Identifiant TMDB donné par la source (Trakt) : évite toute recherche. */
  tmdbId: number | null;
}

/** Normalisation pour comparer des titres : minuscules, sans accents ni ponctuation. */
export function normaliser(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' et ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Note sur 10 vers étoiles 1 à 4 (mêmes seuils que le serveur : 8, 6, 4). */
export function etoilesDepuisNote10(note: number): number | null {
  if (!Number.isFinite(note) || note < 1 || note > 10) return null;
  if (note >= 8) return 4;
  if (note >= 6) return 3;
  if (note >= 4) return 2;
  return 1;
}

/** Une même œuvre (titre normalisé, année, média) ne sort qu'une fois ; la ligne notée l'emporte, puis la plus récente. */
export function fusionnerLignes(...listes: LigneImport[][]): LigneImport[] {
  const parCle = new Map<string, LigneImport>();
  for (const liste of listes) {
    for (const l of liste) {
      const cle =
        l.tmdbId !== null
          ? `t:${l.media ?? '?'}:${l.tmdbId}`
          : `n:${normaliser(l.titre)}:${l.annee ?? ''}:${l.media ?? ''}`;
      const ancienne = parCle.get(cle);
      if (!ancienne) {
        parCle.set(cle, l);
        continue;
      }
      const meilleure =
        ancienne.etoiles === null && l.etoiles !== null
          ? l
          : l.etoiles === null && ancienne.etoiles !== null
            ? ancienne
            : (l.quand ?? '') > (ancienne.quand ?? '')
              ? l
              : ancienne;
      parCle.set(cle, {
        ...meilleure,
        quand:
          [ancienne.quand, l.quand]
            .filter((q): q is string => !!q)
            .sort()
            .pop() ?? null,
      });
    }
  }
  return [...parCle.values()];
}
