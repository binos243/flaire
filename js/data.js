/* Flair web, données : persistance localStorage, fusion avec SEED, liaison à TMDB, génération de candidats, import et export.
   Même forme que la version Claude (Flair.data, sous-espace "claude" conservé), mais la source est l'API TMDB. */
(function () {
  'use strict';
  var F = window.Flair = window.Flair || {};
  var E = function () { return F.engine; };
  var TM = function () { return F.tmdb; };

  var LS_T = 'flair:v1:titres', LS_R = 'flair:v1:reglages';
  var STATUTS = ['vu', 'abandon', 'a_voir', 'refuse', 'passe', 'candidat', 'retire'];
  var DAY = 86400000;

  var state = {
    dbState: 'off', sampleState: 'off', titles: [],
    settings: { plateformes: ['Netflix', 'Disney+', 'Prime Video'], strict: true, token: '', toutAcces: true }, busy: null,
    link: { done: 0, total: 0, errors: 0 }, error: null
  };
  var dbDocs = {}, rawSettings = {};
  var onChangeCb = null, timer = null, inited = false;
  var abortCtl = null;
  var linkPromise = null;

  /* ---------- utilitaires ---------- */
  function norm(s) { return E().norm(s); }
  function str(v, n) { if (v == null) return ''; v = String(v).replace(/\s+/g, ' ').trim(); return v.length > n ? v.slice(0, n - 1) + '…' : v; }
  function clean(o) {
    if (Array.isArray(o)) return o.filter(function (x) { return x !== undefined; }).map(clean);
    if (o && typeof o === 'object') {
      var r = {};
      Object.keys(o).forEach(function (k) { if (o[k] !== undefined) r[k] = clean(o[k]); });
      return r;
    }
    return o;
  }
  function mkId(t) { return norm(t.original || t.titre).replace(/ /g, '-').slice(0, 60) + '-' + t.annee; }
  function err(code, msg) { var e = new Error(msg || code); e.code = code; return e; }

  function emit() {
    if (timer) return;
    timer = setTimeout(function () {
      timer = null;
      recompute();
      if (onChangeCb) { try { onChangeCb(state); } catch (e) { if (window.console) console.error(e); } }
    }, 30);
  }

  var allMerged = [];
  function recompute() {
    var map = {};
    (F.SEED || []).forEach(function (s) { map[s.id] = s; });
    var out = {};
    Object.keys(map).forEach(function (id) { out[id] = Object.assign({}, map[id]); });
    Object.keys(dbDocs).forEach(function (id) { out[id] = Object.assign({}, map[id] || {}, dbDocs[id]); });
    allMerged = Object.keys(out).map(function (id) { var t = out[id]; t.id = id; return t; });
    state.titles = allMerged.filter(function (t) { return t.statut !== 'retire'; });
    state.settings = Object.assign({ plateformes: [], strict: true, token: '', toutAcces: true }, rawSettings);
    if (!Array.isArray(state.settings.plateformes)) state.settings.plateformes = [];
  }
  function currentById(id) {
    recompute();
    for (var i = 0; i < allMerged.length; i++) if (allMerged[i].id === id) return allMerged[i];
    return null;
  }

  /* ---------- localStorage ---------- */
  function lsGet(k) { try { var v = window.localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  var pendingWrites = {}, flushTimer = null, flushWaiters = [];
  function lsSet(k, v) {
    pendingWrites[k] = v;
    return new Promise(function (resolve) {
      flushWaiters.push(resolve);
      if (!flushTimer) flushTimer = setTimeout(flush, 0);
    });
  }
  function flush() {
    flushTimer = null;
    var w = pendingWrites, ws = flushWaiters; pendingWrites = {}; flushWaiters = [];
    Object.keys(w).forEach(function (k) {
      try { window.localStorage.setItem(k, JSON.stringify(w[k])); if (state.error === 'quota') { state.error = null; } }
      catch (e) { state.error = 'quota'; if (window.console) console.warn('Flair : stockage local plein ou interdit'); emit(); }
    });
    ws.forEach(function (r) { r(); });
  }

  /* ---------- écriture ---------- */
  function shrink(t) {
    var o = Object.assign({}, t);
    ['titre', 'original'].forEach(function (k) { if (typeof o[k] === 'string') o[k] = str(o[k], 140); });
    if (typeof o.resume === 'string') o.resume = str(o.resume, 600);
    if (typeof o.pitch === 'string') o.pitch = str(o.pitch, 240);
    if (Array.isArray(o.tags)) o.tags = o.tags.slice(0, 6).map(function (x) { return str(x, 60); });
    if (Array.isArray(o.kw)) o.kw = o.kw.slice(0, 30);
    return clean(o);
  }
  function writeDoc(id, doc) {
    doc = shrink(doc);
    dbDocs[id] = doc; recompute();   // état à jour tout de suite
    emit();
    return lsSet(LS_T, dbDocs).then(function () { return doc; });
  }
  function saveTitle(t) {
    if (!t || !t.id) return Promise.reject(err('invalid', 'titre sans id'));
    return writeDoc(t.id, Object.assign({}, t, { maj: Date.now() }));
  }
  function patchTitle(id, patch) {
    var cur = currentById(id);
    if (!cur) return Promise.reject(err('not_found', 'titre inconnu : ' + id));
    return writeDoc(id, Object.assign({}, cur, patch, { id: id, maj: Date.now() }));
  }
  function removeTitle(id) { return writeDoc(id, { id: id, statut: 'retire', maj: Date.now() }); }
  function saveSettings(patch) {
    var doc = clean(Object.assign({}, rawSettings, patch, { maj: Date.now() }));
    rawSettings = doc; recompute();
    emit();
    return lsSet(LS_R, doc).then(function () { return doc; });
  }

  /* ---------- recherche et dédoublonnage ---------- */
  function names(t) {
    var a = [t.titre, t.original].concat(t.alias || t.aliases || []);
    return a.map(norm).filter(Boolean);
  }
  function yearOk(a, b) { return !a || !b || Math.abs(a - b) <= 1; }
  function findKnown(t) {
    if (!t) return null;
    recompute();
    var i, k;
    if (t.tmdb && t.tmdb.id) {
      for (i = 0; i < allMerged.length; i++) {
        k = allMerged[i];
        if (k.tmdb && k.tmdb.id === t.tmdb.id && k.tmdb.media === t.tmdb.media) return k.statut === 'retire' ? null : k;
      }
    }
    var mine = names(t);
    if (!mine.length) return null;
    for (i = 0; i < allMerged.length; i++) {
      k = allMerged[i];
      if (!yearOk(+t.annee, +k.annee)) continue;
      var theirs = names(k);
      for (var j = 0; j < mine.length; j++) if (theirs.indexOf(mine[j]) >= 0) return k.statut === 'retire' ? null : k;
    }
    return null;
  }
  function searchLocal(q) {
    var n = norm(q);
    if (!n) return [];
    recompute();
    var out = [];
    for (var i = 0; i < state.titles.length && out.length < 20; i++) {
      var t = state.titles[i];
      if (norm(t.titre).indexOf(n) >= 0 || norm(t.original).indexOf(n) >= 0) out.push(t);
    }
    return out;
  }

  /* ---------- opérations longues : un seul travail à la fois ---------- */
  function begin(kind, total) {
    if (abortCtl) { try { abortCtl.abort(); } catch (e) { /* rien */ } }
    var ctl = typeof AbortController === 'function' ? new AbortController() : { signal: undefined, abort: function () {} };
    abortCtl = ctl;
    state.busy = { kind: kind, since: Date.now(), done: 0, total: total || 0 };
    emit();
    return ctl;
  }
  function beginLight() {
    if (state.busy) return typeof AbortController === 'function' ? new AbortController() : { signal: undefined, abort: function () {} };
    return begin('identify', 1);
  }
  function finish(ctl) {
    if (abortCtl === ctl) { abortCtl = null; state.busy = null; emit(); }
  }
  function tick(ctl, add) {
    if (abortCtl === ctl && state.busy) { state.busy.done += (add == null ? 1 : add); emit(); }
  }
  function cancel() { if (abortCtl) { try { abortCtl.abort(); } catch (e) { /* rien */ } } }
  function guard(ctl) { if (ctl.signal && ctl.signal.aborted) throw err('abort', 'Annulé'); }

  /* exécute fn sur chaque élément, 4 à la fois ; chaque échec non fatal est compté */
  function pool(items, fn, ctl) {
    var i = 0, fatal = null;
    function worker() {
      if (fatal || i >= items.length || (ctl.signal && ctl.signal.aborted)) return Promise.resolve();
      var it = items[i++];
      return Promise.resolve().then(function () { return fn(it); }).then(null, function (e) {
        if (e && (e.code === 'bad_token' || e.code === 'abort')) fatal = fatal || e;
      }).then(worker);
    }
    var ws = [worker(), worker(), worker(), worker()];
    return Promise.all(ws).then(function () { if (fatal) throw fatal; });
  }

  /* ---------- liaison de SEED à TMDB ---------- */
  function sim(a, b) {
    a = norm(a); b = norm(b);
    if (!a || !b) return 0;
    if (a === b) return 1;
    var ta = a.split(' '), tb = b.split(' ');
    var inter = ta.filter(function (x) { return tb.indexOf(x) >= 0; }).length;
    var jac = inter / (ta.length + tb.length - inter);
    if (a.indexOf(b) >= 0 || b.indexOf(a) >= 0) jac = Math.max(jac, 0.8);
    return jac;
  }
  function bestMatch(cands, t, strictYear) {
    var best = null, bs = 0;
    cands.forEach(function (c) {
      if (c.annee && t.annee && Math.abs(c.annee - t.annee) > 1) return;
      if (strictYear && !c.annee) return;
      var s = Math.max(sim(c.original, t.original), sim(c.titre, t.original), sim(c.titre, t.titre), sim(c.original, t.titre));
      if (c.annee && t.annee) s += c.annee === t.annee ? 0.05 : 0;
      s += Math.min(0.02, (c.votes || 0) / 1e6);
      if (s > bs) { bs = s; best = c; }
    });
    return bs >= 0.6 ? best : null;
  }
  function resolveSeed(t, ctl) {
    var media = t.type === 'serie' ? 'tv' : 'movie', o = { signal: ctl.signal };
    var queries = [t.original, t.titre].filter(function (q, i, a) { return q && a.indexOf(q) === i; });
    function tryStep(steps) {
      if (!steps.length) return Promise.resolve(null);
      var s = steps.shift();
      return TM().searchMedia(media, s.q, s.y, o).then(function (c) { return bestMatch(c, t); }).then(function (m) { return m || tryStep(steps); });
    }
    var steps = [];
    queries.forEach(function (q) { steps.push({ q: q, y: t.annee }); });
    queries.forEach(function (q) { steps.push({ q: q, y: null }); });
    return tryStep(steps).then(function (m) {
      if (!m) return null;
      return TM().details(media, m.tmdb.id, o);
    });
  }
  var LINK_FIELDS = ['tmdb', 'poster', 'kw', 'genreIds', 'sortie', 'lien', 'fournisseurs', 'plateformes', 'duree', 'saisons', 'episodes', 'statut_prod', 'resume', 'createurs', 'acteurs', 'vote', 'votes'];
  function linkOne(t, ctl) {
    return resolveSeed(t, ctl).then(function (full) {
      guard(ctl);
      var cur = currentById(t.id) || t;
      if (!full) return writeDoc(t.id, Object.assign({}, cur, { tmdbIntrouvable: true, maj: Date.now() }));
      var patch = { maj: Date.now() };
      LINK_FIELDS.forEach(function (k) { if (full[k] !== undefined && full[k] !== null) patch[k] = full[k]; });
      if (t.type !== 'serie') { delete patch.saisons; delete patch.episodes; }
      if (!full.duree) delete patch.duree;
      patch.plateformes = full.plateformes;   // JustWatch fait foi, même vide
      if (cur.notoriete == null) patch.notoriete = full.notoriete;
      delete cur.tmdbIntrouvable;
      return writeDoc(t.id, Object.assign({}, cur, patch));
    });
  }
  function linkSeed(opts) {
    if (linkPromise) return linkPromise;
    if (opts && opts.retry) {
      recompute();
      allMerged.forEach(function (t) { if (t.tmdbIntrouvable) { var c = Object.assign({}, t); delete c.tmdbIntrouvable; dbDocs[t.id] = shrink(c); } });
      recompute();
    }
    if (!TM().hasToken()) return Promise.reject(err('bad_token', 'Aucun jeton TMDB'));
    recompute();
    var seedIds = {};
    (F.SEED || []).forEach(function (s) { seedIds[s.id] = 1; });
    var todo = allMerged.filter(function (t) { return seedIds[t.id] && t.statut !== 'retire' && !(t.tmdb && t.tmdb.id) && !t.tmdbIntrouvable; });
    var total = (F.SEED || []).length;
    state.link = { done: total - todo.length, total: total, errors: 0 };
    if (!todo.length) { emit(); return Promise.resolve(state.link); }
    var ctl = begin('link', total);
    state.busy.done = state.link.done;
    linkPromise = pool(todo, function (t) {
      return linkOne(t, ctl).then(function () { state.link.done++; tick(ctl); }, function (e) {
        if (e && (e.code === 'bad_token' || e.code === 'abort')) throw e;
        state.link.errors++; tick(ctl);   // erreur réseau ou http : on réessaiera au prochain appel
      });
    }, ctl).then(function () { finish(ctl); linkPromise = null; return state.link; }, function (e) {
      finish(ctl); linkPromise = null;
      if (e && e.code === 'bad_token') { state.sampleState = 'error'; emit(); }
      throw e;
    });
    return linkPromise;
  }

  function setToken(token) {
    // Tolère un collage maladroit : guillemets, « Bearer », espaces ou retours à la ligne au milieu du jeton.
    token = String(token || '').replace(/^\s*bearer\s+/i, '').replace(/[\s"'«»]/g, '');
    if (!token) return Promise.reject(err('bad_token', 'Jeton vide'));
    var prev = rawSettings.token || '';
    TM().setToken(token);
    return TM().check().then(function () {
      state.sampleState = 'on'; state.error = null;
      return saveSettings({ token: token });
    }, function (e) {
      TM().setToken(prev);   // on garde l'ancien jeton valide
      throw e;
    }).then(function () {
      linkSeed().then(null, function () { /* l'état est dans state.busy / state.link */ });
    });
  }

  /* ---------- génération de candidats ---------- */
  var PROVIDERS_NOTE = null;
  var ENGINES = {
    enigme: ['time loop', 'time travel', 'parallel world', 'survival game', 'mystery box', 'conspiracy'],
    ruse: ['con artist', 'heist', 'genius', 'chess', 'manipulation'],
    emprise: ['stalker', 'obsession', 'home invasion', 'gaslighting', 'toxic relationship'],
    surnaturel: ['teenage girl', 'telekinesis', 'mass hysteria']
  };
  var NO_GENRES = { tv: '99,10763,10764,10766,10767', movie: '99,10770' };
  function iso(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function focusKey(f) {
    var n = norm(f || '');
    if (!n || n === 'tout') return null;
    if (n.indexOf('enigm') === 0) return 'enigme';
    if (n.indexOf('ruse') === 0) return 'ruse';
    if (n.indexOf('empris') === 0) return 'emprise';
    if (n.indexOf('surnat') === 0) return 'surnaturel';
    if (n.indexOf('comed') === 0) return 'comedie';
    if (n.indexOf('nouv') === 0) return 'nouveau';
    return null;
  }
  function lovedSources() {
    recompute();
    return state.titles.filter(function (t) {
      return t.tmdb && t.tmdb.id && t.statut === 'vu' && ((typeof t.note === 'number' && t.note >= 8) || t.etoiles === 4);
    }).sort(function (a, b) { return (b.ajoute || b.maj || 0) - (a.ajoute || a.maj || 0); }).slice(0, 20);
  }
  function srcScore(t) {
    var g = E().target(t);
    return g ? g.y : (t.note || 9);
  }
  function candKey(c) { return c.tmdb.media + ':' + c.tmdb.id; }
  function releasedOrUnknown(c) { return !c.sortie || c.sortie <= iso(Date.now()); }
  function acceptable(c) {
    if (!c || !c.tmdb || !c.annee) return false;
    if (F.traits.excluded(c.genreIds || [])) return false;
    return !findKnown(c);
  }

  function discover(o) {
    o = o || {};
    var n = o.n || 40, focus = focusKey(o.focus);
    var media = o.type === 'film' ? ['movie'] : o.type === 'serie' ? ['tv'] : ['movie', 'tv'];
    var sources = lovedSources();
    var now = Date.now(), since = iso(now - 120 * DAY);
    var jobs = [];   // { kind: 'cf'|'pool', run: fn -> Promise<light[]> }
    var ctl;
    var opt = function () { return { signal: ctl.signal }; };

    sources.forEach(function (s) {
      jobs.push({ kind: 'cf', y: srcScore(s), run: function () { return TM().recommendations(s.tmdb.media, s.tmdb.id, opt()); } });
    });
    function kwDiscover(m, key, ids) {
      var p = { 'vote_count.gte': 150, sort_by: 'vote_average.desc', with_keywords: ids.join('|'), without_genres: NO_GENRES[m], watch_region: 'FR' };
      return TM().discover(m, p, opt());
    }
    function engineJob(key, m) {
      return { kind: 'pool', run: function () {
        return TM().keywordIds(ENGINES[key], opt()).then(function (ids) { return ids.length ? kwDiscover(m, key, ids) : []; });
      } };
    }
    function newJob(m) {
      return { kind: 'pool', run: function () {
        var p = { watch_region: 'FR', with_watch_monetization_types: 'flatrate', sort_by: 'popularity.desc', 'vote_count.gte': focus === 'nouveau' ? 30 : 20, without_genres: NO_GENRES[m] };
        p[m === 'tv' ? 'first_air_date.gte' : 'primary_release_date.gte'] = since;
        return TM().discover(m, p, opt());
      } };
    }
    function comedyJob(m) {
      return { kind: 'pool', run: function () {
        return TM().keywordIds(['satire', 'parody'], opt()).then(function (ids) {
          var p = { with_genres: 35, 'vote_count.gte': 150, sort_by: 'vote_average.desc', without_genres: NO_GENRES[m], watch_region: 'FR' };
          if (ids.length) p.without_keywords = ids.join(',');
          return TM().discover(m, p, opt());
        });
      } };
    }
    if (!focus) {
      Object.keys(ENGINES).forEach(function (k) { media.forEach(function (m) { jobs.push(engineJob(k, m)); }); });
      media.forEach(function (m) { jobs.push(newJob(m)); });
    } else if (focus === 'comedie') media.forEach(function (m) { jobs.push(comedyJob(m)); });
    else if (focus === 'nouveau') media.forEach(function (m) { jobs.push(newJob(m)); });
    else media.forEach(function (m) { jobs.push(engineJob(focus, m)); });

    ctl = begin('discover', jobs.length + n);
    var cfRaw = {}, byKey = {}, poolKeys = {};
    function add(list, isPool, y) {
      list.forEach(function (c) {
        if (media.indexOf(c.tmdb.media) < 0) return;
        var k = candKey(c);
        if (!byKey[k]) byKey[k] = c;
        if (isPool) poolKeys[k] = 1;
        if (y != null) cfRaw[k] = (cfRaw[k] || 0) + (y - 6);
      });
    }
    var failed = 0;
    return pool(jobs, function (j) {
      return j.run().then(function (list) { guard(ctl); add(list, j.kind === 'pool', j.kind === 'cf' ? j.y : null); tick(ctl); }, function (e) {
        if (e && (e.code === 'bad_token' || e.code === 'abort')) throw e;
        failed++; tick(ctl);
      });
    }, ctl).then(function () {
      guard(ctl);
      /* Catalogue étiqueté par Claude : ADN fiable, classé tout de suite par le modèle (o.rank) avant tout appel de détails. */
      var CAT = F.CATALOG || {}, FT = { enigme: 'eni', ruse: 'ruse', emprise: 'emp', surnaturel: 'ado', comedie: 'com' }, catKeys = {};
      if (focus !== 'nouveau') Object.keys(CAT).forEach(function (k) {
        var c = CAT[k]; if (!c || !c.t || media.indexOf(c.media) < 0) return;
        if (focus && (c.t[FT[focus]] || 0) < 2) return;
        var light = { id: 'cat-' + k, tmdb: { id: +k.split(':')[1], media: c.media }, titre: c.titre, original: c.original, annee: c.annee, type: c.type,
          genreIds: c.genreIds || [], poster: c.poster ? TM().posterUrl(c.poster) : null, resume: c.resume || '', t: c.t, votes: c.votes || 0, vote: c.vote || 0 };
        if (byKey[k]) byKey[k].t = c.t; else byKey[k] = light;
        catKeys[k] = 1; poolKeys[k] = 1;
        if (c.cf) cfRaw[k] = Math.max(cfRaw[k] || 0, c.cf);
      });
      var keys = Object.keys(byKey).filter(function (k) {
        if (focus && !poolKeys[k]) return false;   // avec un axe : seulement les titres de ce moteur, classés par cf
        var c = byKey[k];
        return acceptable(c) && releasedOrUnknown(c);
      });
      keys.sort(function (a, b) { return ((cfRaw[b] || 0) - (cfRaw[a] || 0)) || ((byKey[b].votes || 0) - (byKey[a].votes || 0)); });
      var max = 0;
      keys.forEach(function (k) { if ((cfRaw[k] || 0) > max) max = cfRaw[k]; });
      var chosen = keys.slice(0, n + 6), out = [];
      if (typeof o.rank === 'function') {
        // 70 % des places pour les titres du catalogue que le modèle classe le plus haut, le reste au signal collectif TMDB (fraîcheur, nouveautés).
        var sc = {}, cat = keys.filter(function (k) { return catKeys[k]; });
        cat.forEach(function (k) { try { sc[k] = o.rank(byKey[k]); } catch (e) { sc[k] = 0; } });
        cat = cat.filter(function (k) { return sc[k] >= 7; }).sort(function (a, b) { return sc[b] - sc[a]; }).slice(0, Math.ceil(n * 0.7));
        var live = keys.filter(function (k) { return !catKeys[k]; });
        chosen = cat.concat(live).slice(0, n + 6);
      }
      state.busy.total = jobs.length + Math.min(n, chosen.length); emit();
      if (!chosen.length && failed && failed === jobs.length) throw err('network', 'TMDB injoignable');
      return pool(chosen, function (k) {
        if (out.length >= n) return null;
        var c = byKey[k];
        return TM().details(c.tmdb.media, c.tmdb.id, { signal: ctl.signal }).then(function (full) {
          tick(ctl);
          if (out.length >= n || !acceptable(full) || !releasedOrUnknown(full)) return;
          var cf = max > 0 ? Math.max(0, Math.min(1, (cfRaw[k] || 0) / max)) : 0;
          full.cf = cf; full.statut = 'candidat'; full.source = 'tmdb';
          full.note = null; full.etoiles = null; full.raisons = []; full.ajoute = full.maj = Date.now();
          out.push(full);
          return writeDoc(full.id, full);
        }, function (e) { if (e && (e.code === 'bad_token' || e.code === 'abort')) throw e; tick(ctl); });
      }, ctl).then(function () { return out; });
    }).then(function (r) { finish(ctl); return r; }, function (e) { finish(ctl); throw e; });
  }

  function toRate(n) {
    n = n || 12;
    var ctl = begin('toRate', n + 3);
    var o = { signal: ctl.signal }, byKey = {};
    function add(list) { list.forEach(function (c) { if (!byKey[candKey(c)]) byKey[candKey(c)] = c; }); }
    var page = 1 + Math.floor(Math.random() * 3);
    var jobs = [
      function () { return TM().trending(o).then(function (l) { return l.filter(function (c) { return c.votes >= 2000 || c.vote >= 7; }); }); },
      function () { return TM().discover('movie', { sort_by: 'vote_count.desc', 'vote_average.gte': 7, 'vote_count.gte': 3000, without_genres: NO_GENRES.movie, page: page }, o); },
      function () { return TM().discover('tv', { sort_by: 'vote_count.desc', 'vote_average.gte': 7, 'vote_count.gte': 1500, without_genres: NO_GENRES.tv, page: page }, o); }
    ];
    return Promise.all(jobs.map(function (j) { return j().then(function (l) { tick(ctl); add(l); }, function (e) { if (e && (e.code === 'bad_token' || e.code === 'abort')) throw e; tick(ctl); }); })).then(function () {
      guard(ctl);
      var chosen = Object.keys(byKey).map(function (k) { return byKey[k]; }).filter(function (c) { return acceptable(c) && releasedOrUnknown(c); })
        .sort(function (a, b) { return (b.votes || 0) - (a.votes || 0); }).slice(0, n + 4);
      var out = [];
      state.busy.total = 3 + chosen.length; emit();
      return pool(chosen, function (c) {
        return TM().details(c.tmdb.media, c.tmdb.id, o).then(function (full) {
          tick(ctl);
          if (out.length >= n || !acceptable(full)) return;
          full.statut = 'candidat'; full.source = 'tmdb'; full.aNoter = true;
          full.note = null; full.etoiles = null; full.raisons = []; full.ajoute = full.maj = Date.now();
          out.push(full);
          return writeDoc(full.id, full);
        }, function (e) { if (e && (e.code === 'bad_token' || e.code === 'abort')) throw e; tick(ctl); });
      }, ctl).then(function () { return out; });
    }).then(function (r) { finish(ctl); return r; }, function (e) { finish(ctl); throw e; });
  }

  /* ---------- recherche TMDB et identification ---------- */
  function search(query) {
    query = String(query || '').trim();
    if (!query) return Promise.resolve([]);
    var ctl = beginLight();
    return TM().search(query, { signal: ctl.signal }).then(function (list) {
      list = list.filter(function (c) { return c.annee; }).slice(0, 8);
      list.forEach(function (c) { var k = findKnown(c); if (k) { c.connu = true; c.connuId = k.id; } });
      finish(ctl); return list;
    }, function (e) { finish(ctl); throw e; });
  }
  function toFull(light) {
    var k = findKnown(light);
    if (k) return Promise.resolve(k);
    var ctl = beginLight();
    return TM().details(light.tmdb.media, light.tmdb.id, { signal: ctl.signal }).then(function (full) {
      finish(ctl);
      var k2 = findKnown(full);
      if (k2) return k2;
      full.statut = 'candidat'; full.source = 'recherche'; full.note = null; full.etoiles = null; full.raisons = [];
      full.ajoute = full.maj = Date.now();
      return full;
    }, function (e) { finish(ctl); throw e; });
  }
  function identify(q) {
    if (q && typeof q === 'object') return q.tmdb && q.tmdb.id ? toFull(q) : Promise.resolve(null);
    q = String(q || '').trim();
    if (!q) return Promise.resolve(null);
    var nq = norm(q);
    var exact = searchLocal(q).filter(function (t) { return norm(t.titre) === nq || norm(t.original) === nq; })[0];
    if (exact) return Promise.resolve(exact);
    var ctl = beginLight();
    return TM().search(q, { signal: ctl.signal }).then(function (list) {
      finish(ctl);
      var first = list.filter(function (c) { return c.annee; })[0];
      return first ? toFull(first) : null;
    }, function (e) { finish(ctl); throw e; });
  }

  /* ---------- export, import, téléchargement ---------- */
  function exportJSON() {
    recompute();
    var reglages = Object.assign({}, state.settings); delete reglages.token;
    return JSON.stringify({ app: 'flair', v: 1, exporte: new Date().toISOString(), reglages: reglages, titres: allMerged.filter(function (t) { return t.statut !== 'retire'; }) }, null, 2);
  }
  var USER_FIELDS = ['statut', 'note', 'etoiles', 'raisons', 'prev', 'aNoter', 't'];
  function importJSON(s) {
    return new Promise(function (resolve, reject) {
      var d;
      try { d = JSON.parse(s); } catch (e) { return reject(err('invalid_json', 'JSON illisible')); }
      if (!d || d.app !== 'flair' || !Array.isArray(d.titres)) return reject(err('invalid_json', 'Fichier Flair non reconnu'));
      var ajoutes = 0, maj = 0, jobs = [];
      d.titres.forEach(function (o) {
        if (!o || typeof o !== 'object' || !o.titre || !o.annee) return;
        var known = findKnown(o);
        if (known) {
          var patch = {};
          USER_FIELDS.forEach(function (k) { if (o[k] !== undefined) patch[k] = o[k]; });
          if (patch.statut && STATUTS.indexOf(patch.statut) < 0) delete patch.statut;
          if (o.tmdb && !(known.tmdb && known.tmdb.id)) LINK_FIELDS.forEach(function (k) { if (o[k] !== undefined) patch[k] = o[k]; });
          jobs.push(patchTitle(known.id, patch)); maj++;
        } else {
          var t = Object.assign({}, o);
          t.id = o.id || mkId(o);
          if (STATUTS.indexOf(t.statut) < 0) t.statut = 'candidat';
          if (!t.source) t.source = 'import';
          t.ajoute = t.ajoute || Date.now();
          jobs.push(saveTitle(t)); ajoutes++;
        }
      });
      if (d.reglages && typeof d.reglages === 'object') {
        jobs.push(saveSettings({ plateformes: Array.isArray(d.reglages.plateformes) ? d.reglages.plateformes : undefined, strict: typeof d.reglages.strict === 'boolean' ? d.reglages.strict : undefined }));
      }
      Promise.all(jobs).then(function () { resolve({ ajoutes: ajoutes, maj: maj }); }, reject);
    });
  }
  function download(filename, text) {
    try {
      var blob = new Blob([text], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = filename; a.style.display = 'none';
      document.body.appendChild(a); a.click();
      setTimeout(function () { try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) { /* rien */ } }, 1000);
      return Promise.resolve();
    } catch (e) { return Promise.reject(err('unavailable', 'Téléchargement indisponible')); }
  }

  /* ---------- initialisation ---------- */
  function init(onChange) {
    onChangeCb = onChange;
    if (inited) { emit(); return; }
    inited = true;
    dbDocs = lsGet(LS_T) || {};
    rawSettings = lsGet(LS_R) || {};
    // v2 : Aubin a Netflix, Disney+ et Prime Video, et accède à tous les catalogues. On l'ajoute une fois à ses réglages existants.
    if (rawSettings.v !== 2) {
      var had = Array.isArray(rawSettings.plateformes) ? rawSettings.plateformes : [];
      ['Netflix', 'Disney+', 'Prime Video'].forEach(function (x) { if (had.indexOf(x) < 0) had.push(x); });
      rawSettings = Object.assign({}, rawSettings, { plateformes: had, toutAcces: true, v: 2 });
      lsSet(LS_R, rawSettings);
    }
    recompute();
    var tok = rawSettings.token || '';
    if (tok) {
      TM().setToken(tok); state.sampleState = 'on';
      // reprise d'une liaison interrompue
      var linked = 0;
      allMerged.forEach(function (t) { if (t.tmdb || t.tmdbIntrouvable) linked++; });
      if (allMerged.some(function (t) { return t.source === 'seed' && !t.tmdb && !t.tmdbIntrouvable; })) {
        setTimeout(function () { linkSeed().then(null, function () { /* état dans busy */ }); }, 0);
      }
    } else state.sampleState = 'off';
    state.link = { done: 0, total: (F.SEED || []).length, errors: 0 };
    state.link.done = allMerged.filter(function (t) { return t.source === 'seed' && (t.tmdb || t.tmdbIntrouvable); }).length;
    emit();
  }

  F.data = {
    state: state, init: init, setToken: setToken, linkSeed: linkSeed,
    saveTitle: saveTitle, patchTitle: patchTitle, removeTitle: removeTitle,
    saveSettings: saveSettings, findKnown: findKnown, searchLocal: searchLocal,
    claude: { discover: discover, search: search, identify: identify, toRate: toRate, cancel: cancel },
    exportJSON: exportJSON, importJSON: importJSON, download: download
  };
})();
