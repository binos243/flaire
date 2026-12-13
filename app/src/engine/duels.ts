/* Flair, duels de l'accueil (lot 2, mission M1). Fonctions pures : ni DOM, ni réseau.
   Un duel oppose deux ambiances en mots (les goûts du questionnaire d'origine), chacune illustrée par un titre court
   du catalogue. Le moteur choisit les duels selon ce qui manque au profil : les ambiances sont classées par
   infoGain(modèle, titre représentatif), le même critère que la file « Noter » (queue). Une ambiance déjà montrée
   sort du classement : les duels changent donc après chaque réponse.
   Les réponses deviennent l'entrée existante du moteur, profil.questionnaire.reponses (de -2 à +2), lue par
   priorsFromQuestionnaire : a = +1 et b = -1 (et l'inverse), « Les deux » +1/+1, « Aucun des deux » -1/-1,
   « Je ne connais pas » : rien. Aucun calcul nouveau. */
import { engine as E, type Model, type PriorOverrides, type Title } from './engine';

/* a : ambiance de gauche ; b : ambiance de droite ; deux : « Les deux » ; aucun : « Aucun des deux » ;
   passe : « Je ne connais pas » (mêmes valeurs que la propriété choix de l'événement reponse_accueil). */
export type ChoixDuel = 'a' | 'b' | 'deux' | 'aucun' | 'passe';

export interface Ambiance {
  k: string;
  texte: string;
}
export interface Duel {
  a: Ambiance;
  b: Ambiance;
  titreA: Title;
  titreB: Title;
  /* gain d'information du plus utile des deux (classement) */
  gain: number;
}
export interface ReponseDuel {
  a: string;
  b: string;
  choix: ChoixDuel;
}
export interface OptionsDuels {
  /* nombre total de duels voulu (3 à 5) ; sinon déduit de ce qui manque au profil */
  total?: number;
  /* identifiants à ne jamais montrer en exemple (coups de cœur, titres déjà montrés) */
  exclure?: string[];
  /* exemples récents seulement : aucun titre sorti avant cette année (0 ou absent : pas de limite) */
  minYear?: number;
}

/* Les 12 goûts du questionnaire d'origine (QDEF de js/app.js), sans les exemples : le titre vient du catalogue. */
export const AMBIANCES: readonly Ambiance[] = [
  { k: 'eni', texte: 'Une énigme qui t’obsède, un jeu à règles' },
  { k: 'ruse', texte: 'Le plus malin qui gagne par la ruse' },
  { k: 'emp', texte: 'Une emprise qui se resserre sur une vie ordinaire' },
  { k: 'com', texte: 'Une comédie chaleureuse, sans cynisme' },
  { k: 'ado', texte: 'Adolescence et surnaturel' },
  { k: 'act', texte: 'Le grand spectacle d’action' },
  { k: 'sat', texte: 'La satire, l’humour grinçant' },
  { k: 'proc', texte: 'Une enquête bouclée à chaque épisode' },
  { k: 'lent', texte: 'Les histoires lentes et contemplatives' },
  { k: 'ryt', texte: 'Un retournement à chaque épisode' },
  { k: 'real', texte: 'Les thrillers réalistes à rebondissements' },
  { k: 'fin', texte: 'Une histoire qui a une vraie fin' },
];
export const DUELS_MIN = 3;
export const DUELS_MAX = 5;
/* Titre « court » : lisible en petit sous l'ambiance sur un écran de 390 points. */
export const TITRE_COURT = 22;
/* Une ambiance reste « à demander » tant que les coups de cœur n'ont pas réduit l'incertitude du modèle sur elle
   de plus d'un cinquième (écart-type a posteriori >= 0,8 fois l'écart-type de départ, qui vaut 1). Sert seulement
   à compter les duels (3 à 5), jamais à une prévision. */
export const SEUIL_INCERTAIN = 0.8;

const KEYS = AMBIANCES.map((x) => x.k);
const IDX: Record<string, number> = {};
E.FEATS.forEach((f, i) => {
  IDX[f.k] = i;
});

/* Exemple d'une ambiance : titre du catalogue au plus haut niveau du goût k, le plus « pur » (peu des autres goûts),
   connu (notoriété, votes), au titre court, hors animation. Déterministe. */
export function titreRepresentatif(
  k: string,
  pool: Title[],
  exclure?: Record<string, boolean>,
  minYear?: number,
): Title | null {
  let best: Title | null = null,
    bestS = -1e9;
  pool.forEach((t) => {
    const v = E.tv(t, k);
    if (v < 2 || !t.titre || t.titre.length > TITRE_COURT) return;
    if (exclure && (exclure[t.id] || exclure[E.cleOf(t) as string])) return;
    if (t.votes != null && t.votes < 300) return;
    if (minYear && (t.annee == null || t.annee < minYear)) return;
    const gid = t.genreIds || [];
    if (gid.indexOf(16) >= 0 || gid.indexOf(10762) >= 0) return; // pas d'animation en exemple
    let autres = 0;
    KEYS.forEach((j) => {
      if (j !== k) autres += E.tv(t, j);
    });
    const s = 3 * v - 0.25 * autres + 0.3 * (t.notoriete || 1);
    if (s > bestS || (s === bestS && best && t.id < best.id)) {
      bestS = s;
      best = t;
    }
  });
  return best;
}

/* Ambiances encore incertaines pour ce modèle (voir SEUIL_INCERTAIN). */
function incertaines(model: Model): number {
  let n = 0;
  KEYS.forEach((k) => {
    const i = IDX[k]!;
    if (Math.sqrt(Math.max(0, model.S[i]![i]!)) >= SEUIL_INCERTAIN) n++;
  });
  return n;
}
/* Nombre total de duels, de 3 à 5 : la moitié des ambiances encore incertaines. */
export function nombreDuels(model: Model): number {
  return Math.min(DUELS_MAX, Math.max(DUELS_MIN, Math.ceil(incertaines(model) / 2)));
}

/* Les duels qui restent à poser, le prochain en tête. deja : réponses déjà données (dans l'ordre).
   Classement par infoGain du titre représentatif de chaque ambiance non encore montrée ; on apparie la 1re et la 2e,
   puis la 3e et la 4e, etc. */
export function choisirDuels(
  model: Model,
  pool: Title[],
  deja?: ReponseDuel[] | null,
  opts?: OptionsDuels | null,
): Duel[] {
  const d = deja || [],
    o = opts || {};
  const total = Math.min(
    DUELS_MAX,
    Math.max(DUELS_MIN, Math.round(o.total == null ? nombreDuels(model) : o.total)),
  );
  const reste = total - d.length;
  if (reste <= 0) return [];
  const vues: Record<string, boolean> = {};
  d.forEach((r) => {
    vues[r.a] = true;
    vues[r.b] = true;
  });
  const exclus: Record<string, boolean> = {};
  (o.exclure || []).forEach((id) => {
    exclus[id] = true;
  });
  const classes = AMBIANCES.filter((x) => !vues[x.k])
    .map((x) => {
      const t = titreRepresentatif(x.k, pool, exclus, o.minYear);
      return { x: x, t: t, g: t ? E.infoGain(model, t) : -1 };
    })
    .filter((c) => c.t)
    .sort((p, q) => q.g - p.g || (p.x.k < q.x.k ? -1 : 1));
  const out: Duel[] = [];
  for (let i = 0; i + 1 < classes.length && out.length < reste; i += 2) {
    const ca = classes[i]!,
      cb = classes[i + 1]!;
    let tb = cb.t as Title;
    if (tb.id === (ca.t as Title).id) {
      const ex = Object.assign({}, exclus, { [tb.id]: true });
      const autre = titreRepresentatif(cb.x.k, pool, ex, o.minYear);
      if (!autre) continue;
      tb = autre;
    }
    out.push({ a: ca.x, b: cb.x, titreA: ca.t as Title, titreB: tb, gain: ca.g });
  }
  return out;
}

/* Réponses aux duels -> profil.questionnaire.reponses (entrée existante de priorsFromQuestionnaire, bornée à ±2). */
export function reponsesDuels(deja?: ReponseDuel[] | null): Record<string, number> {
  const r: Record<string, number> = {};
  const add = (k: string, v: number): void => {
    r[k] = Math.max(-2, Math.min(2, (r[k] || 0) + v));
  };
  (deja || []).forEach((x) => {
    if (x.choix === 'a') {
      add(x.a, 1);
      add(x.b, -1);
    } else if (x.choix === 'b') {
      add(x.a, -1);
      add(x.b, 1);
    } else if (x.choix === 'deux') {
      add(x.a, 1);
      add(x.b, 1);
    } else if (x.choix === 'aucun') {
      add(x.a, -1);
      add(x.b, -1);
    } // passe (« Je ne connais pas ») : rien
  });
  return r;
}

/* Point de départ du modèle tiré des duels : exactement priorsFromQuestionnaire. Sans réponse utile, c'est le
   point de départ neutre de demo(). */
export function priorsDuels(deja?: ReponseDuel[] | null, format?: string): PriorOverrides {
  return E.priorsFromQuestionnaire({ reponses: reponsesDuels(deja), format: format });
}

/* Modèle de l'accueil, entraîné comme dans demo() (coups de cœur = adorés, mélange 0,5, moyenne 6,5).
   Sert à choisir les duels. */
export function modeleAccueil(picks: Title[], deja?: ReponseDuel[] | null): Model {
  const rated = picks.map((t) => Object.assign({}, t, { statut: 'vu', etoiles: 4, note: null }));
  const model = E.train(rated, 0.5, priorsDuels(deja));
  model.mean = 6.5;
  return model;
}
