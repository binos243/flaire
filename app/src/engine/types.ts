/* Types du moteur Flair. Les titres viennent de js/seed.js, js/library.js, js/catalog.js et du cloud :
   tous les champs sauf l'id sont optionnels, le moteur sait s'en passer. */

export type TraitKey =
  | 'eni'
  | 'ruse'
  | 'emp'
  | 'com'
  | 'ado'
  | 'act'
  | 'sat'
  | 'proc'
  | 'lent'
  | 'tot'
  | 'ryt'
  | 'real'
  | 'fin'
  | 'rom'
  | 'emo'
  | 'peur'
  | 'feel';
export type TraitKind = 'moteur' | 'tueur' | 'modif' | 'gout';

export interface Trait {
  k: TraitKey;
  label: string;
  court: string;
  kind: TraitKind;
  desc: string;
}
export interface Feat {
  k: string;
  label: string;
  m: number;
  s: number;
}

export type Traits = Partial<Record<string, number>>;

export interface Title {
  id: string;
  titre?: string;
  original?: string;
  annee?: number | null;
  type?: string;
  statut?: string;
  statut_prod?: string;
  note?: number | null;
  etoiles?: number | null;
  t?: Traits;
  genres?: string[];
  tags?: string[];
  kw?: string[];
  genreIds?: number[];
  tInf?: boolean;
  collection?: { id?: number | string; name?: string } | null;
  tmdb?: { id: number; media: string } | null;
  vote?: number;
  votes?: number | null;
  cf?: number;
  notoriete?: number;
  plateformes?: string[];
  saisons?: number | null;
  episodes?: number | null;
  duree?: number | null;
  sortie?: string;
  prev?: { m?: number } | null;
  raisons?: string[];
  /* clés « media:id » des titres que TMDB recommande à partir de celui-ci, dans l'ordre TMDB (40 au plus) */
  voisins?: string[];
  voisinsMaj?: number;
  [extra: string]: unknown;
}

export interface Target {
  y: number;
  w: number;
}

export interface PriorOverrides {
  _s?: Record<string, number>;
  [k: string]: number | Record<string, number> | undefined;
}
export interface Prior {
  m: number;
  s: number;
}

export interface Item {
  t: Title;
  id: string;
  type: string | undefined;
  v: number[];
  g: Record<string, number>;
}

export interface Row {
  t: Title;
  x: number[];
  y: number;
  w: number;
  it: Item;
  seen: boolean;
}

export interface Near {
  id: string;
  titre: string | undefined;
  y: number;
  sim: number;
}
export interface KnnResult {
  m: number;
  support: number;
  near: Near[];
}

export interface CollectifEntry {
  n: number;
  ecart?: number;
  cf?: number | null;
  poids?: number;
}
export type CollectifMap = Record<string, CollectifEntry>;

export interface Model {
  mu: number[];
  S: number[][];
  rows: Row[];
  mean: number;
  xbar: number[];
  alpha: number;
  n: number;
  priors: PriorOverrides | null;
  collectif: CollectifMap | null;
  voisins?: VoisinsModel | null;
  /* goûts durables tirés des raisons données en notant (goutsOf) */
  gouts?: Gouts;
}

export interface GoutLigne {
  /** Un trait (« lent »…) ou « genre:ID ». */
  cle: string;
  sens: 1 | -1;
  n: number;
}
export interface Gouts {
  pref: Record<string, number>;
  pen: Record<number, number>;
  liste: GoutLigne[];
}

/* Signal « voisins TMDB » : idx[h][r] = proximité (0 à 1) du titre noté r avec h, d'après les recommandations TMDB. */
export interface VoisinsModel {
  idx: Record<string, Record<string, number>>;
  y: Record<string, number>;
  titre: Record<string, string | undefined>;
  /** Poids de chaque titre source (0,3 si déception expliquée par une raison, sinon 1). */
  poids?: Record<string, number>;
  actif: boolean;
}
export interface VoisinsInfo {
  den: number;
  y: number;
  aimes: string[];
}

/* dejaVuPoids : poids du signal « Déjà vu » dans l'apprentissage (par défaut DEJA_VU_POIDS, choisi par validation croisée).
   Réglable pour la mesure seulement ; un titre Déjà vu n'est jamais compté comme une note. */
export interface TrainOptions {
  collectif?: boolean;
  dejaVuPoids?: number;
}
export interface EvalOptions {
  priors?: PriorOverrides | null;
  grid?: number[];
  dejaVuPoids?: number;
}

export interface EvalDetail {
  id: string;
  titre: string | undefined;
  y: number;
  mb: number;
  mk: number;
  base: number;
  sd: number;
  m?: number;
}
export interface EvalResult {
  n: number;
  alpha: number;
  acc: number;
  accBase: number;
  cover: number;
  accSure: number | null;
  coverLike: number;
  accSureLike: number | null;
  mae: number;
  maeBase: number;
  cls: number;
  clsBase: number;
  details: EvalDetail[];
}

export interface Flag {
  k: string;
  txt: string;
}
export interface Contrib {
  k: string;
  label: string;
  present: boolean;
  v: number;
}
export interface Saga {
  nom: string;
  n: number;
  y: number;
}
/* « Comme X » : un titre noté Bien ou Adoré qui partage au moins 2 traits forts (audit 2.2). */
export interface Comme {
  id: string;
  titre: string | undefined;
  y: number;
  traits: string[];
}
export interface CollectifInfo {
  n: number;
  jumeaux: boolean;
  poids: number;
  d: number;
}

export interface Prediction {
  m: number;
  sd: number;
  epi: number;
  bayes: number;
  knn: number;
  support: number;
  pLove: number;
  pHate: number;
  pLike: number;
  /* déplacement dû à la note du public (moyenne bayésienne, 2.1), en points ; 0 sans note publique */
  pub: number;
  saga: Saga | null;
  collectif: CollectifInfo | null;
  /* absent quand le signal voisins TMDB est inactif */
  voisins?: VoisinsInfo | null;
  /* absent quand aucune raison ne pèse sur ce titre */
  gouts?: { adj: number; cle: string | null };
  partage: string[];
  comme: Comme[];
  sure: boolean;
  sureNo: boolean;
  domaine: boolean;
  hors: string[];
  stars: number;
  classe: string;
  cap: boolean;
  trap: boolean;
  motor: boolean;
  contrib: Contrib[];
  near: Near[];
  nearAll: Near[];
  flags: Flag[];
  conf: string;
}

export interface RankOptions {
  n?: number;
  lambda?: number | null;
  strict?: boolean;
  explore?: boolean;
  seed?: string;
  minYear?: number | null;
  toutAcces?: boolean;
}
export interface RankedItem {
  t: Title;
  p: Prediction;
  slot: string;
}

export interface RowsOptions {
  minYear?: number | null;
  type?: string;
  platforms?: string[];
  seed?: string;
  toutAcces?: boolean;
}
export interface ShelfItem {
  t: Title;
  p: Prediction;
  slot?: string;
}
export interface Shelf {
  id: string;
  titre: string;
  sous: string;
  items: ShelfItem[];
}

export interface PlannerEntry {
  plateforme: string;
  n: number;
  heures: number;
  valeur: number;
  titres: { t: Title; p: Prediction }[];
  abonne: boolean;
}
export interface Weight {
  k: string;
  label: string;
  mean: number;
  lo: number;
  hi: number;
  prior: number;
}
export interface TraitStat {
  label: string;
  n: number;
  love: number;
  bad: number;
  k?: string;
  kind?: TraitKind;
}
export interface HonestyPair {
  id: string;
  titre: string | undefined;
  prevu: number;
  reel: number;
}
export interface Honesty {
  n: number;
  mae: number | null;
  acc: number | null;
  pairs: HonestyPair[];
}

export interface Questionnaire {
  reponses?: Record<string, number | string>;
  format?: string;
}
export interface Population {
  n: number;
  mu: Record<string, number>;
}
export interface ExportedModel {
  n: number;
  mu: Record<string, number>;
  at: number;
}
export interface DemoResult {
  model: Model;
  items: RankedItem[];
}
export interface Snapshot {
  m: number;
  sd: number;
  sure: boolean;
  at: number;
}
