// Lecture stricte des liens de vidéo : ?src=tt-v12&titre=tv-1396. Tout ce qui est douteux est ignoré en silence.
export interface LienPremier {
  src: string | null;
  titre: string | null;
}

const SRC = /^[a-z0-9][a-z0-9_-]{0,31}$/i;
const TITRE = /^(movie|tv)-\d{1,9}$/;
const MAX = 512;

export function lireLien(recherche: string | null | undefined): LienPremier {
  const vide: LienPremier = { src: null, titre: null };
  if (typeof recherche !== 'string' || recherche.length > MAX) return vide;
  let p: URLSearchParams;
  try {
    p = new URLSearchParams(recherche);
  } catch {
    return vide;
  }
  const src = p.getAll('src');
  const titre = p.getAll('titre');
  const s0 = src.length === 1 ? (src[0] ?? '') : '';
  const t0 = titre.length === 1 ? (titre[0] ?? '') : '';
  return { src: SRC.test(s0) ? s0.toLowerCase() : null, titre: TITRE.test(t0) ? t0 : null };
}

/** Décompose « tv-1396 » en type et identifiant TMDB. */
export function titreLien(t: string | null): { type: 'movie' | 'tv'; id: number } | null {
  if (!t || !TITRE.test(t)) return null;
  const [type, id] = t.split('-');
  return { type: type as 'movie' | 'tv', id: Number(id) };
}
