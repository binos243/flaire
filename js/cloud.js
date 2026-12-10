/* Flair : accès Supabase (comptes, profil, titres, couple). Client supabase-js v2 (global `supabase`).
   Les erreurs rejettent avec Error.code : code, deja_inscrit, mot_de_passe, email, prenom, trop_essais, identifiants, reseau,
   non_connecte, code_inconnu, erreur. */
(function () {
  'use strict';
  var F = window.Flair = window.Flair || {};
  var C = F.CONFIG || {};
  var client = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'flair-auth' }
  });
  var accessToken = '', userId = null, listeners = [];

  function err(code, msg) { var e = new Error(msg || code); e.code = code; return e; }
  function setSession(s) { accessToken = s && s.access_token ? s.access_token : ''; userId = s && s.user ? s.user.id : null; }

  client.auth.onAuthStateChange(function (ev, s) {
    setSession(s);
    // hors du rappel : supabase-js interdit d'attendre ses propres appels ici
    setTimeout(function () { listeners.slice().forEach(function (cb) { try { cb(s || null); } catch (e) { if (window.console) console.error(e); } }); }, 0);
  });

  function session() {
    return client.auth.getSession().then(function (r) {
      var s = (r && r.data && r.data.session) || null; setSession(s); return s;
    }, function () { return null; });
  }
  function onAuth(cb) { listeners.push(cb); return function () { listeners = listeners.filter(function (x) { return x !== cb; }); }; }
  function token() { return accessToken; }

  function isNet(e) { return !e || /fetch|network|failed|load/i.test(String(e.message || e)) && !e.status && !e.code; }
  function me() {
    if (userId) return Promise.resolve(userId);
    return session().then(function (s) { if (!s) throw err('non_connecte'); return s.user.id; });
  }
  function wrap(p) {
    return Promise.resolve(p).then(function (r) {
      if (r && r.error) {
        var e = r.error, m = String(e.message || '');
        if (/code inconnu|inconnu/i.test(m)) throw err('code_inconnu', m);
        if (e.status === 401 || /JWT|not authenticated/i.test(m)) throw err('non_connecte', m);
        throw err(e.status === 0 || /fetch/i.test(m) ? 'reseau' : 'erreur', m);
      }
      return r;
    }, function (e) { throw err('reseau', e && e.message); });
  }

  function inscrire(o) {
    o = o || {};
    return fetch(C.supabaseUrl + '/functions/v1/inscription', {
      method: 'POST', headers: { apikey: C.supabaseKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: o.email, password: o.password, prenom: o.prenom, code: o.code })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.ok && j && j.ok) return true;
        var c = j && j.error, known = ['code', 'deja_inscrit', 'mot_de_passe', 'email', 'prenom', 'trop_essais'];
        if (known.indexOf(c) < 0) c = r.status === 403 ? 'code' : r.status === 409 ? 'deja_inscrit' : r.status === 429 ? 'trop_essais' : 'erreur';
        throw err(c);
      });
    }, function () { throw err('reseau', 'Réseau indisponible'); });
  }
  function connecter(email, password) {
    return client.auth.signInWithPassword({ email: email, password: password }).then(function (r) {
      if (r.error) throw err(r.error.status === 0 || /fetch/i.test(r.error.message || '') ? 'reseau' : 'identifiants', r.error.message);
      setSession(r.data.session); return r.data.session;
    }, function () { throw err('reseau', 'Réseau indisponible'); });
  }
  function deconnecter() {
    return client.auth.signOut().then(function () { setSession(null); return true; }, function () { setSession(null); return true; });
  }

  function profil() {
    return me().then(function (id) {
      return wrap(client.from('profils').select('*').eq('user_id', id).maybeSingle());
    }).then(function (r) { return r.data || null; });
  }
  function majProfil(patch) {
    var p = {};
    ['prenom', 'reglages', 'questionnaire'].forEach(function (k) { if (patch && patch[k] !== undefined) p[k] = patch[k]; });
    p.maj = new Date().toISOString();
    return me().then(function (id) {
      return wrap(client.from('profils').update(p).eq('user_id', id).select().maybeSingle());
    }).then(function (r) { return r.data; });
  }

  function titres(uid) {
    return (uid ? Promise.resolve(uid) : me()).then(function (id) {
      var out = [], size = 1000;
      function page(from) {
        return wrap(client.from('titres').select('id,doc').eq('user_id', id).order('id').range(from, from + size - 1)).then(function (r) {
          var rows = r.data || [];
          rows.forEach(function (x) { if (x.doc) { var d = x.doc; d.id = x.id; out.push(d); } });
          return rows.length === size ? page(from + size) : out;
        });
      }
      return page(0);
    });
  }

  /* file d'écriture par identifiant : deux écritures du même titre ne se doublent jamais */
  var queues = {};
  function enqueue(id, fn) {
    var prev = queues[id] || Promise.resolve();
    var next = prev.then(fn, fn);
    queues[id] = next;
    var clear = function () { if (queues[id] === next) delete queues[id]; };
    next.then(clear, clear);
    return next;
  }
  function ecrire(t) {
    if (!t || !t.id) return Promise.reject(err('invalide', 'titre sans id'));
    var doc = JSON.parse(JSON.stringify(t));
    return enqueue(t.id, function () {
      return wrap(client.from('titres').upsert({ id: t.id, doc: doc, maj: new Date().toISOString() })).then(function () { return true; });
    });
  }
  function supprimer(id) {
    return enqueue(id, function () {
      return me().then(function (uid) { return wrap(client.from('titres').delete().eq('user_id', uid).eq('id', id)); }).then(function () { return true; });
    });
  }

  function lier(code) {
    return wrap(client.rpc('lier_partenaire', { code: String(code || '').trim().toUpperCase() })).then(function (r) { return r.data; });
  }
  function delier() { return wrap(client.rpc('delier_partenaire')).then(function () { return true; }); }
  function partenaire() {
    return me().then(function (id) {
      return wrap(client.from('profils').select('user_id,prenom,reglages,questionnaire').eq('partenaire', id).limit(1));
    }).then(function (r) { return (r.data && r.data[0]) || null; });
  }

  F.cloud = {
    client: client, session: session, onAuth: onAuth, inscrire: inscrire, connecter: connecter, deconnecter: deconnecter, token: token,
    profil: profil, majProfil: majProfil, titres: titres, ecrire: ecrire, supprimer: supprimer, lier: lier, delier: delier, partenaire: partenaire
  };
})();
