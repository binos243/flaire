/* Letterboxd : ratings.csv (Date, Name, Year, Letterboxd URI, Rating sur 5) et watched.csv (sans Rating). Module pur.
   Une note devient 1 à 4 étoiles (note sur 5 × 2, mêmes seuils que partout) ; sans note : « Déjà vu » sans note. */

import { lireCsvEnObjets } from './csv';
import { etoilesDepuisNote10, fusionnerLignes, type LigneImport } from './types';

export interface ResultatLetterboxd {
  lignes: LigneImport[];
  /** Fichier reconnu : notes (Rating présent) ou films vus. */
  fichier: 'ratings' | 'watched' | 'inconnu';
  ignorees: number;
}

export function parseLetterboxd(csv: string): ResultatLetterboxd {
  const { colonnes, lignes: brutes } = lireCsvEnObjets(csv);
  if (!colonnes.includes('name'))
    return { lignes: [], fichier: 'inconnu', ignorees: brutes.length };
  const avecNote = colonnes.includes('rating');
  const lignes: LigneImport[] = [];
  let ignorees = 0;
  for (const r of brutes) {
    const titre = (r.name ?? '').trim();
    if (titre === '') {
      ignorees++;
      continue;
    }
    const an = /^\d{4}$/.test(r.year ?? '') ? Number(r.year) : null;
    const note = avecNote && (r.rating ?? '') !== '' ? Number(r.rating) : Number.NaN;
    const etoiles =
      Number.isFinite(note) && note >= 0.5 && note <= 5 ? etoilesDepuisNote10(note * 2) : null;
    const jour = /^\d{4}-\d{2}-\d{2}$/.test(r.date ?? '') ? `${r.date}T00:00:00Z` : null;
    lignes.push({
      source: 'letterboxd',
      titre,
      annee: an,
      media: 'movie',
      etoiles,
      quand: jour,
      tmdbId: null,
    });
  }
  return { lignes: fusionnerLignes(lignes), fichier: avecNote ? 'ratings' : 'watched', ignorees };
}

/** Réunit ratings.csv et watched.csv : un film noté garde ses étoiles. */
export function fusionnerLetterboxd(...resultats: ResultatLetterboxd[]): LigneImport[] {
  return fusionnerLignes(...resultats.map((r) => r.lignes));
}
