// E-mail de la semaine (lot 5, docs/lot5-parcours-textes.md section 4). Logique pure + appels serveur.
// Consentement : décoché par défaut, écrit seulement par la RPC email_semaine_reglage. Les 3 valeurs sûres : email_semaine_poser.

import { engine as E } from '../../engine/engine';
import type { Carte } from '../../engine/pourtoi';
import { memo, memoriser, plateformesDe } from '../pourtoi/logique';
import { rpc } from '../social/serveur';

export const UNE_JOURNEE = 24 * 60 * 60 * 1000;
export const MAX_TEXTE = 200;

export interface PickEmail {
  titre: string;
  tmdb_id: number;
  media: 'tv' | 'movie';
  pourquoi: string;
  plateforme?: string;
}

export const tronquer = (s: string, max = MAX_TEXTE): string => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
};

/** Envoi au plus une fois par 24 h, seulement si la case est cochée. */
export function envoiVoulu(actif: boolean, dernier: number | null, maintenant: number): boolean {
  if (!actif) return false;
  return (
    dernier === null ||
    !Number.isFinite(dernier) ||
    maintenant - dernier >= UNE_JOURNEE ||
    dernier > maintenant
  );
}

/** Les 3 meilleures valeurs sûres (« sure » du moteur, jamais un piège), de préférence sur ses plateformes. null s'il y en a moins de 3. */
export function choisirPicks(
  cartes: Carte[],
  siennes: string[],
  raison: (c: Carte) => string = (c) => E.explain(c.p, c.t),
): PickEmail[] | null {
  const vus = new Set<string>();
  const sures = cartes.filter((c) => {
    if (!c.p.sure || c.p.trap || !c.t.titre || !c.t.tmdb || vus.has(c.id)) return false;
    if (c.t.tmdb.media !== 'tv' && c.t.tmdb.media !== 'movie') return false;
    if (!Number.isInteger(c.t.tmdb.id) || c.t.tmdb.id < 1) return false;
    vus.add(c.id);
    return true;
  });
  sures.sort((a, b) => +b.surSesPlateformes - +a.surSesPlateformes || b.m - a.m);
  const picks: PickEmail[] = [];
  for (const c of sures) {
    const tm = c.t.tmdb;
    if (!tm || !c.t.titre) continue;
    let pourquoi = '';
    try {
      pourquoi = tronquer(raison(c));
    } catch {
      pourquoi = '';
    }
    if (!pourquoi) continue;
    const plat = plateformesDe(c.t, siennes)[0];
    picks.push({
      titre: tronquer(c.t.titre),
      tmdb_id: tm.id,
      media: tm.media as 'tv' | 'movie',
      pourquoi,
      ...(plat ? { plateforme: tronquer(plat) } : {}),
    });
    if (picks.length === 3) return picks;
  }
  return null;
}

/** Toutes les cartes d'une page Pour toi (carrousel, rangées, voir plus). */
export function cartesDePage(page: {
  carrousel: Carte[];
  rangees: { items: Carte[] }[];
  voirPlus: { items: Carte[] }[];
}): Carte[] {
  return [
    ...page.carrousel,
    ...page.rangees.flatMap((r) => r.items),
    ...page.voirPlus.flatMap((r) => r.items),
  ];
}

// ---------- serveur ----------
let actifLu: { uid: string; v: boolean } | null = null;
const CLE = 'email_semaine_envoi';

export async function lireActif(uid: string): Promise<boolean> {
  if (actifLu?.uid === uid) return actifLu.v;
  try {
    const v = (await rpc<boolean>('email_semaine_etat')) === true;
    actifLu = { uid, v };
    return v;
  } catch {
    return false;
  }
}

export async function reglerActif(uid: string, actif: boolean): Promise<boolean> {
  const v = (await rpc<boolean>('email_semaine_reglage', { p_actif: actif })) === true;
  actifLu = { uid, v };
  if (!v) memoriser(CLE, uid, null);
  return v;
}

/** Appelée quand Pour toi a calculé sa page. Silencieuse : l'e-mail ne casse jamais l'écran. */
export async function proposerValeursSures(
  uid: string | null,
  page: Parameters<typeof cartesDePage>[0],
  siennes: string[],
  maintenant = Date.now(),
): Promise<void> {
  if (!uid) return;
  try {
    const dernier = memo<number | null>(CLE, uid, null);
    if (!envoiVoulu(true, dernier, maintenant)) return; // évite l'appel serveur dans les 24 h
    if (!(await lireActif(uid))) return;
    const picks = choisirPicks(cartesDePage(page), siennes);
    if (!picks) return;
    memoriser(CLE, uid, maintenant); // posé avant l'appel : une erreur ne déclenche pas une rafale
    await rpc('email_semaine_poser', { p_picks: picks });
  } catch {
    /* sans effet visible */
  }
}
