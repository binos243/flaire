// Paiement Flair+ : crée une session Stripe Checkout (abonnement) pour la personne connectée. Pas de SDK : fetch.
// Corps : { formule?: 'mensuel' | 'annuel', essai?: boolean } (mensuel, sans essai par défaut). Réponse : { url } vers
// la page de paiement Stripe. Essai (lot 3) : 7 jours, accordé seulement si paiement_droit.essai_possible (compte
// vérifié, jamais abonné, au moins 30 notes).
// Refus, dans cet ordre : 401 non_connecte ; 403 non_verifie (compte anonyme, ou ni e-mail confirmé ni Google/Apple) ;
// 403 flairplus_eteint (interrupteur flairplus_actif de reglages_app) ; 409 deja_abonne (impayé dans sa grâce compris) ;
// 400 requete ; 503 paiement_non_configure (secrets absents) ; 400 formule ; 403 essai_impossible ; 429 trop_de_demandes ; 502 stripe.
// Les trois premiers contrôles viennent de la RPC paiement_droit (prive.verifie, reglages_app, prive.flairplus_actif).
// Secrets (collés par Aubin) : STRIPE_SECRET_KEY, STRIPE_PRICE_ID = « prix_mensuel » ou « prix_mensuel,prix_annuel ».
// Le compte est relié à Stripe par client_reference_id et subscription_data.metadata.user_id (= user_id Supabase).
// Parties pures (demande, essai, paramètres Stripe) : session.ts.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { choisirEssai, lireDemande, parametresCheckout, prixDe } from './session.ts';

// Origines autorisées : le site en ligne et les serveurs locaux de développement. À compléter au passage sur le nom de domaine.
const ORIGINES = ['https://seriiz.pages.dev', 'https://binos243.github.io', 'http://localhost:5173', 'http://localhost:4173'];
// Retour après paiement : la préversion (à changer à la bascule), ou le serveur local d'où vient la demande.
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
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

// Limite de débit par personne (par instance de la fonction) : 5 sessions par 10 minutes.
const essais = new Map<string, number[]>();
function tropDeDemandes(id: string): boolean {
  const t = Date.now();
  const liste = (essais.get(id) || []).filter((x) => t - x < 10 * 60 * 1000);
  if (liste.length >= 5) return true;
  liste.push(t);
  essais.set(id, liste);
  if (essais.size > 1000) essais.clear();
  return false;
}

Deno.serve(async (req) => {
  const CORS = cors(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
  // Le détail d'une erreur reste dans les journaux du serveur (sans donnée personnelle), jamais renvoyé au navigateur.
  const echec = (code: string, detail: string, status = 500) => {
    console.error('paiement', code, detail);
    return json({ error: code }, status);
  };
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'methode' }, 405);

  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: who, error: e0 } = await admin.auth.getUser(jwt);
  if (e0 || !who?.user) return json({ error: 'non_connecte' }, 401);
  const moi = who.user.id;
  if (who.user.is_anonymous) return json({ error: 'non_verifie' }, 403); // revérifié par paiement_droit

  const { data: droit, error: e1 } = await admin.rpc('paiement_droit', { p_uid: moi });
  if (e1 || !droit) return echec('serveur', String(e1?.code || 'paiement_droit'));
  const refus = (droit as { refus?: string | null }).refus;
  if (refus === 'non_verifie' || refus === 'flairplus_eteint') return json({ error: refus }, 403);
  if (refus === 'deja_abonne') return json({ error: refus }, 409);
  if (refus) return echec('serveur', `refus inconnu ${refus}`);

  let b: unknown = {};
  try {
    const texte = await req.text();
    if (texte) b = JSON.parse(texte);
  } catch {
    return json({ error: 'requete' }, 400);
  }
  const demande = lireDemande(b);
  if ('erreur' in demande && demande.erreur === 'requete') return json({ error: 'requete' }, 400);

  const cle = Deno.env.get('STRIPE_SECRET_KEY') || '';
  const secretPrix = Deno.env.get('STRIPE_PRICE_ID') || '';
  if (!cle || !secretPrix.split(',')[0].trim()) return json({ error: 'paiement_non_configure' }, 503);
  if ('erreur' in demande) return json({ error: 'formule' }, 400);
  const choisi = prixDe(demande.formule, secretPrix);
  if (!choisi) return json({ error: 'formule' }, 400);
  const essai = choisirEssai(demande.essai, (droit as { essai_possible?: unknown }).essai_possible);
  if ('erreur' in essai) return json({ error: essai.erreur }, 403);
  if (tropDeDemandes(moi)) return json({ error: 'trop_de_demandes' }, 429);

  const f = parametresCheckout({
    prix: choisi,
    moi,
    base: retour(req),
    essai: essai.essai,
    client: (droit as { client_ext?: string | null }).client_ext,
    email: who.user.email,
  });

  let r: Response;
  try {
    r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${cle}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: f,
    });
  } catch (e) {
    return echec('stripe', String((e as Error)?.message || e), 502);
  }
  const s = (await r.json().catch(() => ({}))) as { url?: unknown; error?: { type?: string; code?: string } };
  if (!r.ok || typeof s.url !== 'string') return echec('stripe', `${r.status} ${s.error?.type || ''} ${s.error?.code || ''}`, 502);
  return json({ url: s.url });
});
