/* Flair, moteur de recommandation. Aucun accès au DOM ni au réseau : fonctions pures.
   Modèle hybride à deux étages, pensé pour un seul utilisateur et une centaine de notes :
   1. Régression bayésienne (prior = grille du rapport de goûts, mise à jour par chaque note).
   2. Voisins proches sur l'ADN des titres (13 traits étiquetés, 4 tirés de TMDB, genres et mots-clés).
   Le mélange des deux est choisi par validation leave-one-out sur tes propres notes.
   Puis règles métier (plafond des enquêtes réalistes, pièges), diversité MMR et exploration (Thompson).

   Port TypeScript de js/engine.js : mêmes calculs, mêmes constantes, même ordre des opérations. */

import { adnDeduit, sansAdn } from './infer';
import type {
  CollectifInfo,
  CollectifMap,
  Comme,
  Contrib,
  DemoResult,
  EvalDetail,
  EvalOptions,
  EvalResult,
  ExportedModel,
  Feat,
  Flag,
  GoutLigne,
  Gouts,
  Honesty,
  HonestyPair,
  Item,
  KnnResult,
  Model,
  PlannerEntry,
  Population,
  Prediction,
  Prior,
  PriorOverrides,
  Questionnaire,
  RankedItem,
  RankOptions,
  Row,
  RowsOptions,
  Saga,
  Shelf,
  ShelfItem,
  Snapshot,
  Target,
  Title,
  TrainOptions,
  Trait,
  TraitStat,
  VoisinsInfo,
  VoisinsModel,
  Weight,
} from './types';

export type * from './types';

const TRAITS: Trait[] = [
  {
    k: 'eni',
    label: 'Énigme ou jeu à règles',
    court: 'Énigme',
    kind: 'moteur',
    desc: 'Une question centrale qui obsède (mystère, boucle temporelle, monde inexpliqué) ou un jeu à règles (jeu mortel, échecs, énigme à résoudre).',
  },
  {
    k: 'ruse',
    label: 'Le plus malin de la pièce',
    court: 'Ruse',
    kind: 'moteur',
    desc: "Un personnage brillant qui gagne par l'intelligence, la ruse ou la manipulation (génie, escroc, mentaliste), pas par les muscles.",
  },
  {
    k: 'emp',
    label: "L'emprise",
    court: 'Emprise',
    kind: 'moteur',
    desc: "Une emprise qui se resserre sur une vie ordinaire : harceleur, intrus, obsession, manipulation, vue de l'intérieur.",
  },
  {
    k: 'com',
    label: 'Comédie chaleureuse',
    court: 'Comédie',
    kind: 'moteur',
    desc: "Comédie au premier degré, chaleureuse, sans cynisme (bande d'amis, famille, duo improbable).",
  },
  {
    k: 'ado',
    label: 'Adolescence et surnaturel',
    court: 'Surnaturel',
    kind: 'moteur',
    desc: 'Adolescentes, hystérie collective, surnaturel ambigu, pouvoirs qui se révèlent.',
  },
  {
    k: 'act',
    label: "Grand spectacle d'action",
    court: 'Action',
    kind: 'tueur',
    desc: "Le spectacle d'action (poursuites, explosions, combats, effets) est le cœur du titre.",
  },
  {
    k: 'sat',
    label: 'Satire ou ironie',
    court: 'Satire',
    kind: 'tueur',
    desc: 'Satire, ironie ou cynisme sur la société ; le titre se moque ou donne une leçon.',
  },
  {
    k: 'proc',
    label: 'Une affaire par épisode',
    court: 'Procédural',
    kind: 'tueur',
    desc: 'Série procédurale : une affaire bouclée par épisode, étirée sur des saisons.',
  },
  {
    k: 'lent',
    label: 'Ça traîne',
    court: 'Lenteur',
    kind: 'tueur',
    desc: "Rythme lent, énigme qui s'étire, épisodes de remplissage : « trop long ».",
  },
  {
    k: 'tot',
    label: 'Énigme dévoilée trop tôt',
    court: 'Dévoilée',
    kind: 'tueur',
    desc: 'Le mystère est expliqué tôt (premier tiers, première saison), puis le titre devient autre chose.',
  },
  {
    k: 'ryt',
    label: 'Un retournement par épisode',
    court: 'Rythme',
    kind: 'modif',
    desc: 'Une réponse ou un retournement à chaque épisode ou séquence : ça avance vite.',
  },
  {
    k: 'real',
    label: 'Enquête réaliste à retournement',
    court: 'Enquête à rebondissements',
    kind: 'modif',
    desc: 'Thriller ou enquête réaliste dont le sel est un retournement final (Harlan Coben, Gone Girl).',
  },
  {
    k: 'fin',
    label: 'Histoire bouclée',
    court: 'Bouclée',
    kind: 'modif',
    desc: "L'histoire a une vraie fin (mini-série, série terminée, film). 0 si annulée sur un cliffhanger ou toujours sans fin.",
  },
  /* Quatre traits tirés des genres et des mots-clés TMDB (audit du 14/12, 2.0) : calculés à la volée pour tout titre,
     sans étiquette à la main (voir traitsTmdb). Ils servent à tout le monde, pas seulement au goût d'Aubin. */
  {
    k: 'rom',
    label: 'Romance',
    court: 'Romance',
    kind: 'gout',
    desc: "Une histoire d'amour au cœur du titre (romance, comédie romantique, triangle amoureux).",
  },
  {
    k: 'emo',
    label: 'Émotion',
    court: 'Émotion',
    kind: 'gout',
    desc: 'Un drame qui serre le cœur : deuil, maladie, famille, larmes.',
  },
  {
    k: 'peur',
    label: 'Frisson ou horreur',
    court: 'Frisson',
    kind: 'gout',
    desc: 'Peur, épouvante, tension qui fait sursauter (horreur, fantômes, tueur).',
  },
  {
    k: 'feel',
    label: 'Feel-good',
    court: 'Feel-good',
    kind: 'gout',
    desc: 'Un titre qui fait du bien : chaleureux, optimiste, à voir en famille ou entre amis.',
  },
];
const TK: string[] = TRAITS.map((t) => t.k);

/* Variables du modèle linéaire. m et s : moyenne et écart-type du prior, sur l'échelle de 1 à 10.
   Les moyennes reprennent la régression du rapport du 9 décembre (effets x 2,3 pour passer des classes à la note sur 10). */
const FEATS: Feat[] = [
  { k: 'b', label: 'Base', m: 6.0, s: 1.5 },
  { k: 'eni', label: 'Énigme ou jeu à règles', m: 0.6, s: 1 },
  { k: 'ruse', label: 'Le plus malin de la pièce', m: 0.6, s: 1 },
  { k: 'emp', label: "L'emprise", m: 0.8, s: 1 },
  { k: 'empf', label: "L'emprise en film", m: -1.5, s: 1 },
  { k: 'com', label: 'Comédie chaleureuse', m: 0.6, s: 1 },
  { k: 'ado', label: 'Adolescence et surnaturel', m: 0.6, s: 1 },
  { k: 'act', label: "Grand spectacle d'action", m: -2.2, s: 1 },
  { k: 'sat', label: 'Satire ou ironie', m: -2.2, s: 1 },
  { k: 'proc', label: 'Une affaire par épisode', m: -0.8, s: 1 },
  { k: 'lent', label: 'Ça traîne', m: -1.5, s: 1 },
  { k: 'tot', label: 'Énigme dévoilée trop tôt', m: -1.2, s: 1 },
  { k: 'ryt', label: 'Un retournement par épisode', m: 1.0, s: 1 },
  { k: 'real', label: 'Enquête réaliste à retournement', m: -0.3, s: 1 },
  { k: 'fin', label: 'Histoire bouclée', m: 0.4, s: 1 },
  { k: 'serie', label: 'Format série', m: -0.3, s: 0.8 },
  { k: 'mot', label: 'Au moins un moteur', m: 1.2, s: 1 },
  { k: 'tue', label: 'Un tueur présent', m: -1.2, s: 1 },
  { k: 'rom', label: 'Romance', m: 0, s: 1 },
  { k: 'emo', label: 'Émotion', m: 0, s: 1 },
  { k: 'peur', label: 'Frisson ou horreur', m: 0, s: 1 },
  { k: 'feel', label: 'Feel-good', m: 0, s: 1 },
];
/* Libellé quand le trait est absent (sa contribution vient alors de son absence). */
const ABS: Record<string, string> = {
  eni: "Pas d'énigme au centre",
  ruse: 'Personne ne gagne par la ruse',
  emp: "Pas d'emprise",
  empf: "Pas d'emprise en film",
  com: 'Pas de comédie chaleureuse',
  ado: 'Pas de surnaturel adolescent',
  act: "Pas de grand spectacle d'action",
  sat: 'Pas de satire',
  proc: 'Pas une affaire par épisode',
  lent: 'Ne traîne pas',
  tot: "L'énigme tient jusqu'au bout",
  ryt: 'Peu de retournements',
  real: "Plus qu'une simple enquête",
  fin: 'Pas de vraie fin',
  serie: 'Format film',
  mot: 'Aucun moteur',
  tue: 'Aucun tueur',
  rom: "Pas d'histoire d'amour",
  emo: 'Peu de place aux larmes',
  peur: 'Aucun frisson',
  feel: 'Pas un titre doudou',
};
const D = FEATS.length;
const FI: Record<string, number> = {};
FEATS.forEach((f, i) => {
  FI[f.k] = i;
});
const SIG2 = 1.5 * 1.5; // bruit d'une note sur 10
const LOVE = 7.75,
  LIKE = 5.5,
  SURE = 0.95; // SURE : seuil du mode « sûr » (probabilité d'aimer) // seuils : adoré (8 et plus), aimé (bien ou mieux)
const CLASSES = ['Rejeté', 'Bof', 'Bien', 'Adoré'];

/* ---------- utilitaires ---------- */
function clamp(x: number, a: number, b: number): number {
  return x < a ? a : x > b ? b : x;
}
/* Bornage doux : au-delà de 9 (ou en deçà de 2), la note s'approche de 10 (ou de 1) sans l'atteindre. */
function soft(m: number): number {
  return m > 9
    ? 9 + (1 - Math.exp(-(m - 9))) * 0.95
    : m < 2
      ? 2 - (1 - Math.exp(-(2 - m))) * 0.95
      : m;
}
function tv(t: Title | null | undefined, k: string): number {
  const T = (t && t.t) || {};
  const v = +(T[k] as number);
  if (isFinite(v) && T[k] != null) return clamp(Math.round(v), 0, 3);
  if (!t) return 0;
  if (TMDB_K[k]) return traitsTmdb(t)[k]!;
  return sansAdn(t) ? adnDeduit(t)[k] || 0 : 0; // titre sans étiquette : traits déduits à la volée (audit 2.3)
}

/* ---------- traits tirés de TMDB (romance, émotion, frisson, feel-good) ---------- */
/* Genres TMDB (films et séries) : romance 10749, drame 18, horreur 27, thriller 53, comédie 35, famille 10751,
   animation 16, crime 80, feuilleton 10766, enfants 10762. Mots-clés : anglais (TMDB) ou français (bibliothèque),
   comparés sans accents ni majuscules. Chaque mot-clé reconnu ajoute son poids ; les mots-clés comptent 2 au plus. */
const TMDB_K: Record<string, 1> = { rom: 1, emo: 1, peur: 1, feel: 1 };
const MOTS_TMDB: Record<string, [RegExp, number][]> = {
  rom: [
    [
      /\b(romance|romantic|love story|love triangle|first love|forbidden love|falling in love|lovers|love affair|amour|romantique|coup de foudre)\b/,
      1,
    ],
    [/\b(wedding|marriage|mariage|dating|soulmate|couple)\b/, 0.5],
  ],
  emo: [
    [
      /\b(tearjerker|grief|mourning|deuil|bereavement|terminal illness|cancer|tragedy|tragedie|heartbreak|emotional|emouvant|melodrama|melodrame|death of (a|his|her) (child|mother|father|wife|husband|son|daughter))\b/,
      1,
    ],
    [/\b(illness|maladie|loneliness|solitude|family drama|drame familial|redemption|loss)\b/, 0.5],
  ],
  peur: [
    [
      /\b(horror|horreur|epouvante|haunted|hantee|hante|slasher|ghost|fantome|demon|possession|exorcism|zombie|monster|monstre|creature|vampire|werewolf|serial killer|tueur en serie|terror)\b/,
      1,
    ],
    [
      /\b(suspense|psychological thriller|survival|paranoia|stalker|home invasion|nightmare)\b/,
      0.5,
    ],
  ],
  feel: [
    [
      /\b(feel good|heartwarming|uplifting|wholesome|inspirational|inspiring|found family|reconfortant|optimiste|christmas|noel)\b/,
      1,
    ],
    [/\b(friendship|amitie|underdog|road trip|sitcom|bande d amis)\b/, 0.5],
  ],
};
const CACHE_TMDB = new WeakMap<object, { cle: string; v: Record<string, number> }>();
function traitsTmdb(t: Title): Record<string, number> {
  const gid = t.genreIds || [],
    mots = (t.kw || []).concat(t.tags || [], t.genres || []);
  const cle = gid.join(',') + '|' + mots.length + '|' + (t.type || '');
  const c = CACHE_TMDB.get(t);
  if (c && c.cle === cle) return c.v;
  const g = (id: number): boolean => gid.indexOf(id) >= 0;
  const txt = mots.map(norm);
  const s: Record<string, number> = { rom: 0, emo: 0, peur: 0, feel: 0 };
  Object.keys(MOTS_TMDB).forEach((k) => {
    let hit = 0;
    MOTS_TMDB[k]!.forEach((r) => {
      if (txt.some((w) => r[0].test(w))) hit += r[1];
    });
    s[k]! += Math.min(2, hit);
  });
  if (g(10749)) s.rom! += 2;
  if (g(10766)) s.rom! += 1;
  if (g(18)) s.emo! += 1;
  if (g(18) && g(10749)) s.emo! += 0.5;
  if (g(27)) s.peur! += 2.5;
  if (g(53)) s.peur! += 1;
  if (g(35)) s.feel! += 1;
  if (g(10751)) s.feel! += 1;
  if (g(16)) s.feel! += 0.5;
  if (g(35) && g(10749)) s.feel! += 0.5;
  if (g(27) || g(53) || g(80)) s.feel = Math.min(s.feel!, 0.4); // ni peur ni crime dans un titre doudou
  if (g(35) && !g(18)) s.emo = Math.min(s.emo!, 1);
  const v: Record<string, number> = {};
  Object.keys(s).forEach((k) => {
    v[k] = clamp(Math.round(s[k]!), 0, 3);
  });
  CACHE_TMDB.set(t, { cle: cle, v: v });
  return v;
}
function norm(s?: unknown): string {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' et ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
function erf(x: number): number {
  const s = x < 0 ? -1 : 1;
  x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-x * x);
  return s * y;
}
function Phi(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}
function dot(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i]! * b[i]!;
  return s;
}
function quad(S: number[][], x: number[]): number {
  let s = 0;
  for (let i = 0; i < x.length; i++) {
    if (!x[i]) continue;
    let r = 0;
    for (let j = 0; j < x.length; j++) r += S[i]![j]! * x[j]!;
    s += x[i]! * r;
  }
  return s;
}
function inv(M: number[][]): number[][] {
  const n = M.length,
    A = M.map((r, i) => {
      const e: number[] = new Array(n).fill(0);
      e[i] = 1;
      return r.slice().concat(e);
    });
  let r: number, k: number;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (r = c + 1; r < n; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[p]![c]!)) p = r;
    const tmp = A[c]!;
    A[c] = A[p]!;
    A[p] = tmp;
    const d = A[c]![c] || 1e-12;
    for (k = 0; k < 2 * n; k++) A[c]![k]! /= d;
    for (r = 0; r < n; r++) {
      if (r === c) continue;
      const f = A[r]![c];
      if (!f) continue;
      for (k = 0; k < 2 * n; k++) A[r]![k]! -= f * A[c]![k]!;
    }
  }
  return A.map((r) => r.slice(n));
}
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(r: () => number): number {
  const u = r() || 1e-9,
    v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function hash(s: unknown): number {
  let h = 2166136261;
  s = String(s);
  for (let i = 0; i < (s as string).length; i++) {
    h ^= (s as string).charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/* ---------- notes ---------- */
function noteFromStars(s: number): number | null {
  return ({ 4: 9, 3: 6.5, 2: 4.5, 1: 2 } as Record<number, number>)[s] || null;
}
function starsFromNote(n: number): number {
  return n >= LOVE ? 4 : n >= LIKE ? 3 : n >= 3.5 ? 2 : 1;
}
function classLabel(n: number): string {
  return CLASSES[starsFromNote(n) - 1]!;
}
/* Valeur cible d'un titre pour l'apprentissage, ou null s'il n'apprend rien. */
function target(t: Title | null | undefined): Target | null {
  if (!t) return null;
  if (t.statut === 'vu' || t.statut === 'abandon') {
    if (typeof t.note === 'number' && t.note >= 1) return { y: t.note, w: 1 };
    if ((t.etoiles as number) >= 1)
      return { y: noteFromStars(t.etoiles as number) as number, w: 0.7 };
    if (t.statut === 'abandon') return { y: 4, w: 0.5 };
    return null;
  }
  if (t.statut === 'refuse') return { y: 3.5, w: 0.3 }; // « pas pour moi » sans l'avoir vu : signal négatif faible
  if (isSansPlus(t)) return { y: SANS_PLUS.y, w: SANS_PLUS.w };
  if (t.statut === 'deja_vu')
    return DEJA_VU_POIDS > 0 ? { y: 6.5 + DEJA_VU_BONUS, w: DEJA_VU_POIDS } : null; // y définitif : moyenne de la personne + bonus (rowsOf)
  return null;
}
function isRated(t: Title | null | undefined): boolean {
  return !!target(t) && (t as Title).statut !== 'refuse' && (t as Title).statut !== 'deja_vu';
}

/* ---------- Déjà vu ---------- */
/* Un titre « Déjà vu » (vu, sans note) n'est jamais compté comme une note : ni compteur, ni justesse, ni Valeur sûre.
   Il peut apporter un léger signal positif à la régression (la personne l'a choisi et regardé) :
   pseudo-note = sa moyenne + DEJA_VU_BONUS, de poids DEJA_VU_POIDS (une vraie note pèse 1). Jamais un voisin, jamais
   dans la moyenne. Poids choisi par validation croisée parmi DEJA_VU_GRILLE (docs/moteur-deja-vu.md) :
   aucun poids n'améliore la prédiction des autres titres, donc 0 (le titre n'apprend rien). */
export const DEJA_VU_GRILLE: readonly number[] = [0, 0.1, 0.2, 0.3];
export const DEJA_VU_POIDS = 0;
export const DEJA_VU_BONUS = 0.5;
function isDejaVu(t: Title | null | undefined): boolean {
  return !!t && t.statut === 'deja_vu' && !isSansPlus(t);
}
/* « Vu, sans plus » de l'accueil (statut deja_vu, source accueil, audit 2.7) : la personne dit l'avoir vu sans
   l'aimer vraiment. Il compte comme une note moyenne (5 sur 10, sous le seuil « Bien »), de poids 0,5 (une vraie
   note pèse 1) ; ce n'est pas une note : ni compteur, ni justesse (isRated, evaluate), jamais « titre parfait ». */
export const SANS_PLUS = { y: 5, w: 0.5 } as const;
function isSansPlus(t: Title | null | undefined): boolean {
  return !!t && t.statut === 'deja_vu' && t.source === 'accueil';
}
/* Recale la pseudo-note des titres Déjà vu sur la moyenne des seuls titres notés présents dans rows
   (recalculée dans chaque pli de evaluate : le titre prédit n'y entre pas). */
function dejaVuRecale(rows: Row[]): Row[] {
  if (!rows.some((r) => isDejaVu(r.t))) return rows;
  const y = (rows.some((r) => r.seen) ? meanY(rows) : 6.5) + DEJA_VU_BONUS;
  return rows.map((r) => (isDejaVu(r.t) ? Object.assign({}, r, { y: y }) : r));
}

/* ---------- représentation d'un titre ---------- */
function feats(t: Title): number[] {
  const g = (k: string): number => tv(t, k) / 3;
  const serie = t.type === 'serie' ? 1 : 0;
  const mot = Math.max(g('eni'), g('ruse'), serie ? g('emp') : g('emp') * 0.5, g('com'));
  const tue = Math.max(g('act'), g('sat'), g('proc'), g('lent'), g('tot'));
  return [
    1,
    g('eni'),
    g('ruse'),
    g('emp'),
    serie ? 0 : g('emp'),
    g('com'),
    g('ado'),
    g('act'),
    g('sat'),
    g('proc'),
    g('lent'),
    g('tot'),
    g('ryt'),
    g('real'),
    g('fin'),
    serie,
    mot,
    tue,
    g('rom'),
    g('emo'),
    g('peur'),
    g('feel'),
  ];
}
function vec(t: Title): number[] {
  return TK.map((k) => tv(t, k) / 3);
}
function tagset(t: Title): Record<string, number> {
  const s: Record<string, number> = {};
  (t.genres || []).concat(t.tags || [], t.kw || []).forEach((x) => {
    const n = norm(x);
    if (n) s[n] = 1;
  });
  return s;
}
function cos(u: number[], v: number[]): number {
  let a = 0,
    b = 0,
    c = 0;
  for (let i = 0; i < u.length; i++) {
    a += u[i]! * v[i]!;
    b += u[i]! * u[i]!;
    c += v[i]! * v[i]!;
  }
  return b && c ? a / Math.sqrt(b * c) : 0;
}
function jac(A: Record<string, number>, B: Record<string, number>): number {
  let i = 0,
    u = 0,
    k: string;
  for (k in A) {
    u++;
    if (B[k]) i++;
  }
  for (k in B) if (!A[k]) u++;
  return u ? i / u : 0;
}
function simItems(a: Item, b: Item): number {
  return 0.65 * cos(a.v, b.v) + 0.25 * jac(a.g, b.g) + 0.1 * (a.type === b.type ? 1 : 0);
}
function item(t: Title): Item {
  return { t: t, id: t.id, type: t.type, v: vec(t), g: tagset(t) };
}
function sim(a: Title, b: Title): number {
  return simItems(item(a), item(b));
}

/* ---------- apprentissage ---------- */
/* Prior de chaque personne : par défaut la grille du rapport d'Aubin ; pour un autre compte, celle tirée de son questionnaire. */
function priorsOf(over?: PriorOverrides | null): Prior[] {
  return FEATS.map((f) => {
    const ov = over ? over[f.k] : undefined;
    const m = typeof ov === 'number' ? ov : f.m;
    const os = over && over._s ? over._s[f.k] : undefined;
    const s = typeof os === 'number' ? os : f.s;
    return { m: m, s: s };
  });
}
function fit(rows: Pick<Row, 'x' | 'y' | 'w'>[], P?: Prior[]): { mu: number[]; S: number[][] } {
  P = P || priorsOf(null);
  const A: number[][] = [],
    b: number[] = new Array(D).fill(0);
  let i: number, j: number;
  for (i = 0; i < D; i++) {
    A.push(new Array(D).fill(0));
    A[i]![i] = 1 / (P[i]!.s * P[i]!.s);
    b[i] = P[i]!.m / (P[i]!.s * P[i]!.s);
  }
  rows.forEach((r) => {
    const w = r.w / SIG2,
      x = r.x;
    for (i = 0; i < D; i++) {
      if (!x[i]) continue;
      b[i]! += w * x[i]! * r.y;
      for (j = 0; j < D; j++) A[i]![j]! += w * x[i]! * x[j]!;
    }
  });
  const S = inv(A),
    mu = S.map((row) => dot(row, b));
  return { mu: mu, S: S };
}
function rowsOf(titles?: Title[] | null, dejaVuPoids?: number): Row[] {
  const out: Row[] = [],
    dv: Title[] = [];
  const wdv = typeof dejaVuPoids === 'number' ? dejaVuPoids : DEJA_VU_POIDS;
  (titles || []).forEach((t) => {
    if (isDejaVu(t)) {
      if (wdv > 0) dv.push(t);
      return;
    }
    const tg = target(t);
    if (tg)
      out.push({ t: t, x: feats(t), y: tg.y, w: tg.w, it: item(t), seen: t.statut !== 'refuse' });
  });
  dv.forEach((t) => {
    out.push({ t: t, x: feats(t), y: 0, w: wdv, it: item(t), seen: false });
  });
  return dejaVuRecale(out);
}
function knnRaw(rows: Row[], mean: number, it: Item, skipId: string | undefined): KnnResult {
  let c: { r: Row; s: number }[] = [];
  rows.forEach((r) => {
    if (!r.seen || r.t.id === skipId) return;
    c.push({ r: r, s: simItems(it, r.it) });
  });
  c.sort((a, b) => b.s - a.s);
  c = c.slice(0, 6);
  let num = 0,
    den = 0.15;
  c.forEach((x) => {
    const w = Math.max(0, x.s) ** 3;
    num += w * (x.r.y - mean);
    den += w;
  });
  return {
    m: mean + num / den,
    support: den - 0.15,
    near: c.map((x) => ({ id: x.r.t.id, titre: x.r.t.titre, y: x.r.y, sim: x.s })),
  };
}
function meanY(rows: Row[]): number {
  let s = 0,
    n = 0;
  rows.forEach((r) => {
    if (r.seen) {
      s += r.y;
      n++;
    }
  });
  return n ? s / n : 7;
}

/* Entraîne le modèle sur tous les titres connus. alpha (poids de la régression face aux voisins) vient de evaluate(). */
/* Apprentissage collectif : signal calculé par le serveur à partir des notes des autres testeurs (jamais les tiennes).
   cle -> {n : testeurs qui l'ont noté, ecart : écart moyen à leur propre moyenne, cf : prévision de tes « jumeaux de goût », poids}. */
let COLLECTIF: CollectifMap = {};
function setCollectif(map?: CollectifMap | null): void {
  COLLECTIF = map || {};
}
function cleOf(t: Title | null | undefined): string | null | undefined {
  return t && t.tmdb && t.tmdb.id ? t.tmdb.media + ':' + t.tmdb.id : t && t.id;
}
function train(
  titles?: Title[] | null,
  alpha?: number,
  priors?: PriorOverrides | null,
  opts?: TrainOptions,
): Model {
  const P = priorsOf(priors),
    rows = rowsOf(titles, opts && opts.dejaVuPoids),
    post = fit(rows, P),
    mean = meanY(rows);
  const seen = rows.filter((r) => r.seen);
  let xbar: number[] = new Array(D).fill(0);
  seen.forEach((r) => {
    for (let i = 0; i < D; i++) xbar[i]! += r.x[i]! / (seen.length || 1);
  });
  if (!seen.length) xbar = P.map((_p, i) => (i === 0 ? 1 : 0.3)); // aucun titre noté : moyenne neutre pour les explications
  return {
    mu: post.mu,
    S: post.S,
    rows: rows,
    mean: seen.length ? mean : 6.5,
    xbar: xbar,
    alpha: typeof alpha === 'number' ? alpha : 1,
    n: seen.length,
    priors: priors || null,
    collectif: opts && opts.collectif ? COLLECTIF : null,
    voisins: voisinsOf(titles),
    gouts: goutsOf(titles),
  }; // le signal collectif ne vaut que pour la personne connectée
}

/* ---------- Voisins TMDB (« ceux qui ont aimé X ont aimé Y ») ---------- */
/* Chaque titre noté r porte la liste TMDB de ses recommandations (t.voisins, clés « media:id », dans l'ordre).
   Un titre h cité à l'index i de r reçoit la proximité 1/(1+i/10) avec r. Le signal ne sert que si au moins
   VOISINS_MIN titres notés ont leur liste et qu'ils sont au moins VOISINS_PART des titres notés. */
export const POIDS_VOISINS = 0.7;
export const LAMBDA_VOISINS = 1;
const VOISINS_MIN = 10;
const VOISINS_PART = 0.6;
function voisinsOf(titles?: Title[] | null): VoisinsModel | null {
  const rated = (titles || []).filter(isRated);
  /* « Pas pour moi » et refus comptent aussi (18/12) : ce qu'on écarte fait baisser ses voisins. */
  const ecartes = (titles || []).filter(
    (t) => !isRated(t) && (t.statut === 'refuse' || t.statut === 'pas_pour_moi'),
  );
  const idx: VoisinsModel['idx'] = {},
    y: VoisinsModel['y'] = {},
    titre: VoisinsModel['titre'] = {},
    poidsDe: VoisinsModel['poids'] = {};
  let avec = 0;
  const moy = rated.length
    ? rated.reduce((a, r) => a + (target(r) as Target).y, 0) / rated.length
    : 0;
  /* Une déception qui s'explique par un défaut précis (raison donnée, autre que « pas mon genre ») est déjà apprise
     par l'ADN du titre (applyReasons) : on pénalise peu ses voisins (0,3). Sans raison, ou « pas mon genre » : poids entier. */
  const poids = (r: Title, yr: number): number =>
    yr < moy && r.raisons && r.raisons.length && r.raisons.indexOf('pas mon genre') < 0 ? 0.3 : 1;
  rated.forEach((r) => {
    const kr = cleOf(r) as string;
    y[kr] = (target(r) as Target).y;
    titre[kr] = r.titre;
    const w = poids(r, y[kr]!);
    poidsDe[kr] = w;
    if (!r.voisins || !r.voisins.length) return;
    avec++;
    r.voisins.forEach((h, i) => {
      const s = w / (1 + i / 10);
      if (!idx[h]) idx[h] = {};
      idx[h][kr] = Math.max(idx[h][kr] || 0, s);
    });
  });
  ecartes.forEach((r) => {
    if (!r.voisins || !r.voisins.length) return;
    const kr = cleOf(r) as string;
    y[kr] = 4; // comme un titre « bof »
    titre[kr] = r.titre;
    const w = poids(r, 4);
    poidsDe[kr] = w;
    r.voisins.forEach((h, i) => {
      const s = w / (1 + i / 10);
      if (!idx[h]) idx[h] = {};
      idx[h][kr] = Math.max(idx[h][kr] || 0, s);
    });
  });
  return {
    idx: idx,
    y: y,
    titre: titre,
    poids: poidsDe,
    actif: avec >= VOISINS_MIN && avec >= VOISINS_PART * rated.length,
  };
}

/* Validation honnête : chaque titre est prédit par un modèle entraîné sans lui. */
function evaluate(titles?: Title[] | null, opts?: EvalOptions | null): EvalResult {
  opts = opts || {};
  const P = priorsOf(opts.priors),
    rows = rowsOf(titles, opts.dejaVuPoids),
    seen = rows.filter((r) => r.seen && !isSansPlus(r.t));
  const res: EvalDetail[] = seen.map((r) => {
    const others = dejaVuRecale(rows.filter((o) => o !== r));
    const post = fit(others, P),
      mean = meanY(others);
    const mb = soft(dot(post.mu, r.x)),
      kr = knnRaw(others, mean, r.it, r.t.id),
      kn = kr.m;
    const epi = Math.sqrt(Math.max(0, quad(post.S, r.x))),
      sd = Math.sqrt(SIG2 * 0.8 + epi * epi + (kr.support < 0.3 ? 0.6 : 0));
    return {
      id: r.t.id,
      titre: r.t.titre,
      y: r.y,
      mb: mb,
      mk: clamp(kn, 1, 10),
      base: mean,
      sd: sd,
    };
  });
  const grid = opts.grid || [1];
  let best =
      grid[0]! /* régression seule : meilleure justesse en mode sûr ; les voisins servent aux explications */,
    bestErr = 1e9;
  // critère : d'abord le nombre d'erreurs « aimé ou pas », puis l'erreur absolue
  grid.forEach((a) => {
    let e = 0;
    res.forEach((r) => {
      const m = a * r.mb + (1 - a) * r.mk;
      e += (m >= LIKE !== r.y >= LIKE ? 100 : 0) + Math.abs(m - r.y);
    });
    if (e < bestErr) {
      bestErr = e;
      best = a;
    }
  });
  const n = res.length || 1;
  let ok = 0,
    okBase = 0,
    mae = 0,
    maeBase = 0,
    cls = 0,
    clsBase = 0,
    likes = 0;
  res.forEach((r) => {
    if (r.y >= LIKE) likes++;
  });
  const baseLike = likes >= n / 2;
  res.forEach((r) => {
    const rm = best * r.mb + (1 - best) * r.mk;
    r.m = rm;
    if (rm >= LIKE === r.y >= LIKE) ok++;
    if (baseLike === r.y >= LIKE) okBase++;
    mae += Math.abs(rm - r.y);
    maeBase += Math.abs(r.base - r.y);
    cls += Math.abs(starsFromNote(rm) - starsFromNote(r.y));
    clsBase += Math.abs(starsFromNote(r.base) - starsFromNote(r.y));
  });
  // Mode sûr : titres où la probabilité d'aimer (ou de ne pas aimer) dépasse 95 %
  let sureN = 0,
    sureOk = 0,
    sureLike = 0,
    sureLikeOk = 0;
  res.forEach((r) => {
    const rm = r.m as number;
    const pl = 1 - Phi((LIKE - rm) / r.sd);
    if (pl >= SURE || pl <= 1 - SURE) {
      sureN++;
      if (rm >= LIKE === r.y >= LIKE) sureOk++;
    }
    if (pl >= SURE) {
      sureLike++;
      if (r.y >= LIKE) sureLikeOk++;
    }
  });
  return {
    n: res.length,
    alpha: best,
    acc: ok / n,
    accBase: okBase / n,
    cover: sureN / n,
    accSure: sureN ? sureOk / sureN : null,
    coverLike: sureLike / n,
    accSureLike: sureLike ? sureLikeOk / sureLike : null,
    mae: mae / n,
    maeBase: maeBase / n,
    cls: cls / n,
    clsBase: clsBase / n,
    details: res,
  };
}

/* ---------- prédiction ---------- */
function flagsOf(t: Title): Flag[] {
  const f: Flag[] = [];
  if (tv(t, 'act') >= 2) f.push({ k: 'act', txt: "Grand spectacle d'action" });
  if (tv(t, 'sat') >= 2) f.push({ k: 'sat', txt: 'Satire ou ironie' });
  if (tv(t, 'proc') >= 2) f.push({ k: 'proc', txt: 'Une affaire par épisode' });
  if (tv(t, 'lent') >= 2) f.push({ k: 'lent', txt: 'Risque que ça traîne' });
  if (tv(t, 'tot') >= 2) f.push({ k: 'tot', txt: 'Énigme expliquée tôt' });
  if (t.type === 'serie' && tv(t, 'fin') <= 1)
    f.push({
      k: 'fin',
      txt: t.statut_prod === 'annulee' ? 'Annulée sans vraie fin' : 'Pas encore de fin',
    });
  if (t.type === 'film' && tv(t, 'emp') >= 2)
    f.push({ k: 'empf', txt: "L'emprise te prend moins en film" });
  if (t.type === 'serie' && (t.saisons || 0) >= 5)
    f.push({ k: 'long', txt: t.saisons + ' saisons' });
  return f;
}
function isTrap(t: Title): boolean {
  return (
    tv(t, 'act') >= 2 ||
    tv(t, 'sat') >= 2 ||
    tv(t, 'proc') >= 2 ||
    tv(t, 'lent') >= 2 ||
    tv(t, 'tot') >= 2
  );
}
function hasMotor(t: Title): boolean {
  return (
    tv(t, 'eni') >= 2 ||
    tv(t, 'ruse') >= 2 ||
    (tv(t, 'emp') >= 2 && t.type === 'serie') ||
    tv(t, 'com') >= 2
  );
}

/* ---------- moyenne bayésienne avec la note du public (audit 2.1) ---------- */
/* La note publique TMDB, lissée par son nombre de votes (PUB_C votes fictifs à PUB_M), sert de point d'appui,
   ramenée à ton échelle : ta moyenne + (note publique lissée − PUB_M).
   Poids de tes traits : n / (n + PUB_K), soit 0,29 à 5 notes et 0,81 à 50 notes ; le reste vient du public.
   Validation croisée (tests/mesure-vague2.test.ts), écart moyen sans → avec : notes d'Aubin 1,582 → 1,578 ;
   nouveau venu sur ses notes 1,978 → 1,971 (5 notes), 1,807 → 1,803 (15), 1,673 → 1,669 (50) ; profils simulés
   1,403 → 1,440 (5), 1,263 → 1,274 (15), 1,094 → 1,098 (50), sous la tolérance de 0,05. Ancrer sur la note publique
   brute dégradait les simulés de 0,18 : écarté. PUB_K = 6 fait un peu mieux (simulés 5 notes 1,419) mais
   s'éloigne du poids demandé : gardé à 12. Le classement, lui, reste personnel (scorePerso). */
const PUB_K = 12,
  PUB_C = 200,
  PUB_M = 7.0;
function notePublique(t: Title): number | null {
  if (typeof t.vote !== 'number' || !(t.vote > 0)) return null;
  const n = typeof t.votes === 'number' && t.votes > 0 ? t.votes : 0;
  return (n * t.vote + PUB_C * PUB_M) / (n + PUB_C);
}
function poidsTraits(n: number): number {
  return n / (n + PUB_K);
}

function predict(model: Model, t: Title): Prediction {
  const x = feats(t),
    mb = dot(model.mu, x),
    epi = Math.sqrt(Math.max(0, quad(model.S, x)));
  const kn = knnRaw(model.rows, model.mean, item(t), t.id),
    a = model.alpha;
  let m = a * mb + (1 - a) * kn.m,
    cap = false;
  /* ADN déduit des seuls mots-clés TMDB (titre hors catalogue) : la validation croisée sur tes 81 notes
     montre une surestimation moyenne de 0,35 point et une erreur plus grande qu'avec l'ADN étiqueté par Claude. */
  const inf = !!t.tInf || sansAdn(t); // traits déduits à la volée (2.3) : même prudence que tInf
  if (inf) m -= 0.35;
  const pub = notePublique(t);
  let dPub = 0;
  if (pub != null) {
    const w = poidsTraits(model.n),
      m0 = m;
    m = w * m + (1 - w) * (model.mean + pub - PUB_M);
    dPub = m - m0;
  }
  /* Domaine de validité. Le modèle n'a été testé que sur des titres que tu as choisi de regarder :
     tous ont une note publique TMDB d'au moins 6,2, au moins 150 votes, et aucun n'est un film d'animation.
     Hors de ce domaine, il extrapole : on le pénalise et il ne se dit jamais « sûr ». */
  /* Saga : si tu as noté d'autres titres de la même collection TMDB (Harry Potter, Fast & Furious…),
     ta note de la saga pèse lourd. Constat sur tes vraies notes : 4 étoiles à tous les Harry Potter, prévus à 6,5 sans ce signal. */
  let saga: Saga | null = null;
  const col = t.collection && t.collection.id;
  if (col) {
    const same = model.rows.filter(
      (r) => r.seen && r.t.id !== t.id && r.t.collection && r.t.collection.id === col,
    );
    if (same.length) {
      const ys = same.reduce((acc, r) => acc + r.y, 0) / same.length,
        w = Math.min(0.8, 0.5 + 0.1 * same.length);
      m = (1 - w) * m + w * ys;
      saga = { nom: (t.collection as { name?: string }).name || '', n: same.length, y: ys };
    }
  }
  /* Plus il y a de testeurs, plus ce signal pèse : jusqu'à 50 % quand des jumeaux de goût ont noté le titre. */
  let collectif: CollectifInfo | null = null;
  const cs = model.collectif && !isRated(t) ? model.collectif[cleOf(t) as string] : null;
  if (cs && cs.n) {
    let crowd: number, wc: number;
    if (cs.cf != null && (cs.poids as number) > 0) {
      crowd = model.mean + cs.cf;
      wc = Math.min(0.5, (cs.poids as number) / ((cs.poids as number) + 1.5));
    } else {
      crowd = model.mean + (cs.ecart || 0);
      wc = Math.min(0.25, cs.n / (cs.n + 6));
    }
    m = (1 - wc) * m + wc * crowd;
    collectif = {
      n: cs.n,
      jumeaux: cs.cf != null && (cs.poids as number) > 0,
      poids: wc,
      d: crowd - model.mean,
    };
  }
  let penalite = 0; // retraits « hors de ton domaine », gardés entiers après le mélange avec les voisins
  const gid = t.genreIds || [],
    hors: string[] = [];
  if (gid.indexOf(16) >= 0 || gid.indexOf(10762) >= 0) {
    hors.push("Animation : tu n'en as noté aucune");
    m -= 0.8;
    penalite += 0.8;
  }
  if (typeof t.vote === 'number' && t.vote > 0 && t.vote < 6.2) {
    hors.push(
      'Moins bien reçu que tout ce que tu as vu (' +
        t.vote.toFixed(1).replace('.', ',') +
        ' auprès du public)',
    );
    m -= (6.2 - t.vote) * 1.5;
    penalite += (6.2 - t.vote) * 1.5;
  }
  if (typeof t.votes === 'number' && t.votes < 150) hors.push('Peu connu : prévision moins sûre');
  if (inf) hors.push('Prévision faite avec peu d’informations');
  if (tv(t, 'real') >= 2 && tv(t, 'emp') < 3 && tv(t, 'eni') < 3 && tv(t, 'ruse') < 3 && m > 8.2) {
    m = 8.2;
    cap = true;
  }
  m = soft(m);
  let voisins: VoisinsInfo | null = null;
  if (model.voisins && model.voisins.actif) {
    const V = model.voisins,
      h = cleOf(t) as string,
      S: Record<string, number> = {};
    const propres = V.idx[h] || {};
    Object.keys(propres).forEach((r) => {
      if (r !== h) S[r] = propres[r]!;
    });
    (t.voisins || []).forEach((k, i) => {
      if (k !== h && k in V.y) S[k] = Math.max(S[k] || 0, (V.poids?.[k] ?? 1) / (1 + i / 10));
    });
    let num = 0,
      den = 0;
    const part: { r: string; c: number }[] = [];
    Object.keys(S).forEach((r) => {
      const c = S[r]! * (V.y[r]! - model.mean);
      num += c;
      den += S[r]!;
      if (c > 0 && V.y[r]! >= 8) part.push({ r: r, c: c });
    });
    const vy = model.mean + num / (den + LAMBDA_VOISINS);
    /* Mélange mesuré (toujours 70 %) : un titre que personne parmi tes titres notés ne cite est ramené vers ta
       moyenne. Les retraits hors domaine (animation, mal reçu) restent entiers, ils ne sont pas dilués. */
    const w = POIDS_VOISINS;
    m = (1 - w) * m + w * vy - w * penalite;
    part.sort((p, q) => q.c - p.c);
    voisins = {
      den: den,
      y: vy,
      aimes: part.slice(0, 2).map((p) => V.titre[p.r] || ''),
    };
  }
  /* Goûts durables tirés des raisons données en notant : ils déplacent la note de tout titre, vu ou non. */
  let gouts: { adj: number; cle: string | null } | null = null;
  if (model.gouts) {
    let adj = 0,
      pire = 0,
      cle: string | null = null;
    Object.keys(model.gouts.pref).forEach((k) => {
      const c = (model.gouts!.pref[k]! * tv(t, k)) / 3;
      adj += c;
      if (c < pire) {
        pire = c;
        cle = k;
      }
    });
    const pg = Math.max(0, ...(t.genreIds || []).map((g) => model.gouts!.pen[g] || 0));
    adj -= pg;
    if (pg > -pire && pg > 0) cle = 'genre';
    if (adj !== 0) {
      m += adj;
      gouts = { adj: adj, cle: cle };
    }
  }
  const sd = Math.sqrt(
    SIG2 * 0.8 +
      epi * epi +
      (kn.support < 0.3 ? 0.6 : 0) +
      (inf ? 0.8 : 0) +
      (hors.length ? 0.6 : 0),
  );
  const dom = !hors.length;
  const contrib: Contrib[] = [];
  for (let i = 1; i < D; i++) {
    const c = a * (x[i]! - model.xbar[i]!) * model.mu[i]!;
    if (Math.abs(c) >= 0.12) {
      const pr = x[i]! >= model.xbar[i]!;
      contrib.push({
        k: FEATS[i]!.k,
        label: pr ? FEATS[i]!.label : ABS[FEATS[i]!.k]!,
        present: pr,
        v: c,
      });
    }
  }
  contrib.sort((p, q) => Math.abs(q.v) - Math.abs(p.v));
  const comme = commeDe(model, t, kn.near);
  const trap = isTrap(t),
    conf = inf
      ? epi > 0.9
        ? 'faible'
        : 'moyenne'
      : epi < 0.55 && kn.support > 0.6
        ? 'haute'
        : epi > 0.9 || kn.support < 0.25
          ? 'faible'
          : 'moyenne';
  return {
    m: m,
    sd: sd,
    epi: epi,
    bayes: mb,
    knn: kn.m,
    support: kn.support,
    pLove: 1 - Phi((LOVE - m) / sd),
    pHate: Phi((LIKE - m) / sd),
    pLike: 1 - Phi((LIKE - m) / sd),
    pub: voisins ? (1 - POIDS_VOISINS) * dPub : dPub, // part de la note du public qui reste dans m après le mélange
    saga: saga,
    collectif: collectif,
    ...(gouts ? { gouts: gouts } : {}), // absent sans raison : les prédictions des autres personnes ne bougent pas
    ...(voisins ? { voisins: voisins } : {}), // absent (et non null) quand le signal est inactif : le golden du moteur ne bouge pas
    partage: partage(model, t, kn.near, comme),
    comme: comme,
    sure: dom && 1 - Phi((LIKE - m) / sd) >= SURE && etroite(model.n, m, sd),
    sureNo: dom && Phi((LIKE - m) / sd) >= SURE,
    domaine: dom,
    hors: hors,
    stars: starsFromNote(m),
    classe: classLabel(m),
    cap: cap,
    trap: trap,
    motor: hasMotor(t),
    contrib: contrib.slice(0, 6),
    near: kn.near.filter((n) => n.y >= LOVE).slice(0, 3),
    nearAll: kn.near,
    flags: flagsOf(t),
    conf: conf,
  };
}

/* « Comme X » (audit 2.2) : X est un voisin noté Bien ou Adoré (pas un « Vu, sans plus ») qui partage au moins
   2 traits forts (niveau 2 ou plus des deux côtés) avec le titre. « Histoire bouclée », « Ça traîne » et « Énigme
   dévoilée » ne comptent pas : presque tous les films sont bouclés. Sinon, on ne cite aucun titre. */
const FORTS = [
  'eni',
  'ruse',
  'emp',
  'com',
  'ado',
  'act',
  'sat',
  'proc',
  'ryt',
  'real',
  'rom',
  'emo',
  'peur',
  'feel',
];
function commeDe(model: Model, t: Title, near: KnnResult['near']): Comme[] {
  const out: Comme[] = [];
  (near || []).forEach((n) => {
    if (out.length >= 2 || n.y < LIKE) return;
    const r = model.rows.filter((x) => x.t.id === n.id)[0];
    if (!r || !r.seen || isSansPlus(r.t)) return;
    const traits = communs(model, t, r.t);
    if (traits.length >= 2) out.push({ id: n.id, titre: n.titre, y: n.y, traits: traits });
  });
  return out;
}
/* Traits forts communs, ceux que la personne aime le plus d'abord (poids appris). */
function communs(model: Model, a: Title, b: Title): string[] {
  return FORTS.filter((k) => tv(a, k) >= 2 && tv(b, k) >= 2).sort(
    (x, y) => model.mu[FI[y]!]! - model.mu[FI[x]!]!,
  );
}
/* Ce que le titre partage avec le premier « Comme X », sinon avec le voisin le plus proche qu'elle a aimé :
   dans ce second cas, l'explication cite le trait seul, sans nommer le titre. */
function partage(model: Model, t: Title, near: KnnResult['near'], comme: Comme[]): string[] {
  let keys = comme.length ? comme[0]!.traits : [];
  if (!keys.length)
    (near || []).some((n) => {
      if (n.y < LIKE) return false;
      const r = model.rows.filter((x) => x.t.id === n.id)[0];
      if (!r || !r.seen || isSansPlus(r.t)) return false;
      keys = communs(model, t, r.t);
      return keys.length > 0;
    });
  return keys.slice(0, 2).map((k) => PHR[k]!);
}
/* Phrase courte : pourquoi ce titre. */
const PHR: Record<string, string> = {
  eni: 'une énigme au centre',
  ruse: 'un personnage qui gagne par la ruse',
  emp: 'une emprise qui se resserre',
  com: 'une comédie chaleureuse',
  ado: 'du surnaturel adolescent',
  ryt: 'un retournement par épisode',
  fin: 'une histoire bouclée',
  real: 'une enquête à retournement',
  act: 'du grand spectacle',
  sat: "de l'ironie",
  proc: 'une affaire par épisode',
  rom: "une histoire d'amour",
  emo: "de l'émotion",
  peur: 'des frissons',
  feel: 'un titre qui fait du bien',
};
const PHRASES_GOUTS: Record<string, string> = {
  lent: 'Rythme lent : tu l’as reproché à d’autres titres.',
  act: 'Beaucoup d’action : tu l’as reproché à d’autres titres.',
  peur: 'Violent ou effrayant : tu l’as reproché à d’autres titres.',
  rom: 'Beaucoup de romance : tu l’as reproché à d’autres titres.',
  sat: 'Ton ironique : tu l’as reproché à d’autres titres.',
  tot: 'Énigme dévoilée trop tôt : tu l’as reproché à d’autres titres.',
  proc: 'Une affaire par épisode : tu l’as reproché à d’autres titres.',
  genre: 'Un genre que tu as dit ne pas aimer.',
};
function explain(p: Prediction, _t?: Title): string {
  /* « Comme X » seulement avec ses points communs (2.2) ; sinon le trait seul, sans titre cité. */
  const c = p.comme && p.comme[0];
  let s: string;
  if (c)
    s = c.traits
      .slice(0, 2)
      .map((k) => PHR[k])
      .join(' et ');
  else {
    let pos = p.contrib
      .filter((x) => x.v > 0 && x.present && PHR[x.k])
      .slice(0, 2)
      .map((x) => PHR[x.k]);
    if (!pos.length) pos = p.partage || [];
    s = pos.length
      ? pos.join(' et ')
      : p.m >= LIKE
        ? 'proche de tes coups de cœur'
        : 'peu de points communs avec ce que tu aimes';
  }
  s = s.charAt(0).toUpperCase() + s.slice(1);
  if (c) s += ', comme ' + c.titre;
  if (p.saga)
    s =
      'Même saga que ' +
      p.saga.n +
      (p.saga.n > 1 ? ' titres que tu as notés (' : ' titre que tu as noté (') +
      (p.saga.nom || 'collection') +
      '). ' +
      s;
  if (p.gouts && p.gouts.adj <= -0.5 && p.gouts.cle && PHRASES_GOUTS[p.gouts.cle])
    s += '. ' + PHRASES_GOUTS[p.gouts.cle];
  if (p.collectif && Math.abs(p.collectif.d) >= 0.8) {
    const c = p.collectif,
      avis = ' (' + c.n + ' avis)';
    s += c.jumeaux
      ? c.d > 0
        ? '. Les testeurs qui ont tes goûts l’ont aimé' + avis
        : '. Les testeurs qui ont tes goûts ont été déçus' + avis
      : c.d > 0
        ? '. Plaît à la plupart des testeurs' + avis
        : '. Déçoit la plupart des testeurs' + avis;
  }
  s += '.';
  if (p.voisins && p.voisins.aimes.length && p.voisins.y > p.m - 1)
    s = 'Parce que tu as aimé ' + p.voisins.aimes.join(' et ') + '. ' + s;
  return s;
}

/* ---------- fourchette (audit 2.6) ---------- */
/* Sous FOURCHETTE_NOTES notes, la note prévue s'affiche en fourchette de notes entières (« entre 7 et 9 ») :
   m ± FOURCHETTE_Z écarts-types, arrondi à l'entier, bornée de 1 à 10, au moins un point de large.
   Validation croisée (tests/mesure-vague2.test.ts) : la vraie note tombe dans la fourchette 6,5 fois sur 10 pour un
   nouveau venu (notes d'Aubin, 5 à 15 notes ; largeur moyenne 2,9 à 3,1 points), 7,7 fois sur 10 sur les profils
   simulés. Z = 0,67 donnait « entre 7 et 9 » plus souvent mais juste 5,7 fois sur 10 seulement ; Z = 1 : 7,3 fois
   sur 10 pour 3,6 points de large. « Valeur sûre » sous 15 notes, fourchette de 2 points au plus : moitié moins de
   titres (5 notes : 4 957 → 2 396 sur 300 tirages), aimés 8,1 → 8,0 fois sur 10 (vraies notes), 9,7 → 9,9
   (simulés). L'écart moyen des notes ne change pas. */
export const FOURCHETTE_NOTES = 15;
export let FOURCHETTE_Z = 0.84;
export function reglerFourchette(z: number): void {
  FOURCHETTE_Z = z;
}
export function intervalle(p: Pick<Prediction, 'm' | 'sd'>): [number, number] {
  let lo = clamp(Math.round(p.m - FOURCHETTE_Z * p.sd), 1, 10),
    hi = clamp(Math.round(p.m + FOURCHETTE_Z * p.sd), 1, 10);
  if (hi - lo < 1) {
    if (hi < 10) hi++;
    else lo--;
  }
  return [lo, hi];
}
/* « Valeur sûre » sous FOURCHETTE_NOTES notes : seulement si la fourchette tient en 2 points (« entre 7 et 9 »). */
export let FOURCHETTE_ETROITE = 2;
export function reglerEtroite(l: number): void {
  FOURCHETTE_ETROITE = l;
}
function etroite(n: number, m: number, sd: number): boolean {
  if (n >= FOURCHETTE_NOTES) return true;
  const [lo, hi] = intervalle({ m: m, sd: sd });
  return hi - lo <= FOURCHETTE_ETROITE;
}
/* null à partir de FOURCHETTE_NOTES notes : la note précise s'affiche. */
export function fourchette(
  p: Pick<Prediction, 'm' | 'sd'>,
  nNotes: number,
): [number, number] | null {
  return nNotes >= FOURCHETTE_NOTES ? null : intervalle(p);
}

/* ---------- classement ---------- */
/* Le classement des recommandations suit ta part personnelle : la note du public (2.1) recentre la note affichée,
   mais ne doit pas donner les mêmes titres à tout le monde quand on a peu de notes (audit 1.1, tests de diversité).
   Avec 1 à 3 notes, la classer avec la note mélangée rendait le même premier titre à des goûts opposés. */
export function scorePerso(p: Prediction): number {
  const mp = p.m - (p.pub || 0);
  return mp + 0.8 * (1 - Phi((LOVE - mp) / p.sd)) - 0.6 * Phi((LIKE - mp) / p.sd);
}
interface PoolEntry {
  t: Title;
  p: Prediction;
  it: Item;
  score?: number;
  slot?: string;
}
function rank(model: Model, titles: Title[], opts?: RankOptions | null): RankedItem[] {
  opts = opts || {};
  const n = opts.n || 30,
    lambda = opts.lambda == null ? 0.75 : opts.lambda,
    strict = opts.strict !== false;
  let pool: PoolEntry[] = titles
    .filter((t) => epoqueOk(t, opts && opts.minYear))
    .map((t) => ({ t: t, p: predict(model, t), it: item(t) }));
  if (strict) pool = pool.filter((x) => !x.p.trap || x.p.m >= 7.5);
  pool.forEach((x) => {
    x.score =
      scorePerso(x.p) +
      0.5 * (+(x.t.cf as number) || 0) +
      (opts && opts.minYear ? 0.4 * recence(x.t) : 0) -
      (!(opts && opts.toutAcces) && x.t.tmdb && !(x.t.plateformes || []).length ? 0.6 : 0);
  }); // indisponible en abonnement en France : pénalité ; cf : signal collectif TMDB (« ceux qui ont aimé X ont aimé Y »), de 0 à 1
  const out: PoolEntry[] = [],
    r = rng(hash(new Date().toDateString() + (opts.seed || '')));
  while (out.length < n && pool.length) {
    let pick = -1;
    if (opts.explore !== false && out.length % 5 === 4) {
      let bestS = -1e9;
      pool.forEach((x, i) => {
        const mp = x.p.m - (x.p.pub || 0);
        if (mp < 6) return;
        const s = mp + 1.5 * x.p.epi * gauss(r) + x.p.epi;
        if (s > bestS) {
          bestS = s;
          pick = i;
        }
      });
      if (pick >= 0) {
        pool[pick]!.slot = 'pari';
      }
    }
    if (pick < 0) {
      let best = -1e9;
      pool.forEach((x, i) => {
        let red = 0;
        out.forEach((o) => {
          const s = simItems(x.it, o.it);
          if (s > red) red = s;
        });
        const v = (lambda * ((x.score as number) - 6)) / 4 - (1 - lambda) * red;
        if (v > best) {
          best = v;
          pick = i;
        }
      });
    }
    const chosen = pool.splice(pick, 1)[0]!;
    chosen.slot = chosen.slot || 'top';
    out.push(chosen);
  }
  return out.map((x) => ({ t: x.t, p: x.p, slot: x.slot as string }));
}

interface RowDef {
  id: string;
  titre: string;
  sous: string;
  f?: (t: Title) => boolean;
}
const ROWS: RowDef[] = [
  {
    id: 'sur',
    titre: 'Valeurs sûres',
    sous: 'Les titres qu’on est le plus sûr que tu aimeras.',
  },
  {
    id: 'chances',
    titre: 'Nos recommandations pour toi',
    sous: 'Variées, avec un pari de temps en temps.',
  },
  {
    id: 'nouveau',
    titre: 'Nouveautés pour toi',
    sous: 'Sorties des cinq derniers mois, triées par ta note prévue.',
    f: (t) => isRecent(t),
  },
  {
    id: 'enigme',
    titre: "L'énigme qui avance vite",
    sous: 'Une question qui obsède, une réponse à chaque épisode.',
    f: (t) => tv(t, 'eni') >= 2 && tv(t, 'ryt') >= 2 && tv(t, 'lent') < 2,
  },
  {
    id: 'ruse',
    titre: 'Le plus malin de la pièce',
    sous: 'Ça gagne par le cerveau, pas par les muscles.',
    f: (t) => tv(t, 'ruse') >= 2 && tv(t, 'act') < 2,
  },
  {
    id: 'emprise',
    titre: "L'emprise, en série",
    sous: 'Une vie ordinaire, un étau qui se resserre.',
    f: (t) => tv(t, 'emp') >= 2 && t.type === 'serie',
  },
  {
    id: 'comedie',
    titre: 'Comédie chaleureuse',
    sous: 'Ta deuxième case : rire sans cynisme.',
    f: (t) => tv(t, 'com') >= 2 && tv(t, 'sat') < 2,
  },
  {
    id: 'binge',
    titre: 'À binger, histoire bouclée',
    sous: 'Une vraie fin, trois saisons au plus.',
    f: (t) => t.type === 'serie' && tv(t, 'fin') >= 2 && (t.saisons || 1) <= 3,
  },
  {
    id: 'soir',
    titre: 'Ce soir, un film',
    sous: 'Moins de 2 h 15.',
    f: (t) => t.type === 'film' && (!t.duree || t.duree <= 135),
  },
  { id: 'pieges', titre: 'Pièges à éviter', sous: 'Connus, bien vus ailleurs, mais pas pour toi.' },
];
/* Époque : année minimale de sortie (réglage « epoque »). Un titre sans année passe. */
function epoqueOk(t: Title | null | undefined, min?: number | null): boolean {
  return !min || !t || !t.annee || +t.annee >= min;
}
function recence(t: Title): number {
  const a = +(t.annee as number);
  if (!a) return 0.5;
  return clamp((a - 2008) / (new Date().getFullYear() - 2008), 0, 1);
}
function isRecent(t: Title): boolean {
  if (!t.sortie) return false;
  const d = Date.parse(t.sortie);
  return isFinite(d) && Date.now() - d < 150 * 864e5 && d <= Date.now() + 30 * 864e5;
}
function isOpen(t: Title): boolean {
  return t.statut === 'candidat' || t.statut === 'a_voir';
}
function rows(model: Model, titles: Title[], opts?: RowsOptions | null): Shelf[] {
  opts = opts || {};
  const o = opts;
  let pool = titles.filter((t) => isOpen(t) && epoqueOk(t, o.minYear));
  if (o.type) pool = pool.filter((t) => t.type === o.type);
  if (o.platforms && o.platforms.length)
    pool = pool.filter((t) =>
      (t.plateformes || []).some((p) => (o.platforms as string[]).indexOf(p) >= 0),
    );
  const scored = pool.map((t) => ({ t: t, p: predict(model, t) }));
  return ROWS.map((R) => {
    let items: ShelfItem[];
    if (R.id === 'sur')
      items = rank(
        model,
        scored.filter((x) => x.p.sure && !x.p.trap).map((x) => x.t),
        { n: 15, explore: false, lambda: 0.6, toutAcces: o.toutAcces, minYear: o.minYear },
      ); // diversifié : pas dix séries du même filon
    else if (R.id === 'chances')
      items = rank(
        model,
        pool.filter((t) => !predict(model, t).sure),
        { n: 15, seed: o.seed, toutAcces: o.toutAcces, minYear: o.minYear },
      );
    else if (R.id === 'pieges')
      items = scored
        .filter((x) => x.p.m < LIKE && (x.t.notoriete || 0) >= 2)
        .sort((a, b) => a.p.m - b.p.m);
    else
      items = scored
        .filter((x) => (R.f as (t: Title) => boolean)(x.t) && !x.p.trap)
        .sort((a, b) => b.p.m - a.p.m);
    return { id: R.id, titre: R.titre, sous: R.sous, items: items.slice(0, 15) };
  }).filter((r) => r.items.length);
}

/* File « Noter » : les titres connus dont ta note apprendrait le plus au modèle (apprentissage actif). */
function infoGain(model: Model, t: Title): number {
  const x = feats(t);
  return quad(model.S, x) * (0.4 + 0.2 * (t.notoriete || 1));
}
function queue(model: Model, titles: Title[], n?: number, minYear?: number | null): Title[] {
  return titles
    .filter((t) => t.statut === 'candidat' && epoqueOk(t, minYear))
    .map((t) => ({ t: t, g: infoGain(model, t) }))
    .sort((a, b) => b.g - a.g)
    .slice(0, n || 12)
    .map((x) => x.t);
}

/* Abonnement du mois : où se trouve la plus grande valeur pour toi. */
function hours(t: Title): number {
  const d = t.duree || (t.type === 'film' ? 115 : 50);
  return t.type === 'film' ? d / 60 : ((t.episodes || (t.saisons || 1) * 8) * d) / 60;
}
function planner(model: Model, titles: Title[], mine?: string[] | null): PlannerEntry[] {
  const mineL = mine || [];
  const by: Record<string, PlannerEntry> = {};
  titles.filter(isOpen).forEach((t) => {
    const p = predict(model, t);
    if (p.m < 7.5 || p.trap) return;
    (t.plateformes || []).forEach((pl) => {
      const e =
        by[pl] ||
        // biome-ignore lint/suspicious/noAssignInExpressions: forme d'origine du moteur, conservée pour garder les calculs identiques
        (by[pl] = {
          plateforme: pl,
          n: 0,
          heures: 0,
          valeur: 0,
          titres: [],
          abonne: mineL.indexOf(pl) >= 0,
        });
      e.n++;
      e.heures += hours(t);
      e.valeur += (p.m - 6.5) * (t.statut === 'a_voir' ? 1.3 : 1);
      e.titres.push({ t: t, p: p });
    });
  });
  return Object.keys(by)
    .map((k) => {
      const e = by[k]!;
      e.titres.sort((a, b) => b.p.m - a.p.m);
      e.heures = Math.round(e.heures);
      return e;
    })
    .sort((a, b) => b.valeur - a.valeur);
}

/* ---------- profil ---------- */
function weights(model: Model): Weight[] {
  return FEATS.slice(1)
    .map((f, i) => {
      const k = i + 1,
        sd = Math.sqrt(model.S[k]![k]!);
      return {
        k: f.k,
        label: f.label,
        mean: model.mu[k]!,
        lo: model.mu[k]! - 1.96 * sd,
        hi: model.mu[k]! + 1.96 * sd,
        prior: f.m,
      };
    })
    .sort((a, b) => b.mean! - a.mean!);
}
function traitStats(titles?: Title[] | null): TraitStat[] {
  const rs = rowsOf(titles).filter((r) => r.seen);
  const line = (label: string, list: Row[]): TraitStat => {
    const n = list.length;
    let love = 0,
      bad = 0;
    list.forEach((r) => {
      if (r.y >= LOVE) love++;
      else if (r.y < LIKE) bad++;
    });
    return { label: label, n: n, love: n ? love / n : 0, bad: n ? bad / n : 0 };
  };
  const out = TRAITS.map((tr) => {
    const l = line(
      tr.label,
      rs.filter((r) => tv(r.t, tr.k) >= 2),
    );
    l.k = tr.k;
    l.kind = tr.kind;
    return l;
  });
  out.push(line('Ensemble des titres notés', rs));
  return out;
}
/* Le seul vrai test : ce que le modèle avait prévu avant que tu voies le titre. */
function honesty(titles?: Title[] | null): Honesty {
  const pairs: HonestyPair[] = (titles || [])
    .filter((t) => t.prev && typeof t.prev.m === 'number' && isRated(t))
    .map((t) => ({
      id: t.id,
      titre: t.titre,
      prevu: (t.prev as { m: number }).m,
      reel: (target(t) as Target).y,
    }));
  const n = pairs.length;
  let mae = 0,
    ok = 0;
  pairs.forEach((p) => {
    mae += Math.abs(p.prevu - p.reel);
    if (p.prevu >= LIKE === p.reel >= LIKE) ok++;
  });
  return { n: n, mae: n ? mae / n : null, acc: n ? ok / n : null, pairs: pairs };
}
/* Les raisons données en notant corrigent l'ADN du titre : le modèle apprend de ce que tu dis, pas seulement de la note. */
interface Reason {
  k: string;
  set?: Record<string, number>;
  max?: Record<string, number>;
}
const REASONS: Reason[] = [
  { k: 'trop long', set: { lent: 3 } },
  { k: 'pas assez rythmé', set: { lent: 2 }, max: { ryt: 1 } },
  { k: "trop d'action", set: { act: 2 } },
  { k: 'trop ironique', set: { sat: 2 } },
  { k: 'fin ratée', max: { fin: 1 } },
  { k: 'dévoilé trop tôt', set: { tot: 2 } },
  { k: 'une affaire par épisode', set: { proc: 2 } },
  { k: 'génial retournement', set: { ryt: 3 } },
  { k: 'personnage brillant', set: { ruse: 2 } },
  { k: 'impossible à lâcher', set: { ryt: 3 }, max: { lent: 0 } },
  { k: 'trop violent', set: { peur: 3 } },
  { k: 'trop de romance', set: { rom: 3 } },
  { k: 'personnages agaçants' },
  { k: 'pas crédible' },
  { k: 'pas mon genre' },
];
/* Raisons proposées après une note basse (déception) ou haute (ce qui a plu), dans l'ordre d'affichage. */
const RAISONS_DECU = [
  'trop long',
  'pas assez rythmé',
  "trop d'action",
  'trop violent',
  'trop de romance',
  'trop ironique',
  'fin ratée',
  'dévoilé trop tôt',
  'une affaire par épisode',
  'personnages agaçants',
  'pas crédible',
  'pas mon genre',
];
const RAISONS_AIME = ['génial retournement', 'personnage brillant', 'impossible à lâcher'];
function applyReasons(t: Title, raisons?: string[] | null): Record<string, number | undefined> {
  const T: Record<string, number | undefined> = Object.assign({}, t.t || {});
  (raisons || []).forEach((r) => {
    const R = REASONS.filter((x) => x.k === r)[0];
    if (!R) return;
    Object.keys(R.set || {}).forEach((k) => {
      T[k] = Math.max(+(T[k] as number) || 0, (R.set as Record<string, number>)[k]!);
    });
    Object.keys(R.max || {}).forEach((k) => {
      T[k] = Math.min(+(T[k] as number) || 0, (R.max as Record<string, number>)[k]!);
    });
  });
  return T;
}
/* ---------- Goûts durables tirés des raisons (« trop long », « génial retournement »…) ---------- */
/* Chaque raison donnée en notant pousse un trait vers le haut (+1) ou vers le bas (-1) pour TOUTES les
   recommandations futures de la personne. « personnages agaçants » et « pas crédible » sont propres au titre : aucun goût. */
export const GOUTS_RAISONS: Record<string, Record<string, number>> = {
  'trop long': { lent: -1 },
  'pas assez rythmé': { lent: -1, ryt: 1 },
  "trop d'action": { act: -1 },
  'trop violent': { peur: -1 },
  'trop de romance': { rom: -1 },
  'trop ironique': { sat: -1 },
  'fin ratée': { fin: 1 },
  'dévoilé trop tôt': { tot: -1 },
  'une affaire par épisode': { proc: -1 },
  'génial retournement': { ryt: 1 },
  'personnage brillant': { ruse: 1 },
  'impossible à lâcher': { ryt: 1, lent: -1 },
};
export const GOUTS_ECHELLE = 0.35;
export const GOUTS_MAX = 1.2;
export const GOUTS_GENRE_PAS = 0.5;
export const GOUTS_GENRE_MAX = 1.5;
export function goutsOf(titles?: Title[] | null): Gouts {
  const acc: Record<string, number> = {},
    nGenre: Record<number, number> = {};
  const tous = titles || [];
  tous.forEach((t) => {
    (t.raisons || []).forEach((r) => {
      const g = GOUTS_RAISONS[r];
      if (g) for (const k of Object.keys(g)) acc[k] = (acc[k] || 0) + g[k]!;
      if (r === 'pas mon genre')
        (t.genreIds || []).forEach((id) => {
          nGenre[id] = (nGenre[id] || 0) + 1;
        });
    });
  });
  const pref: Record<string, number> = {},
    liste: GoutLigne[] = [];
  Object.keys(acc).forEach((k) => {
    if (!acc[k]) return;
    pref[k] = clamp(GOUTS_ECHELLE * acc[k]!, -GOUTS_MAX, GOUTS_MAX);
    liste.push({ cle: k, sens: acc[k]! > 0 ? 1 : -1, n: Math.abs(acc[k]!) });
  });
  /* Un genre est pénalisé seulement si la personne l'adore moins souvent que l'ensemble de ses titres notés. */
  const pen: Record<number, number> = {};
  const genres = Object.keys(nGenre).map(Number);
  if (genres.length) {
    const rated = tous.filter(isRated),
      adore = (t: Title) => ((target(t) as Target).y >= 8 ? 1 : 0);
    const partTous = rated.length ? rated.reduce((a, t) => a + adore(t), 0) / rated.length : 0;
    genres.forEach((g) => {
      const dans = rated.filter((t) => (t.genreIds || []).indexOf(g) >= 0);
      const part = dans.length ? dans.reduce((a, t) => a + adore(t), 0) / dans.length : 0;
      if (part <= partTous) {
        pen[g] = Math.min(GOUTS_GENRE_MAX, GOUTS_GENRE_PAS * nGenre[g]!);
        liste.push({ cle: 'genre:' + g, sens: -1, n: nGenre[g]! });
      }
    });
  }
  const force = (l: GoutLigne) =>
    l.cle.indexOf('genre:') === 0
      ? (pen[+l.cle.slice(6)] as number)
      : Math.abs(pref[l.cle] as number);
  liste.sort((a, b) => force(b) - force(a) || b.n - a.n);
  return { pref: pref, pen: pen, liste: liste };
}

/* Questionnaire de première connexion -> prior du modèle. Réponses de -2 (je déteste) à +2 (j'adore).
   Les poids restent prudents (écart-type 1) : ce sont tes notes qui décident ensuite. */
const QW: Record<string, number> = {
  eni: 0.9,
  ruse: 0.9,
  emp: 0.9,
  com: 0.9,
  ado: 0.9,
  act: 1.1,
  sat: 1.1,
  proc: 0.8,
  lent: 1.0,
  ryt: 0.6,
  real: 0.7,
  fin: 0.4,
};
/* Point de départ d'un nouveau compte : son questionnaire, rapproché de ce que le modèle a appris chez les autres testeurs
   (pop = {n, mu}). Avec 10 testeurs ou plus, l'expérience commune pèse autant que le questionnaire. */
function exportModele(model: Model): ExportedModel {
  const mu: Record<string, number> = {};
  FEATS.forEach((f, i) => {
    mu[f.k] = Math.round(model.mu[i]! * 1000) / 1000;
  });
  return { n: model.n, mu: mu, at: Date.now() };
}
type FullPriors = PriorOverrides & { _s: Record<string, number> };
function priorsFromQuestionnaire(q?: Questionnaire | null, pop?: Population | null): FullPriors {
  const base = priorsFromQuestionnaireSeul(q);
  if (!pop || !(pop.n >= 2) || !pop.mu) return base;
  const w = Math.min(1, pop.n / 10);
  FEATS.forEach((f) => {
    const v = +pop.mu[f.k]!;
    if (!isFinite(v)) return;
    const bk = base[f.k];
    const b = typeof bk === 'number' ? bk : f.m;
    base[f.k] = (b + w * v) / (1 + w);
  });
  return base;
}
/* Nouveau venu : priors neutres (0 sur chaque trait, audit du 14/12, 2.0). La grille d'Aubin (FEATS, priors null)
   ne sert plus qu'à son compte (reglages.seed === true, voir legacy/data.js). Seules ses réponses déplacent le départ. */
function priorsFromQuestionnaireSeul(q?: Questionnaire | null): FullPriors {
  const r = (q && q.reponses) || {};
  const out: FullPriors = {
    b: 6.3,
    tot: 0,
    empf: 0,
    mot: 0,
    tue: 0,
    _s: { b: 1.5, tot: 0.8, empf: 0.8, mot: 0.8, tue: 0.8 },
  };
  FEATS.forEach((f) => {
    if (f.k !== 'b' && out[f.k] == null) {
      out[f.k] = 0;
      out._s[f.k] = f.s;
    }
  });
  Object.keys(QW).forEach((k) => {
    const v = +r[k]!;
    out[k] = isFinite(v) ? clamp(v, -2, 2) * QW[k]! : 0;
    out._s[k] = 1;
  });
  out.serie = q && q.format === 'series' ? 0.5 : q && q.format === 'films' ? -0.5 : 0;
  out._s.serie = 0.8;
  return out;
}
/* Démo sans compte : 3 titres adorés suffisent. Tout est calculé dans le téléphone, à partir de la bibliothèque
   et du catalogue déjà étiquetés par Claude (affiches, résumés et plateformes inclus) : aucun appel réseau.
   Avec si peu de notes, les voisins (ressemblance d'ADN et de genres avec tes choix) pèsent autant que la régression,
   et la moyenne de référence est celle d'un spectateur type (6,5), pas celle de tes trois coups de cœur.
   Option priors (lot 2) : point de départ tiré des duels de l'accueil (priorsFromQuestionnaire, voir duels.ts).
   Sans elle, le calcul est inchangé à l'octet près. Branchement décidé par validation croisée : docs/moteur-duels.md. */
function demo(
  picks: Title[],
  pool: Title[],
  opts?: { n?: number; minYear?: number | null; priors?: PriorOverrides | null } | null,
): DemoResult {
  opts = opts || {};
  const rated = picks.map((t) => Object.assign({}, t, { statut: 'vu', etoiles: 4, note: null }));
  const model = train(rated, 0.5, opts.priors || priorsFromQuestionnaire({ reponses: {} }));
  model.mean = 6.5;
  const ids: Record<string, number> = {};
  picks.forEach((t) => {
    ids[t.id] = 1;
    if (t.tmdb) ids[cleOf(t) as string] = 1;
  });
  const cands = pool.filter(
    (t) => !ids[t.id] && !ids[cleOf(t) as string] && (t.votes == null || t.votes >= 300),
  );
  return {
    model: model,
    items: rank(model, cands, {
      n: opts.n || 12,
      explore: false,
      lambda: 0.7,
      toutAcces: true,
      minYear: opts.minYear == null ? EPOQUE_DEFAUT : opts.minYear,
    }),
  };
}
const EPOQUE_DEFAUT = 2010;
function snapshot(p: Prediction): Snapshot {
  return {
    m: Math.round(p.m * 10) / 10,
    sd: Math.round(p.sd * 100) / 100,
    sure: !!p.sure,
    at: Date.now(),
  };
} // sure : pour mesurer la fiabilité réelle du mode « Valeurs sûres »

export const engine = {
  TRAITS: TRAITS,
  FEATS: FEATS,
  CLASSES: CLASSES,
  LOVE: LOVE,
  LIKE: LIKE,
  SURE: SURE,
  norm: norm,
  tv: tv,
  feats: feats,
  sim: sim,
  target: target,
  isRated: isRated,
  noteFromStars: noteFromStars,
  starsFromNote: starsFromNote,
  classLabel: classLabel,
  train: train,
  evaluate: evaluate,
  predict: predict,
  explain: explain,
  rank: rank,
  rows: rows,
  queue: queue,
  infoGain: infoGain,
  planner: planner,
  hours: hours,
  weights: weights,
  traitStats: traitStats,
  honesty: honesty,
  snapshot: snapshot,
  priorsFromQuestionnaire: priorsFromQuestionnaire,
  setCollectif: setCollectif,
  cleOf: cleOf,
  exportModele: exportModele,
  demo: demo,
  epoqueOk: epoqueOk,
  EPOQUE_DEFAUT: EPOQUE_DEFAUT,
  QUESTIONS: QW,
  REASONS: REASONS.map((r) => r.k),
  RAISONS_DECU: RAISONS_DECU,
  RAISONS_AIME: RAISONS_AIME,
  applyReasons: applyReasons,
  isTrap: isTrap,
  hasMotor: hasMotor,
  flagsOf: flagsOf,
};
export type Engine = typeof engine;
export default engine;

/* Compatibilité avec l'appli actuelle (scripts classiques) : window.Flair.engine. */
if (typeof window !== 'undefined') {
  const w = window as unknown as { Flair?: Record<string, unknown> };
  w.Flair = w.Flair || {};
  w.Flair.engine = engine;
  w.Flair.fourchette = fourchette; // hors de l'objet engine : ses clés restent celles du moteur d'origine (golden)
}
