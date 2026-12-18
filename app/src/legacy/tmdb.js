/* Flair web : client TMDB v3 (appelé depuis le navigateur). Passe par le relais Supabase (session du compte),
   langue fr-FR, file de 4 requêtes au plus en parallèle, nouvel essai sur 429.
   Codes d'erreur (err.code) : non_connecte, network, abort, http_<statut>. */
(function () {
  'use strict';
  var F = window.Flair = window.Flair || {};
  var BASE = ((F.CONFIG || {}).supabaseUrl || '') + '/functions/v1/tmdb';
  var IMG = 'https://image.tmdb.org/t/p/';
  var LS_KW = 'flair:v1:kwids';

  if (!F.PLATFORMS) F.PLATFORMS = ['Netflix', 'Prime Video', 'Disney+', 'Apple TV+', 'Canal+', 'HBO Max', 'Paramount+', 'France.tv', 'Arte', 'TF1+', 'M6+', 'Crunchyroll'];

  var MAX = 4, running = 0, waiting = [];

  /* Compteur d'appels au relais sur une minute glissante (lot 3, F0). Plafond de 150 pour la découverte seulement :
     au-delà, une requête marquée { decouverte: true } attend ; la recherche et la bande-annonce passent toujours. */
  var PLAFOND_DECOUVERTE = 150, FENETRE = 60000, appels = [];
  function purge() { var lim = Date.now() - FENETRE; while (appels.length && appels[0] <= lim) appels.shift(); }
  function compter() { appels.push(Date.now()); }
  function appelsMinute() { purge(); return appels.length; }
  function attendreQuota(signal) {
    purge();
    if (appels.length < PLAFOND_DECOUVERTE) return Promise.resolve();
    var ms = Math.max(250, appels[0] + FENETRE - Date.now() + 50);
    return sleep(ms, signal).then(function () { return attendreQuota(signal); });
  }

  function err(code, msg) { var e = new Error(msg || code); e.code = code; return e; }
  function norm(s) { return F.engine ? F.engine.norm(s) : String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

  function setToken() { /* inutile : le relais utilise la session */ }
  function hasToken() { return !!(F.cloud && F.cloud.token()); }

  /* ---------- file de requêtes ---------- */
  function schedule(job, signal) {
    return new Promise(function (resolve, reject) {
      waiting.push({ job: job, signal: signal, resolve: resolve, reject: reject });
      pump();
    });
  }
  function pump() {
    while (running < MAX && waiting.length) {
      var w = waiting.shift();
      if (w.signal && w.signal.aborted) { w.reject(err('abort', 'Annulé')); continue; }
      running++;
      (function (w) {
        var p; try { p = w.job(); } catch (e) { p = Promise.reject(e); }
        p.then(w.resolve, w.reject).then(function () { running--; pump(); });
      })(w);
    }
  }
  function sleep(ms, signal) {
    return new Promise(function (res, rej) {
      var t = setTimeout(res, ms);
      if (signal) signal.addEventListener('abort', function () { clearTimeout(t); rej(err('abort', 'Annulé')); });
    });
  }

  function buildUrl(path, params) {
    var q = [];
    var p = Object.assign({ language: 'fr-FR' }, params || {});
    q.push('path=' + encodeURIComponent(path.charAt(0) === '/' ? path : '/' + path).replace(/%2F/g, '/'));
    Object.keys(p).forEach(function (k) {
      if (p[k] === undefined || p[k] === null || p[k] === '') return;
      q.push(encodeURIComponent(k) + '=' + encodeURIComponent(p[k]).replace(/%2C/g, ',').replace(/%7C/g, '|'));
    });
    return BASE + '?' + q.join('&');
  }

  /* opts : { signal } */
  function get(path, params, opts) {
    opts = opts || {};
    var signal = opts.signal;
    function attempt(n) {
      var tk = hasToken() ? F.cloud.token() : '';
      if (!tk) return Promise.reject(err('non_connecte', 'Non connecté'));
      var quota = opts.decouverte ? attendreQuota(signal) : Promise.resolve();
      return quota.then(function () { return schedule(function () {
        compter();
        var headers = { Accept: 'application/json', apikey: (F.CONFIG || {}).supabaseKey, Authorization: 'Bearer ' + tk };
        return fetch(buildUrl(path, params), { headers: headers, signal: signal }).then(function (r) {
          if (r.status === 401) throw err('non_connecte', 'Session expirée');
          if (r.status === 429 && n < 3) return sleep(1500, signal).then(function () { return { retry: true }; });
          if (!r.ok) throw err('http_' + r.status, 'Erreur du service des titres ' + r.status);
          return r.json();
        }, function (e) {
          if (e && (e.name === 'AbortError' || (signal && signal.aborted))) throw err('abort', 'Annulé');
          throw err('network', 'Réseau indisponible');
        });
      }, signal); }).then(function (r) { return r && r.retry === true && Object.keys(r).length === 1 ? attempt(n + 1) : r; });
    }
    return attempt(0);
  }

  function check(opts) {
    return get('/configuration', null, opts).then(function () { return true; });
  }

  /* ---------- helpers de normalisation ---------- */
  function posterUrl(path, size) { return path ? IMG + (size || 'w342') + path : null; }
  function year(d) { var y = parseInt(String(d || '').slice(0, 4), 10); return isFinite(y) && y > 0 ? y : null; }
  /* Audit 2.9 : un titre original sans lettre latine ni chiffre (Drive My Car : ドライブ・マイ・カー) donnait « -2021 »,
     le même identifiant pour tous les titres japonais, coréens… de l'année : on prend alors l'identifiant TMDB.
     Les identifiants existants ne changent pas (même règle pour tout titre qui a des lettres latines). */
  function mkId(original, annee, media, tmdbId) {
    var base = norm(original).replace(/ /g, '-').slice(0, 60);
    if (!base && tmdbId) return 'tmdb-' + (media || 'x') + '-' + tmdbId;
    return base + '-' + annee;
  }
  function typeOf(media) { return media === 'tv' ? 'serie' : 'film'; }

  var PMAP = [
    [/netflix/i, 'Netflix'], [/amazon prime video|prime video/i, 'Prime Video'], [/disney/i, 'Disney+'], [/apple tv/i, 'Apple TV+'],
    [/canal/i, 'Canal+'], [/^max$|hbo max/i, 'HBO Max'], [/paramount/i, 'Paramount+'], [/france\.tv|france tv/i, 'France.tv'],
    [/\barte\b/i, 'Arte'], [/tf1/i, 'TF1+'], [/m6/i, 'M6+'], [/crunchyroll/i, 'Crunchyroll']
  ];
  function mapProvider(name) {
    name = String(name || '').trim();
    for (var i = 0; i < PMAP.length; i++) if (PMAP[i][0].test(name)) return PMAP[i][1];
    return null;
  }
  function countryName(code, fallback) {
    try { if (code && typeof Intl !== 'undefined' && Intl.DisplayNames) return new Intl.DisplayNames(['fr'], { type: 'region' }).of(code) || fallback || code; } catch (e) { /* rien */ }
    return fallback || code || '';
  }

  function light(it, media) {
    var m = media || it.media_type;
    var titre = it.title || it.name || it.original_title || it.original_name || '';
    var original = it.original_title || it.original_name || titre;
    var annee = year(it.release_date || it.first_air_date);
    return {
      id: annee ? mkId(original, annee, m, it.id) : null, titre: titre, original: original, annee: annee, type: typeOf(m),
      resume: it.overview || '', poster: posterUrl(it.poster_path), tmdb: { id: it.id, media: m },
      genreIds: it.genre_ids || [], vote: it.vote_average || 0, votes: it.vote_count || 0, sortie: it.release_date || it.first_air_date || null
    };
  }
  function lightList(res, media) {
    return ((res && res.results) || []).map(function (it) {
      var m = media || it.media_type;
      return m === 'movie' || m === 'tv' ? light(it, m) : null;
    }).filter(function (x) { return x && x.titre; });
  }

  /* ---------- API ---------- */
  function search(query, opts) {
    return get('/search/multi', { query: query, include_adult: 'false' }, opts).then(function (r) { return lightList(r); });
  }
  function searchMedia(media, query, y, opts) {
    var p = { query: query, include_adult: 'false' };
    if (y) p[media === 'tv' ? 'first_air_date_year' : 'year'] = y;
    return get('/search/' + media, p, opts).then(function (r) { return lightList(r, media); });
  }

  function details(media, id, opts) {
    return get('/' + media + '/' + id, { append_to_response: 'keywords,watch/providers,credits' }, opts).then(function (d) {
      var tv = media === 'tv';
      var titre = d.title || d.name || d.original_title || d.original_name || '';
      var original = d.original_title || d.original_name || titre;
      var sortie = d.release_date || d.first_air_date || null;
      var annee = year(sortie);
      var kwArr = d.keywords ? (tv ? d.keywords.results : d.keywords.keywords) : [];
      var kw = (kwArr || []).map(function (k) { return k.name; }).filter(Boolean).slice(0, 30);
      var fr = (((d['watch/providers'] || {}).results) || {}).FR || {};
      var raw = [];
      ['flatrate', 'free', 'ads'].forEach(function (k) {
        (fr[k] || []).forEach(function (p) { if (p.provider_name && raw.indexOf(p.provider_name) < 0) raw.push(p.provider_name); });
      });
      var plats = [];
      raw.forEach(function (n) { var m = mapProvider(n); if (m && plats.indexOf(m) < 0) plats.push(m); });
      plats.sort(function (a, b) { return F.PLATFORMS.indexOf(a) - F.PLATFORMS.indexOf(b); });
      var statut = null;
      if (tv) statut = d.status === 'Ended' ? 'terminee' : d.status === 'Canceled' ? 'annulee' : 'en_cours';
      var duree = null;
      if (tv) {
        duree = (d.episode_run_time && d.episode_run_time[0]) || (d.last_episode_to_air && d.last_episode_to_air.runtime) || null;
      } else duree = d.runtime || null;
      var crew = (d.credits && d.credits.crew) || [], cast = (d.credits && d.credits.cast) || [];
      var cre = tv && d.created_by && d.created_by.length ? d.created_by.map(function (c) { return c.name; }) :
        crew.filter(function (c) { return c.job === 'Director'; }).map(function (c) { return c.name; });
      var pays = d.production_countries && d.production_countries.length ? countryName(d.production_countries[0].iso_3166_1, d.production_countries[0].name) :
        (d.origin_country && d.origin_country[0] ? countryName(d.origin_country[0]) : '');
      var votes = d.vote_count || 0;
      var genreIds = (d.genres || []).map(function (g) { return g.id; });
      var T = {
        id: mkId(original, annee || 0, media, d.id),
        titre: titre, original: original, annee: annee, type: typeOf(media), pays: pays,
        genres: (d.genres || []).map(function (g) { return String(g.name || '').toLowerCase(); }).filter(Boolean),
        tags: kw.slice(0, 6), createurs: cre.slice(0, 3).join(', '), acteurs: cast.slice(0, 3).map(function (c) { return c.name; }),
        saisons: tv ? (d.number_of_seasons || null) : null, episodes: tv ? (d.number_of_episodes || null) : null,
        duree: duree, statut_prod: statut, resume: d.overview || '', plateformes: plats,
        notoriete: votes > 5000 ? 3 : votes > 800 ? 2 : votes > 100 ? 1 : 0,
        tmdb: { id: d.id, media: media }, poster: posterUrl(d.poster_path), kw: kw, genreIds: genreIds, sortie: sortie,
        lien: fr.link || ('https://www.themoviedb.org/' + media + '/' + d.id + '/watch?locale=FR'),
        fournisseurs: raw, vote: d.vote_average || 0, votes: votes,
        collection: d.belongs_to_collection ? { id: d.belongs_to_collection.id, name: d.belongs_to_collection.name } : null
      };
      T.t = F.traits.infer({ type: T.type, genreIds: genreIds, kw: kw, statut_prod: statut, saisons: T.saisons, episodes: T.episodes, duree: duree });
      var cat = F.CATALOG && F.CATALOG[media + ':' + d.id];
      var adn = F.ADN && F.ADN[media + ':' + d.id];
      if (cat && cat.t) { T.t = Object.assign({}, cat.t); T.tCat = true; } // ADN étiqueté par Claude (catalogue)
      else if (adn && adn.t) { T.t = Object.assign({}, adn.t); T.tCat = true; if (adn.enfant) T.enfant = 1; } // ADN étiqueté par Claude (adn.js)
      else T.tInf = true; // ADN déduit des mots-clés : le moteur élargit son incertitude (voir engine.predict)
      if (T.resume) return T;
      // Pas de résumé en français : on prend le résumé anglais plutôt que rien.
      return get('/' + media + '/' + id, { language: 'en-US' }, opts).then(function (e) {
        if (e && e.overview) { T.resume = e.overview; T.resumeEn = true; }
        return T;
      }, function () { return T; });
    });
  }

  function recommendations(media, id, opts) {
    return get('/' + media + '/' + id + '/recommendations', { page: (opts && opts.page) || 1 }, opts).then(function (r) { return lightList(r, media); });
  }
  function discover(media, params, opts) {
    return get('/discover/' + media, params, opts).then(function (r) { return lightList(r, media); });
  }
  function trending(opts) {
    return get('/trending/all/week', null, opts).then(function (r) { return lightList(r); });
  }

  function kwCache() { try { return JSON.parse(localStorage.getItem(LS_KW)) || {}; } catch (e) { return {}; } }
  function keywordIds(names, opts) {
    var cache = kwCache(), dirty = false;
    return Promise.all((names || []).map(function (n) {
      var key = String(n).toLowerCase();
      if (key in cache) return cache[key];
      return get('/search/keyword', { query: n }, opts).then(function (r) {
        var res = (r && r.results) || [];
        var hit = res.filter(function (k) { return String(k.name).toLowerCase() === key; })[0] || res[0];
        cache[key] = hit ? hit.id : null; dirty = true;
        return cache[key];
      }, function (e) { if (e.code === 'abort' || e.code === 'non_connecte') throw e; return null; });
    })).then(function (ids) {
      if (dirty) { try { localStorage.setItem(LS_KW, JSON.stringify(cache)); } catch (e) { /* plein */ } }
      return ids.filter(function (x) { return x != null; });
    });
  }

  F.tmdb = {
    setToken: setToken, hasToken: hasToken, check: check, get: get, search: search, searchMedia: searchMedia,
    details: details, recommendations: recommendations, discover: discover, keywordIds: keywordIds, trending: trending,
    posterUrl: posterUrl, mapProvider: mapProvider, appelsMinute: appelsMinute
  };
})();
