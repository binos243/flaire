/* Scénarios partagés du test « golden » du moteur.
   run(engine, data) appelle chaque fonction exportée du moteur sur des données réelles (SEED, bibliothèque, catalogue)
   et rend un objet entièrement sérialisable. Le même run() sert au moteur d'origine (js/engine.js, via
   scripts/golden-engine.cjs) et au moteur TypeScript (tests/engine.golden.test.ts).
   Date.now / new Date() et Math.random sont figés pendant l'exécution (puis rétablis).
   Les valeurs non finies, -0 et undefined sont encodées en texte : aucune différence ne peut passer inaperçue. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const FROZEN_ISO = '2026-12-11T12:00:00.000Z';

/* Charge les fichiers js/ d'origine (hors moteur) dans un contexte isolé et rend les données en JSON pur. */
function loadData(jsDir) {
  const ctx = { window: {} };
  ctx.self = ctx;
  vm.createContext(ctx);
  ['seed', 'library', 'traits', 'catalog'].forEach((f) => {
    vm.runInContext(fs.readFileSync(path.join(jsDir, f + '.js'), 'utf8'), ctx, {
      filename: f + '.js',
    });
  });
  const F = ctx.window.Flair;
  const pool = F.demoPool();
  const kws = [
    ['time travel', 'mystery'],
    ['serial killer', 'police procedural'],
    ['friendship', 'sitcom'],
    ['superhero', 'explosion'],
    ['satire', 'dark comedy'],
    ['stalker', 'obsession'],
    [],
  ];
  /* Titres « hors catalogue » : ADN déduit des mots-clés TMDB (chemin tInf du moteur). */
  const inferred = pool
    .filter((t) => t.source === 'catalogue')
    .slice(0, 28)
    .map((t, i) => {
      const kw = kws[i % kws.length];
      const c = JSON.parse(JSON.stringify(t));
      c.id = 'inf-' + t.id;
      c.kw = kw;
      c.tInf = true;
      c.t = F.traits.infer({
        type: t.type,
        genreIds: t.genreIds,
        kw: kw,
        saisons: i % 4,
        episodes: i % 3 ? 10 * (i % 4) : 0,
        duree: 60 + 10 * (i % 12),
      });
      return c;
    });
  const data = {
    SEED: F.SEED,
    EXTRA: F.EXTRA,
    ONBOARD: F.ONBOARD,
    pool: pool,
    inferred: inferred,
    traitsLEX: Object.keys(F.traits.LEX).length,
  };
  return JSON.parse(JSON.stringify(data));
}

function clone(x) {
  return JSON.parse(JSON.stringify(x));
}

function freeze() {
  const RealDate = Date,
    realRandom = Math.random,
    fixed = new RealDate(FROZEN_ISO).getTime();
  class FrozenDate extends RealDate {
    constructor(...a) {
      if (a.length) super(...a);
      else super(fixed);
    }
    static now() {
      return fixed;
    }
  }
  let s = 123456789;
  Math.random = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  globalThis.Date = FrozenDate;
  return () => {
    globalThis.Date = RealDate;
    Math.random = realRandom;
  };
}

/* Réduction sérialisable d'un modèle (les lignes portent des titres entiers : on garde les valeurs calculées). */
function modelOut(m) {
  return {
    mu: m.mu,
    S: m.S,
    mean: m.mean,
    xbar: m.xbar,
    alpha: m.alpha,
    n: m.n,
    priors: m.priors,
    collectif: m.collectif,
    rows: m.rows.map((r) => ({
      id: r.t.id,
      x: r.x,
      y: r.y,
      w: r.w,
      seen: r.seen,
      v: r.it.v,
      g: r.it.g,
      itId: r.it.id,
      itType: r.it.type,
    })),
  };
}
function rankOut(list) {
  return list.map((x) => ({ id: x.t.id, slot: x.slot, p: x.p }));
}

function run(E, data) {
  const restore = freeze();
  try {
    const R = {};
    const SEED = clone(data.SEED),
      EXTRA = clone(data.EXTRA),
      POOL = clone(data.pool),
      INF = clone(data.inferred);
    const lib = POOL.filter((t) => t.source === 'bibliotheque');
    const cat = POOL.filter((t) => t.source === 'catalogue');
    const seedRated = SEED.filter((t) => E.isRated(t));

    /* constantes et tables exportées */
    R.constants = {
      TRAITS: E.TRAITS,
      FEATS: E.FEATS,
      CLASSES: E.CLASSES,
      LOVE: E.LOVE,
      LIKE: E.LIKE,
      SURE: E.SURE,
      EPOQUE_DEFAUT: E.EPOQUE_DEFAUT,
      QUESTIONS: E.QUESTIONS,
      REASONS: E.REASONS,
    };
    R.exportedKeys = Object.keys(E).sort();

    /* utilitaires */
    R.norm = [
      'Amélie Poulain',
      'Fast & Furious 7',
      '  Là-bas, ÉTÉ 2021 !! ',
      '',
      null,
      undefined,
      42,
      'Ça va ?',
    ].map((s) => E.norm(s));
    R.tvCases = [
      [null, 'eni'],
      [undefined, 'eni'],
      [{}, 'eni'],
      [{ t: { eni: 2.6 } }, 'eni'],
      [{ t: { eni: -3 } }, 'eni'],
      [{ t: { eni: 9 } }, 'eni'],
      [{ t: { eni: 'x' } }, 'eni'],
      [{ t: { eni: '2' } }, 'eni'],
    ].map((a) => E.tv(a[0], a[1]));
    R.noteFromStars = [0, 1, 2, 3, 4, 5, undefined].map((s) => E.noteFromStars(s));
    R.starsFromNote = [];
    R.classLabel = [];
    for (let n = 0; n <= 10.01; n += 0.25) {
      R.starsFromNote.push(E.starsFromNote(n));
      R.classLabel.push(E.classLabel(n));
    }
    R.targets = SEED.concat(EXTRA, [
      null,
      { statut: 'refuse' },
      { statut: 'vu', note: 0.5, etoiles: 3 },
      { statut: 'vu', etoiles: 2 },
      { statut: 'abandon' },
      { statut: 'abandon', etoiles: 1 },
      { statut: 'vu' },
      { statut: 'candidat', note: 8 },
    ]).map((t) => ({ target: E.target(t), rated: E.isRated(t) }));
    R.cleOf = POOL.slice(0, 120)
      .concat(SEED, [null, { id: 'z', tmdb: { id: 5, media: 'tv' } }])
      .map((t) => E.cleOf(t));
    R.hours = POOL.map((t) => E.hours(t)).concat([
      E.hours({ type: 'film' }),
      E.hours({ type: 'serie' }),
      E.hours({ type: 'serie', saisons: 3, duree: 45 }),
      E.hours({ type: 'serie', episodes: 6, duree: 55 }),
    ]);
    R.epoqueOk = [];
    [undefined, 0, 1990, 2005, 2010, 2015, 2020, 2026, 2030].forEach((min) => {
      [
        { annee: 1999 },
        { annee: 2010 },
        { annee: 2019 },
        { annee: 2026 },
        { annee: '2012' },
        {},
        null,
      ].forEach((t) => {
        R.epoqueOk.push(E.epoqueOk(t, min));
      });
    });
    const allTitles = SEED.concat(POOL, INF);
    R.titleFlags = allTitles.map((t) => ({
      id: t.id,
      feats: E.feats(t),
      trap: E.isTrap(t),
      motor: E.hasMotor(t),
      flags: E.flagsOf(t),
    }));
    R.sim = [];
    for (let i = 0; i < 40; i++) {
      const a = SEED[i % SEED.length],
        b = POOL[(i * 13) % POOL.length];
      R.sim.push(E.sim(a, b), E.sim(a, SEED[(i * 7) % SEED.length]));
    }
    R.applyReasons = [];
    const reasons = E.REASONS;
    reasons.forEach((r, i) => {
      [SEED[i], POOL[i * 9], { t: { fin: 3, lent: 1 } }].forEach((t) => {
        R.applyReasons.push(E.applyReasons(t, [r]));
      });
    });
    R.applyReasons.push(
      E.applyReasons(SEED[0], reasons),
      E.applyReasons(SEED[1], ['inconnue']),
      E.applyReasons(SEED[2], null),
      E.applyReasons({}, ['trop long']),
    );

    /* entraînement sur SEED et validation honnête */
    const prior0 = E.priorsFromQuestionnaire({ reponses: {} });
    const grid = [1, 0.9, 0.75, 0.6, 0.5, 0.35, 0.2, 0];
    const ev0 = E.evaluate(SEED);
    const evGrid = E.evaluate(SEED, { grid: grid });
    const evQ = E.evaluate(SEED, {
      grid: grid,
      priors: E.priorsFromQuestionnaire({
        reponses: { eni: 2, act: -2, sat: -1, com: 1 },
        format: 'series',
      }),
    });
    R.evaluate = {
      ev0: ev0,
      evGrid: evGrid,
      evQ: evQ,
      evEmpty: E.evaluate([]),
      evNull: E.evaluate(null),
      evFew: E.evaluate(SEED.slice(0, 5), { grid: grid }),
    };
    const mA = E.train(SEED, 1, null);
    const mB = E.train(SEED, evGrid.alpha, null);
    const mC = E.train(SEED, 0.5, null);
    const mEmpty = E.train([], undefined, null);
    const mQ = E.train(
      SEED,
      0.7,
      E.priorsFromQuestionnaire({
        reponses: { eni: 2, ruse: 1, emp: -1, act: -2 },
        format: 'films',
      }),
    );
    R.train = {
      mA: modelOut(mA),
      mB: modelOut(mB),
      mC: modelOut(mC),
      mEmpty: modelOut(mEmpty),
      mQ: modelOut(mQ),
      mNull: modelOut(E.train(null)),
    };
    R.weights = { A: E.weights(mA), B: E.weights(mB), Q: E.weights(mQ) };
    R.traitStats = { seed: E.traitStats(SEED), empty: E.traitStats([]), null: E.traitStats(null) };
    const withPrev = SEED.map((t, i) => {
      const c = clone(t);
      if (i % 3 !== 2) c.prev = { m: Math.round((3 + ((i * 37) % 70) / 10) * 10) / 10 };
      return c;
    });
    R.honesty = {
      withPrev: E.honesty(withPrev),
      none: E.honesty(SEED),
      empty: E.honesty([]),
      null: E.honesty(null),
    };
    R.infoGain = allTitles.slice(0, 200).map((t) => E.infoGain(mB, t));

    /* prédictions : SEED, bibliothèque, catalogue, titres à ADN déduit, et variantes de cas limites */
    const model = mB;
    const predMap = (m, list) => {
      const o = {};
      list.forEach((t) => {
        o[t.id] = E.predict(m, t);
      });
      return o;
    };
    R.predict = {
      seed: predMap(model, SEED),
      seedAlpha1: predMap(mA, SEED),
      library: predMap(model, lib),
      libraryExtra: predMap(model, EXTRA),
      catalog: predMap(model, cat),
      inferred: predMap(model, INF),
      emptyModel: predMap(mEmpty, POOL.slice(0, 60)),
      questionnaire: predMap(mQ, POOL.slice(0, 60)),
    };
    /* variantes : saga, animation, mal noté, peu de votes, enquête réaliste plafonnée, série longue annulée */
    const base = clone(cat[0]);
    const variants = [];
    const mk = (id, over) => {
      const c = Object.assign(clone(base), over);
      c.id = id;
      variants.push(c);
      return c;
    };
    const sagaId = (SEED.filter((t) => t.collection)[0] || {}).collection;
    mk('v-anim', { genreIds: [16, 35] });
    mk('v-anim-kids', { genreIds: [10762] });
    mk('v-bad', { vote: 4.1, votes: 900 });
    mk('v-few', { votes: 40 });
    mk('v-noinfo', { votes: 10, vote: 5 });
    mk('v-cap', {
      t: {
        eni: 0,
        ruse: 1,
        emp: 1,
        com: 0,
        ado: 0,
        act: 0,
        sat: 0,
        proc: 0,
        lent: 0,
        tot: 0,
        ryt: 3,
        real: 3,
        fin: 3,
      },
    });
    mk('v-longserie', {
      type: 'serie',
      saisons: 9,
      statut_prod: 'annulee',
      t: {
        eni: 3,
        ruse: 3,
        emp: 3,
        com: 0,
        ado: 0,
        act: 0,
        sat: 0,
        proc: 0,
        lent: 0,
        tot: 0,
        ryt: 3,
        real: 0,
        fin: 0,
      },
    });
    mk('v-film-emp', {
      type: 'film',
      t: {
        eni: 0,
        ruse: 0,
        emp: 3,
        com: 0,
        ado: 0,
        act: 0,
        sat: 0,
        proc: 0,
        lent: 0,
        tot: 0,
        ryt: 0,
        real: 0,
        fin: 3,
      },
    });
    mk('v-trap', {
      t: {
        eni: 0,
        ruse: 0,
        emp: 0,
        com: 0,
        ado: 0,
        act: 3,
        sat: 2,
        proc: 2,
        lent: 2,
        tot: 2,
        ryt: 0,
        real: 0,
        fin: 0,
      },
    });
    mk('v-notraits', { t: undefined });
    mk('v-tInf', { tInf: true });
    if (sagaId) {
      SEED.filter((t) => t.collection)
        .slice(0, 6)
        .forEach((t) => {
          mk('v-saga-' + t.id, { collection: t.collection, tmdb: null });
        });
    }
    SEED.filter((t) => t.collection)
      .slice(0, 2)
      .forEach((t) => {
        variants.push(Object.assign(clone(t), { id: t.id + '-self' }));
      });
    R.predict.variants = predMap(model, variants);

    /* explication : 30 titres (catalogue, bibliothèque et variantes) */
    const explainSet = cat.slice(0, 16).concat(lib.slice(0, 8), variants.slice(0, 6));
    R.explain = explainSet.map((t) => ({ id: t.id, s: E.explain(E.predict(model, t), t) }));
    R.explainSaga = variants
      .filter((t) => /saga/.test(t.id))
      .map((t) => E.explain(E.predict(model, t), t));

    /* collectif : setCollectif puis predict / explain / rank */
    const colMap = {};
    cat.slice(0, 40).forEach((t, i) => {
      const k = E.cleOf(t);
      colMap[k] =
        i % 3 === 0
          ? { n: 8 + i, ecart: ((i % 7) - 3) * 0.6 }
          : i % 3 === 1
            ? { n: 3 + i, ecart: -1.4, cf: ((i % 5) - 2) * 0.8, poids: 0.5 + i * 0.2 }
            : { n: 2, cf: null, poids: 0, ecart: 1.2 };
    });
    colMap[E.cleOf(SEED[0])] = { n: 5, ecart: 2 };
    E.setCollectif(colMap);
    const mCol = E.train(SEED, evGrid.alpha, null, { collectif: true });
    const mNoCol = E.train(SEED, evGrid.alpha, null, { collectif: false });
    R.collectif = {
      model: modelOut(mCol),
      noCol: modelOut(mNoCol).collectif,
      predict: predMap(mCol, cat.slice(0, 40).concat(SEED.slice(0, 5))),
      predictNoCol: predMap(mNoCol, cat.slice(0, 40)),
      explain: cat.slice(0, 40).map((t) => E.explain(E.predict(mCol, t), t)),
      rank: rankOut(E.rank(mCol, cat, { n: 20, seed: 'col' })),
    };
    E.setCollectif(null);
    const mAfter = E.train(SEED, evGrid.alpha, null, { collectif: true });
    R.collectif.afterReset = mAfter.collectif;
    E.setCollectif(undefined);

    /* classements */
    const open = POOL.concat(INF).map((t, i) => {
      const c = clone(t);
      if (i % 5 === 0) c.statut = 'a_voir';
      if (i % 4 === 0)
        c.sortie = ['2026-10-01', '2026-12-01', '2026-06-01', '2027-01-05', '2027-03-01', 'n/a'][
          i % 6
        ];
      if (i % 6 === 1) c.plateformes = [];
      return c;
    });
    R.rank = {
      defaults: rankOut(E.rank(model, cat)),
      n10: rankOut(E.rank(model, cat, { n: 10 })),
      noStrict: rankOut(E.rank(model, cat, { n: 25, strict: false })),
      noExplore: rankOut(E.rank(model, cat, { n: 25, explore: false })),
      lambda1: rankOut(E.rank(model, cat, { n: 25, lambda: 1 })),
      lambda0: rankOut(E.rank(model, cat, { n: 25, lambda: 0 })),
      lambda3: rankOut(E.rank(model, open, { n: 25, lambda: 0.3, explore: true, seed: 'abc' })),
      seedX: rankOut(E.rank(model, cat, { n: 25, seed: 'autre' })),
      minYear2015: rankOut(E.rank(model, open, { n: 25, minYear: 2015 })),
      toutAcces: rankOut(E.rank(model, open, { n: 25, minYear: 2010, toutAcces: true, seed: 's' })),
      big: rankOut(E.rank(model, open, { n: 80, seed: 'big' })),
      empty: rankOut(E.rank(model, [])),
      emptyModel: rankOut(E.rank(mEmpty, POOL, { n: 20 })),
      questionnaireModel: rankOut(E.rank(mQ, POOL, { n: 20, seed: 'q' })),
    };
    R.rows = {
      defaults: E.rows(model, open).map((r) => ({
        id: r.id,
        titre: r.titre,
        sous: r.sous,
        items: rankOut(r.items),
      })),
      byType: {},
      byPlatform: null,
      minYear: null,
      toutAcces: null,
      seed: null,
    };
    const rowsOut = (o, m) =>
      E.rows(m || model, open, o).map((r) => ({ id: r.id, items: rankOut(r.items) }));
    R.rows.byType.film = rowsOut({ type: 'film' });
    R.rows.byType.serie = rowsOut({ type: 'serie' });
    R.rows.byPlatform = rowsOut({ platforms: ['Netflix', 'Prime Video'] });
    R.rows.minYear = rowsOut({ minYear: 2018 });
    R.rows.toutAcces = rowsOut({ toutAcces: true, minYear: 2012 });
    R.rows.seed = rowsOut({ seed: 'rows-seed', type: 'serie', minYear: 2000 });
    R.rows.emptyOpts = E.rows(model, open, null).map((r) => r.id);
    R.rows.questionnaire = rowsOut({}, mQ);
    R.rows.none = E.rows(
      model,
      SEED.filter((t) => t.statut === 'vu'),
    );

    /* file Noter, abonnement */
    R.queue = {
      defaults: E.queue(model, open).map((t) => t.id),
      n5: E.queue(model, open, 5).map((t) => t.id),
      n40Year: E.queue(model, open, 40, 2015).map((t) => t.id),
    };
    R.planner = {
      none: E.planner(model, open).map((e) => ({
        plateforme: e.plateforme,
        n: e.n,
        heures: e.heures,
        valeur: e.valeur,
        abonne: e.abonne,
        titres: e.titres.map((x) => ({ id: x.t.id, p: x.p })),
      })),
      mine: E.planner(model, open, ['Netflix', 'Disney+']).map((e) => ({
        plateforme: e.plateforme,
        n: e.n,
        heures: e.heures,
        valeur: e.valeur,
        abonne: e.abonne,
        ids: e.titres.map((x) => x.t.id),
      })),
      empty: E.planner(model, [], null),
    };

    /* questionnaires et population */
    const qs = [
      {
        reponses: {
          eni: 2,
          ruse: 2,
          emp: 1,
          com: -1,
          ado: 0,
          act: -2,
          sat: -2,
          proc: -1,
          lent: -2,
          ryt: 2,
          real: 1,
          fin: 2,
        },
        format: 'series',
      },
      {
        reponses: {
          eni: -1,
          ruse: 0,
          emp: -2,
          com: 2,
          ado: 1,
          act: 2,
          sat: 1,
          proc: 2,
          lent: 0,
          ryt: -1,
          real: -1,
          fin: 0,
        },
        format: 'films',
      },
      { reponses: { eni: 5, ruse: '1', emp: 'x', com: -9 }, format: 'mixte' },
    ];
    R.priors = {
      q1: E.priorsFromQuestionnaire(qs[0]),
      q2: E.priorsFromQuestionnaire(qs[1]),
      q3: E.priorsFromQuestionnaire(qs[2]),
      qEmpty: E.priorsFromQuestionnaire({}),
      qNull: E.priorsFromQuestionnaire(null),
      qUndef: E.priorsFromQuestionnaire(),
      withPop1: E.priorsFromQuestionnaire(qs[0], { n: 1, mu: { eni: 1 } }),
      withPop5: E.priorsFromQuestionnaire(qs[0], { n: 5, mu: exportMu(E, mB) }),
      withPop25: E.priorsFromQuestionnaire(qs[1], { n: 25, mu: exportMu(E, mC) }),
      withPopBad: E.priorsFromQuestionnaire(qs[2], { n: 12, mu: { eni: 'x', act: 2 } }),
      withPopNoMu: E.priorsFromQuestionnaire(qs[2], { n: 12 }),
    };
    R.questionnaireModels = qs.map((q) => ({
      eval: E.evaluate(SEED.slice(0, 30), { priors: E.priorsFromQuestionnaire(q) }),
      top: rankOut(
        E.rank(E.train(SEED.slice(0, 20), 0.6, E.priorsFromQuestionnaire(q)), cat, {
          n: 10,
          seed: 'qq',
        }),
      ),
    }));

    /* démo : 4 profils de coups de cœur */
    const byId = {};
    POOL.forEach((t) => {
      byId[t.id] = t;
    });
    const pick = (ids) => ids.map((i) => byId[i]).filter(Boolean);
    const profiles = [
      pick(['dark-2017', 'breaking-bad-2008', 'inception-2010']),
      pick(['friends-1994', 'the-hangover-2009', 'bridgerton-2020']),
      pick(['squid-game-2021', 'money-heist-2017', 'titanic-1997']),
      cat.slice(10, 13),
    ];
    R.demo = profiles.map((picks, i) => {
      const d = E.demo(picks, POOL, { n: 12 });
      const d2 = E.demo(picks, POOL, { n: 6, minYear: 2000 });
      const d3 = E.demo(picks, POOL, { minYear: 0 });
      const d4 = E.demo(picks, POOL);
      return {
        profile: i,
        picks: picks.map((t) => t.id),
        model: modelOut(d.model),
        items: rankOut(d.items),
        items2: rankOut(d2.items),
        items3: rankOut(d3.items),
        items4: rankOut(d4.items),
      };
    });
    R.demoEmpty = rankOut(E.demo([], POOL, null).items);

    /* export, instantané */
    R.exportModele = {
      A: E.exportModele(mA),
      B: E.exportModele(mB),
      empty: E.exportModele(mEmpty),
      Q: E.exportModele(mQ),
    };
    R.snapshot = cat
      .slice(0, 40)
      .concat(SEED.slice(0, 10))
      .map((t) => E.snapshot(E.predict(model, t)));

    return JSON.parse(JSON.stringify(R, encode));
  } finally {
    restore();
  }
}

function exportMu(E, m) {
  return E.exportModele(m).mu;
}

/* Encodage sans perte pour JSON : NaN, ±Infinity, -0 et undefined deviennent des textes. */
function encode(key, v) {
  if (v === undefined) return '__undefined__';
  if (typeof v === 'number') {
    if (Number.isNaN(v)) return '__NaN__';
    if (v === Infinity) return '__+Inf__';
    if (v === -Infinity) return '__-Inf__';
    if (Object.is(v, -0)) return '__-0__';
  }
  return v;
}

/* Nombre de valeurs feuilles (nombres, textes, booléens, null) comparées. */
function countValues(x) {
  if (x === null || typeof x !== 'object') return 1;
  let n = 0;
  for (const k of Object.keys(x)) n += countValues(x[k]);
  return n;
}

module.exports = { run, loadData, countValues, FROZEN_ISO };
