/* Flair, interface : état, routage par hash, rendu de tous les écrans, événements. */
(function () {
  'use strict';
  var F = window.Flair || {};
  var E = F.engine, D = F.data, CL = F.cloud;
  var $view = document.getElementById('view');
  var $root = document.getElementById('sheet-root');
  var $sheet = document.getElementById('sheet');
  var $sbody = document.getElementById('sheet-body');
  var $toasts = document.getElementById('toasts');
  // Mesure : jamais bloquante, jamais de donnée personnelle dans les propriétés.
  function ev(n, p) { if (F.mesure) F.mesure.ev(n, p); }
  var ORIG = { 'pour-toi': 'pour_toi', noter: 'noter', ensemble: 'ensemble', chercher: 'chercher', liste: 'ma_liste', profil: 'profil' };
  function origine(el) {
    if (typeof el === 'string') return el; // appel par window.Flair.actions : l'origine est déjà connue
    if (el && $sheet.contains(el)) return S.ficheOrig || 'fiche'; // une action dans la fiche garde l'origine de son ouverture
    if (demoOn()) return 'demo';
    var r = el && el.closest ? el.closest('[data-row]') : null;
    if (r && r.getAttribute('data-row') === 'ensemble') return 'ensemble';
    return ORIG[S.route] || 'pour_toi';
  }
  var ROUTES = ['pour-toi', 'noter', 'ensemble', 'chercher', 'liste', 'profil', 'admin', 'flairplus'];
  var FALLBACK = { titles: (F.SEED || []).slice(), settings: { plateformes: [], strict: true }, dbState: 'off', sampleState: 'off', busy: null };

  var S = {
    route: 'pour-toi', type: 'tout', mine: false, focus: null, tmdbRes: null, tmdbQ: '',
    aStep: 1, aEmail: '', aPass: '', aPass2: '', aPrenom: '', aShow: false, aErr: null, aBusy: false, aForgot: false, aWrong: false,
    pwNew: '', pwNew2: '', pwBusy: false, pwErr: null, fNote: 0, fReco: null, fText: '', fBusy: false, fDone: false, fErr: null, avisPage: 'profil', delText: '', delBusy: false, delErr: null,
    isAdmin: false, adminFor: null, adm: null, admConfirm: null, admPw: null, admBusy: null, installEvt: null, installOff: false, impBusy: false, pCode: '', pBusy: false, pm: null, redo: false,
    q: '', qStep: 1, qFormat: 'les deux', qPlats: [], qTout: true, qRep: {}, qNotes: {}, qBusy: false, qErr: null,
    searched: '', local: [], found: null, foundErr: null, extra: {},
    seg: 'a_voir', ltype: 'tout', lq: '',
    sheetId: null, err: {}, busy: null, model: null, ev: null, sig: null,
    ratedPending: false, exportText: null, impText: '', prevFocus: null,
    dScreen: 'demo', dQ: '', dm: null, dItems: [], dScrolled: false, demo: null
  };
  var memoP = {}, timer = null;

  /* ---------- utilitaires ---------- */
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ds() { return (D && D.state) || FALLBACK; }
  function titles() { return (ds().titles || []).filter(function (t) { return t && t.statut !== 'retire'; }); }
  function settings() { var s = ds().settings || {}; return { plateformes: s.plateformes || [], strict: s.strict !== false, toutAcces: s.toutAcces, epoque: s.epoque == null ? E.EPOQUE_DEFAUT : +s.epoque || 0 }; }
  function byId(id) { var a = titles(); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function find(id) { return byId(id) || S.extra[id] || null; }
  function fr1(x) { return (Math.round(x * 10) / 10).toFixed(1).replace('.', ','); }
  function pct(x) { return Math.max(1, Math.min(99, Math.round(x * 100))) + '\u00a0%'; } // jamais 0 ni 100 % : une prévision n'est pas une certitude
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function kind(t) { return t.type === 'serie' ? 'Série' : 'Film'; }
  function busy() { return ds().busy || S.busy; }
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function demoOn() { return !!D && cp().etat === 'deconnecte'; }
  function M() { return demoOn() ? S.dm : S.model; }
  function P(t) { var k = t.id + '|' + (t.maj || 0); if (!memoP[k]) memoP[k] = E.predict(M(), t); return memoP[k]; }
  function ownNote(t) {
    if (t.statut === 'deja_vu') return null; // Déjà vu n'est jamais une note
    if (!E.isRated(t)) return null;
    var g = E.target(t); return g ? g.y : null;
  }
  function toast(msg, isErr) {
    var d = document.createElement('div'); d.className = 'toast' + (isErr ? ' err' : ''); d.textContent = msg;
    $toasts.appendChild(d); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, isErr ? 4500 : 2600);
  }
  function errMsg(e) {
    var c = e && e.code;
    if (c === 'cancelled') return null;
    if (c === 'non_connecte' || c === 'bad_token') return 'Ta session a expiré. Déconnecte-toi puis reconnecte-toi.';
    if (c === 'network') return 'La recherche ne répond pas. Vérifie ta connexion.';
    if (c === 'rate_limited') return 'La recherche demande de ralentir. Attends une minute, puis réessaie.';
    return "La recherche n'a pas pu répondre" + (e && (e.code || e.message) ? ' (' + (e.code || e.message) + ')' : '') + '. Réessaie dans un instant.';
  }
  var UNAVAILABLE = 'La recherche est momentanément indisponible : tes notes et les recommandations existantes restent utilisables.';
  function safeUrl(u) { return typeof u === 'string' && /^https:\/\//i.test(u) ? u : null; }

  /* ---------- affiches générées ---------- */
  var HUES = { eni: [196, 62], emp: [352, 66], ruse: [30, 52], com: [24, 82], ado: [268, 48], act: [214, 10] };
  var posterMemo = {};
  function hsl(h, s, l, a) { return 'hsla(' + Math.round(h) + ',' + Math.round(s) + '%,' + Math.round(l) + '%,' + (a == null ? 1 : a) + ')'; }
  function wrapTitle(title) {
    var words = String(title || '').toUpperCase().split(/\s+/).filter(Boolean);
    var sizes = [58, 50, 44, 38, 32, 28, 24];
    for (var s = 0; s < sizes.length; s++) {
      var fs = sizes[s], max = Math.floor(168 / (0.56 * fs)), lines = [], cur = '', ok = true;
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        if (w.length > max) { ok = false; break; }
        if (!cur) cur = w; else if ((cur + ' ' + w).length <= max) cur += ' ' + w; else { lines.push(cur); cur = w; }
      }
      if (cur) lines.push(cur);
      if (ok && lines.length <= 4) return { fs: fs, lines: lines };
    }
    var fs2 = 24, mx = Math.floor(168 / (0.56 * fs2)), ls = [], c = '';
    words.forEach(function (w) { if (w.length > mx) w = w.slice(0, mx - 1) + '…'; if (!c) c = w; else if ((c + ' ' + w).length <= mx) c += ' ' + w; else { ls.push(c); c = w; } });
    if (c) ls.push(c);
    if (ls.length > 4) { ls = ls.slice(0, 4); ls[3] = ls[3].slice(0, mx - 1) + '…'; }
    return { fs: fs2, lines: ls };
  }
  function dominant(t) {
    var order = ['eni', 'emp', 'ruse', 'com', 'ado', 'act'], best = null, bv = 0;
    order.forEach(function (k) { var v = E.tv(t, k); if (v > bv) { bv = v; best = k; } });
    return best;
  }
  function motif(dom, h, s, id, hv) {
    var m = hsl(h, Math.min(80, s + 10), 78, 1), o = '';
    var i, j;
    if (dom === 'eni') {
      for (i = 0; i < 9; i++) o += '<circle cx="' + (100 + i * 1.6) + '" cy="' + (112 - i * 1.2) + '" r="' + (12 + i * 13) + '" fill="none" stroke="' + m + '" stroke-width="' + (1.4 + (i % 3) * 0.8) + '" opacity="' + (0.62 - i * 0.05).toFixed(2) + '"/>';
    } else if (dom === 'ruse') {
      o += '<g transform="rotate(45 100 112)">';
      for (i = 0; i < 9; i++) for (j = 0; j < 9; j++) if ((i + j) % 2 === 0) o += '<rect x="' + (-12 + i * 28) + '" y="' + (-24 + j * 28) + '" width="28" height="28" fill="' + m + '" opacity=".16"/>';
      o += '</g><circle cx="100" cy="112" r="26" fill="none" stroke="' + m + '" stroke-width="2" opacity=".6"/>';
    } else if (dom === 'emp') {
      for (i = 0; i < 7; i++) { var w = 176 - i * 25, h2 = w * 1.18; o += '<rect x="' + (100 - w / 2) + '" y="' + (128 - h2 / 2) + '" width="' + w + '" height="' + h2 + '" fill="none" stroke="' + m + '" stroke-width="2" opacity="' + (0.2 + i * 0.07).toFixed(2) + '"/>'; }
      o += '<rect x="90" y="112" width="20" height="24" fill="' + m + '" opacity=".5"/>';
    } else if (dom === 'com') {
      for (i = 0; i < 7; i++) for (j = 0; j < 6; j++) { var r = 4 + ((hv >> (i + j)) & 7) * 1.1 + j * 0.9; o += '<circle cx="' + (18 + i * 27) + '" cy="' + (30 + j * 28) + '" r="' + r.toFixed(1) + '" fill="' + m + '" opacity="' + (0.16 + ((i * j) % 3) * 0.07).toFixed(2) + '"/>'; }
    } else if (dom === 'ado') {
      o += '<mask id="m' + id + '"><rect width="200" height="300" fill="#fff"/><circle cx="148" cy="84" r="52" fill="#000"/></mask>';
      o += '<circle cx="114" cy="104" r="64" fill="' + m + '" opacity=".78" mask="url(#m' + id + ')"/>';
      [[36, 52, 2.4], [60, 30, 1.8], [168, 156, 2.2], [24, 130, 1.6], [150, 40, 2.4]].forEach(function (s2) { o += '<circle cx="' + s2[0] + '" cy="' + s2[1] + '" r="' + s2[2] + '" fill="#fff" opacity=".8"/>'; });
    } else if (dom === 'act') {
      o += '<g transform="rotate(-26 100 120)">';
      for (i = 0; i < 10; i++) { var y = 10 + i * 24 + ((hv >> i) & 5), sw = 3 + ((i * 7 + hv) % 5) * 3; o += '<rect x="' + (-60 + ((i * 37) % 50)) + '" y="' + y + '" width="' + (180 + ((i * 53 + hv) % 90)) + '" height="' + sw + '" fill="' + m + '" opacity="' + (0.16 + (i % 4) * 0.07).toFixed(2) + '"/>'; }
      o += '</g>';
    } else {
      for (i = 0; i < 12; i++) o += '<rect x="' + (12 + i * 15) + '" y="' + (40 + ((hv >> i) & 7) * 6) + '" width="5" height="' + (80 + ((hv >> (i + 3)) & 7) * 16) + '" fill="' + m + '" opacity=".2"/>';
    }
    return o;
  }
  function posterSvg(t) {
    var key = t.id + '|' + t.titre + '|' + t.annee + '|' + t.type + '|' + JSON.stringify(t.t || {});
    if (posterMemo[key]) return posterMemo[key];
    var hv = hash(t.id || t.titre), dom = dominant(t);
    var base = dom ? HUES[dom] : [hv % 360, 40];
    var h = base[0] + ((hv % 17) - 8), s = base[1], id = 'p' + hv.toString(36);
    var w = wrapTitle(t.titre), lh = w.fs * 0.94, y0 = 254 - (w.lines.length - 1) * lh;
    var txt = w.lines.map(function (l, i) { return '<tspan x="16" y="' + (y0 + i * lh).toFixed(1) + '">' + esc(l) + '</tspan>'; }).join('');
    var sat = dom === 'com' ? 80 : s;
    var svg = '<svg class="poster" viewBox="0 0 200 300" role="img" aria-label="Affiche de ' + esc(t.titre) + '" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><linearGradient id="g' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + hsl(h, sat, dom === 'com' ? 40 : 33) + '"/><stop offset="1" stop-color="' + hsl(h + 14, Math.min(100, sat + 6), dom === 'com' ? 14 : 9) + '"/></linearGradient>' +
      '<linearGradient id="b' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".78"/></linearGradient>' +
      '<radialGradient id="s' + id + '" cx=".3" cy=".05" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="c' + id + '"><rect width="200" height="300" rx="10"/></clipPath></defs>' +
      '<g clip-path="url(#c' + id + ')"><rect width="200" height="300" fill="url(#g' + id + ')"/>' + motif(dom, h, sat, id, hv) +
      '<rect width="200" height="300" fill="url(#s' + id + ')"/><rect y="110" width="200" height="190" fill="url(#b' + id + ')"/>' +
      '<rect x="16" y="266" width="28" height="2.5" fill="' + hsl(h, 80, 80, 0.9) + '"/>' +
      '<text style="font-family:\'Big Shoulders Display\',Oswald,\'Arial Narrow\',Impact,sans-serif;font-weight:900" font-size="' + w.fs + '" fill="#fff" letter-spacing=".5">' + txt + '</text>' +
      '<text x="16" y="287" font-size="17" font-weight="700" fill="#fff" fill-opacity=".78" style="font-family:Manrope,system-ui,sans-serif">' + esc(t.annee || '') + ' · ' + kind(t) + '</text>' +
      '<rect x="2.5" y="2.5" width="195" height="295" rx="8" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.5"/></g></svg>';
    posterMemo[key] = svg;
    return svg;
  }

  var fbMap = {};
  function poster(t) {
    var u = safeUrl(t.poster);
    if (!u) return posterSvg(t);
    var k = String(t.id || t.titre);
    fbMap[k] = t;
    return '<img class="poster poster-img" loading="lazy" decoding="async" src="' + esc(u) + '" alt="Affiche de ' + esc(t.titre) + '" data-fb="' + esc(k) + '">';
  }

  /* ---------- briques ---------- */
  function ring(val, frac, cls, label) {
    var size = 100, r = 44, C = 2 * Math.PI * r, f = clamp(frac, 0, 1);
    return '<span class="ring ' + (cls || '') + '" role="img" aria-label="' + esc(label) + '"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="rk" cx="50" cy="50" r="' + r + '" stroke-width="8"/><circle class="rf" cx="50" cy="50" r="' + r + '" stroke-width="8" stroke-dasharray="' + (f * C).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 50 50)"/></svg><b>' + esc(val) + '</b></span>';
  }
  /* Un seul chiffre partout : la note prévue (« 8,5 » en grand, « /10 » en petit). Jamais de pourcentage. */
  function noteNb(m, cls, label) {
    return '<span class="nb' + (cls ? ' ' + cls : '') + '" role="img" aria-label="' + esc(label || 'Tu lui mettrais ' + fr1(m) + ' sur 10') + '"><b aria-hidden="true">' + fr1(m) + '</b><small aria-hidden="true">/10</small></span>';
  }
  var EYE_I = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  function eyeBtn(t) { return '<button class="eyeb" type="button" data-act="dejavu" data-id="' + esc(t.id) + '" aria-label="Déjà vu : ne plus me le proposer"><span>' + EYE_I + '</span></button>'; }
  /* Badge « Valeur sûre » : jamais pour un titre hors des abonnements de la personne ; un toucher ouvre l'explication. */
  function inAbos(t) { var pl = settings().plateformes; return !pl.length || (t.plateformes || []).some(function (x) { return pl.indexOf(x) >= 0; }); }
  function sureBtn(t, ecr) {
    var ecran = ecr || ORIG[S.route] || 'pour_toi';
    return '<button class="bdg" type="button" data-act="sure" data-id="' + esc(t.id) + '" data-ecran="' + esc(ecran) + '" aria-label="Valeur sûre : comprendre ce badge"><span class="tag tag-sur">Valeur sûre <i aria-hidden="true">i</i></span></button>';
  }
  function dbar(v, scale, lo, hi) {
    var w = Math.min(50, Math.abs(v) / scale * 50), left = v >= 0 ? 50 : 50 - w;
    var h = '<span class="dbar"><i class="dz"></i><i class="db ' + (v >= 0 ? 'pos' : 'neg') + '" style="left:' + left.toFixed(1) + '%;width:' + w.toFixed(1) + '%"></i>';
    if (lo != null) { var a = 50 + clamp(lo / scale * 50, -50, 50), b = 50 + clamp(hi / scale * 50, -50, 50); h += '<i class="dw" style="left:' + a.toFixed(1) + '%;width:' + (b - a).toFixed(1) + '%"></i>'; }
    return h + '</span>';
  }
  function sgn(v) { return (v >= 0 ? '+' : '−') + fr1(Math.abs(v)); }
  function meta(t) { return esc(t.annee) + ' · ' + kind(t) + (t.pays ? ' · ' + esc(t.pays) : ''); }
  function badgeFor(t, slot, x) {
    if (!inAbos(t)) return '';
    if (slot === 'duo') return x && x.p.sure && x.q && x.q.sure ? sureBtn(t) : '';
    return M() && t.statut !== 'vu' && E.predict(M(), t).sure ? sureBtn(t) : '';
  }
  /* Résumé court, coupé à quelques lignes ; le texte complet est dans la fiche. */
  function resumeP(t, cls) { return t.resume ? '<p class="' + cls + '">' + esc(t.resume) + '</p>' : ''; }
  /* Où le voir : les plateformes en France, ou « hors abonnement » quand TMDB n'en connaît aucune. */
  function platLine(t) {
    var pl = t.plateformes || [];
    if (pl.length) return '<div class="cm cp">' + pl.slice(0, 2).map(esc).join(' · ') + '</div>';
    return t.tmdb && t.poster ? '<div class="cm cp muted">Hors abonnement en France</div>' : '';
  }
  function card(t, p, slot, x) {
    var duo = slot === 'duo' && x && x.q, m = duo ? Math.min(p.m, x.q.m) : p.m;
    return '<article class="card"><div class="pw"><button class="pbtn" type="button" data-act="open" data-id="' + esc(t.id) + '" aria-label="Ouvrir la fiche : ' + esc(t.titre) + '">' + poster(t) + '</button>' + eyeBtn(t) + '</div>' +
      '<div class="cb">' + noteNb(m, '', duo ? 'Vous deux, au moins ' + fr1(m) + ' sur 10' : null) + badgeFor(t, slot, x) +
      '<button class="ct" type="button" data-act="open" data-id="' + esc(t.id) + '">' + esc(t.titre) + '</button><div class="cm">' + esc(t.annee) + ' · ' + kind(t) + '</div>' + platLine(t) + '</div></article>';
  }
  function rail(id, label, items) {
    var chev = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7') + '"/></svg>'; };
    return '<div class="rail"><button class="rail-btn prev" type="button" data-act="rail" data-dir="-1" aria-label="Précédents : ' + esc(label) + '" tabindex="-1">' + chev(-1) + '</button>' +
      '<div class="track" data-row="' + esc(id) + '" role="list" aria-label="' + esc(label) + '">' + items.map(function (x) { return '<div role="listitem">' + card(x.t, x.p, x.slot, x) + '</div>'; }).join('') + '</div>' +
      '<button class="rail-btn next" type="button" data-act="rail" data-dir="1" aria-label="Suivants : ' + esc(label) + '" tabindex="-1">' + chev(1) + '</button></div>';
  }
  function banner(msg, key) { return '<div class="banner" role="alert"><span>' + esc(msg) + '</span><button type="button" data-act="dismiss" data-v="' + esc(key) + '" aria-label="Fermer ce message">Fermer</button></div>'; }
  var BUSY_TXT = { discover: 'On cherche de nouveaux titres pour toi…', identify: 'On cherche ce titre…', search: 'On cherche…', toRate: 'Je cherche des titres que tu as sans doute vus…', link: 'On complète tes titres' };
  function loader(kindName) {
    var b = busy(); if (!b || b.kind !== kindName) return '';
    var prog = '', hasP = b.total > 0;
    if (hasP) {
      var lab = (kindName === 'link' ? 'On complète tes titres : ' : 'Avancement : ') + (b.done || 0) + ' / ' + b.total;
      prog = '<div class="prog" role="progressbar" aria-label="' + esc(lab) + '" aria-valuemin="0" aria-valuemax="' + (+b.total) + '" aria-valuenow="' + (+b.done || 0) + '"><i style="width:' + Math.round(clamp((b.done || 0) / b.total, 0, 1) * 100) + '%"></i></div>';
    }
    var txt = hasP && kindName === 'link' ? 'On complète tes titres : ' + (b.done || 0) + ' / ' + b.total : (BUSY_TXT[kindName] || 'Je travaille…') + (hasP ? ' ' + (b.done || 0) + ' / ' + b.total : '');
    return '<div class="loader" role="status"><span class="spin" aria-hidden="true"></span><div class="grow"><div>' + esc(txt) + '</div>' + prog + (kindName === 'link' ? '<div class="muted small">Une seule fois, quelques secondes.</div>' : '') + '</div><b data-since="' + (b.since || Date.now()) + '">0 s</b>' + (kindName === 'link' ? '' : '<button class="btn btn-s" type="button" data-act="cancel">Annuler</button>') + '</div>';
  }
  function classe(n) { var c = E.classLabel(n); return c === 'Rejeté' ? 'Pas aimé' : c; } // les 4 notes : Adoré, Bien, Bof, Pas aimé
  function head(title, lead) { return '<h1>' + esc(title) + '</h1><p class="lead">' + lead + '</p>'; }
  var NOACC = 'Note au moins 10 titres pour mesurer la justesse';
  function sampleOn() { return ds().sampleState === 'on'; }
  function claudeNote() { return ds().sampleState === 'off' || !D ? '<p class="muted small">' + esc(UNAVAILABLE) + '</p>' : ''; }
  var ATTR = '<p class="muted small">Ce produit utilise l’API <a href="https://www.themoviedb.org" target="_blank" rel="noopener">TMDB</a> mais n’est ni approuvé ni certifié par TMDB.<br>Disponibilités : <a href="https://www.justwatch.com/fr" target="_blank" rel="noopener">JustWatch</a></p>';
  var FOCI = [[null, 'Tout'], ['eni', 'Énigme'], ['ruse', 'Ruse'], ['emp', 'Emprise'], ['com', 'Comédie chaleureuse'], ['ado', 'Surnaturel'], ['nouveau', 'Nouveautés']];

  /* ---------- compte : connexion, import, questionnaire ---------- */
  function cp() { return ds().compte || { etat: 'chargement' }; }
  function partner() { return ds().partenaire || null; }
  function partnerName() { var p = partner(); return (p && p.prenom) || 'Partenaire'; }
  function viewLoading() { return '<div class="auth"><h1>Seriiz</h1><div class="loader" role="status"><span class="spin" aria-hidden="true"></span><div class="grow">Ouverture de ton compte…</div></div></div>'; }
  var EYE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  function passField(id, bind, label, auto, val) {
    return '<div class="field"><label for="' + id + '">' + label + '</label><div class="pw"><input type="' + (S.aShow ? 'text' : 'password') + '" id="' + id + '" name="' + (auto === 'current-password' ? 'password' : id) + '" data-bind="' + bind + '" value="' + esc(val) + '" autocomplete="' + auto + '" autocapitalize="off" spellcheck="false" required>' +
      '<button type="button" class="eye" data-act="eye" aria-label="' + (S.aShow ? 'Masquer le mot de passe' : 'Afficher le mot de passe') + '" aria-pressed="' + S.aShow + '">' + EYE + '</button></div></div>';
  }
  function viewAuth() {
    var two = S.aStep === 2, h = '<div class="auth">' + (cp().etat === 'deconnecte' ? '<button class="linkbtn dback" type="button" data-act="dback">← Retour</button>' : '') + '<h1>Seriiz</h1>';
    if (demoPicks().length && cp().etat === 'deconnecte') h += '<p class="dnote" role="status">Tes ' + (demoPicks().length > 1 ? demoPicks().length + ' coups de cœur seront gardés' : 'coup de cœur sera gardé') + '.</p>';
    if (!two) {
      h += '<p class="lead">Des films et des séries choisis pour toi, avec la note que tu vas leur donner.</p><form class="form panel" data-form="auth" novalidate>' +
        '<div class="field"><label for="a-email">Adresse e-mail</label><input type="email" id="a-email" name="email" data-bind="aEmail" value="' + esc(S.aEmail) + '" autocomplete="username" inputmode="email" autocapitalize="off" spellcheck="false" required></div>' +
        passField('a-pass', 'aPass', 'Mot de passe', 'current-password', S.aPass);
      if (S.aErr) h += '<div class="banner" role="alert" style="margin:0"><span>' + esc(S.aErr) + '</span></div>';
      h += '<button class="btn btn-p" type="submit"' + (S.aBusy ? ' disabled' : '') + '>' + (S.aBusy ? 'Un instant…' : 'Continuer') + '</button>';
      if (S.aWrong) h += '<button class="linkbtn" type="button" data-act="forgot" aria-expanded="' + S.aForgot + '">Mot de passe oublié ?</button>' + (S.aForgot ? '<p class="fnote" role="status">Demande à Aubin : depuis son tableau de bord, il te donne un mot de passe provisoire. Tu pourras le changer ensuite.</p>' : '');
      else h += '<p class="fnote">Pas encore de compte ? Choisis d’abord quelques titres : tu gardes ensuite ton compte avec un code envoyé par e-mail.</p>';
      return h + '</form>' + ATTR + '</div>';
    }
    h += '<h2 style="margin:6px 0 0">Aucun compte avec cette adresse</h2><p class="lead">Un compte se crée avec un code envoyé par e-mail, après avoir choisi quelques titres.</p>' +
      '<p style="margin:0;overflow-wrap:anywhere"><b>' + esc(S.aEmail.trim()) + '</b></p>' +
      '<button class="btn btn-p" type="button" data-act="dback">Commencer par choisir des titres</button>' +
      '<button class="linkbtn" type="button" data-act="notme">Ce n’est pas mon adresse</button>' + ATTR + '</div>';
    return h;
  }
  var AUTH_ERR = { deja_inscrit: 'Cette adresse a déjà un compte.', mot_de_passe: '8 caractères minimum.', email: 'Adresse e-mail invalide.', prenom: 'Indique ton prénom.', trop_essais: 'Trop d’essais depuis cette connexion, réessaie dans une heure.', reseau: 'Pas de connexion au serveur.', identifiants: 'Mot de passe incorrect.', reserve: 'Cette action est réservée.', confirme: 'Les deux mots de passe ne sont pas identiques.', abonnement_actif: 'Ton abonnement Seriiz+ est encore actif. Arrête-le d’abord dans Profil, puis supprime ton compte.' };
  function authErr(e) { return AUTH_ERR[e && e.code] || 'Une erreur est survenue. Réessaie dans un instant.'; }
  function doAuth() {
    if (S.aBusy || !D) return;
    var email = (S.aEmail || '').trim(), pw = S.aPass || '';
    if (!email || !/^\S+@\S+$/.test(email)) { S.aErr = AUTH_ERR.email; render(); return; }
    if (!pw) { S.aErr = 'Saisis ton mot de passe.'; render(); return; }
    S.aBusy = true; S.aErr = null; S.aWrong = false; S.aForgot = false; render();
    var p; try { p = D.connecter(email, pw); } catch (e) { p = Promise.reject(e); }
    Promise.resolve(p).then(function () { S.aBusy = false; S.aPass = ''; S.aPass2 = ''; S.aShow = false; ev('connexion'); resetQ(); onChange(); afterAuth(); }, function (e) {
      if (!e || e.code !== 'identifiants') { S.aBusy = false; S.aErr = authErr(e); render(); return; }
      S.aBusy = false; S.aErr = AUTH_ERR.identifiants; S.aWrong = true; render();
    });
  }
  function viewImport() {
    var n = (ds().importLocal && ds().importLocal.n) || 0;
    return '<div class="auth"><h1>Bienvenue</h1><section class="panel" aria-labelledby="imp-h"><h2 id="imp-h">Tes notes sont déjà là</h2><p>Tu as déjà des notes Seriiz sur cet appareil (' + n + ' titre' + (n > 1 ? 's' : '') + '). Les reprendre dans ton compte ?</p>' +
      (S.err.imp ? '<div class="banner" role="alert"><span>' + esc(S.err.imp) + '</span></div>' : '') +
      '<div class="form"><button class="btn btn-p" type="button" data-act="importlocal"' + (S.impBusy ? ' disabled' : '') + '>' + (S.impBusy ? 'Reprise en cours…' : 'Reprendre mes notes') + '</button><button class="btn" type="button" data-act="noimport"' + (S.impBusy ? ' disabled' : '') + '>Non, faire le questionnaire</button></div></section></div>';
  }
  function resetQ() { S.qStep = 1; S.qFormat = 'les deux'; S.qPlats = []; S.qTout = true; S.qRep = {}; S.qNotes = {}; S.qBusy = false; S.qErr = null; }
  var QDEF = [
    ['eni', 'Une énigme qui t’obsède, un jeu à règles', 'Dark, Squid Game'],
    ['ruse', 'Le plus malin qui gagne par la ruse', 'La Casa de Papel, Lupin'],
    ['emp', 'Une emprise qui se resserre sur une vie ordinaire', 'You, Mon petit renne'],
    ['com', 'Une comédie chaleureuse, sans cynisme', 'Intouchables, Friends'],
    ['ado', 'Adolescence et surnaturel', 'Stranger Things, Mercredi'],
    ['act', 'Le grand spectacle d’action', 'Fast & Furious, Avatar'],
    ['sat', 'La satire, l’humour grinçant', 'The Office, The Dictator'],
    ['proc', 'Une enquête bouclée à chaque épisode', 'Esprits criminels, Mentalist'],
    ['lent', 'Les histoires lentes et contemplatives', 'The Crown, Severance'],
    ['ryt', 'Un retournement à chaque épisode', 'Prison Break, You'],
    ['real', 'Les thrillers réalistes à rebondissements', 'Gone Girl, Double piège'],
    ['fin', 'Une histoire qui a une vraie fin', 'Les mini-séries']
  ];
  var SCALE = [[-2, 'Je déteste', 'dn'], [-1, 'Bof', ''], [0, 'Égal', ''], [1, 'J’aime', 'up'], [2, 'J’adore', 'up']];
  function qCount() { var n = 0; Object.keys(S.qNotes).forEach(function (k) { if (S.qNotes[k].etoiles) n++; }); return n; }
  function slug(norm) { return norm; }
  function norm0(x) { return String(x || '').normalize ? String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() : String(x || '').toLowerCase(); }
  function viewQuestionnaire() {
    var c = cp(), step = S.qStep, h = '<div class="q">';
    h += '<div class="q-top">' + (step > 1 ? '<button class="btn btn-s" type="button" data-act="qback" aria-label="Étape précédente">← Retour</button>' : (S.redo ? '<button class="btn btn-s" type="button" data-act="qcancel">Annuler</button>' : '')) +
      '<div class="grow"><div class="q-step">Étape ' + step + ' sur 3</div><div class="prog" role="progressbar" aria-label="Progression du questionnaire" aria-valuemin="0" aria-valuemax="3" aria-valuenow="' + step + '"><i style="width:' + Math.round(step / 3 * 100) + '%"></i></div></div></div>';
    if (step === 1) {
      var prenom = c.prenom || (ds().profil && ds().profil.prenom) || '';
      h += '<h1>Bienvenue' + (prenom ? ' ' + esc(prenom) : '') + '</h1><p class="lead">Trois questions rapides pour te connaître dès le premier jour.</p>';
      h += '<section class="panel" aria-labelledby="qf"><h2 id="qf">Plutôt films, plutôt séries ?</h2><div class="chips" role="group" aria-labelledby="qf" style="margin-top:10px">' + [['films', 'Films'], ['series', 'Séries'], ['les deux', 'Les deux']].map(function (x) { return '<button class="chip" type="button" data-act="qformat" data-v="' + esc(x[0]) + '" aria-pressed="' + (S.qFormat === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div></section>';
      h += '<section class="panel" style="margin-top:14px" aria-labelledby="qp"><h2 id="qp">Tes abonnements</h2><div class="chips" role="group" aria-labelledby="qp" style="margin-top:10px">' + (F.PLATFORMS || []).map(function (p) { return '<button class="chip" type="button" data-act="qplat" data-v="' + esc(p) + '" aria-pressed="' + (S.qPlats.indexOf(p) >= 0) + '">' + esc(p) + '</button>'; }).join('') + '</div>' +
        '<label class="sw" style="margin-top:10px"><input type="checkbox" data-act="qtout"' + (S.qTout ? ' checked' : '') + '><span><b>Je regarde sur toutes les plateformes</b></span></label></section>';
      h += '<div style="margin-top:20px"><button class="btn btn-p" type="button" data-act="qnext">Continuer</button></div>';
      if (/aubin/.test(norm0(prenom))) h += '<div style="margin-top:12px"><button class="linkbtn" type="button" data-act="aubin"' + (S.qBusy ? ' disabled' : '') + '>Je suis Aubin : charger mon profil de départ</button></div>';
      if (S.qErr) h += '<div class="banner" role="alert" style="margin-top:12px"><span>' + esc(S.qErr) + '</span></div>';
    } else if (step === 2) {
      h += '<h1>Ce qui te fait aimer un titre</h1><p class="lead">Pour chaque goût, dis ce que tu en penses. Sans réponse, c’est « Égal ».</p>';
      QDEF.forEach(function (d) {
        var v = S.qRep[d[0]];
        h += '<section class="mech" aria-labelledby="m-' + d[0] + '"><h3 id="m-' + d[0] + '">' + esc(d[1]) + '</h3><p class="ex">Par exemple : ' + esc(d[2]) + '</p><div class="scale" role="group" aria-labelledby="m-' + d[0] + '">' +
          SCALE.map(function (x) { return '<button class="cls ' + x[2] + '" type="button" data-act="qrep" data-id="' + d[0] + '" data-v="' + x[0] + '" aria-pressed="' + (v === x[0]) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div></section>';
      });
      h += '<div style="margin:20px 0 0"><button class="btn btn-p" type="button" data-act="qnext">Continuer</button></div>';
    } else {
      var n = qCount(), ids = F.ONBOARD || [];
      h += '<h1>Note ce que tu as déjà vu</h1><p class="lead">Un titre que tu n’as pas vu ? Passe-le : seuls tes avis comptent.</p><div class="ogrid">';
      ids.forEach(function (id) {
        var t = F.libraryTitle && F.libraryTitle(id); if (!t) return;
        var cur = S.qNotes[id], e = esc(id);
        h += '<article class="otile' + (cur && cur.etoiles ? ' done' : '') + '"><div>' + poster(t) + '</div><div class="ot">' + esc(t.titre) + '</div><div class="oa" role="group" aria-label="Ta note pour ' + esc(t.titre) + '">' +
          [[4, 'Adoré'], [3, 'Bien'], [2, 'Bof'], [1, 'Pas aimé']].map(function (c2) { return '<button class="cls c' + c2[0] + '" type="button" data-act="qnote" data-id="' + e + '" data-v="' + c2[0] + '" aria-pressed="' + !!(cur && cur.etoiles === c2[0]) + '">' + c2[1] + '</button>'; }).join('') +
          '<button class="cls full" type="button" data-act="qnote" data-id="' + e + '" data-v="passe" aria-pressed="' + !!(cur && cur.statut === 'passe') + '">Pas vu</button></div></article>';
      });
      h += '</div><div class="qbar"><div class="ct2" role="status" aria-live="polite"><b>' + n + ' note' + (n > 1 ? 's' : '') + '</b>' + (n >= 10 ? ' : parfait' : ' : encore ' + (10 - n) + ' pour des recommandations fiables') + '</div>' +
        '<button class="btn btn-p" type="button" data-act="qfinish"' + (n < 5 || S.qBusy ? ' disabled' : '') + '>' + (S.qBusy ? 'Un instant…' : n >= 10 ? 'Parfait' : 'Terminer') + '</button></div>';
      if (S.qErr) h += '<div class="banner" role="alert" style="margin-top:12px"><span>' + esc(S.qErr) + '</span></div>';
    }
    return h + '</div>';
  }
  function qFinish() {
    if (S.qBusy || qCount() < 5 || !D) return;
    var rep = {}; QDEF.forEach(function (d) { rep[d[0]] = S.qRep[d[0]] == null ? 0 : S.qRep[d[0]]; });
    var notes = Object.keys(S.qNotes).map(function (id) { var x = S.qNotes[id]; return x.etoiles ? { id: id, etoiles: x.etoiles } : { id: id, statut: 'passe' }; });
    S.qBusy = true; S.qErr = null; render();
    var p; try { p = D.terminerQuestionnaire({ reponses: rep, format: S.qFormat, plateformes: S.qPlats.slice(), toutAcces: S.qTout, notes: notes }); } catch (e) { p = Promise.reject(e); }
    Promise.resolve(p).then(function () {
      ev('questionnaire_fini');
      notes.forEach(function (n) { if (n.etoiles) ev('note', { origine: 'questionnaire', etoiles: n.etoiles, recommande: false, sur: false }); });
      S.qBusy = false; S.redo = false; S.type = 'tout'; S.mine = false; ds().besoinQuestionnaire = false;
      resetQ(); S.sig = null; try { refreshModel(); } catch (e) { if (window.console) console.error(e); }
      if (location.hash !== '#pour-toi') location.hash = '#pour-toi'; else route();
      render(); discover();
    }, function () { S.qBusy = false; S.qErr = 'Enregistrement impossible pour le moment. Réessaie.'; render(); });
  }
  /* Lot 2 : l'accueil sans compte (îlot « accueil ») remplace la démo, le questionnaire et l'inscription. */
  function accueilGate() {
    var c = cp(), I = window.Flair && window.Flair.ilots;
    if (!I || !I.accueilVoulu) return null;
    try {
      var d = ds(), voulu = I.accueilVoulu({ etat: c.etat, anonyme: c.anonyme === true, userId: c.userId, besoin: !!d.besoinQuestionnaire && !d.importLocal, ecranAuth: S.dScreen === 'auth' });
      return voulu ? '<div data-ilot="accueil"' + (S.redo ? ' data-redo="1"' : '') + '></div>' : null;
    } catch (e) { if (window.console) console.error(e); return null; }
  }
  function accountGate() {
    var c = cp(), d = ds();
    if (!D) return null;
    if (c.etat === 'chargement') return viewLoading();
    var ac = accueilGate(); if (ac) return ac;
    if (c.etat !== 'connecte') return (c.etat === 'deconnecte' && S.dScreen === 'demo') ? viewDemo() : viewAuth();
    if (d.importLocal) return viewImport();
    if (d.besoinQuestionnaire) return viewQuestionnaire();
    return null;
  }

  /* ---------- démo sans compte ---------- */
  var DEMO_KEY = 'flair:demo', dIdx = null;
  function demoLoad() {
    if (S.demo) return S.demo;
    var o = null; try { o = JSON.parse(localStorage.getItem(DEMO_KEY)); } catch (e) { }
    var ok = function (a) { return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string'; }) : []; };
    S.demo = { picks: ok(o && o.picks), aVoir: ok(o && o.aVoir) };
    if (S.demo.picks.length >= 3) S.dScrolled = true;
    return S.demo;
  }
  function demoSave() { try { localStorage.setItem(DEMO_KEY, JSON.stringify(S.demo)); } catch (e) { } }
  function demoPicks() { return demoLoad().picks; }
  function dPool() {
    if (dIdx) return dIdx;
    var pool = F.demoPool ? F.demoPool() : [], by = {}, list = pool.map(function (t) {
      by[t.id] = t;
      return { t: t, a: E.norm(t.titre), b: E.norm(t.original || ''), w: (t.votes || 0) + (t.notoriete || 0) * 1e5 };
    });
    dIdx = { pool: pool, by: by, list: list };
    return dIdx;
  }
  function dTitle(id) { var x = dPool(); return x.by[id] || (F.libraryTitle && F.libraryTitle(id)) || null; }
  function demoCompute() {
    var d = demoLoad(), picks = d.picks.map(dTitle).filter(Boolean);
    if (picks.length < 3 || !E) { S.dm = null; S.dItems = []; return; }
    var r = E.demo(picks, dPool().pool, { n: 12 });
    S.dm = r.model; S.dItems = r.items;
    r.items.forEach(function (x) { S.extra[x.t.id] = x.t; });
  }
  var HEART = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 2.9 4.5 6.5 4.5c2.1 0 3.7 1.1 5.5 3.1 1.8-2 3.4-3.1 5.5-3.1 3.6 0 5.6 3.7 4.1 7.2C19.5 16.4 12 21 12 21z"/></svg>';
  function dTileH(t) {
    var on = demoLoad().picks.indexOf(t.id) >= 0;
    return '<button class="dtile" type="button" data-act="dpick" data-id="' + esc(t.id) + '" aria-pressed="' + on + '" aria-label="J’adore : ' + esc(t.titre) + '"><span class="dp">' + poster(t) + '<span class="dheart" aria-hidden="true">' + HEART + '</span></span><span class="dtt">' + esc(t.titre) + '</span></button>';
  }
  function dCard(x) {
    var t = x.t, p = x.p, voir = demoLoad().aVoir.indexOf(t.id) >= 0;
    return '<div role="listitem"><article class="card"><div class="pw"><button class="pbtn" type="button" data-act="open" data-id="' + esc(t.id) + '" aria-label="Ouvrir la fiche : ' + esc(t.titre) + '">' + poster(t) + '</button>' + (voir ? '<span class="tags"><span class="tag">À voir</span></span>' : '') + '</div>' +
      '<div class="cb">' + noteNb(p.m) + '<button class="ct" type="button" data-act="open" data-id="' + esc(t.id) + '">' + esc(t.titre) + '</button><div class="cm">' + esc(t.annee) + ' · ' + kind(t) + '</div>' + platLine(t) +
      '<p class="cr dx">' + esc(E.explain(p, t)) + '</p></div></article></div>';
  }
  function dResultsH() {
    if (demoLoad().picks.length < 3 || !S.dItems.length) return '';
    return '<h2 id="d-rh">Pour toi, d’après tes coups de cœur</h2><p class="muted small" style="margin:0 0 8px">Calculé sur ton téléphone, en une fraction de seconde. Plus tu en touches, plus c’est juste.</p><div class="track dtrack" role="list" aria-label="Recommandations">' + S.dItems.map(dCard).join('') + '</div>';
  }
  function dProgH() {
    var n = demoLoad().picks.length;
    return n >= 3 ? '<b>' + n + ' coups de cœur</b> · touches-en d’autres pour affiner' : '<b>' + n + ' / 3</b> coups de cœur';
  }
  function dChipsH() {
    return demoLoad().picks.map(function (id) { var t = dTitle(id); return t ? '<button class="chip dchip" type="button" data-act="dunpick" data-id="' + esc(id) + '" aria-label="Retirer : ' + esc(t.titre) + '">' + esc(t.titre) + ' <span aria-hidden="true">✕</span></button>' : ''; }).join('');
  }
  function dBarH() {
    if (demoLoad().picks.length < 3) return '';
    return '<div class="dcta"><div class="dct"><b>Garde tes recommandations</b><span>Tes coups de cœur seront gardés.</span></div><button class="btn btn-p" type="button" data-act="dsignup">Créer mon compte · 20 s</button></div>';
  }
  function dSearchH() {
    var q = E.norm(S.dQ || '');
    if (q.length < 1) return '';
    var res = dPool().list.filter(function (x) { return x.a.indexOf(q) >= 0 || x.b.indexOf(q) >= 0; });
    res.sort(function (a, b) { var sa = (a.a.indexOf(q) === 0 || a.b.indexOf(q) === 0) ? 1 : 0, sb = (b.a.indexOf(q) === 0 || b.b.indexOf(q) === 0) ? 1 : 0; return sb - sa || b.w - a.w; });
    res = res.slice(0, 12);
    if (!res.length) return '<p class="muted small" role="status">Aucun titre trouvé dans la démo. Avec un compte, tu cherches dans tous les titres.</p>';
    return '<div class="dgrid dsr" role="group" aria-label="Résultats de la recherche">' + res.map(function (x) { return dTileH(x.t); }).join('') + '</div>';
  }
  function viewDemo() {
    demoLoad(); demoCompute();
    var tiles = (F.ONBOARD || []).map(function (id) { var t = dTitle(id); return t ? dTileH(t) : ''; }).join('');
    return '<div class="demo"><section aria-labelledby="d-h"><h1 id="d-h">Choisis 3 titres que tu adores.</h1><p class="lead">On te dit aussitôt ce que tu vas aimer, et pourquoi. Sans compte.</p>' +
      '<div class="field dsearch"><label class="sr" for="d-q">Chercher un titre</label><input type="search" id="d-q" value="' + esc(S.dQ) + '" placeholder="Chercher un titre : Lupin, Dark…" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></div>' +
      '<div id="d-sres" aria-live="polite">' + dSearchH() + '</div>' +
      '<div class="dprog" id="d-prog" role="status" aria-live="polite">' + dProgH() + '</div><div class="dchips" id="d-chips">' + dChipsH() + '</div>' +
      '<div class="dgrid" id="d-grid">' + tiles + '</div></section>' +
      '<section class="dres" id="d-results" aria-labelledby="d-rh" tabindex="-1">' + dResultsH() + '</section>' +
      '<div id="d-bar">' + dBarH() + '</div></div>';
  }
  function dSync(fromPick) {
    var d = demoLoad();
    Array.prototype.forEach.call($view.querySelectorAll('[data-act="dpick"]'), function (b) { b.setAttribute('aria-pressed', d.picks.indexOf(b.getAttribute('data-id')) >= 0 ? 'true' : 'false'); });
    var set = function (id, h) { var n = document.getElementById(id); if (n) n.innerHTML = h; };
    set('d-prog', dProgH()); set('d-chips', dChipsH()); set('d-results', dResultsH()); set('d-bar', dBarH());
    if (fromPick && d.picks.length >= 3 && !S.dScrolled) {
      S.dScrolled = true; ev('demo_resultats', { n_coups: d.picks.length });
      var r = document.getElementById('d-results');
      if (r) { var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; requestAnimationFrame(function () { r.scrollIntoView({ behavior: rm ? 'auto' : 'smooth', block: 'start' }); }); }
    }
  }
  function dToggle(id) {
    var d = demoLoad(), i = d.picks.indexOf(id);
    if (i >= 0) d.picks.splice(i, 1); else if (d.picks.length < 30) { d.picks.push(id); if (d.picks.length === 1 && !S.dDebut) { S.dDebut = true; ev('demo_debut'); } } else return;
    demoSave(); demoCompute(); dSync(true);
  }
  function dToAuth() {
    if (S.sheetId) closeSheet();
    S.dScreen = 'auth'; S.aStep = 1; S.aErr = null; S.aWrong = false; S.aForgot = false;
    render(); window.scrollTo(0, 0);
    var f = document.getElementById('a-email'); if (f) f.focus({ preventScroll: true });
  }
  function demoActs(t) {
    var voir = demoLoad().aVoir.indexOf(t.id) >= 0;
    return '<div class="blk dact"><h3>Ce titre te tente ?</h3><button class="btn btn-p" type="button" data-act="dsignup">Crée ton compte pour noter ce titre et le garder</button>' +
      '<div class="acts3" style="margin-top:10px"><button class="chip" type="button" data-act="dvoir" data-id="' + esc(t.id) + '" aria-pressed="' + voir + '">À voir</button></div><p class="fnote" style="margin-top:8px">Sans compte, ton choix reste sur cet appareil.</p></div>';
  }
  function affineLink() {
    return '<a class="affine" href="#noter" data-act="affine">Affiner ton profil : 10 titres<span aria-hidden="true">›</span></a>';
  }
  function afterAuth() {
    var d = ds();
    if (!d.demoDone) return;
    d.demoDone = 0; S.dScreen = 'demo'; S.demo = null; S.sig = null;
    try { refreshModel(); } catch (e) { if (window.console) console.error(e); }
    if (location.hash !== '#pour-toi') location.hash = '#pour-toi'; else route();
    render(); discover();
  }

  function posterThumb(r) {
    var u = safeUrl(r.poster);
    return u ? '<img class="poster poster-img" loading="lazy" src="' + esc(u) + '" alt="Affiche de ' + esc(r.titre) + '" data-fb="' + esc('x:' + (r.tmdb ? r.tmdb.media + r.tmdb.id : r.titre)) + '">' : posterSvg(r);
  }


  /* ---------- Pour toi ---------- */
  function planCard() {
    var list = E.planner(S.model, titles(), settings().plateformes);
    if (!list.length) return '<section class="panel plan" aria-labelledby="plan-h"><h2 id="plan-h">Abonnement du mois</h2><p class="muted" style="margin:0">Pas encore assez de titres à 7,5 ou plus sur une plateforme. Trouve de nouveaux titres ou note quelques candidats pour que le calcul ait de quoi comparer.</p></section>';
    var top = list[0];
    return '<section class="panel plan" aria-labelledby="plan-h"><h2 id="plan-h">Abonnement du mois</h2><div class="plan-top"><div class="plan-name">' + esc(top.plateforme) + '</div><div><b>' + top.n + ' titre' + (top.n > 1 ? 's' : '') + '</b> à 7,5 ou plus, environ <b>' + top.heures + ' h</b> de visionnage.<br><span class="muted small">' + (top.abonne ? 'Tu es déjà abonné : garde-le.' : "Tu n'y es pas abonné : c'est la meilleure valeur pour un mois.") + '</span></div></div>' +
      '<div class="plan-list">' + list.slice(0, 5).map(function (e) { return '<div class="plan-item' + (e.abonne ? ' on' : '') + '"><b>' + esc(e.plateforme) + '</b>' + e.n + ' titre' + (e.n > 1 ? 's' : '') + ' · ' + e.heures + ' h' + (e.abonne ? ' · abonné' : '') + '</div>'; }).join('') + '</div>' +
      '<div><a class="btn btn-s" href="#liste" data-act="goplan">Voir le détail dans Ma liste</a></div></section>';
  }
  function homeRows() {
    var st = settings(), opts = { type: S.type === 'tout' ? undefined : S.type, platforms: S.mine ? st.plateformes : null, toutAcces: st.toutAcces !== false, minYear: st.epoque };
    var rows = E.rows(S.model, titles(), opts);
    if (!st.strict) {
      var pool = titles().filter(function (t) { return t.statut === 'candidat' || t.statut === 'a_voir'; });
      if (opts.type) pool = pool.filter(function (t) { return t.type === opts.type; });
      if (opts.platforms && opts.platforms.length) pool = pool.filter(function (t) { return (t.plateformes || []).some(function (p) { return opts.platforms.indexOf(p) >= 0; }); });
      var items = E.rank(S.model, pool, { n: 15, strict: false, toutAcces: st.toutAcces !== false, minYear: st.epoque });
      rows = rows.filter(function (r) { return r.id !== 'chances'; });
      if (items.length) rows.unshift({ id: 'chances', titre: 'Tes meilleurs choix', sous: 'Ta note prévue, titre par titre.', items: items });
    }
    var pls = st.plateformes;
    rows.forEach(function (r) {
      if (r.id === 'sur') {
        r.titre = 'Valeur sûre'; r.sous = 'Ta note prévue. On est très confiant pour ces titres.';
        if (pls.length) r.items = r.items.filter(function (x) { return inAbos(x.t); }); // jamais un titre hors abonnement
      } else if (r.id === 'chances') { r.titre = 'Tes meilleurs choix'; r.sous = 'Ta note prévue, titre par titre.'; }
      else if (!/note prévue/.test(r.sous)) r.sous = 'Ta note prévue · ' + r.sous;
    });
    rows = rows.filter(function (r) { return r.items.length; });
    var tg = togetherItems(opts);
    if (tg.length) { var at = 0; rows.forEach(function (r, i) { if (r.id === 'sur') at = i + 1; }); rows.splice(at, 0, { id: 'ensemble', titre: 'À regarder ensemble', sous: 'Le chiffre, c’est la note la plus basse des deux.', items: tg }); }
    return rows;
  }
  function viewPourToi() {
    /* Lot 3 : tout Pour toi vient des îlots rappel-essai, pourtoi et lendemain (ilots/pourtoi, ilots/lendemain). */
    var h = '<h1 class="pt-h1">Pour toi</h1>';
    h += '<div data-ilot="bandeau-verif" data-ou="pourtoi"></div>';
    h += '<div data-ilot="rappel-essai"></div>';
    h += '<div data-ilot="pourtoi"></div>';
    h += '<div data-ilot="lendemain"></div>';
    h += '<p style="text-align:center;margin:24px 0 0"><button class="linkbtn" type="button" data-act="gotoavis">Un avis sur Seriiz ?</button></p>';
    return h;
  }

  function viewFlairplus() { return '<div data-ilot="flairplus"></div>'; }

  /* ---------- Noter ---------- */
  function viewNoter() { return '<div data-ilot="noter"></div>'; }

  /* ---------- Ensemble ---------- */
  function inviteMsg() {
    var code = (ds().profil || {}).code_partage || '', adr = location.origin + location.pathname;
    return 'Viens voir ce qu’on aimerait regarder à deux sur Seriiz. Réponds à quelques questions : ' + adr + '#/i/' + code;
  }
  function viewEnsemble() { return '<div data-ilot="ensemble"></div>'; }
  function coupleHtml() {
    var pt = partner(), h = '';
    if (pt) {
      var st = settings(), items = togetherItems({ minYear: st.epoque });
      h += '<h2 class="cp-h">Toi et ' + esc(pt.prenom || 'ton ou ta partenaire') + '</h2>';
      if (items.length >= 5) h += '<section class="sec" aria-label="À regarder ensemble"><div class="sec-h"><h2>À regarder ensemble</h2><p>Le chiffre, c’est la note la plus basse des deux.</p></div>' + rail('ensemble', 'À regarder ensemble', items) + '</section>';
      else h += '<div class="panel emptyc"><p><b>Pas encore assez de titres en commun.</b></p><p class="muted">Plus vous notez, plus on trouve.</p><a class="btn btn-p" href="#noter">Noter 10 titres de plus</a></div>';
      return h;
    }
    if (cp().anonyme === true) return h; // compte sans e-mail : l'îlot Ensemble montre l'exemple et « Ajoute ton e-mail pour inviter quelqu’un »
    var code = (ds().profil || {}).code_partage || '';
    h += '<section class="panel inv" aria-labelledby="inv-h"><h2 id="inv-h">Regarder à deux</h2><p class="muted">Invite quelqu’un. On te montre les titres que vous aimerez tous les deux.</p><button class="btn btn-p btn-w" type="button" data-act="invite">Inviter</button>';
    if (S.invited) h += '<div class="invc"><span>Ton code : <b class="code" id="my-code">' + esc(code || '…') + '</b></span><button class="btn btn-s" type="button" data-act="copycode"' + (code ? '' : ' disabled') + '>Copier</button></div>' + (S.canShare ? '' : '<button class="btn btn-w" type="button" data-act="copymsg">Copier le message</button>');
    h += '<div class="sep"><span>ou</span></div><form data-form="link"><div class="field"><label for="p-code">J’ai un code</label><input type="text" id="p-code" data-bind="pCode" value="' + esc(S.pCode) + '" placeholder="Le code de ton ou ta partenaire" autocomplete="off" autocapitalize="characters" spellcheck="false"' + (S.pErr ? ' aria-describedby="p-err" aria-invalid="true"' : '') + '></div>' +
      (S.pErr ? '<p class="perr" id="p-err" role="alert">' + esc(S.pErr) + '</p>' : '') + '<button class="btn btn-w" type="submit"' + (S.pBusy ? ' disabled' : '') + '>Lier nos comptes</button></form></section>';
    return h;
  }
  F.ensemble = { couple: coupleHtml };
  function doInvite() {
    var msg = inviteMsg();
    S.invited = true; ev('invitation_partenaire_envoyee');
    if (navigator.share) { S.canShare = true; render(); try { Promise.resolve(navigator.share({ text: msg })).catch(function () { }); } catch (e) { } }
    else { S.canShare = false; render(); }
  }
  function copyMsg() { ev('invitation_partenaire_envoyee'); copyText(inviteMsg(), 'Message copié.'); }

  /* ---------- Chercher ---------- */
  function lrow(t, opts) {
    opts = opts || {};
    var own = ownNote(t), p = P(t), id = esc(t.id), right;
    if (own != null) right = ring(fr1(own), own / 10, 'own', 'Ta note ' + fr1(own) + ' sur 10') + '<span>' + esc(t.statut === 'abandon' ? 'Abandonné' : classe(own)) + '</span>';
    else right = noteNb(p.m, 'sm');
    return '<div class="lrow"><button class="pbtn" type="button" data-act="open" data-id="' + id + '" aria-label="Ouvrir la fiche : ' + esc(t.titre) + '">' + poster(t) + '</button><div><button class="tt" type="button" data-act="open" data-id="' + id + '">' + esc(t.titre) + '</button><div class="muted small">' + meta(t) + '</div>' +
      (opts.sub ? '<div class="muted small">' + opts.sub + '</div>' : '') + resumeP(t, 'cr cr2') + (opts.extra || '') + '</div><div class="lright">' + right + '</div></div>';
  }
  function notDV(t) { return !(t && t.statut === 'deja_vu'); }
  function viewChercher() {
    var b = busy();
    var h = head('Chercher', 'Cherche un film ou une série : on te dit la note que tu lui mettrais.');
    h += '<form class="panel row-form" data-form="search"><div class="field"><label for="q">Titre d’un film ou d’une série</label><input type="search" id="q" data-bind="q" value="' + esc(S.q) + '" placeholder="Un titre, une série…" autocomplete="off"></div><button class="btn btn-p" type="submit">Chercher</button></form>';
    if (S.searched) {
      var loc = S.local.map(function (t) { return find(t.id) || t; }).filter(notDV);
      var sansTmdb = !sampleOn();
      if (sansTmdb || (S.tmdbRes && S.tmdbQ === S.searched && !S.tmdbRes.length)) {
        h += '<section class="sec" aria-label="Résultats"><div class="sec-h"><h2>Résultats</h2><p>' + loc.length + ' résultat' + (loc.length > 1 ? 's' : '') + ' pour « ' + esc(S.searched) + ' »</p></div>';
        h += loc.length ? '<div>' + loc.map(function (t) { return lrow(t); }).join('') + '</div>' : '<p class="muted">Rien trouvé pour « ' + esc(S.searched) + ' ». Vérifie l’orthographe ou essaie un autre titre.</p>';
        h += (sansTmdb ? claudeNote() : '') + '</section>';
      }
      h += loader('search');
      if (S.tmdbRes && S.tmdbQ === S.searched) {
        h += '<section class="sec" aria-label="Résultats"><div class="sec-h"><h2>Résultats</h2><p>' + S.tmdbRes.length + ' résultat' + (S.tmdbRes.length > 1 ? 's' : '') + (S.tmdbCorr ? ' pour « ' + esc(S.tmdbCorr) + ' »' : ' pour « ' + esc(S.searched) + ' »') + '</p></div>';
        h += S.tmdbRes.length ? S.tmdbRes.map(function (r, i) {
          var known = r.connu || r.known || r.deja || (D && D.findKnown && D.findKnown(r));
          return '<div class="lrow tm"><button class="pbtn" type="button" data-act="pick" data-v="' + i + '" aria-label="Voir la prédiction : ' + esc(r.titre) + '">' + posterThumb(r) + '</button><div><button class="tt" type="button" data-act="pick" data-v="' + i + '">' + esc(r.titre) + '</button><div class="muted small">' + esc(r.annee || '') + ' · ' + kind(r) + '</div>' + (known ? '<div class="small good">déjà dans ta base</div>' : '') + '</div><div class="lright"><button class="btn btn-s" type="button" data-act="pick" data-v="' + i + '"' + (b ? ' disabled' : '') + '>Prédire</button></div></div>';
        }).join('') : '';
        h += '</section>';
      }
    } else {
      h += '<div class="empty" style="margin-top:20px"><h3>Cherche un titre</h3><p>Écris un titre, on te dit la note que tu lui mettrais.</p></div>';
    }
    h += loader('identify');
    if (S.err.search) h += banner(S.err.search, 'search');
    if (S.err.identify) h += banner(S.err.identify, 'identify');
    if (S.foundErr) h += '<div class="banner info" role="status"><span>' + esc(S.foundErr) + '</span></div>';
    var f = S.found && find(S.found);
    if (f) h += '<section class="sec panel" aria-label="Résultat"><div class="res-h">Le résultat</div>' + detail(f) + '</section>';
    return h;
  }

  /* ---------- Ma liste ---------- */
  var SEGS = [['a_voir', 'À voir'], ['je_regarde', 'Je regarde'], ['vu', 'Notés'], ['deja_vu', 'Vus, à noter'], ['ecarte', 'Pas pour moi']];
  function inSeg(t, k) { return k === 'ecarte' ? (t.statut === 'refuse' || t.statut === 'passe' || t.statut === 'pas_pour_moi' || t.statut === 'abandon') : t.statut === k; }
  function viewListe() {
    var all = titles(), nq = E.norm(S.lq);
    var h = head('Ma liste', 'Tout ce que tu as mis de côté, noté ou écarté.');
    h += '<div class="seg" role="group" aria-label="Segments">' + SEGS.map(function (s) { var n = all.filter(function (t) { return inSeg(t, s[0]); }).length; return '<button class="chip" type="button" data-act="seg" data-v="' + s[0] + '" aria-pressed="' + (S.seg === s[0]) + '">' + s[1] + ' (' + n + ')</button>'; }).join('') + '</div>';
    h += '<div class="filters"><div class="chips" role="group" aria-label="Type">' + [['tout', 'Tout'], ['film', 'Films'], ['serie', 'Séries']].map(function (x) { return '<button class="chip" type="button" data-act="ltype" data-v="' + x[0] + '" aria-pressed="' + (S.ltype === x[0]) + '">' + x[1] + '</button>'; }).join('') +
      '</div><div class="field"><label class="sr" for="lq">Chercher dans la liste</label><input type="search" id="lq" data-bind="lq" value="' + esc(S.lq) + '" placeholder="Chercher dans la liste" autocomplete="off"></div></div>';
    var list = all.filter(function (t) { return inSeg(t, S.seg) && (S.ltype === 'tout' || t.type === S.ltype) && (!nq || E.norm(t.titre + ' ' + (t.original || '')).indexOf(nq) >= 0); });
    var eff = function (t) { return ownNote(t) || 0; };
    if (S.seg === 'a_voir') list.sort(function (a, b) { return P(b).m - P(a).m; });
    else if (S.seg === 'vu') list.sort(function (a, b) { return eff(b) - eff(a) || (b.maj || 0) - (a.maj || 0); });
    else list.sort(function (a, b) { return (b.maj || 0) - (a.maj || 0); });
    if (!list.length) {
      var msg = { a_voir: 'Rien ici pour l’instant. Appuie sur « À voir » sur une recommandation pour la garder.', je_regarde: 'Rien ici pour l’instant. Appuie sur « Je regarde » quand tu commences un titre.', vu: 'Rien ici pour l’instant. Note ce que tu as vu : il apparaît ici.', deja_vu: 'Rien ici pour l’instant. Les titres vus, sans note, attendent ici.', ecarte: 'Rien ici pour l’instant. Appuie sur « Pas pour moi » pour ne plus voir un titre.' }[S.seg];
      h += '<div class="empty"><h3>Liste vide</h3><p>' + esc(msg) + '</p></div>';
    } else {
      h += '<div>' + list.map(function (t) {
        var sub = S.seg === 'vu' && t.prev ? 'On avait prévu ' + fr1(t.prev.m) : (t.raisons && t.raisons.length ? esc(t.raisons.join(', ')) : '');
        var extra = S.seg === 'deja_vu' ? '<div style="margin-top:6px;display:flex;gap:8px"><button class="btn btn-s btn-p" type="button" data-act="vunoter" data-id="' + esc(t.id) + '">Noter</button><button class="btn btn-s" type="button" data-act="retirer" data-id="' + esc(t.id) + '">Retirer</button></div>' : S.seg === 'ecarte' ? '<div style="margin-top:6px"><button class="btn btn-s" type="button" data-act="status" data-id="' + esc(t.id) + '" data-v="candidat">Remettre dans les propositions</button></div>' :
          '<div style="margin-top:6px"><button class="btn btn-s" type="button" data-act="open" data-id="' + esc(t.id) + '">' + (S.seg === 'vu' ? 'Modifier ma note' : 'Ouvrir la fiche') + '</button></div>';
        return lrow(t, { sub: sub, extra: extra });
      }).join('') + '</div>';
    }
    h += '<section class="sec" id="abo" aria-labelledby="abo-h"><div class="sec-h"><h2 id="abo-h">Abonnement du mois</h2><p>Où se trouve la plus grande valeur pour toi.</p></div>' + planFull() + '</section>';
    return h;
  }
  function planFull() {
    var list = E.planner(S.model, titles(), settings().plateformes);
    if (!list.length) return '<div class="empty">Pas encore assez de titres à 7,5 ou plus sur une plateforme.</div>';
    return '<div class="panel" style="padding:8px 12px"><table class="tbl"><thead><tr><th scope="col">Plateforme</th><th scope="col">Titres</th><th scope="col">Heures</th><th scope="col">Abonné</th></tr></thead><tbody>' +
      list.map(function (e) { return '<tr><td><b>' + esc(e.plateforme) + '</b><div class="muted small" style="font-weight:400">' + e.titres.slice(0, 3).map(function (x) { return esc(x.t.titre); }).join(', ') + '</div></td><td class="num">' + e.n + '</td><td class="num">' + e.heures + ' h</td><td>' + (e.abonne ? '<span class="good">Oui</span>' : 'Non') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }

  /* ---------- Profil ---------- */
  function viewProfil() {
    var st = settings();
    // Lot 3 : blocs 1 à 4 dans l'îlot « profil » ; réglages en lignes dépliables (une par ligne, sans jargon).
    var ui = F.pfUi = F.pfUi || { open: {}, delAbo: false };
    if (!F.pfToggle) { F.pfToggle = true; $view.addEventListener('toggle', function (e) { var dt = e.target, k = dt && dt.getAttribute && dt.getAttribute('data-k'); if (k && dt.tagName === 'DETAILS') F.pfUi.open[k] = dt.open; }, true); }
    var chev = '<svg class="pf-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
    function ln(k, titre, corps, cls) { return '<details class="pf-ligne' + (cls ? ' ' + cls : '') + '" data-k="' + k + '"' + (ui.open[k] ? ' open' : '') + '><summary><span class="pf-ligne-t">' + titre + '</span>' + chev + '</summary><div class="pf-corps">' + corps + '</div></details>'; }
    var plats = F.PLATFORMS || [];
    var h = '<div class="pf-page"><h1>Profil</h1><div data-ilot="profil"></div>';
    h += '<section class="pf-reglages" aria-labelledby="set-h"><h2 id="set-h">Réglages</h2><div class="pf-liste"><div class="pf-liste-in">' +
      '<div data-ilot="flairplus-ligne"></div>' +
      ln('plateformes', 'Mes plateformes', '<div class="chips" role="group" aria-label="Mes plateformes">' + (plats.length ? plats.map(function (p) { return '<button class="chip" type="button" data-act="plat" data-v="' + esc(p) + '" aria-pressed="' + (st.plateformes.indexOf(p) >= 0) + '">' + esc(p) + '</button>'; }).join('') : '<span class="muted">Liste indisponible.</span>') + '</div>') +
      ln('epoque', 'Époque', '<div class="chips" role="group" aria-label="Époque des recommandations">' + EPOQUES.map(function (x) { return '<button class="chip" type="button" data-act="epoque" data-v="' + x[0] + '" aria-pressed="' + (st.epoque === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div><p class="muted small">Les titres plus anciens ne sont plus proposés, ni dans « Pour toi » ni dans « Noter ». La recherche les trouve toujours.</p>') +
      ln('stricte', 'Écarter ce que je n’aime jamais', '<label class="sw"><input type="checkbox" data-act="strict"' + (st.strict ? ' checked' : '') + '><span><b>Écarter ce que je n’aime jamais</b><br><span class="muted small">Écarte de « Pour toi » les titres à piège (action, satire, une affaire par épisode, lenteur) sauf s’ils sont prévus à 7,5 ou plus.</span></span></label>') +
      ln('catalogue', 'Je regarde sur toutes les plateformes', '<label class="sw"><input type="checkbox" data-act="tout"' + (st.toutAcces !== false ? ' checked' : '') + '><span><b>Je regarde sur toutes les plateformes</b><br><span class="muted small">Toutes les plateformes comptent pareil : un titre absent de tes abonnements n’est plus pénalisé, et « Abonnement du mois » quitte l’accueil. Le filtre « Sur mes abonnements » reste disponible.</span></span></label>') +
      ln('compte', 'Compte', accountSection() + coupleSection()) +
      ln('avis', 'Avis', avisSection()) +
      '<div data-ilot="lignes-profil" style="display:contents"></div>' +
      '<button class="pf-ligne pf-ligne-act" type="button" data-act="revisite"><span class="pf-ligne-t">Revoir la visite</span>' + chev + '</button>' +
      ln('questionnaire', 'Refaire le questionnaire', '<p class="muted small">Refais le questionnaire de départ. Tes notes ne sont pas effacées.</p><button class="btn" type="button" data-act="redo">Refaire le questionnaire</button>') +
      ln('export', 'Sauvegarder mes notes', '<div><h3>Sauvegarder mes notes</h3><button class="btn" type="button" data-act="export">Télécharger la sauvegarde</button>' +
        (S.exportText != null ? '<p class="muted small" style="margin-top:10px">Le téléchargement n’est pas possible ici. Copie ce texte et garde-le :</p><textarea id="exp-text" readonly aria-label="Export JSON">' + esc(S.exportText) + '</textarea><button class="btn btn-s" type="button" data-act="copy">Copier dans le presse-papiers</button>' : '') + '</div>' +
        '<div><h3>Restaurer une sauvegarde</h3><div class="field"><label for="imp-file">Fichier de sauvegarde</label><input type="file" id="imp-file" accept="application/json,.json" data-act="importfile"></div><div class="field" style="margin-top:12px"><label for="imp-text">Ou colle le texte</label><textarea id="imp-text" data-bind="impText" placeholder="Colle ici une sauvegarde">' + esc(S.impText) + '</textarea></div><button class="btn" type="button" data-act="import" style="margin-top:10px">Restaurer</button></div>') +
      ln('suppr', 'Supprimer mon compte', '<div data-ilot="flairplus-ligne" data-mode="suppression"></div>' + dangerSection(), 'pf-ligne-danger') +
      '</div></div></section>';
    h += '<div class="pf-pied">' + ATTR + '</div></div>';
    return h;
  }

  function isSeed() { var p = ds().profil; return !!(p && p.reglages && p.reglages.seed); }
  function accountSection() {
    var c = cp(), pr = ds().profil || {};
    if (c.anonyme) return '<section class="sec" aria-labelledby="acc-h"><div class="sec-h"><h2 id="acc-h">Compte</h2></div><div data-ilot="garde"></div></section>'; // compte anonyme : pas de mot de passe ni de déconnexion
    var h = '<section class="sec" aria-labelledby="acc-h"><div class="sec-h"><h2 id="acc-h">Compte</h2></div><div class="panel" style="display:grid;gap:14px"><div><p style="margin:0 0 4px"><b>' + esc(c.prenom || pr.prenom || '') + '</b></p><p class="muted" style="overflow-wrap:anywhere;margin:0">' + esc(c.email || '') + '</p></div>';
    h += '<form class="form" data-form="pw" novalidate><h3 style="margin:0">Changer mon mot de passe</h3><input type="email" name="email" value="' + esc(c.email || '') + '" autocomplete="username" readonly tabindex="-1" aria-hidden="true" class="ghost">' +
      '<div class="field"><label for="pw-new">Nouveau mot de passe (8 caractères ou plus)</label><input type="password" id="pw-new" name="new-password" data-bind="pwNew" value="' + esc(S.pwNew) + '" autocomplete="new-password"></div>' +
      '<div class="field"><label for="pw-new2">Confirme le nouveau mot de passe</label><input type="password" id="pw-new2" name="new-password2" data-bind="pwNew2" value="' + esc(S.pwNew2) + '" autocomplete="new-password"></div>' +
      (S.pwErr ? '<p class="fnote" role="alert" style="color:var(--ac)">' + esc(S.pwErr) + '</p>' : '') +
      '<button class="btn" type="submit"' + (S.pwBusy ? ' disabled' : '') + '>' + (S.pwBusy ? 'Un instant…' : 'Changer mon mot de passe') + '</button></form>';
    if (S.isAdmin) h += '<button class="btn" type="button" data-act="admin">Tableau de bord des testeurs</button>';
    h += '<button class="btn" type="button" data-act="logout">Me déconnecter</button></div></section>';
    return h;
  }
  function doPw() {
    if (S.pwBusy) return;
    if ((S.pwNew || '').length < 8) { S.pwErr = '8 caractères minimum.'; render(); return; }
    if (S.pwNew !== S.pwNew2) { S.pwErr = AUTH_ERR.confirme; render(); return; }
    S.pwBusy = true; S.pwErr = null; render();
    Promise.resolve(CL.changerMotDePasse(S.pwNew)).then(function () { S.pwBusy = false; S.pwNew = ''; S.pwNew2 = ''; toast('Mot de passe changé'); render(); },
      function (e) { S.pwBusy = false; S.pwErr = e && e.code === 'identique' ? 'Choisis un mot de passe différent de l’actuel.' : authErr(e); render(); });
  }
  function avisSection() {
    var h = '<section class="sec" id="avis" aria-labelledby="avis-h"><div class="sec-h"><h2 id="avis-h">Donner mon avis</h2><p>Un retour sur l’appli, bon ou mauvais : Aubin le lira.</p></div><div class="panel">';
    if (S.fDone) return h + '<p style="margin:0" role="status"><b>Merci, Aubin le lira.</b></p><button class="btn" type="button" data-act="avisagain" style="margin-top:12px">Écrire un autre avis</button></div></section>';
    h += '<form class="form" data-form="avis" novalidate><div><p class="lbl" style="margin-top:0" id="f-l">Ta note de 1 à 5</p><div class="chips" role="group" aria-labelledby="f-l">' +
      [1, 2, 3, 4, 5].map(function (n) { return '<button class="chip" type="button" data-act="fnote" data-v="' + n + '" aria-pressed="' + (S.fNote === n) + '" aria-label="' + n + ' sur 5" style="min-width:48px;justify-content:center">' + n + '</button>'; }).join('') + '</div></div>' +
      '<div><p class="lbl" id="f-r">Recommanderais-tu Seriiz à un ami ? <span class="muted">(facultatif)</span></p><div class="reco" role="group" aria-labelledby="f-r">' +
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return '<button class="chip" type="button" data-act="freco" data-v="' + n + '" aria-pressed="' + (S.fReco === n) + '" aria-label="' + n + ' sur 10">' + n + '</button>'; }).join('') + '</div><div class="reco-l"><span>Pas du tout</span><span>Sans hésiter</span></div></div>' +
      '<div class="field"><label for="f-text">Ton message</label><textarea id="f-text" data-bind="fText" maxlength="2000" placeholder="Ce qui marche, ce qui te gêne, ce qui manque">' + esc(S.fText) + '</textarea></div>' +
      (S.fErr ? '<p class="fnote" role="alert" style="color:var(--ac)">' + esc(S.fErr) + '</p>' : '') +
      '<button class="btn btn-p" type="submit"' + (S.fBusy ? ' disabled' : '') + '>' + (S.fBusy ? 'Envoi…' : 'Envoyer mon avis') + '</button></form></div></section>';
    return h;
  }
  function doAvis() {
    if (S.fBusy) return;
    if (!S.fNote) { S.fErr = 'Choisis une note de 1 à 5.'; render(); return; }
    S.fBusy = true; S.fErr = null; render();
    var avN = S.fNote, avR = S.fReco;
    Promise.resolve(CL.envoyerAvis({ texte: (S.fText || '').trim(), note: S.fNote, recommande: S.fReco, page: S.avisPage || 'profil' })).then(function () { ev('avis_envoye', { note: avN, recommande: avR }); S.fBusy = false; S.fDone = true; S.fNote = 0; S.fReco = null; S.fText = ''; render(); },
      function () { S.fBusy = false; S.fErr = 'Envoi impossible pour le moment. Réessaie.'; render(); });
  }
  function dangerSection() {
    var ok = S.delText === 'SUPPRIMER';
    return '<section class="sec" aria-labelledby="del-h"><div class="sec-h"><h2 id="del-h">Supprimer mon compte</h2></div><form class="panel danger form" data-form="del" novalidate><p style="margin:0">Cette action efface ton compte, tes notes et ton profil. Elle est définitive.</p>' +
      '<div class="field"><label for="del-t">Pour confirmer, tape SUPPRIMER</label><input type="text" id="del-t" data-bind="delText" value="' + esc(S.delText) + '" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>' +
      (S.delErr ? '<p class="fnote" role="alert" style="color:var(--ac)">' + esc(S.delErr) + '</p>' : '') +
      '<button class="btn btn-d" type="submit"' + (ok && !S.delBusy ? '' : ' disabled') + '>' + (S.delBusy ? 'Suppression…' : 'Supprimer définitivement mon compte') + '</button></form></section>';
  }
  function doDelete() {
    if (S.delBusy || S.delText !== 'SUPPRIMER') return;
    var uid = cp().userId;
    S.delBusy = true; S.delErr = null; render();
    Promise.resolve(CL.supprimerCompte()).then(function () {
      S.delBusy = false; S.delText = '';
      try { Object.keys(localStorage).forEach(function (k) { if (uid && k.indexOf('flair:v3:' + uid + ':') === 0) localStorage.removeItem(k); }); } catch (e) { }
      doLogout();
    }, function (e) { S.delBusy = false; var abo = e && (e.code === 'deja_inscrit' || e.code === 'abonnement_actif'); if (abo) { F.pfUi = F.pfUi || { open: {}, delAbo: false }; F.pfUi.delAbo = true; F.pfUi.open.suppr = true; } S.delErr = abo ? null : e && e.code === 'reseau' ? AUTH_ERR.reseau : 'Suppression impossible pour le moment. Réessaie.'; render(); });
  }
  /* ---------- tableau de bord administrateur ---------- */
  function checkAdmin() {
    var uid = cp().userId; if (!uid || S.adminFor === uid) return;
    S.adminFor = uid; S.isAdmin = false;
    Promise.resolve(CL.estAdmin()).then(function (ok) {
      if (cp().userId !== uid) return;
      S.isAdmin = !!ok; S.adminChecked = uid;
      if (S.route === 'admin') { if (ok) loadAdmin(); else location.hash = '#pour-toi'; }
      render();
    });
  }
  function visite() {
    var uid = cp().userId; if (!uid || cp().etat !== 'connecte' || S.visiteFor === uid || !CL.marquerVisite) return;
    S.visiteFor = uid; Promise.resolve(CL.marquerVisite()).catch(function () { });
  }
  function loadAdmin() {
    S.adm = { loading: true }; render();
    Promise.all([CL.statsTesteurs(), CL.avisTous(), Promise.resolve(CL.metriques()).catch(function () { return null; })]).then(function (r) { S.adm = { stats: r[0], avis: r[1], m: r[2], at: new Date() }; render(); },
      function () { S.adm = { err: 'Chargement impossible pour le moment.' }; render(); });
  }
  function doReset(uid) {
    if (S.admBusy) return;
    S.admBusy = uid; render();
    var row = ((S.adm && S.adm.stats) || []).filter(function (x) { return x.user_id === uid; })[0] || {};
    Promise.resolve(CL.reinitialiserMotDePasse(uid)).then(function (pw) { S.admBusy = null; S.admConfirm = null; S.admPw = { uid: uid, pw: pw, prenom: row.prenom || '' }; render(); },
      function (e) { S.admBusy = null; S.admConfirm = null; toast(e && e.code === 'reseau' ? AUTH_ERR.reseau : 'Impossible de générer un mot de passe.', true); render(); });
  }
  function copyText(txt, okMsg) {
    if (!txt) return;
    var fb = function () {
      var ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { }
      document.body.removeChild(ta); toast(ok ? okMsg : 'Copie impossible : note le texte affiché.', !ok);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { toast(okMsg); }, fb); else fb();
  }
  function frDate(v, time) {
    if (!v) return '–'; var d = new Date(v); if (isNaN(d)) return '–';
    return d.toLocaleDateString('fr-FR', time ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' });
  }

  /* ---------- Feu vert App Store ---------- */
  function pc(a, b) { return b > 0 ? a / b * 100 : null; }
  function fp(v) { return v == null ? '–' : Math.round(v) + ' %'; }
  function stat(v, seuil, n, min) {
    if (v == null || n < min) return 'gris';
    return v >= seuil ? 'vert' : v >= seuil - 10 ? 'orange' : 'rouge';
  }
  var RANG = { gris: 0, vert: 1, orange: 2, rouge: 3 };
  function pire(a, b) { return RANG[a] >= RANG[b] ? a : b; }
  var STAT = { vert: ['✓', 'Atteint'], orange: ['!', 'Presque'], rouge: ['✕', 'Sous le seuil'], gris: ['…', 'Pas assez de données'] };
  function indicateurs(m) {
    var reco = m.reco || {}, sur = m.sur || {}, act = m.activation || {}, ret = m.retention || {}, sat = m.satisfaction || {};
    var s2 = ret.s2 || {}, s4 = ret.s4 || {};
    var i1 = pc(reco.aimes, reco.n), i1b = pc(reco.adores, reco.n), i2 = pc(sur.aimes, sur.n), i3 = pc(act.actives, act.inscrits);
    var r2 = pc(s2.revenus, s2.eligibles), r4 = pc(s4.revenus, s4.eligibles);
    var moy = sat.n > 0 && sat.moyenne != null ? +sat.moyenne : null, nps = sat.nps_n > 0 ? (sat.promoteurs - sat.detracteurs) / sat.nps_n * 100 : null;
    var st2 = stat(r2, 40, s2.eligibles || 0, 5), st4 = stat(r4, 25, s4.eligibles || 0, 5);
    var sret = st2 === 'gris' ? 'gris' : st4 === 'gris' ? st2 : pire(st2, st4);
    var sa = stat(moy, 4, sat.n || 0, 5), sn = nps == null ? 'gris' : stat(nps, 30, sat.nps_n || 0, 5);
    return {
      i1: i1, i1b: i1b, s1: stat(i1, 75, reco.n || 0, 20), i2: i2, s2: stat(i2, 90, sur.n || 0, 20), i3: i3, s3: stat(i3, 70, act.inscrits || 0, 5),
      r2: r2, r4: r4, sret: sret, moy: moy, nps: nps, ssat: sa === 'gris' ? 'gris' : sn === 'gris' ? sa : pire(sa, sn)
    };
  }
  function decision(m, I) {
    var actifs = +m.actifs_7j || 0, np = (m.toutes || {}).n || 0;
    if (actifs < 15 || np < 100) return ['gris', 'Pas encore assez de données pour décider', 'Il faut au moins 15 testeurs actifs et 100 prédictions vérifiées.'];
    if (I.s1 === 'rouge') return ['rouge', 'Le moteur doit progresser avant de publier', 'Moins de 65 % des recommandations sont aimées.'];
    if (I.s1 === 'vert' && I.s3 === 'vert' && I.sret === 'vert') return ['vert', 'Feu vert : lance l’app App Store', 'Les recommandations, l’activation et la rétention passent leur seuil.'];
    if (I.s1 === 'vert' && (I.s3 === 'rouge' || I.sret === 'rouge')) return ['orange', 'Ça recommande bien, mais il faut donner envie de revenir', 'Les recommandations sont justes ; l’activation ou la rétention est trop basse.'];
    return ['gris', 'Pas encore assez de données pour décider', 'Les indicateurs ne permettent pas encore de trancher.'];
  }
  function prog(label, v, max, note) {
    var w = Math.min(100, Math.round(v / max * 100));
    return '<div class="pg"><div class="pg-h"><span>' + esc(label) + '</span><b>' + esc(v) + ' / ' + esc(max) + '</b></div><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + max + '" aria-valuenow="' + Math.min(v, max) + '" aria-label="' + esc(label) + '"><i style="width:' + w + '%"></i></div>' + (note ? '<p class="fnote">' + esc(note) + '</p>' : '') + '</div>';
  }
  function ind(titre, big, sub, seuil, status, n, expl, vide) {
    var b = STAT[status];
    return '<div class="ind ' + status + '"><div class="ind-h"><h3>' + esc(titre) + '</h3><span class="badge ' + status + '"><span aria-hidden="true">' + b[0] + '</span> ' + esc(b[1]) + '</span></div>' +
      '<div class="ind-v">' + (vide ? '<b class="nil">–</b><span>pas encore mesurable</span>' : big) + '</div>' +
      (sub ? '<p class="ind-s">' + sub + '</p>' : '') +
      '<p class="ind-t">Seuil : ' + esc(seuil) + ' · ' + esc(n) + '</p><p class="ind-e">' + esc(expl) + '</p></div>';
  }
  function feuVert(a) {
    var h = '<section class="sec" aria-labelledby="fv-t"><div class="sec-h"><h2 id="fv-t">Feu vert App Store</h2><p class="fv-up"><span>Actualisé à ' + esc(a.at ? a.at.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '–') + '</span> <button class="btn btn-s" type="button" data-act="admload">Actualiser</button></p></div>';
    var m = a.m;
    if (!m || m.inscrits == null) return h + '<div class="empty"><p>Les indicateurs ne sont pas disponibles pour le moment.</p></div></section>';
    var I = indicateurs(m), d = decision(m, I), reco = m.reco || {}, sur = m.sur || {}, act = m.activation || {}, ret = m.retention || {}, sat = m.satisfaction || {}, s2 = ret.s2 || {}, s4 = ret.s4 || {}, tt = m.toutes || {};
    h += '<div class="decision ' + d[0] + '" role="status"><b>' + esc(d[1]) + '</b><span>' + esc(d[2]) + '</span></div>';
    h += '<div class="panel pgs">' + prog('Testeurs actifs sur 7 jours (objectif : 15 testeurs actifs sur 4 semaines)', +m.actifs_7j || 0, 15, (m.inscrits || 0) + ' inscrits au total') + prog('Prédictions vérifiées', tt.n || 0, 100) + '</div>';
    h += '<div class="inds">';
    h += ind('Justesse des recommandations', '<b>' + fp(I.i1) + '</b>', 'dont adorés : ' + esc(fp(I.i1b)), '75 % ou plus', I.s1, 'n = ' + (reco.n || 0) + ' (min. 20)', 'Part des titres recommandés que tu as ensuite aimés.', I.i1 == null || (reco.n || 0) < 20);
    h += ind('Fiabilité du mode « Sûr à 95 % »', '<b>' + fp(I.i2) + '</b>', '', '90 % ou plus', I.s2, 'n = ' + (sur.n || 0) + ' (min. 20)', 'quand Seriiz affirme que tu vas aimer, il a raison dans ce pourcentage des cas.', I.i2 == null || (sur.n || 0) < 20);
    h += ind('Activation', '<b>' + fp(I.i3) + '</b>', '', '70 % ou plus', I.s3, 'n = ' + (act.inscrits || 0) + ' inscrits (min. 5)', 'Inscrits qui ont noté au moins 10 titres : Seriiz les connaît assez pour bien conseiller.', I.i3 == null || (act.inscrits || 0) < 5);
    var retVide = (s2.eligibles || 0) === 0;
    h += ind('Rétention', '<b>' + esc(fp(I.r2)) + '</b><span class="and">à 2 sem.</span><b>' + esc(fp(I.r4)) + '</b><span class="and">à 4 sem.</span>', retVide ? 'mesurable 14 jours (puis 28) après les premières inscriptions' : '', '40 % à 2 semaines, 25 % à 4 semaines', I.sret, 'éligibles : ' + (s2.eligibles || 0) + ' et ' + (s4.eligibles || 0) + ' (min. 5)', 'Testeurs qui reviennent la 2e puis la 4e semaine après leur inscription.', retVide && !(s4.eligibles));
    h += ind('Satisfaction', '<b>' + (I.moy == null ? '–' : fr1(I.moy) + '/5') + '</b><span class="and">NPS</span><b>' + (I.nps == null ? '–' : (I.nps > 0 ? '+' : '') + Math.round(I.nps)) + '</b>', '', 'note 4/5 ou plus, NPS +30 ou plus', I.ssat, (sat.n || 0) + ' avis (min. 5)', 'Note moyenne des avis, et part des testeurs qui recommandent Seriiz moins ceux qui le déconseillent.', !(sat.n > 0));
    h += '</div>';
    h += '<p class="sec2">Justesse sur toutes les prédictions vérifiées : <b>' + esc(fp(pc(tt.justes, tt.n))) + '</b> (n = ' + esc(tt.n || 0) + ')</p>';
    h += '<div class="charts"><div class="panel"><h3 class="ch-t">Inscrits et actifs</h3><p class="ch-s">30 derniers jours</p><div class="leg"><span><i class="lg lb"></i>Actifs par jour</span><span><i class="lg ll"></i>Inscrits cumulés</span></div><div class="vz" data-chart="jours"></div></div>';
    h += '<div class="panel"><h3 class="ch-t">Justesse des recommandations, semaine par semaine</h3><p class="ch-s">Part de titres aimés ; ligne pointillée : seuil de 75 %</p><div class="vz" data-chart="semaines"></div></div></div>';
    var q = act.questionnaire || 0, ins = act.inscrits || 0, rv = s2.revenus || 0, eligOk = (s2.eligibles || 0) > 0;
    var steps = [['Inscrits', ins, ins + ''], ['Questionnaire fait', q, ''], ['Activés (10 notes)', act.actives || 0, ''], ['Revenus la 2e semaine', eligOk ? rv : null, '']];
    h += '<div class="panel"><h3 class="ch-t">Parcours des testeurs</h3><div class="fun">';
    steps.forEach(function (x, i) {
      var v = x[1], w = v == null || !ins ? 0 : Math.min(100, v / ins * 100);
      var lab = v == null ? 'à venir' : v + (ins ? ' · ' + Math.round(v / ins * 100) + ' %' : '');
      if (i === 3 && v != null) lab = v + ' sur ' + s2.eligibles + ' éligibles';
      h += '<div class="fun-r"><span class="fun-l">' + esc(x[0]) + '</span><div class="bar"><i style="width:' + w.toFixed(1) + '%"></i></div><b class="fun-v">' + esc(lab) + '</b></div>';
    });
    h += '</div></div></section>';
    return h;
  }
  /* graphiques SVG, dimensionnés sur leur conteneur */
  var ro = null, chartData = null;
  function svgOpen(w, ht) { return '<svg width="' + w + '" height="' + ht + '" viewBox="0 0 ' + w + ' ' + ht + '" role="img" aria-label="Graphique">'; }
  function nice(mx) { if (mx <= 4) return 4; if (mx <= 8) return 8; var p = Math.pow(10, Math.floor(Math.log10(mx))), f = mx / p; return (f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
  function dm(j) { var x = String(j || '').slice(0, 10).split('-'); return x.length === 3 ? +x[2] + '/' + +x[1] : ''; }
  function drawChart(el) {
    var m = chartData || {}, w = Math.floor(el.clientWidth);
    if (w < 120) return;
    var kind = el.getAttribute('data-chart'), ht = 210, L = 30, R = 14, T = 12, B = 34, pw = w - L - R, ph = ht - T - B, g = '', i;
    if (kind === 'jours') {
      var js = m.jours || [];
      if (!js.length) { el.innerHTML = '<p class="vz-empty">Pas encore de données.</p>'; return; }
      var tot = 0; js.forEach(function (x) { tot += +x.inscrits || 0; });
      var cum = (+m.inscrits || 0) - tot, cs = js.map(function (x) { cum += +x.inscrits || 0; return cum; });
      var mx = 0; js.forEach(function (x, k) { mx = Math.max(mx, +x.actifs || 0, cs[k]); });
      var top = nice(mx), n = js.length, step = pw / n, bw = Math.max(2, Math.min(14, step - 2));
      var Y = function (v) { return T + ph - v / top * ph; };
      [0, 0.5, 1].forEach(function (f) { var y = Y(top * f); g += '<line x1="' + L + '" x2="' + (w - R) + '" y1="' + y + '" y2="' + y + '" class="gr"/><text x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end" class="ax">' + Math.round(top * f) + '</text>'; });
      js.forEach(function (x, k) {
        var cx = L + step * (k + 0.5), v = +x.actifs || 0, tip = dm(x.jour) + ' : ' + v + ' actif' + (v > 1 ? 's' : '') + ', ' + cs[k] + ' inscrit' + (cs[k] > 1 ? 's' : '') + ' au total';
        if (v > 0) g += '<path d="M' + (cx - bw / 2) + ' ' + (T + ph) + 'V' + (Y(v) + 3) + 'q0-3 3-3h' + (bw - 6) + 'q3 0 3 3V' + (T + ph) + 'z" class="mb"/>';
        g += '<rect x="' + (cx - step / 2) + '" y="' + T + '" width="' + step + '" height="' + ph + '" fill="transparent" data-tip="' + esc(tip) + '"/>';
      });
      var pts = cs.map(function (v, k) { return (L + step * (k + 0.5)).toFixed(1) + ',' + Y(v).toFixed(1); }).join(' ');
      g += '<polyline points="' + pts + '" class="ln"/>';
      var lx = L + step * (n - 0.5), ly = Y(cs[n - 1]);
      g += '<circle cx="' + lx + '" cy="' + ly + '" r="4" class="ld"/><text x="' + (lx - 8) + '" y="' + (ly < T + 14 ? ly + 16 : ly - 9) + '" text-anchor="end" class="ax lab">' + cs[n - 1] + '</text>';
      var every = Math.max(1, Math.ceil(52 / step));
      js.forEach(function (x, k) { if ((n - 1 - k) % every === 0) g += '<text x="' + (L + step * (k + 0.5)) + '" y="' + (ht - 14) + '" text-anchor="middle" class="ax">' + esc(dm(x.jour)) + '</text>'; });
      el.innerHTML = svgOpen(w, ht) + g + '</svg>';
    } else if (kind === 'semaines') {
      var ss = (m.semaines || []).slice(-12);
      if (!ss.length) { el.innerHTML = '<p class="vz-empty">Pas encore de recommandations notées.</p>'; return; }
      var n2 = ss.length, st2 = pw / n2, bw2 = Math.max(6, Math.min(36, st2 - 6)), Y2 = function (v) { return T + ph - v / 100 * ph; };
      [0, 50, 100].forEach(function (f) { var y = Y2(f); g += '<line x1="' + L + '" x2="' + (w - R) + '" y1="' + y + '" y2="' + y + '" class="gr"/><text x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end" class="ax">' + f + '</text>'; });
      var ev2 = Math.max(1, Math.ceil(40 / st2));
      ss.forEach(function (x, k) {
        var cx = L + st2 * (k + 0.5), nn = +x.n || 0, v = nn ? (+x.aimes || 0) / nn * 100 : 0, tip = 'Semaine du ' + dm(x.semaine) + ' : ' + Math.round(v) + ' % aimés (' + (+x.aimes || 0) + ' sur ' + nn + ')';
        if (nn && v > 0) g += '<path d="M' + (cx - bw2 / 2) + ' ' + (T + ph) + 'V' + (Y2(v) + 4) + 'q0-4 4-4h' + (bw2 - 8) + 'q4 0 4 4V' + (T + ph) + 'z" class="mb"/>';
        g += '<rect x="' + (cx - st2 / 2) + '" y="' + T + '" width="' + st2 + '" height="' + (ph + B) + '" fill="transparent" data-tip="' + esc(tip) + '"/>';
        g += '<text x="' + cx + '" y="' + (ht - 4) + '" text-anchor="middle" class="ax">' + nn + '</text>';
        if ((n2 - 1 - k) % ev2 === 0) g += '<text x="' + cx + '" y="' + (ht - 18) + '" text-anchor="middle" class="ax">' + esc(dm(x.semaine)) + '</text>';
      });
      var y75 = Y2(75);
      g += '<line x1="' + L + '" x2="' + (w - R) + '" y1="' + y75 + '" y2="' + y75 + '" class="th"/><text x="' + (w - R) + '" y="' + (y75 - 5) + '" text-anchor="end" class="ax lab">Seuil 75 %</text>';
      g += '<text x="' + (L - 6) + '" y="' + (ht - 4) + '" text-anchor="end" class="ax">n</text>';
      el.innerHTML = svgOpen(w, ht) + g + '</svg>';
    }
  }
  function initCharts() {
    if (ro) { ro.disconnect(); ro = null; }
    var els = $view.querySelectorAll('.vz'); if (!els.length || !S.adm || !S.adm.m) return;
    chartData = S.adm.m;
    Array.prototype.forEach.call(els, drawChart);
    if (window.ResizeObserver) { ro = new ResizeObserver(function (es) { es.forEach(function (e) { drawChart(e.target); }); }); Array.prototype.forEach.call(els, function (e) { ro.observe(e); }); }
  }
  var tipEl = null;
  function tipShow(t, x, y) {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'vz-tip'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl); }
    if (!t) { tipEl.style.display = 'none'; return; }
    tipEl.textContent = t; tipEl.style.display = 'block';
    var w = tipEl.offsetWidth; tipEl.style.left = Math.max(6, Math.min(window.innerWidth - w - 6, x - w / 2)) + 'px'; tipEl.style.top = Math.max(6, y - 44) + 'px';
  }
  document.addEventListener('pointermove', function (e) { var t = e.target && e.target.getAttribute && e.target.getAttribute('data-tip'); tipShow(t, e.clientX, e.clientY); });
  document.addEventListener('pointerdown', function (e) { var t = e.target && e.target.getAttribute && e.target.getAttribute('data-tip'); tipShow(t, e.clientX, e.clientY); });
  document.addEventListener('scroll', function () { tipShow(null); }, true);
  function viewAdmin() {
    var h = head('Tableau de bord', 'Suivi des testeurs de Seriiz.');
    h += '<p><a href="#profil">← Retour au profil</a></p>';
    if (S.adminChecked !== cp().userId) return h + '<div class="loader" role="status"><span class="spin" aria-hidden="true"></span><div class="grow">Vérification…</div></div>';
    if (!S.isAdmin) return h + '<div class="empty"><p>Cet écran est réservé à l’administrateur.</p></div>';
    var a = S.adm;
    if (!a || a.loading) return h + '<div class="loader" role="status"><span class="spin" aria-hidden="true"></span><div class="grow">Chargement…</div></div>';
    if (a.err) return h + '<div class="banner" role="alert"><span>' + esc(a.err) + '</span><button type="button" data-act="admload">Réessayer</button></div>';
    var st = a.stats || [], av = a.avis || [], now = Date.now(), nm = {};
    st.forEach(function (x) { nm[x.user_id] = x.prenom; });
    var actifs = st.filter(function (x) { return x.derniere_activite && now - new Date(x.derniere_activite).getTime() < 7 * 864e5; }).length;
    var sn = 0, sp = 0, sj = 0; st.forEach(function (x) { sn += +x.notes || 0; sp += +x.predictions || 0; sj += +x.justes || 0; });
    h += feuVert(a);
    var tile = function (b, l) { return '<div class="stat"><b>' + esc(b) + '</b><span>' + esc(l) + '</span></div>'; };
    h += '<div class="stats">' + tile(st.length, 'testeurs') + tile(actifs, 'actifs sur 7 jours') + tile(sn, 'notes au total') + tile(sp, 'prédictions vérifiées') + tile(sp ? Math.round(sj / sp * 100) + ' %' : '–', 'justesse globale') + tile(av.length, 'avis reçus') + '</div>';
    h += '<section class="sec" aria-labelledby="adm-t"><div class="sec-h"><h2 id="adm-t">Testeurs</h2></div><div class="panel" style="padding:8px 12px"><table class="tbl stack adm"><thead><tr><th scope="col">Prénom</th><th scope="col">E-mail</th><th scope="col">Inscrit</th><th scope="col">Dernière activité</th><th scope="col">Notes</th><th scope="col">Prédictions</th><th scope="col">Justesse</th><th scope="col">Erreur moy.</th><th scope="col">Partenaire</th><th scope="col">Avis</th><th scope="col">Accès</th></tr></thead><tbody>';
    st.forEach(function (x) {
      var pr = +x.predictions || 0, jus = pr >= 5 ? Math.round((+x.justes || 0) / pr * 100) + ' %' : '–', cell = '';
      if (S.admPw && S.admPw.uid === x.user_id) {
        cell = '<div class="pwbox" role="status"><code class="pwv" id="adm-pw">' + esc(S.admPw.pw) + '</code><button class="btn btn-s" type="button" data-act="admcopy">Copier</button><p class="fnote">Donne-le à ' + esc(x.prenom || 'cette personne') + ' ; il ou elle pourra le changer dans Profil.</p></div>';
      } else if (S.admConfirm === x.user_id) {
        cell = '<div class="pwbox"><p class="fnote" style="color:var(--tx)">Remplacer le mot de passe de ' + esc(x.prenom || 'cette personne') + ' ? L’ancien ne marchera plus.</p><div class="cp2"><button class="btn btn-s btn-p" type="button" data-act="admgo" data-v="' + esc(x.user_id) + '"' + (S.admBusy ? ' disabled' : '') + '>Confirmer</button><button class="btn btn-s" type="button" data-act="admno">Annuler</button></div></div>';
      } else cell = '<button class="btn btn-s" type="button" data-act="admask" data-v="' + esc(x.user_id) + '">Mot de passe provisoire</button>';
      h += '<tr><td data-l="Prénom"><b>' + esc(x.prenom || '–') + '</b></td><td data-l="E-mail" class="em">' + esc(x.email || '–') + '</td><td data-l="Inscrit" class="num">' + esc(frDate(x.inscrit)) + '</td><td data-l="Dernière activité" class="num">' + esc(frDate(x.derniere_activite, true)) + '</td><td data-l="Notes" class="num">' + esc(x.notes == null ? 0 : x.notes) + '</td><td data-l="Prédictions" class="num">' + esc(pr) + '</td><td data-l="Justesse" class="num">' + esc(jus) + '</td><td data-l="Erreur moy." class="num">' + esc(x.erreur_moyenne == null ? '–' : fr1(+x.erreur_moyenne)) + '</td><td data-l="Partenaire">' + esc(x.partenaire || '–') + '</td><td data-l="Avis" class="num">' + esc(x.avis == null ? 0 : x.avis) + '</td><td data-l="Accès" class="act">' + cell + '</td></tr>';
    });
    if (!st.length) h += '<tr><td colspan="11">Aucun testeur.</td></tr>';
    h += '</tbody></table></div></section>';
    h += '<section class="sec" aria-labelledby="adm-a"><div class="sec-h"><h2 id="adm-a">Avis</h2></div>';
    if (!av.length) h += '<div class="empty"><p>Aucun avis pour l’instant.</p></div>';
    else h += '<ul class="sent">' + av.map(function (x) { return '<li><p class="muted small" style="margin:0 0 4px"><b>' + esc(nm[x.user_id] || 'Inconnu') + '</b> · ' + esc(frDate(x.cree, true)) + ' · ' + esc(x.note) + '/5 · ' + (x.recommande != null ? 'reco ' + esc(x.recommande) + '/10 · ' : '') + esc(x.page || '–') + '</p><p style="margin:0;overflow-wrap:anywhere">' + esc(x.texte || '(sans texte)') + '</p></li>'; }).join('') + '</ul>';
    return h + '</section>';
  }
  function coupleSection() {
    var pt = partner(), h = '<section class="sec" aria-labelledby="cpl-h"><div class="sec-h"><h2 id="cpl-h">Couple</h2></div><div class="panel" style="display:grid;gap:12px">';
    if (pt) h += '<div><p style="margin:0 0 8px"><b>Lié à ' + esc(pt.prenom) + '</b></p><button class="btn" type="button" data-act="unlink"' + (S.pBusy ? ' disabled' : '') + '>Délier</button></div>';
    else h += '<p style="margin:0">Pour regarder à deux, invite quelqu’un depuis <a href="#ensemble">Ensemble</a>.</p>';
    return h + '</div></section>';
  }
  function doLink() {
    var code = (S.pCode || '').trim().toUpperCase(); if (!code || !D || S.pBusy) return;
    S.pBusy = true; S.pErr = null; render();
    Promise.resolve().then(function () { return D.lier(code); }).then(function (n) { S.pBusy = false; S.pCode = ''; ev('partenaire_lie'); toast('Comptes liés' + (typeof n === 'string' && n ? ' avec ' + n : '') + '.'); onChange(); },
      function (e) {
        S.pBusy = false;
        if (e && e.code === 'email_non_verifie') {
          /* le refus vient de MON compte s'il est anonyme ou non vérifié : relire l'état avant de parler de l'autre personne */
          var I = F.ilots || {};
          Promise.resolve(I.relireVerification ? I.relireVerification() : null).catch(function () { }).then(function () {
            var moi = cp().anonyme === true || (I.moiNonVerifie && I.moiNonVerifie());
            S.pErr = moi ? 'Vérifie ton e-mail pour rejoindre ton ou ta partenaire.' : 'Cette personne doit d’abord vérifier son e-mail.';
            render();
          });
          return;
        }
        S.pErr = e && e.code === 'reseau' ? 'Pas de connexion. Réessaie dans un instant.' : 'Ce code ne marche pas. Vérifie-le.'; render();
      });
  }
  function doUnlink() {
    if (!D || S.pBusy) return;
    if (window.confirm && !window.confirm('Délier vos comptes ? Vos notes restent chacune chez vous.')) return;
    S.pBusy = true; render();
    Promise.resolve().then(function () { return D.delier(); }).then(function () { S.pBusy = false; S.pm = null; toast('Comptes déliés'); onChange(); }, function () { S.pBusy = false; toast('Impossible de délier pour le moment.', true); render(); });
  }
  function copyCode() {
    var code = (ds().profil || {}).code_partage; if (!code) return;
    var fb = function () {
      var ta = document.createElement('textarea'); ta.value = code; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { }
      document.body.removeChild(ta); toast(ok ? 'Code copié.' : 'Copie impossible. Note le code affiché.', !ok);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(function () { toast('Code copié.'); }, fb); else fb();
  }
  function doLogout() {
    if (!D) return;
    // Les clés locales de la nouvelle appli (flair2_*) partent avec la session : rien ne reste pour le compte suivant.
    try { Object.keys(localStorage).forEach(function (k) { if ((k.indexOf('flair2_') === 0 && k !== 'flair2_visites' && k.indexOf('flair2_visite:') !== 0) || k === 'flair2-questionnaire-vus') localStorage.removeItem(k); }); } catch (e) { }
    if (F.ilots && F.ilots.reinitialiser) F.ilots.reinitialiser();
    Promise.resolve().then(function () { return D.deconnecter(); }).catch(function () { }).then(function () {
      S.model = null; S.ev = null; S.sig = null; S.pm = null; S.err = {}; S.extra = {}; S.found = null; S.local = []; S.searched = ''; S.redo = false; S.aStep = 1; S.aErr = null; S.aWrong = false; S.aForgot = false; S.aPass = ''; S.aPass2 = ''; S.isAdmin = false; S.adminFor = null; S.adm = null; S.admPw = null; S.admConfirm = null; S.fDone = false; S.fNote = 0; S.fReco = null; S.visiteFor = null; S.fText = ''; S.delText = ''; resetQ(); closeSheet(); location.hash = '#pour-toi'; onChange();
    });
  }
  /* ---------- couple ---------- */
  function keysOf(t) {
    var k = []; if (t.tmdb && t.tmdb.id) k.push('tm' + t.tmdb.media + t.tmdb.id);
    k.push('id' + t.id); k.push('nm' + E.norm(t.original || t.titre) + '|' + (t.annee || '')); k.push('nm' + E.norm(t.titre) + '|' + (t.annee || ''));
    return k;
  }
  function indexOf(list) { var m = {}; list.forEach(function (t) { keysOf(t).forEach(function (k) { if (!m[k]) m[k] = t; }); }); return m; }
  function lookup(idx, t) { var ks = keysOf(t); for (var i = 0; i < ks.length; i++) if (idx[ks[i]]) return idx[ks[i]]; return null; }
  var CLOSED = ['vu', 'abandon', 'refuse', 'passe', 'deja_vu', 'pas_pour_moi'];
  function isOpen(t) { return t && (t.statut === 'candidat' || t.statut === 'a_voir'); }
  function partnerTitles() { var p = partner(); return p && Array.isArray(p.titles) ? p.titles.filter(function (t) { return t && t.statut !== 'retire'; }) : []; }
  var EPOQUES = [[2015, 'Depuis 2015'], [2010, 'Depuis 2010'], [2000, 'Depuis 2000'], [0, 'Toutes les époques']];
  function togetherItems(opts) {
    var pt = partner(); if (!pt || !S.model || !S.pm) return [];
    var mine = titles(), theirs = partnerTitles(), im = indexOf(mine), ip = indexOf(theirs), seen = {}, out = [];
    mine.filter(isOpen).concat(theirs.filter(isOpen)).forEach(function (c) {
      var ks = keysOf(c); if (ks.some(function (k) { return seen[k]; })) return; ks.forEach(function (k) { seen[k] = 1; });
      var mm = lookup(im, c), pp = lookup(ip, c), kn = null;
      if (mm && CLOSED.indexOf(mm.statut) >= 0) return;
      if (pp && CLOSED.indexOf(pp.statut) >= 0) return;
      if (!mm) { try { kn = D.findKnown && D.findKnown(c); } catch (e) { } if (kn && CLOSED.indexOf(kn.statut) >= 0) return; }
      var base = mm || kn || c;
      if (!E.epoqueOk(base, opts.minYear)) return;
      if (opts.type && base.type !== opts.type) return;
      if (opts.platforms && opts.platforms.length && !(base.plateformes || []).some(function (x) { return opts.platforms.indexOf(x) >= 0; })) return;
      var p = E.predict(S.model, base), q = E.predict(S.pm, pp || base);
      if (!byId(base.id)) S.extra[base.id] = base;
      out.push({ t: base, p: p, q: q, slot: 'duo', s: Math.min(p.pLike, q.pLike) });
    });
    out.sort(function (a, b) { return b.s - a.s; });
    return out.slice(0, 15);
  }
  function partnerLines(t) {
    var pt = partner(); if (!pt || !S.pm) return '';
    var pp = lookup(indexOf(partnerTitles()), t), q = E.predict(S.pm, pp || t), h = '';
    h += '<p>Pour ' + esc(pt.prenom) + ' : note prévue ' + fr1(q.m) + ' sur 10.</p>';
    if (pp && E.isRated(pp)) { var g = E.target(pp); if (g) h += '<p class="good"><b>' + esc(pt.prenom) + ' l’a noté : ' + esc(classe(g.y)) + '</b></p>'; }
    return h;
  }

  /* ---------- fiche ---------- */
  function detail(t) {
    var p = P(t), rated = E.isRated(t), own = ownNote(t), id = esc(t.id), h = '';
    var dur = t.type === 'serie' ? [t.saisons ? t.saisons + ' saison' + (t.saisons > 1 ? 's' : '') : '', t.episodes ? t.episodes + ' épisodes' : '', t.duree ? t.duree + ' min' : ''].filter(Boolean).join(' · ') : (t.duree ? t.duree + ' min' : '');
    h += '<div class="det">' + (t.tmdb && t.tmdb.id && !demoOn() ? '<div data-ilot="ba" data-media="' + (t.tmdb.media === 'tv' ? 'tv' : 'movie') + '" data-tmdb="' + (+t.tmdb.id) + '" data-titre="' + esc(t.titre) + '" data-langue-originale="' + esc(t.langueOriginale || t.langue_originale || '') + '"></div>' : '') + '<div class="det-p">' + poster(t) + '</div><div>';
    h += '<h2 class="dt" id="sheet-title">' + esc(t.titre) + '</h2><div class="meta">' + meta(t) + (dur ? ' · ' + esc(dur) : '') + (t.original && t.original !== t.titre ? '<br>Titre original : ' + esc(t.original) : '') + '</div>';
    if (t.genres && t.genres.length) h += '<div class="chips" style="gap:6px;margin-bottom:8px">' + t.genres.map(function (g) { return '<span class="pill">' + esc(g) + '</span>'; }).join('') + '</div>';
    var raison = E.explain(p, t) || ''; if (raison.length > 70) raison = raison.slice(0, 69).replace(/\s+\S*$/, '') + '…';
    if (rated) {
      h += '<div class="verdict">' + ring(fr1(own), own / 10, 'lg own', 'Ta note ' + fr1(own) + ' sur 10') + '<div><div class="vt">' + (t.statut === 'abandon' ? 'Abandonné' : 'Ta note : ' + esc(classe(own))) + '</div><div class="vs">' + (t.prev ? 'On avait prévu ' + fr1(t.prev.m) + ' avant que tu voies le titre.' : 'Note prévue aujourd’hui : ' + fr1(p.m) + '.') + '</div></div></div>';
    } else if (t.statut !== 'deja_vu') {
      var fq = F.fourchette && S.model ? F.fourchette(p, S.model.n) : null; // audit 2.6 : sous 15 notes, une fourchette
      h += '<div class="verdict2"><p class="vphrase">Tu lui mettrais ' + (fq ? 'entre <b>' + fq[0] + ' et ' + fq[1] + '</b>' : '<b>' + fr1(p.m) + '</b>') + ' sur 10' + (p.sure && inAbos(t) ? sureBtn(t, 'fiche') : '') + '</p>' + (raison ? '<p class="muted vraison">' + esc(raison) + '</p>' : '') + '</div>';
    }
    if (!rated && t.statut !== 'deja_vu' && !demoOn()) {
      /* Audit 2.8 : un changement de plus de 0,5 point est expliqué (dernière note montrée gardée sur l'appareil). */
      try {
        var ck = 'prevue:' + t.id, last = parseFloat(localStorage.getItem(ck));
        if (isFinite(last) && Math.abs(p.m - last) > 0.5) h += '<p class="muted small" data-ch="prevue">Ta note prévue est passée de ' + fr1(last) + ' à ' + fr1(p.m) + ' : tes dernières notes ont précisé tes goûts.</p>';
        localStorage.setItem(ck, String(p.m));
      } catch (e) { }
    }
    var lien = safeUrl(t.lien), pl = (t.plateformes && t.plateformes.length) ? t.plateformes : [];
    h += '<div class="blk plats"><h3>Où le voir</h3>' + (pl.length ? pl.map(function (x) { return '<span class="pill">' + esc(x) + '</span>'; }).join('') : '<p class="muted small">Pas sur tes plateformes pour l’instant.</p>') +
      (t.plateforme_origine ? '<p class="small">Production originale : <b>' + esc(t.plateforme_origine) + '</b></p>' : '') +
      (lien ? '<div style="margin-top:6px"><a class="btn btn-s" href="' + esc(lien) + '" target="_blank" rel="noopener">Où regarder</a></div><p class="muted small" style="margin-top:6px">Disponibilités : JustWatch</p>' : '') + '</div>';
    if (!demoOn()) {
      var envie = t.statut === 'a_voir', dv = t.statut === 'deja_vu';
      h += '<div class="fbar"><button class="btn btn-p" type="button" data-act="status" data-id="' + id + '" data-v="a_voir" aria-pressed="' + envie + '">' + (envie ? '✓ À voir' : 'À voir') + '</button><button class="btn' + (dv ? ' on' : '') + '" type="button" data-act="dejavu" data-id="' + id + '" aria-pressed="' + dv + '">' + (dv ? '✓ ' : EYE_I) + 'Déjà vu</button></div>' + titreSocialSlot(t);
      if (dv && S.dvRow === t.id) h += '<div class="dvrow"><span>Et tu l’as…</span><div class="acts4" role="group" aria-label="Ta note">' + [[4, 'Adoré'], [3, 'Bien'], [2, 'Bof'], [1, 'Pas aimé']].map(function (c) { return '<button class="cls c' + c[0] + '" type="button" data-act="rate" data-id="' + id + '" data-v="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div></div>';
    }
    if (t.resume) h += '<p>' + esc(t.resume) + '</p>';
    if (t.pitch) h += '<p class="muted"><b style="color:var(--tx)">Pourquoi pour toi : </b>' + esc(t.pitch) + '</p>';
    h += partnerLines(t) + '<p>' + esc(E.explain(p, t)) + '</p>';
    if (p.contrib.length) {
      var mx = 0.5; p.contrib.forEach(function (c) { mx = Math.max(mx, Math.abs(c.v)); });
      h += '<div class="blk"><h3>Pourquoi</h3>' + p.contrib.map(function (c) { return '<div class="cb-r"><span>' + esc(c.label) + '</span><span class="vl">' + sgn(c.v) + '</span>' + dbar(c.v, mx) + '</div>'; }).join('') + '</div>';
    }
    if (p.near && p.near.length) h += '<div class="blk"><h3>Proche de</h3><ul class="near">' + p.near.map(function (n) { return '<li><span>' + esc(n.titre) + '</span><span class="muted">tu as mis ' + fr1(n.y) + '</span></li>'; }).join('') + '</ul></div>';
    if (p.flags && p.flags.length) h += '<div class="blk"><h3>Risques</h3>' + p.flags.map(function (f) { return '<span class="flag">' + esc(f.txt) + '</span>'; }).join('') + '</div>';
    if (t.vote > 0) h += '<p class="muted small">Note publique ' + fr1(t.vote) + (t.votes ? ' (' + String(Math.round(t.votes)).replace(/\B(?=(\d{3})+$)/g, '\u202f') + ' votes)' : '') + ', affichée pour info : on ne s’en sert pas pour classer.</p>';
    if (t.kw && t.kw.length) h += '<div class="blk"><h3>Mots-clés</h3><div class="chips" style="gap:6px">' + t.kw.slice(0, 8).map(function (k) { return '<span class="pill">' + esc(k) + '</span>'; }).join('') + '</div></div>';
    /* actions */
    if (demoOn()) return h + demoActs(t) + '</div></div>';
    var vu = t.statut === 'vu';
    h += '<div class="blk"><h3>Ma note</h3><div class="acts4" role="group" aria-label="Classe">' + [[4, 'Adoré'], [3, 'Bien'], [2, 'Bof'], [1, 'Pas aimé']].map(function (c) { return '<button class="cls c' + c[0] + '" type="button" data-act="rate" data-id="' + id + '" data-v="' + c[0] + '" aria-pressed="' + (vu && t.etoiles === c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div>' +
      '<div class="lbl">Note fine sur 10</div><div class="notes" role="group" aria-label="Note fine">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return '<button class="cls" type="button" data-act="note" data-id="' + id + '" data-v="' + n + '" aria-pressed="' + (vu && t.note === n) + '">' + n + '</button>'; }).join('') + '</div>' +
      '<div class="acts3">' + [['refuse', 'Pas pour moi'], ['abandon', 'Abandonné']].map(function (s) { return '<button class="chip" type="button" data-act="status" data-id="' + id + '" data-v="' + s[0] + '" aria-pressed="' + (t.statut === s[0]) + '">' + s[1] + '</button>'; }).join('') + '</div>';
    if (t.statut === 'vu' || t.statut === 'abandon' || t.statut === 'refuse') {
      var decu = (t.statut === 'vu' && typeof t.etoiles === 'number' && t.etoiles <= 2) || t.statut === 'abandon' || t.statut === 'refuse';
      h += '<div class="lbl" data-raisons="1">' + (decu ? 'Qu’est-ce qui ne t’a pas plu ? Seriiz en tient compte' : 'Qu’est-ce qui t’a plu ?') + '</div><div class="chips" role="group" aria-label="Raisons">' + (decu ? E.RAISONS_DECU : E.RAISONS_AIME).map(function (r) { return '<button class="chip" type="button" data-act="reason" data-id="' + id + '" data-v="' + esc(r) + '" aria-pressed="' + ((t.raisons || []).indexOf(r) >= 0) + '">' + esc(r) + '</button>'; }).join('') + '</div>';
    }
    if (t.statut !== 'candidat') h += '<div style="margin-top:12px"><button class="btn btn-s" type="button" data-act="status" data-id="' + id + '" data-v="candidat">Remettre dans les propositions</button></div>';
    h += '</div></div></div>';
    return h;
  }
  function titreSocialSlot(t) {
    var tm = t.tmdb || {};
    return '<div data-ilot="titre-social" data-id="' + esc(t.id) + '" data-titre="' + esc(t.titre) + '" data-annee="' + esc(t.annee || '') + '" data-type="' + esc(t.type || '') + '" data-poster="' + esc(safeUrl(t.poster) || '') + '" data-media="' + esc(tm.media || '') + '" data-tmdb="' + esc(tm.id || '') + '"></div>';
  }
  function renderSheet() {
    if (!S.sheetId) return;
    var t = find(S.sheetId);
    if (!t) { closeSheet(); return; }
    var top = $sheet.scrollTop;
    var oldBa = S.baId === t.id ? $sbody.querySelector('[data-ilot="ba"]') : null; // la bande-annonce en lecture survit aux re-rendus
    $sbody.innerHTML = detail(t);
    if (oldBa) { var nb = $sbody.querySelector('[data-ilot="ba"]'); if (nb && nb.parentNode) nb.parentNode.replaceChild(oldBa, nb); }
    S.baId = t.id;
    $sheet.scrollTop = top;
    if (S.versRaisons === t.id) { // note basse donnée depuis la fiche : on amène la question des raisons à l'écran
      var bl = $sbody.querySelector('[data-raisons]');
      if (bl) { S.versRaisons = null; bl.scrollIntoView({ block: 'center', behavior: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    }
    monterIlots();
  }
  function openSheet(id) {
    if (!find(id)) return;
    S.prevFocus = document.activeElement; S.sheetId = id;
    $root.hidden = false; document.body.classList.add('lock');
    renderSheet(); $sheet.scrollTop = 0; $sheet.focus();
  }
  function closeSheet() {
    if (!S.sheetId && $root.hidden) return;
    S.sheetId = null; S.baId = null; S.dvRow = null; $root.hidden = true; document.body.classList.remove('lock');
    var f = S.prevFocus; S.prevFocus = null;
    if (f && f.focus && document.contains(f)) f.focus();
  }

  /* ---------- rendu ---------- */
  /* Ancres de la visite guidée : la note de la première grande carte (îlot Pour toi) et les onglets (index.html) portent [data-visite]. */
  function monterIlots() { try { if (window.Flair && window.Flair.ilots && window.Flair.ilots.monter) { window.Flair.ilots.monter($view); window.Flair.ilots.monter($sbody); } } catch (e) { if (window.console) console.error(e); } }
  function focusKey(el) {
    if (!el || !el.getAttribute || el === document.body) return null;
    var inSheet = $sheet.contains(el), a = el.getAttribute('data-act'), sel = null;
    if (el.id && !a) sel = '#' + el.id;
    else if (a) { sel = '[data-act="' + a + '"]'; ['id', 'v', 'dir'].forEach(function (k) { var v = el.getAttribute('data-' + k); if (v != null) sel += '[data-' + k + '="' + String(v).replace(/"/g, '\\"') + '"]'; }); }
    if (!sel) return null;
    return { sel: sel, root: inSheet ? $sbody : $view, ss: el.selectionStart, se: el.selectionEnd };
  }
  function render() {
    var fk = focusKey(document.activeElement), sy = window.scrollY, rails = {};
    Array.prototype.forEach.call($view.querySelectorAll('.track[data-row]'), function (n) { rails[n.getAttribute('data-row')] = n.scrollLeft; });
    memoP = {};
    try {
      var html, gate = accountGate();
      document.body.classList.toggle('bare', gate != null);
      var aux = document.getElementById('top-aux'); if (aux) aux.innerHTML = (gate != null && cp().etat === 'deconnecte' && S.dScreen === 'demo') ? '<button class="linkbtn" type="button" data-act="dlogin">Déjà un compte ? Me connecter</button>' : '';
      if (gate != null && gate.indexOf('<div data-ilot="accueil"') === 0 && $view.querySelector('[data-ilot="accueil"][data-ilot-monte="1"]')) return afterRender(fk, sy, rails); // l'accueil est déjà monté : on ne le détruit pas à chaque rendu
      if (gate != null) { $view.innerHTML = gate; if (!$root.hidden && !(demoOn() && S.dScreen === 'demo')) closeSheet(); return afterRender(fk, sy, rails); }
      checkAdmin(); visite();
      if (!E || !S.model) html = '<div class="banner" role="alert"><span>Le moteur de recommandation n’a pas pu démarrer. Recharge la page.</span></div>';
      else html = ({ 'pour-toi': viewPourToi, flairplus: viewFlairplus, noter: viewNoter, ensemble: viewEnsemble, chercher: viewChercher, liste: viewListe, profil: viewProfil, admin: viewAdmin })[S.route]();
      if (D && ds().error === 'sauvegarde') html = banner('Une modification n’a pas pu être enregistrée. Vérifie ta connexion.', 'sauvegarde') + html;
      if (!D) html = '<div class="banner" role="alert"><span>L’enregistrement est introuvable : on affiche seulement la base de départ, sans sauvegarde.</span></div>' + html;
      var pt = (S.route === 'pour-toi' && html.indexOf('data-ilot="pourtoi"') >= 0 && $view.querySelector('[data-ilot="pourtoi"][data-ilot-monte="1"]')) || (S.route === 'ensemble' && html.indexOf('data-ilot="ensemble"') >= 0 && $view.querySelector('[data-ilot="ensemble"][data-ilot-monte="1"]'));
      if (pt) { if (F.ilots && F.ilots.rafraichir) F.ilots.rafraichir(); } // l'îlot Pour toi n'est pas détruit : il est averti du changement de données
      else $view.innerHTML = html;
      renderSheet();
    } catch (e) {
      if (window.console) console.error(e);
      $view.innerHTML = '<div class="banner" role="alert"><span>Cet écran a rencontré une erreur : ' + esc(e && e.message) + '. Les autres onglets restent utilisables.</span></div>';
    }
    afterRender(fk, sy, rails);
  }
  function afterRender(fk, sy, rails) {
    Array.prototype.forEach.call($view.querySelectorAll('.track[data-row]'), function (n) { var v = rails[n.getAttribute('data-row')]; if (v) n.scrollLeft = v; });
    window.scrollTo(0, sy);
    if (fk) {
      var el = fk.root.querySelector(fk.sel);
      if (el && el !== document.activeElement) { try { el.focus({ preventScroll: true }); if (fk.ss != null && el.setSelectionRange) el.setSelectionRange(fk.ss, fk.se); } catch (e2) { } }
    }
    if (S.focusAvis && S.route === 'profil') { S.focusAvis = false; var av = document.getElementById('avis'); if (av) av.scrollIntoView(); }
    updateTick();
    monterIlots();
    if (S.route === 'admin') initCharts();
  }
  function updateTick() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-since]'), function (n) { n.textContent = Math.max(0, Math.round((Date.now() - (+n.getAttribute('data-since'))) / 1000)) + ' s'; });
  }
  function route() {
    var r = (location.hash || '').replace(/^#/, '').split('?')[0];
    if (ROUTES.indexOf(r) < 0) r = 'pour-toi';
    if (r === 'admin' && S.adminChecked === cp().userId && !S.isAdmin) { r = 'pour-toi'; if (location.hash !== '#pour-toi') location.hash = '#pour-toi'; }
    if (r === 'admin' && S.isAdmin && (!S.adm) && cp().etat === 'connecte') setTimeout(function () { if (S.route === 'admin' && !S.adm) loadAdmin(); }, 0);
    if (r === 'flairplus' && F.ilots && F.ilots.flairplusOuvert && !F.ilots.flairplusOuvert() && !(F.ilots.abonnementEnAttente && F.ilots.abonnementEnAttente())) { r = 'pour-toi'; if (location.hash.split('?')[0] === '#flairplus') history.replaceState(null, '', '#pour-toi' + (location.hash.indexOf('?') >= 0 ? location.hash.slice(location.hash.indexOf('?')) : '')); }
    var changed = r !== S.route; S.route = r;
    Array.prototype.forEach.call(document.querySelectorAll('.tabs a, .loupe'), function (a) { if (a.getAttribute('data-route') === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.title = 'Seriiz';
    if (changed) window.scrollTo(0, 0);
  }

  /* ---------- modèle ---------- */
  function sigOf(ts) {
    return ts.filter(function (t) { return E.target(t); }).map(function (t) { return [t.id, t.statut, t.note, t.etoiles, E.TRAITS.map(function (k) { return E.tv(t, k.k); }).join('')].join(':'); }).sort().join('|');
  }
  function refreshModel() {
    var ts = titles(), m = (D && D.modele && D.modele()) || { priors: null, grid: [1] }, sig = sigOf(ts) + '#' + JSON.stringify(m.priors || null) + (m.grid || []).join(',');
    if (sig !== S.sig || !S.ev) { S.ev = E.evaluate(ts, { priors: m.priors, grid: m.grid }); S.sig = sig; }
    S.model = E.train(ts, S.ev.alpha, m.priors, { collectif: true });
    var pt = partner();
    S.pm = pt ? E.train(partnerTitles(), pt.alpha, pt.priors) : null;
  }
  function onChange() {
    render();
    clearTimeout(timer);
    timer = setTimeout(function () {
      try { refreshModel(); } catch (e) { if (window.console) console.error(e); }
      render();
      if (S.ratedPending) { S.ratedPending = false; toast('Recommandations mises à jour'); }
    }, 300);
  }

  /* ---------- actions sur les titres ---------- */
  function persist(t, patch) {
    if (!D) { toast('Enregistrement indisponible pour l’instant.', true); return Promise.resolve(); }
    var p;
    try { p = byId(t.id) ? D.patchTitle(t.id, patch) : D.saveTitle(Object.assign({}, t, { ajoute: Date.now() }, patch)); } catch (e) { p = Promise.reject(e); }
    return Promise.resolve(p).catch(function () { toast('Enregistrement impossible pour le moment.', true); });
  }
  /* Copie de l'état d'un titre avant une action : rendue telle quelle à annuler(). */
  function avantDe(t) { try { return JSON.parse(JSON.stringify(t)); } catch (e) { return Object.assign({}, t); } }
  function ouvrirFiche(id, o) {
    if (find(id)) { ev('fiche_ouverte', { origine: o }); S.ficheOrig = o; }
    openSheet(id);
  }
  function marquerTitre(t, statut, o) {
    var avant = avantDe(t);
    if (statut === 'deja_vu') ev('deja_vu', { origine: o });
    else if (statut === 'a_voir' && t.statut !== 'a_voir') ev('envie', { origine: o });
    return persist(t, { statut: statut, aNoter: false }).then(function () { return avant; });
  }
  function annulerTitre(t, avant) {
    avant = avant || {};
    return persist(t, { statut: avant.statut || 'candidat', etoiles: avant.etoiles == null ? null : avant.etoiles, note: avant.note == null ? null : avant.note, aNoter: !!avant.aNoter, prev: avant.prev || null, origine: avant.origine || null, raisons: avant.raisons || [] });
  }
  /* Toast avec actions (Annuler, Le noter ?) : 5 secondes. */
  function toastAct(msg, acts, ms) {
    var d = document.createElement('div'); d.className = 'toast toast-act';
    var sp = document.createElement('span'); sp.textContent = msg; d.appendChild(sp);
    var off = function () { if (d.parentNode) d.parentNode.removeChild(d); };
    acts.forEach(function (a) { var b = document.createElement('button'); b.type = 'button'; b.textContent = a[0]; b.addEventListener('click', function () { a[1](d, off); }); d.appendChild(b); });
    $toasts.appendChild(d); setTimeout(off, ms || 5000);
    return d;
  }
  function dejaVu(t, o, inSheet) {
    var id = t.id, p = marquerTitre(t, 'deja_vu', o);
    var court = t.titre && t.titre.length <= 24 ? 'Déjà vu : ' + t.titre + '.' : 'Déjà vu.';
    var msg = inSheet ? 'Déjà vu. Il ne reviendra plus.' : court;
    var acts = [['Annuler', function (d, off) { off(); p.then(function (avant) { annulerTitre(find(id) || t, avant); }); }]];
    if (!inSheet) acts.push(['Le noter ?', function (d, off) {
      off(); var r = toastAct('Et tu l’as…', [4, 3, 2, 1].map(function (n) { return [{ 4: 'Adoré', 3: 'Bien', 2: 'Bof', 1: 'Pas aimé' }[n], function (d2, off2) { off2(); rate(find(id) || t, { statut: 'vu', etoiles: n, note: null }, o); }]; }), 5000);
    }]);
    toastAct(msg, acts, 5000);
    if (inSheet) { S.dvRow = id; setTimeout(function () { if (S.dvRow === id) { S.dvRow = null; renderSheet(); } }, 10000); }
    return p;
  }
  function rate(t, patch, el) {
    var extra = { aNoter: false }, prev = t.prev, fige = !!prev, queue = !!t.aNoter;
    if (!E.isRated(t) && !t.prev && S.model) { extra.prev = E.snapshot(E.predict(S.model, t)); prev = extra.prev; fige = true; }
    S.ratedPending = true;
    var o = origine(el);
    if (!E.isRated(t) && !(t.statut === 'je_regarde' && t.origine)) extra.origine = o; // un « Je regarde » garde l'origine du clic d'origine (note du lendemain : pour_toi) ; gardé dans le titre : sert à mesurer la justesse des vraies recommandations (docs/indicateurs.md)
    if (typeof patch.etoiles === 'number') { ev('note', { origine: o, etoiles: patch.etoiles, recommande: fige && !queue, sur: !!(prev && prev.sure) }); if (F.ilots && F.ilots.apresNote) F.ilots.apresNote(); if (fige) { try { window.dispatchEvent(new CustomEvent('flair:prediction-verifiee', { detail: { id: t.id } })); } catch (e) { } } }
    return persist(t, Object.assign(extra, patch));
  }
  function act(a, el) {
    var id = el.getAttribute('data-id'), v = el.getAttribute('data-v'), t = id ? find(id) : null;
    switch (a) {
      case 'open': ouvrirFiche(id, origine(el)); break;
      case 'dejavu':
        if (!t) break;
        if (t.statut === 'deja_vu') { persist(t, { statut: 'candidat', aNoter: false }); S.dvRow = null; toast('Retiré de tes Déjà vus.'); }
        else if (F.actions && F.actions.vuNoter) F.actions.vuNoter(id, origine(el));
        else dejaVu(t, origine(el), $sheet.contains(el));
        break;
      case 'vunoter': if (t && F.actions && F.actions.vuNoter) F.actions.vuNoter(id, 'ma_liste'); break;
      case 'retirer': if (t) { persist(t, { statut: 'candidat', aNoter: false }); toast('Retiré de tes Déjà vus.'); } break;
      case 'sure': if (window.Flair && Flair.ilots && Flair.ilots.ouvrirValeurSure) Flair.ilots.ouvrirValeurSure(id, el.getAttribute('data-ecran') || 'pour_toi'); break;
      case 'invite': doInvite(); break;
      case 'copymsg': copyMsg(); break;
      case 'close': closeSheet(); break;
      case 'type': S.type = v; render(); break;
      case 'mine': S.mine = !S.mine; render(); break;
      case 'seg': S.seg = v; render(); break;
      case 'ltype': S.ltype = v; render(); break;
      case 'dismiss': delete S.err[v]; if (v === 'sauvegarde') ds().error = null; if (v === 'identify') S.foundErr = null; render(); break;
      case 'goplan': break;
      case 'rail': { var tr = el.parentNode.querySelector('.track'); if (tr) tr.scrollBy({ left: (+el.getAttribute('data-dir')) * tr.clientWidth * 0.85, behavior: 'smooth' }); break; }
      case 'rate': if (t) { if (+v <= 2) S.versRaisons = t.id; rate(t, { statut: 'vu', etoiles: +v, note: null }, el); } break;
      case 'note': if (t) { if (E.starsFromNote(+v) <= 2) S.versRaisons = t.id; rate(t, { statut: 'vu', note: +v, etoiles: E.starsFromNote(+v) }, el); } break;
      case 'status':
        if (!t) break;
        if (v === 'candidat') persist(t, { statut: 'candidat', etoiles: null, note: null, aNoter: false });
        else if (v === 'abandon') rate(t, { statut: t.statut === 'abandon' ? 'candidat' : 'abandon' });
        else { if (v === 'a_voir' && t.statut !== 'a_voir') ev('envie', { origine: origine(el) }); persist(t, { statut: t.statut === v ? 'candidat' : v, aNoter: false }); }
        break;
      case 'reason': {
        if (!t) break;
        var rs = (t.raisons || []).slice(), i = rs.indexOf(v);
        if (i >= 0) rs.splice(i, 1); else rs.push(v);
        S.ratedPending = true;
        persist(t, { raisons: rs, t: E.applyReasons(t, rs) });
        break;
      }
      case 'focus': S.focus = v || null; render(); break;
      case 'eye': S.aShow = !S.aShow; render(); break;
      case 'notme': S.aStep = 1; S.aErr = null; S.aPass2 = ''; render(); break;
      case 'gotoavis': S.avisPage = S.route; S.focusAvis = true; if (S.route !== 'profil') location.hash = '#profil'; else render(); break;
      case 'dpick': case 'dunpick': dToggle(id); break;
      case 'dvoir': { var dv = demoLoad(), di = dv.aVoir.indexOf(id); if (di >= 0) dv.aVoir.splice(di, 1); else dv.aVoir.push(id); demoSave(); renderSheet(); dSync(false); break; }
      case 'dsignup': case 'dlogin': dToAuth(); break;
      case 'dback': S.dScreen = 'demo'; S.aErr = null; render(); window.scrollTo(0, 0); break;
      case 'affine': break;
      case 'freco': S.fReco = S.fReco === +v ? null : +v; render(); break;
      case 'fnote': S.fNote = +v; S.fErr = null; render(); break;
      case 'admload': S.adm = null; loadAdmin(); break;
      case 'admask': S.admConfirm = v; S.admPw = null; render(); break;
      case 'admno': S.admConfirm = null; render(); break;
      case 'admgo': doReset(v); break;
      case 'admcopy': copyText(S.admPw && S.admPw.pw, 'Mot de passe copié'); break;
      case 'admin': location.hash = '#admin'; break;
      case 'forgot': S.aForgot = !S.aForgot; render(); break;
      case 'importlocal': S.impBusy = true; S.err.imp = null; render(); Promise.resolve().then(function () { return D.importerLocal(); }).then(function () { S.impBusy = false; S.sig = null; onChange(); }, function () { S.impBusy = false; S.err.imp = 'La reprise a échoué. Réessaie.'; render(); }); break;
      case 'noimport': resetQ(); if (D.refuserImport) D.refuserImport(); else { ds().importLocal = null; ds().besoinQuestionnaire = true; } render(); break;
      case 'qformat': S.qFormat = v; render(); break;
      case 'qplat': { var qi = S.qPlats.indexOf(v); if (qi >= 0) S.qPlats.splice(qi, 1); else S.qPlats.push(v); render(); break; }
      case 'qrep': S.qRep[id] = +v; render(); break;
      case 'qnote': { var cu = S.qNotes[id]; if (v === 'passe') { if (cu && cu.statut === 'passe') delete S.qNotes[id]; else S.qNotes[id] = { statut: 'passe' }; } else if (cu && cu.etoiles === +v) delete S.qNotes[id]; else S.qNotes[id] = { etoiles: +v }; render(); break; }
      case 'qnext': S.qStep = Math.min(3, S.qStep + 1); window.scrollTo(0, 0); render(); break;
      case 'qback': S.qStep = Math.max(1, S.qStep - 1); window.scrollTo(0, 0); render(); break;
      case 'qcancel': S.redo = false; ds().besoinQuestionnaire = false; resetQ(); render(); break;
      case 'qfinish': qFinish(); break;
      case 'aubin': S.qBusy = true; render(); Promise.resolve().then(function () { return D.profilDepart(); }).then(function () { S.qBusy = false; S.sig = null; resetQ(); ds().besoinQuestionnaire = false; onChange(); }, function () { S.qBusy = false; S.qErr = 'Impossible de charger le profil de départ.'; render(); }); break;
      case 'redo': S.redo = true; resetQ(); if (D.recommencerQuestionnaire) D.recommencerQuestionnaire(); else ds().besoinQuestionnaire = true; window.scrollTo(0, 0); render(); break;
      case 'revisite': if (F.ilots && F.ilots.relancerVisite) F.ilots.relancerVisite(); toast('La visite recommence.'); location.hash = '#pour-toi'; break;
      case 'logout': doLogout(); break;
      case 'avisagain': S.fDone = false; render(); break;
      case 'copycode': copyCode(); break;
      case 'unlink': doUnlink(); break;
      case 'relink': if (D && D.linkSeed && !busy()) { try { Promise.resolve(D.linkSeed()).catch(function () { }); } catch (e) { } onChange(); } break;
      case 'tmdbsearch': tmdbSearch(); break;
      case 'pick': if (S.tmdbRes && S.tmdbRes[+v]) identify(S.tmdbRes[+v]); break;
      case 'discover': discover(); break;
      case 'toRate': toRate(); break;
      case 'identify': identify(); break;
      case 'cancel': try { if (D) D.claude.cancel(); } catch (e) { } break;
      case 'plat': {
        var cur = settings().plateformes.slice(), k = cur.indexOf(v);
        if (k >= 0) cur.splice(k, 1); else cur.push(v);
        if (D) D.saveSettings({ plateformes: cur }); break;
      }
      case 'epoque': if (D) D.saveSettings({ epoque: +v || 0 }); break;
      case 'export': doExport(); break;
      case 'copy': doCopy(); break;
      case 'import': doImport(S.impText); break;
    }
  }
  function claudeCall(kindName, errKey, fn, done) {
    if (!D || !D.claude || busy()) return;
    S.err[errKey] = null; S.busy = { kind: kindName, since: Date.now() }; render();
    var p; try { p = fn(); } catch (e) { p = Promise.reject(e); }
    Promise.resolve(p).then(function (r) { S.busy = null; done(r); render(); }).catch(function (e) {
      S.busy = null; var m = errMsg(e); if (m) S.err[errKey] = m; render();
    });
  }
  function discover() {
    claudeCall('discover', 'discover', function () { return D.claude.discover({ n: 24, type: S.type === 'tout' ? undefined : S.type, focus: S.focus || undefined, rank: function (t) { return S.model ? E.predict(S.model, t).m : 0; } }); }, function (list) {
      toast(list && list.length ? list.length + ' nouveaux titres ajoutés' : 'Aucun nouveau titre cette fois.');
    });
  }
  function toRate() {
    claudeCall('toRate', 'toRate', function () { return D.claude.toRate(12); }, function (list) {
      toast(list && list.length ? list.length + ' titres à noter' : 'Rien de nouveau à noter.');
    });
  }
  function identify(light) {
    var q = light || S.searched; if (!q) return;
    S.foundErr = null; S.found = null;
    claudeCall('identify', 'identify', function () { return D.claude.identify(q); }, function (t) {
      if (t && t.id) { S.extra[t.id] = t; S.found = t.id; } else S.foundErr = 'On n’a pas reconnu ce titre. Vérifie l’orthographe ou ajoute l’année.';
    });
  }
  /* Distance d'édition (fautes de frappe) entre deux textes normalisés. */
  function lev(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) { d[i] = [i]; }
    for (j = 1; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  var POPULAIRES = ['Titanic','Avatar','Inception','Interstellar','Gladiator','Matrix','Le Parrain','Pulp Fiction','Forrest Gump','Fight Club','Shrek','Jurassic Park','Star Wars','Le Seigneur des anneaux','Harry Potter','Les Gardiens de la Galaxie','Avengers','Iron Man','Spider-Man','Batman','Joker','Black Panther','Top Gun','Mission impossible','Fast and Furious','Pirates des Caraïbes','Le Roi Lion','La Reine des neiges','Vice-versa','Toy Story','Le Monde de Nemo','Ratatouille','Les Indestructibles','Coco','Intouchables','Amélie Poulain','Le Fabuleux Destin d’Amélie Poulain','Taxi','Astérix','Bienvenue chez les Ch’tis','Le Diner de cons','Oppenheimer','Barbie','Dune','Parasite','Django Unchained','Inglourious Basterds','Kill Bill','Les Évadés','La Ligne verte','Seven','Le Silence des agneaux','Shutter Island','Le Loup de Wall Street','Whiplash','La La Land','Mad Max','Blade Runner','Alien','Terminator','Retour vers le futur','Indiana Jones','Les Dents de la mer','E.T.','Le Cinquième Élément','Léon','Casino Royale','Skyfall','Breaking Bad','Game of Thrones','Stranger Things','The Witcher','Peaky Blinders','La Casa de Papel','Squid Game','Dark','Lupin','Narcos','Black Mirror','Friends','The Office','Sherlock','Vikings','The Crown','The Last of Us','House of the Dragon','Wednesday','The Mandalorian','Better Call Saul','Prison Break','Dexter','Lost','Les Simpson','Family Guy','South Park','Rick et Morty','Docteur House','Grey’s Anatomy','The Big Bang Theory','How I Met Your Mother','Gossip Girl','Riverdale','Bridgerton','Emily in Paris','Les Bracelets rouges','Dix pour cent','Le Bureau des légendes','Engrenages','Un village français','Kaamelott','Hippocrate','Mindhunter','Ozark','Succession','Severance','The Bear','Fargo','True Detective','Chernobyl','Mr. Robot','The Boys','Arcane','Cyberpunk Edgerunners','Death Note','Naruto','One Piece','Attack on Titan','Demon Slayer','Le Voyage de Chihiro','Your Name','Princesse Mononoké','Mon voisin Totoro','Le Château ambulant','Coup de foudre à Notting Hill','Pretty Woman','Dirty Dancing','Love Actually','Le Journal de Bridget Jones','Orgueil et Préjugés','Twilight','Hunger Games','Divergente','Le Labyrinthe','Maze Runner','Scream','Conjuring','Annabelle','Insidious','Get Out','Us','Midsommar','Hérédité','Smile','Saw','Ça','Shining','Misery','Psychose','Les Oiseaux'];
  /* Titre connu le plus proche de ce qui a été tapé (une ou deux lettres de travers), sinon null. */
  function titreProche(q) {
    var nq = E.norm(q), best = null, bd = 99;
    if (nq.length < 4) return null;
    var cat = []; try { var C = window.Flair && window.Flair.CATALOG; if (C) Object.keys(C).forEach(function (k) { cat.push({ titre: C[k].titre, original: C[k].original }); }); } catch (e) { }
    POPULAIRES.map(function (x) { return { titre: x }; }).concat(cat, titles()).forEach(function (t) {
      [t.titre, t.original].forEach(function (x) {
        var nt = E.norm(x || ''); if (!nt) return;
        var dd = lev(nq, nt.length > nq.length + 2 ? nt.slice(0, nq.length + 1) : nt);
        if (dd < bd) { bd = dd; best = x; }
      });
    });
    return best && bd > 0 && bd <= Math.max(1, Math.min(3, Math.floor(nq.length / 4))) ? best : null;
  }
  function tmdbSearch() {
    var q = S.searched; if (!q) return;
    S.tmdbCorr = null;
    var filtre = function (list) { return (list || []).filter(function (r) { var k = null; try { k = D && D.findKnown && D.findKnown(r); } catch (e) { } return notDV(k); }); };
    claudeCall('search', 'search', function () {
      var c = titreProche(q);
      return Promise.resolve(D.claude.search(q)).then(function (list) {
        var l = filtre(list);
        if (!c || E.norm(c) === E.norm(q)) return { list: l, corr: null };
        /* Une faute de frappe probable : les résultats du titre connu le plus proche passent devant. */
        return Promise.resolve(D.claude.search(c)).then(function (l2) {
          var vus = {}, out = [];
          filtre(l2).concat(l).forEach(function (r) { var k = r.tmdb ? r.tmdb.media + r.tmdb.id : r.id; if (!vus[k]) { vus[k] = 1; out.push(r); } });
          return { list: out, corr: c };
        });
      });
    }, function (r) { S.tmdbRes = r.list; S.tmdbCorr = r.corr; S.tmdbQ = q; });
  }
  function search() {
    var q = (S.q || '').trim(); if (!q) return;
    S.searched = q; S.found = null; S.foundErr = null; S.err.identify = null; S.err.search = null; S.tmdbRes = null;
    var res = [];
    try { res = D ? D.searchLocal(q) : titles().filter(function (t) { return E.norm(t.titre + ' ' + (t.original || '')).indexOf(E.norm(q)) >= 0; }).slice(0, 20); } catch (e) { }
    S.local = (res || []).filter(notDV); render();
    if (D && sampleOn()) {
      /* Une découverte peut tourner : on attend qu'elle finisse au lieu d'ignorer la recherche. */
      var essais = 0, lance = function () { if (S.searched !== q) return; if (busy() && essais++ < 40) { setTimeout(lance, 700); return; } tmdbSearch(); };
      lance();
    }
  }
  function doExport() {
    if (!D) return;
    var txt = D.exportJSON(), name = 'flair-export-' + new Date().toISOString().slice(0, 10) + '.json';
    Promise.resolve().then(function () { return D.download(name, txt); }).then(function () { S.exportText = null; toast('Export enregistré'); render(); })
      .catch(function () { S.exportText = txt; render(); toast('Téléchargement indisponible : copie le texte affiché.', true); });
  }
  function doCopy() {
    var ta = document.getElementById('exp-text'); if (!ta) return;
    var fallback = function () { ta.focus(); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { } toast(ok ? 'Copié' : 'Sélectionné : copie avec Ctrl+C', !ok); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(function () { toast('Copié'); }, fallback); else fallback();
  }
  function doImport(text) {
    if (!D) return;
    if (!text || !text.trim()) { toast('Rien à importer.', true); return; }
    Promise.resolve().then(function () { return D.importJSON(text); }).then(function (r) { S.impText = ''; toast((r.ajoutes || 0) + ' ajouté' + ((r.ajoutes || 0) > 1 ? 's' : '') + ', ' + (r.maj || 0) + ' mis à jour'); render(); })
      .catch(function () { toast('Import impossible : le texte n’est pas une sauvegarde valide.', true); });
  }

  /* ---------- événements ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-act]');
    if (!el || el.tagName === 'INPUT') return;
    var a = el.getAttribute('data-act');
    try { act(a, el); } catch (err) { if (window.console) console.error(err); }
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.getAttribute && el.getAttribute('data-act') === 'qtout') { S.qTout = el.checked; }
    if (el.getAttribute && el.getAttribute('data-act') === 'strict') { if (D) D.saveSettings({ strict: el.checked }); }
    if (el.getAttribute && el.getAttribute('data-act') === 'tout') { if (D) D.saveSettings({ toutAcces: el.checked }); }
    else if (el.getAttribute && el.getAttribute('data-act') === 'importfile' && el.files && el.files[0]) {
      var rd = new FileReader(); rd.onload = function () { doImport(String(rd.result || '')); }; rd.onerror = function () { toast('Lecture du fichier impossible.', true); }; rd.readAsText(el.files[0]);
    }
  });
  document.addEventListener('input', function (e) {
    var b = e.target.getAttribute && e.target.getAttribute('data-bind'); if (b) S[b] = e.target.value;
    if (e.target.id === 'd-q') { S.dQ = e.target.value; var sr = document.getElementById('d-sres'); if (sr) sr.innerHTML = dSearchH(); }
    if (b === 'delText') { var db = document.querySelector('form[data-form=del] button[type=submit]'); if (db) db.disabled = S.delText !== 'SUPPRIMER' || S.delBusy; }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target.getAttribute && e.target.getAttribute('data-form'); if (!f) return;
    e.preventDefault();
    if (f === 'discover') discover(); else if (f === 'search') search(); else if (f === 'auth') doAuth(); else if (f === 'pw') doPw(); else if (f === 'avis') doAvis(); else if (f === 'del') doDelete(); else if (f === 'link') doLink();
  });
  document.addEventListener('error', function (e) {
    var im = e.target;
    if (!im || im.tagName !== 'IMG' || !im.getAttribute('data-fb')) return;
    var t = fbMap[im.getAttribute('data-fb')]; im.removeAttribute('data-fb');
    if (!t) return;
    var tmp = document.createElement('div'); tmp.innerHTML = posterSvg(t);
    if (tmp.firstChild && im.parentNode) im.parentNode.replaceChild(tmp.firstChild, im);
  }, true);
  document.addEventListener('keydown', function (e) {
    if ($root.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
    if (e.key === 'Tab') {
      var f = Array.prototype.filter.call($sheet.querySelectorAll('button,a[href],input,textarea,select,[tabindex="0"]'), function (n) { return !n.disabled && n.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (!$sheet.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && (document.activeElement === first || document.activeElement === $sheet)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener('hashchange', function () { route(); closeSheet(); render(); });
  setInterval(updateTick, 1000);

  /* ---------- contrat avec les îlots : window.Flair.actions (docs/lot1-plan.md, section 7) ---------- */
  function posterOf(t) { return { id: t.id, titre: t.titre, annee: t.annee, type: t.type, poster: safeUrl(t.poster) || null, plateformes: (t.plateformes || []).slice(0, 3), dejaVu: t.statut === 'deja_vu' }; }
  F.actions = {
    /* Les n prochains titres à noter : ni Déjà vu, ni vus, ni refusés, ni passés (seuls les candidats), selon l'époque choisie. */
    fileNoter: function (n) {
      n = n || 10;
      if (!E || !S.model) return Promise.resolve([]);
      function calc() {
        var all = titles(), ep = settings().epoque, seen = {}, list = [];
        // En tête : les « Déjà vu » sans note (le plus récent d'abord), puis la file à noter, puis la file du moteur.
        var vus = all.filter(function (t) { return t.statut === 'deja_vu' && !t.etoiles && !(typeof t.note === 'number' && t.note >= 1); }).sort(function (a, b) { return (b.maj || b.ajoute || 0) - (a.maj || a.ajoute || 0); });
        var first = all.filter(function (t) { return t.statut === 'candidat' && t.aNoter && E.epoqueOk(t, ep); });
        // Noter sert à noter ce qu'on a vu : seulement des titres connus (plus de 800 avis), jamais les nouveautés du moment.
        var connus = E.queue(S.model, all, 80, ep).filter(function (t) { return (t.notoriete || 0) >= 2; });
        vus.concat(first, connus).forEach(function (t) { if (!seen[t.id] && list.length < n && (t.statut === 'candidat' || t.statut === 'deja_vu')) { seen[t.id] = 1; list.push(t); } });
        return list;
      }
      var list = calc();
      // Pas assez de titres (nouveau compte) : on remplit la file avant de lancer la série, pour qu'elle compte bien n titres.
      if (list.length >= n || !D || !D.claude) return Promise.resolve(list.map(posterOf));
      // Si l'appli cherche déjà des titres (Pour toi), on attend qu'elle ait fini (30 s au plus) au lieu de rendre une liste courte.
      function libre(k) { return !busy() || k >= 60 ? Promise.resolve() : new Promise(function (r) { setTimeout(r, 500); }).then(function () { return libre(k + 1); }); }
      return libre(0).then(function () {
        list = calc();
        if (list.length >= n || busy()) return list.map(posterOf);
        S.busy = { kind: 'toRate', since: Date.now() };
        return Promise.resolve().then(function () { return D.claude.toRate(Math.max(12, n + 4)); })
          .catch(function () { /* hors ligne : on garde ce qu'on a */ })
          .then(function () { S.busy = null; return calc().map(posterOf); });
      });
    },
    noter: function (id, etoiles, orig) {
      var t = find(id); if (!t) return Promise.resolve(undefined);
      var avant = avantDe(t);
      return Promise.resolve(rate(t, { statut: 'vu', etoiles: +etoiles, note: null }, orig || 'noter')).then(function () { return avant; });
    },
    /* Prévision figée du titre (note prévue sur 10), ou null : lue après la note, pour « On avait prévu 8,4 ». */
    titre: function (id) { var t = find(id); return t ? posterOf(t) : null; },
    /* « Déjà vu » : la feuille de note de l'îlot (src/ilots/vu/) ; promesse 'note', 'vu' ou 'annule'. */
    vuNoter: function (id, orig) { return F.ilots && F.ilots.vuNoter ? F.ilots.vuNoter(id, orig) : Promise.resolve('annule'); },
    raisons: function (id, rs) {
      var t = find(id); if (!t) return Promise.resolve();
      return Promise.resolve(persist(t, { raisons: rs, t: E.applyReasons(t, rs) })).then(function () { });
    },
    prevision: function (id) { var t = find(id); return t && t.prev && typeof t.prev.m === 'number' ? t.prev.m : null; },
    marquer: function (id, statut, orig) {
      var t = find(id); if (!t || ['deja_vu', 'passe', 'a_voir'].indexOf(statut) < 0) return Promise.resolve(undefined);
      return marquerTitre(t, statut, orig || 'noter');
    },
    /* ---------- lot 3 (docs/lot3-plan.md, section 4) ---------- */
    modele: function () { return S.model || null; },
    /* Je regarde : prévision figée sur-le-champ, origine et jeRegardeLe écrits dans le titre. Refus sans modèle. */
    jeRegarde: function (id, o) {
      o = o || {}; var t = find(id);
      if (!t || !S.model || !E) return Promise.resolve(undefined);
      var avant = avantDe(t), orig = o.origine || 'pour_toi';
      var patch = { statut: 'je_regarde', aNoter: false, origine: orig, jeRegardeLe: Date.now(), prev: t.prev || E.snapshot(E.predict(S.model, t)) };
      if (o.aDeux) patch.aDeux = true;
      ev('je_regarde', { zone: o.zone || orig, rang: o.rang == null ? undefined : o.rang, a_deux: !!o.aDeux });
      return Promise.resolve(persist(t, patch)).then(function () { return avant; });
    },
    pasPourMoi: function (id, orig) {
      var t = find(id); if (!t) return Promise.resolve(undefined);
      var avant = avantDe(t); ev('pas_pour_moi', { origine: orig || 'pour_toi' });
      return Promise.resolve(persist(t, { statut: 'pas_pour_moi', aNoter: false })).then(function () { return avant; });
    },
    /* « Trier mes prochains choix » : chaque titre reçoit Déjà vu (statut par défaut) ou Pas pour moi. */
    trier: function (ids, statut) {
      var st = statut === 'pas_pour_moi' ? 'pas_pour_moi' : 'deja_vu', list = (ids || []).map(find).filter(Boolean);
      ev('tri_choix', { vus: list.length });
      return Promise.all(list.map(function (t) { var avant = avantDe(t); return Promise.resolve(persist(t, { statut: st, aNoter: false })).then(function () { return { id: t.id, avant: avant }; }); }));
    },
    /* Question du lendemain remise à plus tard : la date repart de maintenant. */
    reporter: function (id) { var t = find(id); return t ? Promise.resolve(persist(t, { jeRegardeLe: Date.now() })) : Promise.resolve(); },
    /* « Pas regardé » : le titre redevient une proposition ; la prévision figée est retirée. */
    pasRegarde: function (id) {
      var t = find(id); if (!t) return Promise.resolve(undefined);
      var avant = avantDe(t);
      return Promise.resolve(persist(t, { statut: 'candidat', prev: null, origine: null, jeRegardeLe: null, aDeux: null })).then(function () { return avant; });
    },
    /* « J'ai arrêté » : abandon, la prévision figée reste. */
    arrete: function (id) {
      var t = find(id); if (!t) return Promise.resolve(undefined);
      var avant = avantDe(t);
      return Promise.resolve(persist(t, { statut: 'abandon', aNoter: false })).then(function () { return avant; });
    },
    /* Découverte : une seule à la fois (le plafond de 150 appels par minute est dans tmdb.js). */
    decouvrir: function (o) {
      o = o || {};
      if (!D || !D.claude || busy()) return Promise.resolve([]);
      S.busy = { kind: 'discover', since: Date.now() };
      return Promise.resolve().then(function () { return D.claude.discover({ n: 24, focus: o.focus || undefined, depuisMois: o.depuisMois, rank: function (t) { return S.model ? E.predict(S.model, t).m : 0; } }); })
        .catch(function () { return []; }).then(function (l) { S.busy = null; return l || []; });
    },
    /* Voisins TMDB : jamais pendant une découverte, une seule fois à la fois ; rend le nombre de titres remplis.
       patchTitle relance le calcul du modèle (onChange) : pas de recalcul à ajouter ici. */
    remplirVoisins: function () {
      if (!D || !D.remplirVoisins || busy()) return Promise.resolve(0);
      return D.remplirVoisins({ occupe: busy }).catch(function () { return 0; });
    },
    choisirPlateformes: function (list) { return D ? Promise.resolve(D.saveSettings({ plateformes: (list || []).slice() })).then(function () { return true; }) : Promise.resolve(false); },
    /* Relit les titres au serveur (statuts) ; rend le nombre de titres. */
    relire: function () { return D && D.refresh ? Promise.resolve(D.refresh()).then(function () { return titles().length; }, function () { return titles().length; }) : Promise.resolve(titles().length); },
    annuler: function (id, avant) { var t = find(id); return t ? annulerTitre(t, avant) : Promise.resolve(); },
    resume: function () {
      try { refreshModel(); } catch (e) { }
      var ws = S.model ? E.weights(S.model).slice().sort(function (a, b) { return Math.abs(b.mean) - Math.abs(a.mean); }).slice(0, 3) : [];
      return { notes: S.ev ? S.ev.n : 0, fiabilite: S.ev && S.ev.n >= 10 && typeof S.ev.acc === 'number' ? S.ev.acc : null, traits: ws.map(function (w) { return { libelle: w.label, poids: w.mean }; }) };
    },
    valeurSurePerso: function () {
      var n = 0, ok = 0;
      titles().forEach(function (t) { if (t.prev && t.prev.sure && E.isRated(t)) { var g = E.target(t); if (g) { n++; if (g.y >= E.LIKE) ok++; } } });
      return { v: n ? ok / n : null, n: n };
    },
    /* E-mail : « Garde tes résultats » en feuille (src/ilots/accueil/FeuilleGarde.tsx) ; promesse vraie quand le compte a son e-mail. */
    garder: function (raison) { return F.ilots && F.ilots.garder ? F.ilots.garder(raison) : Promise.resolve(false); },
    /* Seriiz : compte administrateur (lu une fois par compte) et déconnexion, pour les boutons du Profil (îlot). */
    estAdmin: function () { return !!S.isAdmin; },
    deconnecter: function () { doLogout(); },
    ouvrir: function (id) { ouvrirFiche(id, ORIG[S.route] || 'pour_toi'); },
    rendre: function () { render(); }
  };

  window.addEventListener('flair:abonnement', function () { route(); render(); });

  /* Fin de l'accueil (îlot) : le compte est rechargé, on passe à Pour toi. */
  window.addEventListener('flair:accueil-fini', function () {
    ds().besoinQuestionnaire = false; S.redo = false; S.sig = null; S.type = 'tout'; S.mine = false;
    try { refreshModel(); } catch (e) { if (window.console) console.error(e); }
    if (location.hash !== '#pour-toi') location.hash = '#pour-toi'; else route();
    render(); discover();
  });

  /* ---------- démarrage ---------- */
  function start() {
    try {
      route();
      if (E) { try { refreshModel(); } catch (e) { if (window.console) console.error(e); } }
      render();
    } catch (e) { if (window.console) console.error(e); }
    try { if (D && D.init) { var r = D.init(onChange); if (r && r.then) r.then(onChange, function (e) { if (window.console) console.error(e); }); } } catch (e) { if (window.console) console.error(e); }
  }
  start();
})();
