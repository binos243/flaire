// Tests locaux des parties pures de la fonction paiement (session.ts) : demande, prix, essai, paramètres Stripe.
// Lancer : node --test supabase/functions/paiement/session.test.ts   (ou : deno test supabase/functions/paiement/)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { choisirEssai, JOURS_ESSAI, lireDemande, parametresCheckout, prixDe } from './session.ts';

const USER = '00000000-0000-4000-8000-000000000401';
const PRIX = 'price_mensuelTest,price_annuelTest';

test('demande : mensuel sans essai par défaut', () => {
  assert.deepEqual(lireDemande({}), { formule: 'mensuel', essai: false });
  assert.deepEqual(lireDemande({ formule: 'annuel', essai: true }), {
    formule: 'annuel',
    essai: true,
  });
  assert.deepEqual(lireDemande({ formule: 'mensuel', essai: false }), {
    formule: 'mensuel',
    essai: false,
  });
});

test('demande : formule inconnue, essai mal typé, corps non objet refusés', () => {
  assert.deepEqual(lireDemande({ formule: 'a_vie' }), { erreur: 'formule' });
  assert.deepEqual(lireDemande({ formule: 3 }), { erreur: 'formule' });
  for (const essai of ['true', 1, null, {}])
    assert.deepEqual(lireDemande({ essai }), { erreur: 'requete' }, String(essai));
  for (const b of [null, [], 'mensuel', 7])
    assert.deepEqual(lireDemande(b), { erreur: 'requete' }, JSON.stringify(b));
});

test('prix : mensuel puis annuel, valeurs mal formées ou absentes refusées', () => {
  assert.equal(prixDe('mensuel', PRIX), 'price_mensuelTest');
  assert.equal(prixDe('annuel', PRIX), 'price_annuelTest');
  assert.equal(prixDe('annuel', ' price_m , price_a '), 'price_a');
  assert.equal(prixDe('annuel', 'price_seulMensuel'), null);
  assert.equal(prixDe('mensuel', 'prod_pasUnPrix'), null);
  assert.equal(prixDe('mensuel', 'price_x&mode=payment'), null);
});

test('essai : accordé seulement si demandé ET possible côté serveur', () => {
  assert.deepEqual(choisirEssai(false, true), { essai: false });
  assert.deepEqual(choisirEssai(false, false), { essai: false });
  assert.deepEqual(choisirEssai(true, true), { essai: true });
  for (const possible of [false, null, undefined, 'true', 1]) {
    assert.deepEqual(
      choisirEssai(true, possible),
      { erreur: 'essai_impossible' },
      String(possible),
    );
  }
});

test('paramètres Checkout : essai de 7 jours seulement si accordé', () => {
  const base = { prix: 'price_mensuelTest', moi: USER, base: 'https://exemple.test/preview/' };
  const avec = parametresCheckout({ ...base, essai: true });
  const sans = parametresCheckout({ ...base, essai: false });
  assert.equal(JOURS_ESSAI, 7);
  assert.equal(avec.get('subscription_data[trial_period_days]'), '7');
  assert.equal(sans.has('subscription_data[trial_period_days]'), false);
  for (const f of [avec, sans]) {
    assert.equal(f.get('mode'), 'subscription');
    assert.equal(f.get('line_items[0][price]'), 'price_mensuelTest');
    assert.equal(f.get('client_reference_id'), USER);
    assert.equal(f.get('subscription_data[metadata][user_id]'), USER);
    assert.equal(f.get('success_url'), 'https://exemple.test/preview/?flairplus=merci');
    assert.equal(f.get('cancel_url'), 'https://exemple.test/preview/?flairplus=annule');
  }
});

test('paramètres Checkout : client Stripe connu réutilisé, sinon e-mail pré-rempli', () => {
  const base = { prix: 'price_m', moi: USER, base: 'https://exemple.test/', essai: false };
  const connu = parametresCheckout({
    ...base,
    client: 'cus_test401',
    email: 'fp1-lot3@example.com',
  });
  assert.equal(connu.get('customer'), 'cus_test401');
  assert.equal(connu.has('customer_email'), false);
  const nouveau = parametresCheckout({
    ...base,
    client: 'pas-un-client',
    email: 'fp1-lot3@example.com',
  });
  assert.equal(nouveau.has('customer'), false);
  assert.equal(nouveau.get('customer_email'), 'fp1-lot3@example.com');
});

test('essai sans carte : aucun moyen de paiement demandé, annulation sans carte à la fin', () => {
  const f = parametresCheckout({ moi: 'u1', base: 'https://exemple.invalid/', prix: 'price_M', essai: true });
  assert.equal(f.get('subscription_data[trial_period_days]'), '7');
  assert.equal(f.get('payment_method_collection'), 'if_required');
  assert.equal(f.get('subscription_data[trial_settings][end_behavior][missing_payment_method]'), 'cancel');
  const g = parametresCheckout({ moi: 'u1', base: 'https://exemple.invalid/', prix: 'price_M', essai: false });
  assert.equal(g.get('payment_method_collection'), null);
});
