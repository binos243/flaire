// Inscription : la création d'un compte par mot de passe est RETIRÉE (audit du 14/12, tâche 1.4) : elle créait un compte
// confirmé sans jamais vérifier l'adresse e-mail. Un compte se crée désormais seulement avec le code envoyé par e-mail.
// Reste le mode { verifier: true } : dit seulement si l'adresse a déjà un compte, pour l'écran « Me connecter ».
// Frein anti-robots : 40 vérifications par heure et par adresse IP.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}
const hits = new Map<string, number[]>();
function limite(cle: string, max: number): boolean {
  const now = Date.now(), l = (hits.get(cle) || []).filter((t) => now - t < 3600e3);
  if (l.length >= max) return true;
  l.push(now); hits.set(cle, l);
  if (hits.size > 5000) hits.clear();
  return false;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'methode' }, 405);
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'inconnue';
  let b: { email?: string; verifier?: boolean };
  try { b = await req.json(); } catch { return json({ error: 'requete' }, 400); }
  const email = String(b.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return json({ error: 'email' }, 400);

  if (b.verifier) {
    if (limite('v:' + ip, 40)) return json({ error: 'trop_essais' }, 429);
    const { data, error } = await admin.rpc('compte_existe', { adresse: email });
    if (error) return json({ error: 'serveur' }, 500);
    return json({ existe: !!data });
  }

  // Création par mot de passe retirée : aucune adresse n'est plus jamais confirmée sans e-mail.
  return json({ error: 'creation_retiree' }, 410);
});
