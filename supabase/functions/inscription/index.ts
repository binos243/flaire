// Inscription Flair, ouverte à tous : crée un compte confirmé d'office (aucun e-mail à valider).
// Mode { verifier: true } : dit seulement si l'adresse a déjà un compte, pour l'écran « Continuer ».
// Freins anti-robots : champ piège, 5 créations et 40 vérifications par heure et par adresse IP.
// Version déployée (v2), versionnée sans changement au lot 2 ; la nouvelle appli ne l'appelle plus (docs/lot2-plan.md).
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
  let b: { email?: string; password?: string; prenom?: string; verifier?: boolean; site?: string };
  try { b = await req.json(); } catch { return json({ error: 'requete' }, 400); }
  if (b.site) return json({ ok: true }); // champ piège rempli : un robot, on ne crée rien
  const email = String(b.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return json({ error: 'email' }, 400);

  if (b.verifier) {
    if (limite('v:' + ip, 40)) return json({ error: 'trop_essais' }, 429);
    const { data, error } = await admin.rpc('compte_existe', { adresse: email });
    if (error) return json({ error: 'serveur' }, 500);
    return json({ existe: !!data });
  }

  const password = String(b.password || '');
  const prenom = String(b.prenom || '').trim().slice(0, 40);
  if (password.length < 8) return json({ error: 'mot_de_passe' }, 400);
  if (!prenom) return json({ error: 'prenom' }, 400);
  if (limite('c:' + ip, 5)) return json({ error: 'trop_essais' }, 429);
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { prenom } });
  if (error) {
    const m = (error.message || '').toLowerCase();
    if (m.includes('already') || m.includes('exists') || m.includes('registered')) return json({ error: 'deja_inscrit' }, 409);
    if (m.includes('password')) return json({ error: 'mot_de_passe' }, 400);
    return json({ error: 'serveur', detail: error.message }, 500);
  }
  return json({ ok: true });
});
