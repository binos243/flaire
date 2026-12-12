// État de l'abonnement et des interrupteurs (lot 3, F0) : lu au démarrage, au retour au premier plan et sur `?flairplus=`.
// Faux au moindre doute : tant que rien n'est lu, Flair+ reste fermé.
import { boite } from './store';

export interface EtatAbonnement {
  /** Vrai une fois la première lecture terminée (réussie ou non). */
  charge: boolean;
  /** Interrupteurs reglages_app. */
  flairplusActif: boolean;
  pubActive: boolean;
  sponsoriseActif: boolean;
  /** Vrai si `mon_flairplus()` dit que l'abonnement est actif. */
  abonne: boolean;
  /** Réponse brute de `mon_flairplus()` (forme fixée par le serveur), ou null. */
  brut: Record<string, unknown> | null;
}

const VIDE: EtatAbonnement = {
  charge: false,
  flairplusActif: false,
  pubActive: false,
  sponsoriseActif: false,
  abonne: false,
  brut: null,
};

export const abonnement = boite<EtatAbonnement>(VIDE);

interface Client {
  from(t: string): { select(c: string): PromiseLike<{ data: unknown; error: unknown }> };
  rpc(n: string): PromiseLike<{ data: unknown; error: unknown }>;
}
function client(): Client | null {
  const w = window as unknown as { Flair?: { cloud?: { client?: Client } } };
  return w.Flair?.cloud?.client ?? null;
}

let enCours: Promise<EtatAbonnement> | null = null;

/** Relit `mon_flairplus()` et les 3 interrupteurs. Ne lève jamais. */
export function relire(): Promise<EtatAbonnement> {
  if (enCours) return enCours;
  enCours = (async () => {
    const c = client();
    let suivant: EtatAbonnement = { ...VIDE, charge: true };
    if (c) {
      try {
        const r = await c.from('reglages_app').select('cle,valeur');
        if (!r.error && Array.isArray(r.data)) {
          const on = (k: string) =>
            (r.data as { cle: string; valeur: unknown }[]).some(
              (l) => l.cle === k && l.valeur === true,
            );
          suivant = {
            ...suivant,
            flairplusActif: on('flairplus_actif'),
            pubActive: on('pub_active'),
            sponsoriseActif: on('sponsorise_actif'),
          };
        }
      } catch {
        /* faux au moindre doute */
      }
      try {
        const r = await c.rpc('mon_flairplus');
        if (!r.error && r.data && typeof r.data === 'object') {
          const brut = r.data as Record<string, unknown>;
          suivant = { ...suivant, brut, abonne: brut.actif === true };
        }
      } catch {
        /* la fonction n'existe pas encore : pas abonné */
      }
    }
    const avant = abonnement.get();
    abonnement.set(suivant);
    if (
      !avant.charge ||
      avant.abonne !== suivant.abonne ||
      avant.flairplusActif !== suivant.flairplusActif
    )
      window.dispatchEvent(new CustomEvent('flair:abonnement'));
    return suivant;
  })().finally(() => {
    enCours = null;
  });
  return enCours;
}

/** Vrai tant que la première lecture de `mon_flairplus()` et des interrupteurs n'est pas terminée. */
export function abonnementEnAttente(): boolean {
  return !abonnement.get().charge;
}

/** La route #flairplus est ouverte : interrupteur allumé ou personne abonnée. */
export function flairplusOuvert(): boolean {
  const e = abonnement.get();
  return e.flairplusActif || e.abonne;
}

/** Vrai si l'adresse porte `?flairplus=` (retour de paiement), dans la recherche ou après le #. */
export function retourPaiement(): string | null {
  const h = location.hash.includes('?') ? location.hash.slice(location.hash.indexOf('?')) : '';
  return (
    new URLSearchParams(location.search).get('flairplus') ?? new URLSearchParams(h).get('flairplus')
  );
}

let demarre = false;
export function demarrer(): void {
  if (demarre) return;
  demarre = true;
  const lire = () => void relire();
  // La session peut arriver après le premier rendu : une lecture tout de suite, une autre peu après.
  lire();
  setTimeout(lire, 2500);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') lire();
  });
  window.addEventListener('hashchange', () => {
    if (retourPaiement() !== null) lire();
  });
  if (retourPaiement() !== null) lire();
}

export function reinitialiserAbonnement(): void {
  abonnement.set(VIDE);
}
