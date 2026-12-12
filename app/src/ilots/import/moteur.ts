// Import de l'historique (docs/lot4-parcours.md §7) : lecture du fichier, rapprochement limité à 150 appels par minute,
// écriture par lots de 25 par le chemin de sauvegarde habituel. Le fichier reste sur l'appareil.
import type { Title } from '../../engine/engine';
import { lireCsvEnObjets } from '../../import/csv';
import { fusionnerLetterboxd, parseLetterboxd } from '../../import/letterboxd';
import { parseNetflix } from '../../import/netflix';
import {
  type CandidatTmdb,
  creerFile,
  type NonReconnu,
  type RechercheTmdb,
  rapprocher,
  type TitreConnu,
  type TitreImporte,
} from '../../import/rapprocher';
import { parseTrakt } from '../../import/trakt';
import {
  fusionnerLignes,
  type LigneImport,
  type MediaTmdb,
  type SourceImport,
} from '../../import/types';
import { session } from '../accueil/sync';
import { flair } from '../globaux';
import { mesTitres } from '../social/partage';
import { ecrire, lire } from '../store';

export const MAX_OCTETS = 10 * 1024 * 1024;
export const MAX_TITRES = 1500;
export const LOT = 25;

export type ErreurFichier = 'vide' | 'gros' | 'zip' | 'inconnu' | 'rien';
export type Lecture =
  | { ok: true; lignes: LigneImport[]; lus: number; tronque: boolean }
  | { ok: false; erreur: ErreurFichier };

/** Le nom du fichier attendu, pour le message « Ce fichier n'est pas reconnu ». */
export const FICHIER_ATTENDU: Record<SourceImport, string> = {
  netflix: 'ViewingActivity.csv',
  letterboxd: 'ratings.csv',
  trakt: 'le fichier .json',
};

/** Lit un ou plusieurs fichiers choisis. Rien n'est envoyé : tout se passe sur l'appareil. */
export async function lireFichiers(source: SourceImport, fichiers: File[]): Promise<Lecture> {
  if (fichiers.length === 0) return { ok: false, erreur: 'vide' };
  if (fichiers.some((f) => f.size > MAX_OCTETS)) return { ok: false, erreur: 'gros' };
  if (fichiers.some((f) => /\.zip$/i.test(f.name) || f.type === 'application/zip'))
    return { ok: false, erreur: 'zip' };
  if (fichiers.every((f) => f.size === 0)) return { ok: false, erreur: 'vide' };
  const textes = await Promise.all(fichiers.map((f) => f.text()));
  if (textes.some((t) => t.startsWith('PK'))) return { ok: false, erreur: 'zip' };
  let lignes: LigneImport[] = [];
  let lus = 0;
  try {
    if (source === 'netflix') {
      if (!lireCsvEnObjets(textes[0] ?? '').colonnes.includes('title'))
        return { ok: false, erreur: 'inconnu' };
      const r = parseNetflix(textes[0] ?? '');
      lignes = r.lignes;
      lus = r.total;
    } else if (source === 'letterboxd') {
      const r = textes.map((t) => parseLetterboxd(t));
      if (r.every((x) => x.fichier === 'inconnu')) return { ok: false, erreur: 'inconnu' };
      lignes = fusionnerLetterboxd(...r);
      lus = r.reduce((n, x) => n + x.lignes.length + x.ignorees, 0);
    } else {
      const r = textes.map((t) => parseTrakt(JSON.parse(t)));
      lignes = fusionnerLignes(...r.map((x) => x.lignes));
      lus = r.reduce((n, x) => n + x.lignes.length + x.ignorees, 0);
    }
  } catch {
    return { ok: false, erreur: 'inconnu' };
  }
  if (lignes.length === 0) return { ok: false, erreur: lus === 0 ? 'inconnu' : 'rien' };
  // Plafond : les plus récents d'abord.
  const tronque = lignes.length > MAX_TITRES;
  if (tronque)
    lignes = [...lignes]
      .sort((a, b) => (b.quand ?? '').localeCompare(a.quand ?? ''))
      .slice(0, MAX_TITRES);
  return { ok: true, lignes, lus, tronque };
}

/* ---------- état gardé : reprise après une interruption ---------- */
export interface Reprise {
  source: SourceImport;
  restantes: LigneImport[];
  lus: number;
  total: number;
  ajoutes: number;
  notes: number;
  vus: number;
  deja: number;
  nonReconnus: NonReconnu[];
}
export const lireReprise = (uid: string | null): Reprise | null =>
  uid ? lire<Reprise | null>(`import:${uid}`, null) : null;
export const garderReprise = (uid: string | null, r: Reprise | null): void => {
  if (uid) ecrire(`import:${uid}`, r);
};

interface Donnees {
  data?: { saveTitle?: (t: Record<string, unknown>) => Promise<unknown> };
  tmdb?: { search(q: string): Promise<Title[]> };
  demoPool?: () => Title[];
}
const L = (): Donnees => flair() as unknown as Donnees;

const PRESENTS = [
  'vu',
  'deja_vu',
  'a_voir',
  'je_regarde',
  'pas_pour_moi',
  'refuse',
  'abandon',
  'passe',
];
const connu = (t: Title): TitreConnu => ({
  id: t.id,
  titre: t.titre,
  annee: typeof t.annee === 'number' ? t.annee : null,
  tmdb: t.tmdb ? { id: Number(t.tmdb.id), media: String(t.tmdb.media) } : null,
});

export const rechercheTmdb: RechercheTmdb = async ({ titre }) => {
  await session();
  const r = (await L().tmdb?.search(titre)) ?? [];
  return r
    .filter((t) => t.tmdb?.id && (t.tmdb.media === 'movie' || t.tmdb.media === 'tv'))
    .map(
      (t): CandidatTmdb => ({
        id: Number(t.tmdb?.id),
        media: t.tmdb?.media as MediaTmdb,
        titre: String(t.titre),
        titreOriginal: t.original ? String(t.original) : undefined,
        annee: typeof t.annee === 'number' ? t.annee : null,
        poster: typeof t.poster === 'string' ? t.poster : null,
      }),
    );
};

/** Écrit les titres reconnus : jamais d'écrasement, un titre déjà présent n'est pas touché, un candidat devient Déjà vu. */
export async function ecrireTitres(
  reconnus: TitreImporte[],
): Promise<{ notes: number; vus: number; deja: number }> {
  let notes = 0;
  let vus = 0;
  let deja = 0;
  const save = L().data?.saveTitle;
  for (let i = 0; i < reconnus.length; i += LOT) {
    const lot = reconnus.slice(i, i + LOT);
    await Promise.all(
      lot.map(async (r) => {
        const existant = mesTitres().find(
          (t) => t.tmdb && Number(t.tmdb.id) === r.tmdb.id && String(t.tmdb.media) === r.tmdb.media,
        );
        if (existant && PRESENTS.includes(String(existant.statut))) {
          deja++;
          return;
        }
        const base = existant ?? {
          id: r.id,
          titre: r.titre,
          annee: r.annee,
          type: r.type,
          poster: r.poster ?? null,
          tmdb: r.tmdb,
          ajoute: Date.now(),
        };
        const doc: Record<string, unknown> = {
          ...base,
          statut: r.statut,
          source: 'import',
          aNoter: false,
        };
        if (r.statut === 'vu' && r.etoiles) doc.etoiles = r.etoiles;
        await save?.(doc);
        if (r.statut === 'vu') notes++;
        else vus++;
      }),
    );
  }
  return { notes, vus, deja };
}

export interface Progression {
  fait: number;
  total: number;
  /** minutes restantes estimées quand la file ralentit, sinon null */
  minutes: number | null;
}

/** Traite les lignes par lots, enregistre au fil de l'eau, garde l'état pour une reprise. */
export async function lancer(
  source: SourceImport,
  lignes: LigneImport[],
  uid: string | null,
  o: { signal: { aborted: boolean }; progres: (p: Progression) => void; depart?: Reprise | null },
): Promise<Reprise> {
  const file = creerFile();
  const recherche: RechercheTmdb = (q) => file.executer(() => rechercheTmdb(q));
  let etat: Reprise = o.depart ?? {
    source,
    restantes: lignes,
    lus: lignes.length,
    total: lignes.length,
    ajoutes: 0,
    notes: 0,
    vus: 0,
    deja: 0,
    nonReconnus: [],
  };
  const catalogue = [...mesTitres(), ...(L().demoPool?.() ?? [])].map(connu);
  let faitAvant = etat.total - etat.restantes.length;
  while (etat.restantes.length > 0 && !o.signal.aborted) {
    const lot = etat.restantes.slice(0, LOT);
    const bibliotheque = mesTitres()
      .filter((t) => PRESENTS.includes(String(t.statut)))
      .map(connu);
    const r = await rapprocher(lot, {
      recherche,
      catalogue,
      bibliotheque,
      parMinute: 1_000_000,
      signal: o.signal,
    });
    const e = await ecrireTitres(r.reconnus);
    faitAvant += lot.length - r.restantes.length;
    etat = {
      ...etat,
      restantes: [...r.restantes, ...etat.restantes.slice(lot.length)],
      ajoutes: etat.ajoutes + e.notes + e.vus,
      notes: etat.notes + e.notes,
      vus: etat.vus + e.vus,
      deja: etat.deja + r.dejaPresents + e.deja,
      nonReconnus: [...etat.nonReconnus, ...r.nonReconnus],
    };
    garderReprise(uid, etat.restantes.length ? etat : null);
    const reste = etat.restantes.length;
    o.progres({
      fait: faitAvant,
      total: etat.total,
      minutes: reste > 150 ? Math.ceil(reste / 150) : null,
    });
  }
  return etat;
}
