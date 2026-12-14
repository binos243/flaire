/* Seriiz, questions de l'accueil (refonte du 13 décembre). Fonctions pures : ni DOM, ni réseau.
   Une question = un titre que beaucoup de gens connaissent (récent, populaire, sur leurs plateformes) et trois réponses
   d'un geste : « J'adore », « Bof », « Pas vu ». Le prochain titre est celui qui apprend le plus au moteur sur la
   personne : on classe les titres par infoGain(modèle, titre), le critère de la file « Noter » (queue), puis on
   réentraîne le modèle après chaque réponse. Une question qui n'apprendrait presque rien n'est jamais posée.
   Aucun calcul de note nouveau : le modèle est celui de demo() (coups de cœur = 4 étoiles, mélange 0,5, moyenne 6,5),
   avec en plus « Bof » = 2 étoiles. */
import { engine as E, type Model, type Title } from './engine';

export type Reponse = 'adore' | 'bof' | 'pas_vu';
export interface Repondu {
  id: string;
  r: Reponse;
}
export type Format = 'films' | 'series' | 'les deux';
export interface OptionsQuestions {
  /** Plateformes de la personne ; vide ou absent : toutes. */
  plats?: string[] | null;
  format?: Format | null;
  /** Année minimale demandée ; elle ne limite les questions que si elle est récente (2015 ou plus). */
  minYear?: number | null;
  /** Identifiants de titres que tout le monde connaît (la bibliothèque du questionnaire) : toujours permis. */
  connus?: string[] | null;
}

/** Questions posées au plus, et coups de cœur voulus : on s'arrête dès 3 titres aimés après 6 réponses. */
export const QUESTIONS_MAX = 12;
export const QUESTIONS_CIBLE = 8;
export const COEURS_MIN = 3;
export const REPONSES_MIN = 6;
/** Plus tôt si peu de titres plaisent : 2 coups de cœur après 8 réponses suffisent. */
export const REPONSES_SI_PEU = 8;
export const COEURS_SI_PEU = 2;
/** Sous ce gain (par rapport à la première question), une question ne vaut pas d'être posée. */
export const GAIN_PLANCHER = 0.02;

/** Sans être dans la liste des titres connus, un titre doit avoir au moins 15 000 avis et dater de 2010 ou après. */
const VOTES_CONNU = 15000;
const ANNEE_CONNU = 2010;

const DEJA = (l: Repondu[]) => new Set(l.map((x) => x.id));

/** Modèle d'après les réponses : « J'adore » = 4 étoiles, « Bof » = 2 étoiles, « Pas vu » = rien. */
export function modeleQuestions(titres: Title[], reponses: Repondu[]): Model {
  const r: Record<string, Reponse> = {};
  for (const x of reponses) r[x.id] = x.r;
  const rated = titres
    .filter((t) => r[t.id] === 'adore' || r[t.id] === 'bof')
    .map((t) =>
      Object.assign({}, t, { statut: 'vu', etoiles: r[t.id] === 'adore' ? 4 : 2, note: null }),
    );
  const model = E.train(rated, 0.5, E.priorsFromQuestionnaire(null)); // nouveau venu : priors neutres (audit 2.0)
  model.mean = 6.5;
  return model;
}

const anime = (t: Title) => {
  const g = t.genreIds || [];
  return g.indexOf(16) >= 0 || g.indexOf(10762) >= 0;
};

/** Niveau 0 : les titres connus de tous ; 1 : plus les titres très populaires ; 2 : plus les titres assez connus. */
function candidats(
  pool: Title[],
  deja: Set<string>,
  o: OptionsQuestions,
  niveau: 0 | 1 | 2,
): Title[] {
  const recent = o.minYear != null && o.minYear >= 2015 ? o.minYear : 0;
  const plats = o.plats && o.plats.length ? o.plats : null;
  const fmt = o.format && o.format !== 'les deux' ? o.format : null;
  const connus = new Set(o.connus || []);
  return pool.filter((t) => {
    if (!t.t || !t.titre || deja.has(t.id) || anime(t)) return false;
    if (recent && (t.annee || 0) < recent) return false;
    const populaire =
      (t.votes == null ? 0 : t.votes) >= VOTES_CONNU && (t.annee || 0) >= ANNEE_CONNU;
    if (!connus.has(t.id)) {
      if (niveau === 0) return false;
      if (niveau === 1 && !populaire) return false;
      if (niveau === 2 && (t.notoriete || 1) < 3) return false;
    }
    if (fmt && (fmt === 'films') !== (t.type !== 'serie')) return false;
    if (plats && !(t.plateformes || []).some((p) => plats.indexOf(p) >= 0)) return false;
    return true;
  });
}

/** Ressemblance de deux titres par leurs genres, de 0 à 1 : sert à varier les questions (comédie, thriller, romance, aventure…). */
const jaccard = (a: number[], b: number[]): number => {
  if (!a.length || !b.length) return 0;
  const sa = new Set(a);
  const commun = b.filter((x) => sa.has(x)).length;
  return commun / (sa.size + new Set(b).size - commun);
};

const cosinus = (a: number[], b: number[]): number => {
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    ab += (a[i] as number) * (b[i] as number);
    aa += (a[i] as number) ** 2;
    bb += (b[i] as number) ** 2;
  }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
};

export interface Question {
  t: Title;
  /** Gain d'information du modèle sur ce titre (le critère de choix). */
  gain: number;
}

/**
 * La prochaine question, ou null si on a assez (voir `fini`). `titres` : les titres déjà posés (pour entraîner le modèle).
 * Les titres « Pas vu » n'apprennent rien au modèle : on écarte seulement ceux qui leur ressemblent trop, pour ne pas
 * redemander la même famille de titres.
 */
export function prochaine(
  pool: Title[],
  titres: Title[],
  reponses: Repondu[],
  o: OptionsQuestions = {},
  premier?: Title | null,
): Question | null {
  if (fini(reponses)) return null;
  const deja = DEJA(reponses);
  const model = modeleQuestions(titres, reponses);
  if (premier && !deja.has(premier.id) && premier.t)
    return { t: premier, gain: E.infoGain(model, premier) };
  let liste = candidats(pool, deja, o, 0);
  if (liste.length < 6) liste = candidats(pool, deja, o, 1);
  if (liste.length < 6) liste = candidats(pool, deja, { ...o, plats: null }, 1);
  if (liste.length < 6) liste = candidats(pool, deja, { ...o, plats: null }, 2);
  const ignores = titres
    .filter((t) => reponses.some((x) => x.id === t.id && x.r === 'pas_vu'))
    .map((t) => E.feats(t));
  const notes = liste
    .map((t) => {
      const f = E.feats(t);
      const proche = ignores.reduce((m, g) => Math.max(m, cosinus(f, g)), 0);
      // un titre très proche d'un titre « Pas vu » a peu de chances d'être connu : on le décale
      // et on varie les mondes : un titre de même genre qu'une question déjà posée compte moitié moins
      const meme = titres.reduce(
        (m, x) => Math.max(m, jaccard(t.genreIds || [], x.genreIds || [])),
        0,
      );
      // on sonde là où on hésite : un titre que le modèle juge déjà très haut ou très bas apprend peu de plus
      const m = E.predict(model, t).m;
      const hesite = 0.4 + 0.6 * Math.exp(-(((m - 6.5) / 1.5) ** 2));
      const g = E.infoGain(model, t) * (1 - 0.6 * proche ** 2) * (1 - 0.5 * meme) * hesite;
      return { t, gain: g };
    })
    .sort((a, b) => b.gain - a.gain || (a.t.id < b.t.id ? -1 : 1));
  const meilleur = notes[0];
  if (!meilleur) return null;
  // jamais une question qui n'apprend presque rien : le plancher se mesure par rapport au gain du premier titre neuf
  if (reponses.length >= REPONSES_MIN && meilleur.gain < GAIN_PLANCHER) return null;
  return meilleur;
}

export const coeursDe = (l: Repondu[]) => l.filter((x) => x.r === 'adore').length;

/** Assez de réponses : 3 coups de cœur après 6 réponses, 2 après 8, ou 12 réponses au plus. */
export function fini(reponses: Repondu[]): boolean {
  return (
    reponses.length >= QUESTIONS_MAX ||
    (reponses.length >= REPONSES_MIN && coeursDe(reponses) >= COEURS_MIN) ||
    (reponses.length >= REPONSES_SI_PEU && coeursDe(reponses) >= COEURS_SI_PEU)
  );
}

/** « Question 3 sur 8 » : la cible monte si les « Pas vu » s'accumulent, sans dépasser le maximum. */
export function cibleAffichee(reponses: Repondu[]): number {
  return Math.min(QUESTIONS_MAX, Math.max(QUESTIONS_CIBLE, reponses.length + 1));
}
