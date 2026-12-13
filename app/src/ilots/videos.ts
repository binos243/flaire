// Choix de la bande-annonce (fonction pure, testée).
export interface VideoTmdb {
  key?: string;
  site?: string;
  type?: string;
  iso_639_1?: string | null;
  official?: boolean;
}
export type LegendeVideo = 'native' | 'vo' | 'en';
export interface ChoixVideo {
  cle: string;
  langue: string;
  type: 'Trailer' | 'Teaser';
  legende: LegendeVideo;
}

/** Langue du navigateur sur deux lettres (« fr-FR » devient « fr »). */
export function langueNavigateur(l: string | undefined | null): string {
  return String(l || 'fr')
    .slice(0, 2)
    .toLowerCase();
}

/**
 * Trailer YouTube dans la langue du navigateur, sinon la langue originale, sinon l'anglais ;
 * puis, si aucun Trailer, un Teaser selon le même ordre. `null` si rien.
 */
export function choisirVideo(
  videos: VideoTmdb[] | null | undefined,
  langueNav: string,
  langueOriginale: string,
): ChoixVideo | null {
  const nav = langueNavigateur(langueNav);
  const vo = String(langueOriginale || '')
    .slice(0, 2)
    .toLowerCase();
  const ordre = [nav, vo, 'en'].filter((l, i, a) => l && a.indexOf(l) === i);
  const ok = (videos || []).filter(
    (v) => v && v.site === 'YouTube' && typeof v.key === 'string' && /^[\w-]{6,20}$/.test(v.key),
  );
  for (const type of ['Trailer', 'Teaser'] as const) {
    for (const l of ordre) {
      const cands = ok.filter(
        (v) => v.type === type && String(v.iso_639_1 || '').toLowerCase() === l,
      );
      const v = cands.find((c) => c.official) ?? cands[0];
      if (v?.key) {
        return {
          cle: v.key,
          langue: l,
          type,
          legende: l === nav ? 'native' : l === 'en' ? 'en' : 'vo',
        };
      }
    }
  }
  return null;
}

export function urlIntegration(cle: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(cle)}?autoplay=1&rel=0&playsinline=1`;
}
export function urlYoutube(cle: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(cle)}`;
}

/** Appelle `arreter` quand on quitte : changement de route ou page en arrière-plan. Renvoie le désabonnement. */
export function surveillerDepart(
  fen: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>,
  doc: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> & { hidden?: boolean },
  arreter: () => void,
): () => void {
  const vis = () => {
    if (doc.hidden) arreter();
  };
  fen.addEventListener('hashchange', arreter);
  fen.addEventListener('pagehide', arreter);
  doc.addEventListener('visibilitychange', vis);
  return () => {
    fen.removeEventListener('hashchange', arreter);
    fen.removeEventListener('pagehide', arreter);
    doc.removeEventListener('visibilitychange', vis);
  };
}
