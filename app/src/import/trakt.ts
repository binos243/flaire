/* Trakt : export JSON de l'historique (watched / history) et des notes (ratings, de 1 à 10). Module pur.
   Films et séries seulement (les épisodes d'une série comptent pour la série ; saisons et épisodes notés sont
   ignorés). L'identifiant TMDB fourni par Trakt évite toute recherche. */

import { etoilesDepuisNote10, fusionnerLignes, type LigneImport, type MediaTmdb } from './types';

export interface ResultatTrakt {
  lignes: LigneImport[];
  ignorees: number;
}

interface Fiche {
  title?: unknown;
  year?: unknown;
  ids?: { tmdb?: unknown };
}

function objet(v: unknown): Record<string, unknown> | null {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

function ligneDe(
  fiche: unknown,
  media: MediaTmdb,
  etoiles: number | null,
  quand: unknown,
): LigneImport | null {
  const f = objet(fiche) as Fiche | null;
  if (!f || typeof f.title !== 'string' || f.title.trim() === '') return null;
  const tmdb = f.ids?.tmdb;
  return {
    source: 'trakt',
    titre: f.title.trim(),
    annee: typeof f.year === 'number' && f.year > 1800 ? f.year : null,
    media,
    etoiles,
    quand: typeof quand === 'string' && quand !== '' ? quand : null,
    tmdbId: typeof tmdb === 'number' && tmdb > 0 ? tmdb : null,
  };
}

/** Accepte un tableau (historique ou notes) ou un objet { history, ratings, watched }. */
export function parseTrakt(json: unknown): ResultatTrakt {
  const racine = objet(json);
  const entrees: unknown[] = Array.isArray(json)
    ? json
    : racine
      ? ['history', 'watched', 'ratings'].flatMap((k) =>
          Array.isArray(racine[k]) ? (racine[k] as unknown[]) : [],
        )
      : [];
  const lignes: LigneImport[] = [];
  let ignorees = 0;
  for (const e of entrees) {
    const o = objet(e);
    if (!o) {
      ignorees++;
      continue;
    }
    const note = typeof o.rating === 'number' ? etoilesDepuisNote10(o.rating) : null;
    const quand = o.rated_at ?? o.watched_at ?? o.last_watched_at;
    const type = typeof o.type === 'string' ? o.type : o.movie ? 'movie' : o.show ? 'show' : '';
    let l: LigneImport | null = null;
    if (type === 'movie') l = ligneDe(o.movie, 'movie', note, quand);
    else if (type === 'show' || type === 'episode') {
      // Un épisode vu ou une série notée donnent la série ; une saison ou un épisode noté n'est pas une note de série.
      const noteSerie = type === 'show' ? note : null;
      l = ligneDe(o.show, 'tv', noteSerie, quand);
    }
    if (l) lignes.push(l);
    else ignorees++;
  }
  return { lignes: fusionnerLignes(lignes), ignorees };
}
