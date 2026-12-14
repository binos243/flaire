/* Rapprochement des lignes importées avec le catalogue local puis TMDB (via le relais « tmdb »). Module pur :
   la recherche et l'horloge sont injectées. Les appels sont limités à 150 par minute (fenêtre glissante), en file
   d'attente ; un titre déjà connu (catalogue local, déjà dans la bibliothèque, identifiant fourni par la source,
   ou déjà cherché pendant cette importation) n'est jamais rappelé. L'importation peut être interrompue (signal) et
   reprise avec les lignes restantes. Aucune ligne n'est envoyée ailleurs : le résultat est enregistré par le chemin
   de sauvegarde habituel. */

import { type LigneImport, type MediaTmdb, normaliser } from './types';

export interface CandidatTmdb {
  id: number;
  media: MediaTmdb;
  titre: string;
  titreOriginal?: string;
  annee?: number | null;
  poster?: string | null;
}
export interface RequeteTmdb {
  titre: string;
  annee: number | null;
  media: MediaTmdb | null;
}
/** Recherche TMDB (le relais « tmdb » côté appli ; un faux dans les tests). Rejette en cas d'erreur réseau. */
export type RechercheTmdb = (requete: RequeteTmdb) => Promise<CandidatTmdb[]>;

export interface Horloge {
  maintenant(): number;
  attendre(ms: number): Promise<void>;
}
export const horlogeReelle: Horloge = {
  maintenant: () => Date.now(),
  attendre: (ms) => new Promise((r) => setTimeout(r, ms)),
};

export const APPELS_PAR_MINUTE = 150;
const FENETRE_MS = 60_000;

/** File d'attente limitée : au plus `parMinute` appels démarrés dans toute fenêtre glissante d'une minute. */
export function creerFile(options: { parMinute?: number; horloge?: Horloge } = {}) {
  const limite = options.parMinute ?? APPELS_PAR_MINUTE;
  const horloge = options.horloge ?? horlogeReelle;
  const departs: number[] = [];
  let chaine: Promise<unknown> = Promise.resolve();
  async function creneau(): Promise<void> {
    for (;;) {
      const t = horloge.maintenant();
      while (departs.length > 0 && (departs[0] ?? 0) <= t - FENETRE_MS) departs.shift();
      if (departs.length < limite) {
        departs.push(t);
        return;
      }
      await horloge.attendre(Math.max(1, (departs[0] ?? t) + FENETRE_MS - t));
    }
  }
  return {
    /** Lance `appel` dès qu'un créneau est libre (les créneaux sont donnés dans l'ordre des demandes). */
    executer<T>(appel: () => Promise<T>): Promise<T> {
      const acquis = chaine.then(creneau);
      chaine = acquis.catch(() => undefined);
      return acquis.then(appel);
    },
    /** Appels démarrés dans la dernière minute. */
    enCours: () => departs.length,
  };
}
export type FileAppels = ReturnType<typeof creerFile>;

/** Un titre du catalogue local ou déjà dans la bibliothèque. */
export interface TitreConnu {
  id: string;
  titre?: string;
  original?: string;
  annee?: number | null;
  tmdb?: { id: number; media: string } | null;
}

/** Titre prêt à être enregistré : « Déjà vu » sans note, ou « vu » avec étoiles (Letterboxd, Trakt). */
export interface TitreImporte {
  id: string;
  titre: string;
  annee: number | null;
  type: 'film' | 'serie';
  statut: 'deja_vu' | 'vu';
  etoiles: number | null;
  tmdb: { id: number; media: MediaTmdb };
  poster?: string;
  source: 'import';
  /** Source du fichier (netflix, letterboxd, trakt), pour la mesure. */
  origine: LigneImport['source'];
}

export interface NonReconnu {
  ligne: LigneImport;
  raison: 'introuvable' | 'erreur';
}

export interface OptionsRapprochement {
  recherche: RechercheTmdb;
  /** Catalogue local (titres déjà connus de l'appli) : un titre trouvé ici n'appelle pas TMDB. */
  catalogue?: readonly TitreConnu[];
  /** Titres déjà dans la bibliothèque de la personne : jamais réimportés (leurs notes ne sont pas écrasées). */
  bibliotheque?: readonly TitreConnu[];
  horloge?: Horloge;
  parMinute?: number;
  /** Nouvelles tentatives après une erreur de recherche (défaut 2), avec une pause croissante (2 s, 4 s…). */
  essaisSupplementaires?: number;
  /** Appelé après chaque ligne traitée. */
  progres?: (fait: number, total: number) => void;
  /** Interrompt proprement : le résultat rend les lignes restantes pour une reprise. */
  signal?: { aborted: boolean };
}

export interface ResultatRapprochement {
  reconnus: TitreImporte[];
  nonReconnus: NonReconnu[];
  /** Lignes déjà dans la bibliothèque (ignorées). */
  dejaPresents: number;
  /** Appels envoyés à TMDB. */
  appels: number;
  /** Lignes non traitées si l'importation a été interrompue (à repasser pour reprendre). */
  restantes: LigneImport[];
}

const cleTmdb = (media: string, id: number) => `${media}:${id}`;

function slug(texte: string): string {
  return normaliser(texte).replace(/ /g, '-').slice(0, 60);
}

/** Choisit le candidat dont le titre (ou le titre original) est identique au titre cherché, à un an près. */
export function choisirCandidat(
  ligne: LigneImport,
  candidats: readonly CandidatTmdb[],
): CandidatTmdb | null {
  const voulu = normaliser(ligne.titre);
  if (voulu === '') return null;
  const valables = candidats.filter((c) => {
    if (ligne.media !== null && c.media !== ligne.media && ligne.source !== 'netflix') return false;
    const egal =
      normaliser(c.titre) === voulu ||
      (c.titreOriginal !== undefined && normaliser(c.titreOriginal) === voulu);
    if (!egal) return false;
    if (ligne.annee !== null && typeof c.annee === 'number' && Math.abs(c.annee - ligne.annee) > 1)
      return false;
    return true;
  });
  // Préfère le média attendu, puis l'année exacte, puis l'ordre de TMDB (le plus pertinent d'abord).
  const note = (c: CandidatTmdb) =>
    (ligne.media !== null && c.media === ligne.media ? 2 : 0) +
    (ligne.annee !== null && c.annee === ligne.annee ? 1 : 0);
  let meilleur: CandidatTmdb | null = null;
  for (const c of valables) if (meilleur === null || note(c) > note(meilleur)) meilleur = c;
  return meilleur;
}

export async function rapprocher(
  lignes: readonly LigneImport[],
  options: OptionsRapprochement,
): Promise<ResultatRapprochement> {
  const horloge = options.horloge ?? horlogeReelle;
  const file = creerFile({ parMinute: options.parMinute, horloge });
  const essais = options.essaisSupplementaires ?? 2;
  const catalogue = options.catalogue ?? [];
  const bibliotheque = options.bibliotheque ?? [];

  const presents = new Set<string>();
  const presentsTitres = new Set<string>();
  for (const t of bibliotheque) {
    if (t.tmdb) presents.add(cleTmdb(t.tmdb.media, t.tmdb.id));
    presentsTitres.add(`${normaliser(t.original ?? t.titre ?? '')}:${t.annee ?? ''}`);
    if (t.titre) presentsTitres.add(`${normaliser(t.titre)}:${t.annee ?? ''}`);
  }
  const localParTitre = new Map<string, TitreConnu>();
  for (const t of catalogue) {
    if (!t.tmdb) continue;
    for (const nom of [t.titre, t.original]) {
      if (nom) localParTitre.set(`${normaliser(nom)}:${t.tmdb.media}`, t);
    }
  }

  const reconnus = new Map<string, TitreImporte>();
  const nonReconnus: NonReconnu[] = [];
  const restantes: LigneImport[] = [];
  const dejaCherche = new Map<string, Promise<CandidatTmdb[] | 'erreur'>>();
  const ids = new Set<string>();
  let dejaPresents = 0;
  let appels = 0;
  let fait = 0;

  async function chercher(ligne: LigneImport): Promise<CandidatTmdb[] | 'erreur'> {
    const cle = `${normaliser(ligne.titre)}:${ligne.annee ?? ''}:${ligne.media ?? ''}`;
    const enCours = dejaCherche.get(cle);
    if (enCours) return enCours;
    const p = (async () => {
      for (let essai = 0; essai <= essais; essai++) {
        try {
          return await file.executer(() => {
            appels++;
            return options.recherche({
              titre: ligne.titre,
              annee: ligne.annee,
              media: ligne.media,
            });
          });
        } catch {
          if (essai < essais) await horloge.attendre(2000 * 2 ** essai);
        }
      }
      return 'erreur' as const;
    })();
    dejaCherche.set(cle, p);
    return p;
  }

  function ajouter(
    ligne: LigneImport,
    c: {
      id: number;
      media: MediaTmdb;
      titre: string;
      annee: number | null;
      poster?: string | null;
    },
  ) {
    const cle = cleTmdb(c.media, c.id);
    if (presents.has(cle)) {
      dejaPresents++;
      return;
    }
    const nouveau: TitreImporte = {
      id: '',
      titre: c.titre,
      annee: c.annee,
      type: c.media === 'tv' ? 'serie' : 'film',
      statut: ligne.etoiles !== null ? 'vu' : 'deja_vu',
      etoiles: ligne.etoiles,
      tmdb: { id: c.id, media: c.media },
      source: 'import',
      origine: ligne.source,
    };
    if (c.poster) nouveau.poster = c.poster;
    const existant = reconnus.get(cle);
    if (existant) {
      if (existant.etoiles === null && nouveau.etoiles !== null) {
        nouveau.id = existant.id;
        reconnus.set(cle, nouveau);
      }
      return;
    }
    // Audit 2.9 : sans lettre latine ni chiffre, l'identifiant TMDB (jamais « -2021 »).
    let id = slug(c.titre) ? `${slug(c.titre)}-${c.annee ?? ''}` : `tmdb-${c.media}-${c.id}`;
    if (ids.has(id)) id = `${id}-${c.id}`;
    ids.add(id);
    nouveau.id = id;
    reconnus.set(cle, nouveau);
  }

  for (const ligne of lignes) {
    if (options.signal?.aborted) {
      restantes.push(ligne);
      continue;
    }
    // 1. Identifiant fourni par la source (Trakt) : aucun appel.
    if (ligne.tmdbId !== null && ligne.media !== null) {
      ajouter(ligne, {
        id: ligne.tmdbId,
        media: ligne.media,
        titre: ligne.titre,
        annee: ligne.annee,
      });
    } else if (
      presentsTitres.has(`${normaliser(ligne.titre)}:${ligne.annee ?? ''}`) &&
      ligne.annee !== null
    ) {
      // 2. Déjà dans la bibliothèque (même titre, même année) : rien à faire.
      dejaPresents++;
    } else {
      // 3. Catalogue local.
      const medias: MediaTmdb[] = ligne.media ? [ligne.media] : ['movie', 'tv'];
      let local: TitreConnu | undefined;
      for (const m of medias) {
        const t = localParTitre.get(`${normaliser(ligne.titre)}:${m}`);
        if (
          t &&
          (ligne.annee === null ||
            typeof t.annee !== 'number' ||
            Math.abs(t.annee - ligne.annee) <= 1)
        ) {
          local = t;
          break;
        }
      }
      if (local?.tmdb) {
        ajouter(ligne, {
          id: local.tmdb.id,
          media: local.tmdb.media === 'tv' ? 'tv' : 'movie',
          titre: local.titre ?? ligne.titre,
          annee: local.annee ?? ligne.annee,
        });
      } else {
        // 4. TMDB, par la file limitée.
        const candidats = await chercher(ligne);
        if (candidats === 'erreur') nonReconnus.push({ ligne, raison: 'erreur' });
        else {
          const c = choisirCandidat(ligne, candidats);
          if (c)
            ajouter(ligne, {
              id: c.id,
              media: c.media,
              titre: c.titre,
              annee: c.annee ?? ligne.annee,
              poster: c.poster,
            });
          else nonReconnus.push({ ligne, raison: 'introuvable' });
        }
      }
    }
    fait++;
    options.progres?.(fait, lignes.length);
  }
  return { reconnus: [...reconnus.values()], nonReconnus, dejaPresents, appels, restantes };
}
