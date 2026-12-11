// Annulation de l'abonnement Stripe avant la suppression d'un compte (lot 3), sans SDK : fetch.
// Module pur (testable sous Node) : la ligne d'abonnement, la clé et fetch sont passés en paramètres. Tests : abonnement.test.ts.
// Issues :
//   sans_cle     : STRIPE_SECRET_KEY absente, rien n'est tenté (comportement d'avant le lot 3) ;
//   aucun        : pas d'abonnement Stripe connu (ni ligne, ni abonnement_ext, ou autre fournisseur) ;
//   annule       : Stripe a annulé l'abonnement (DELETE /v1/subscriptions/{id}, annulation immédiate) ;
//   deja_termine : l'annulation a été refusée, mais Stripe confirme que l'abonnement est déjà annulé, expiré ou inconnu
//                  (par exemple un abonnement du mode test lu avec la clé du mode réel) ;
//   echec        : Stripe injoignable ou abonnement toujours en cours : le compte ne doit PAS être supprimé.

export type LigneAbonnement =
  | { fournisseur?: string | null; abonnement_ext?: string | null }
  | null
  | undefined;
export type Issue = 'sans_cle' | 'aucun' | 'annule' | 'deja_termine' | 'echec';
type Fetch = (
  url: string,
  init?: { method?: string; headers?: Record<string, string> },
) => Promise<Response>;

const STRIPE = 'https://api.stripe.com/v1/subscriptions/';

export async function annulerChezStripe(
  ligne: LigneAbonnement,
  cle: string,
  f: Fetch = fetch,
): Promise<{ issue: Issue; detail?: string }> {
  if (!cle) return { issue: 'sans_cle' };
  const id = ligne?.fournisseur === 'stripe' ? ligne.abonnement_ext : null;
  if (!id) return { issue: 'aucun' };
  const url = STRIPE + encodeURIComponent(id);
  const headers = { Authorization: `Bearer ${cle}` };
  try {
    const r = await f(url, { method: 'DELETE', headers });
    await r.body?.cancel().catch(() => {}); // corps inutile : seul le statut compte
    if (r.ok) return { issue: 'annule' };
    // Refus : déjà annulé ? Stripe le dit en relisant l'abonnement (404 = inconnu de ce compte Stripe).
    const g = await f(url, { method: 'GET', headers });
    if (g.status === 404) return { issue: 'deja_termine' };
    const s = (await g.json().catch(() => ({}))) as { status?: unknown };
    if (g.ok && (s.status === 'canceled' || s.status === 'incomplete_expired'))
      return { issue: 'deja_termine' };
    return {
      issue: 'echec',
      detail:
        `delete ${r.status}, get ${g.status} ${typeof s.status === 'string' ? s.status : ''}`.trim(),
    };
  } catch (e) {
    return { issue: 'echec', detail: String((e as Error)?.message || e) };
  }
}
