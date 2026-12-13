// « Gérer mon abonnement » (lot 3) : crée une session du portail client Stripe pour la personne connectée, où elle
// change de carte, de formule, voit ses factures et annule elle-même. Pas de SDK : fetch.
// Corps : aucun. Réponse : { url } vers le portail Stripe, avec retour vers la préversion (?flairplus=portail).
// Refus, dans cet ordre : 405 methode ; 401 non_connecte ; 503 paiement_non_configure (STRIPE_SECRET_KEY absente) ;
// 404 aucun_abonnement (aucun client Stripe connu pour ce compte) ; 429 trop_de_demandes ; 502 stripe.
// Le client Stripe vient de la ligne abonnements de l'appelant (client_ext), lue avec la clé de service : on ne peut
// ouvrir que son propre portail. Le portail se règle dans le tableau de bord Stripe (Paramètres, Facturation,
// Portail client) ; sans réglage enregistré, Stripe refuse la session (502 stripe, détail dans les journaux).
import { createClient } from 'npm:@supabase/supabase-js@2';

// Origines autorisées : le site en ligne et les serveurs locaux de développement. À compléter au passage sur le nom de domaine.
const ORIGINES = ['https://seriiz.pages.dev', 'https://binos243.github.io', 'http://localhost:5173', 'http://localhost:4173'];
// Retour après le portail : la préversion (à changer à la bascule), ou le serveur local d'où vient la demande.
const RETOUR = 'https://seriiz.pages.dev/';
function cors(req: Request): Record<string, string> {
  const o = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGINES.includes(o) ? o : ORIGINES[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}
function retour(req: Request): string {
  const o = req.headers.get('Origin') || '';
  return o.startsWith('http://localhost:') && ORIGINES.includes(o) ? `${o}/` : RETOUR;
}
const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false } },
);

// Limite de débit par personne (par instance de la fonction) : 10 sessions par 10 minutes.
const essais = new Map<string, number[]>();
function tropDeDemandes(id: string): boolean {
  const t = Date.now();
  const liste = (essais.get(id) || []).filter((x) => t - x < 10 * 60 * 1000);
  if (liste.length >= 10) return true;
  liste.push(t);
  essais.set(id, liste);
  if (essais.size > 1000) essais.clear();
  return false;
}

Deno.serve(async (req) => {
  const CORS = cors(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  // Le détail d'une erreur reste dans les journaux du serveur (sans donnée personnelle), jamais renvoyé au navigateur.
  const echec = (code: string, detail: string, status = 500) => {
    console.error('portail', code, detail);
    return json({ error: code }, status);
  };
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'methode' }, 405);

  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: who, error: e0 } = await admin.auth.getUser(jwt);
  if (e0 || !who?.user) return json({ error: 'non_connecte' }, 401);
  const moi = who.user.id;

  const cle = Deno.env.get('STRIPE_SECRET_KEY') || '';
  if (!cle) return json({ error: 'paiement_non_configure' }, 503);

  const { data: ligne, error: e1 } = await admin
    .from('abonnements')
    .select('client_ext')
    .eq('user_id', moi)
    .eq('fournisseur', 'stripe')
    .maybeSingle();
  if (e1) return echec('serveur', String(e1.code || 'abonnements'));
  const client = (ligne as { client_ext?: string | null } | null)?.client_ext;
  if (!client || !/^cus_[A-Za-z0-9]{1,200}$/.test(client))
    return json({ error: 'aucun_abonnement' }, 404);
  if (tropDeDemandes(moi)) return json({ error: 'trop_de_demandes' }, 429);

  const f = new URLSearchParams({
    customer: client,
    return_url: `${retour(req)}?flairplus=portail`,
    locale: 'fr',
  });
  let r: Response;
  try {
    r = await fetch('https://api.stripe.com/v1/billing_portal/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cle}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: f,
    });
  } catch (e) {
    return echec('stripe', String((e as Error)?.message || e), 502);
  }
  const s = (await r.json().catch(() => ({}))) as {
    url?: unknown;
    error?: { type?: string; code?: string };
  };
  if (!r.ok || typeof s.url !== 'string')
    return echec('stripe', `${r.status} ${s.error?.type || ''} ${s.error?.code || ''}`, 502);
  return json({ url: s.url });
});
