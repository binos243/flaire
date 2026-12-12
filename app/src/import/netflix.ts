/* Netflix : ViewingActivity.csv (colonnes : Profile Name, Start Time, Duration, Attributes, Title,
   Supplemental Video Type, Device Type, Bookmark, Latest Bookmark, Country). Module pur.
   « Série : Saison 2 : Titre de l'épisode » devient un seul titre de série ; le reste est un film.
   Ignorés : bandes-annonces et extraits (Supplemental Video Type rempli), lectures de moins d'une minute
   (aperçus automatiques), profils enfants (par défaut). Dédoublonnage par titre. */

import { lireCsvEnObjets } from './csv';
import { type LigneImport, normaliser } from './types';

export interface OptionsNetflix {
  /** Profils à garder (noms exacts). Absent : tous sauf ceux que reconnaît `exclure`. */
  profils?: string[];
  /** Profils écartés par défaut : les comptes enfants. */
  exclure?: RegExp;
  /** Durée minimale d'une lecture, en secondes (défaut 60). */
  dureeMinSecondes?: number;
}

export interface ResultatNetflix {
  lignes: LigneImport[];
  /** Profils trouvés dans le fichier, avec leur nombre de lignes et s'ils sont gardés. */
  profils: { nom: string; lignes: number; garde: boolean }[];
  ignorees: { bandesAnnonces: number; apercus: number; profilsExclus: number; doublons: number };
  /** Lignes de données lues. */
  total: number;
}

export const PROFILS_ENFANTS = /enfant|kid|junior|child|bébé|bebe/i;

const MARQUEUR_SAISON =
  /^(saison|season|série limitée|serie limitee|limited series|mini[- ]?série|mini[- ]?serie|miniseries|temporada|staffel|stagione|volume|vol\.|part|partie|livre|book|chapitre|chapter|collection)\b/i;
const MARQUEUR_EPISODE = /^(épisode|episode|ép\.|ep\.)\s*\d+/i;

/** Nom de la série si le titre ressemble à « Série : Saison X : Épisode », sinon null (c'est un film). */
export function nomDeSerie(titre: string): string | null {
  const morceaux = titre.split(/\s*:\s+|\s+:\s*/).map((m) => m.trim());
  for (let i = 1; i < morceaux.length; i++) {
    const m = morceaux[i] ?? '';
    if (MARQUEUR_SAISON.test(m) || MARQUEUR_EPISODE.test(m)) {
      const nom = morceaux.slice(0, i).join(' : ').trim();
      return nom === '' ? null : nom;
    }
  }
  return null;
}

function secondes(duree: string): number {
  const m = /^(\d+):(\d{2}):(\d{2})$/.exec(duree.trim());
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : Number.NaN;
}

function iso(debut: string): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/.exec(debut.trim());
  return m ? `${m[1]}T${m[2]}Z` : null;
}

export function parseNetflix(csv: string, options: OptionsNetflix = {}): ResultatNetflix {
  const { lignes: brutes } = lireCsvEnObjets(csv);
  const exclure = options.exclure ?? PROFILS_ENFANTS;
  const dureeMin = options.dureeMinSecondes ?? 60;
  const compte = new Map<string, number>();
  for (const r of brutes) {
    const p = r['profile name'] ?? '';
    compte.set(p, (compte.get(p) ?? 0) + 1);
  }
  const gardeProfil = (p: string): boolean =>
    options.profils ? options.profils.includes(p) : !exclure.test(p);
  const ignorees = { bandesAnnonces: 0, apercus: 0, profilsExclus: 0, doublons: 0 };
  const vus = new Map<string, LigneImport>();
  for (const r of brutes) {
    const titre = (r.title ?? '').trim();
    if (titre === '') continue;
    if (!gardeProfil(r['profile name'] ?? '')) {
      ignorees.profilsExclus++;
      continue;
    }
    if ((r['supplemental video type'] ?? '') !== '') {
      ignorees.bandesAnnonces++;
      continue;
    }
    const s = secondes(r.duration ?? '');
    if (Number.isFinite(s) && s < dureeMin) {
      ignorees.apercus++;
      continue;
    }
    const serie = nomDeSerie(titre);
    const nom = serie ?? titre;
    const media = serie !== null ? 'tv' : 'movie';
    const cle = `${media}:${normaliser(nom)}`;
    const quand = iso(r['start time'] ?? '');
    const ancienne = vus.get(cle);
    if (ancienne) {
      ignorees.doublons++;
      if ((quand ?? '') > (ancienne.quand ?? '')) ancienne.quand = quand;
      continue;
    }
    vus.set(cle, {
      source: 'netflix',
      titre: nom,
      annee: null,
      media,
      etoiles: null,
      quand,
      tmdbId: null,
    });
  }
  return {
    lignes: [...vus.values()],
    profils: [...compte.entries()].map(([nom, lignes]) => ({
      nom,
      lignes,
      garde: gardeProfil(nom),
    })),
    ignorees,
    total: brutes.length,
  };
}
