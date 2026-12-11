// Relais TMDB de Flair : la clé reste sur le serveur (coffre Supabase), seuls les comptes connectés peuvent l'utiliser.
// Lot 3 : limite de débit par compte (limiteur.ts, en mémoire de l'instance) : 429 trop_de_demandes et Retry-After.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { creerLimiteur } from './limiteur.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Expose-Headers': 'Retry-After',
};
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
let KEY: string | null = null;
const seen = new Map<string, { exp: number; id: string }>(); // jeton -> compte et expiration (ms), pour ne pas revérifier à chaque requête
const limiteur = creerLimiteur();
let refus = 0; // refus de débit depuis la dernière ligne de journal (au plus une ligne par minute, sans identifiant de compte)
let dernierJournal = 0;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}
async function tmdbKey(): Promise<string> {
  if (KEY) return KEY;
  const { data, error } = await admin.rpc('flair_secret', { nom: 'tmdb_key' });
  if (error || !data) throw new Error('cle_absente');
  KEY = String(data);
  return KEY;
}
// Identifiant du compte connecté (anonyme compris), ou null.
async function connecte(req: Request): Promise<string | null> {
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!jwt) return null;
  const vu = seen.get(jwt);
  if (vu && vu.exp > Date.now()) return vu.id;
  const { data, error } = await admin.auth.getUser(jwt);
  if (error || !data?.user) return null;
  seen.set(jwt, { exp: Date.now() + 10 * 60 * 1000, id: data.user.id });
  if (seen.size > 500) seen.clear();
  return data.user.id;
}
// Seules les lectures utiles à l'appli passent. Lot 1 : ajout de /movie/{id}/videos et /tv/{id}/videos (bandes-annonces).
const ALLOWED = /^\/(search\/(multi|movie|tv|keyword)|movie\/\d+(\/(recommendations|similar|videos))?|tv\/\d+(\/(recommendations|similar|videos))?|discover\/(movie|tv)|trending\/(all|movie|tv)\/(day|week)|configuration|genre\/(movie|tv)\/list|watch\/providers\/(movie|tv))$/;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'GET') return json({ error: 'methode' }, 405);
  const moi = await connecte(req);
  if (!moi) return json({ error: 'non_connecte' }, 401);
  const debit = limiteur.accepter(moi);
  if (!debit.ok) {
    refus++;
    if (Date.now() - dernierJournal >= 60 * 1000) {
      console.warn('tmdb', 'trop_de_demandes', refus);
      refus = 0;
      dernierJournal = Date.now();
    }
    return new Response(JSON.stringify({ error: 'trop_de_demandes' }), {
      status: 429,
      headers: { ...CORS, 'Content-Type': 'application/json', 'Retry-After': String(debit.reessayerDansS) },
    });
  }
  const u = new URL(req.url);
  const path = u.searchParams.get('path') || '';
  if (!ALLOWED.test(path)) return json({ error: 'chemin_refuse' }, 403);
  const q = new URLSearchParams(u.searchParams);
  q.delete('path'); q.delete('api_key');
  let key: string;
  try { key = await tmdbKey(); } catch { return json({ error: 'cle_absente' }, 500); }
  q.set('api_key', key);
  const r = await fetch('https://api.themoviedb.org/3' + path + '?' + q.toString());
  const body = await r.text();
  return new Response(body, { status: r.status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=3600' } });
});
