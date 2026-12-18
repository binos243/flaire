// Pour toi (lot 3, F1) : fonctions sans écran. Aucun calcul de note ici : tout vient de engine/pourtoi.ts.
// Les données viennent de `window.Flair.data.state` (lecture seule) et du modèle rendu par `actions.modele()`.
import { engine as E, type Model, type Title } from '../../engine/engine';
import {
  type CampagneSponsorisee,
  type Carte,
  type ContextePourToi,
  estOuvert,
  type Filtres,
  filtrer,
} from '../../engine/pourtoi';
import { PLATEFORMES_PRINCIPALES } from '../LogoPlateforme';
import { ecrire, lire } from '../store';

export const TITRE_COURT = 24;

/** Une note à la française : 8,5. */
export function fr1(x: number): string {
  return (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
}
/** Note prévue à l'écran : « 8,4 », ou « 7 à 9 » sous 15 notes (audit 2.6). */
export function noteVue(m: number, f: readonly [number, number] | null | undefined): string {
  return f ? `${f[0]} à ${f[1]}` : fr1(m);
}
/** « Tu lui mettrais 8,4 sur 10 », ou « Tu lui mettrais entre 7 et 9 sur 10 ». */
export function phraseNote(m: number, f: readonly [number, number] | null | undefined): string {
  return f ? `Tu lui mettrais entre ${f[0]} et ${f[1]} sur 10` : `Tu lui mettrais ${fr1(m)} sur 10`;
}

export function titreCourt(t: string | undefined): string | null {
  return t && t.length <= TITRE_COURT ? t : null;
}
/** « Déjà vu : {titre court}. » ou « Déjà vu. » (docs/lot3-textes.md, 1.3). */
export function messageDejaVu(titre: string | undefined): string {
  const c = titreCourt(titre);
  return c ? `Déjà vu : ${c}.` : 'Déjà vu.';
}
export function messagePasPourMoi(titre: string | undefined): string {
  const c = titreCourt(titre);
  return c ? `Pas pour moi : ${c}.` : "C'est noté.";
}

/* ---------- lecture des données de l'ancien code ---------- */

interface EtatBrut {
  titles?: Title[];
  settings?: { plateformes?: string[]; toutAcces?: boolean; epoque?: number | null };
  partenaire?: { titles?: Title[]; alpha?: number; priors?: unknown } | null;
  profil?: { questionnaire?: { format?: unknown } | null } | null;
  compte?: { userId?: string | null; etat?: string };
  busy?: unknown;
}
function etatBrut(): EtatBrut {
  const w = window as unknown as { Flair?: { data?: { state?: EtatBrut } } };
  return w.Flair?.data?.state ?? {};
}

export interface Donnees {
  titres: Title[];
  plateformes: string[];
  minYear: number | null;
  toutAcces: boolean;
  /** Films ou séries choisi à l'accueil. */
  format: 'films' | 'series' | 'les deux' | null;
  /** Modèle du partenaire lié (pastille « À deux »), ou null. */
  partenaire: Model | null;
  uid: string | null;
}

const MODELES_PARTENAIRE = new WeakMap<object, Model>();
function modelePartenaire(p: EtatBrut['partenaire']): Model | null {
  if (!p || !Array.isArray(p.titles)) return null;
  let m = MODELES_PARTENAIRE.get(p);
  if (!m) {
    try {
      const titres = p.titles.filter((t) => t && t.statut !== 'retire');
      m = E.train(titres, p.alpha, p.priors as never);
      MODELES_PARTENAIRE.set(p, m);
    } catch {
      return null;
    }
  }
  return m;
}

/** Les données du compte arrivent encore (ou un import tourne) : la page ne doit pas conclure qu'il n'y a rien. */
export function enChargement(): boolean {
  const s = etatBrut();
  return s.compte?.etat === 'chargement' || !!s.busy;
}

function formatDe(f: unknown): 'films' | 'series' | 'les deux' | null {
  return f === 'films' || f === 'series' || f === 'les deux' ? f : null;
}

export function lireDonnees(): Donnees {
  const s = etatBrut();
  const r = s.settings ?? {};
  return {
    titres: (s.titles ?? []).filter((t) => t && t.statut !== 'retire'),
    plateformes: r.plateformes ?? [],
    minYear: r.epoque == null ? E.EPOQUE_DEFAUT : +r.epoque || 0,
    toutAcces: r.toutAcces !== false,
    format: formatDe(s.profil?.questionnaire?.format),
    partenaire: modelePartenaire(s.partenaire),
    uid: s.compte?.userId ?? null,
  };
}

const IDS_MODELES = new WeakMap<object, number>();
let suivantModele = 1;
function idModele(m: object | null): number {
  if (!m) return 0;
  let n = IDS_MODELES.get(m);
  if (!n) {
    n = suivantModele++;
    IDS_MODELES.set(m, n);
  }
  return n;
}

/** Signature des données qui comptent : tant qu'elle ne change pas, la page n'est pas recalculée (clé `id|maj`). */
export function signature(d: Donnees, model: Model | null, extra: unknown[] = []): string {
  let s = `${idModele(model)}#${d.plateformes.join(',')}#${d.minYear}#${d.toutAcces}#${idModele(d.partenaire)}#${JSON.stringify(extra)}#`;
  for (const t of d.titres) s += `${t.id}|${String(t.maj ?? '')}|${t.statut ?? ''};`;
  return s;
}

/* ---------- carrousel stable ---------- */

/** Les places à garder : un titre « Je regarde » garde sa place ; sans page précédente, les titres déjà « Je regarde » passent d'abord. */
export function garderDe(
  precedent: Carte[] | null,
  titres: Title[],
  filtres: Filtres,
  plateformes: string[],
): { id: string; rang: number }[] {
  const par = new Map(titres.map((t) => [t.id, t]));
  const out: { id: string; rang: number }[] = [];
  if (precedent?.length) {
    precedent.forEach((c, i) => {
      const t = par.get(c.id);
      if (t && (estOuvert(t) || t.statut === 'je_regarde')) out.push({ id: c.id, rang: i + 1 });
    });
    return out;
  }
  titres
    .filter((t) => t.statut === 'je_regarde' && filtrer([t], filtres, plateformes).length === 1)
    .sort((a, b) => (+(a.jeRegardeLe as number) || 0) - (+(b.jeRegardeLe as number) || 0))
    .slice(0, 3)
    .forEach((t, i) => {
      out.push({ id: t.id, rang: i + 1 });
    });
  return out;
}

export function contexte(
  d: Donnees,
  model: Model,
  filtres: Filtres,
  o: Partial<ContextePourToi> = {},
): ContextePourToi {
  return {
    model,
    titres: d.titres,
    plateformes: d.plateformes,
    filtres,
    partenaire: filtres.aDeux ? d.partenaire : null,
    minYear: d.minYear,
    toutAcces: d.toutAcces,
    format: d.format,
    ...o,
  };
}

/* ---------- plateformes ---------- */

/** Les plateformes du titre, les siennes d'abord. */
export function plateformesDe(t: Title, siennes: string[]): string[] {
  const pl = (t.plateformes ?? []).slice();
  return pl.sort((a, b) => +siennes.includes(b) - +siennes.includes(a));
}

export const CHOIX_PLATEFORMES = PLATEFORMES_PRINCIPALES;

/** Affiche valide (TMDB seulement), sinon null. */
export function urlAffiche(u: unknown): string | null {
  return typeof u === 'string' && u.startsWith('https://image.tmdb.org/') ? u : null;
}

/* ---------- « Trier mes prochains choix » (Sarah) ---------- */

const MS_JOUR = 864e5;
export function debutDuJour(maintenant: number): number {
  const d = new Date(maintenant);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
/** Titres marqués Déjà vu aujourd'hui. */
export function dejaVuDuJour(titres: Title[], maintenant: number): number {
  const debut = debutDuJour(maintenant);
  return titres.filter((t) => t.statut === 'deja_vu' && (+(t.maj as number) || 0) >= debut).length;
}
/** Coups de cœur de l'accueil : une note de 4 étoiles posée à l'accueil. */
export function coupsDeCoeur(titres: Title[]): number {
  return titres.filter((t) => t.statut === 'vu' && t.etoiles === 4 && t.source === 'accueil')
    .length;
}
export function triPropose(titres: Title[], maintenant: number): boolean {
  return dejaVuDuJour(titres, maintenant) >= 2 || coupsDeCoeur(titres) >= 15;
}
const jourDe = (ms: number) => new Date(debutDuJour(ms)).toISOString().slice(0, 10);

/* ---------- mémoire locale par compte ---------- */

export function memo<T>(nom: string, uid: string | null, defaut: T): T {
  return lire<T>(`${nom}:${uid ?? 'anon'}`, defaut);
}
export function memoriser(nom: string, uid: string | null, v: unknown): void {
  ecrire(`${nom}:${uid ?? 'anon'}`, v);
}

/** « Plus tard » ou « C'est bon » : la carte ne revient pas aujourd'hui. */
export function triRepousse(uid: string | null, maintenant: number): boolean {
  return memo<string>('trier', uid, '') === jourDe(maintenant);
}
export function repousserTri(uid: string | null, maintenant: number): void {
  memoriser('trier', uid, jourDe(maintenant));
}

/* ---------- lassitude : jours où un titre a été montré en haut de page (18/12/2026) ---------- */

type Vus = Record<string, { j: string; n: number }>;
export const VUS_MAX = 800;
/** Nombre de jours où chaque titre a été montré (carrousel et début des rangées). */
export function vusDe(uid: string | null): Record<string, number> {
  const v = memo<Vus>('vus', uid, {});
  const out: Record<string, number> = {};
  for (const id of Object.keys(v)) out[id] = v[id]?.n ?? 0;
  return out;
}
/** Compte un jour de plus pour les titres montrés aujourd'hui (une fois par jour et par titre). */
export function noterVus(uid: string | null, ids: string[], maintenant: number): void {
  const v = memo<Vus>('vus', uid, {});
  const j = jourDe(maintenant);
  let change = false;
  for (const id of ids) {
    const e = v[id];
    if (e?.j === j) continue;
    v[id] = { j, n: (e?.n ?? 0) + 1 };
    change = true;
  }
  if (!change) return;
  const cles = Object.keys(v);
  if (cles.length > VUS_MAX)
    cles
      .sort((a, b) => ((v[a]?.j ?? '') < (v[b]?.j ?? '') ? -1 : 1))
      .slice(0, cles.length - VUS_MAX)
      .forEach((k) => {
        delete v[k];
      });
  memoriser('vus', uid, v);
}

/* ---------- découverte (seule source d'appels au relais) ---------- */

export const DIX_MINUTES = 10 * 60 * 1000;
/**
 * Quand chercher de nouveaux titres : Nouveautés à élargir (une fois par jour au plus), sinon une recherche ordinaire
 * une fois par jour (18/12/2026 : avec une grosse réserve, plus rien n'était cherché), ou moins de 15 titres prévus
 * à 7 ou plus (une fois par 10 minutes au plus). Rien sous filtre, ni sans titre à montrer.
 */
export function decouverteVoulue(
  page: { elargir: boolean; aSeptOuPlus: number },
  derniere: { jour: string; ts: number } | null,
  maintenant: number,
  filtresActifs: boolean,
): 'nouveau' | 'quotidien' | 'rare' | null {
  if (filtresActifs) return null;
  if (page.elargir && derniere?.jour !== jourDe(maintenant)) return 'nouveau';
  if (derniere?.jour !== jourDe(maintenant)) return 'quotidien';
  if (page.aSeptOuPlus < 15 && (!derniere || maintenant - derniere.ts >= DIX_MINUTES))
    return 'rare';
  return null;
}

/* ---------- carte sponsorisée : lignes du serveur → campagnes ---------- */

export interface LigneSponsorisee {
  campagne: number | string;
  annonceur: string;
  titre: string;
  media: 'movie' | 'tv';
  tmdb_id: number;
}

interface EntreeCatalogue {
  titre?: string;
  original?: string;
  annee?: number;
  type?: string;
  poster?: string | null;
  genreIds?: number[];
  votes?: number;
  vote?: number;
  cf?: number;
  resume?: string;
  plateformes?: string[];
  t?: Record<string, number>;
}
function catalogue(): Record<string, EntreeCatalogue> {
  const w = window as unknown as { Flair?: { CATALOG?: Record<string, EntreeCatalogue> } };
  return w.Flair?.CATALOG ?? {};
}

/** Titre d'une campagne : l'ADN étiqueté vient du catalogue ; sans lui, `tInf` rend la carte inéligible. */
export function titreSponsorise(l: LigneSponsorisee): Title {
  const c = catalogue()[`${l.media}:${l.tmdb_id}`];
  const id = `cat-${l.media}-${l.tmdb_id}`;
  const titre: Title = {
    id,
    titre: c?.titre ?? l.titre,
    annee: c?.annee ?? null,
    type: c?.type ?? (l.media === 'tv' ? 'serie' : 'film'),
    tmdb: { id: l.tmdb_id, media: l.media },
    statut: 'candidat',
    plateformes: c?.plateformes ?? [],
    poster: c?.poster ? `https://image.tmdb.org/t/p/w342${c.poster}` : null,
    genreIds: c?.genreIds ?? [],
    votes: c?.votes,
    vote: c?.vote,
    cf: c?.cf,
    resume: c?.resume ?? '',
    notoriete: (c?.votes ?? 0) > 5000 ? 3 : (c?.votes ?? 0) > 800 ? 2 : 1,
  };
  if (c?.t) titre.t = { ...c.t };
  else titre.tInf = true;
  return titre;
}

export function campagnesDe(
  lignes: LigneSponsorisee[],
  vues: Record<string, number>,
): CampagneSponsorisee[] {
  return lignes
    .filter((l) => l && l.tmdb_id > 0 && (l.media === 'movie' || l.media === 'tv'))
    .map((l) => ({
      campagne: String(l.campagne),
      annonceur: String(l.annonceur ?? '').slice(0, 60),
      titre: titreSponsorise(l),
      vues: vues[String(l.campagne)] ?? 0,
    }));
}

export function jourCourant(maintenant: number): string {
  return jourDe(maintenant);
}
export { MS_JOUR };
