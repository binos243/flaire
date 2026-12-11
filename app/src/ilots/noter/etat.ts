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

const CLE = 'noter_etat';
const CLE_SERIES = 'noter_series_faites';

function charger(): Etat {
  const s = lire<Partial<Etat> | null>(CLE, null);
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

export function maj(partiel: Partial<Etat>): void {
  const n = { ...etat.get(), ...partiel };
  etat.set(n);
  ecrire(CLE, { phase: n.phase, serie: n.serie, apres: n.apres, mesuree: n.mesuree });
  serieNoter.set(
    n.serie && n.phase === 'serie'
      ? { ids: n.serie.titres.map((t) => t.id), index: n.serie.index, debut: n.serie.debut }
      : null,
  );
}

export function seriesFaites(): number {
  return lire<number>(CLE_SERIES, 0);
}

export function compterSerieFaite(): void {
  ecrire(CLE_SERIES, seriesFaites() + 1);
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
