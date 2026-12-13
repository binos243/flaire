// Désinscription de l'e-mail de la semaine, sans connexion. À déployer avec verify_jwt = false (lien ouvert depuis un e-mail).
// L'authenticité vient du jeton « uid.signature » (HMAC dont la clé vit dans le Vault) vérifié par la base. Logique : traitement.ts.
// Variable facultative : FLAIR_URL_APP (adresse de l'appli pour « Retour à Flair »). Aucun secret dans ce fichier.
// Note : sur l'adresse par défaut *.supabase.co, la passerelle peut servir le HTML en texte brut ; un nom de domaine à soi règle cela.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { traiter } from './traitement.ts';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const urlApp = Deno.env.get('FLAIR_URL_APP') || 'https://binos243.github.io/flaire/preview/';

async function appeler(nom: 'email_desabo' | 'email_reabo', uid: string, sig: string) {
  const { data, error } = await admin.rpc(nom, { p_uid: uid, p_sig: sig });
  if (error) throw new Error(error.code || 'rpc');
  const d = (data || {}) as { ok?: boolean; prenom?: string };
  return { ok: d.ok === true, prenom: typeof d.prenom === 'string' ? d.prenom : '' };
}

Deno.serve((req) =>
  traiter(req, {
    desabo: (u, s) => appeler('email_desabo', u, s),
    reabo: (u, s) => appeler('email_reabo', u, s),
    urlApp,
    nonce: () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))),
  }),
);
