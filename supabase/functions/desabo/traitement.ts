// Désinscription de l'e-mail de la semaine (sans connexion). Logique pure : la base est injectée (tests sans réseau).
// GET  ?t=jeton : ne change rien, montre un bouton « Me désabonner » (POST action=page).
// POST ?t=jeton sans corps (ou « List-Unsubscribe=One-Click », RFC 8058) : désinscrit, répond 200.
// POST ?t=jeton avec « action=page » : désinscrit et montre la page « C'est fait ». Pas de réabonnement par lien (jeton permanent) : Profil.
// Même réponse que le compte existe ou non : seule la signature compte ; jamais de 404 ni de message qui distingue.
import { lireJeton } from './jeton.ts';
import { enTetes, page } from './page.ts';

export interface Reponse {
  ok: boolean;
  prenom: string;
}
export interface Deps {
  desabo(uid: string, sig: string): Promise<Reponse>;
  reabo(uid: string, sig: string): Promise<Reponse>;
  urlApp: string;
  nonce(): string;
}

const INVALIDE: Reponse = { ok: false, prenom: '' };

export async function traiter(req: Request, d: Deps): Promise<Response> {
  const url = new URL(req.url);
  const jeton = lireJeton(url.searchParams.get('t'));
  const t = url.searchParams.get('t') || '';

  const html = (etat: 'confirmer' | 'desabo' | 'invalide', prenom = ''): Response => {
    const nonce = d.nonce();
    return new Response(page(etat, { prenom, jeton: t, urlApp: d.urlApp, nonce }), { status: 200, headers: enTetes(nonce) });
  };
  const sûr = async (f: Promise<Reponse>): Promise<Reponse> => {
    try {
      return await f;
    } catch {
      return INVALIDE; // clé absente ou base injoignable : même page que pour un lien périmé
    }
  };

  if (req.method === 'GET' || req.method === 'HEAD') {
    // Un GET ne change rien (les antivirus de messagerie ouvrent les liens d'avance) : bouton de confirmation seulement.
    return jeton ? html('confirmer') : html('invalide');
  }
  if (req.method === 'POST') {
    const corps = (await req.text().catch(() => '')).slice(0, 1024);
    const page = new URLSearchParams(corps).get('action') === 'page';
    if (!jeton) return page ? html('invalide') : new Response('ok', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
    const r = await sûr(d.desabo(jeton.uid, jeton.sig));
    if (page) return r.ok ? html('desabo', r.prenom) : html('invalide');
    return new Response('ok', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
  return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, POST' } });
}
