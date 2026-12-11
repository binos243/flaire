/* Flair : mesure d'audience. Chaque action importante envoie un événement au serveur (table evenements, par la RPC evenement).
   Jamais de donnée personnelle dans les propriétés : ni e-mail, ni texte libre. Les erreurs sont ignorées : la mesure ne bloque jamais l'appli.
   Liste des événements et définitions : docs/indicateurs.md. */
(function () {
  var F = window.Flair = window.Flair || {};
  var KA = 'flair_appareil', KS = 'flair_source';
  function lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function ecrire(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* navigation privée */ } }
  function uuid() { // identifiant d'appareil au format UUID (exigé par le serveur)
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var h = '', i, r;
    for (i = 0; i < 32; i++) { r = Math.floor(Math.random() * 16); h += (i === 12 ? 4 : (i === 16 ? (r & 3) | 8 : r)).toString(16); }
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  function appareil() {
    var a = lire(KA);
    if (!a || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(a)) { a = uuid(); ecrire(KA, a); }
    return a;
  }
  function referent() {
    var r = document.referrer || '';
    if (!r) return 'direct';
    try {
      var h = new URL(r).hostname;
      if (h === location.hostname) return 'interne';
      if (/(^|\.)google\./.test(h)) return 'google';
      if (/(^|\.)bing\./.test(h)) return 'bing';
      if (/tiktok/.test(h)) return 'tiktok';
      if (/instagram/.test(h)) return 'instagram';
      if (/facebook|(^|\.)fb\./.test(h)) return 'facebook';
      if (/youtube|youtu\.be/.test(h)) return 'youtube';
      if (/chatgpt|openai|perplexity|claude\.ai|gemini|copilot/.test(h)) return 'ia';
      return 'autre';
    } catch (e) { return 'autre'; }
  }
  // Première source connue, gardée sur l'appareil : ?src=... (lien d'une vidéo), sinon le site d'où l'on vient.
  function source() {
    var s = lire(KS);
    if (s) return s;
    var q = new URLSearchParams(location.search);
    s = String(q.get('src') || q.get('utm_source') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);
    if (!s) s = referent();
    if (s === 'interne') s = 'direct';
    ecrire(KS, s);
    return s;
  }
  // Appli servie en local (tests automatiques, développement) : source « test », exclue de toutes les statistiques.
  var local = /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname);
  var src = local ? 'test' : source();
  function installee() { return !!((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone); }
  function ev(nom, props) {
    try {
      var c = F.cloud && F.cloud.client;
      if (!c) return;
      c.rpc('evenement', { p_nom: String(nom), p_props: props || {}, p_source: src, p_appareil: appareil() }).then(function () { }, function () { });
    } catch (e) { /* la mesure ne casse jamais l'appli */ }
  }
  F.mesure = { ev: ev, source: function () { return src; }, appareil: appareil, installee: installee };
  // Lot 2 : navigateur intégré (applis sociales) et titre du lien de vidéo, valeurs fermées (jamais de texte libre).
  function integre() {
    var u = String(navigator.userAgent || '').slice(0, 1000);
    if (/musical_ly|BytedanceWebview|TikTok|trill_/i.test(u)) return 'tiktok';
    if (/Instagram/i.test(u)) return 'instagram';
    if (/FBAN|FBAV|FB_IAB|FBIOS|Messenger/.test(u)) return 'facebook';
    if (/Snapchat|LinkedInApp|;\s*wv\)/i.test(u)) return 'autre';
    return 'non';
  }
  function titreLien() {
    var t = new URLSearchParams(location.search).get('titre') || '';
    return /^(movie|tv)-\d{1,9}$/.test(t) ? t : undefined;
  }
  ev('visite', { ref: referent(), installee: installee(), integre: integre(), titre_lien: titreLien() });
})();
