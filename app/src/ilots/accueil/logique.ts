// Accueil : calculs sans écran (pool, recherche locale, jauge, révélation, phrase de profil, code de reprise).
import { AMBIANCES, type ReponseDuel, reponsesDuels } from '../../engine/duels';
import { engine as E, fourchette, type Title } from '../../engine/engine';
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

/* ---------- titres du questionnaire : jamais dans les recommandations ---------- */
export const CLE_QUESTIONNAIRE_VUS = 'flair2-questionnaire-vus';
export function questionnaireVus(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(CLE_QUESTIONNAIRE_VUS) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
/** Ajoute des identifiants aux titres montrés pendant l'accueil (sans doublon, écriture seulement si ça change). */
export function noterQuestionnaireVus(ids: Array<string | null | undefined>): void {
  try {
    const cur = questionnaireVus();
    const connus = new Set(cur);
    const neufs = ids.filter((x): x is string => !!x && !connus.has(x));
    if (!neufs.length) return;
    localStorage.setItem(CLE_QUESTIONNAIRE_VUS, JSON.stringify([...cur, ...new Set(neufs)]));
  } catch {
    /* navigation privée : rien n'est gardé */
  }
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

/* ---------- jauge « Précision de tes recommandations » ---------- */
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
  return n === 2 ? 'Encore 1 titre à choisir' : `Encore ${3 - n} titres à choisir`;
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
  real: 'les rebondissements',
  fin: 'les vraies fins',
  rom: 'les histoires d’amour',
  emo: 'l’émotion',
  peur: 'les frissons',
  feel: 'les titres doudous',
};
const mot = (k: string) => MOTS[k] || '';
/** « à » devant un mot de la liste : le suspense -> au suspense, les twists -> aux twists. */
const apres = (m: string): string =>
  m.startsWith('le ')
    ? `au ${m.slice(3)}`
    : m.startsWith('les ')
      ? `aux ${m.slice(4)}`
      : m.startsWith('la ')
        ? `à la ${m.slice(3)}`
        : m.startsWith('l’')
          ? `à ${m}`
          : `à ${m}`;

/* Audit 2.4 : le portrait vient d'abord des coups de cœur (une fan de Bridgerton lit « les histoires d'amour ») :
   un goût compte s'il est fort (niveau 2 ou plus) dans au moins un titre adoré. Les duels ne font que départager,
   ou servir quand les coups de cœur ne disent rien. « Fin bouclée » et « lent » ne sont pas des goûts affichés. */
function goutsPositifs(e: EtatAccueil, picks: Title[]): string[] {
  const r = reponsesDe(e);
  const cles = Object.keys(MOTS).filter((k) => k !== 'fin' && k !== 'lent');
  const somme: Record<string, number> = {};
  for (const k of cles)
    somme[k] = picks.reduce((s, t) => s + (E.tv(t, k) >= 2 ? E.tv(t, k) : 0), 0);
  const depuisTitres = cles
    .filter((k) => (somme[k] ?? 0) > 0)
    .sort(
      (a, b) => (somme[b] ?? 0) - (somme[a] ?? 0) || (r[b] ?? 0) - (r[a] ?? 0) || (a < b ? -1 : 1),
    );
  if (depuisTitres.length) return depuisTitres;
  return Object.keys(r)
    .filter((k) => (r[k] ?? 0) > 0 && MOTS[k])
    .sort((a, b) => (r[b] ?? 0) - (r[a] ?? 0) || (a < b ? -1 : 1));
}
export function phraseProfil(e: EtatAccueil, picks: Title[]): string[] {
  const out: string[] = [];
  const pos = goutsPositifs(e, picks)
    .slice(0, 2)
    .map((k) => mot(k));
  let l1 =
    pos.length === 2 ? `Tu aimes ${pos[0]} et ${pos[1]}.` : pos.length ? `Tu aimes ${pos[0]}.` : '';
  if (l1.length > 38 && pos.length === 2) l1 = `Tu aimes ${pos[0]}.`;
  // Les duels ne disent jamais « tu fuis » (un seul duel ne suffit pas, et la révélation ne les lit pas) :
  // ils donnent seulement « Tu préfères X à Y ».
  const r = reponsesDe(e);
  const aimes = Object.keys(r)
    .filter((k) => (r[k] ?? 0) > 0 && MOTS[k])
    .sort((a, b) => (r[b] ?? 0) - (r[a] ?? 0) || (a < b ? -1 : 1));
  const rejetes = Object.keys(r)
    .filter((k) => (r[k] ?? 0) < 0 && MOTS[k] && aimes.indexOf(k) < 0)
    .sort((a, b) => (r[a] ?? 0) - (r[b] ?? 0) || (a < b ? -1 : 1));
  let l2 = '';
  if (aimes[0] && rejetes[0]) {
    l2 = `Tu préfères ${mot(aimes[0])} ${apres(mot(rejetes[0]))}.`;
    if (l2.length > 38) l2 = '';
  }
  let l3 = '';
  if (e.format != null || e.epoque != null) {
    const f = e.format ?? 'les deux';
    const nom =
      f === 'films'
        ? 'Surtout des films'
        : f === 'series'
          ? 'Surtout des séries'
          : 'Films et séries';
    const ep = e.epoque ?? 2010;
    const quand = ep === 0 ? 'de toutes les époques' : `depuis ${ep}`;
    l3 = `${nom}, ${quand}.`;
  }
  const lp =
    e.plats == null
      ? ''
      : e.plats.length
        ? 'Tes plateformes sont prises en compte.'
        : 'Toutes les plateformes : on te montre tout.';
  if (!l3 && lp) l3 = lp;
  if (!l1 && !l2 && !l3) return ['Voilà un premier aperçu de tes goûts.'];
  if (l1) out.push(l1);
  out.push(l2 || 'Ce que tu évites, on le saura mieux avec tes notes.');
  out.push(l3 || 'Dis-nous où tu regardes pour affiner.');
  return out;
}

/* ---------- révélation ---------- */
export interface Revele {
  cartes: Carte[];
  picks: Title[];
  /** Des plateformes sont choisies mais aucun titre proposé n'y est : on le dit au lieu de marquer chaque carte. */
  aucuneSurPlats: boolean;
}
export interface Carte {
  t: Title;
  m: number;
  /* fourchette affichée sous 15 notes (audit 2.6) : l'accueil a toujours moins de 15 coups de cœur */
  f: [number, number] | null;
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
export function revelation(e: EtatAccueil): Revele {
  pool();
  const picks = coeurs(e)
    .map((p) => titreParId(p.id, e))
    .filter((t): t is Title => !!t); // sans étiquette : le moteur déduit ses traits (audit 2.3)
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
  for (const id of questionnaireVus()) marque(id);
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
  const demo = E.demo(picks, candidats, { n: 40, minYear });
  const items = demo.items.filter((x) => !ecartes.has(x.t.id));
  const plats = e.plats ?? [];
  // Le tri par plateforme se fait sur un lot assez large (40) : avec 12 titres seulement, une petite plateforme
  // (Canal+) n'en avait souvent aucun et les 3 cartes sortaient « Hors abonnement ».
  const sur = plats.length ? items.filter((x) => surSesPlats(x.t, plats)) : [];
  const aucuneSurPlats = plats.length > 0 && sur.length === 0;
  const tries = plats.length
    ? [...sur, ...items.filter((x) => !surSesPlats(x.t, plats))].slice(0, 12)
    : items.slice(0, 12);
  const cartes = tries.map((x) => ({
    t: x.t,
    m: x.p.m,
    f: fourchette(x.p, demo.model.n),
    raison: raisonDe(e, x.t, x.p.comme[0]?.titre, picks),
    hors: plats.length > 0 && !aucuneSurPlats && !surSesPlats(x.t, plats),
  }));
  return { cartes, picks, aucuneSurPlats };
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
export const EPOQUES_VALEURS: readonly number[] = [2015, 2010, 2000, 0];
export const FORMATS_VALEURS: readonly string[] = ['films', 'series', 'les deux'];
const RE_TMDB = /^(movie|tv)-\d{1,9}$/;
const RE_SRC = /^[a-z0-9][a-z0-9_-]{0,31}$/i;
const CHOIX_DUEL = ['a', 'b', 'deux', 'aucun', 'passe'];
const PLATS_DEFAUT = [
  'Netflix',
  'Prime Video',
  'Disney+',
  'Apple TV+',
  'Canal+',
  'HBO Max',
  'Paramount+',
];
export function plateformesConnues(): string[] {
  const l = (window as unknown as { Flair?: { PLATFORMS?: unknown } }).Flair?.PLATFORMS;
  return Array.isArray(l) && l.every((x) => typeof x === 'string') ? (l as string[]) : PLATS_DEFAUT;
}
const tableauTexte = (v: unknown, max: number): string[] =>
  Array.isArray(v)
    ? v.filter((x): x is string => typeof x === 'string' && x.length <= 80).slice(0, max)
    : [];
function refConnue(id: string): boolean {
  pool();
  return !!PAR_ID[id] || !!L().libraryTitle?.(id);
}

/** Ne garde du contenu d'une reprise que ce qui est de la bonne forme : tout le reste est ignoré. */
export function repriseSure(brut: unknown): ReponsesReprise {
  const r = (brut && typeof brut === 'object' ? brut : {}) as Record<string, unknown>;
  const titres = tableauTexte(r.titres, 60).filter((s) => {
    const i = s.indexOf(':');
    if (i < 1 || ['c', 'v', 'd', 'x', 'e'].indexOf(s.slice(0, i)) < 0) return false;
    const id = s.slice(i + 1);
    return id.startsWith('tmdb:') ? RE_TMDB.test(id.slice(5)) : refConnue(id);
  });
  const cles = AMBIANCES.map((a) => a.k as string);
  const duels = tableauTexte(r.duels, 12).filter((s) => {
    const [a, b, c, reste] = s.split('|');
    return (
      reste === undefined &&
      cles.indexOf(a ?? '') >= 0 &&
      cles.indexOf(b ?? '') >= 0 &&
      CHOIX_DUEL.indexOf(c ?? '') >= 0
    );
  });
  const connues = plateformesConnues();
  const o: ReponsesReprise = {
    titres,
    duels,
    epoque:
      typeof r.epoque === 'number' && EPOQUES_VALEURS.indexOf(r.epoque) >= 0 ? r.epoque : null,
    format:
      typeof r.format === 'string' && FORMATS_VALEURS.indexOf(r.format) >= 0 ? r.format : null,
    plateformes: Array.isArray(r.plateformes)
      ? tableauTexte(r.plateformes, 12).filter((p) => connues.indexOf(p) >= 0)
      : null,
    src: typeof r.src === 'string' && RE_SRC.test(r.src) ? r.src : null,
    titre_lien:
      typeof r.titre_lien === 'string' && RE_TMDB.test(r.titre_lien) ? r.titre_lien : null,
  };
  return o;
}
export function decoderReprise(brut: ReponsesReprise): Decode {
  const r = repriseSure(brut);
  const d: Decode = { picks: [], decu: null, vus: [], envies: [], duels: [], tmdb: [] };
  for (const s of r.titres ?? []) {
    const i = s.indexOf(':');
    const code = s.slice(0, i);
    let id = s.slice(i + 1);
    if (id.startsWith('tmdb:')) {
      const c = id.slice(5);
      const t = RE_TMDB.exec(c) as RegExpExecArray;
      const connu = parTmdb(t[1] as string, Number(c.split('-')[1]));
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
    d.duels.push({ a: a as string, b: b as string, choix: choix as ReponseDuel['choix'] });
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
