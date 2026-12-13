// État du parcours Noter : hors du composant (survit aux re-rendus de l'ancien code) et gardé sur l'appareil
// pour reprendre après un départ en cours de série. La position vit aussi dans `serieNoter` (store.ts).
import type { Resume } from '../actions';
import { boite, ecrire, lire, serieNoter } from '../store';
import type { Serie } from './logique';

export type Phase = 'accueil' | 'serie' | 'recompense';

export interface Etat {
  phase: Phase;
  serie: Serie | null;
  apres: Resume | null;
  /** `debut` de la série dont l'événement `serie_notee` est parti (une seule fois par série). */
  mesuree: number | null;
  /** Vrai tant qu'une série relue depuis l'appareil n'a pas reçu de réponse : affiche « On reprend à… ». */
  restaure: boolean;
}

// Clés liées au compte (revue de sécurité du lot 1) : sur un appareil partagé, un compte ne voit jamais la série d'un autre.
function uid(): string {
  const w = window as unknown as {
    Flair?: { data?: { state?: { compte?: { userId?: string | null } } } };
  };
  return w.Flair?.data?.state?.compte?.userId || 'anonyme';
}
const CLE = (): string => `noter_etat:${uid()}`;
const CLE_SERIES = (): string => `noter_series_faites:${uid()}`;

function charger(): Etat {
  const s = lire<Partial<Etat> | null>(CLE(), null);
  const base: Etat = { phase: 'accueil', serie: null, apres: null, mesuree: null, restaure: false };
  // Une récompense déjà vue n'est pas rejouée après un rechargement : retour à l'accueil.
  if (!s?.serie || !Array.isArray(s.serie.titres) || s.phase !== 'serie') return base;
  return {
    phase: 'serie',
    serie: s.serie,
    apres: null,
    mesuree: s.mesuree ?? null,
    restaure: s.serie.index > 0,
  };
}

export const etat = boite<Etat>(charger());
let chargePour = uid();

/** Relit l'état si le compte connecté a changé depuis le dernier chargement (appelé au montage de l'îlot Noter). */
export function assurerCompte(): void {
  const u = uid();
  if (u === chargePour) return;
  chargePour = u;
  etat.set(charger());
}

/** Déconnexion : l'état en mémoire est vidé (les clés locales sont effacées par l'ancien code). */
export function reinitialiserNoter(): void {
  etat.set({ phase: 'accueil', serie: null, apres: null, mesuree: null, restaure: false });
  serieNoter.set(null);
  chargePour = uid();
}

export function maj(partiel: Partial<Etat>): void {
  const n = { ...etat.get(), ...partiel };
  etat.set(n);
  ecrire(CLE(), { phase: n.phase, serie: n.serie, apres: n.apres, mesuree: n.mesuree });
  serieNoter.set(
    n.serie && n.phase === 'serie'
      ? { ids: n.serie.titres.map((t) => t.id), index: n.serie.index, debut: n.serie.debut }
      : null,
  );
}

export function seriesFaites(): number {
  return lire<number>(CLE_SERIES(), 0);
}

export function compterSerieFaite(): void {
  ecrire(CLE_SERIES(), seriesFaites() + 1);
}

serieNoter.set(
  etat.get().serie && etat.get().phase === 'serie'
    ? {
        ids: (etat.get().serie as Serie).titres.map((t) => t.id),
        index: (etat.get().serie as Serie).index,
        debut: (etat.get().serie as Serie).debut,
      }
    : null,
);

/** Vrai si le compte courant est anonyme (pas d'e-mail confirmé) : lu à chaque appel, jamais gardé. */
export function estAnonyme(): boolean {
  const w = window as unknown as {
    Flair?: { data?: { state?: { compte?: { anonyme?: boolean } } } };
  };
  return w.Flair?.data?.state?.compte?.anonyme === true;
}

/** Ouvre le formulaire e-mail (« Garde tes résultats ») ; sinon le Profil, où il se trouve aussi. */
export function demanderEmail(raison: string): void {
  const w = window as unknown as {
    Flair?: { actions?: { garder?: (raison: string) => void } };
  };
  const g = w.Flair?.actions?.garder;
  if (typeof g === 'function') g(raison);
  else location.hash = '#profil';
}
