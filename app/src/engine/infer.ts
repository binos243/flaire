/* Déduire l'ADN d'un titre (13 traits de 0 à 3) à partir des données TMDB : port exact de js/traits.js (infer),
   pour que le moteur calcule à la volée les traits d'un titre hors bibliothèque (audit 2.3) : un film d'auteur aimé,
   trouvé par la recherche ou importé, compte comme les autres. Mêmes règles, mêmes poids, même arrondi. */
import type { Title } from './types';

// [motif (expression régulière sur le mot-clé en minuscules), poids]
const LEX: Record<string, [RegExp, number][]> = {
  eni: [
    [
      /time (loop|travel|paradox|machine)|temporal|parallel (world|universe)|alternate (reality|universe|timeline)|multiverse/,
      3,
    ],
    [
      /survival game|death game|deadly game|killing game|game of death|escape room|battle royale/,
      3,
    ],
    [
      /^mystery$|mystery box|unexplained|enigma|riddle|puzzle|labyrinth|strange (town|events|phenomen)|trapped in|simulation|simulated reality/,
      2,
    ],
    [
      /conspiracy|secret (society|organization|experiment|project)|cover[- ]up|cult|disappearance|missing person|vanish|amnesia|memory loss|identity|whodunit|nonlinear|mind[- ]bend|dream/,
      1,
    ],
    [/chess|game show|competition|codebreak|cipher|code/, 1],
  ],
  ruse: [
    [
      /con (artist|man|woman)|swindl|grifter|scam|heist|robbery plan|criminal mastermind|mastermind|master thief|illusionist|magician/,
      3,
    ],
    [
      /genius|prodigy|chess|manipulat|cat and mouse|double cross|deception|mentalist|hacker|strategist|poker|gambl|fraud/,
      2,
    ],
    [/detective|lawyer|negotiat|spy|undercover|blackmail|revenge plan/, 1],
  ],
  emp: [
    [
      /stalk|obsess|gaslight|coercive|toxic relationship|psychological abuse|abusive relationship|home invasion|intruder|captiv|held captive/,
      3,
    ],
    [
      /manipulat|harass|kidnapp|abduct|cult|psychopath|sociopath|neighbor|neighbour|unreliable narrator|femme fatale|affair|domestic abuse|voyeur|predator|grooming/,
      2,
    ],
    [/blackmail|toxic|jealous|paranoia|surveillance|isolation|dark secret|secret past/, 1],
  ],
  com: [
    [
      /sitcom|feel[- ]good|heartwarming|buddy comedy|family comedy|odd couple|road trip|bachelor party|wedding|friendship/,
      2,
    ],
    [/ensemble cast|workplace comedy|slapstick|hangover|best friend/, 1],
  ],
  ado: [
    [
      /teenage girl|teenager|high school|coming of age|boarding school|teen (horror|drama)|mass hysteria/,
      2,
    ],
    [
      /telekinesis|supernatural power|superpower|witch|witchcraft|paranormal|possession|haunting|ghost|psychic|super power|mutant/,
      2,
    ],
    [/school|adolescen|youth|girl group|prom/, 1],
  ],
  act: [
    [
      /car chase|explosion|shootout|gunfight|martial arts|action hero|kaiju|giant monster|street racing|car race|blockbuster|one man army|mercenar|special forces/,
      2,
    ],
    [
      /superhero|fight|battle|war|assassin|terrorist|bomb|chase|military|army|soldier|sword|dystopia/,
      1,
    ],
  ],
  sat: [
    [
      /satire|satirical|parody|spoof|mockumentary|political satire|social satire|class (satire|struggle)|eat the rich/,
      3,
    ],
    [
      /black comedy|dark comedy|dark humor|cynic|irony|ironic|consumerism|capitalism|corporate greed|social commentary|social class|class differences|rich people/,
      2,
    ],
  ],
  proc: [
    [
      /police procedural|procedural|case of the week|crime solving|medical drama|legal drama|courtroom drama/,
      2,
    ],
    [/fbi|police|detective|investigator|lawyer|hospital|doctor|consultant/, 1],
  ],
  lent: [
    [/slow burn|slow[- ]paced|contemplative|meditative|arthouse|melancholy|existential/, 2],
    [/character study|introspective|psychological drama/, 1],
  ],
  tot: [[/the chosen one|chosen one|prophecy/, 1]],
  ryt: [
    [
      /plot twist|twist ending|cliffhanger|shocking twist|race against time|ticking clock|one night|real time/,
      2,
    ],
    [/suspense|thrilling|tense|intense|fast[- ]paced|binge/, 1],
  ],
  real: [
    [
      /murder investigation|missing person|disappearance|whodunit|police investigation|harlan coben|murder mystery|crime investigation|cold case|missing child|kidnapping/,
      2,
    ],
    [/detective|investigation|murder|secret|lies|small town|based on novel or book/, 1],
  ],
};

// Genres TMDB (films et séries)
const G: Record<string, number[]> = {
  action: [28, 10759],
  aventure: [12],
  animation: [16],
  comedie: [35],
  crime: [80],
  docu: [99],
  drame: [18],
  famille: [10751, 10762],
  fantasy: [14],
  histoire: [36],
  horreur: [27],
  mystere: [9648],
  romance: [10749],
  sf: [878, 10765],
  thriller: [53],
  guerre: [10752, 10768],
  western: [37],
  hors: [10763, 10764, 10766, 10767, 10770, 10402],
};
function has(ids: number[], name: string): boolean {
  return (G[name] || []).some((g) => ids.indexOf(g) >= 0);
}

export interface EntreeInfer {
  type?: string;
  genreIds?: number[];
  kw?: string[];
  statut_prod?: string;
  saisons?: number | null;
  episodes?: number | null;
  duree?: number | null;
}

export function infer(d: EntreeInfer): Record<string, number> {
  const kw = (d.kw || []).map((k) => String(k).toLowerCase());
  const gid = d.genreIds || [],
    serie = d.type === 'serie';
  const s: Record<string, number> = {
    eni: 0,
    ruse: 0,
    emp: 0,
    com: 0,
    ado: 0,
    act: 0,
    sat: 0,
    proc: 0,
    lent: 0,
    tot: 0,
    ryt: 1,
    real: 0,
    fin: 0,
  };
  Object.keys(LEX).forEach((k) => {
    let hit = 0;
    LEX[k]!.forEach((rule) => {
      const n = kw.filter((w) => rule[0].test(w)).length;
      if (n) hit += rule[1] + Math.min(1, (n - 1) * 0.5); // plusieurs mots-clés du même motif renforcent un peu
    });
    s[k]! += hit;
  });
  // Genres
  if (has(gid, 'mystere')) s.eni! += 1;
  if (has(gid, 'sf') && s.eni! >= 1) s.eni! += 0.5;
  if (has(gid, 'action')) s.act! += serie ? 1 : 1.5;
  if (has(gid, 'thriller')) s.ryt! += 0.5;
  if (has(gid, 'crime') && !has(gid, 'sf') && !has(gid, 'fantasy')) s.real! += 0.5;
  if (has(gid, 'horreur') && s.ado! >= 1) s.ado! += 0.5;
  if (has(gid, 'comedie')) {
    if (s.sat! >= 2) s.com! += 1;
    else s.com! += 2;
    if (has(gid, 'famille') || kw.some((w) => /friendship|family|feel/.test(w))) s.com! += 0.5;
  }
  if (has(gid, 'sf') || has(gid, 'fantasy')) s.real = Math.min(s.real!, 0.4);
  if (!has(gid, 'comedie')) s.com = Math.min(s.com!, 0.4); // « friendship » ou « family » sans le genre comédie ne font pas une comédie
  if (has(gid, 'mystere') && (has(gid, 'thriller') || has(gid, 'crime') || has(gid, 'sf')))
    s.ryt! += 0.5; // énigme menée comme un thriller
  // Séries : procédural, longueur, fin
  if (serie) {
    const eps = d.episodes || 0,
      sais = d.saisons || 1;
    if ((has(gid, 'crime') || s.proc! >= 1) && eps / sais >= 16) s.proc! += 1;
    if (sais >= 5 && s.eni! >= 2) s.lent! += 1; // énigme étirée sur de nombreuses saisons
    if (d.statut_prod === 'terminee') s.fin = sais <= 3 ? 3 : 2;
    else if (d.statut_prod === 'annulee') s.fin = sais <= 1 && eps <= 10 ? 1 : 0;
    else s.fin = 1;
    if (kw.some((w) => /miniseries|limited series/.test(w))) {
      s.fin = 3;
      s.ryt! += 0.5;
    }
    if (sais === 1 && d.statut_prod === 'terminee') s.ryt! += 0.5;
  } else {
    s.fin = kw.some((w) => /cliffhanger|part one|part 1/.test(w)) ? 1 : 3;
    if (d.duree && d.duree >= 165) s.lent! += 1;
  }
  const out: Record<string, number> = {};
  Object.keys(s).forEach((k) => {
    out[k] = Math.max(0, Math.min(3, Math.round(s[k]!)));
  });
  return out;
}

/* Un titre sans aucune étiquette (ni à la main, ni déduite à l'ajout) : ses traits sont déduits ici. */
export function sansAdn(t: Title): boolean {
  const T = t.t;
  if (!T || typeof T !== 'object') return true;
  for (const k in T) if (T[k] != null && isFinite(+(T[k] as number))) return false;
  return true;
}
const CACHE = new WeakMap<object, { cle: string; v: Record<string, number> }>();
export function adnDeduit(t: Title): Record<string, number> {
  const cle = [
    (t.genreIds || []).join(','),
    (t.kw || []).length,
    t.type,
    t.statut_prod,
    t.saisons,
    t.episodes,
    t.duree,
  ].join('|');
  const c = CACHE.get(t);
  if (c && c.cle === cle) return c.v;
  const v = infer({
    type: t.type,
    genreIds: t.genreIds,
    kw: t.kw,
    statut_prod: t.statut_prod,
    saisons: t.saisons,
    episodes: t.episodes,
    duree: t.duree,
  });
  CACHE.set(t, { cle, v });
  return v;
}
