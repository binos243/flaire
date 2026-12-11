/* Flair : mesure d'audience. Chaque action importante envoie un événement au serveur (table evenements, par la RPC evenement).
   Jamais de donnée personnelle dans les propriétés : ni e-mail, ni texte libre. Les erreurs sont ignorées : la mesure ne bloque jamais l'appli.
   Liste des événements et définitions : docs/indicateurs.md. */
(function () {
  var F = window.Flair = window.Flair || {};
  var KA = 'flair_appareil', KS = 'flair_source';
  function lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function ecrire(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* navigation privée */ } }
  function appareil() {
    var a = lire(KA);
    if (!a) { a = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2); ecrire(KA, a); }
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
  var src = source();
  function installee() { return !!((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone); }
  function ev(nom, props) {
    try {
      var c = F.cloud && F.cloud.client;
      if (!c) return;
      c.rpc('evenement', { p_nom: String(nom), p_props: props || {}, p_source: src, p_appareil: appareil() }).then(function () { }, function () { });
    } catch (e) { /* la mesure ne casse jamais l'appli */ }
  }
  F.mesure = { ev: ev, source: function () { return src; }, appareil: appareil, installee: installee };
  ev('visite', { ref: referent(), installee: installee() });
})();
