/* Flair, Profil (lot 3, mission M1). Fonctions pures : ni DOM, ni réseau, ni écriture.
   ADN, archétype, phrase en trois temps et avatar viennent de weights() et traitStats() du moteur, sans calcul de
   note nouveau. « Vu juste » et « déception » suivent à la lettre public.flair_titres() (docs/indicateurs.md) :
   le même fixture (tests/fixtures/recommandes.json) vérifie le vitest et le test SQL. Textes : lot3-textes.md, §3. */
import { engine as E, type Model, type Title, type Weight } from './engine';

/* ---------- ADN ---------- */

/* Ordre et noms affichés (§3.5) : 5 traits qui attirent, 5 qui peuvent faire décrocher, 3 qui nuancent. */
export const TRAITS_PROFIL: readonly { k: string; nom: string; ligne: string }[] = [
  { k: 'eni', nom: 'Énigme', ligne: 'Un mystère qui obsède, un jeu à règles.' },
  { k: 'ruse', nom: 'Ruse', ligne: 'Le plus malin gagne par la tête.' },
  { k: 'emp', nom: 'Emprise', ligne: 'Une menace qui se resserre sur le quotidien.' },
  { k: 'com', nom: 'Comédie', ligne: 'Une comédie chaleureuse, sans cynisme.' },
  { k: 'ado', nom: 'Surnaturel', ligne: 'Des ados, du surnaturel trouble, des pouvoirs.' },
  { k: 'act', nom: 'Action', ligne: 'Poursuites, combats, grand spectacle.' },
  { k: 'sat', nom: 'Satire', ligne: "L'ironie et la satire sur la société." },
  { k: 'proc', nom: 'Affaire par épisode', ligne: 'Une affaire bouclée à chaque épisode.' },
  { k: 'lent', nom: 'Lenteur', ligne: 'Un rythme lent, des épisodes de trop.' },
  { k: 'tot', nom: 'Mystère dévoilé', ligne: 'Le mystère est expliqué trop tôt.' },
  { k: 'ryt', nom: 'Rythme rapide', ligne: 'Un coup de théâtre à chaque épisode.' },
  { k: 'real', nom: 'Chute finale', ligne: 'Une enquête réaliste, avec sa chute à la fin.' },
  { k: 'fin', nom: 'Vraie fin', ligne: 'Une histoire qui a une vraie fin.' },
  /* audit 2.0 et 2.4 : traits tirés des genres et mots-clés TMDB */
  { k: 'rom', nom: 'Romance', ligne: 'Une histoire d’amour au cœur du titre.' },
  { k: 'emo', nom: 'Émotion', ligne: 'Un drame qui serre le cœur.' },
  { k: 'peur', nom: 'Frisson', ligne: 'La peur, l’épouvante, les sursauts.' },
  { k: 'feel', nom: 'Feel-good', ligne: 'Un titre qui fait du bien.' },
];
/* Les 13 traits d'origine : l'avatar reste le même qu'avant l'ajout des 4 traits TMDB. */
const TRAITS_AVATAR = TRAITS_PROFIL.slice(0, 13);
/* « beaucoup » dès un effet d'un point sur la note */
export const FORCE_BEAUCOUP = 1;

export interface LigneAdn {
  k: string;
  nom: string;
  ligne: string;
  sens: 'monte' | 'baisse';
  force: 'beaucoup' | 'un_peu';
  /* sûr : l'intervalle ne contient pas 0 (sinon barre pâle) */
  sur: boolean;
  /* effet sur la note, en points (jamais affiché) : sert à la longueur de la barre */
  effet: number;
  detail: { titres: number; adores: number; rates: number };
  /* audit 2.4 : titres notés qui portent ce trait (niveau 2 ou plus), aimés (Bien ou Adoré) et pas aimés */
  soutien: { aimes: number; pasAimes: number };
}
export interface Adn {
  lignes: LigneAdn[];
  /* les 3 traits forts et sûrs (vue repliée), du plus fort au moins fort */
  forts: LigneAdn[];
}

function poids(model: Model): Record<string, Weight> {
  const w: Record<string, Weight> = {};
  E.weights(model).forEach((x) => {
    w[x.k] = x;
  });
  return w;
}

/* Audit 2.4 : le portrait vient des titres notés. Un trait ne « monte » que si au moins un titre aimé (Bien ou
   Adoré) le porte, et ne « baisse » que si au moins un titre pas aimé le porte. Les réponses aux duels seules
   (« Aucun des deux » partout, par exemple) ne font jamais une affirmation. */
export function soutiens(titres: Title[]): Record<string, { aimes: number; pasAimes: number }> {
  const out: Record<string, { aimes: number; pasAimes: number }> = {};
  for (const tr of TRAITS_PROFIL) out[tr.k] = { aimes: 0, pasAimes: 0 };
  for (const t of titres || []) {
    if (!E.isRated(t)) continue;
    const y = (E.target(t) as { y: number }).y;
    for (const tr of TRAITS_PROFIL) {
      if (E.tv(t, tr.k) < 2) continue;
      const s = out[tr.k] as { aimes: number; pasAimes: number };
      if (y >= E.LIKE) s.aimes++;
      else s.pasAimes++;
    }
  }
  return out;
}
function soutenu(
  sou: Record<string, { aimes: number; pasAimes: number }> | null,
  k: string,
  sens: 'monte' | 'baisse',
): boolean {
  if (!sou) return true;
  const s = sou[k];
  return !!s && (sens === 'monte' ? s.aimes > 0 : s.pasAimes > 0);
}

export function adn(model: Model, titres: Title[]): Adn {
  const w = poids(model);
  const sou = soutiens(titres);
  const st: Record<string, { n: number; love: number; bad: number }> = {};
  E.traitStats(titres).forEach((s) => {
    if (s.k) st[s.k] = s;
  });
  const lignes = TRAITS_PROFIL.map((tr): LigneAdn => {
    const x = w[tr.k] as Weight;
    const s = st[tr.k] || { n: 0, love: 0, bad: 0 };
    const sens = x.mean >= 0 ? 'monte' : 'baisse';
    return {
      k: tr.k,
      nom: tr.nom,
      ligne: tr.ligne,
      sens,
      force: Math.abs(x.mean) >= FORCE_BEAUCOUP ? 'beaucoup' : 'un_peu',
      sur: (x.lo > 0 || x.hi < 0) && soutenu(sou, tr.k, sens),
      effet: x.mean,
      detail: {
        titres: s.n,
        adores: Math.round(s.love * s.n),
        rates: Math.round(s.bad * s.n),
      },
      soutien: sou[tr.k] as { aimes: number; pasAimes: number },
    };
  });
  const forts = lignes
    .filter((l) => l.sur)
    .sort((a, b) => Math.abs(b.effet) - Math.abs(a.effet))
    .slice(0, 3);
  return { lignes, forts };
}

/* Texte au toucher d'un trait (§3.4). */
export function detailTrait(l: LigneAdn): string {
  const { titres: n, adores: a, rates: b } = l.detail;
  if (!n) return 'Pas encore de titre noté avec ce trait.';
  const r = b === 0 ? 'aucun raté' : b === 1 ? '1 raté' : `${b} ratés`;
  return `Sur tes ${n} titres où il pèse : ${a} adorés, ${r}`;
}

/* ---------- archétype ---------- */

export type CleArchetype =
  | 'detective'
  | 'stratege'
  | 'nerfs'
  | 'bonne_humeur'
  | 'reveur'
  | 'spectacle'
  | 'ironique'
  | 'affaires'
  | 'rythme'
  | 'chutes'
  | 'aller_au_bout'
  | 'curieux';

export const ARCHETYPES: Readonly<Record<CleArchetype, { nom: string; phrase: string }>> = {
  detective: { nom: "Détective dans l'âme", phrase: 'Tu veux trouver la clé avant la fin.' },
  stratege: { nom: 'Esprit stratège', phrase: 'Tu aimes voir le plus malin gagner.' },
  nerfs: { nom: 'Les nerfs à vif', phrase: "Tu aimes sentir l'étau se resserrer." },
  bonne_humeur: { nom: 'Bonne humeur', phrase: 'Tu veux rire sans cynisme, avec du cœur.' },
  reveur: { nom: 'Rêveur du bizarre', phrase: "Tu aimes ce qui trouble et ce qui s'éveille." },
  spectacle: { nom: 'Grand spectacle', phrase: 'Tu veux que ça explose, que ça cogne.' },
  ironique: { nom: 'Regard ironique', phrase: "Tu aimes qu'on se moque du monde, avec esprit." },
  affaires: { nom: 'Adepte des affaires', phrase: 'Tu aimes une affaire bouclée par épisode.' },
  rythme: { nom: "Rythme d'enfer", phrase: 'Tu veux un coup de théâtre à chaque épisode.' },
  chutes: { nom: 'Amateur de chutes', phrase: "Tu aimes la fin qu'on n'attend pas." },
  aller_au_bout: { nom: 'Pour aller au bout', phrase: 'Tu veux une histoire qui finit vraiment.' },
  curieux: { nom: 'Curieux de tout', phrase: 'Tu aimes des genres très différents.' },
};
/* Paires (§3.2), sans ordre, avant les traits seuls. */
const PAIRES_ARCH: readonly [string, string, CleArchetype][] = [
  ['eni', 'real', 'detective'],
  ['ruse', 'eni', 'stratege'],
  ['emp', 'ryt', 'nerfs'],
  ['real', 'ryt', 'chutes'],
];
const SEUL_ARCH: Readonly<Record<string, CleArchetype>> = {
  eni: 'detective',
  ruse: 'stratege',
  emp: 'nerfs',
  com: 'bonne_humeur',
  ado: 'reveur',
  act: 'spectacle',
  sat: 'ironique',
  proc: 'affaires',
  ryt: 'rythme',
  real: 'chutes',
  fin: 'aller_au_bout',
};
/* Un trait domine s'il monte la note d'au moins un demi-point. */
export const DOMINANT = 0.5;
export const ARCHETYPE_MIN_NOTES = 3;
export const ARCHETYPE_PROVISOIRE = 10;

export interface Archetype {
  cle: CleArchetype;
  nom: string;
  phrase: string;
  /* « Premier portrait » avant 10 notes */
  provisoire: boolean;
  traits: string[];
}

function traitsQuiAttirent(model: Model, titres?: Title[] | null): Weight[] {
  const w = poids(model);
  const sou = titres ? soutiens(titres) : null;
  return TRAITS_PROFIL.map((t) => w[t.k] as Weight)
    .filter((x) => x.mean > 0 && soutenu(sou, x.k, 'monte'))
    .sort((a, b) => b.mean - a.mean);
}

/* null avant 3 notes (pas d'archétype). titres : ses titres (audit 2.4, seuls les traits portés par un titre aimé
   comptent) ; sans eux, le calcul d'origine. */
export function archetype(model: Model, nNotes: number, titres?: Title[] | null): Archetype | null {
  if (nNotes < ARCHETYPE_MIN_NOTES) return null;
  const dom = traitsQuiAttirent(model, titres)
    .filter((x) => x.mean >= DOMINANT)
    .map((x) => x.k);
  const [a, b] = dom;
  let cle: CleArchetype = 'curieux';
  if (a) {
    const paire = b
      ? PAIRES_ARCH.find(([x, y]) => (x === a && y === b) || (x === b && y === a))
      : undefined;
    cle = paire ? paire[2] : SEUL_ARCH[a] || 'curieux';
  }
  const A = ARCHETYPES[cle];
  return {
    cle,
    nom: A.nom,
    phrase: A.phrase,
    provisoire: nNotes < ARCHETYPE_PROVISOIRE,
    traits: dom.slice(0, 2),
  };
}

/* ---------- phrase en trois temps (§3.3) ---------- */

export const FRAGMENTS: Readonly<
  Record<string, { attire: string; decroche: string; plus?: string }>
> = {
  eni: { attire: 'les mystères qui obsèdent', decroche: "le mystère n'avance pas" },
  ruse: { attire: 'les esprits les plus malins', decroche: 'les héros gagnent sans réfléchir' },
  emp: { attire: 'la menace qui se resserre', decroche: "la menace s'éloigne" },
  com: { attire: 'la comédie sans cynisme', decroche: "l'humour est cynique" },
  ado: { attire: 'le surnaturel qui trouble', decroche: 'tout est expliqué' },
  act: { attire: 'le grand spectacle', decroche: 'tout est spectacle' },
  sat: { attire: "l'ironie qui pique", decroche: 'tout est moquerie' },
  proc: { attire: 'une affaire par épisode', decroche: 'chaque épisode se ressemble' },
  lent: { attire: 'prendre son temps', decroche: 'ça traîne en longueur' },
  tot: { attire: 'savoir très tôt', decroche: 'le mystère est expliqué trop tôt' },
  ryt: {
    attire: 'les coups de théâtre',
    decroche: 'ça ralentit',
    plus: 'un rythme qui ne retombe pas',
  },
  real: {
    attire: 'les enquêtes à retournement',
    decroche: 'la fin est prévisible',
    plus: "une chute qu'on n'attend pas",
  },
  fin: {
    attire: 'les histoires bouclées',
    decroche: "l'histoire n'a pas de fin",
    plus: 'une vraie fin',
  },
  rom: { attire: 'les histoires d’amour', decroche: 'l’amour prend toute la place' },
  emo: { attire: 'les histoires qui serrent le cœur', decroche: 'ça tire trop les larmes' },
  peur: { attire: 'les frissons', decroche: 'ça fait trop peur' },
  feel: { attire: 'les titres qui font du bien', decroche: 'tout est trop gentil' },
};
export const PHRASE_VARIANTES = {
  sansDecroche: 'Ce que tu fuis, on le saura mieux avec tes notes.',
  sansDix: 'Note quelques titres pour trouver ton 10.',
  rien: 'Voilà un premier aperçu de tes goûts.',
} as const;
/* un trait fait décrocher s'il baisse la note d'au moins un demi-point */
export const DECROCHE = -0.5;

export interface Phrase {
  attire: string | null;
  decroche: string | null;
  dix: string | null;
  /* les lignes à afficher, variantes comprises */
  lignes: string[];
}

export function phrase(model: Model, nNotes: number, titres?: Title[] | null): Phrase {
  if (nNotes < ARCHETYPE_MIN_NOTES)
    return { attire: null, decroche: null, dix: null, lignes: [PHRASE_VARIANTES.rien] };
  const w = poids(model);
  const sou = titres ? soutiens(titres) : null;
  const att = traitsQuiAttirent(model, titres);
  const [a1, a2] = att;
  if (!a1) return { attire: null, decroche: null, dix: null, lignes: [PHRASE_VARIANTES.rien] };
  const f1 = FRAGMENTS[a1.k] as { attire: string };
  const f2 = a2 ? (FRAGMENTS[a2.k] as { attire: string }) : null; // un seul goût sûr : on ne cite que lui
  const attire = f2 ? `Tu aimes ${f1.attire} et ${f2.attire}.` : `Tu aimes ${f1.attire}.`;
  const bas = TRAITS_PROFIL.map((t) => w[t.k] as Weight)
    .filter((x) => x.mean <= DECROCHE && soutenu(sou, x.k, 'baisse'))
    .sort((a, b) => a.mean - b.mean)[0];
  const decroche = bas
    ? `Tu décroches quand ${(FRAGMENTS[bas.k] as { decroche: string }).decroche}.`
    : null;
  const plus = ['ryt', 'real', 'fin']
    .filter((k) => k !== a1.k && (w[k] as Weight).mean > 0)
    .sort((x, y) => (w[y] as Weight).mean - (w[x] as Weight).mean)[0];
  const dix = plus
    ? `Ton 10 : ${f1.attire}, avec ${(FRAGMENTS[plus] as { plus: string }).plus}.`
    : f2
      ? `Ton 10 : ${f1.attire} et ${f2.attire}.`
      : `Ton 10 : ${f1.attire}.`;
  return {
    attire,
    decroche,
    dix,
    lignes: [attire, decroche || PHRASE_VARIANTES.sansDecroche, dix],
  };
}

/* ---------- avatar ---------- */

export interface Avatar {
  /* teinte du fond, de 0 à 359 */
  teinte: number;
  /* forme principale, de 0 à 5 */
  forme: number;
  /* motifs : un par trait fort, dans l'ordre des forces */
  motifs: string[];
  /* graine du dessin, stable tant que l'ADN arrondi ne bouge pas */
  graine: number;
}
const TEINTES: Readonly<Record<string, number>> = {
  eni: 250,
  ruse: 210,
  emp: 340,
  com: 45,
  ado: 285,
  act: 15,
  sat: 75,
  proc: 190,
  lent: 160,
  tot: 120,
  ryt: 0,
  real: 225,
  fin: 140,
  rom: 330,
  emo: 200,
  peur: 265,
  feel: 55,
};
/* Dessin déterministe tiré de l'ADN : mêmes effets arrondis au demi-point, même avatar. */
export function avatar(model: Model): Avatar {
  const w = poids(model);
  const arr = TRAITS_AVATAR.map((t) => Math.round(((w[t.k] as Weight).mean || 0) * 2) / 2);
  let h = 2166136261;
  const s = arr.join(',');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h >>>= 0;
  const att = traitsQuiAttirent(model);
  const top = att[0]?.k;
  return {
    teinte: top ? (TEINTES[top] as number) : 30,
    forme: h % 6,
    motifs: att.slice(0, 3).map((x) => x.k),
    graine: h,
  };
}

/* ---------- vu juste et déception (définitions de public.flair_titres()) ---------- */

export interface Classement {
  /* noté : statut vu ou abandon, note sur 10 valide (1 à 10) ou étoiles valides (1 à 4) */
  note: boolean;
  recommande: boolean;
  aime: boolean | null;
  decu: boolean | null;
  /* note sur 10 retenue, ou étoiles converties (4→9, 3→6,5, 2→4,5, 1→2) */
  y: number | null;
  /* doc.maj (ms), sinon la date de la ligne */
  quand: number | null;
}

const NOMBRE = /^[0-9]+(\.[0-9]+)?$/;
const SIGNE = /^-?[0-9]+(\.[0-9]+)?$/;
function texte(v: unknown): string | null {
  return v === undefined || v === null
    ? null
    : typeof v === 'object'
      ? JSON.stringify(v)
      : String(v);
}

/* Un titre (doc) tel que flair_titres() le voit. majLigne : titres.maj de la ligne (ms), repli de « quand ». */
export function classer(doc: Record<string, unknown>, majLigne?: number | null): Classement {
  const n = doc.note;
  const note10 =
    (typeof n === 'number' || typeof n === 'string') &&
    NOMBRE.test(String(n)) &&
    +n >= 1 &&
    +n <= 10
      ? +n
      : null;
  const e = texte(doc.etoiles);
  const etoiles = e === '1' || e === '2' || e === '3' || e === '4' ? +e : null;
  const prev = doc.prev;
  const fige = prev !== null && typeof prev === 'object' && !Array.isArray(prev);
  const statut = texte(doc.statut);
  const note = (statut === 'vu' || statut === 'abandon') && (note10 !== null || etoiles !== null);
  const source = texte(doc.source) ?? '';
  const origine = doc.origine;
  const aNoter = (texte(doc.aNoter) ?? 'false') === 'true';
  const recommande =
    note &&
    fige &&
    ['seed', 'questionnaire', 'demo', 'import'].indexOf(source) < 0 &&
    (['pour_toi', 'ensemble', 'ma_liste'].indexOf(texte(origine) ?? '') >= 0 ||
      ((origine === undefined || origine === null) && source === 'tmdb' && !aNoter));
  const aime = !note ? null : note10 !== null ? note10 >= 7 : (etoiles as number) >= 3;
  const decu = !note ? null : note10 !== null ? note10 <= 5 : (etoiles as number) <= 2;
  const y = note10 ?? (etoiles ? E.noteFromStars(etoiles) : null);
  const m = texte(doc.maj);
  const quand = m !== null && NOMBRE.test(m) ? +m : (majLigne ?? null);
  return { note, recommande, aime, decu, y, quand };
}

export interface Prediction5 {
  id: string;
  titre: string;
  /* note prévue figée (doc.prev.m) */
  prevu: number | null;
  /* sa note sur 10, ou étoiles converties */
  reel: number | null;
  etoiles: number | null;
  aime: boolean;
  quand: number | null;
}
export interface VuJuste {
  /* aimés / recommandés notés, de 0 à 1 ; null sans recommandé noté */
  v: number | null;
  n: number;
  aimes: number;
  /* les 5 recommandés notés les plus récents */
  dernieres: Prediction5[];
}
export interface Deception {
  v: number | null;
  n: number;
  decus: number;
}

/* Titres de l'appli ou lignes brutes { id, doc, maj } (comme public.titres). */
export type TitreOuLigne = Title | { id: string; doc: Record<string, unknown>; maj?: number };
function aPlat(x: TitreOuLigne): { id: string; doc: Record<string, unknown>; maj?: number } {
  return 'doc' in x && x.doc && typeof x.doc === 'object'
    ? (x as { id: string; doc: Record<string, unknown>; maj?: number })
    : { id: x.id, doc: x as Record<string, unknown> };
}
function recommandes(titres: TitreOuLigne[]) {
  return titres
    .map(aPlat)
    .map((l) => ({ l, c: classer(l.doc, l.maj) }))
    .filter((x) => x.c.recommande);
}

export function vuJuste(titres: TitreOuLigne[]): VuJuste {
  const r = recommandes(titres);
  const aimes = r.filter((x) => x.c.aime).length;
  const dernieres = r
    .slice()
    .sort((a, b) => (b.c.quand ?? -Infinity) - (a.c.quand ?? -Infinity))
    .slice(0, 5)
    .map(({ l, c }) => {
      const pm = (l.doc.prev as { m?: unknown }).m;
      const p = texte(pm);
      return {
        id: l.id,
        titre: String(l.doc.titre ?? ''),
        prevu: p !== null && SIGNE.test(p) ? +p : null,
        reel: c.y,
        etoiles:
          texte(l.doc.etoiles) && /^[1-4]$/.test(String(l.doc.etoiles))
            ? +String(l.doc.etoiles)
            : null,
        aime: !!c.aime,
        quand: c.quand,
      };
    });
  return { v: r.length ? aimes / r.length : null, n: r.length, aimes, dernieres };
}

/* ---------- « On a vu juste » : les prévisions vérifiées par les notes (docs/ux-textes-parcours.md, section 7) ---------- */

/* Écart maximal (en points sur 10) entre la prévision figée et la note convertie pour dire « vu juste ». */
export const ECART_VU_JUSTE = 1.5;
/* Sources et origines qui ne comptent pas : coups de cœur de l'accueil, titres importés, démo. */
const SOURCES_EXCLUES = ['seed', 'questionnaire', 'demo', 'import', 'accueil'];
const ORIGINES_EXCLUES = ['accueil', 'questionnaire', 'import'];

export interface Verifiee {
  id: string;
  titre: string;
  /* note prévue figée avant la note */
  prevu: number;
  /* sa note sur 10, ou étoiles converties */
  reel: number;
  etoiles: number | null;
  juste: boolean;
  quand: number | null;
}
export interface Verification {
  /* titres vus juste / prévisions vérifiées, de 0 à 1 ; null sans prévision vérifiée */
  v: number | null;
  n: number;
  justes: number;
  /* les 5 prévisions vérifiées les plus récentes */
  dernieres: Verifiee[];
}

/* Vrai si la prévision (sur 10) est à 1,5 point ou moins de la note reçue (sur 10). */
export function estVuJuste(prevu: number, reel: number): boolean {
  return Math.abs(prevu - reel) <= ECART_VU_JUSTE + 1e-9;
}

/* Un titre noté avec prévision figée avant la note, hors accueil et import : une ligne, sinon null. */
export function verifiee(x: TitreOuLigne, majLigne?: number | null): Verifiee | null {
  const l = aPlat(x);
  const c = classer(l.doc, majLigne ?? l.maj);
  if (!c.note || c.y === null) return null;
  const prev = l.doc.prev as { m?: unknown } | null | undefined;
  if (!prev || typeof prev !== 'object' || Array.isArray(prev)) return null;
  const p = texte(prev.m);
  if (p === null || !SIGNE.test(p)) return null;
  if (SOURCES_EXCLUES.indexOf(texte(l.doc.source) ?? '') >= 0) return null;
  if (ORIGINES_EXCLUES.indexOf(texte(l.doc.origine) ?? '') >= 0) return null;
  const e = texte(l.doc.etoiles);
  return {
    id: l.id,
    titre: String(l.doc.titre ?? ''),
    prevu: +p,
    reel: c.y,
    etoiles: e !== null && /^[1-4]$/.test(e) ? +e : null,
    juste: estVuJuste(+p, c.y),
    quand: c.quand,
  };
}

export function verification(titres: TitreOuLigne[]): Verification {
  const r = titres.map((t) => verifiee(t)).filter((x): x is Verifiee => x !== null);
  const justes = r.filter((x) => x.juste).length;
  const dernieres = r
    .slice()
    .sort((a, b) => (b.quand ?? -Infinity) - (a.quand ?? -Infinity))
    .slice(0, 5);
  return { v: r.length ? justes / r.length : null, n: r.length, justes, dernieres };
}

/* Les prévisions réussies seulement (les ratées ne s'affichent jamais), les plus récentes d'abord. */
export function reussites(titres: TitreOuLigne[], max = 5): Verifiee[] {
  return titres
    .map((t) => verifiee(t))
    .filter((x): x is Verifiee => x !== null && x.juste)
    .sort((a, b) => (b.quand ?? -Infinity) - (a.quand ?? -Infinity))
    .slice(0, max);
}

export function deception(titres: TitreOuLigne[]): Deception {
  const r = recommandes(titres);
  const decus = r.filter((x) => x.c.decu).length;
  return { v: r.length ? decus / r.length : null, n: r.length, decus };
}

/* « X fois sur 10 », arrondi à l'unité (jamais de pourcentage à l'écran). */
export function foisSur10(v: number | null): number | null {
  return v === null ? null : Math.round(v * 10);
}
