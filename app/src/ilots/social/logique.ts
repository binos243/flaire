// Social, fonctions sans écran : liens, textes, calculs sûrs (docs/lot4-textes.md).
import type { Title } from '../../engine/engine';
import type { LigneAdn } from '../../engine/profil';
import { FRAGMENTS } from '../../engine/profil';
import type { Partage, TitreEnvoye } from './serveur';

export const MOT_MAX = 80;

/** Majuscules, sans espace ni signe : « ab-12 cd » devient « AB12CD ». */
export function normaliserCode(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** Texte brut : sans retour à la ligne ni balise lue comme telle (l'affichage n'interprète jamais de HTML), 80 signes. */
export function motPropre(s: string): string {
  return s.replace(/\s+/g, ' ').trim().slice(0, MOT_MAX);
}

export type TypeLien = 'ami' | 'compare' | 'couple' | 'groupe';
export interface LienEntrant {
  type: TypeLien;
  code: string;
}
const PREFIXES: Record<string, TypeLien> = {
  ami: 'ami',
  a: 'ami',
  compare: 'compare',
  i: 'couple',
  groupe: 'groupe',
  g: 'groupe',
};
/** `#/ami/CODE`, `#/compare/CODE`, `#/i/CODE` (couple), `#/groupe/CODE`. */
export function lireLien(hash: string): LienEntrant | null {
  const m = /^#\/([a-z]+)\/([A-Za-z0-9]{4,12})\/?$/.exec(hash.split('?')[0] ?? '');
  if (!m) return null;
  const type = PREFIXES[m[1] as string];
  return type ? { type, code: normaliserCode(m[2] as string) } : null;
}

function base(): string {
  return `${location.origin}${location.pathname}`;
}
export const lienDe = (type: TypeLien, code: string): string => {
  const p = { ami: 'ami', compare: 'compare', couple: 'i', groupe: 'groupe' }[type];
  return `${base()}#/${p}/${code}`;
};

export const messageAmi = (code: string): string =>
  `Compare tes goûts avec les miens sur Flair : ${lienDe('ami', code)}`;
export const messageCouple = (code: string): string =>
  `Viens voir ce qu’on aimerait regarder à deux sur Flair. Réponds à quelques questions : ${lienDe('couple', code)}`;
export const messageGroupe = (nom: string, code: string): string =>
  `Rejoins notre groupe « ${nom} » sur Flair : ${lienDe('groupe', code)}`;

/** « X % de goûts communs » : arrondi à 5 près, jamais 0 ni 100 ; rien tant que le serveur ne rend pas de nombre. */
export function pourcentage(pct: number | null | undefined): number | null {
  if (typeof pct !== 'number' || !Number.isFinite(pct)) return null;
  return Math.max(5, Math.min(95, Math.round(pct / 5) * 5));
}
/** Mesure du lot 6 (docs/moteur-gouts-communs.md) : le pourcentage est trop instable pour être affiché en chiffre.
 *  Sous 20 titres en commun : seulement le fait ; à partir de 20 et 85 % : « Vos goûts se ressemblent », sans chiffre. */
export const SEUIL_COMMUNS = 20;
export const SEUIL_ACCORD = 85;
export const ressemblance = (
  pct: number | null | undefined,
  n: number | null | undefined,
): boolean =>
  typeof pct === 'number' && typeof n === 'number' && n >= SEUIL_COMMUNS && pct >= SEUIL_ACCORD;
export const phraseGouts = (
  pct: number | null | undefined,
  n: number | null | undefined,
): string | null => {
  if (typeof n !== 'number' || n < 1) return null;
  return ressemblance(pct, n) ? 'Vos goûts se ressemblent' : `${n} titres en commun`;
};

/** Note à la française : 8,2. */
export const note1 = (m: number): string => (Math.round(m * 10) / 10).toFixed(1).replace('.', ',');

/* ---------- ADN publié et comparé ---------- */

const EFFET_FORT = 0.5;

/** Ce que l'ami voit : un effet par trait (13 nombres), l'archétype, une phrase, l'avatar. Jamais une note. */
export function construirePartage(
  lignes: Pick<LigneAdn, 'k' | 'effet'>[],
  archetype: string | null,
  phrase: string | null,
  avatar: unknown,
): Partage {
  const adn: Record<string, number> = {};
  for (const l of lignes.slice(0, 13)) adn[l.k] = Math.round(l.effet * 10) / 10;
  const p: Partage = { adn };
  if (archetype) p.archetype = archetype.slice(0, 60);
  if (phrase) p.phrase = phrase.slice(0, 280);
  if (avatar && typeof avatar === 'object') p.avatar = avatar;
  return p;
}

/** Traits aimés par les deux, et traits aimés par l'ami seulement (l'ADN de l'ami n'arrive que par le partage). */
export function comparerAdn(
  moi: Pick<LigneAdn, 'k' | 'effet'>[],
  ami: Record<string, number> | undefined,
): { communs: string[]; separent: string[] } {
  const communs: string[] = [];
  const separent: string[] = [];
  if (!ami) return { communs, separent };
  for (const l of moi) {
    const a = ami[l.k];
    if (typeof a !== 'number' || !(FRAGMENTS[l.k] ?? null)) continue;
    if (a >= EFFET_FORT && l.effet >= EFFET_FORT) communs.push(l.k);
    else if (a >= EFFET_FORT && l.effet < EFFET_FORT) separent.push(l.k);
  }
  return { communs: communs.slice(0, 3), separent: separent.slice(0, 3) };
}

/** « a, b et c » */
export function enumerer(l: string[]): string {
  if (l.length <= 1) return l[0] ?? '';
  return `${l.slice(0, -1).join(', ')} et ${l[l.length - 1]}`;
}
export const attire = (cles: string[]): string =>
  enumerer(cles.map((k) => FRAGMENTS[k]?.attire ?? '').filter(Boolean));

/* ---------- titres envoyés ---------- */

export function titreEnvoye(t: Title): TitreEnvoye {
  const o: TitreEnvoye = { id: t.id, titre: String(t.titre ?? '').slice(0, 200) };
  if (typeof t.annee === 'number') o.annee = t.annee;
  if (t.type) o.type = String(t.type);
  if (typeof t.poster === 'string' && /^https:\/\//.test(t.poster) && t.poster.length < 300)
    o.poster = t.poster;
  if (t.tmdb?.id) o.tmdb = { media: String(t.tmdb.media), id: Number(t.tmdb.id) };
  return o;
}

/* ---------- groupes ---------- */

export function cleTmdbDe(t: Title): string | null {
  return t.tmdb?.id ? `${t.tmdb.media}:${t.tmdb.id}` : null;
}
/** Les ids que le groupe écarte : ceux que quelqu'un détesterait ou a déjà vus (sans savoir qui). */
export function ecartesGroupe(
  titres: Title[],
  c: { a_eviter: string[]; deja_vus: string[] },
): { ids: string[]; evites: number; vus: number } {
  const ev = new Set(c.a_eviter);
  const vu = new Set(c.deja_vus);
  const ids: string[] = [];
  let evites = 0;
  let vus = 0;
  for (const t of titres) {
    const k = cleTmdbDe(t);
    const e = ev.has(t.id) || (k !== null && ev.has(k));
    const v = vu.has(t.id) || (k !== null && vu.has(k));
    if (e) evites++;
    else if (v) vus++;
    if (e || v) ids.push(t.id);
  }
  return { ids, evites, vus };
}

export function hashAvatar(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % 4;
}
