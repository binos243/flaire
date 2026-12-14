// Inscription : la création d'un compte par mot de passe est RETIRÉE (audit du 14/12, tâche 1.4) : elle créait un compte
// confirmé sans jamais vérifier l'adresse e-mail. Un compte se crée désormais seulement avec le code envoyé par e-mail.
// Le mode { verifier: true } (« cette adresse a-t-elle un compte ? ») est retiré aussi : il permettait de deviner les comptes.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'methode' }, 405);
  // Plus rien à faire ici : ni création de compte, ni vérification d'adresse (revue de sécurité : énumération de comptes).
  return json({ error: 'retiree' }, 410);
});
