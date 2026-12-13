// Gestion du compte Flair.
// { action: 'supprimer' } : la personne connectée supprime son compte et toutes ses données (exigé par l'App Store).
// { action: 'reinitialiser', user_id } : admin en double authentification (aal2), donne un mot de passe provisoire (pas d'e-mail pendant les tests).
// { action: 'supprimer_utilisateur', user_id } : admin en double authentification (aal2), supprime le compte d'une autre personne.
// Les deux actions admin refusent toute cible admin et sont écrites dans journal_admin.
// Lot 3 : avant toute suppression, l'abonnement Stripe du compte (s'il existe) est annulé chez Stripe (abonnement.ts).
// Si Stripe échoue, le compte n'est PAS supprimé : 409 abonnement_actif. Sans STRIPE_SECRET_KEY : comportement inchangé.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { annulerChezStripe, type Issue } from './abonnement.ts';

// Origines autorisées : le site en ligne et les serveurs locaux de développement. À compléter au passage sur le nom de domaine.
const ORIGINES = ['https://seriiz.pages.dev', 'https://binos243.github.io', 'http://localhost:5173', 'http://localhost:4173'];
function cors(req: Request): Record<string, string> {
  const o = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGINES.includes(o) ? o : ORIGINES[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
function provisoire(): string {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  const r = crypto.getRandomValues(new Uint32Array(10));
  return Array.from(r, (x) => a[x % a.length]).join('');
}
// Niveau d'authentification lu dans la charge utile du jeton (sa signature est déjà vérifiée par getUser).
function niveau(jwt: string): string {
  try {
    const p = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const o = JSON.parse(atob(p + '='.repeat((4 - (p.length % 4)) % 4)));
    return typeof o.aal === 'string' ? o.aal : '';
  } catch { return ''; }
}
// Annule l'abonnement Stripe du compte avant sa suppression. La ligne n'est lue que si la clé Stripe est présente.
async function annulerAbonnement(uid: string): Promise<{ issue: Issue | 'lecture'; detail?: string }> {
  const cle = Deno.env.get('STRIPE_SECRET_KEY') || '';
  if (!cle) return { issue: 'sans_cle' };
  const { data, error } = await admin.from('abonnements').select('fournisseur, abonnement_ext').eq('user_id', uid).maybeSingle();
  if (error) return { issue: 'lecture', detail: error.code || error.message };
  return annulerChezStripe(data, cle);
}
async function estAdmin(id: string): Promise<boolean> {
  const { data, error } = await admin.from('admins').select('user_id').eq('user_id', id).maybeSingle();
  if (error) throw error;
  return !!data;
}

Deno.serve(async (req) => {
  const CORS = cors(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
  // Le détail d'une erreur reste dans les journaux du serveur, jamais renvoyé au navigateur.
  const echec = (code: string, e: unknown, status = 500) => {
    console.error('compte', code, String((e as Error)?.message || e));
    return json({ error: code }, status);
  };
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'methode' }, 405);
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: who, error: e0 } = await admin.auth.getUser(jwt);
  if (e0 || !who?.user) return json({ error: 'non_connecte' }, 401);
  const moi = who.user.id;
  let b: { action?: string; user_id?: string };
  try { b = await req.json(); } catch { return json({ error: 'requete' }, 400); }

  if (b.action === 'supprimer') {
    const ab = await annulerAbonnement(moi);
    if (ab.issue === 'lecture') return echec('serveur', ab.detail);
    if (ab.issue === 'echec') return echec('abonnement_actif', ab.detail, 409);
    const { error } = await admin.auth.admin.deleteUser(moi); // profil, titres, avis et abonnement partent en cascade
    if (error) return echec('serveur', error);
    return json({ ok: true });
  }

  if (b.action === 'reinitialiser' || b.action === 'supprimer_utilisateur') {
    try {
      if (!(await estAdmin(moi))) return json({ error: 'reserve' }, 403);
      if (niveau(jwt) !== 'aal2') return json({ error: 'mfa_requise' }, 403);
      const cible = String(b.user_id || '').toLowerCase();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(cible)) return json({ error: 'requete' }, 400);
      if (await estAdmin(cible)) return json({ error: 'cible_admin' }, 403);
      const journal = (details: Record<string, unknown>) =>
        admin.from('journal_admin').insert({ admin: moi, action: b.action, cible, details });

      if (b.action === 'reinitialiser') {
        const { error: ej } = await journal({ etape: 'demande' }); // écrit avant : l'action ne passe pas sans trace
        if (ej) return echec('journal', ej);
        const mdp = provisoire();
        const { error } = await admin.auth.admin.updateUserById(cible, { password: mdp });
        if (error) {
          await journal({ echec: true });
          return echec('serveur', error);
        }
        return json({ ok: true, mot_de_passe: mdp });
      }

      const { error: ej } = await journal({ etape: 'demande' }); // écrit avant : l'action ne passe pas sans trace
      if (ej) return echec('journal', ej);
      const ab = await annulerAbonnement(cible);
      if (ab.issue === 'lecture' || ab.issue === 'echec') {
        await journal({ echec: true, raison: ab.issue === 'echec' ? 'abonnement_actif' : 'lecture_abonnement' });
        return ab.issue === 'echec' ? echec('abonnement_actif', ab.detail, 409) : echec('serveur', ab.detail);
      }
      if (ab.issue === 'annule') await journal({ etape: 'abonnement_annule' });
      const { error } = await admin.auth.admin.deleteUser(cible); // profil, titres, visites, événements, avis et abonnement en cascade
      if (error) {
        await journal({ echec: true });
        return echec('serveur', error);
      }
      return json({ ok: true });
    } catch (e) {
      return echec('serveur', e);
    }
  }

  return json({ error: 'action' }, 400);
});
