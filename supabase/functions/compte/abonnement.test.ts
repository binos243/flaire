// Tests locaux de l'annulation Stripe avant suppression de compte (abonnement.ts), avec un faux fetch : aucun réseau.
// Lancer : node --test supabase/functions/compte/abonnement.test.ts   (ou : deno test supabase/functions/compte/)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { annulerChezStripe } from './abonnement.ts';

const CLE = 'cle-factice';
const LIGNE = { fournisseur: 'stripe', abonnement_ext: 'sub_test401' };

// Faux Stripe : réponses données par méthode ; garde la trace des appels.
function fauxStripe(rep: { DELETE?: Response | Error; GET?: Response | Error }) {
  const appels: Array<{ methode: string; url: string; auth: string }> = [];
  const f = async (url: string, init?: { method?: string; headers?: Record<string, string> }) => {
    const methode = init?.method || 'GET';
    appels.push({ methode, url, auth: init?.headers?.Authorization || '' });
    const r = rep[methode as 'DELETE' | 'GET'];
    if (!r) throw new Error(`appel inattendu ${methode}`);
    if (r instanceof Error) throw r;
    return r;
  };
  return { f, appels };
}
const reponse = (status: number, corps: unknown = {}) =>
  new Response(JSON.stringify(corps), { status });

test("sans clé Stripe : rien n'est tenté (comportement d'avant)", async () => {
  const s = fauxStripe({});
  assert.deepEqual(await annulerChezStripe(LIGNE, '', s.f), { issue: 'sans_cle' });
  assert.equal(s.appels.length, 0);
});

test("aucun abonnement Stripe connu : rien n'est tenté", async () => {
  const s = fauxStripe({});
  for (const l of [
    null,
    undefined,
    { fournisseur: 'stripe', abonnement_ext: null },
    { fournisseur: 'apple', abonnement_ext: 'x' },
  ]) {
    assert.deepEqual(await annulerChezStripe(l, CLE, s.f), { issue: 'aucun' }, JSON.stringify(l));
  }
  assert.equal(s.appels.length, 0);
});

test("annulation acceptée par Stripe : DELETE sur l'abonnement, avec la clé", async () => {
  const s = fauxStripe({ DELETE: reponse(200, { id: 'sub_test401', status: 'canceled' }) });
  assert.deepEqual(await annulerChezStripe(LIGNE, CLE, s.f), { issue: 'annule' });
  assert.deepEqual(s.appels, [
    {
      methode: 'DELETE',
      url: 'https://api.stripe.com/v1/subscriptions/sub_test401',
      auth: `Bearer ${CLE}`,
    },
  ]);
});

test('annulation refusée mais abonnement déjà annulé, expiré ou inconnu : suppression permise', async () => {
  for (const g of [
    reponse(200, { status: 'canceled' }),
    reponse(200, { status: 'incomplete_expired' }),
    reponse(404, { error: { code: 'resource_missing' } }),
  ]) {
    const s = fauxStripe({
      DELETE: reponse(400, { error: { type: 'invalid_request_error' } }),
      GET: g,
    });
    assert.equal((await annulerChezStripe(LIGNE, CLE, s.f)).issue, 'deja_termine');
    assert.deepEqual(
      s.appels.map((a) => a.methode),
      ['DELETE', 'GET'],
    );
  }
});

test('abonnement toujours en cours ou Stripe en panne : echec (le compte ne doit pas être supprimé)', async () => {
  const cas = [
    { DELETE: reponse(500), GET: reponse(200, { status: 'active' }) },
    { DELETE: reponse(401), GET: reponse(401) }, // mauvaise clé
    { DELETE: reponse(429), GET: reponse(200, { status: 'past_due' }) },
    { DELETE: new Error('réseau') },
    { DELETE: reponse(500), GET: new Error('réseau') },
  ];
  for (const c of cas) {
    const r = await annulerChezStripe(LIGNE, CLE, fauxStripe(c).f);
    assert.equal(r.issue, 'echec');
    assert.equal(typeof r.detail, 'string');
  }
});

test("identifiant encodé dans l'adresse", async () => {
  const s = fauxStripe({ DELETE: reponse(200) });
  await annulerChezStripe(
    { fournisseur: 'stripe', abonnement_ext: 'sub_x/../customers' },
    CLE,
    s.f,
  );
  assert.equal(s.appels[0]?.url, 'https://api.stripe.com/v1/subscriptions/sub_x%2F..%2Fcustomers');
});
