/* Fige les résultats du moteur d'origine (js/engine.js) dans app/tests/fixtures/engine-golden.json.
   Usage : node app/scripts/golden-engine.cjs
   Le test app/tests/engine.golden.test.ts compare ensuite le moteur TypeScript à ce fichier, sans tolérance. */
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const jsDir = path.join(root, 'js');
const { run, loadData, countValues } = require(
  path.join(root, 'app', 'tests', 'engine-scenarios.cjs'),
);

/* Données : fichiers d'origine, chargés dans un contexte isolé puis réduits en JSON pur. */
const data = loadData(jsDir);

/* Moteur d'origine : global.window = {} puis require dans l'ordre seed, library, engine, traits, catalog. */
/* Calculs changés dans app/src/engine/engine.ts après la copie (le moteur d'origine js/ n'est pas modifié) :
   on applique ici le même changement au texte source de js/engine.js, en mémoire, avant de l'exécuter.
   14/12/2026 : la pénalité « note publique < 6,2 » s'applique aussi aux titres à moins de 30 votes. */
const CALCULS = [['(t.votes || 0) >= 30 && t.vote < 6.2', 't.vote < 6.2']];
/* 14/12/2026, audit 2.0 : 4 traits tirés de TMDB (rom, emo, peur, feel), 4 variables de plus (prior 0),
   priors neutres pour tout nouveau venu (priorsFromQuestionnaireSeul). */
const TRAITS_TMDB_JS = String.raw`
  var TMDB_K = { rom: 1, emo: 1, peur: 1, feel: 1 };
  var MOTS_TMDB = {
    rom: [[/\b(romance|romantic|love story|love triangle|first love|forbidden love|falling in love|lovers|love affair|amour|romantique|coup de foudre)\b/, 1], [/\b(wedding|marriage|mariage|dating|soulmate|couple)\b/, 0.5]],
    emo: [[/\b(tearjerker|grief|mourning|deuil|bereavement|terminal illness|cancer|tragedy|tragedie|heartbreak|emotional|emouvant|melodrama|melodrame|death of (a|his|her) (child|mother|father|wife|husband|son|daughter))\b/, 1], [/\b(illness|maladie|loneliness|solitude|family drama|drame familial|redemption|loss)\b/, 0.5]],
    peur: [[/\b(horror|horreur|epouvante|haunted|hantee|hante|slasher|ghost|fantome|demon|possession|exorcism|zombie|monster|monstre|creature|vampire|werewolf|serial killer|tueur en serie|terror)\b/, 1], [/\b(suspense|psychological thriller|survival|paranoia|stalker|home invasion|nightmare)\b/, 0.5]],
    feel: [[/\b(feel good|heartwarming|uplifting|wholesome|inspirational|inspiring|found family|reconfortant|optimiste|christmas|noel)\b/, 1], [/\b(friendship|amitie|underdog|road trip|sitcom|bande d amis)\b/, 0.5]]
  };
  var CACHE_TMDB = new WeakMap();
  function traitsTmdb(t) {
    var gid = t.genreIds || [], mots = (t.kw || []).concat(t.tags || [], t.genres || []);
    var cle = gid.join(',') + '|' + mots.length + '|' + (t.type || '');
    var c = CACHE_TMDB.get(t);
    if (c && c.cle === cle) return c.v;
    var g = function (id) { return gid.indexOf(id) >= 0; };
    var txt = mots.map(norm);
    var s = { rom: 0, emo: 0, peur: 0, feel: 0 };
    Object.keys(MOTS_TMDB).forEach(function (k) {
      var hit = 0;
      MOTS_TMDB[k].forEach(function (r) { if (txt.some(function (w) { return r[0].test(w); })) hit += r[1]; });
      s[k] += Math.min(2, hit);
    });
    if (g(10749)) s.rom += 2;
    if (g(10766)) s.rom += 1;
    if (g(18)) s.emo += 1;
    if (g(18) && g(10749)) s.emo += 0.5;
    if (g(27)) s.peur += 2.5;
    if (g(53)) s.peur += 1;
    if (g(35)) s.feel += 1;
    if (g(10751)) s.feel += 1;
    if (g(16)) s.feel += 0.5;
    if (g(35) && g(10749)) s.feel += 0.5;
    if (g(27) || g(53) || g(80)) s.feel = Math.min(s.feel, 0.4);
    if (g(35) && !g(18)) s.emo = Math.min(s.emo, 1);
    var v = {};
    Object.keys(s).forEach(function (k) { v[k] = clamp(Math.round(s[k]), 0, 3); });
    CACHE_TMDB.set(t, { cle: cle, v: v });
    return v;
  }
  function tv(t, k) { var T = (t && t.t) || {}; var v = +T[k]; if (isFinite(v) && T[k] != null) return clamp(Math.round(v), 0, 3); return t && TMDB_K[k] ? traitsTmdb(t)[k] : 0; }`;
/* 14/12/2026, audit 2.3 : un titre sans étiquette reçoit ses traits déduits à la volée (js/traits.js, infer). */
const SANS_ADN_JS = String.raw`
  function sansAdn(t) { var T = t.t; if (!T || typeof T !== 'object') return true; for (var k in T) if (T[k] != null && isFinite(+T[k])) return false; return true; }
  function adnDeduit(t) { return F.traits.infer({ type: t.type, genreIds: t.genreIds, kw: t.kw, statut_prod: t.statut_prod, saisons: t.saisons, episodes: t.episodes, duree: t.duree }); }`;
CALCULS.push(
  [
    `0 si annulée sur un cliffhanger ou toujours sans fin." }\n  ];`,
    `0 si annulée sur un cliffhanger ou toujours sans fin." },
    { k: 'rom', label: 'Romance', court: 'Romance', kind: 'gout', desc: "Une histoire d'amour au cœur du titre (romance, comédie romantique, triangle amoureux)." },
    { k: 'emo', label: 'Émotion', court: 'Émotion', kind: 'gout', desc: 'Un drame qui serre le cœur : deuil, maladie, famille, larmes.' },
    { k: 'peur', label: 'Frisson ou horreur', court: 'Frisson', kind: 'gout', desc: 'Peur, épouvante, tension qui fait sursauter (horreur, fantômes, tueur).' },
    { k: 'feel', label: 'Feel-good', court: 'Feel-good', kind: 'gout', desc: 'Un titre qui fait du bien : chaleureux, optimiste, à voir en famille ou entre amis.' }
  ];`,
  ],
  [
    `{ k: 'tue', label: 'Un tueur présent', m: -1.2, s: 1 }\n  ];`,
    `{ k: 'tue', label: 'Un tueur présent', m: -1.2, s: 1 },
    { k: 'rom', label: 'Romance', m: 0, s: 1 }, { k: 'emo', label: 'Émotion', m: 0, s: 1 },
    { k: 'peur', label: 'Frisson ou horreur', m: 0, s: 1 }, { k: 'feel', label: 'Feel-good', m: 0, s: 1 }
  ];`,
  ],
  [
    `mot: 'Aucun moteur', tue: 'Aucun tueur'\n  };`,
    `mot: 'Aucun moteur', tue: 'Aucun tueur',
    rom: "Pas d'histoire d'amour", emo: 'Peu de place aux larmes', peur: 'Aucun frisson', feel: 'Pas un titre doudou'
  };`,
  ],
  [
    `function tv(t, k) { var T = (t && t.t) || {}; var v = +T[k]; return isFinite(v) ? clamp(Math.round(v), 0, 3) : 0; }`,
    TRAITS_TMDB_JS,
  ],
  [
    `g('fin'), serie, mot, tue];`,
    `g('fin'), serie, mot, tue, g('rom'), g('emo'), g('peur'), g('feel')];`,
  ],
  [
    `fin: 'une histoire bouclée', real: 'une enquête à retournement' };`,
    `fin: 'une histoire bouclée', real: 'une enquête à retournement', rom: "une histoire d'amour", emo: "de l'émotion", peur: 'des frissons', feel: 'un titre qui fait du bien' };`,
  ],
  [
    `out = { b: 6.3, tot: -0.4, empf: 0, mot: 0.5, tue: -0.5, _s: { b: 1.5, tot: 0.8, empf: 0.8, mot: 0.8, tue: 0.8 } };`,
    `out = { b: 6.3, tot: 0, empf: 0, mot: 0, tue: 0, _s: { b: 1.5, tot: 0.8, empf: 0.8, mot: 0.8, tue: 0.8 } };
    FEATS.forEach(function (f) { if (f.k !== 'b' && out[f.k] == null) { out[f.k] = 0; out._s[f.k] = f.s; } });`,
  ],
);
/* 14/12/2026, audit 2.1 : moyenne bayésienne avec la note publique lissée (poids des traits n / (n + 12)). */
/* 18/12/2026 : cinq raisons de plus (violence, romance, personnages, crédibilité, genre) et deux listes exportées. */
CALCULS.push(
  [
    `{ k: 'impossible à lâcher', set: { ryt: 3 }, max: { lent: 0 } }\n  ];`,
    `{ k: 'impossible à lâcher', set: { ryt: 3 }, max: { lent: 0 } },
    { k: 'trop violent', set: { peur: 3 } }, { k: 'trop de romance', set: { rom: 3 } }, { k: 'personnages agaçants' }, { k: 'pas crédible' }, { k: 'pas mon genre' }
  ];
  var RAISONS_DECU = ['trop long', 'pas assez rythmé', "trop d'action", 'trop violent', 'trop de romance', 'trop ironique', 'fin ratée', 'dévoilé trop tôt', 'une affaire par épisode', 'personnages agaçants', 'pas crédible', 'pas mon genre'];
  var RAISONS_AIME = ['génial retournement', 'personnage brillant', 'impossible à lâcher'];`,
  ],
  [
    `REASONS: REASONS.map(function (r) { return r.k; }),`,
    `REASONS: REASONS.map(function (r) { return r.k; }), RAISONS_DECU: RAISONS_DECU, RAISONS_AIME: RAISONS_AIME,`,
  ],
);
CALCULS.push(
  [
    `function predict(model, t) {`,
    `function notePublique(t) {
    if (typeof t.vote !== 'number' || !(t.vote > 0)) return null;
    var n = typeof t.votes === 'number' && t.votes > 0 ? t.votes : 0;
    return (n * t.vote + 200 * 7.0) / (n + 200);
  }
  function predict(model, t) {`,
  ],
  [
    `if (inf) m -= 0.35;`,
    `if (inf) m -= 0.35;
    var pub = notePublique(t), dPub = 0;
    if (pub != null) { var wpub = model.n / (model.n + 12), m0 = m; m = wpub * m + (1 - wpub) * (model.mean + pub - 7.0); dPub = m - m0; }`,
  ],
  [`pLike: 1 - Phi((LIKE - m) / sd),`, `pLike: 1 - Phi((LIKE - m) / sd), pub: dPub,`],
  [
    `x.score = x.p.m + 0.8 * x.p.pLove - 0.6 * x.p.pHate + 0.5`,
    `var mp = x.p.m - (x.p.pub || 0); x.score = mp + 0.8 * (1 - Phi((LOVE - mp) / x.p.sd)) - 0.6 * Phi((LIKE - mp) / x.p.sd) + 0.5`,
  ],
  [
    `if (x.p.m < 6) return; var s = x.p.m + 1.5`,
    `var mp = x.p.m - (x.p.pub || 0); if (mp < 6) return; var s = mp + 1.5`,
  ],
);
/* 14/12/2026, audit 2.2 : « Comme X » seulement si X est noté Bien ou Adoré et partage 2 traits forts ;
   sinon le trait seul (partage avec le voisin aimé le plus proche, sans le nommer). */
CALCULS.push(
  [
    `  function partage(model, t, near) {
    if (!near || !near.length) return [];
    var r = model.rows.filter(function (x) { return x.t.id === near[0].id; })[0]; if (!r) return [];
    var keys = ['eni', 'ruse', 'emp', 'com', 'ado', 'ryt', 'real'].filter(function (k) { return tv(t, k) >= 2 && tv(r.t, k) >= 2; });
    if (!keys.length && tv(t, 'fin') >= 2 && tv(r.t, 'fin') >= 2) keys = ['fin']; // « histoire bouclée » seulement à défaut d'un vrai point commun
    return keys.slice(0, 2).map(function (k) { return PHR[k]; });
  }`,
    `  var FORTS = ['eni', 'ruse', 'emp', 'com', 'ado', 'act', 'sat', 'proc', 'ryt', 'real', 'rom', 'emo', 'peur', 'feel'];
  var FI = {}; FEATS.forEach(function (f, i) { FI[f.k] = i; });
  function communs(model, a, b) { return FORTS.filter(function (k) { return tv(a, k) >= 2 && tv(b, k) >= 2; }).sort(function (x, y) { return model.mu[FI[y]] - model.mu[FI[x]]; }); }
  function commeDe(model, t, near) {
    var out = [];
    (near || []).forEach(function (n) {
      if (out.length >= 2 || n.y < LIKE) return;
      var r = model.rows.filter(function (x) { return x.t.id === n.id; })[0];
      if (!r || !r.seen || (r.t.statut === 'deja_vu' && r.t.source === 'accueil')) return;
      var traits = communs(model, t, r.t);
      if (traits.length >= 2) out.push({ id: n.id, titre: n.titre, y: n.y, traits: traits });
    });
    return out;
  }
  function partage(model, t, near, comme) {
    var keys = comme.length ? comme[0].traits : [];
    if (!keys.length) (near || []).some(function (n) {
      if (n.y < LIKE) return false;
      var r = model.rows.filter(function (x) { return x.t.id === n.id; })[0];
      if (!r || !r.seen || (r.t.statut === 'deja_vu' && r.t.source === 'accueil')) return false;
      keys = communs(model, t, r.t);
      return keys.length > 0;
    });
    return keys.slice(0, 2).map(function (k) { return PHR[k]; });
  }`,
  ],
  [
    `    var pos = p.contrib.filter(function (c) { return c.v > 0 && c.present && PHR[c.k]; }).slice(0, 2).map(function (c) { return PHR[c.k]; });
    var parPartage = false;
    if (!pos.length && p.partage && p.partage.length) { pos = p.partage; parPartage = true; }
    // Un point commun précis ne vaut que pour le titre qui le partage : on ne cite alors que lui.
    var near = (parPartage && p.nearAll && p.nearAll[0] ? [p.nearAll[0]] : p.near.slice(0, 2)).map(function (n) { return n.titre; });
    var s = pos.length ? pos.join(' et ') : (p.m >= LIKE ? 'proche de tes coups de cœur' : 'peu de points communs avec ce que tu aimes');
    s = s.charAt(0).toUpperCase() + s.slice(1);
    if (near.length) s += ', comme ' + near.join(' et ');`,
    `    var c0 = p.comme && p.comme[0], s;
    if (c0) s = c0.traits.slice(0, 2).map(function (k) { return PHR[k]; }).join(' et ');
    else {
      var pos = p.contrib.filter(function (c) { return c.v > 0 && c.present && PHR[c.k]; }).slice(0, 2).map(function (c) { return PHR[c.k]; });
      if (!pos.length) pos = p.partage || [];
      s = pos.length ? pos.join(' et ') : (p.m >= LIKE ? 'proche de tes coups de cœur' : 'peu de points communs avec ce que tu aimes');
    }
    s = s.charAt(0).toUpperCase() + s.slice(1);
    if (c0) s += ', comme ' + c0.titre;`,
  ],
  [
    `ado: 'du surnaturel adolescent', ryt:`,
    `ado: 'du surnaturel adolescent', act: 'du grand spectacle', sat: "de l'ironie", proc: 'une affaire par épisode', ryt:`,
  ],
  [
    `contrib.sort(function (p, q) { return Math.abs(q.v) - Math.abs(p.v); });`,
    `contrib.sort(function (p, q) { return Math.abs(q.v) - Math.abs(p.v); }); var comme = commeDe(model, t, kn.near);`,
  ],
  [
    `partage: partage(model, t, kn.near),`,
    `partage: partage(model, t, kn.near, comme), comme: comme,`,
  ],
);
CALCULS.push(
  [
    `return t && TMDB_K[k] ? traitsTmdb(t)[k] : 0; }`,
    `if (!t) return 0; if (TMDB_K[k]) return traitsTmdb(t)[k]; return sansAdn(t) ? adnDeduit(t)[k] || 0 : 0; }` +
      SANS_ADN_JS,
  ],
  ['var inf = !!t.tInf;', 'var inf = !!t.tInf || sansAdn(t);'],
);
/* 14/12/2026, audit 2.6 : sous 15 notes, « Valeur sûre » seulement si la fourchette (m ± 0,84 écart-type,
   arrondie à l'entier) tient en 2 points. */
CALCULS.push(
  [
    'sure: dom && 1 - Phi((LIKE - m) / sd) >= SURE,',
    'sure: dom && 1 - Phi((LIKE - m) / sd) >= SURE && etroite(model.n, m, sd),',
  ],
  [
    'function predict(model, t) {',
    `function etroite(n, m, sd) {
    if (n >= 15) return true;
    var lo = clamp(Math.round(m - 0.84 * sd), 1, 10), hi = clamp(Math.round(m + 0.84 * sd), 1, 10);
    if (hi - lo < 1) { if (hi < 10) hi++; else lo--; }
    return hi - lo <= 2;
  }
  function predict(model, t) {`,
  ],
);
/* 18/12/2026 : goûts durables tirés des raisons (goutsOf, train, predict). Même calcul que app/src/engine/engine.ts ;
   isRated du moteur d'origine ne retire pas « deja_vu », on le retire ici comme dans le moteur TypeScript. */
const GOUTS_JS = String.raw`
  var GOUTS_RAISONS = { 'trop long': { lent: -1 }, 'pas assez rythmé': { lent: -1, ryt: 1 }, "trop d'action": { act: -1 }, 'trop violent': { peur: -1 }, 'trop de romance': { rom: -1 }, 'trop ironique': { sat: -1 }, 'fin ratée': { fin: 1 }, 'dévoilé trop tôt': { tot: -1 }, 'une affaire par épisode': { proc: -1 }, 'génial retournement': { ryt: 1 }, 'personnage brillant': { ruse: 1 }, 'impossible à lâcher': { ryt: 1, lent: -1 } };
  function goutsOf(titles) {
    var acc = {}, nGenre = {}, tous = titles || [];
    tous.forEach(function (t) {
      (t.raisons || []).forEach(function (r) {
        var g = GOUTS_RAISONS[r];
        if (g) Object.keys(g).forEach(function (k) { acc[k] = (acc[k] || 0) + g[k]; });
        if (r === 'pas mon genre') (t.genreIds || []).forEach(function (id) { nGenre[id] = (nGenre[id] || 0) + 1; });
      });
    });
    var pref = {}, liste = [], pen = {};
    Object.keys(acc).forEach(function (k) {
      if (!acc[k]) return;
      pref[k] = clamp(0.35 * acc[k], -1.2, 1.2);
      liste.push({ cle: k, sens: acc[k] > 0 ? 1 : -1, n: Math.abs(acc[k]) });
    });
    var genres = Object.keys(nGenre).map(Number);
    if (genres.length) {
      var rated = tous.filter(function (t) { return isRated(t) && t.statut !== 'deja_vu'; });
      var adore = function (t) { return target(t).y >= 8 ? 1 : 0; };
      var partTous = rated.length ? rated.reduce(function (a, t) { return a + adore(t); }, 0) / rated.length : 0;
      genres.forEach(function (g) {
        var dans = rated.filter(function (t) { return (t.genreIds || []).indexOf(g) >= 0; });
        var part = dans.length ? dans.reduce(function (a, t) { return a + adore(t); }, 0) / dans.length : 0;
        if (part <= partTous) { pen[g] = Math.min(1.5, 0.5 * nGenre[g]); liste.push({ cle: 'genre:' + g, sens: -1, n: nGenre[g] }); }
      });
    }
    return { pref: pref, pen: pen, liste: liste };
  }
  function train(titles, alpha, priors, opts) {`;
const GOUTS_PREDICT_JS = String.raw`
    var gouts = null;
    if (model.gouts) {
      var adj = 0, pire = 0, cleG = null;
      Object.keys(model.gouts.pref).forEach(function (k) { var c = model.gouts.pref[k] * tv(t, k) / 3; adj += c; if (c < pire) { pire = c; cleG = k; } });
      var pg = Math.max.apply(null, [0].concat((t.genreIds || []).map(function (g) { return model.gouts.pen[g] || 0; })));
      adj -= pg;
      if (pg > -pire && pg > 0) cleG = 'genre';
      if (adj !== 0) { m += adj; gouts = { adj: adj, cle: cleG }; }
    }
    var sd = Math.sqrt(SIG2 * 0.8`;
CALCULS.push(
  ['  function train(titles, alpha, priors, opts) {', GOUTS_JS],
  [
    `collectif: opts && opts.collectif ? COLLECTIF : null };`,
    `collectif: opts && opts.collectif ? COLLECTIF : null, gouts: goutsOf(titles) };`,
  ],
  ['    var sd = Math.sqrt(SIG2 * 0.8', GOUTS_PREDICT_JS],
  [
    'saga: saga, collectif: collectif, partage:',
    'saga: saga, collectif: collectif, ...(gouts ? { gouts: gouts } : {}), partage:',
  ],
);
global.window = {};
['seed', 'library', 'engine', 'traits', 'catalog'].forEach((f) => {
  const file = path.join(jsDir, f + '.js');
  if (f !== 'engine') {
    require(file);
    return;
  }
  let src = fs.readFileSync(file, 'utf8');
  for (const [avant, apres] of CALCULS) {
    if (src.split(avant).length !== 2) throw new Error('motif introuvable ou multiple : ' + avant);
    src = src.split(avant).join(apres);
  }
  require('vm').runInThisContext(src, { filename: file });
});
const engine = global.window.Flair.engine;

const result = run(engine, data);
const out = path.join(root, 'app', 'tests', 'fixtures', 'engine-golden.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
/* Textes visibles réécrits dans app/src/engine/engine.ts le 13/12/2026 (charte docs/ux-textes-parcours.md) :
   le moteur d'origine garde ses anciens mots, on applique ici les mêmes remplacements. Aucun calcul n'est concerné. */
const TEXTES = [
  ['. Enquête réaliste : plafond à 8', ''],
  ['Twist réaliste', 'Enquête à rebondissements'],
  ["Pas qu'une enquête à twist", "Plus qu'une simple enquête"],
  [' sur TMDB)', ' auprès du public)'],
  ['Peu connu : son ADN est incertain', 'Peu connu : prévision moins sûre'],
  ['ADN déduit des mots-clés TMDB', 'Prévision faite avec peu d’informations'],
  [
    'Le modèle est sûr à 95 % ou plus que tu vas aimer. En test, il a eu raison 97 fois sur 100 dans ce cas.',
    'Les titres qu’on est le plus sûr que tu aimeras.',
  ],
  ['Sûr à 95 %', 'Valeurs sûres'],
  [
    'Classées par le modèle, variées, un pari glissé tous les cinq titres.',
    'Variées, avec un pari de temps en temps.',
  ],
  ['Tes meilleures chances', 'Nos recommandations pour toi'],
];
let texte = JSON.stringify(result);
for (const [avant, apres] of TEXTES) texte = texte.split(avant).join(apres);
fs.writeFileSync(out, texte);
console.log(
  'golden écrit : ' +
    path.relative(root, out) +
    ' (' +
    countValues(result) +
    ' valeurs, ' +
    Object.keys(engine).length +
    ' clés exportées)',
);
