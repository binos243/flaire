// Accueil : calculs sans écran (pool, recherche locale, jauge, révélation, phrase de profil, code de reprise).
import { AMBIANCES, type ReponseDuel, reponsesDuels } from '../../engine/duels';
import { engine as E, type Title } from '../../engine/engine';
import { L, type ReponsesReprise } from './legacy';
import type { EtatAccueil, Format, Pick } from './store';

/* ---------- pool et titres ---------- */
let POOL: Title[] | null = null;
let PAR_ID: Record<string, Title> = {};
export function pool(): Title[] {
  if (POOL) return POOL;
  POOL = L().demoPool?.() ?? [];
  PAR_ID = {};
  for (const t of POOL) PAR_ID[t.id] = t;
  return POOL;
}
export function titreParId(id: string, e: EtatAccueil): Title | null {
  pool();
  return PAR_ID[id] ?? L().libraryTitle?.(id) ?? e.titres[id] ?? null;
}
export function cleTmdb(t: Title): string | null {
  return t.tmdb?.id ? `${t.tmdb.media}-${t.tmdb.id}` : null;
}
export function parTmdb(media: string, id: number): Title | null {
  return pool().find((t) => t.tmdb && t.tmdb.media === media && t.tmdb.id === id) ?? null;
}
/** Les titres de la grille : la bibliothèque du questionnaire d'origine, dans son ordre. */
export function titresGrille(max = 18): Title[] {
  pool();
  const out: Title[] = [];
  for (const id of L().ONBOARD ?? []) {
    const t = PAR_ID[id] ?? L().libraryTitle?.(id);
    if (t) out.push(t);
    if (out.length >= max) break;
  }
  return out;
}
export function rechercheLocale(q: string): Title[] {
  const n = E.norm(q);
  if (n.length < 1) return [];
  const poids = (t: Title) => (t.votes || 0) + (t.notoriete || 0) * 1e5;
  const res = pool()
    .map((t) => ({ t, a: E.norm(t.titre), b: E.norm(t.original || '') }))
    .filter((x) => x.a.indexOf(n) >= 0 || x.b.indexOf(n) >= 0);
  const debut = (x: { a: string; b: string }) =>
    x.a.indexOf(n) === 0 || x.b.indexOf(n) === 0 ? 1 : 0;
  res.sort((p, q2) => debut(q2) - debut(p) || poids(q2.t) - poids(p.t));
  return res.slice(0, 12).map((x) => x.t);
}

/* ---------- états ---------- */
export const coeurs = (e: EtatAccueil): Pick[] => e.picks.filter((p) => p.e === 'coeur');
export const etatDe = (e: EtatAccueil, id: string): 'coeur' | 'vu' | null =>
  e.picks.find((p) => p.id === id)?.e ?? null;
export function reponsesDe(e: EtatAccueil): Record<string, number> {
  return e.duels.length ? reponsesDuels(e.duels) : (e.reponses ?? {});
}
export function duelsFinis(e: EtatAccueil): boolean {
  return !!e.duelsTotal && e.duels.length >= e.duelsTotal;
}

/* ---------- jauge « Justesse de ton profil » ---------- */
export const PALIERS = [
  'On ne te connaît pas encore',
  'On te découvre',
  'Premier aperçu',
  'Ça se précise',
  'Plutôt juste',
  'On te connaît bien',
];
export function palier(e: EtatAccueil): number {
  const n = coeurs(e).length;
  if (duelsFinis(e) && (e.decu || e.decuPasse)) return 5;
  if (duelsFinis(e)) return 4;
  if (n >= 3 && (e.epoque != null || e.format != null || e.plats != null || e.duels.length > 0))
    return 3;
  if (n >= 3) return 2;
  return n >= 1 ? 1 : 0;
}
export function libelleBouton(n: number): string {
  if (n >= 3) return 'Voir mes recommandations';
  return n === 2 ? 'Encore 1 coup de cœur' : `Encore ${3 - n} coups de cœur`;
}

/* ---------- mots de la phrase de profil ---------- */
const MOTS: Record<string, string> = {
  eni: 'les énigmes',
  ruse: 'la ruse',
  emp: 'le suspense',
  com: 'la comédie',
  ado: 'le surnaturel',
  act: 'l’action',
  sat: 'l’humour noir',
  proc: 'les enquêtes',
  lent: 'les histoires lentes',
  ryt: 'les retournements',
  real: 'les twists',
  fin: 'les vraies fins',
};
const MOTS_FUIR: Record<string, string> = { lent: 'les histoires trop lentes' };
const mot = (k: string, fuir = false) => (fuir && MOTS_FUIR[k]) || MOTS[k] || '';

function goutsPositifs(e: EtatAccueil, picks: Title[]): string[] {
  const r = reponsesDe(e);
  const aimes = Object.keys(r)
    .filter((k) => (r[k] ?? 0) > 0 && MOTS[k])
    .sort((a, b) => (r[b] ?? 0) - (r[a] ?? 0) || (a < b ? -1 : 1));
  if (aimes.length) return aimes;
  const somme: Record<string, number> = {};
  for (const a of AMBIANCES) somme[a.k] = picks.reduce((s, t) => s + E.tv(t, a.k), 0);
  return AMBIANCES.map((a) => a.k)
    .filter((k) => (somme[k] ?? 0) > 0)
    .sort((a, b) => (somme[b] ?? 0) - (somme[a] ?? 0) || (a < b ? -1 : 1));
}
const adjectif = (f: Format | null, rec: boolean) =>
  rec ? (f === 'series' ? 'récentes' : 'récents') : '';
export function phraseProfil(e: EtatAccueil, picks: Title[]): string[] {
  const out: string[] = [];
  const pos = goutsPositifs(e, picks)
    .slice(0, 2)
    .map((k) => mot(k));
  let l1 =
    pos.length === 2 ? `Tu aimes ${pos[0]} et ${pos[1]}.` : pos.length ? `Tu aimes ${pos[0]}.` : '';
  if (l1.length > 38 && pos.length === 2) l1 = `Tu aimes ${pos[0]}.`;
  const r = reponsesDe(e);
  const fuis = Object.keys(r)
    .filter((k) => (r[k] ?? 0) < 0 && MOTS[k])
    .sort((a, b) => (r[a] ?? 0) - (r[b] ?? 0) || (a < b ? -1 : 1));
  const l2 = fuis.length ? `Tu fuis ${mot(fuis[0] as string, true)}.` : '';
  let l3 = '';
  if (e.format != null || e.epoque != null) {
    const f = e.format ?? 'les deux';
    const nom = f === 'films' ? 'des films' : f === 'series' ? 'des séries' : 'des films et séries';
    const ep = e.epoque ?? 2010;
    const quand =
      ep === 2015 ? adjectif(f, true) : ep === 0 ? 'de toutes les époques' : `depuis ${ep}`;
    l3 = `Tu regardes surtout ${nom}, ${quand}.`;
  }
  if (!l1 && !l2 && !l3) return ['Voilà un premier aperçu de tes goûts.'];
  if (l1) out.push(l1);
  out.push(l2 || 'Ce que tu fuis, on le saura mieux avec tes notes.');
  out.push(l3 || 'Dis-nous tes abonnements pour affiner.');
  return out;
}

/* ---------- révélation ---------- */
export interface Carte {
  t: Title;
  m: number;
  raison: string | null;
  hors: boolean;
}
export const fr1 = (m: number): string => (Math.round(m * 10) / 10).toFixed(1).replace('.', ',');
const surSesPlats = (t: Title, plats: string[]) =>
  (t.plateformes ?? []).some((p) => plats.indexOf(p) >= 0);

function raisonDe(
  e: EtatAccueil,
  t: Title,
  near: string | undefined,
  picks: Title[],
): string | null {
  const noms = picks.map((p) => p.titre);
  if (near && noms.indexOf(near) >= 0) {
    const r = `Comme ${near}, que tu as aimé.`;
    return r.length <= 38 ? r : 'Dans l’esprit de ton premier choix.';
  }
  const r = reponsesDe(e);
  const k = Object.keys(r).find((x) => (r[x] ?? 0) > 0 && MOTS[x] && E.tv(t, x) >= 2);
  if (k) {
    const s = `Tu as choisi ${mot(k)} : le voilà.`;
    if (s.length <= 38) return s;
  }
  if (coeurs(e).length >= 15 && (t.notoriete ?? 3) <= 1) return 'Moins connu, mais fait pour toi.';
  if (near) return 'Dans l’esprit de ton premier choix.';
  return null;
}

/** Les cartes, dans l'ordre. Sans l'option priors : la révélation garde le point de départ neutre. */
export function revelation(e: EtatAccueil): { cartes: Carte[]; picks: Title[] } {
  pool();
  const picks = coeurs(e)
    .map((p) => titreParId(p.id, e))
    .filter((t): t is Title => !!t && !!t.t);
  const exclus: Record<string, boolean> = {};
  const marque = (id: string | null) => {
    const t = id ? titreParId(id, e) : null;
    if (!t) return;
    exclus[t.id] = true;
    const c = cleTmdb(t);
    if (c) exclus[c] = true;
  };
  for (const p of e.picks) marque(p.id);
  marque(e.decu);
  const fmt = e.format;
  const dansFormat = (t: Title) =>
    !fmt || fmt === 'les deux' || (fmt === 'films') === (t.type !== 'serie');
  const base = pool().filter(
    (t) => !exclus[t.id] && !(t.tmdb && exclus[`${t.tmdb.media}-${t.tmdb.id}`]),
  );
  let candidats = base.filter(dansFormat);
  if (candidats.length < 12) candidats = base;
  const minYear = e.epoque == null ? 2010 : e.epoque;
  const ecartes = new Set(e.vus);
  const items = E.demo(picks, candidats, { n: 12, minYear }).items.filter(
    (x) => !ecartes.has(x.t.id),
  );
  const plats = e.plats ?? [];
  const tries = plats.length
    ? [
        ...items.filter((x) => surSesPlats(x.t, plats)),
        ...items.filter((x) => !surSesPlats(x.t, plats)),
      ]
    : items;
  const cartes = tries.map((x) => ({
    t: x.t,
    m: x.p.m,
    raison: raisonDe(e, x.t, x.p.near[0]?.titre, picks),
    hors: plats.length > 0 && !surSesPlats(x.t, plats),
  }));
  return { cartes, picks };
}

/* ---------- code de reprise : réponses seules (clés permises par le serveur) ---------- */
export function encoderReprise(e: EtatAccueil, src: string | null): ReponsesReprise {
  const ref = (id: string): string | null => {
    pool();
    if (PAR_ID[id]) return id;
    const t = e.titres[id];
    const c = t ? cleTmdb(t) : null;
    return c ? `tmdb:${c}` : null;
  };
  const titres: string[] = [];
  const ajouter = (code: string, id: string | null) => {
    const r = id ? ref(id) : null;
    if (r) titres.push(`${code}:${r}`);
  };
  for (const p of e.picks) ajouter(p.e === 'coeur' ? 'c' : 'v', p.id);
  ajouter('d', e.decu);
  for (const id of e.vus) ajouter('x', id);
  for (const id of e.envies) ajouter('e', id);
  const o: ReponsesReprise = {
    titres: titres.slice(0, 60),
    epoque: e.epoque,
    format: e.format,
    plateformes: e.plats,
    duels: e.duels.map((d) => `${d.a}|${d.b}|${d.choix}`),
  };
  if (src) o.src = src;
  if (e.lien?.titre) o.titre_lien = e.lien.titre;
  return o;
}
export interface Decode {
  picks: Pick[];
  decu: string | null;
  vus: string[];
  envies: string[];
  duels: ReponseDuel[];
  /** Titres à aller chercher (hors catalogue local) : « movie-603 ». */
  tmdb: string[];
}
export function decoderReprise(r: ReponsesReprise): Decode {
  const d: Decode = { picks: [], decu: null, vus: [], envies: [], duels: [], tmdb: [] };
  for (const s of r.titres ?? []) {
    const i = s.indexOf(':');
    if (i < 1) continue;
    const code = s.slice(0, i);
    let id = s.slice(i + 1);
    if (id.startsWith('tmdb:')) {
      const c = id.slice(5);
      const t = /^(movie|tv)-(\d+)$/.exec(c);
      if (!t) continue;
      const connu = parTmdb(t[1] as string, Number(t[2]));
      if (connu) id = connu.id;
      else {
        d.tmdb.push(c);
        id = `tmdb:${c}`;
      }
    }
    if (code === 'c') d.picks.push({ id, e: 'coeur' });
    else if (code === 'v') d.picks.push({ id, e: 'vu' });
    else if (code === 'd') d.decu = id;
    else if (code === 'x') d.vus.push(id);
    else if (code === 'e') d.envies.push(id);
  }
  for (const s of r.duels ?? []) {
    const [a, b, choix] = s.split('|');
    if (a && b && ['a', 'b', 'deux', 'aucun', 'passe'].indexOf(choix ?? '') >= 0)
      d.duels.push({ a, b, choix: choix as ReponseDuel['choix'] });
  }
  return d;
}

/* ---------- documents écrits sur le serveur ---------- */
const court = (v: unknown, n: number) =>
  typeof v === 'string' && v.length > n ? `${v.slice(0, n - 1)}…` : v;
export function docDe(t: Title, patch: Record<string, unknown>): Record<string, unknown> {
  const o: Record<string, unknown> = { ...t, ...patch };
  o.titre = court(o.titre, 140);
  o.original = court(o.original, 140);
  o.resume = court(o.resume, 600);
  if (Array.isArray(o.kw)) o.kw = o.kw.slice(0, 30);
  if (Array.isArray(o.tags)) o.tags = o.tags.slice(0, 6);
  for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k];
  return JSON.parse(JSON.stringify(o));
}
