// Tests locaux de l'e-mail de la semaine : rendu, échappement, fournisseur, lots, jeton et page de désinscription. Aucun réseau.
// Lancer : node --test supabase/functions/email-semaine/rendu.test.ts   (ou : deno test supabase/functions/email-semaine/)
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { construireJeton, lireJeton, urlDesabo } from '../desabo/jeton.ts';
import { enTetes, page } from '../desabo/page.ts';
import { traiter } from '../desabo/traitement.ts';
import { envoyer, preparer, simulation, TAILLE_LOT, type Candidat } from './envoi.ts';
import { requeteBrevo } from './fournisseur.ts';
import { echapper, rendre, sujet, urlSure, type Pick } from './rendu.ts';

const UID = '00000000-0000-4000-8000-000000000001';
const SIG = 'a'.repeat(64);
const PICKS: Pick[] = [
  { titre: 'Un', tmdb_id: 1, media: 'tv', pourquoi: 'Parce que une.', plateforme: 'Netflix' },
  { titre: 'Deux', tmdb_id: 2, media: 'movie', pourquoi: 'Parce que deux.' },
  { titre: 'Trois', tmdb_id: 3, media: 'tv', pourquoi: 'Parce que trois.', plateforme: 'Canal+' },
];
const base = {
  prenom: 'Camille',
  picks: PICKS,
  urlAccueil: 'https://exemple.test/flair/?src=email-semaine',
  urlDesabo: `https://exemple.test/functions/v1/desabo?t=${UID}.${SIG}`,
  adressePostale: '1 rue Exemple, 75000 Ville',
};

// ---------- rendu ----------
test('objets des deux variantes, avec et sans prénom', () => {
  assert.equal(sujet('Camille'), 'Camille, tes 3 valeurs sûres de la semaine');
  assert.equal(sujet('Camille', 'B'), "3 titres où tu risques peu d'être déçu, Camille");
  assert.equal(sujet(''), 'Tes 3 valeurs sûres de la semaine');
});

test('texte brut : textes du document, 3 lignes, plateforme du premier, pied avec adresse', () => {
  const r = rendre(base)!;
  assert.match(r.texte, /^Salut Camille,/);
  assert.match(r.texte, /1\. Un : Parce que une\.\n2\. Deux : Parce que deux\.\n3\. Trois : Parce que trois\./);
  assert.match(r.texte, /Le plus simple pour commencer : Un, disponible sur Netflix\./);
  assert.match(r.texte, /Rien de neuf qui te ressemble cette semaine\./);
  assert.match(r.texte, /src=email-semaine/);
  assert.match(r.texte, /Me désabonner en un clic : https:\/\/exemple\.test\/functions\/v1\/desabo\?t=/);
  assert.match(r.texte, /Flair, 1 rue Exemple, 75000 Ville/);
  assert.equal(r.preheader, 'Choisis sans hésiter ce soir.');
  assert.match(r.html, /Voir mes recommandations/);
});

test('aucun chiffre hors « 1 chance sur 10 » et « 3 »', () => {
  const t = rendre(base)!.texte.replace(/https?:\S+/g, '').replace(/1 rue Exemple, 75000 Ville/, '');
  const sans = t.replace(/1 chance sur 10/g, '').replace(/^\d\. /gm, '').replace(/3 valeurs/g, '');
  assert.equal(/\d/.test(sans), false, sans);
});

test('sans plateforme : pas de phrase inventée', () => {
  const r = rendre({ ...base, picks: [PICKS[1], PICKS[0], PICKS[2]] })!;
  assert.match(r.texte, /Le plus simple pour commencer : Deux\.\n/);
});

test('pas exactement 3 titres : personne ignorée', () => {
  assert.equal(rendre({ ...base, picks: PICKS.slice(0, 2) }), null);
  assert.equal(rendre({ ...base, picks: [...PICKS, PICKS[0]] }), null);
});

test('échappement HTML des titres, phrases, plateformes et prénom', () => {
  const mal = '<script>alert(1)</script> & "x" \'y\'';
  const r = rendre({
    ...base,
    prenom: mal,
    picks: [{ ...PICKS[0], titre: mal, pourquoi: mal, plateforme: mal }, PICKS[1], PICKS[2]],
  })!;
  assert.equal(r.html.includes('<script>'), false);
  assert.match(r.html, /&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; &quot;x&quot; &#39;y&#39;/);
  assert.equal(echapper('<>&"\''), '&lt;&gt;&amp;&quot;&#39;');
});

test('retours à la ligne retirés du texte et de l\'objet (pas d\'injection d\'en-tête)', () => {
  const r = rendre({ ...base, prenom: 'A\r\nBcc: x@example.com', picks: [{ ...PICKS[0], titre: 'T\nI', pourquoi: 'p\nq' }, PICKS[1], PICKS[2]] })!;
  assert.equal(/[\r\n]/.test(r.sujet), false);
  assert.match(r.texte, /1\. T I : p q/);
});

test('liens : seulement https', () => {
  assert.throws(() => rendre({ ...base, urlDesabo: 'javascript:alert(1)' }), /url_invalide/);
  assert.throws(() => rendre({ ...base, urlAccueil: 'http://x.test/' }), /url_invalide/);
  assert.equal(urlSure('https://x.test/a'), 'https://x.test/a');
});

// ---------- fournisseur ----------
test('requête Brevo : en-têtes List-Unsubscribe + One-Click, texte brut joint, clé en en-tête seulement', () => {
  const r = rendre(base)!;
  const q = requeteBrevo({ vers: 'a@example.com', prenom: 'C', sujet: r.sujet, html: r.html, texte: r.texte, urlDesabo: base.urlDesabo }, { cle: 'cle-factice', expediteur: 'noreply@example.com' });
  assert.equal(q.url, 'https://api.brevo.com/v3/smtp/email');
  const c = JSON.parse(String(q.init.body));
  assert.equal(c.headers['List-Unsubscribe'], `<${base.urlDesabo}>`);
  assert.equal(c.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  assert.equal(typeof c.textContent, 'string');
  assert.equal(typeof c.htmlContent, 'string');
  assert.equal(String(q.init.body).includes('cle-factice'), false);
  assert.equal((q.init.headers as Record<string, string>)['api-key'], 'cle-factice');
  assert.throws(() => requeteBrevo({ vers: 'pas une adresse', prenom: '', sujet: '', html: '', texte: '', urlDesabo: '' }, { cle: 'k', expediteur: 'a@example.com' }), /adresse_invalide/);
});

// ---------- envoi ----------
const opt = { baseFonctions: 'https://p.supabase.co/functions/v1', urlApp: 'https://exemple.test/flair/', adressePostale: 'Adresse' };
const cand = (i: number, picks = PICKS): Candidat => ({ user_id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, email: `p${i}@example.com`, prenom: `P${i}`, picks, sig: SIG });

test('simulation : compte les destinataires, exemple fictif, rien d\'envoyé', () => {
  const s = simulation([cand(1), cand(2), cand(3, PICKS.slice(0, 1))], opt);
  assert.equal(s.destinataires, 2);
  assert.equal(s.ignores, 1);
  assert.match(s.exemple!.sujet, /Camille/);
  assert.equal(s.exemple!.texte.includes('exemple.test/functions') || s.exemple!.texte.includes('p.supabase.co'), true);
  assert.equal(s.exemple!.texte.includes('p1@example.com'), false);
});

test('envoi par lots de 50, journal sans adresse ni corps', async () => {
  const appels: string[] = [];
  const journal: unknown[][] = [];
  const liste = Array.from({ length: 120 }, (_, i) => cand(i + 1));
  const bilan = await envoyer(liste, opt, { cle: 'k', expediteur: 'n@example.com' }, async (url) => {
    appels.push(url);
    return { ok: appels.length !== 7, status: appels.length !== 7 ? 201 : 500 };
  }, (...x) => journal.push(x));
  assert.equal(TAILLE_LOT, 50);
  assert.deepEqual(bilan, { destinataires: 120, ignores: 0, envoyes: 119, echecs: 1 });
  assert.equal(journal.filter((j) => j[0] === 'lot').length, 3);
  assert.equal(JSON.stringify(journal).includes('@'), false);
  assert.equal(JSON.stringify(journal).includes('Parce que'), false);
});

test('limite respectée', async () => {
  const n: string[] = [];
  const b = await envoyer(Array.from({ length: 10 }, (_, i) => cand(i + 1)), { ...opt, limite: 3 }, { cle: 'k', expediteur: 'n@example.com' }, async (u) => (n.push(u), { ok: true, status: 201 }), () => {});
  assert.equal(b.envoyes, 3);
});

test('lien de désinscription du message = jeton uid.signature', () => {
  const p = preparer(cand(1), opt)!;
  assert.equal(p.urlDesabo, `https://p.supabase.co/functions/v1/desabo?t=00000000-0000-4000-8000-000000000001.${SIG}`);
});

// ---------- jeton et signature ----------
test('jeton : forme stricte', () => {
  assert.deepEqual(lireJeton(`${UID}.${SIG}`), { uid: UID, sig: SIG });
  for (const x of [null, '', 'abc', `${UID}.abc`, `${UID}${SIG}`, `zz${UID}.${SIG}`, `${UID}.${'g'.repeat(64)}`, `${UID}.${SIG}.x`, `${UID}.${'a'.repeat(200)}`]) assert.equal(lireJeton(x), null, String(x));
  assert.equal(construireJeton(UID, SIG), `${UID}.${SIG}`);
  assert.throws(() => construireJeton('x', SIG), /jeton_invalide/);
  assert.equal(urlDesabo('https://p.test/functions/v1/', UID, SIG), `https://p.test/functions/v1/desabo?t=${UID}.${SIG}`);
});

test('signature : la définition SQL (HMAC-SHA256 de « desabo:<uid> », hexadécimal) est reproductible et sensible à la clé et à l\'uid', () => {
  const h = (cle: string, uid: string) => createHmac('sha256', cle).update(`desabo:${uid}`, 'utf8').digest('hex');
  const s = h('cle-factice-pour-les-tests-0123456789', UID);
  assert.match(s, /^[0-9a-f]{64}$/);
  assert.notEqual(s, h('autre-cle-factice-0123456789', UID));
  assert.notEqual(s, h('cle-factice-pour-les-tests-0123456789', '00000000-0000-4000-8000-000000000002'));
  assert.deepEqual(lireJeton(`${UID}.${s}`), { uid: UID, sig: s });
});

// ---------- page et traitement de la désinscription ----------
function deps(valide = true, prenom = 'Camille') {
  const journal: string[] = [];
  return {
    journal,
    d: {
      desabo: async (u: string, s: string) => (journal.push(`desabo ${u} ${s}`), { ok: valide && s === SIG, prenom }),
      reabo: async (u: string, s: string) => (journal.push(`reabo ${u}`), { ok: valide && s === SIG, prenom }),
      urlApp: 'https://exemple.test/flair/',
      nonce: () => 'NONCE123',
    },
  };
}
const T = `${UID}.${SIG}`;
const url = (t: string) => `https://p.test/functions/v1/desabo?t=${t}`;

test('GET : ne désinscrit pas, montre un bouton de confirmation POST', async () => {
  const { d, journal } = deps();
  const r = await traiter(new Request(url(T)), d);
  const h = await r.text();
  assert.equal(r.status, 200);
  assert.equal(journal.length, 0);
  assert.match(h, /<form method="post"[^>]*>.*Me désabonner/s);
  assert.equal(/Me réabonner/.test(h), false);
  assert.match(h, /Retour à Flair/);
});

test('CSP stricte et en-têtes de sécurité', async () => {
  const { d } = deps();
  const r = await traiter(new Request(url(T)), d);
  const csp = r.headers.get('Content-Security-Policy')!;
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, /style-src 'nonce-NONCE123'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.equal(/script-src|unsafe-inline|unsafe-eval/.test(csp), false);
  assert.equal(r.headers.get('Referrer-Policy'), 'no-referrer');
  assert.equal(r.headers.get('Cache-Control'), 'no-store');
  assert.equal((await r.text()).includes('<script'), false);
  assert.ok(enTetes('x')['X-Content-Type-Options']);
});

test('POST sans corps = désinscription en un clic (RFC 8058), 200', async () => {
  const { d, journal } = deps();
  const r = await traiter(new Request(url(T), { method: 'POST' }), d);
  assert.equal(r.status, 200);
  assert.equal(journal.length, 1);
  const r2 = await traiter(new Request(url(T), { method: 'POST', body: 'List-Unsubscribe=One-Click', headers: { 'content-type': 'application/x-www-form-urlencoded' } }), d);
  assert.equal(r2.status, 200);
  assert.equal(journal.length, 2);
  assert.ok(journal.every((x) => x.startsWith('desabo')));
});

test('POST action=page : désinscrit et montre « C\'est fait », sans réabonnement par lien', async () => {
  const { d, journal } = deps();
  const r = await traiter(new Request(url(T), { method: 'POST', body: 'action=page', headers: { 'content-type': 'application/x-www-form-urlencoded' } }), d);
  const h = await r.text();
  assert.match(h, /C'est fait, Camille\./);
  assert.match(h, /Tu ne recevras plus l'e-mail de la semaine\. Ton compte et tes notes ne changent pas\./);
  assert.equal(/Me réabonner/.test(h), false);
  assert.deepEqual(journal.map((x) => x.split(' ')[0]), ['desabo']);
});

test('POST action=reabo : plus de réabonnement par lien', async () => {
  const { d, journal } = deps();
  await traiter(new Request(url(T), { method: 'POST', body: 'action=reabo', headers: { 'content-type': 'application/x-www-form-urlencoded' } }), d);
  assert.equal(journal.some((x) => x.startsWith('reabo')), false);
});

test('mauvaise signature, jeton absent ou mal formé, base en panne : même page « Ce lien ne marche plus. », 200', async () => {
  const faux = `${UID}.${'b'.repeat(64)}`;
  const pages: string[] = [];
  for (const u of [url(faux), url('abc'), 'https://p.test/functions/v1/desabo']) {
    const { d } = deps();
    const r = await traiter(new Request(u, { method: 'POST', body: 'action=page' }), d);
    assert.equal(r.status, 200);
    pages.push(await r.text());
  }
  const panne = { ...deps().d, desabo: async () => { throw new Error('cle_absente'); } };
  pages.push(await (await traiter(new Request(url(T), { method: 'POST', body: 'action=page' }), panne)).text());
  for (const p of pages) {
    assert.match(p, /Ce lien ne marche plus\./);
    assert.match(p, /Tu peux gérer l'e-mail de la semaine dans Profil\./);
  }
  assert.equal(new Set(pages.map((p) => p.replace(/NONCE\d+/g, ''))).size, 1);
});

test('compte inexistant mais signature valable : même réponse qu\'un compte existant sans prénom', async () => {
  const { d } = deps(true, '');
  const h = await (await traiter(new Request(url(T), { method: 'POST', body: 'action=page' }), d)).text();
  assert.match(h, /C'est fait\./);
});

test('prénom échappé dans la page ; autres méthodes refusées', async () => {
  const { d } = deps(true, '<img src=x onerror=1>');
  const h = await (await traiter(new Request(url(T), { method: 'POST', body: 'action=page' }), d)).text();
  assert.equal(h.includes('<img'), false);
  assert.match(h, /&lt;img/);
  assert.equal((await traiter(new Request(url(T), { method: 'DELETE' }), d)).status, 405);
  assert.ok(page('invalide', { urlApp: 'https://x.test/', nonce: 'n' }).includes('Ce lien ne marche plus.'));
});
