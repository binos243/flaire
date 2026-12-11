// Relais TMDB de Flair : la clé reste sur le serveur (coffre Supabase), seuls les comptes connectés peuvent l'utiliser.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
let KEY: string | null = null;
const seen = new Map<string, number>(); // jeton -> expiration (ms), pour ne pas revérifier à chaque requête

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
async function connecte(req: Request): Promise<boolean> {
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!jwt) return false;
  const exp = seen.get(jwt);
  if (exp && exp > Date.now()) return true;
  const { data, error } = await admin.auth.getUser(jwt);
  if (error || !data?.user) return false;
  seen.set(jwt, Date.now() + 10 * 60 * 1000);
  if (seen.size > 500) seen.clear();
  return true;
}
// Seules les lectures utiles à l'appli passent. Lot 1 : ajout de /movie/{id}/videos et /tv/{id}/videos (bandes-annonces).
const ALLOWED = /^\/(search\/(multi|movie|tv|keyword)|movie\/\d+(\/(recommendations|similar|videos))?|tv\/\d+(\/(recommendations|similar|videos))?|discover\/(movie|tv)|trending\/(all|movie|tv)\/(day|week)|configuration|genre\/(movie|tv)\/list|watch\/providers\/(movie|tv))$/;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'GET') return json({ error: 'methode' }, 405);
  if (!(await connecte(req))) return json({ error: 'non_connecte' }, 401);
  const u = new URL(req.url);
  const path = u.searchParams.get('path') || '';
  if (!ALLOWED.test(path)) return json({ error: 'chemin_refuse', path }, 400);
  const q = new URLSearchParams(u.searchParams);
  q.delete('path'); q.delete('api_key');
  let key: string;
  try { key = await tmdbKey(); } catch { return json({ error: 'cle_absente' }, 500); }
  q.set('api_key', key);
  const r = await fetch('https://api.themoviedb.org/3' + path + '?' + q.toString());
  const body = await r.text();
  return new Response(body, { status: r.status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=3600' } });
});
