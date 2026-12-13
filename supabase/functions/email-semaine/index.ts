// E-mail de la semaine : lancé À LA MAIN avec la clé de service, JAMAIS planifié (une tâche planifiée demande l'accord d'Aubin).
//   POST { dry_run?: true (par défaut), limite?: nombre }  +  en-tête Authorization: Bearer <clé de service>
// dry_run (par défaut) : renvoie le nombre de destinataires et un exemple fictif rendu ; n'envoie rien.
// Envoi réel : seulement avec { "dry_run": false } ET les secrets EMAIL_API_KEY, EMAIL_FROM, EMAIL_ADRESSE_POSTALE (sinon 503).
// Fournisseur : Brevo (API transactionnelle). Journal : nombres et codes HTTP seulement, jamais d'adresse ni de corps.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { envoyer, simulation, type Candidat } from './envoi.ts';
import { courrielValide } from './fournisseur.ts';

const URL_PROJET = Deno.env.get('SUPABASE_URL')!;
const CLE_SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(URL_PROJET, CLE_SERVICE, { auth: { persistSession: false } });
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

function egal(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ erreur: 'methode' }, 405);
  const jeton = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!CLE_SERVICE || !egal(jeton, CLE_SERVICE)) return json({ erreur: 'interdit' }, 403);

  let corps: { dry_run?: unknown; limite?: unknown } = {};
  try {
    corps = (await req.json()) || {};
  } catch {
    corps = {};
  }
  const reel = corps.dry_run === false;
  const limite = typeof corps.limite === 'number' && corps.limite > 0 ? Math.floor(corps.limite) : undefined;

  const cle = Deno.env.get('EMAIL_API_KEY') || '';
  const from = Deno.env.get('EMAIL_FROM') || '';
  const adresse = Deno.env.get('EMAIL_ADRESSE_POSTALE') || '';
  const o = {
    baseFonctions: `${URL_PROJET}/functions/v1`,
    urlApp: Deno.env.get('FLAIR_URL_APP') || 'https://binos243.github.io/flaire/preview/',
    adressePostale: adresse,
    limite,
  };

  const { data, error } = await admin.rpc('email_semaine_candidats');
  if (error) return json({ erreur: error.message.includes('cle_absente') ? 'cle_absente' : 'lecture' }, 503);
  const candidats = (data || []) as Candidat[];

  if (!reel) return json({ dry_run: true, ...simulation(candidats, o), secrets_envoi_presents: !!(cle && courrielValide(from) && adresse) });

  if (!cle || !courrielValide(from) || !adresse) return json({ erreur: 'secrets_absents' }, 503);
  const bilan = await envoyer(
    candidats,
    o,
    { cle, expediteur: from },
    async (url, init) => {
      const r = await fetch(url, init);
      await r.body?.cancel();
      return { ok: r.ok, status: r.status };
    },
    (...x) => console.log(...x),
  );
  return json({ dry_run: false, ...bilan });
});
