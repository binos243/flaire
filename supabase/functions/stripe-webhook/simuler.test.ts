// Tests de simuler.ts : des événements d'abonnement signés ici avec un secret factice passent par traiterWebhook,
// puis par une base en mémoire qui suit les mêmes règles que prive.abonnement_appliquer (rejeu, inconnu, ancien,
// ok) et prive.flairplus_actif (mon_flairplus().actif). Aucun réseau : la RPC et l'API Auth sont simulées par un
// faux fetch. Lancer : node --test supabase/functions/stripe-webhook/simuler.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifierSignature } from './signature.ts';
import {
  abonnementDe,
  appliquerParRpc,
  envoyer,
  lireAcces,
  principal,
  SECRET_FACTICE,
  simuler,
  verifierCompteTest,
} from './simuler.ts';
import type { Ecriture, Resultat } from './traitement.ts';

const T0 = 1_800_000_000;
const USER = '00000000-0000-4000-8000-000000000701';
const ACCES = { url: 'https://projet-factice.supabase.co', cle: 'cle-de-service-factice' };

type Ligne = { statut: string; abonnement_ext: string; fin_periode: string | null; maj: string };

// Même règle que prive.abonnement_appliquer (lot 2 et lot 3) et prive.flairplus_actif.
function baseMemoire() {
  const vus = new Set<string>();
  const lignes = new Map<string, Ligne>();
  const comptes = new Set<string>([USER]);
  let ecritures = 0;
  const actif = (l: Ligne | undefined, maintenantS: number) =>
    !!l &&
    ['actif', 'essai'].includes(l.statut) &&
    l.fin_periode !== null &&
    Date.parse(l.fin_periode) > maintenantS * 1000;
  const appliquer = async (e: Ecriture): Promise<Resultat> => {
    if (vus.has(e.evenement)) return 'rejeu';
    vus.add(e.evenement);
    const uid =
      e.user_id ?? [...lignes].find(([, l]) => l.abonnement_ext === e.abonnement_ext)?.[0];
    if (!uid || !comptes.has(uid)) return 'inconnu';
    const a = lignes.get(uid);
    if (
      a &&
      (Date.parse(a.maj) > Date.parse(e.date) ||
        (a.abonnement_ext !== e.abonnement_ext &&
          actif(a, Date.parse(e.date) / 1000) &&
          !['actif', 'essai'].includes(e.statut)))
    )
      return 'ancien';
    lignes.set(uid, {
      statut: e.statut,
      abonnement_ext: e.abonnement_ext,
      fin_periode: e.fin_periode,
      maj: e.date,
    });
    ecritures++;
    return 'ok';
  };
  return {
    appliquer,
    ecritures: () => ecritures,
    monFlairplus: (uid: string, maintenantS: number) => ({
      actif: actif(lignes.get(uid), maintenantS),
      statut: lignes.get(uid)?.statut ?? null,
      fin_periode: lignes.get(uid)?.fin_periode ?? null,
    }),
  };
}

const abo = () => abonnementDe(USER, T0);

test('updated actif : 200 et mon_flairplus().actif vrai', async () => {
  const b = baseMemoire();
  const [p] = await simuler(['achat'], abo(), b.appliquer, { maintenantS: T0 });
  assert.equal(p?.status, 200);
  assert.deepEqual(p?.reponse, { ok: true });
  assert.deepEqual(b.monFlairplus(USER, T0 + 10), {
    actif: true,
    statut: 'actif',
    fin_periode: new Date((T0 + 30 * 86_400) * 1000).toISOString(),
  });
});

test("résiliation annoncée (cancel_at_period_end) : Flair+ gardé jusqu'à la fin de période", async () => {
  const b = baseMemoire();
  const pas = await simuler(['achat', 'annonce'], abo(), b.appliquer, { maintenantS: T0 });
  assert.deepEqual(
    pas.map((p) => p.status),
    [200, 200],
  );
  assert.equal(JSON.parse(pas[1]?.corps ?? '{}').data.object.cancel_at_period_end, true);
  assert.equal(b.monFlairplus(USER, T0 + 10).actif, true);
  assert.equal(b.monFlairplus(USER, T0 + 31 * 86_400).actif, false); // après la fin de période
});

test('deleted : mon_flairplus().actif faux, statut annule', async () => {
  const b = baseMemoire();
  const pas = await simuler(['achat', 'annonce', 'fin'], abo(), b.appliquer, { maintenantS: T0 });
  assert.deepEqual(
    pas.map((p) => [p.etape, p.status]),
    [
      ['achat', 200],
      ['annonce', 200],
      ['fin', 200],
    ],
  );
  assert.equal(JSON.parse(pas[2]?.corps ?? '{}').type, 'customer.subscription.deleted');
  // Stripe garde la fin de période dans l'objet supprimé : seul le statut annule ferme Flair+.
  assert.deepEqual(b.monFlairplus(USER, T0 + 10), {
    actif: false,
    statut: 'annule',
    fin_periode: new Date((T0 + 30 * 86_400) * 1000).toISOString(),
  });
});

test('rejeu (même requête, ou même événement signé à nouveau) : 200 « deja_vu », aucune écriture', async () => {
  const b = baseMemoire();
  const pas = await simuler(['achat', 'fin'], abo(), b.appliquer, { maintenantS: T0 });
  const avant = { n: b.ecritures(), etat: b.monFlairplus(USER, T0 + 10) };
  assert.equal(avant.n, 2);
  const achat = pas[0];
  assert.ok(achat);
  // Le même achat rejoué après la fin : sans le garde anti-rejeu, il rouvrirait Flair+.
  const r1 = await envoyer(achat.corps, achat.entete, b.appliquer, T0 + 60);
  const { entetePour } = await import('./signature.ts');
  const r2 = await envoyer(
    achat.corps,
    await entetePour(achat.corps, SECRET_FACTICE, T0 + 120),
    b.appliquer,
    T0 + 120,
  );
  for (const r of [r1, r2])
    assert.deepEqual(r, { status: 200, reponse: { ok: true, deja_vu: true } });
  assert.equal(b.ecritures(), avant.n);
  assert.deepEqual(b.monFlairplus(USER, T0 + 10), avant.etat);
});

test('essai : actif vrai, statut essai, fin à 7 jours ; puis achat', async () => {
  const b = baseMemoire();
  await simuler(['essai'], abo(), b.appliquer, { maintenantS: T0 });
  assert.deepEqual(b.monFlairplus(USER, T0 + 10), {
    actif: true,
    statut: 'essai',
    fin_periode: new Date((T0 + 7 * 86_400) * 1000).toISOString(),
  });
  await simuler(['achat'], abo(), b.appliquer, { maintenantS: T0 + 100 });
  assert.equal(b.monFlairplus(USER, T0 + 8 * 86_400).statut, 'actif');
  assert.equal(b.monFlairplus(USER, T0 + 8 * 86_400).actif, true);
});

test('signé avec le secret factice ; signé avec un autre secret : 400 sans écriture', async () => {
  const b = baseMemoire();
  const [p] = await simuler(['achat'], abo(), b.appliquer, { maintenantS: T0 });
  assert.ok(p);
  assert.deepEqual(await verifierSignature(p.corps, p.entete, SECRET_FACTICE, T0), {
    ok: true,
    t: T0,
  });
  const { entetePour } = await import('./signature.ts');
  const b2 = baseMemoire();
  const r = await envoyer(
    p.corps,
    await entetePour(p.corps, 'un-autre-secret', T0),
    b2.appliquer,
    T0,
  );
  assert.deepEqual(r, { status: 400, reponse: { error: 'signature' } });
  assert.equal(b2.ecritures(), 0);
});

test("compte inconnu : 200 ignoré, rien n'est écrit", async () => {
  const b = baseMemoire();
  const autre = abonnementDe('00000000-0000-4000-8000-000000000799', T0);
  const [p] = await simuler(['achat'], autre, b.appliquer, { maintenantS: T0 });
  assert.deepEqual(p?.reponse, { ok: true, ignore: 'inconnu' });
  assert.equal(b.ecritures(), 0);
});

// ---------- Vrai serveur : RPC et API Auth simulées par un faux fetch ----------
type Appel = { url: string; init: RequestInit };
function fauxServeur(
  b: ReturnType<typeof baseMemoire>,
  email: string | null = 'simu-lot3@example.com',
) {
  const appels: Appel[] = [];
  const recuperer = async (url: string, init: RequestInit): Promise<Response> => {
    appels.push({ url, init });
    if (url.includes('/auth/v1/admin/users/')) {
      return email === null
        ? new Response('{}', { status: 404 })
        : new Response(JSON.stringify({ id: USER, email }), { status: 200 });
    }
    if (url.endsWith('/rest/v1/rpc/abonnement_appliquer')) {
      const p = JSON.parse(String(init.body));
      const r = await b.appliquer({
        evenement: p.p_evenement,
        user_id: p.p_user,
        statut: p.p_statut,
        client_ext: p.p_client,
        abonnement_ext: p.p_abonnement,
        fin_periode: p.p_fin,
        date: p.p_date,
      });
      return new Response(JSON.stringify(r), { status: 200 });
    }
    return new Response('{}', { status: 500 });
  };
  return { appels, recuperer };
}

test("appliquerParRpc : POST rpc/abonnement_appliquer, clé lue dans l'accès fourni, paramètres p_*", async () => {
  const b = baseMemoire();
  const s = fauxServeur(b);
  const [p] = await simuler(['achat'], abo(), appliquerParRpc(ACCES, s.recuperer), {
    maintenantS: T0,
  });
  assert.equal(p?.status, 200);
  const a = s.appels[0];
  assert.ok(a);
  assert.equal(a.url, 'https://projet-factice.supabase.co/rest/v1/rpc/abonnement_appliquer');
  assert.equal(a.init.method, 'POST');
  assert.equal((a.init.headers as Record<string, string>).apikey, ACCES.cle);
  assert.deepEqual(Object.keys(JSON.parse(String(a.init.body))).sort(), [
    'p_abonnement',
    'p_client',
    'p_date',
    'p_evenement',
    'p_fin',
    'p_statut',
    'p_user',
  ]);
  assert.equal(b.monFlairplus(USER, T0 + 10).actif, true);
});

test('appliquerParRpc : erreur de la base = 500 du webhook, et le message ne cite pas la clé', async () => {
  const appliquer = appliquerParRpc(
    ACCES,
    async () => new Response('{"message":"x"}', { status: 401 }),
  );
  await assert.rejects(
    appliquer({
      evenement: 'evt_x1',
      user_id: USER,
      statut: 'actif',
      client_ext: null,
      abonnement_ext: 'sub_x',
      fin_periode: null,
      date: new Date(T0 * 1000).toISOString(),
    }),
    (e: Error) => e.message === 'rpc 401' && !e.message.includes(ACCES.cle),
  );
  const [p] = await simuler(['achat'], abo(), appliquer, { maintenantS: T0 });
  assert.deepEqual([p?.status, p?.reponse], [500, { error: 'serveur' }]);
});

test("lireAcces : adresse et clé lues dans l'environnement fourni, sinon refus", () => {
  assert.deepEqual(
    lireAcces({
      SUPABASE_URL: 'https://projet-factice.supabase.co/',
      SUPABASE_SERVICE_ROLE_KEY: ' cle ',
    }),
    { url: 'https://projet-factice.supabase.co', cle: 'cle' },
  );
  assert.throws(
    () => lireAcces({ SUPABASE_URL: 'https://projet-factice.supabase.co' }),
    /cle_absente/,
  );
  assert.throws(() => lireAcces({ SUPABASE_SERVICE_ROLE_KEY: 'cle' }), /url_absente/);
});

test('verifierCompteTest : seul un compte @example.com passe', async () => {
  const b = baseMemoire();
  await verifierCompteTest(ACCES, USER, fauxServeur(b).recuperer);
  await assert.rejects(
    verifierCompteTest(ACCES, USER, fauxServeur(b, 'quelquun@exemple-test.invalid').recuperer),
    /compte_non_test/,
  );
  await assert.rejects(
    verifierCompteTest(ACCES, USER, fauxServeur(b, null).recuperer),
    /compte_inconnu/,
  );
  await assert.rejects(
    verifierCompteTest(ACCES, 'pas-un-uuid', fauxServeur(b).recuperer),
    /user_id_invalide/,
  );
});

test('ligne de commande : achat puis fin sur un compte de test ; refus sans rien écrire sinon', async () => {
  const env = { SUPABASE_URL: ACCES.url, SUPABASE_SERVICE_ROLE_KEY: ACCES.cle };
  const lignes: string[] = [];
  const b = baseMemoire();
  const s = fauxServeur(b);
  assert.equal(await principal([USER, 'achat'], env, s.recuperer, (l) => lignes.push(l)), 0);
  assert.equal(b.monFlairplus(USER, Math.floor(Date.now() / 1000)).actif, true);
  assert.equal(await principal([USER, 'fin'], env, s.recuperer, (l) => lignes.push(l)), 0);
  assert.equal(b.monFlairplus(USER, Math.floor(Date.now() / 1000)).actif, false);
  assert.ok(lignes.every((l) => !l.includes(ACCES.cle) && !l.includes('@')));
  // Compte qui n'est pas de test : refus avant toute écriture.
  const b2 = baseMemoire();
  await assert.rejects(
    principal(
      [USER, 'achat'],
      env,
      fauxServeur(b2, 'vrai@exemple-test.invalid').recuperer,
      () => {},
    ),
    /compte_non_test/,
  );
  assert.equal(b2.ecritures(), 0);
  // Arguments invalides : usage, code 2.
  assert.equal(await principal([USER, 'achat,remboursement'], env, s.recuperer, () => {}), 2);
  assert.equal(await principal(['x', 'achat'], env, s.recuperer, () => {}), 2);
});

test('lireAcces : https seulement, http accepté pour une base locale', () => {
  const env = (url: string) => ({ SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: 'cle-factice' });
  assert.equal(lireAcces(env('https://projet.supabase.co/')).url, 'https://projet.supabase.co');
  assert.equal(lireAcces(env('http://localhost:54321')).url, 'http://localhost:54321');
  assert.throws(() => lireAcces(env('http://projet.supabase.co')), /url_absente/);
});
