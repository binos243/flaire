// Parties pures de la fonction paiement (testables sous Node) : lecture de la demande, choix de l'essai, paramètres
// de la session Stripe Checkout. Aucune variable d'environnement, aucun réseau. Tests : session.test.ts.

export const JOURS_ESSAI = 7;

export type Demande = { formule: 'mensuel' | 'annuel'; essai: boolean };

// Corps : { formule?: 'mensuel' | 'annuel' (mensuel par défaut), essai?: boolean (false par défaut) }.
export function lireDemande(b: unknown): Demande | { erreur: 'requete' | 'formule' } {
  if (b === null || typeof b !== 'object' || Array.isArray(b)) return { erreur: 'requete' };
  const o = b as { formule?: unknown; essai?: unknown };
  const formule = o.formule === undefined ? 'mensuel' : o.formule;
  if (formule !== 'mensuel' && formule !== 'annuel') return { erreur: 'formule' };
  if (o.essai !== undefined && typeof o.essai !== 'boolean') return { erreur: 'requete' };
  return { formule, essai: o.essai === true };
}

// Identifiant du prix Stripe de la formule, lu dans STRIPE_PRICE_ID (« prix_mensuel » ou « prix_mensuel,prix_annuel »).
export function prixDe(formule: Demande['formule'], secret: string): string | null {
  const prix = secret.split(',').map((x) => x.trim());
  const choisi = formule === 'mensuel' ? prix[0] : prix[1];
  return choisi && /^price_[A-Za-z0-9]{1,200}$/.test(choisi) ? choisi : null;
}

// L'essai n'est accordé que s'il est demandé ET que le serveur l'autorise (paiement_droit.essai_possible : compte
// vérifié, jamais abonné, au moins 30 notes). Demandé mais refusé : erreur, plutôt qu'un paiement immédiat inattendu.
export function choisirEssai(
  demande: boolean,
  possible: unknown,
): { essai: boolean } | { erreur: 'essai_impossible' } {
  if (!demande) return { essai: false };
  return possible === true ? { essai: true } : { erreur: 'essai_impossible' };
}

export type Session = {
  prix: string;
  moi: string; // user_id Supabase
  base: string; // adresse de retour, terminée par « / »
  essai: boolean;
  client?: string | null; // client Stripe déjà connu (cus_…)
  email?: string | null;
};

export function parametresCheckout(s: Session): URLSearchParams {
  const f = new URLSearchParams({
    mode: 'subscription',
    'line_items[0][price]': s.prix,
    'line_items[0][quantity]': '1',
    client_reference_id: s.moi,
    'metadata[user_id]': s.moi,
    'subscription_data[metadata][user_id]': s.moi,
    success_url: `${s.base}?flairplus=merci`,
    cancel_url: `${s.base}?flairplus=annule`,
    locale: 'fr',
  });
  // La carte est demandée dès l'essai (réglage par défaut de Checkout en mode abonnement) : le prélèvement commence
  // à la fin des 7 jours, sauf annulation avant.
  if (s.essai) f.set('subscription_data[trial_period_days]', String(JOURS_ESSAI));
  if (s.client && /^cus_[A-Za-z0-9]{1,200}$/.test(s.client))
    f.set('customer', s.client); // même client Stripe qu'avant
  else if (s.email) f.set('customer_email', s.email); // pré-rempli dans la page de paiement
  return f;
}
