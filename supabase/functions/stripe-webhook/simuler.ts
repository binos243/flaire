// Simulation locale des événements Stripe d'un abonnement Flair+ (lot 3, B1 ; docs/lot3-plan.md §3 et §7).
// Fabrique customer.subscription.updated (essai, actif, actif avec cancel_at_period_end) et
// customer.subscription.deleted, les signe ICI avec un secret factice (jamais celui de Stripe) et les passe à
// traiterWebhook, comme le ferait Stripe. La fonction « appliquer » vient de l'appelant :
// - tests Node (simuler.test.ts) : une base en mémoire ;
// - vrai serveur : appliquerParRpc, RPC abonnement_appliquer avec la clé de service. Cette clé est lue dans la
//   variable d'environnement locale SUPABASE_SERVICE_ROLE_KEY (adresse : SUPABASE_URL), jamais écrite dans le
//   dépôt ni dans un journal. Avant toute écriture, le compte doit être en @example.com (API admin d'Auth).
// Ligne de commande (vrai serveur, compte de test seulement) :
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node supabase/functions/stripe-webhook/simuler.ts <user_id> achat,annonce,fin
// Étapes : essai (7 jours), achat, annonce (résiliation demandée : Flair+ gardé jusqu'à la fin de période),
// fin (abonnement supprimé). Le compte de test se supprime ensuite (titres, profil, puis auth.users) ; son
// abonnement part avec lui. Module sans dépendance : il ne se déploie pas (index.ts ne l'importe pas).
import { entetePour } from './signature.ts';
import { type Dependances, type Resultat, traiterWebhook } from './traitement.ts';

export const SECRET_FACTICE = 'secret-factice-simulation-locale';
const CLE_STRIPE_FACTICE = 'cle-stripe-factice-non-utilisee'; // traiterWebhook exige les deux secrets
const JOUR_S = 86_400;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type Etape = 'essai' | 'achat' | 'annonce' | 'fin';
export const ETAPES: readonly Etape[] = ['essai', 'achat', 'annonce', 'fin'];
export type Abonnement = { user_id: string; abonnement: string; client: string; finS: number };
export type Pas = {
  etape: Etape;
  evenement: string;
  corps: string;
  entete: string;
  status: number;
  reponse: unknown;
};
export type Acces = { url: string; cle: string };
type Recuperer = (url: string, init: RequestInit) => Promise<Response>;

// Identifiants Stripe factices et stables pour un compte : les appels successifs visent le même abonnement.
export function abonnementDe(userId: string, maintenantS: number): Abonnement {
  const h = userId.replaceAll('-', '').slice(0, 12);
  return {
    user_id: userId,
    abonnement: `sub_sim${h}`,
    client: `cus_sim${h}`,
    finS: maintenantS + 30 * JOUR_S,
  };
}

export function corpsEvenement(etape: Etape, a: Abonnement, id: string, createdS: number): string {
  const fin = etape === 'fin';
  const objet = {
    id: a.abonnement,
    object: 'subscription',
    customer: a.client,
    status: etape === 'essai' ? 'trialing' : fin ? 'canceled' : 'active',
    cancel_at_period_end: etape === 'annonce',
    metadata: { user_id: a.user_id },
    items: { data: [{ current_period_end: etape === 'essai' ? createdS + 7 * JOUR_S : a.finS }] },
  };
  return JSON.stringify({
    id,
    object: 'event',
    type: fin ? 'customer.subscription.deleted' : 'customer.subscription.updated',
    created: createdS,
    livemode: false,
    data: { object: objet },
  });
}

// Passe un corps déjà signé à traiterWebhook (sert aussi à rejouer un événement).
export async function envoyer(
  corps: string,
  entete: string,
  appliquer: Dependances['appliquer'],
  maintenantS: number,
): Promise<{ status: number; reponse: unknown }> {
  const req = new Request('http://localhost/stripe-webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Stripe-Signature': entete },
    body: corps,
  });
  const r = await traiterWebhook(
    req,
    { webhook: SECRET_FACTICE, cleSecrete: CLE_STRIPE_FACTICE },
    {
      appliquer,
      lireAbonnement: () => Promise.reject(new Error('non_simule')), // seulement pour checkout.session.completed
      maintenantS: () => maintenantS,
    },
  );
  return { status: r.status, reponse: await r.json() };
}

const idAleatoire = (): string => `evt_sim${crypto.randomUUID().replaceAll('-', '')}`;

// Signe et envoie les étapes dans l'ordre, une seconde d'écart (un événement plus ancien que l'état serait ignoré).
export async function simuler(
  etapes: readonly Etape[],
  a: Abonnement,
  appliquer: Dependances['appliquer'],
  o: { maintenantS?: number; idEvenement?: () => string } = {},
): Promise<Pas[]> {
  const t0 = o.maintenantS ?? Math.floor(Date.now() / 1000);
  const pas: Pas[] = [];
  for (const [i, etape] of etapes.entries()) {
    const evenement = (o.idEvenement ?? idAleatoire)();
    const t = t0 + i;
    const corps = corpsEvenement(etape, a, evenement, t);
    const entete = await entetePour(corps, SECRET_FACTICE, t);
    const r = await envoyer(corps, entete, appliquer, t);
    pas.push({ etape, evenement, corps, entete, ...r });
  }
  return pas;
}

// ---------- Vrai serveur (clé de service lue dans l'environnement local) ----------
export function lireAcces(env: Record<string, string | undefined>): Acces {
  const url = (env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const cle = (env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  // La clé de service ne circule jamais en clair : https seulement, sauf une base locale (localhost, 127.0.0.1).
  if (!/^(https:\/\/[^\s/]+|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/.test(url)) throw new Error('url_absente');
  if (!cle) throw new Error('cle_absente');
  return { url, cle };
}

function entetes(a: Acces): Record<string, string> {
  const h: Record<string, string> = { apikey: a.cle, 'Content-Type': 'application/json' };
  if (a.cle.startsWith('eyJ')) h.Authorization = `Bearer ${a.cle}`; // ancienne clé (jeton) ; nouvelle clé : apikey seul
  return h;
}

// Écriture par la RPC abonnement_appliquer (même contrat que index.ts). Les erreurs ne citent jamais la clé.
export function appliquerParRpc(a: Acces, recuperer: Recuperer = fetch): Dependances['appliquer'] {
  return async (e) => {
    const r = await recuperer(`${a.url}/rest/v1/rpc/abonnement_appliquer`, {
      method: 'POST',
      headers: entetes(a),
      body: JSON.stringify({
        p_evenement: e.evenement,
        p_user: e.user_id,
        p_statut: e.statut,
        p_client: e.client_ext,
        p_abonnement: e.abonnement_ext,
        p_fin: e.fin_periode,
        p_date: e.date,
      }),
    });
    if (!r.ok) throw new Error(`rpc ${r.status}`);
    return (await r.json()) as Resultat;
  };
}

// Garde : rien n'est écrit pour un compte qui n'est pas un compte de test (@example.com).
export async function verifierCompteTest(
  a: Acces,
  userId: string,
  recuperer: Recuperer = fetch,
): Promise<void> {
  if (!UUID.test(userId)) throw new Error('user_id_invalide');
  const r = await recuperer(`${a.url}/auth/v1/admin/users/${userId}`, {
    method: 'GET',
    headers: entetes(a),
  });
  if (r.status === 404) throw new Error('compte_inconnu');
  if (!r.ok) throw new Error(`auth ${r.status}`);
  const u = (await r.json()) as { email?: unknown };
  if (typeof u.email !== 'string' || !/@example\.com$/i.test(u.email))
    throw new Error('compte_non_test');
}

export async function principal(
  args: readonly string[],
  env: Record<string, string | undefined>,
  recuperer: Recuperer = fetch,
  ecrire: (ligne: string) => void = console.log,
): Promise<number> {
  const [userId, liste] = args;
  const etapes = (liste ?? '').split(',').filter(Boolean);
  if (
    !userId ||
    !UUID.test(userId) ||
    etapes.length === 0 ||
    etapes.some((x) => !ETAPES.includes(x as Etape))
  ) {
    ecrire(
      'Usage : node simuler.ts <user_id> <étapes séparées par des virgules : essai, achat, annonce, fin>',
    );
    return 2;
  }
  const acces = lireAcces(env);
  await verifierCompteTest(acces, userId, recuperer);
  const maintenantS = Math.floor(Date.now() / 1000);
  const pas = await simuler(
    etapes as Etape[],
    abonnementDe(userId, maintenantS),
    appliquerParRpc(acces, recuperer),
    {
      maintenantS,
    },
  );
  for (const p of pas) ecrire(`${p.etape} ${p.status} ${JSON.stringify(p.reponse)}`); // ni clé ni e-mail
  return pas.every((p) => p.status === 200) ? 0 : 1;
}

type Processus = { argv: string[]; env: Record<string, string | undefined>; exitCode?: number };
const processus = (globalThis as { process?: Processus }).process;
if (processus?.argv[1] && new URL(import.meta.url).pathname === processus.argv[1]) {
  principal(processus.argv.slice(2), processus.env).then(
    (code) => {
      processus.exitCode = code;
    },
    (err: unknown) => {
      console.error('simuler :', err instanceof Error ? err.message : 'erreur');
      processus.exitCode = 1;
    },
  );
}
