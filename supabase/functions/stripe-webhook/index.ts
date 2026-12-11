// Webhook Stripe de Flair+ (mode test d'abord). À déployer avec verify_jwt = false : Stripe n'envoie pas de jeton
// Supabase, l'authenticité vient de la signature Stripe-Signature (HMAC-SHA256, 5 min, comparaison à temps constant).
// Événements suivis : checkout.session.completed, customer.subscription.updated, customer.subscription.deleted.
// Écriture : RPC abonnement_appliquer avec la clé de service (anti-rejeu et mise à jour dans une seule transaction).
// Secrets (Supabase, Edge Functions, Secrets ; collés par Aubin) : STRIPE_WEBHOOK_SECRET, STRIPE_SECRET_KEY.
// Tant qu'ils manquent, la fonction répond 503 et ne lit rien. Logique : traitement.ts ; signature : signature.ts.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { type AbonnementStripe, type Ecriture, type Resultat, traiterWebhook } from './traitement.ts';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

async function appliquer(e: Ecriture): Promise<Resultat> {
  const { data, error } = await admin.rpc('abonnement_appliquer', {
    p_evenement: e.evenement,
    p_user: e.user_id,
    p_statut: e.statut,
    p_client: e.client_ext,
    p_abonnement: e.abonnement_ext,
    p_fin: e.fin_periode,
    p_date: e.date,
  });
  if (error) throw new Error(error.code || 'rpc');
  return data as Resultat;
}

async function lireAbonnement(id: string): Promise<AbonnementStripe> {
  const r = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${Deno.env.get('STRIPE_SECRET_KEY') || ''}` },
  });
  if (!r.ok) throw new Error(`stripe ${r.status}`);
  return (await r.json()) as AbonnementStripe;
}

Deno.serve((req) =>
  traiterWebhook(
    req,
    { webhook: Deno.env.get('STRIPE_WEBHOOK_SECRET'), cleSecrete: Deno.env.get('STRIPE_SECRET_KEY') },
    { appliquer, lireAbonnement, journal: (...x) => console.log(...x) },
  ),
);
