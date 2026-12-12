// Flair+ : appels au serveur par le client existant (clé publique seulement), états partagés et mesure.
// Les événements `flairplus_essai`, `achat` et `desabonnement` sont écrits par le serveur : jamais envoyés d'ici.

import { abonnement, relire } from '../abonnement';
import { mesure } from '../actions';
import { boite } from '../store';
import { type CodePaiement, codeErreur, type Formule, urlSure } from './logique';

interface ClientFonctions {
  functions?: {
    invoke(
      nom: string,
      o: { body: Record<string, unknown> },
    ): PromiseLike<{ data: unknown; error: unknown }>;
  };
  rpc(n: string, a?: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }>;
}
function client(): ClientFonctions | null {
  const w = window as unknown as { Flair?: { cloud?: { client?: ClientFonctions } } };
  return w.Flair?.cloud?.client ?? null;
}

export type Resultat = { ok: true; url: string } | { ok: false; code: CodePaiement };

async function lireErreur(error: unknown): Promise<{ statut: number | null; code: string | null }> {
  const ctx = (error as { context?: Response } | null)?.context;
  if (!ctx || typeof ctx.status !== 'number') return { statut: null, code: null };
  let code: string | null = null;
  try {
    const j = (await ctx.clone().json()) as { error?: unknown };
    code = typeof j.error === 'string' ? j.error : null;
  } catch {
    /* corps vide */
  }
  return { statut: ctx.status, code };
}

async function appeler(nom: string, body: Record<string, unknown>): Promise<Resultat> {
  const c = client();
  if (!c?.functions) return { ok: false, code: 'reseau' };
  try {
    const r = await c.functions.invoke(nom, { body });
    if (r.error) {
      const e = await lireErreur(r.error);
      return { ok: false, code: codeErreur(e.statut, e.code) };
    }
    const url = urlSure((r.data as { url?: unknown } | null)?.url, location.origin);
    return url ? { ok: true, url } : { ok: false, code: 'ouverture' };
  } catch {
    return { ok: false, code: 'reseau' };
  }
}

/** Ouvre la page de paiement. `essai` : l'essai de 7 jours, seulement si le serveur dit qu'il est possible. */
export function demanderPaiement(formule: Formule, essai: boolean): Promise<Resultat> {
  return appeler('paiement', essai ? { formule, essai: true } : { formule });
}

export function demanderPortail(): Promise<Resultat> {
  return appeler('portail', {});
}

/** Départ vers la page de paiement ou du portail. */
export function aller(url: string): void {
  location.assign(url);
}

// ---- Message court et feuille d'une fonction : une seule surcouche pour tout Flair+ ----
export type Fonction = 'filtres' | 'avatar' | 'statistiques';
export const feuille = boite<{ fonction: Fonction } | null>(null);
export const message = boite<{ texte: string; id: number } | null>(null);
let compteur = 0;
let minuteur: number | undefined;
export function dire(texte: string, ms = 5000): void {
  window.clearTimeout(minuteur);
  message.set({ texte, id: ++compteur });
  minuteur = window.setTimeout(() => message.set(null), ms);
}

export function ouvrirFeuille(fonction: Fonction): void {
  feuille.set({ fonction });
}

/** D'où la personne arrive sur la page Flair+ : lu par la page, qui envoie `flairplus_page` une fois par visite. */
export const origineOuverture: { depuis: string | null; fonction?: Fonction } = { depuis: null };

/** Ouvre la page Flair+ (route #flairplus). */
export function ouvrirPage(depuis: string, fonction?: Fonction): void {
  origineOuverture.depuis = depuis;
  origineOuverture.fonction = fonction;
  feuille.set(null);
  location.hash = '#flairplus';
}

/** « Gérer mon abonnement » : portail Stripe. Renvoie un message d'erreur, ou null si la page s'ouvre. */
export async function gerer(depuis: string, dit: (t: string) => void = dire): Promise<boolean> {
  mesure('gerer_abonnement', { depuis });
  dit('On ouvre ta page d’abonnement.');
  const r = await demanderPortail();
  if (r.ok) {
    aller(r.url);
    return true;
  }
  dit(
    r.code === 'reseau'
      ? 'Pas de connexion. Réessaie dans un instant.'
      : "Ça n'a pas marché. Réessaie dans quelques minutes.",
  );
  return false;
}

/** Relit l'état toutes les 2 s pendant 20 s (retour de paiement) ; s'arrête dès que Flair+ est actif. */
export function attendreActivation(
  surChange: (actif: boolean, fini: boolean) => void,
  intervalleMs = 2000,
  dureeMs = 20000,
): () => void {
  let annule = false;
  const debut = Date.now();
  const tour = async () => {
    if (annule) return;
    const e = await relire();
    if (annule) return;
    const fini = e.abonne || Date.now() - debut >= dureeMs;
    surChange(e.abonne, fini);
    if (!fini) setTimeout(tour, intervalleMs);
  };
  void tour();
  return () => {
    annule = true;
  };
}

export { abonnement };
