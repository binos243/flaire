/* Flair v3, données : persistance par compte (Supabase via Flair.cloud), cache localStorage par compte, fusion avec SEED
   (uniquement pour le compte d'Aubin, reglages.seed === true), questionnaire, couple, génération de candidats, import et export.
   Même forme que la version Claude (Flair.data, sous-espace "claude" conservé), la source des titres est l'API TMDB via le relais. */
(function () {
  'use strict';
  var F = window.Flair = window.Flair || {};
  var E = function () { return F.engine; };
  var TM = function () { return F.tmdb; };
  var CL = function () { return F.cloud; };

  var LS_T = 'flair:v1:titres', LS_R = 'flair:v1:reglages';   // ancienne version (import seulement)
  var STATUTS = ['vu', 'abandon', 'a_voir', 'refuse', 'passe', 'deja_vu', 'candidat', 'retire', 'je_regarde', 'pas_pour_moi'];
  var DAY = 86400000;
  var DEFAULTS = { plateformes: [], strict: true, toutAcces: true, epoque: 2010 };

  var state = {
    dbState: 'off', sampleState: 'off', titles: [], settings: Object.assign({}, DEFAULTS), busy: null,
    link: { done: 0, total: 0, errors: 0 }, error: null,
    compte: { etat: 'chargement', email: null, prenom: null, userId: null },
    profil: null, besoinQuestionnaire: false, partenaire: null, importLocal: null
  };
  var dbDocs = {}, partnerRaw = null, inflight = {};
  var onChangeCb = null, timer = null, inited = false, loadSeq = 0;
  var abortCtl = null;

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
  /* Audit 2.9 : sans lettre latine ni chiffre dans le titre, l'identifiant TMDB (jamais « -2021 »). */
  function mkId(t) {
    var base = norm(t.original || t.titre).replace(/ /g, '-').slice(0, 60);
    if (!base && t.tmdb && t.tmdb.id) return 'tmdb-' + (t.tmdb.media || 'x') + '-' + t.tmdb.id;
    if (!base) base = norm(t.titre).replace(/ /g, '-').slice(0, 60);
    return base + '-' + t.annee;
  }
  function err(code, msg) { var e = new Error(msg || code); e.code = code; return e; }

  function emit() {
    if (timer) return;
    timer = setTimeout(function () {
      timer = null;
      recompute();
      if (onChangeCb) { try { onChangeCb(state); } catch (e) { if (window.console) console.error(e); } }
    }, 30);
  }

  /* ---------- fusion ---------- */
  function isSeed(profil) { return !!(profil && profil.reglages && profil.reglages.seed === true); }
  /* Un titre classé seulement par mots-clés prend l'ADN étiqueté par Claude (adn.js) quand il existe ; rien n'est écrit. */
  function avecAdn(t) {
    var a = t && t.tInf && t.tmdb && F.ADN && F.ADN[t.tmdb.media + ':' + t.tmdb.id];
    return a && a.t ? Object.assign({}, t, { t: Object.assign({}, a.t), tInf: false, tCat: true, enfant: a.enfant ? 1 : 0 }) : t;
  }
  function mergeDocs(seedOn, docs) {
    var out = {};
    if (seedOn) (F.SEED || []).forEach(function (s) { out[s.id] = Object.assign({}, s); });
    Object.keys(docs).forEach(function (id) { out[id] = Object.assign({}, out[id] || {}, docs[id]); out[id].id = id; });
    return Object.keys(out).map(function (id) { return out[id]; });
  }
  var allMerged = [];
  function recompute() {
    allMerged = mergeDocs(isSeed(state.profil), dbDocs).map(avecAdn);
    state.titles = allMerged.filter(function (t) { return t.statut !== 'retire'; });
    var r = Object.assign({}, state.profil && state.profil.reglages || {});
    state.settings = Object.assign({}, DEFAULTS, r);
    if (!Array.isArray(state.settings.plateformes)) state.settings.plateformes = [];
  }
  function currentById(id) {
    recompute();
    for (var i = 0; i < allMerged.length; i++) if (allMerged[i].id === id) return allMerged[i];
    return null;
  }
  function modele() {
    if (isSeed(state.profil)) return { priors: null, grid: [1] };
    return { priors: E().priorsFromQuestionnaire(state.profil && state.profil.questionnaire, state.population), grid: [1, 0.7, 0.5] };
  }
  /* Apprentissage collectif : à la connexion, on récupère le signal des autres testeurs et leur point de départ commun ;
     quand ses propres notes changent, on partage ses poids appris (jamais ses notes) pour aider les nouveaux venus. */
  var collectifAt = 0, exportTimer = null, exportN = -1;
  function chargerCollectif(force) {
    if (!force && Date.now() - collectifAt < 10 * 60 * 1000) return Promise.resolve();
    var c = CL().client; collectifAt = Date.now();
    return Promise.all([c.rpc('signal_collectif'), c.rpc('prior_population')]).then(function (r) {
      var map = {};
      ((r[0] && r[0].data) || []).forEach(function (x) { map[x.cle] = { n: x.n, ecart: x.ecart == null ? 0 : +x.ecart, cf: x.cf == null ? null : +x.cf, poids: +x.poids || 0 }; });
      E().setCollectif(map);
      state.population = (r[1] && r[1].data) || null;
      state.collectif = { titres: Object.keys(map).length, testeurs: state.population ? state.population.n : 0 };
      emit();
    }, function () { /* hors ligne : on garde le modèle personnel seul */ });
  }
  function exporterModeleBientot() {
    clearTimeout(exportTimer);
    exportTimer = setTimeout(function () {
      try {
        if (state.compte.etat !== 'connecte' || !state.compte.userId) return;
        var m0 = modele(), m = E().train(state.titles, 1, m0.priors);
        if (m.n < 10 || m.n === exportN) return;
        exportN = m.n;
        CL().client.from('profils').update({ modele: E().exportModele(m) }).eq('user_id', state.compte.userId).then(function () {}, function () {});
      } catch (e) { /* sans gravité */ }
    }, 5000);
  }
  function buildPartner() {
    if (!partnerRaw) { state.partenaire = null; return; }
    var seedOn = isSeed(partnerRaw), titles = mergeDocs(seedOn, partnerRaw.docs).filter(function (t) { return t.statut !== 'retire'; });
    var priors = seedOn ? null : E().priorsFromQuestionnaire(partnerRaw.questionnaire), grid = seedOn ? [1] : [1, 0.7, 0.5], alpha = 1;
    try { var ev = E().evaluate(titles, { priors: priors, grid: grid }); if (ev && ev.alpha != null) alpha = ev.alpha; } catch (e) { /* alpha par défaut */ }
    state.partenaire = { userId: partnerRaw.userId, prenom: partnerRaw.prenom, titles: titles, priors: priors, alpha: alpha, grid: grid, reglages: partnerRaw.reglages || {}, questionnaire: partnerRaw.questionnaire || null };
  }

  /* ---------- localStorage (cache par compte) ---------- */
  function lsGet(k) { try { var v = window.localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function cacheKey(suffix) { return 'flair:v3:' + state.compte.userId + ':' + suffix; }
  var pendingWrites = {}, flushTimer = null;
  function lsSet(k, v) {
    pendingWrites[k] = v;
    if (!flushTimer) flushTimer = setTimeout(flush, 0);
  }
  function flush() {
    flushTimer = null;
    var w = pendingWrites; pendingWrites = {};
    Object.keys(w).forEach(function (k) {
      try { window.localStorage.setItem(k, JSON.stringify(w[k])); }
      catch (e) { if (window.console) console.warn('Seriiz : stockage local plein ou interdit'); }
    });
  }
  function saveCache() { if (state.compte.userId) lsSet(cacheKey('titres'), dbDocs); }

  /* ---------- écriture (optimiste, via le cloud) ---------- */
  function shrink(t) {
    var o = Object.assign({}, t);
    ['titre', 'original'].forEach(function (k) { if (typeof o[k] === 'string') o[k] = str(o[k], 140); });
    if (typeof o.resume === 'string') o.resume = str(o.resume, 600);
    if (typeof o.pitch === 'string') o.pitch = str(o.pitch, 240);
    if (Array.isArray(o.tags)) o.tags = o.tags.slice(0, 6).map(function (x) { return str(x, 60); });
    if (Array.isArray(o.kw)) o.kw = o.kw.slice(0, 30);
    return clean(o);
  }
  function track(id, p) {
    inflight[id] = (inflight[id] || 0) + 1;
    var done = function () { if (--inflight[id] <= 0) delete inflight[id]; };
    return p.then(function (r) { done(); if (state.error === 'sauvegarde') { state.error = null; emit(); } return r; }, function (e) {
      done(); state.error = 'sauvegarde'; emit(); if (window.console) console.warn('Seriiz : sauvegarde échouée', e && e.code); return null;
    });
  }
  function writeDoc(id, doc) {
    if (state.compte.etat !== 'connecte') return Promise.reject(err('non_connecte', 'Non connecté'));
    doc = shrink(doc);
    dbDocs[id] = doc; recompute();   // état à jour tout de suite
    emit(); saveCache();
    return track(id, CL().ecrire(doc)).then(function () { return doc; });
  }
  function saveTitle(t) {
    if (!t || !t.id) return Promise.reject(err('invalid', 'titre sans id'));
    exporterModeleBientot();
    return writeDoc(t.id, Object.assign({}, t, { maj: Date.now() })).then(function (d) { apresNote(d); return d; });
  }
  function patchTitle(id, patch) {
    exporterModeleBientot();
    var cur = currentById(id);
    if (!cur) return Promise.reject(err('not_found', 'titre inconnu : ' + id));
    return writeDoc(id, Object.assign({}, cur, patch, { id: id, maj: Date.now() })).then(function (d) { apresNote(d); return d; });
  }
  function removeTitle(id) {
    if (isSeed(state.profil) && (F.SEED || []).some(function (s) { return s.id === id; })) {
      return writeDoc(id, { id: id, statut: 'retire', maj: Date.now() });   // pierre tombale
    }
    if (state.compte.etat !== 'connecte') return Promise.reject(err('non_connecte', 'Non connecté'));
    delete dbDocs[id]; recompute(); emit(); saveCache();
    return track(id, CL().supprimer(id)).then(function () { return true; });
  }
  function saveProfil(patch) {
    return CL().majProfil(patch).then(function (row) {
      if (row) { state.profil = row; saveProfilCache(); }
      recompute(); emit();
      if (state.error === 'sauvegarde') state.error = null;
      return row;
    }, function (e) { state.error = 'sauvegarde'; emit(); throw e; });
  }
  function saveProfilCache() { if (state.compte.userId) lsSet(cacheKey('profil'), state.profil); }
  function saveSettings(patch) {
    var cur = Object.assign({}, state.profil && state.profil.reglages || {});
    var next = clean(Object.assign({}, cur, clean(patch || {}))); delete next.token;
    state.profil = Object.assign({}, state.profil, { reglages: next });   // optimiste
    recompute(); emit();
    return saveProfil({ reglages: next }).then(function () { return state.settings; }, function () { return state.settings; });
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
        if (e && (e.code === 'non_connecte' || e.code === 'abort')) fatal = fatal || e;
      }).then(worker);
    }
    var ws = [worker(), worker(), worker(), worker()];
    return Promise.all(ws).then(function () { if (fatal) throw fatal; });
  }

  var LINK_FIELDS = ['tmdb', 'poster', 'kw', 'genreIds', 'sortie', 'lien', 'fournisseurs', 'plateformes', 'duree', 'saisons', 'episodes', 'statut_prod', 'resume', 'createurs', 'acteurs', 'vote', 'votes'];


  /* ---------- liaison de SEED : inutile, SEED est déjà relié (library.js) ---------- */
  function linkSeed() { return Promise.resolve(state.link); }
  function setToken() { return Promise.resolve(); }   // compatibilité : le relais utilise la session

  /* ---------- compte ---------- */
  function resetAccount() {
    cancel();
    dbDocs = {}; partnerRaw = null; inflight = {};
    state.profil = null; state.titles = []; allMerged = []; state.partenaire = null;
    state.besoinQuestionnaire = false; state.importLocal = null; state.sampleState = 'off'; state.busy = null; state.error = null;
    state.compte = { etat: 'deconnecte', email: null, prenom: null, userId: null };
    state.settings = Object.assign({}, DEFAULTS);
  }
  function localV1() {
    var t = lsGet(LS_T), r = lsGet(LS_R);
    if (!t && !r) return null;
    var docs = t && typeof t === 'object' ? t : {};
    var n = Object.keys(docs).filter(function (id) { return docs[id] && docs[id].statut !== 'retire'; }).length;
    return { n: n || (F.SEED || []).length, titres: docs, reglages: r || {} };
  }
  function loadPartner() {
    return CL().partenaire().then(function (p) {
      if (!p) { partnerRaw = null; buildPartner(); return null; }
      return CL().titres(p.user_id).then(function (list) {
        var docs = {}; list.forEach(function (d) { docs[d.id] = d; });
        partnerRaw = { userId: p.user_id, prenom: p.prenom, reglages: p.reglages || {}, questionnaire: p.questionnaire || null, docs: docs };
        buildPartner(); return state.partenaire;
      });
    }).then(null, function () { /* le couple est facultatif : on garde l'état précédent */ return state.partenaire; });
  }
  function mergeServer(list) {
    var fresh = {};
    list.forEach(function (d) { fresh[d.id] = d; });
    Object.keys(dbDocs).forEach(function (id) {   // écritures locales en cours ou plus récentes : on les garde
      if (inflight[id] || (fresh[id] && (dbDocs[id].maj || 0) > (fresh[id].maj || 0))) fresh[id] = dbDocs[id];
    });
    dbDocs = fresh;
  }
  function loadAccount(session) {
    var seq = ++loadSeq, user = session.user || {};
    state.compte = { etat: 'chargement', email: user.email || null, prenom: (user.user_metadata && user.user_metadata.prenom) || null, userId: user.id, anonyme: user.is_anonymous === true };
    dbDocs = lsGet(cacheKey('titres')) || {};
    var cp = lsGet(cacheKey('profil'));
    if (cp) { state.profil = cp; state.compte.prenom = cp.prenom || state.compte.prenom; state.compte.etat = 'connecte'; state.sampleState = 'on'; }
    recompute(); emit();
    return Promise.all([CL().profil(), CL().titres()]).then(function (r) {
      if (seq !== loadSeq) return state.compte;
      var profil = r[0];
      if (!profil) throw err('profil', 'Profil introuvable');
      state.profil = profil; saveProfilCache();
      mergeServer(r[1]); saveCache();
      state.compte.prenom = profil.prenom || state.compte.prenom;
      state.compte.etat = 'connecte'; state.sampleState = 'on'; state.dbState = 'on';
      state.importLocal = null; state.besoinQuestionnaire = false;
      if (profil.questionnaire == null && !fromAuth) {
        var loc = localV1();
        if (loc) state.importLocal = { n: loc.n }; else state.besoinQuestionnaire = true;
      }
      recompute(); emit();
      chargerCollectif(true); exporterModeleBientot();
      return loadPartner();
    }).then(function () { if (seq === loadSeq) emit(); return state.compte; }, function (e) {
      if (seq !== loadSeq) return state.compte;
      if (state.compte.etat !== 'connecte') {   // pas de cache utilisable : retour à l'accueil
        state.error = e && e.code === 'reseau' ? 'reseau' : 'chargement';
        var uid = state.compte.userId; resetAccount(); state.compte.userId = null; void uid;
      } else state.error = 'reseau';
      emit(); throw e;
    });
  }
  var fromAuth = false;
  function demoLu() { var o = lsGet('flair:demo'); return o && Array.isArray(o.picks) && o.picks.length ? o : null; }
  function connecter(email, password) {
    return CL().connecter(email, password).then(function (s) { fromAuth = !!demoLu(); return loadAccount(s); }).then(function (c) {
      var o = fromAuth ? demoLu() : null;
      if (!o) { fromAuth = false; return c; }
      return depuisDemo(o).then(null, function () { if (state.profil && state.profil.questionnaire == null) { state.besoinQuestionnaire = true; emit(); } }).then(function () { fromAuth = false; return c; });
    }, function (e) { fromAuth = false; throw e; });
  }
  /* Démo sans compte : les coups de cœur ({picks: [id]}) deviennent des titres notés 4, les « à voir » des titres à voir.
     Un profil sans questionnaire reçoit un questionnaire de type « demo » : l'écran du questionnaire est sauté. */
  function depuisDemo(o) {
    o = o || {};
    var pool = F.demoPool ? F.demoPool() : [], by = {}, now = Date.now(), jobs = [], seen = {}, n = 0;
    pool.forEach(function (t) { by[t.id] = t; });
    var first = (state.profil && state.profil.questionnaire == null)
      ? saveProfil({ questionnaire: { type: 'demo', date: now }, reglages: Object.assign({}, DEFAULTS) }) : Promise.resolve();
    return first.then(function () {
      (o.picks || []).forEach(function (id, i) {
        var t = by[id]; if (!t || seen[id]) return; seen[id] = 1;
        var cur = currentById(id); if (cur && cur.statut === 'vu') return;
        n++; jobs.push(saveTitle(Object.assign({}, t, { statut: 'vu', etoiles: 4, source: 'demo', ajoute: now - i })));
      });
      (o.aVoir || []).forEach(function (id, i) {
        var t = by[id]; if (!t || seen[id]) return; seen[id] = 1;
        var cur = currentById(id); if (cur && cur.statut && cur.statut !== 'candidat') return;
        n++; jobs.push(saveTitle(Object.assign({}, t, { statut: 'a_voir', source: 'demo', ajoute: now - 100 - i })));
      });
      return Promise.all(jobs);
    }).then(function () {
      state.besoinQuestionnaire = false; state.importLocal = null; state.demoDone = Math.max(1, n);
      try { window.localStorage.removeItem('flair:demo'); } catch (e) { /* rien */ }
      recompute(); emit();
      return { ecrits: n };
    });
  }
  function deconnecter() {
    loadSeq++;
    return CL().deconnecter().then(function () { resetAccount(); emit(); return true; });
  }
  function refresh() {
    if (state.compte.etat !== 'connecte') return Promise.resolve(false);
    return Promise.all([CL().profil(), CL().titres()]).then(function (r) {
      if (r[0]) { state.profil = r[0]; saveProfilCache(); }
      mergeServer(r[1]); saveCache(); recompute(); emit();
      chargerCollectif();
      return loadPartner();
    }).then(function () { emit(); return true; });
  }

  /* ---------- reprise de l'ancienne version, profil de départ, questionnaire ---------- */
  function finirOnboarding() { state.importLocal = null; state.besoinQuestionnaire = false; recompute(); emit(); }
  function refuserImport() { state.importLocal = null; state.besoinQuestionnaire = true; emit(); }
  function recommencerQuestionnaire() { state.besoinQuestionnaire = true; emit(); }
  function importerLocal() {
    var loc = localV1();
    if (!loc) return Promise.reject(err('vide', 'Rien à reprendre'));
    var ids = Object.keys(loc.titres).filter(function (id) { return loc.titres[id] && typeof loc.titres[id] === 'object'; });
    var r = loc.reglages || {};
    var reglages = { seed: true, plateformes: Array.isArray(r.plateformes) ? r.plateformes : [], toutAcces: r.toutAcces !== false, strict: r.strict !== false };
    var i = 0, failed = 0;
    state.busy = { kind: 'import', since: Date.now(), done: 0, total: ids.length }; emit();
    function worker() {
      if (i >= ids.length) return Promise.resolve();
      var id = ids[i++], doc = shrink(Object.assign({}, loc.titres[id], { id: id }));
      dbDocs[id] = doc;
      return CL().ecrire(doc).then(null, function () { failed++; }).then(function () { state.busy.done++; emit(); return worker(); });
    }
    return Promise.all([worker(), worker(), worker(), worker()]).then(function () {
      state.busy = null; saveCache();
      if (failed) { state.error = 'sauvegarde'; emit(); throw err('sauvegarde', failed + ' titres non envoyés'); }
      return saveProfil({ reglages: reglages, questionnaire: { type: 'import', date: new Date().toISOString() } });
    }).then(function () { finirOnboarding(); return { n: ids.length }; }, function (e) { state.busy = null; emit(); throw e; });
  }
  function profilDepart() {
    var r = state.profil && state.profil.reglages || {};
    var reglages = { seed: true, plateformes: Array.isArray(r.plateformes) ? r.plateformes : [], toutAcces: r.toutAcces !== false, strict: r.strict !== false };
    return saveProfil({ reglages: reglages, questionnaire: { type: 'seed', date: new Date().toISOString() } }).then(function () { finirOnboarding(); return state.profil; });
  }
  function terminerQuestionnaire(o) {
    o = o || {};
    var now = Date.now();
    var questionnaire = { type: 'questionnaire', reponses: o.reponses || {}, format: o.format || 'les deux', date: new Date().toISOString() };
    var reglages = { plateformes: Array.isArray(o.plateformes) ? o.plateformes : [], toutAcces: o.toutAcces !== false, strict: true };
    var notes = (o.notes || []).filter(function (n) { return n && n.id && n.statut !== 'passe' && n.etoiles; });
    return saveProfil({ questionnaire: questionnaire, reglages: reglages }).then(function () {
      var jobs = [];
      notes.forEach(function (n, i) {
        var t = F.libraryTitle ? F.libraryTitle(n.id) : null;
        if (!t) return;
        t = Object.assign(t, { statut: 'vu', etoiles: n.etoiles, source: 'questionnaire', ajoute: now - i, maj: now });
        jobs.push(writeDoc(t.id, t));
      });
      return Promise.all(jobs);
    }).then(function (r) { finirOnboarding(); return { ecrits: r.length }; });
  }

  /* ---------- couple ---------- */
  function lier(code) {
    return CL().lier(code).then(function (prenom) { return loadPartner().then(function () { emit(); return prenom; }); });
  }
  function delier() {
    return CL().delier().then(function () { partnerRaw = null; buildPartner(); emit(); return true; });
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
  function lovedSources(max) {
    recompute();
    return state.titles.filter(function (t) {
      return t.tmdb && t.tmdb.id && t.statut === 'vu' && ((typeof t.note === 'number' && t.note >= 8) || t.etoiles === 4);
    }).sort(function (a, b) { return (b.ajoute || b.maj || 0) - (a.ajoute || a.maj || 0); }).slice(0, max || 20);
  }
  /* Fraîcheur (18/12/2026, retour d'Aubin : « il ne cherche pas de nouveaux titres ») : chaque jour, d'autres titres
     adorés servent de point de départ et d'autres pages des listes TMDB sont lues ; seuls les titres bien reçus entrent. */
  function jourNum() { return Math.floor(Date.now() / DAY); }
  function sourcesDuJour() {
    var tous = lovedSources(1000);
    if (tous.length <= 16) return tous;
    var recents = tous.slice(0, 6), reste = tous.slice(6), dep = (jourNum() * 10) % reste.length;
    return recents.concat(reste.slice(dep, dep + 10), reste.slice(0, Math.max(0, dep + 10 - reste.length)));
  }
  function assezBon(c) {
    var recent = !!c.sortie && c.sortie >= iso(Date.now() - 365 * DAY);
    return (c.vote || 0) >= 6.6 && (c.votes || 0) >= (recent ? 30 : 300);
  }
  function srcScore(t) {
    var g = E().target(t);
    return g ? g.y : (t.note || 9);
  }
  function candKey(c) { return c.tmdb.media + ':' + c.tmdb.id; }
  function releasedOrUnknown(c) { return !c.sortie || c.sortie <= iso(Date.now()); }
  function minYear() { var e = state.settings && state.settings.epoque; return e == null ? 2010 : +e || 0; }
  function depuis(m, p) { var y = minYear(); if (y) p[m === 'tv' ? 'first_air_date.gte' : 'primary_release_date.gte'] = y + '-01-01'; return p; }
  function acceptable(c) {
    if (!c || !c.tmdb || !c.annee) return false;
    if (minYear() && +c.annee < minYear()) return false;   // époque choisie dans Profil (contemporain par défaut)
    if (F.traits.excluded(c.genreIds || [])) return false;
    return !findKnown(c);
  }

  function discover(o) {
    o = o || {};
    var n = o.n || 40, focus = focusKey(o.focus);
    var media = o.type === 'film' ? ['movie'] : o.type === 'serie' ? ['tv'] : ['movie', 'tv'];
    var sources = sourcesDuJour(), pageJour = function (k) { return 1 + (jourNum() % k); };
    var now = Date.now(), since = iso(now - 120 * DAY);
    var jobs = [];   // { kind: 'cf'|'pool', run: fn -> Promise<light[]> }
    var ctl;
    var opt = function () { return { signal: ctl.signal, decouverte: true }; };

    sources.forEach(function (s) {
      jobs.push({ kind: 'cf', y: srcScore(s), run: function () { return TM().recommendations(s.tmdb.media, s.tmdb.id, Object.assign(opt(), { page: pageJour(2) })); } });
    });
    function kwDiscover(m, key, ids) {
      var p = { 'vote_count.gte': 1000, sort_by: 'vote_average.desc', with_keywords: ids.join('|'), without_genres: NO_GENRES[m], watch_region: 'FR', page: pageJour(3) };
      return TM().discover(m, depuis(m, p), opt());
    }
    function engineJob(key, m) {
      return { kind: 'pool', run: function () {
        return TM().keywordIds(ENGINES[key], opt()).then(function (ids) { return ids.length ? kwDiscover(m, key, ids) : []; });
      } };
    }
    function newJob(m) {
      return { kind: 'pool', run: function () {
        var p = { watch_region: 'FR', with_watch_monetization_types: 'flatrate', sort_by: 'popularity.desc', 'vote_count.gte': 30, 'vote_average.gte': 6.6, without_genres: NO_GENRES[m], page: pageJour(2) };
        p[m === 'tv' ? 'first_air_date.gte' : 'primary_release_date.gte'] = since;
        return TM().discover(m, p, opt());
      } };
    }
    function comedyJob(m) {
      return { kind: 'pool', run: function () {
        return TM().keywordIds(['satire', 'parody'], opt()).then(function (ids) {
          var p = { with_genres: 35, 'vote_count.gte': 1000, sort_by: 'vote_average.desc', without_genres: NO_GENRES[m], watch_region: 'FR', page: pageJour(3) };
          if (ids.length) p.without_keywords = ids.join(',');
          return TM().discover(m, depuis(m, p), opt());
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
        if (e && (e.code === 'non_connecte' || e.code === 'abort')) throw e;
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
        return acceptable(c) && releasedOrUnknown(c) && assezBon(c);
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
      if (!chosen.length && failed && failed === jobs.length) throw err('network', 'Service des titres injoignable');
      return pool(chosen, function (k) {
        if (out.length >= n) return null;
        var c = byKey[k];
        return TM().details(c.tmdb.media, c.tmdb.id, { signal: ctl.signal, decouverte: true }).then(function (full) {
          tick(ctl);
          if (out.length >= n || !acceptable(full) || !releasedOrUnknown(full)) return;
          var cf = max > 0 ? Math.max(0, Math.min(1, (cfRaw[k] || 0) / max)) : 0;
          full.cf = cf; full.statut = 'candidat'; full.source = 'tmdb';
          full.note = null; full.etoiles = null; full.raisons = []; full.ajoute = full.maj = Date.now();
          out.push(full);
          return writeDoc(full.id, full);
        }, function (e) { if (e && (e.code === 'non_connecte' || e.code === 'abort')) throw e; tick(ctl); });
      }, ctl).then(function () { return out; });
    }).then(function (r) { finish(ctl); return r; }, function (e) { finish(ctl); throw e; });
  }

  /* File « Noter » : d'abord des titres connus dont l'ADN a été étiqueté par Claude (bibliothèque et catalogue).
     Constat sur les vraies notes d'Aubin : les titres populaires à l'ADN deviné par mots-clés étaient prédits à 66 % seulement. */
  function libraryPool() {
    var seedAcc = !!(state.profil && state.profil.reglages && state.profil.reglages.seed), out = [];
    (seedAcc ? [] : (F.SEED || [])).concat(F.EXTRA || []).forEach(function (s) {
      var t = F.libraryTitle ? F.libraryTitle(s.id) : null; if (t && t.tmdb && t.t) out.push(t);
    });
    var CAT = F.CATALOG || {};
    Object.keys(CAT).forEach(function (k) {
      var c = CAT[k]; if (!c || !c.t || (c.votes || 0) < 1500) return;
      out.push({ id: 'cat-' + k, tmdb: { id: +k.split(':')[1], media: c.media }, titre: c.titre, original: c.original, annee: c.annee, type: c.type, t: c.t, votes: c.votes || 0, genreIds: c.genreIds || [] });
    });
    return out.filter(function (c) { return acceptable(c); });
  }
  function toRate(n) {
    n = n || 12;
    var ctl = begin('toRate', n + 3);
    var o = { signal: ctl.signal }, byKey = {};
    var lib = libraryPool().map(function (c) { return { c: c, r: Math.log(10 + (c.votes || 0)) * (0.5 + Math.random()) }; })
      .sort(function (a, b) { return b.r - a.r; }).map(function (x) { return x.c; });
    lib.forEach(function (c) { var k = candKey(c); if (!byKey[k]) byKey[k] = c; });
    var page = 1 + Math.floor(Math.random() * 3);
    // Repli seulement si la bibliothèque est épuisée : titres populaires, ADN déduit des mots-clés.
    var jobs = lib.length >= n + 4 ? [] : [
      function () { return TM().discover('movie', depuis('movie', { sort_by: 'vote_count.desc', 'vote_average.gte': 7, 'vote_count.gte': 3000, without_genres: NO_GENRES.movie, page: page }), o); },
      function () { return TM().discover('tv', depuis('tv', { sort_by: 'vote_count.desc', 'vote_average.gte': 7, 'vote_count.gte': 1500, without_genres: NO_GENRES.tv, page: page }), o); }
    ];
    function add(list) { list.forEach(function (c) { if (!byKey[candKey(c)]) byKey[candKey(c)] = c; }); }
    return Promise.all(jobs.map(function (j) { return j().then(function (l) { tick(ctl); add(l); }, function (e) { if (e && (e.code === 'non_connecte' || e.code === 'abort')) throw e; tick(ctl); }); })).then(function () {
      guard(ctl);
      var keys = Object.keys(byKey), libKeys = {};
      lib.forEach(function (c) { libKeys[candKey(c)] = 1; });
      var chosen = keys.map(function (k) { return byKey[k]; }).filter(function (c) { return acceptable(c) && releasedOrUnknown(c); })
        .sort(function (a, b) { return (libKeys[candKey(b)] || 0) - (libKeys[candKey(a)] || 0); }).slice(0, n + 4);
      var out = [];
      state.busy.total = jobs.length + chosen.length; emit();
      return pool(chosen, function (c) {
        return TM().details(c.tmdb.media, c.tmdb.id, o).then(function (full) {
          tick(ctl);
          if (out.length >= n || !acceptable(full)) return;
          if (c.t) { full.t = Object.assign({}, c.t); full.tInf = false; full.tCat = true; } // ADN étiqueté par Claude
          full.statut = 'candidat'; full.source = 'tmdb'; full.aNoter = true;
          full.note = null; full.etoiles = null; full.raisons = []; full.ajoute = full.maj = Date.now();
          out.push(full);
          return writeDoc(full.id, full);
        }, function (e) { if (e && (e.code === 'non_connecte' || e.code === 'abort')) throw e; tick(ctl); });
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
      if (!d || d.app !== 'flair' || !Array.isArray(d.titres)) return reject(err('invalid_json', 'Fichier Seriiz non reconnu'));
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
    CL().onAuth(function (s) {
      if (!s && state.compte.etat === 'connecte') { loadSeq++; resetAccount(); emit(); }
    });
    state.link = { done: (F.SEED || []).length, total: (F.SEED || []).length, errors: 0 };
    CL().session().then(function (s) {
      if (!s) { resetAccount(); emit(); return; }
      return loadAccount(s).then(null, function () { /* l'état dit déjà ce qui s'est passé */ });
    });
    emit();
  }

  /* ---------- voisins TMDB (« ceux qui ont aimé X ont aimé Y ») ---------- */
  /* Pour chaque titre noté (adorés d'abord), puis chaque candidat : les 40 titres que TMDB recommande à partir de lui,
     écrits dans t.voisins (clés « media:id », dans l'ordre TMDB). 4 appels en parallèle, jamais pendant une découverte
     (les appels comptent dans le plafond de la découverte). Une erreur sur un titre est ignorée. */
  var voisinsEnCours = false;
  function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function aVoisinsFrais(t, maintenant) { return Array.isArray(t.voisins) && !!t.voisinsMaj && maintenant - t.voisinsMaj < 60 * DAY; }   // liste vide = TMDB n'a rien proposé, pas de nouvel essai avant 60 jours
  function bienVu(t) { return (t.vote || 0) >= 6.6 && (t.votes || 0) >= 300 ? 1 : 0; }   // les candidats qui peuvent s'afficher d'abord
  function voisinsAFaire() {
    var now = Date.now(), e = E(), tous = state.titles.filter(function (t) { return t && t.tmdb && t.tmdb.id; });
    var notes = tous.filter(function (t) { return e.isRated(t); });
    var sansVoisins = function (t) { return !aVoisinsFrais(t, now); };
    var yDe = function (t) { var g = e.target(t); return g ? g.y : 0; };
    return {
      notes: notes.filter(sansVoisins).sort(function (a, b) { return yDe(b) - yDe(a); }).slice(0, 90).map(function (t) { return { t: t, pages: 2 }; }),
      ecartes: tous.filter(function (t) { return (t.statut === 'refuse' || t.statut === 'pas_pour_moi') && !Array.isArray(t.voisins); }).slice(0, 20).map(function (t) { return { t: t, pages: 1 }; }),
      candidats: tous.filter(function (t) { return t.statut === 'candidat' && !Array.isArray(t.voisins); }).sort(function (a, b) { return bienVu(b) - bienVu(a) || (b.votes || 0) - (a.votes || 0); }).slice(0, 15).map(function (t) { return { t: t, pages: 1 }; }),
      pctNotes: notes.length ? notes.filter(function (t) { return aVoisinsFrais(t, now); }).length / notes.length : 1
    };
  }
  function voisinsUtiles() {
    if (voisinsEnCours || state.busy || state.compte.etat !== 'connecte' || !E()) return false;
    var a = voisinsAFaire();
    return a.notes.length > 0 && a.pctNotes < 0.9 || a.ecartes.length > 0 || a.candidats.length > 0;
  }
  /* Réserve nourrie par les voisins (18/12) : les titres les plus cités par les titres notés (adorés en plus,
     ratés en moins), absents de la liste, deviennent candidats. Écriture sans rafraîchir l'écran à chaque titre. */
  function ajouterDepuisVoisins(n) {
    var e = E(); if (!e) return Promise.resolve(0);
    var connus = {}, notes = [];
    state.titles.forEach(function (t) {
      if (t && t.tmdb) connus[t.tmdb.media + ':' + t.tmdb.id] = 1;
      if (t && e.isRated(t) && Array.isArray(t.voisins) && t.voisins.length) notes.push(t);
    });
    if (notes.length < 10) return Promise.resolve(0);
    var ys = notes.map(function (t) { return e.target(t).y; });
    var moy = ys.reduce(function (a, b) { return a + b; }, 0) / ys.length, sc = {};
    notes.forEach(function (r, j) {
      var d = ys[j] - moy;
      r.voisins.forEach(function (h, i) { if (!connus[h]) sc[h] = (sc[h] || 0) + d / (1 + i / 10); });
    });
    var top = Object.keys(sc).filter(function (h) { return sc[h] > 0.5; }).sort(function (a, b) { return sc[b] - sc[a]; }).slice(0, n);
    var ajoutes = 0, i = 0;
    function worker() {
      if (i >= top.length || state.busy || state.compte.etat !== 'connecte') return Promise.resolve();
      var k = top[i++].split(':');
      return TM().details(k[0], +k[1], { decouverte: true }).then(function (full) {
        if (!full || !acceptable(full) || !releasedOrUnknown(full) || !(full.vote >= 6.6 && full.votes >= 100)) return null;
        full.statut = 'candidat'; full.source = 'voisins'; full.aNoter = true;
        full.note = null; full.etoiles = null; full.raisons = []; full.ajoute = full.maj = Date.now();
        dbDocs[full.id] = shrink(full);
        return track(full.id, CL().ecrire(dbDocs[full.id])).then(function () { ajoutes++; });
      }).then(null, function () { return null; }).then(function () { return pause(800); }).then(worker);
    }
    return Promise.all([worker(), worker()]).then(function () { return ajoutes; });
  }
  /* Juste après une note (18/12, retour d'Aubin : « ça ne se met pas à jour quand je note ») : la liste TMDB du titre
     noté est récupérée tout de suite (2 appels), puis, s'il est adoré, les titres qu'il cite entrent dans la réserve.
     L'écran se recalcule une fois, à la fin. */
  var apresNoteFaits = {};
  function apresNote(doc) {
    var e = E();
    if (!e || !doc || !doc.tmdb || !doc.tmdb.id || !e.isRated(doc) || Array.isArray(doc.voisins) || apresNoteFaits[doc.id]) return;
    apresNoteFaits[doc.id] = 1;
    var cles = [];
    function page(n) {
      return TM().recommendations(doc.tmdb.media, doc.tmdb.id, { page: n, decouverte: true }).then(function (l) {
        (l || []).forEach(function (c) { var k = c.tmdb.media + ':' + c.tmdb.id; if (cles.indexOf(k) < 0) cles.push(k); });
      });
    }
    page(1).then(function () { return page(2); }).then(function () {
      var cur = currentById(doc.id);
      if (!cur || state.compte.etat !== 'connecte') return null;
      var d2 = shrink(Object.assign({}, cur, { voisins: cles.slice(0, 40), voisinsMaj: Date.now(), maj: Date.now() }));
      dbDocs[doc.id] = d2;
      return track(doc.id, CL().ecrire(d2));
    }).then(function () {
      var cur = currentById(doc.id), g = cur && E().target(cur);
      return g && g.y >= 8 && !voisinsEnCours && !state.busy ? ajouterDepuisVoisins(5) : 0;
    }).then(function () { recompute(); emit(); saveCache(); }, function () { delete apresNoteFaits[doc.id]; });
  }
  function remplirVoisins(o) {
    o = o || {};
    var occupe = o.occupe || function () { return false; };
    if (!voisinsUtiles() || occupe()) return Promise.resolve(0);
    voisinsEnCours = true;
    var a = voisinsAFaire(), file = a.notes.concat(a.ecartes, a.candidats), i = 0, ecrits = 0, fatal = null;
    function un(job) {
      var t = job.t, media = t.tmdb.media, id = t.tmdb.id, cles = [];
      function page(n) {
        return TM().recommendations(media, id, { page: n, decouverte: true }).then(function (l) {
          (l || []).forEach(function (c) { var k = c.tmdb.media + ':' + c.tmdb.id; if (cles.indexOf(k) < 0) cles.push(k); });
        });
      }
      return page(1).then(function () { return job.pages > 1 ? page(2) : null; }).then(function () {
        /* écriture sans rafraîchir l'écran : la page ne bouge qu'une fois, à la fin */
        var cur = currentById(t.id);
        if (!cur || state.compte.etat !== 'connecte') return null;
        var doc = shrink(Object.assign({}, cur, { voisins: cles.slice(0, 40), voisinsMaj: Date.now(), id: t.id, maj: Date.now() }));
        dbDocs[t.id] = doc;
        return track(t.id, CL().ecrire(doc)).then(function () { ecrits++; });
      });
    }
    function worker() {
      if (fatal || i >= file.length || state.busy || occupe()) return Promise.resolve();
      var job = file[i++];
      return Promise.resolve().then(function () { return un(job); }).then(null, function (e) {
        if (e && e.code === 'non_connecte') fatal = fatal || e;
      }).then(function () { return i < file.length ? pause(1500) : null; }).then(worker);
    }
    /* 2 en parallèle, une pause entre deux titres : environ 2 appels par seconde, sous la limite du relais */
    return Promise.all([worker(), worker()]).then(function () {
      return state.busy || occupe() ? 0 : ajouterDepuisVoisins(15);
    }).then(function (ajoutes) {
      voisinsEnCours = false;
      if (ecrits || ajoutes) { recompute(); emit(); saveCache(); exporterModeleBientot(); }
      return ecrits;
    }, function () { voisinsEnCours = false; return 0; });
  }

  F.data = {
    state: state, init: init, setToken: setToken, linkSeed: linkSeed,
    connecter: connecter, depuisDemo: depuisDemo, deconnecter: deconnecter, refresh: refresh,
    importerLocal: importerLocal, refuserImport: refuserImport, profilDepart: profilDepart, terminerQuestionnaire: terminerQuestionnaire,
    recommencerQuestionnaire: recommencerQuestionnaire, modele: modele, lier: lier, delier: delier,
    saveTitle: saveTitle, patchTitle: patchTitle, removeTitle: removeTitle,
    toutEnvoye: function () { return CL().toutEnvoye(); }, geste: function () { return CL().geste(); },
    /* Lot 2 : recharge le compte de la session en cours (compte anonyme ouvert par l'accueil, e-mail confirmé). */
    charger: function () { return CL().session().then(function (s) { return s ? loadAccount(s) : null; }); },
    saveSettings: saveSettings, findKnown: findKnown, searchLocal: searchLocal,
    claude: { discover: discover, search: search, identify: identify, toRate: toRate, cancel: cancel },
    remplirVoisins: remplirVoisins,
    exportJSON: exportJSON, importJSON: importJSON, download: download
  };
})();
