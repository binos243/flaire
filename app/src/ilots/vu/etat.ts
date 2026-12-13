// Feuille « Déjà vu » : l'état vit hors du composant ; la promesse de `vuNoter` est réglée à la fermeture.
import { actions, type Titre } from '../actions';
import { boite } from '../store';
import type { Issue } from './logique';

export interface FeuilleVuEtat {
  titre: Titre;
  origine: string;
  fin: (i: Issue) => void;
}

export const feuilleVu = boite<FeuilleVuEtat | null>(null);

/** Point d'entrée unique : ouvre la feuille et rend `'note'`, `'vu'` ou `'annule'`. */
export function vuNoter(id: string, origine: string): Promise<Issue> {
  const a = actions();
  const titre = a?.titre?.(id) ?? null;
  if (!a || !titre) return Promise.resolve('annule');
  // Une seule feuille à la fois : la précédente est annulée.
  feuilleVu.get()?.fin('annule');
  return new Promise<Issue>((resolve) => {
    feuilleVu.set({
      titre,
      origine,
      fin: (i) => {
        if (feuilleVu.get()?.titre.id === titre.id) feuilleVu.set(null);
        resolve(i);
      },
    });
  });
}
