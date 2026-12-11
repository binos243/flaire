/* Flair : accès Supabase (comptes, profil, titres, couple). Client supabase-js v2 (global `supabase`).
   Les erreurs rejettent avec Error.code : deja_inscrit, mot_de_passe, email, prenom, trop_essais, reserve, identifiants, reseau,
   non_connecte, code_inconnu, erreur. */
(function () {
  'use strict';
  var F = window.Flair = window.Flair || {};
  var C = F.CONFIG || {};
  /* Clé de session propre à la nouvelle appli : le site en ligne (même domaine) garde 'flair-auth'.
     Reprise au premier lancement : COPIE (jamais déplacement) d'une session 'flair-auth' existante. */
  var CLE = 'flair2-auth', CLE_ANCIENNE = 'flair-auth';
  function reprendreAncienne() {
    try {
      if (localStorage.getItem(CLE) !== null) return false;
      var v = localStorage.getItem(CLE_ANCIENNE);
      if (!v) return false;
      localStorage.setItem(CLE, v);
      return true;
    } catch (e) { return false; }
  }
  reprendreAncienne();
  var client = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: CLE }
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

  function post(fn, body, auth) {
    var h = { apikey: C.supabaseKey, 'Content-Type': 'application/json' };
    if (auth) h.Authorization = 'Bearer ' + (auth === true ? accessToken : auth);
    return fetch(C.supabaseUrl + '/functions/v1/' + fn, { method: 'POST', headers: h, body: JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j || {} }; });
    }, function () { throw err('reseau', 'Réseau indisponible'); });
  }
  function codeDe(x) {
    var c = x.j.error, known = ['deja_inscrit', 'mot_de_passe', 'email', 'prenom', 'trop_essais', 'reserve', 'non_connecte'];
    if (known.indexOf(c) < 0) c = x.r.status === 403 ? 'reserve' : x.r.status === 409 ? 'deja_inscrit' : x.r.status === 429 ? 'trop_essais' : x.r.status === 401 ? 'non_connecte' : 'erreur';
    return c;
  }
  function inscrire(o) {
    o = o || {};
    return post('inscription', { email: o.email, password: o.password, prenom: o.prenom, site: '' }).then(function (x) {
      if (x.r.ok && x.j.ok) return true;
      throw err(codeDe(x));
    });
  }
  function verifierCompte(email) {
    return post('inscription', { email: email, verifier: true }).then(function (x) {
      if (x.r.ok && typeof x.j.existe === 'boolean') return x.j.existe;
      throw err(codeDe(x));
    });
  }
  function supprimerCompte() {
    return session().then(function (s) {
      if (!s) throw err('non_connecte');
      return post('compte', { action: 'supprimer' }, s.access_token);
    }).then(function (x) {
      if (!(x.r.ok)) throw err(codeDe(x));
      // le compte n'existe plus : inutile (et bruyant) d'appeler /logout, on oublie simplement la session
      try { client.auth.stopAutoRefresh(); localStorage.removeItem(CLE); } catch (e) { }
      setSession(null);
      var ls = listeners.slice(); ls.forEach(function (cb) { try { cb(null); } catch (e) { if (window.console) console.error(e); } });
      return true;
    });
  }
  function installe() {
    try { return !!((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone); } catch (e) { return false; }
  }
  function envoyerAvis(o) {
    o = o || {};
    var app = (navigator.userAgent || '').slice(0, 120) + (installe() ? ' [installée]' : ' [navigateur]');
    var row = { texte: String(o.texte || '').slice(0, 2000), note: o.note, page: o.page || null, appareil: app };
    if (o.recommande != null && o.recommande >= 0 && o.recommande <= 10) row.recommande = Math.round(o.recommande);
    return wrap(client.from('retours').insert(row)).then(function () { return true; });
  }
  function jourLocal() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  /* une visite par jour et par compte : mémorisée en localStorage pour ne pas rappeler le serveur */
  function marquerVisite() {
    return me().then(function (id) {
      var jour = jourLocal(), k = 'flair:visite:' + id;
      try { if (localStorage.getItem(k) === jour) return false; } catch (e) { }
      return client.from('visites').upsert({ jour: jour }, { onConflict: 'user_id,jour', ignoreDuplicates: true }).then(function (r) {
        if (r && r.error) return false;
        try { localStorage.setItem(k, jour); } catch (e) { }
        return true;
      }, function () { return false; });
    }, function () { return false; });
  }
  function metriques() { return wrap(client.rpc('metriques_appstore')).then(function (r) { return r.data || {}; }); }
  function estAdmin() {
    return client.rpc('est_admin').then(function (r) { return !r.error && r.data === true; }, function () { return false; });
  }
  function statsTesteurs() { return wrap(client.rpc('stats_testeurs')).then(function (r) { return r.data || []; }); }
  function avisTous() {
    return wrap(client.from('retours').select('id, user_id, texte, note, page, appareil, cree').order('cree', { ascending: false })).then(function (r) { return r.data || []; });
  }
  function reinitialiserMotDePasse(uid) {
    return session().then(function (s) {
      if (!s) throw err('non_connecte');
      return post('compte', { action: 'reinitialiser', user_id: uid }, s.access_token);
    }).then(function (x) {
      if (x.r.ok && x.j.mot_de_passe) return x.j.mot_de_passe;
      throw err(x.r.status === 403 ? 'reserve' : codeDe(x));
    });
  }
  function changerMotDePasse(pw) {
    return client.auth.updateUser({ password: pw }).then(function (r) {
      if (r.error) throw err(/at least|characters|weak|short/i.test(r.error.message || '') ? 'mot_de_passe' : /same/i.test(r.error.message || '') ? 'identique' : 'erreur', r.error.message);
      return true;
    }, function () { throw err('reseau'); });
  }

  function connecter(email, password) {
    try { client.auth.startAutoRefresh(); } catch (e) { }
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
    return suivre(me().then(function (id) {
      return wrap(client.from('profils').update(p).eq('user_id', id).select().maybeSingle());
    })).then(function (r) { return r.data; });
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
  var enAttente = 0, attendeurs = [];
  function fini() {
    if (enAttente > 0) return;
    var w = attendeurs; attendeurs = [];
    w.forEach(function (r) { r(true); });
  }
  function suivre(p) {
    enAttente++;
    var f = function () { enAttente--; fini(); };
    p.then(f, f);
    return p;
  }
  /* résout quand toutes les écritures en attente sont parties (réussies ou échouées) */
  function toutEnvoye() {
    if (enAttente <= 0) return Promise.resolve(true);
    return new Promise(function (r) { attendeurs.push(r); });
  }
  function enqueue(id, fn) {
    var prev = queues[id] || Promise.resolve();
    var next = suivre(prev.then(fn, fn));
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

  /* ---------- compte anonyme, conversion, reprise (lot 2) ---------- */
  var anonEnCours = null;
  /* À appeler au premier geste : ouvre un compte anonyme en tâche de fond. Ne rejette jamais, n'affiche rien.
     Échec (dont anonymous_provider_disabled, réseau, limite) : null, et nouvel essai au geste suivant. */
  function geste() {
    if (anonEnCours) return anonEnCours;
    anonEnCours = session().then(function (s) {
      if (s) return s;
      return client.auth.signInAnonymously().then(function (r) {
        if (r && r.error) return null;
        var ns = (r && r.data && r.data.session) || null;
        if (ns) setSession(ns);
        return ns;
      }, function () { return null; });
    }).then(function (s) { anonEnCours = null; return s; }, function () { anonEnCours = null; return null; });
    return anonEnCours;
  }
  function estAnonyme(s) { return !!(s && s.user && (s.user.is_anonymous === true)); }
  function codeAuth(e) {
    var m = String((e && e.message) || ''), c = e && (e.code || e.error_code);
    if (e && (e.status === 429 || c === 'over_email_send_rate_limit' || /rate limit|too many/i.test(m))) return 'trop_essais';
    if (c === 'otp_expired' || /expired|invalid/i.test(m)) return 'code_invalide';
    if (e && (e.status === 0 || /fetch|network/i.test(m))) return 'reseau';
    return 'erreur';
  }
  /* Convertit le compte anonyme : attend que tout soit envoyé, puis demande l'e-mail (même user_id, anonyme jusqu'à confirmation). */
  function convertirEmail(email, redirect) {
    var o = redirect ? { emailRedirectTo: redirect } : undefined;
    return toutEnvoye().then(function () { return client.auth.updateUser({ email: String(email || '').trim() }, o); }).then(function (r) {
      if (r && r.error) throw err(codeAuth(r.error), r.error.message);
      return true;
    }, function (e) { throw e && e.code && !e.status ? e : err(codeAuth(e), e && e.message); });
  }
  /* E-mail déjà connu : lien de connexion, sans créer de compte (message identique côté écran). */
  function connexionParLien(email, redirect) {
    return client.auth.signInWithOtp({ email: String(email || '').trim(), options: { shouldCreateUser: false, emailRedirectTo: redirect } }).then(function (r) {
      if (r && r.error) throw err(codeAuth(r.error), r.error.message);
      return true;
    }, function (e) { throw err(codeAuth(e), e && e.message); });
  }
  function apresVerif(r) {
    if (r && r.error) throw err(codeAuth(r.error), r.error.message);
    var s = (r && r.data && r.data.session) || null;
    if (s) setSession(s);
    return s;
  }
  /* Lien d'e-mail ouvert où que ce soit : ?token_hash=…&type=email_change (ou email, magiclink) */
  function verifierLien(tokenHash, type) {
    return client.auth.verifyOtp({ token_hash: String(tokenHash || ''), type: type || 'email_change' }).then(apresVerif, function (e) { throw err(codeAuth(e), e && e.message); });
  }
  /* Code à 6 chiffres saisi dans le même navigateur */
  function verifierCode(email, code, type) {
    var t = String(code || '').replace(/\D/g, '');
    if (t.length !== 6) return Promise.reject(err('code_invalide'));
    return client.auth.verifyOtp({ email: String(email || '').trim(), token: t, type: type || 'email_change' }).then(apresVerif, function (e) { throw err(codeAuth(e), e && e.message); });
  }
  /* Relit l'utilisateur (retour au premier plan) : vrai si l'e-mail est maintenant confirmé */
  function relireUtilisateur() {
    return client.auth.refreshSession().then(function (r) {
      var s = (r && r.data && r.data.session) || null;
      if (s) setSession(s);
      return !!(s && s.user && !s.user.is_anonymous);
    }, function () { return false; });
  }
  /* Interrupteurs reglages_app : faux au moindre doute */
  function interrupteurs() {
    return Promise.resolve(client.from('reglages_app').select('cle,valeur')).then(function (r) {
      var o = { connexion_google: false, connexion_apple: false };
      ((r && r.data) || []).forEach(function (l) { if (l.cle in o) o[l.cle] = l.valeur === true; });
      return o;
    }, function () { return { connexion_google: false, connexion_apple: false }; });
  }
  function identite(provider, redirect) {
    if (provider !== 'google' && provider !== 'apple') return Promise.reject(err('invalide', 'fournisseur inconnu'));
    return interrupteurs().then(function (sw) {
      if (!sw['connexion_' + provider]) throw err('indisponible', 'connexion ' + provider + ' éteinte');
      return toutEnvoye();
    }).then(function () { return session(); }).then(function (s) {
      var o = { redirectTo: redirect };
      // anonyme : on garde le même compte ; sinon (déjà connu) : connexion simple
      var p = estAnonyme(s) ? client.auth.linkIdentity({ provider: provider, options: o }) : client.auth.signInWithOAuth({ provider: provider, options: o });
      return p.then(function (r) { if (r && r.error) throw err(codeAuth(r.error), r.error.message); return true; });
    });
  }
  /* Code de reprise (RPC serveur) : réponses seules, usage unique, 30 min */
  function repriseCreer(reponses) {
    return toutEnvoye().then(function () { return wrap(client.rpc('reprise_creer', { p_reponses: reponses || {} })); }).then(function (r) { return r.data || null; });
  }
  function repriseLire(code) {
    var c = String(code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{10}$/.test(c)) return Promise.resolve(null);
    return wrap(client.rpc('reprise_lire', { p_code: c })).then(function (r) { return r.data || null; }, function () { return null; });
  }

  F.cloud = {
    geste: geste, estAnonyme: estAnonyme, toutEnvoye: toutEnvoye, convertirEmail: convertirEmail, connexionParLien: connexionParLien,
    verifierLien: verifierLien, verifierCode: verifierCode, relireUtilisateur: relireUtilisateur, interrupteurs: interrupteurs, identite: identite,
    repriseCreer: repriseCreer, repriseLire: repriseLire,
    client: client, session: session, onAuth: onAuth, inscrire: inscrire, connecter: connecter, deconnecter: deconnecter, token: token,
    profil: profil, majProfil: majProfil, titres: titres, ecrire: ecrire, supprimer: supprimer, lier: lier, delier: delier, partenaire: partenaire,
    verifierCompte: verifierCompte, supprimerCompte: supprimerCompte, envoyerAvis: envoyerAvis, estAdmin: estAdmin,
    statsTesteurs: statsTesteurs, marquerVisite: marquerVisite, metriques: metriques, avisTous: avisTous, reinitialiserMotDePasse: reinitialiserMotDePasse, changerMotDePasse: changerMotDePasse, installe: installe
  };
})();
