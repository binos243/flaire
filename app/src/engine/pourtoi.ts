/* Flair, page « Pour toi » (lot 3, mission M1). Fonctions pures : ni DOM, ni réseau, ni écriture.
   Aucun calcul de note nouveau : tout vient des fonctions exportées du moteur (predict, rank, weights, tv,
   epoqueOk, isTrap). Ce module choisit seulement quels titres montrer, dans quel ordre et sous quel nom.
   Rapport et mesures : docs/moteur-lot3.md. */
import {
  engine as E,
  fourchette,
  type Model,
  type Prediction,
  scorePerso,
  type Title,
} from './engine';

/* ---------- types ---------- */

/* Pastilles. type : « Films » ou « Séries » ; moins2h : film de 120 min au plus, série aux épisodes de 30 min au plus,
   durée inconnue exclue ; aDeux : on montre la note la plus basse des deux ; plateformes : « Mes plateformes ». */
export interface Filtres {
  type?: 'film' | 'serie';
  moins2h?: boolean;
  aDeux?: boolean;
  plateformes?: boolean;
}

/* Campagne en cours, telle que la rend sponsorises_en_cours() (B1), une fois le titre retrouvé. */
export interface CampagneSponsorisee {
  campagne: string;
  annonceur: string;
  titre: Title;
  /* nombre de fois où cette personne a déjà vu la carte */
  vues?: number;
}

export interface ContextePourToi {
  model: Model;
  /* tous les titres connus de la personne (les siens et le catalogue) */
  titres: Title[];
  /* ses abonnements (noms de plateformes) */
  plateformes?: string[];
  filtres?: Filtres;
  /* modèle du partenaire lié, pour « À deux » */
  partenaire?: Model | null;
  /* jour « AAAA-MM-JJ » qui choisit la paire de rangées ADN ; défaut : aujourd'hui */
  jour?: string;
  /* horloge (ms) des Nouveautés ; défaut : Date.now() */
  maintenant?: number;
  minYear?: number | null;
  toutAcces?: boolean;
  /* titres qui gardent leur place dans le carrousel (Je regarde), rang de 1 à 5 */
  garder?: { id: string; rang: number }[];
  /* identifiants à ne pas montrer (déjà écartés à l'écran) */
  exclure?: string[];
  /* carte sponsorisée : campagnes en cours, abonnement, consentement */
  sponsorises?: CampagneSponsorisee[];
  abonne?: boolean;
  consentement?: boolean;
  /* « les moins connus devant » : débranché par défaut (mesure dans docs/moteur-lot3.md) */
  moinsConnus?: boolean;
  /* nombre de jours où chaque titre a déjà été montré en haut de page sans que la personne y touche */
  vus?: Record<string, number> | null;
  /* « films » ou « séries » choisi à l'accueil : respecté tant qu'aucun filtre Films / Séries n'est posé à l'écran */
  format?: 'films' | 'series' | 'les deux' | null;
}

export interface Carte {
  id: string;
  t: Title;
  p: Prediction;
  /* note montrée : la sienne, ou la plus basse des deux avec « À deux » */
  m: number;
  /* vrai si le titre est sur l'une de ses plateformes */
  surSesPlateformes: boolean;
  /* sous 15 notes, la fourchette affichée à la place de la note (« entre 7 et 9 », audit 2.6) */
  fourchette: [number, number] | null;
}

export type IdRangee =
  | 'valeurs_sures'
  | 'nouveautes'
  | 'adn'
  | 'dans_ton_style'
  | 'audace'
  | 'choix_audacieux'
  | 'traite'
  | 'comedie'
  | 'pieges';

export interface Rangee {
  id: IdRangee;
  titre: string;
  sous: string;
  items: Carte[];
  /* trait de la rangée ADN */
  trait?: string;
}

export interface CarteSponsorisee {
  campagne: string;
  annonceur: string;
  carte: Carte;
  /* place dans la page, le carrousel étant la place 1 : toujours 2 ou plus */
  position: number;
}

export interface PagePourToi {
  carrousel: Carte[];
  rangees: Rangee[];
  voirPlus: Rangee[];
  sponsorise: CarteSponsorisee | null;
  /* vrai s'il reste moins de 10 Nouveautés même sur 24 mois : la découverte doit chercher plus loin */
  elargir: boolean;
  /* fenêtre des Nouveautés retenue, en mois */
  fenetre: number;
  /* titres ouverts prévus à 7 ou plus (la découverte se déclenche sous 15) */
  aSeptOuPlus: number;
  /* vrai si rien ne passait sur ses plateformes : le carrousel est élargi à toutes (« On élargit à toutes les plateformes ») */
  elargiPlateformes: boolean;
}

/* ---------- constantes et textes (docs/lot3-textes.md, recopiés à l'identique) ---------- */

export const CARROUSEL = 5;
/** Sans choix Films ou Séries : au moins 2 films et 2 séries dans le carrousel. */
export const MELANGE_MIN = 0; // 18/12 : plus de quota de films, ses séries sont bien mieux notées ; seul le classement décide
/* Genres que la personne ne regarde pas : retirés de « Pour toi » (pas de la recherche). Calculé sur ses notes. */
export const GENRES_RARES = [
  16, 10762, 10751, 10749, 27, 37, 10752, 36, 99, 10402, 10764, 10766, 10767, 10763, 10770,
];
export const NOTES_MIN_GOUT = 15;
export const ANNEE_CARROUSEL = 2012;
export const PREUVE_MIN = 1;
/* Le haut de page et « Dans ton style » ne montrent que des titres cités par des titres que tu as notés
   (« Parce que tu as aimé… »), quand il y en a assez ; sinon on garde tout. */
export function avecPreuve(l: Carte[], besoin: number, min = PREUVE_MIN): Carte[] {
  if (!l.some((c) => c.p.voisins)) return l;
  const f = l.filter((c) => (c.p.voisins?.den ?? 0) >= min);
  return f.length >= besoin ? f : l;
}
const recent = (t: Title) => (+(t.annee ?? 0) || 0) >= ANNEE_CARROUSEL;
/* Préférence pour le contemporain, lue dans les notes : les titres récents sont nettement plus souvent adorés. */
export function prefereRecent(titres: Title[]): boolean {
  let nr = 0,
    ar = 0,
    na = 0,
    aa = 0;
  for (const t of titres) {
    if (!E.isRated(t)) continue;
    const aime = (E.target(t) as { y: number }).y >= 8;
    if (recent(t)) {
      nr++;
      if (aime) ar++;
    } else {
      na++;
      if (aime) aa++;
    }
  }
  return nr >= 10 && na >= 5 && ar / nr - aa / na >= 0.1;
}
export function genresHorsGout(titres: Title[]): Set<number> {
  const n = new Map<number, number>(),
    aime = new Map<number, number>();
  let notes = 0;
  for (const t of titres) {
    if (!E.isRated(t)) continue;
    notes++;
    const y = (E.target(t) as { y: number }).y;
    for (const g of new Set(t.genreIds || [])) {
      n.set(g, (n.get(g) || 0) + 1);
      if (y >= 8) aime.set(g, (aime.get(g) || 0) + 1);
    }
  }
  const hors = new Set<number>();
  if (notes < NOTES_MIN_GOUT) return hors;
  for (const [g, k] of n) if (k >= 3 && ((aime.get(g) || 0) + 1) / (k + 2) <= 0.25) hors.add(g);
  for (const g of GENRES_RARES) if ((aime.get(g) || 0) < 2) hors.add(g);
  return hors;
}
export function estNoel(t: Title): boolean {
  if ((t as { enfant?: number }).enfant === 1) return true; // pensé d'abord pour les enfants ou la famille (adn.js)
  return (t.kw || []).concat(t.tags || []).some((k) => /christmas|no[eë]l/i.test(String(k)));
}
export const RANGEES_MAX = 4;
export const RANGEE_MIN = 4;
export const RANGEE_MAX = 15;
export const PROCHAINS = 24;
export const FENETRES = [5, 12, 24] as const;
export const NOUVEAUTES_MIN = 10;
export const SPONSORISE_MIN = 7;
export const SPONSORISE_VUES_MAX = 3;
/* « À regarder d'une traite » : trois saisons au plus (rangée binge du moteur) */
const TRAITE_SAISONS = 3;
/* « Choix audacieux » : note prévue de 6,5 ou plus */
const AUDACIEUX_MIN = 6.5;
/* « les moins connus devant » : un titre peu connu remonte de 6 places, moyennement connu de 3 */
export const MOINS_CONNUS_PLACES = 6;

export const TEXTES_RANGEES = {
  valeurs_sures: { titre: 'Valeurs sûres', sous: 'Des titres dont Seriiz est très sûr.' },
  nouveautes: { titre: 'Nouveautés pour toi', sous: 'Des sorties récentes à ton goût.' },
  nouveautes_loin: {
    titre: 'Sorties récentes pour toi',
    sous: 'Un peu moins neuves, toujours à ton goût.',
  },
  dans_ton_style: { titre: 'Dans ton style', sous: 'Proche de ce que tu as aimé.' },
  audace: { titre: "Un peu d'audace", sous: 'Un cran au-dessus de ton goût habituel.' },
  choix_audacieux: { titre: 'Choix audacieux', sous: 'Moins sûrs, mais ils peuvent te plaire.' },
  traite: {
    titre: "À regarder d'une traite",
    sous: "Des séries qu'on enchaîne sans lever la tête.",
  },
  comedie: { titre: 'Comédie chaleureuse', sous: 'Du rire sans cynisme.' },
  pieges: { titre: 'Pièges à éviter', sous: 'Connus, mais Seriiz prévoit une note basse.' },
} as const;

/* Rangées nommées d'après l'ADN (§1.6) : un trait qui fait monter la note. Ça traîne et Énigme dévoilée trop tôt
   ne donnent jamais de rangée. */
export const TEXTES_ADN: Readonly<Record<string, { titre: string; sous: string }>> = {
  eni: { titre: 'Des mystères à résoudre', sous: 'Tu aimes les questions qui obsèdent.' },
  ruse: { titre: 'Le plus malin gagne', sous: "Tu aimes quand l'intelligence l'emporte." },
  emp: { titre: 'Tension du quotidien', sous: "Tu aimes la menace qui s'installe." },
  com: { titre: 'Comédie qui fait du bien', sous: 'Tu aimes rire sans cynisme.' },
  ado: { titre: "Pouvoirs et secrets d'ado", sous: 'Tu aimes le surnaturel qui trouble.' },
  act: { titre: 'Du grand spectacle', sous: 'Tu aimes quand ça explose et ça cogne.' },
  sat: { titre: 'Ça se moque du monde', sous: "Tu aimes l'ironie qui pique." },
  proc: { titre: 'Une affaire par épisode', sous: 'Tu aimes les affaires bouclées vite.' },
  ryt: { titre: 'Ça va vite', sous: 'Tu aimes quand ça avance sans temps mort.' },
  real: { titre: 'Enquêtes à retournement', sous: "Tu aimes la chute qu'on n'attend pas." },
  fin: { titre: 'Avec une vraie fin', sous: 'Tu aimes les histoires qui se terminent.' },
};
const TRAITS_ADN = Object.keys(TEXTES_ADN);
/* traits qui font baisser la note, que la sélection ADN ne retient pas même s'ils semblent la monter */
const SANS_RANGEE = new Set(['lent', 'tot']);
/* pour ces traits, le titre est un « piège » par construction (isTrap) : la rangée ne filtre pas les pièges */
const PIEGE_PAR_NATURE = new Set(['act', 'sat', 'proc']);

const PAIRES: readonly [number, number][] = [
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 2],
  [1, 3],
  [2, 3],
];

/* ---------- outils ---------- */

export function hashJour(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function jourDe(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function estOuvert(t: Title): boolean {
  return t.statut === 'candidat' || t.statut === 'a_voir';
}
export const VOTES_MIN = 1000;
export const MOIS_MIN = 6;
/* Un titre « établi » : assez de votes pour que la note publique compte, sorti depuis au moins 6 mois.
   Les sorties récentes vont dans « Nouveautés pour toi ». Date de sortie inconnue : on ne l'écarte pas. */
export function estEtabli(t: Title, maintenant: number): boolean {
  if (!((t.votes ?? 0) >= VOTES_MIN)) return false;
  const d = t.sortie ? Date.parse(t.sortie) : Number.NaN;
  return !(Number.isFinite(d) && maintenant - d < MOIS_MIN * 30.4375 * 864e5);
}
/* Domaine de validité (16/12/2026, retour d'Aubin : School Spirits prévu 9,6 puis noté 3 étoiles, Oz prévu 8,5 puis 2).
   Validation honnête sur ses 118 notes : sur des titres connus et bien reçus, le moteur classe bien (19 adorés et
   1 raté parmi ses 30 meilleures prévisions). Il n'a jamais appris sur les titres peu connus ou mal reçus : 90 % de
   ses adorés ont une note publique d'au moins 6,7 et 95 % plus de 230 votes. Hors de ce domaine, il extrapole
   (téléfilms de Noël, séries vues par 65 personnes prévues à 9,6) : ils ne sont plus recommandés. */
export const NOTE_PUBLIQUE_MIN = 6.6;
export const VOTES_CONNU = 300;
export const VOTES_NOUVEAUTE = 30;
/** Assez de votes et bien reçu du public. Une sortie récente a besoin de moins de votes. */
export function bienRecu(t: Title, nouveaute = false): boolean {
  const n = +(t.votes ?? 0) || 0,
    v = +(t.vote ?? 0) || 0;
  return n >= (nouveaute ? VOTES_NOUVEAUTE : VOTES_CONNU) && v >= NOTE_PUBLIQUE_MIN;
}
/** Repli : en dessous, on garde tout plutôt que d'afficher du vide. */
export const RECO_MIN = 20;
export function surPlateformes(t: Title, plateformes?: string[] | null): boolean {
  const pl = plateformes || [];
  return pl.length > 0 && (t.plateformes || []).some((p) => pl.indexOf(p) >= 0);
}
function cleTmdb(t: Title): string | null {
  return t.tmdb?.id ? `${t.tmdb.media}:${t.tmdb.id}` : null;
}

/* Prédictions mémorisées par modèle, puis par « id|maj » (plan, §6). */
const MEMO = new WeakMap<Model, Map<string, Prediction>>();
function prevoir(model: Model, t: Title): Prediction {
  let m = MEMO.get(model);
  if (!m) {
    m = new Map();
    MEMO.set(model, m);
  }
  const k = `${t.id}|${String(t.maj ?? '')}`;
  let p = m.get(k);
  if (!p) {
    p = E.predict(model, t);
    m.set(k, p);
  }
  return p;
}

/* ---------- filtres ---------- */

/* Moins de 2 h : film de 120 min au plus, série aux épisodes de 30 min au plus (duree = durée d'un épisode pour
   une série, comme dans hours()). Durée inconnue : exclu. */
export function moinsDeDeuxHeures(t: Title): boolean {
  const d = +(t.duree as number);
  if (!(d > 0)) return false;
  if (t.type === 'film') return d <= 120;
  if (t.type === 'serie') return d <= 30;
  return false;
}

export function filtrer(
  titres: Title[],
  filtres?: Filtres | null,
  plateformes?: string[],
): Title[] {
  const f = filtres || {};
  return titres.filter(
    (t) =>
      (!f.type || t.type === f.type) &&
      (!f.moins2h || moinsDeDeuxHeures(t)) &&
      (!f.plateformes || !plateformes?.length || surPlateformes(t, plateformes)),
  );
}

/* « À deux » : la note la plus basse des deux. */
export function noteADeux(model: Model, partenaire: Model, t: Title): number {
  return Math.min(prevoir(model, t).m, prevoir(partenaire, t).m);
}

/* ---------- classement ---------- */

interface Prepa {
  ctx: ContextePourToi;
  pool: Title[];
  /** Titres du carrousel : établis, et sur ses plateformes quand il y en a assez (sinon `elargiPlateformes`). */
  carrouselPool: Title[];
  elargiPlateformes: boolean;
  /** Titres établis (au moins 1 000 votes TMDB, sortis depuis au moins 6 mois) : seuls ceux-là entrent dans le carrousel. */
  solide: Title[];
  /** Titres des rangées : dans le domaine de validité du moteur (`bienRecu`), sauf repli. */
  poolReco: Title[];
  /** Titres des Nouveautés : `bienRecu` avec le seuil de votes des sorties récentes, sauf repli. */
  poolNouveautes: Title[];
  carte: (t: Title) => Carte;
  aDeux: boolean;
}

function preparer(ctx: ContextePourToi): Prepa {
  const exclus = new Set(ctx.exclure || []);
  const ouvertsTous = ctx.titres.filter(
    (t) => estOuvert(t) && !exclus.has(t.id) && E.epoqueOk(t, ctx.minYear),
  );
  const horsGout = genresHorsGout(ctx.titres);
  const aSonGout = ouvertsTous.filter(
    (t) =>
      !estNoel(t) &&
      !(t.genreIds || []).some((g) => horsGout.has(g)) &&
      // les séries n'ont pas de genre « romance » chez TMDB : l'ADN le dit à leur place
      !(
        horsGout.has(10749) && (+((t.t as Record<string, number> | undefined)?.rom ?? 0) || 0) >= 3
      ),
  );
  const base = aSonGout.length >= CARROUSEL + 5 ? aSonGout : ouvertsTous;
  const fmt = ctx.filtres?.type
    ? null
    : ctx.format === 'films' || ctx.format === 'series'
      ? ctx.format
      : null;
  const formatOk = (t: Title) => !fmt || (fmt === 'films') === (t.type !== 'serie');
  const formate = base.filter(formatOk);
  const pool = filtrer(
    formate.length >= CARROUSEL + 5 ? formate : base,
    ctx.filtres,
    ctx.plateformes,
  );
  const maintenant = ctx.maintenant ?? Date.now();
  /* contemporain d'abord (retour d'Aubin) : les titres d'avant 2012 ne restent que si le reste est trop mince */
  const recentsPool = prefereRecent(ctx.titres) ? pool.filter(recent) : pool;
  const recu = (recentsPool.length >= RECO_MIN * 2 ? recentsPool : pool).filter((t) => bienRecu(t));
  const poolReco = recu.length >= RECO_MIN ? recu : pool;
  const recuNv = pool.filter((t) => bienRecu(t, true));
  const poolNouveautes = recuNv.length >= RECO_MIN ? recuNv : pool;
  const etabli = poolReco.filter((t) => estEtabli(t, maintenant));
  /* Repli : si le catalogue de la personne est trop mince, on garde tout plutôt que d'afficher du vide. */
  const solide = etabli.length >= CARROUSEL + 3 ? etabli : poolReco;
  const surPl = ctx.plateformes?.length
    ? solide.filter((t) => surPlateformes(t, ctx.plateformes))
    : [];
  const surAssez = surPl.length >= CARROUSEL + PROCHAINS + 10;
  const carrouselPool = ctx.plateformes?.length && surAssez ? surPl : solide;
  const elargiPlateformes = !!ctx.plateformes?.length && !surAssez;
  const aDeux = !!(ctx.filtres?.aDeux && ctx.partenaire);
  const cartes = new Map<string, Carte>();
  const carte = (t: Title): Carte => {
    let c = cartes.get(t.id);
    if (!c) {
      const p = prevoir(ctx.model, t);
      const m = aDeux ? Math.min(p.m, prevoir(ctx.partenaire as Model, t).m) : p.m;
      c = {
        id: t.id,
        t,
        p,
        m,
        surSesPlateformes: surPlateformes(t, ctx.plateformes),
        fourchette: fourchette({ m, sd: p.sd }, ctx.model.n),
      };
      cartes.set(t.id, c);
    }
    return c;
  };
  return {
    ctx,
    pool,
    solide,
    poolReco,
    poolNouveautes,
    carrouselPool,
    elargiPlateformes,
    carte,
    aDeux,
  };
}

/* Score de rank() recopié pour un tri préalable exact (sans la récence, au plus 0,4) : un titre dont le score
   reste plus de 4(1-lambda)/lambda sous celui du n-ième ne peut pas entrer dans les n premiers de rank(). */
function scoreRank(c: Carte, toutAcces?: boolean): number {
  const t = c.t,
    p = c.p;
  return (
    scorePerso(p) +
    0.5 * (+(t.cf as number) || 0) -
    (!toutAcces && t.tmdb && !(t.plateformes || []).length ? 0.6 : 0)
  );
}
function classer(pr: Prepa, titres: Title[], n: number, lambda: number): Carte[] {
  const { ctx } = pr;
  const cs = titres.map(pr.carte).filter((c) => !c.p.trap || c.p.m >= 7.5);
  if (!cs.length) return [];
  const sc = cs.map((c) => scoreRank(c, ctx.toutAcces));
  const tri = sc.slice().sort((a, b) => b - a);
  const seuil = tri[Math.min(n, tri.length) - 1] as number;
  const marge = (4 * (1 - lambda)) / lambda + (ctx.minYear ? 0.4 : 0) + 1e-6;
  const retenus = cs.filter((_c, i) => (sc[i] as number) >= seuil - marge).map((c) => c.t);
  return E.rank(ctx.model, retenus, {
    n,
    lambda,
    explore: false,
    minYear: ctx.minYear,
    toutAcces: ctx.toutAcces,
  }).map((x) => pr.carte(x.t));
}

/* Lassitude (18/12/2026, retour d'Aubin : « il recommande toujours les mêmes choses ») : un titre montré plus de
   VUS_JOURS_LIBRES jours sans qu'on y touche recule de VUS_RECUL places par jour de plus. La note prévue ne change pas. */
export const VUS_JOURS_LIBRES = 2;
export const VUS_RECUL = 3;
export function reculerVus<T extends { id: string }>(
  liste: T[],
  vus?: Record<string, number> | null,
): T[] {
  if (!vus) return liste;
  return liste
    .map((c, i) => ({ c, i, k: i + VUS_RECUL * Math.max(0, (vus[c.id] || 0) - VUS_JOURS_LIBRES) }))
    .sort((a, b) => a.k - b.k || a.i - b.i)
    .map((x) => x.c);
}

/* Les moins connus devant : notoriété 1 remonte de MOINS_CONNUS_PLACES places, notoriété 2 de la moitié. */
export function moinsConnusDevant<T extends { t: Title }>(liste: T[]): T[] {
  return liste
    .map((c, i) => {
      const n = c.t.notoriete;
      const b = n == null ? 0 : n <= 1 ? 1 : n === 2 ? 0.5 : 0;
      return { c, k: i - MOINS_CONNUS_PLACES * b, i };
    })
    .sort((a, b) => a.k - b.k || a.i - b.i)
    .map((x) => x.c);
}

/* Ordre complet du carrousel et des suivants. */
function ordre(pr: Prepa, n: number): Carte[] {
  let l: Carte[];
  if (pr.aDeux) {
    // À deux : la note la plus basse des deux décide de l'ordre (rank ne connaît qu'un modèle)
    l = pr.carrouselPool
      .map(pr.carte)
      .filter((c) => !c.p.trap || c.m >= 7.5)
      .sort((a, b) => b.m - a.m)
      .slice(0, n);
  } else l = avecPreuve(classer(pr, pr.carrouselPool, n * 3, 0.6), CARROUSEL + 3).slice(0, n);
  return reculerVus(pr.ctx.moinsConnus ? moinsConnusDevant(l) : l, pr.ctx.vus);
}

function choisirCarrousel(pr: Prepa, liste: Carte[]): Carte[] {
  const { ctx } = pr;
  const places: (Carte | null)[] = new Array(CARROUSEL).fill(null);
  const byId = new Map(ctx.titres.map((t) => [t.id, t]));
  const pris = new Set<string>();
  (ctx.garder || []).forEach((g) => {
    const t = byId.get(g.id);
    const i = g.rang - 1;
    if (!t || i < 0 || i >= CARROUSEL || places[i] || pris.has(t.id)) return;
    places[i] = pr.carte(t);
    pris.add(t.id);
  });
  const fixes = new Set(places.map((c, i) => (c ? i : -1)).filter((i) => i >= 0));
  const libres = CARROUSEL - fixes.size;
  const rangDe = new Map(liste.map((c, i) => [c.id, i]));
  let choix = liste.filter((c) => !pris.has(c.id)).slice(0, libres);
  /* Films et séries mélangés (16/12/2026, retour d'Aubin : ses séries, mieux prévues, prenaient les 5 places) :
     sans choix Films ou Séries, au moins 2 de chaque sur 5 quand il en existe prévus à 7 ou plus. */
  if (!ctx.filtres?.type && !pr.aDeux && (ctx.format == null || ctx.format === 'les deux')) {
    for (const serie of [false, true]) {
      const est = (c: Carte) => (c.t.type === 'serie') === serie;
      const autresDispo = liste.filter((c) => est(c) && !pris.has(c.id) && c.m >= 7);
      let manque =
        MELANGE_MIN -
        [...fixes].filter((i) => est(places[i] as Carte)).length -
        choix.filter(est).length;
      while (manque > 0 && autresDispo.length) {
        const c = autresDispo.shift() as Carte;
        if (choix.some((x) => x.id === c.id)) continue;
        let j = -1;
        for (let q = choix.length - 1; q >= 0; q--)
          if (!est(choix[q] as Carte)) {
            j = q;
            break;
          }
        if (j < 0) {
          if (choix.length < libres) choix.push(c);
          else break;
        } else choix.splice(j, 1, c);
        manque--;
      }
    }
    choix.sort((a, b) => (rangDe.get(a.id) ?? 0) - (rangDe.get(b.id) ?? 0));
  }
  /* Au moins 3 sur 5 sur ses plateformes, s'il en existe 3 prévus à 7 ou plus. */
  const plats = ctx.plateformes || [];
  if (plats.length) {
    const besoin = 3;
    const surPl = (c: Carte) => c.surSesPlateformes;
    const candidats = liste
      .filter((c) => surPl(c) && !pris.has(c.id))
      .concat(
        pr.carrouselPool
          .map(pr.carte)
          .filter((c) => surPl(c) && c.m >= 7 && !rangDe.has(c.id) && !pris.has(c.id))
          .sort((a, b) => b.m - a.m),
      );
    const dispo = candidats.filter((c) => c.m >= 7).length;
    const fixesPl = [...fixes].filter((i) => surPl(places[i] as Carte)).length;
    if (dispo >= besoin) {
      let k = 0;
      while (fixesPl + choix.filter(surPl).length < besoin && k < candidats.length) {
        const c = candidats[k++] as Carte;
        if (choix.some((x) => x.id === c.id)) continue;
        let j = -1;
        for (let q = choix.length - 1; q >= 0; q--)
          if (!surPl(choix[q] as Carte)) {
            j = q;
            break;
          }
        if (j < 0) {
          if (choix.length < libres) choix.push(c);
          else break;
        } else choix.splice(j, 1, c);
      }
      const r = (c: Carte) => rangDe.get(c.id) ?? 1e6 + candidats.indexOf(c);
      choix = choix.sort((a, b) => r(a) - r(b));
    }
  }
  const out: Carte[] = [];
  let q = 0;
  for (let i = 0; i < CARROUSEL; i++) {
    const c = places[i] || choix[q++];
    if (c) out.push(c);
  }
  return out;
}

/* ---------- rangées ---------- */

function rangee(
  pr: Prepa,
  id: IdRangee,
  textes: { titre: string; sous: string },
  items: Carte[],
  pris: Set<string>,
  trait?: string,
): Rangee | null {
  const libres = reculerVus(
    items.filter((c) => !pris.has(c.id)),
    pr.ctx.vus,
  ).slice(0, RANGEE_MAX);
  if (libres.length < RANGEE_MIN) return null;
  libres.forEach((c) => {
    pris.add(c.id);
  });
  const r: Rangee = { id, titre: textes.titre, sous: textes.sous, items: libres };
  if (trait) r.trait = trait;
  return r;
}
const parNote = (a: Carte, b: Carte) => b.m - a.m;

function nouveautes(pr: Prepa, maintenant: number): { items: Carte[]; fenetre: number } {
  const dates = pr.poolNouveautes
    .map((t) => ({ t, d: t.sortie ? Date.parse(t.sortie) : Number.NaN }))
    .filter((x) => Number.isFinite(x.d) && x.d <= maintenant + 30 * 864e5);
  let items: Carte[] = [],
    fenetre = FENETRES[0] as number;
  for (const f of FENETRES) {
    fenetre = f;
    items = dates
      .filter((x) => maintenant - x.d < f * 30.4375 * 864e5)
      .map((x) => pr.carte(x.t))
      .filter((c) => !c.p.trap)
      .sort(parNote);
    items = avecPreuve(items, 3, 0.5);
    if (items.length >= NOUVEAUTES_MIN) break;
  }
  return { items, fenetre };
}

/* Les 4 traits qui font le plus monter la note, assez sûrs pour nommer une rangée : effet moins un écart-type
   au-dessus de 0 (weights() rend l'intervalle à 95 %, soit ±1,96 écart-type). L'intervalle à 95 % entier au-dessus
   de 0 est trop exigeant : sur les 82 notes de js/seed.js, un seul trait qui monte la note le passe. Sous 4 traits,
   les rangées « Dans ton style » et « Un peu d'audace » les remplacent (lot3-textes.md, §1.6). */
export const SIGMA_RANGEE = 1;
export function traitsQuiMontent(model: Model): string[] {
  return E.weights(model)
    .filter(
      (w) =>
        TRAITS_ADN.indexOf(w.k) >= 0 &&
        !SANS_RANGEE.has(w.k) &&
        w.mean - (SIGMA_RANGEE * (w.hi - w.lo)) / 3.92 > 0,
    )
    .sort((a, b) => b.mean - a.mean)
    .slice(0, 4)
    .map((w) => w.k);
}
/* Paire du jour parmi les 6 paires des 4 traits : hash(jour) % 6. */
export function paireDuJour(traits: string[], jour: string): [string, string] | null {
  if (traits.length < 4) return null;
  const [a, b] = PAIRES[hashJour(jour) % PAIRES.length] as [number, number];
  return [traits[a] as string, traits[b] as string];
}
function rangeeTrait(pr: Prepa, k: string): Carte[] {
  return pr.poolReco
    .filter((t) => E.tv(t, k) >= 2)
    .map(pr.carte)
    .filter((c) => (PIEGE_PAR_NATURE.has(k) || !c.p.trap) && c.m >= 6)
    .sort(parNote);
}

function rangeesAdn(pr: Prepa, jour: string, pris: Set<string>): Rangee[] {
  const traits = traitsQuiMontent(pr.ctx.model);
  const paire = paireDuJour(traits, jour);
  const out: Rangee[] = [];
  if (paire) {
    // la paire du jour d'abord ; une rangée trop courte laisse sa place au trait suivant des 4
    const ordreT = [...paire, ...traits.filter((k) => paire.indexOf(k) < 0)];
    for (const k of ordreT) {
      if (out.length >= 2) break;
      const r = rangee(
        pr,
        'adn',
        TEXTES_ADN[k] as { titre: string; sous: string },
        rangeeTrait(pr, k),
        pris,
        k,
      );
      if (r) out.push(r);
    }
    return out;
  }
  const ouverts = pr.poolReco.map(pr.carte).filter((c) => !c.p.trap && c.m >= 6.5);
  const style = rangee(
    pr,
    'dans_ton_style',
    TEXTES_RANGEES.dans_ton_style,
    avecPreuve(ouverts, RANGEE_MAX).sort((a, b) => b.p.knn - a.p.knn),
    pris,
  );
  const audace = rangee(
    pr,
    'audace',
    TEXTES_RANGEES.audace,
    ouverts.slice().sort((a, b) => b.p.epi - a.p.epi),
    pris,
  );
  if (style) out.push(style);
  void audace; // 18/12 : « Un peu d'audace » (les titres les plus incertains) n'est plus sur la page principale
  return out;
}

function voirPlus(pr: Prepa, adn: Rangee[], pris: Set<string>): Rangee[] {
  const tous = pr.poolReco.map(pr.carte);
  const out: (Rangee | null)[] = [
    rangee(
      pr,
      'choix_audacieux',
      TEXTES_RANGEES.choix_audacieux,
      tous
        .filter((c) => c.m >= AUDACIEUX_MIN && !c.p.sure && !c.p.trap)
        .sort((a, b) => b.p.epi - a.p.epi),
      pris,
    ),
    rangee(
      pr,
      'traite',
      TEXTES_RANGEES.traite,
      tous
        .filter(
          (c) =>
            c.t.type === 'serie' &&
            E.tv(c.t, 'fin') >= 2 &&
            (c.t.saisons || 1) <= TRAITE_SAISONS &&
            !c.p.trap,
        )
        .sort(parNote),
      pris,
    ),
    adn.some((r) => r.trait === 'com')
      ? null
      : rangee(
          pr,
          'comedie',
          TEXTES_RANGEES.comedie,
          tous
            .filter((c) => E.tv(c.t, 'com') >= 2 && E.tv(c.t, 'sat') < 2 && !c.p.trap)
            .sort(parNote),
          pris,
        ),
    rangee(
      pr,
      'pieges',
      TEXTES_RANGEES.pieges,
      tous.filter((c) => c.m < E.LIKE && (c.t.notoriete || 0) >= 2).sort((a, b) => a.m - b.m),
      pris,
    ),
  ];
  return out.filter((r): r is Rangee => !!r);
}

/* ---------- carte sponsorisée ---------- */

/* Éligible : non abonné et consentant ; titre ouvert ; ADN étiqueté (pas tInf) ; moins de 3 vues ; note prévue
   brute (predict().m, jamais celle « À deux ») d'au moins 7 ; jamais à la place 1. */
export function sponsoriseEligible(
  model: Model,
  c: CampagneSponsorisee,
  qui: { abonne?: boolean; consentement?: boolean },
  position = 2,
): boolean {
  if (qui.abonne || !qui.consentement) return false;
  if (position <= 1) return false;
  const t = c.titre;
  if (!t || !estOuvert(t) || t.tInf) return false;
  if ((c.vues || 0) >= SPONSORISE_VUES_MAX) return false;
  return prevoir(model, t).m >= SPONSORISE_MIN;
}

function sponsorise(
  pr: Prepa,
  position: number,
  dejaMontres: Set<string>,
): CarteSponsorisee | null {
  const { ctx } = pr;
  if (!ctx.sponsorises?.length) return null;
  const byId = new Map(ctx.titres.map((t) => [t.id, t]));
  const byTmdb = new Map<string, Title>();
  ctx.titres.forEach((t) => {
    const k = cleTmdb(t);
    if (k) byTmdb.set(k, t);
  });
  for (const c of ctx.sponsorises) {
    if (!c.titre) continue;
    const k = cleTmdb(c.titre);
    const sien = byId.get(c.titre.id) || (k ? byTmdb.get(k) : undefined);
    // un titre absent de ses titres est ouvert ; sinon, son statut à lui décide
    const t: Title = sien
      ? { ...c.titre, ...sien }
      : { ...c.titre, statut: c.titre.statut ?? 'candidat' };
    if (dejaMontres.has(t.id)) continue;
    if (!sponsoriseEligible(ctx.model, { ...c, titre: t }, ctx, position)) continue;
    return { campagne: c.campagne, annonceur: c.annonceur, carte: pr.carte(t), position };
  }
  return null;
}

/* ---------- page ---------- */

export function pagePourToi(ctx: ContextePourToi): PagePourToi {
  const pr = preparer(ctx);
  const maintenant = ctx.maintenant ?? Date.now();
  const jour = ctx.jour || jourDe(maintenant);
  const liste = ordre(pr, CARROUSEL + PROCHAINS + 10);
  const carrousel = choisirCarrousel(pr, liste);
  const pris = new Set(carrousel.map((c) => c.id));

  const rangees: Rangee[] = [];
  // Valeurs sûres : seulement sur ses abonnements
  const plats = ctx.plateformes || [];
  if (plats.length) {
    const surs = pr.solide.filter((t) => {
      const c = pr.carte(t);
      return c.p.sure && !c.p.trap && c.surSesPlateformes && !pris.has(t.id);
    });
    const vs = rangee(
      pr,
      'valeurs_sures',
      TEXTES_RANGEES.valeurs_sures,
      pr.aDeux ? surs.map(pr.carte).sort(parNote) : classer(pr, surs, RANGEE_MAX, 0.6),
      pris,
    );
    if (vs) rangees.push(vs);
  }
  // carte sponsorisée : seule, entre Valeurs sûres et Nouveautés ; jamais à la place 1
  const sp = carrousel.length ? sponsorise(pr, 1 + rangees.length + 1, pris) : null;
  if (sp) pris.add(sp.carte.id);

  const nv = nouveautes(pr, maintenant);
  const nouv = rangee(
    pr,
    'nouveautes',
    nv.fenetre > 12 ? TEXTES_RANGEES.nouveautes_loin : TEXTES_RANGEES.nouveautes,
    nv.items,
    pris,
  );
  if (nouv) rangees.push(nouv);
  const adn = rangeesAdn(pr, jour, pris);
  adn.forEach((r) => {
    if (rangees.length < RANGEES_MAX) rangees.push(r);
  });

  /* Partout, de la meilleure note prévue à la moins bonne : le choix des titres reste le même, seul l'ordre d'affichage suit la note. */
  carrousel.sort(parNote);
  for (const r of rangees) r.items.sort(parNote);
  const plus = voirPlus(pr, adn, pris);
  for (const r of plus) r.items.sort(parNote);
  return {
    carrousel,
    rangees,
    voirPlus: plus,
    sponsorise: sp,
    elargir: nv.items.filter((c) => !carrousel.some((x) => x.id === c.id)).length < NOUVEAUTES_MIN,
    fenetre: nv.fenetre,
    aSeptOuPlus: pr.poolReco.filter((t) => pr.carte(t).m >= 7).length,
    elargiPlateformes: pr.elargiPlateformes,
  };
}

/* Les n titres qui viendraient après le carrousel (« Trier mes prochains choix »). */
export function prochains(ctx: ContextePourToi, n = PROCHAINS): Carte[] {
  const pr = preparer(ctx);
  const liste = ordre(pr, CARROUSEL + n + 10);
  const car = new Set(choisirCarrousel(pr, liste).map((c) => c.id));
  return liste
    .filter((c) => !car.has(c.id))
    .slice(0, n)
    .sort(parNote);
}

/* Après Déjà vu ou Pas pour moi : le suivant prend la même place. Garde la règle des 3 sur 5 sur ses plateformes. */
export function remplacer(ctx: ContextePourToi, carrousel: Carte[], id: string): Carte[] {
  const i = carrousel.findIndex((c) => c.id === id);
  if (i < 0) return carrousel;
  const montres = new Set(carrousel.map((c) => c.id));
  const pr = preparer({ ...ctx, exclure: [...(ctx.exclure || []), ...montres] });
  const suivants = ordre(pr, CARROUSEL + PROCHAINS + 10);
  const reste = carrousel.filter((c) => c.id !== id);
  const plats = ctx.plateformes || [];
  let c: Carte | undefined;
  if (plats.length && (carrousel[i] as Carte).surSesPlateformes) {
    const sur = reste.filter((x) => x.surSesPlateformes).length;
    if (sur < 3) c = suivants.find((x) => x.surSesPlateformes && x.m >= 7);
  }
  c = c || suivants[0];
  const out = carrousel.slice();
  if (c) out.splice(i, 1, c);
  else out.splice(i, 1);
  return out.sort(parNote);
}
