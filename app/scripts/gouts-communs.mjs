// Mesure hors ligne de l'indicateur « X % de goûts communs » (SQL prive.accord, lot 4).
// Aucune donnée de compte : paires de profils simulées sur le catalogue de test (js/catalog.js, 495 titres,
// 13 traits, note TMDB). js/seed.js ne sert qu'à caler deux chiffres : la répartition des étoiles et la part
// de la note expliquée par les traits. Résultat : docs/moteur-gouts-communs.md.
// Lancer : node app/scripts/gouts-communs.mjs   (graine fixe, résultat reproductible)
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ctx = { window: {} };
ctx.self = ctx;
vm.createContext(ctx);
for (const f of ['seed', 'catalog']) {
  vm.runInContext(readFileSync(join(racine, 'js', `${f}.js`), 'utf8'), ctx, {
    filename: `${f}.js`,
  });
}
const F = ctx.window.Flair;
const TRAITS = [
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
const K = TRAITS.length;

// ---------- Hasard reproductible ----------
let graine = 20261213;
function alea() {
  graine = (graine + 0x6d2b79f5) | 0;
  let t = graine;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function gauss() {
  return Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(2 * Math.PI * alea());
}
const moyenne = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const ecartType = (a) => {
  const m = moyenne(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length);
};
const quantile = (a, q) => {
  const b = [...a].sort((x, y) => x - y);
  return b[Math.min(b.length - 1, Math.max(0, Math.round(q * (b.length - 1))))];
};
function pearson(x, y) {
  const mx = moyenne(x);
  const my = moyenne(y);
  let sxy = 0;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < x.length; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sx += (x[i] - mx) ** 2;
    sy += (y[i] - my) ** 2;
  }
  return sx === 0 || sy === 0 ? 0 : sxy / Math.sqrt(sx * sy);
}
function rangs(a) {
  const idx = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]);
  const r = new Array(a.length);
  for (let i = 0; i < idx.length; ) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2;
    i = j + 1;
  }
  return r;
}
const spearman = (x, y) => pearson(rangs(x), rangs(y));
const sur10 = (v) => (Math.round(v * 100) / 10).toFixed(1).replace('.', ',');

// ---------- 1. Calage sur la base de départ (lecture seule) ----------
const notes = F.SEED.filter((s) => s.etoiles && (s.statut === 'vu' || s.statut === 'abandon'));
const partEtoiles = [1, 2, 3, 4].map(
  (e) => notes.filter((s) => s.etoiles === e).length / notes.length,
);
// Part de la note expliquée par les traits : régression ridge, validation croisée « un titre à la fois ».
function ridge(X, y, lambda) {
  const p = X[0].length + 1;
  const A = Array.from({ length: p }, () => new Array(p).fill(0));
  const b = new Array(p).fill(0);
  for (let i = 0; i < X.length; i++) {
    const xi = [1, ...X[i]];
    for (let r = 0; r < p; r++) {
      b[r] += xi[r] * y[i];
      for (let c = 0; c < p; c++) A[r][c] += xi[r] * xi[c];
    }
  }
  for (let r = 1; r < p; r++) A[r][r] += lambda;
  // Gauss-Jordan
  for (let c = 0; c < p; c++) {
    let piv = c;
    for (let r = c + 1; r < p; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    [A[c], A[piv]] = [A[piv], A[c]];
    [b[c], b[piv]] = [b[piv], b[c]];
    for (let r = 0; r < p; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < p; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  return b.map((v, i) => v / A[i][i]);
}
const Xs = notes.map((s) => TRAITS.map((k) => s.t[k] || 0));
const ys = notes.map((s) => s.etoiles);
const predLoo = ys.map((_, i) => {
  const w = ridge(
    Xs.filter((_, j) => j !== i),
    ys.filter((_, j) => j !== i),
    5,
  );
  return w[0] + Xs[i].reduce((s, x, k) => s + x * w[k + 1], 0);
});
const rTraits = pearson(predLoo, ys);

// ---------- 2. Univers de titres : le catalogue de test ----------
const titres = Object.values(F.CATALOG).filter((c) => c?.t && c.vote);
const N = titres.length;
const brut = titres.map((c) => TRAITS.map((k) => c.t[k] || 0));
const tz = brut.map(() => new Array(K));
for (let k = 0; k < K; k++) {
  const col = brut.map((r) => r[k]);
  const m = moyenne(col);
  const s = ecartType(col) || 1;
  for (let i = 0; i < N; i++) tz[i][k] = (brut[i][k] - m) / s;
}
const zs = (a) => {
  const m = moyenne(a);
  const s = ecartType(a);
  return a.map((x) => (x - m) / s);
};
const voteZ = zs(titres.map((c) => c.vote));
const popZ = zs(titres.map((c) => Math.log(1 + (c.votes || 0))));

// ---------- 3. Modèle de goût ----------
// note latente y = goût (poids × traits) + attrait commun du titre + hasard propre à la personne ; étoiles = paliers
// globaux appliqués à y + indulgence de la personne. Ce qu'on regarde n'est pas tiré au hasard : on choisit ce
// qu'on pense aimer et ce qui est connu.
// Parts de variance de la note latente : goût lié aux traits (Vt, calé sur la base), attrait commun du titre (Va,
// partagé par tous), goût personnel propre à chaque titre hors traits (Vg, partagé entre A et B à hauteur de rho),
// bruit de notation (0,24 : une même personne qui renote ne redonne pas toujours la même note).
const BRUIT = 0.24;
function monde(Va) {
  const Vt = Math.min(0.5, Math.max(0.15, rTraits ** 2 * 1.3));
  const Vg = Math.max(0, 1 - Vt - Va - BRUIT);
  const eta = titres.map(() => gauss());
  const attrait = titres.map((_, i) => Math.sqrt(Va) * (0.7 * voteZ[i] + 0.71 * eta[i]));
  const sw = Math.sqrt(Vt / K);
  return { Va, Vt, Vg, attrait, sw, paliers: null };
}
const SIGMA_INDULGENCE = 0.4;
const VUS = 200; // titres vus par personne sur 495
function personne(M, w, g, indulgence) {
  const gout = tz.map((t, i) => t.reduce((s, x, k) => s + x * w[k], 0) + g[i]);
  const y = gout.map((v, i) => v + M.attrait[i] + Math.sqrt(BRUIT) * gauss());
  // choix de ce qu'on regarde : on attend ce qu'on pense aimer (sans le bruit) et ce qui est connu
  const cle = gout.map(
    (v, i) => -Math.log(1 - alea()) / Math.exp(1.0 * (v + M.attrait[i]) + 0.5 * popZ[i]),
  );
  const ordre = cle.map((c, i) => [c, i]).sort((a, b) => a[0] - b[0]);
  const vus = new Set(ordre.slice(0, VUS).map((p) => p[1]));
  return { w, g, y, indulgence, vus };
}
const nouveauxPoids = (M) => Array.from({ length: K }, () => M.sw * gauss());
const nouveauGout = (M) => titres.map(() => Math.sqrt(M.Vg) * gauss());
const melange = (a, b, rho) => a.map((v, k) => rho * v + Math.sqrt(1 - rho * rho) * b[k]);
const nouvellePersonne = (M, ind) =>
  personne(M, nouveauxPoids(M), nouveauGout(M), ind ?? SIGMA_INDULGENCE * gauss());
// B dont le goût ressemble à celui de A à hauteur de rho (0 : sans lien, 1 : mêmes goûts)
const procheDe = (M, A, rho, ind) =>
  personne(
    M,
    melange(A.w, nouveauxPoids(M), rho),
    melange(A.g, nouveauGout(M), rho),
    ind ?? SIGMA_INDULGENCE * gauss(),
  );
function etoiles(M, p) {
  const P = M.paliers;
  return p.y.map((v) => {
    const x = v + p.indulgence;
    return x < P[0] ? 1 : x < P[1] ? 2 : x < P[2] ? 3 : 4;
  });
}
// Paliers globaux : sur une population, les étoiles des titres vus suivent la répartition de la base de départ.
function caler(M) {
  const ech = [];
  for (let u = 0; u < 300; u++) {
    const p = nouvellePersonne(M);
    for (const i of p.vus) ech.push(p.y[i] + p.indulgence);
  }
  let c = 0;
  M.paliers = [0, 1, 2].map((e) => {
    c += partEtoiles[e];
    return quantile(ech, c);
  });
}
function duo(M, A, B) {
  const sA = A.s ?? etoiles(M, A);
  A.s = sA;
  const sB = etoiles(M, B);
  const communs = [...A.vus].filter((i) => B.vus.has(i));
  for (let i = communs.length - 1; i > 0; i--) {
    const j = Math.floor(alea() * (i + 1));
    [communs[i], communs[j]] = [communs[j], communs[i]];
  }
  return { sA, sB, communs };
}
function paire(M, rho, indA, indB) {
  const A = nouvellePersonne(M, indA);
  return duo(M, A, procheDe(M, A, rho, indB));
}

// ---------- 4. Indicateurs ----------
const arrondi5 = (v) => Math.round(v / 5) * 5;
function accord(sA, sB, ids) {
  const d = moyenne(ids.map((i) => Math.abs(sA[i] - sB[i])));
  return arrondi5(Math.round(100 * (1 - d / 3))); // exactement prive.accord puis l'arrondi à 5 de ami_fiche
}
function accordCentre(sA, sB, ids) {
  const dm = moyenne(ids.map((i) => sA[i] - sB[i]));
  const d = moyenne(ids.map((i) => Math.abs(sA[i] - sB[i] - dm)));
  return 100 * (1 - d / 3);
}
const memeAvis = (sA, sB, ids) => moyenne(ids.map((i) => (sA[i] >= 3 === sB[i] >= 3 ? 1 : 0)));
const correlation = (sA, sB, ids) =>
  pearson(
    ids.map((i) => sA[i]),
    ids.map((i) => sB[i]),
  );
// Vérité : sur les titres communs « à venir » (non utilisés pour l'indicateur), les notes de B prédisent-elles A ?
function verite(sA, sB, ids) {
  const coeurs = ids.filter((i) => sB[i] === 4);
  return {
    avis: memeAvis(sA, sB, ids),
    coeur: coeurs.length ? moyenne(coeurs.map((i) => (sA[i] >= 3 ? 1 : 0))) : null,
  };
}

const NS = [5, 10, 20, 40, 80];
const out = [];
const dire = (s = '') => {
  out.push(s);
  console.log(s);
};

function etude(Va, complet) {
  const M = monde(Va);
  caler(M);
  dire(
    `\n=== Parts de la note : attrait commun ${Va}, goût via les traits ${M.Vt.toFixed(2)}, goût personnel hors traits ${M.Vg.toFixed(2)}, bruit ${BRUIT} ===`,
  );
  // Contrôles du modèle
  const ctrl = [];
  const moyEt = [];
  for (let r = 0; r < 300; r++) {
    const q = paire(M, 0);
    ctrl.push(q.communs.length);
    moyEt.push(moyenne([...q.communs].map((i) => q.sA[i])));
  }
  const tous = [];
  for (let r = 0; r < 200; r++) {
    const q = paire(M, 0);
    for (const i of q.communs) tous.push(q.sA[i]);
  }
  const rep = [1, 2, 3, 4].map((e) => tous.filter((x) => x === e).length / tous.length);
  dire(
    `Contrôle : titres communs par paire, médiane ${quantile(ctrl, 0.5)} ; étoiles simulées ${rep.map((v) => Math.round(v * 100)).join('/')} % (base ${partEtoiles.map((v) => Math.round(v * 100)).join('/')} %) ; écart-type des moyennes d'étoiles ${ecartType(moyEt).toFixed(2)}`,
  );

  // (1) Stabilité et niveau selon la proximité réelle
  const R = complet ? 2000 : 800;
  dire(
    '\n(1) Pourcentage affiché selon la vraie proximité de goût (rho) et le nombre de titres communs',
  );
  dire('rho | n | moyenne | 8 paires sur 10 entre | même paire, 2 tirages : écart ≥ 10 points');
  const stab = {};
  for (const rho of [0, 0.5, 0.9]) {
    for (const n of NS) {
      const v = [];
      let ecart = 0;
      let nb = 0;
      for (let r = 0; r < R; r++) {
        const q = paire(M, rho);
        if (q.communs.length < n) continue;
        v.push(accord(q.sA, q.sB, q.communs.slice(0, n)));
        if (q.communs.length >= 2 * n) {
          nb++;
          if (Math.abs(v.at(-1) - accord(q.sA, q.sB, q.communs.slice(n, 2 * n))) >= 10) ecart++;
        }
      }
      stab[`${rho}|${n}`] = { m: moyenne(v), p10: quantile(v, 0.1), p90: quantile(v, 0.9) };
      dire(
        `${rho} | ${n} | ${moyenne(v).toFixed(0)} % | ${quantile(v, 0.1)} à ${quantile(v, 0.9)} % | ${nb ? `${sur10(ecart / nb)} fois sur 10` : '(pas assez de communs)'}`,
      );
    }
  }

  // (2) Classement de deux amis : un proche (rho 0,8) et un inconnu (rho 0)
  dire(
    '\n(2) A compare un ami proche (rho 0,8) et un ami sans lien de goût (rho 0) : le proche est-il affiché plus haut ?',
  );
  dire('n | plus haut | égalité | plus bas');
  const classement = {};
  for (const n of NS) {
    let haut = 0;
    let egal = 0;
    let tot = 0;
    for (let r = 0; r < R; r++) {
      const A = nouvellePersonne(M);
      const p1 = duo(M, A, procheDe(M, A, 0.8));
      const p2 = duo(M, A, procheDe(M, A, 0));
      if (p1.communs.length < n || p2.communs.length < n) continue;
      const a1 = accord(p1.sA, p1.sB, p1.communs.slice(0, n));
      const a2 = accord(p2.sA, p2.sB, p2.communs.slice(0, n));
      tot++;
      if (a1 > a2) haut++;
      else if (a1 === a2) egal++;
    }
    classement[n] = haut / tot;
    dire(
      `${n} | ${sur10(haut / tot)} fois sur 10 | ${sur10(egal / tot)} | ${sur10(1 - (haut + egal) / tot)}`,
    );
  }

  // (3) Lien avec la vraie proximité et la justesse croisée, sur des paires de proximité variée (rho de -0,3 à 1)
  dire(
    '\n(3) Corrélation de rang (Spearman) entre un indicateur calculé sur n communs et la vérité',
  );
  dire(
    'vérités : rho = vraie proximité de goût ; cœur = quand B met 4, A met 3 ou 4 (sur les autres communs) ;',
  );
  dire(
    "gain = cœur moins la part de titres que A aime de toute façon (ce que l'avis de B apporte en plus)",
  );
  dire(
    'n | % affiché→rho | corr. des notes→rho | % affiché→cœur | % affiché→gain | corr. des notes→gain | % centré→gain',
  );
  const lien = {};
  const nuage = [];
  for (const n of NS.filter((x) => x <= 40)) {
    const ind = { pct: [], cor: [], cen: [] };
    const vrai = { rho: [], coeur: [], gain: [] };
    for (let r = 0; r < R; r++) {
      const rho = -0.3 + 1.3 * alea();
      const q = paire(M, rho);
      if (q.communs.length < n + 30) continue;
      const k = q.communs.slice(0, n);
      const f = q.communs.slice(n);
      const v = verite(q.sA, q.sB, f);
      if (v.coeur === null) continue;
      const base = moyenne(f.map((i) => (q.sA[i] >= 3 ? 1 : 0)));
      const a = accord(q.sA, q.sB, k);
      ind.pct.push(a);
      ind.cor.push(correlation(q.sA, q.sB, k));
      ind.cen.push(accordCentre(q.sA, q.sB, k));
      vrai.rho.push(rho);
      vrai.coeur.push(v.coeur);
      vrai.gain.push(v.coeur - base);
      if (n === 20) nuage.push([a, rho, v.coeur, v.coeur - base, v.avis]);
    }
    const l = {
      pctRho: spearman(ind.pct, vrai.rho),
      corRho: spearman(ind.cor, vrai.rho),
      pctCoeur: spearman(ind.pct, vrai.coeur),
      pctGain: spearman(ind.pct, vrai.gain),
      corGain: spearman(ind.cor, vrai.gain),
      cenGain: spearman(ind.cen, vrai.gain),
    };
    lien[n] = l;
    dire(
      `${n} | ${l.pctRho.toFixed(2)} | ${l.corRho.toFixed(2)} | ${l.pctCoeur.toFixed(2)} | ${l.pctGain.toFixed(2)} | ${l.corGain.toFixed(2)} | ${l.cenGain.toFixed(2)}`,
    );
  }
  dire('\nÀ 20 titres communs : ce que vaut chaque pourcentage affiché');
  dire(
    "% affiché | paires | rho moyen | même avis (aimé / pas aimé) | cœur de B qui plaît à A | gain de l'avis de B",
  );
  const tranches = [
    [0, 64],
    [65, 69],
    [70, 74],
    [75, 79],
    [80, 84],
    [85, 89],
    [90, 100],
  ];
  const parTranche = [];
  for (const [lo, hi] of tranches) {
    const sel = nuage.filter((p) => p[0] >= lo && p[0] <= hi);
    if (sel.length < 15) continue;
    const t = {
      lo,
      hi,
      n: sel.length,
      rho: moyenne(sel.map((p) => p[1])),
      coeur: moyenne(sel.map((p) => p[2])),
      gain: moyenne(sel.map((p) => p[3])),
      avis: moyenne(sel.map((p) => p[4])),
    };
    parTranche.push(t);
    dire(
      `${lo}-${hi} % | ${t.n} | ${t.rho.toFixed(2)} | ${sur10(t.avis)} fois sur 10 | ${sur10(t.coeur)} fois sur 10 | ${(t.gain * 100).toFixed(0)} points`,
    );
  }

  // (4) Indulgence : mêmes goûts, étoiles plus ou moins généreuses
  dire(
    "\n(4) Effet de l'indulgence (n = 20) : B a exactement les goûts de A (rho 1) mais note plus sévèrement (−) ou plus généreusement (+)",
  );
  dire("écart d'indulgence | écart moyen d'étoiles | % affiché | coup de cœur de B qui plaît à A");
  const indul = {};
  for (const db of [-1.2, -0.8, -0.4, 0, 0.4, 0.8]) {
    const v = [];
    const c = [];
    const dm = [];
    for (let r = 0; r < R; r++) {
      const q = paire(M, 1, 0, db);
      if (q.communs.length < 50) continue;
      const k = q.communs.slice(0, 20);
      v.push(accord(q.sA, q.sB, k));
      dm.push(moyenne(k.map((i) => q.sB[i] - q.sA[i])));
      const vv = verite(q.sA, q.sB, q.communs.slice(20));
      if (vv.coeur !== null) c.push(vv.coeur);
    }
    indul[db] = moyenne(v);
    dire(
      `${db} | ${moyenne(dm).toFixed(2).replace('.', ',')} étoile | ${moyenne(v).toFixed(0)} % | ${sur10(moyenne(c))} fois sur 10`,
    );
  }
  {
    const v = [];
    const c = [];
    for (let r = 0; r < R; r++) {
      const q = paire(M, 0, 0, 0);
      if (q.communs.length < 50) continue;
      v.push(accord(q.sA, q.sB, q.communs.slice(0, 20)));
      const vv = verite(q.sA, q.sB, q.communs.slice(20));
      if (vv.coeur !== null) c.push(vv.coeur);
    }
    indul.inconnu = moyenne(v);
    dire(
      `repère : goûts sans lien (rho 0), même indulgence | | ${moyenne(v).toFixed(0)} % | ${sur10(moyenne(c))} fois sur 10`,
    );
  }
  return { stab, classement, lien, indul, parTranche };
}

dire('Mesure « X % de goûts communs » (prive.accord) — paires simulées, graine 20261213');
dire(
  `Calage sur la base de départ : ${notes.length} notes, étoiles 1/2/3/4 = ${partEtoiles.map((v) => Math.round(v * 100)).join('/')} % ; corrélation note ~ traits (validation un à un) = ${rTraits.toFixed(2)}`,
);
const principal = etude(0.3, true);
const variantes = {};
for (const Va of [0.15, 0.45]) variantes[Va] = etude(Va, false);

dire('\n=== Synthèse ===');
for (const [nom, r] of [
  ['attrait commun 0,30', principal],
  ['attrait commun 0,15', variantes[0.15]],
  ['attrait commun 0,45', variantes[0.45]],
]) {
  dire(
    `${nom} : inconnu à 20 communs ${r.stab['0|20'].m.toFixed(0)} %, jumeau ${r.stab['0.9|20'].m.toFixed(0)} % ; proche classé au-dessus à 10 / 20 / 40 communs : ${sur10(r.classement[10])} / ${sur10(r.classement[20])} / ${sur10(r.classement[40])} fois sur 10 ; Spearman à 20 : % → rho ${r.lien[20].pctRho.toFixed(2)}, % → gain ${r.lien[20].pctGain.toFixed(2)}`,
  );
}
