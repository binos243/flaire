// Tests locaux du webhook Stripe : signature (signature.ts) et réponses du traitement (traitement.ts), avec un secret
// factice et des charges signées ici. Aucun réseau, aucune base : la table anti-rejeu est simulée en mémoire.
// Lancer : node --test supabase/functions/stripe-webhook/signature.test.ts   (ou : deno test supabase/functions/stripe-webhook/)
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { egalTempsConstant, entetePour, lireEntete, verifierSignature } from './signature.ts';
import { type AbonnementStripe, type Ecriture, type Resultat, traiterWebhook } from './traitement.ts';

const SECRET = 'secret-factice-pour-les-tests';
const T0 = 1_800_000_000; // horodatage fixe des tests
const USER = '00000000-0000-4000-8000-000000000301';

// ---------- signature.ts ----------
test('signature valide acceptée', async () => {
  const corps = '{"id":"evt_1","type":"x"}';
  const v = await verifierSignature(corps, await entetePour(corps, SECRET, T0), SECRET, T0 + 10);
  assert.deepEqual(v, { ok: true, t: T0 });
});

test('même HMAC qu\'une implémentation de référence (node:crypto), corps accentué compris', async () => {
  const corps = '{"id":"evt_2","nom":"Amélie \u2013 été"}';
  const attendu = createHmac('sha256', SECRET).update(`${T0}.${corps}`, 'utf8').digest('hex');
  assert.equal(await entetePour(corps, SECRET, T0), `t=${T0},v1=${attendu}`);
});

test('corps modifié refusé', async () => {
  const h = await entetePour('{"montant":1}', SECRET, T0);
  assert.deepEqual(await verifierSignature('{"montant":9}', h, SECRET, T0), { ok: false, raison: 'signature' });
});

test('mauvais secret refusé', async () => {
  const h = await entetePour('{}', 'un-autre-secret', T0);
  assert.deepEqual(await verifierSignature('{}', h, SECRET, T0), { ok: false, raison: 'signature' });
});

test('signature vieille de 6 min refusée, de 4 min 59 acceptée', async () => {
  const h = await entetePour('{}', SECRET, T0);
  assert.deepEqual(await verifierSignature('{}', h, SECRET, T0 + 360), { ok: false, raison: 'trop_vieux' });
  assert.deepEqual(await verifierSignature('{}', h, SECRET, T0 - 360), { ok: false, raison: 'trop_vieux' }); // venue du futur
  assert.equal((await verifierSignature('{}', h, SECRET, T0 + 299)).ok, true);
});

test('horodatage changé dans l\'en-tête refusé', async () => {
  const h = await entetePour('{}', SECRET, T0);
  const triche = h.replace(`t=${T0}`, `t=${T0 + 3600}`);
  assert.deepEqual(await verifierSignature('{}', triche, SECRET, T0 + 3600), { ok: false, raison: 'signature' });
});

test('en-tête absent ou mal formé refusé', async () => {
  for (const h of [null, '', 'v1=abc', `t=${T0}`, `t=abc,v1=${'0'.repeat(64)}`, `t=${T0},v1=XYZ`]) {
    assert.deepEqual(await verifierSignature('{}', h, SECRET, T0), { ok: false, raison: 'entete' }, String(h));
  }
  assert.deepEqual(await verifierSignature('{}', await entetePour('{}', SECRET, T0), '', T0), { ok: false, raison: 'entete' });
});

test('changement de secret : une des v1 suffit, v0 ignorée', async () => {
  const bonne = (await entetePour('{}', SECRET, T0)).split(',')[1];
  const fausse = (await entetePour('{}', 'ancien-secret', T0)).split(',')[1];
  const h = `t=${T0},${fausse},${bonne},v0=${'1'.repeat(64)}`;
  assert.equal((await verifierSignature('{}', h, SECRET, T0)).ok, true);
  assert.deepEqual(lireEntete(h)?.v1.length, 2);
});

test('comparaison à temps constant', () => {
  assert.equal(egalTempsConstant(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3])), true);
  assert.equal(egalTempsConstant(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4])), false);
  assert.equal(egalTempsConstant(new Uint8Array([1, 2]), new Uint8Array([1, 2, 3])), false);
});

// ---------- traitement.ts (réponses HTTP, rejeu, absence d'écriture) ----------
// Base simulée : même règle que prive.abonnement_appliquer pour le rejeu (id déjà vu = « rejeu », rien n'est écrit).
function base() {
  const vus = new Set<string>();
  const ecritures: Ecriture[] = [];
  const lectures: string[] = [];
  return {
    vus,
    ecritures,
    lectures,
    deps: (maintenantS: number, abonnement?: AbonnementStripe | Error) => ({
      maintenantS: () => maintenantS,
      appliquer: async (e: Ecriture): Promise<Resultat> => {
        if (vus.has(e.evenement)) return 'rejeu';
        vus.add(e.evenement);
        ecritures.push(e);
        return 'ok';
      },
      lireAbonnement: async (id: string): Promise<AbonnementStripe> => {
        lectures.push(id);
        if (abonnement instanceof Error) throw abonnement;
        return abonnement ?? { id, status: 'active', items: { data: [{ current_period_end: T0 + 30 * 86400 }] } };
      },
    }),
  };
}
const SECRETS = { webhook: SECRET, cleSecrete: 'cle-factice' };
async function requete(corps: string, t: number, secret = SECRET, methode = 'POST'): Promise<Request> {
  return new Request('http://local/stripe-webhook', {
    method: methode,
    headers: { 'Stripe-Signature': await entetePour(corps, secret, t), 'Content-Type': 'application/json' },
    body: methode === 'POST' ? corps : undefined,
  });
}
const majAbonnement = (id: string, statut = 'active') =>
  JSON.stringify({
    id,
    type: 'customer.subscription.updated',
    created: T0,
    data: { object: { id: 'sub_test1', customer: 'cus_test1', status: statut, metadata: { user_id: USER }, items: { data: [{ current_period_end: T0 + 30 * 86400 }] } } },
  });

test('secrets absents : 503, rien n\'est lu ni écrit', async () => {
  const b = base();
  for (const s of [{}, { webhook: SECRET }, { cleSecrete: 'x' }]) {
    const r = await traiterWebhook(await requete(majAbonnement('evt_a'), T0), s, b.deps(T0));
    assert.equal(r.status, 503);
  }
  assert.equal(b.ecritures.length, 0);
});

test('charge bien signée : 200 et une écriture', async () => {
  const b = base();
  const r = await traiterWebhook(await requete(majAbonnement('evt_ok1'), T0), SECRETS, b.deps(T0 + 5));
  assert.equal(r.status, 200);
  assert.equal(b.ecritures.length, 1);
  assert.deepEqual(b.ecritures[0], {
    evenement: 'evt_ok1',
    user_id: USER,
    statut: 'actif',
    client_ext: 'cus_test1',
    abonnement_ext: 'sub_test1',
    fin_periode: new Date((T0 + 30 * 86400) * 1000).toISOString(),
    date: new Date(T0 * 1000).toISOString(),
  });
});

test('signature fausse : 400 sans écriture', async () => {
  const b = base();
  const r = await traiterWebhook(await requete(majAbonnement('evt_f1'), T0, 'mauvais-secret'), SECRETS, b.deps(T0));
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { error: 'signature' });
  assert.equal(b.ecritures.length, 0);
});

test('charge vieille de 6 min : 400 sans écriture', async () => {
  const b = base();
  const r = await traiterWebhook(await requete(majAbonnement('evt_v1'), T0), SECRETS, b.deps(T0 + 360));
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { error: 'trop_vieux' });
  assert.equal(b.ecritures.length, 0);
});

test('rejeu (même requête, ou même événement signé à nouveau) : 200 « deja_vu » sans nouvelle écriture', async () => {
  const b = base();
  const corps = majAbonnement('evt_r1');
  const req1 = await requete(corps, T0);
  const copie = req1.clone();
  assert.equal((await traiterWebhook(req1, SECRETS, b.deps(T0))).status, 200);
  const r2 = await traiterWebhook(copie, SECRETS, b.deps(T0 + 60)); // requête identique, rejouée dans les 5 min
  assert.equal(r2.status, 200);
  assert.deepEqual(await r2.json(), { ok: true, deja_vu: true });
  const r3 = await traiterWebhook(await requete(corps, T0 + 120), SECRETS, b.deps(T0 + 120)); // re-signée, même evt
  assert.equal(r3.status, 200);
  assert.equal(b.ecritures.length, 1);
});

test('abonnement supprimé : statut annulé', async () => {
  const b = base();
  const corps = majAbonnement('evt_d1').replace('customer.subscription.updated', 'customer.subscription.deleted');
  assert.equal((await traiterWebhook(await requete(corps, T0), SECRETS, b.deps(T0))).status, 200);
  assert.equal(b.ecritures[0]?.statut, 'annule');
});

test('ancienne forme de l\'API (current_period_end sur l\'abonnement) et statut essai', async () => {
  const b = base();
  const corps = JSON.stringify({
    id: 'evt_e1',
    type: 'customer.subscription.updated',
    created: T0,
    data: { object: { id: 'sub_test2', customer: 'cus_test2', status: 'trialing', current_period_end: T0 + 7 * 86400 } },
  });
  assert.equal((await traiterWebhook(await requete(corps, T0), SECRETS, b.deps(T0))).status, 200);
  assert.equal(b.ecritures[0]?.statut, 'essai');
  assert.equal(b.ecritures[0]?.user_id, null); // sans metadata : la base retrouve le compte par abonnement_ext
  assert.equal(b.ecritures[0]?.fin_periode, new Date((T0 + 7 * 86400) * 1000).toISOString());
});

test('checkout.session.completed : compte lu dans client_reference_id, état relu chez Stripe', async () => {
  const b = base();
  const corps = JSON.stringify({
    id: 'evt_c1',
    type: 'checkout.session.completed',
    created: T0,
    data: { object: { mode: 'subscription', client_reference_id: USER, customer: 'cus_test3', subscription: 'sub_test3' } },
  });
  assert.equal((await traiterWebhook(await requete(corps, T0), SECRETS, b.deps(T0))).status, 200);
  assert.deepEqual(b.lectures, ['sub_test3']);
  assert.equal(b.ecritures[0]?.user_id, USER);
  assert.equal(b.ecritures[0]?.statut, 'actif');
  assert.equal(b.ecritures[0]?.client_ext, 'cus_test3');
});

test('checkout : Stripe injoignable = 500 et événement non marqué vu (le renvoi de Stripe passera)', async () => {
  const b = base();
  const corps = JSON.stringify({
    id: 'evt_c2',
    type: 'checkout.session.completed',
    created: T0,
    data: { object: { mode: 'subscription', client_reference_id: USER, customer: 'cus_test4', subscription: 'sub_test4' } },
  });
  assert.equal((await traiterWebhook(await requete(corps, T0), SECRETS, b.deps(T0, new Error('panne')))).status, 500);
  assert.equal(b.vus.has('evt_c2'), false);
  assert.equal((await traiterWebhook(await requete(corps, T0 + 60), SECRETS, b.deps(T0 + 60))).status, 200);
  assert.equal(b.ecritures.length, 1);
});

test('ignorés sans écriture : paiement unique, sans compte, type non suivi ; hors POST : 405', async () => {
  const b = base();
  const unique = JSON.stringify({ id: 'evt_i1', type: 'checkout.session.completed', created: T0, data: { object: { mode: 'payment', client_reference_id: USER } } });
  const sansCompte = JSON.stringify({ id: 'evt_i2', type: 'checkout.session.completed', created: T0, data: { object: { mode: 'subscription', subscription: 'sub_x' } } });
  const autre = JSON.stringify({ id: 'evt_i3', type: 'invoice.paid', created: T0, data: { object: { id: 'in_1' } } });
  for (const c of [unique, sansCompte, autre]) assert.equal((await traiterWebhook(await requete(c, T0), SECRETS, b.deps(T0))).status, 200);
  assert.equal((await traiterWebhook(await requete('{}', T0, SECRET, 'GET'), SECRETS, b.deps(T0))).status, 405);
  assert.equal(b.ecritures.length, 0);
  assert.equal(b.lectures.length, 0);
});

test('bien signé mais illisible ou sans id d\'événement : 400 sans écriture', async () => {
  const b = base();
  for (const c of ['pas du json', JSON.stringify({ type: 'customer.subscription.updated', created: T0, data: { object: {} } })]) {
    assert.equal((await traiterWebhook(await requete(c, T0), SECRETS, b.deps(T0))).status, 400);
  }
  assert.equal(b.ecritures.length, 0);
});
