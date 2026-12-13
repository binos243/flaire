// Sélection et phrase « pourquoi » : calculées à partir des traits, jamais inventées.
export const TRAITS = [
  'eni',
  'ruse',
  'emp',
  'com',
  'ado',
  'act',
  'sat',
  'proc',
  'lent',
  'tot',
  'ryt',
  'real',
  'fin',
];
const PHRASES = {
  eni: 'une énigme au centre',
  ruse: 'un personnage qui gagne par la ruse',
  emp: 'une emprise qui se resserre',
  com: 'une comédie chaleureuse',
  ado: 'du surnaturel adolescent',
  ryt: 'un retournement par épisode',
  real: 'une enquête à retournement',
};
const FIN = 'une histoire bouclée';
const GENRES = {
  12: 'aventure',
  14: 'fantastique',
  16: 'animation',
  18: 'drame',
  27: 'horreur',
  28: 'action',
  35: 'comédie',
  36: 'histoire',
  37: 'western',
  53: 'thriller',
  80: 'policier',
  99: 'documentaire',
  878: 'science-fiction',
  9648: 'mystère',
  10749: 'romance',
  10751: 'famille',
  10759: 'action et aventure',
  10765: 'science-fiction et fantastique',
  10768: 'guerre et politique',
};

export const note = (v) => String(v.vote).replace('.', ',');
export const plateforme = (v) => (v.plateformes && v.plateformes[0]) || null;

function fin(v) {
  const p = plateforme(v);
  return p ? `Public : ${note(v)}/10, sur ${p}.` : "Disponibilité à vérifier dans l'appli.";
}

export function phrasesCommunes(x, v) {
  const ids = Object.keys(PHRASES).filter((k) => (x.t[k] ?? 0) >= 2 && (v.t[k] ?? 0) >= 2);
  const out = ids.slice(0, 2).map((k) => PHRASES[k]);
  if (out.length === 0 && (x.t.fin ?? 0) >= 2 && (v.t.fin ?? 0) >= 2) out.push(FIN);
  return out;
}

export function genresCommuns(x, v) {
  return (v.genreIds || []).filter((g) => (x.genreIds || []).includes(g));
}

/** Corps de la phrase sans « Public », pour les réponses de FAQ. */
export function pourquoi(x, v) {
  const ph = phrasesCommunes(x, v);
  if (ph.length > 0) return `Comme ${x.titre} : ${ph.join(' et ')}. ${fin(v)}`;
  const g = genresCommuns(x, v)
    .map((i) => GENRES[i])
    .filter(Boolean)[0];
  return `Même univers que ${x.titre}${g ? ` (${g})` : ''}. ${fin(v)}`;
}

/** Page sans titre de référence : on décrit la carte par ses propres traits forts. */
export function pourquoiSeul(v) {
  const ids = Object.keys(PHRASES)
    .filter((k) => (v.t[k] ?? 0) >= 2)
    .slice(0, 2);
  const ph = ids.map((k) => PHRASES[k]);
  if (ph.length === 0 && (v.t.fin ?? 0) >= 2) ph.push(FIN);
  return ph.length > 0 ? `Pour ${ph.join(' et ')}. ${fin(v)}` : fin(v);
}
