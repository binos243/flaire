// Chacun balaie : choix des 20 titres d'un tour et état gardé sur l'appareil (sans serveur : seules les réponses « envie »
// sont lues par l'autre, côté serveur).
import type { Model, Title } from '../../engine/engine';
import { type Carte, pagePourToi, prochains } from '../../engine/pourtoi';
import { contexte, lireDonnees } from '../pourtoi/logique';
import { ecrire, lire } from '../store';

export const TOUR = 20;
export const SEUIL = 6.5;
export type Reponse = 'envie' | 'pas_envie' | 'deja_vu';

export interface Tour {
  ids: string[];
  /** Titre par identifiant : le tour survit à un rechargement. */
  reponses: Record<string, Reponse>;
}

/** Les titres dont la note prévue est d'au moins 6,5 pour les deux, hors vus par l'un ou l'autre et hors Pas pour moi. */
export function choisirTour(
  titres: Title[],
  partenaireTitres: Title[],
  model: Model,
  partenaire: Model,
  dejaRepondus: Set<string>,
): Carte[] {
  const vusParLAutre = new Set(
    partenaireTitres
      .filter((t) =>
        ['deja_vu', 'vu', 'pas_pour_moi', 'refuse', 'abandon'].includes(String(t.statut)),
      )
      .map((t) => t.id),
  );
  const d = lireDonnees();
  const ctx = contexte(
    { ...d, titres, partenaire },
    model,
    { aDeux: true },
    { exclure: [...dejaRepondus] },
  );
  const vus = new Set<string>();
  const out: Carte[] = [];
  for (const c of [...pagePourToi(ctx).carrousel, ...prochains(ctx, 80)]) {
    if (vus.has(c.id) || vusParLAutre.has(c.id) || dejaRepondus.has(c.id)) continue;
    vus.add(c.id);
    if (c.m >= SEUIL) out.push(c);
  }
  return out.slice(0, TOUR);
}

const cle = (uid: string) => `balayage:${uid}`;
export const lireTour = (uid: string): Tour | null => lire<Tour | null>(cle(uid), null);
export const garderTour = (uid: string, t: Tour | null): void => ecrire(cle(uid), t);
export const tourFini = (t: Tour): boolean => t.ids.every((id) => t.reponses[id]);
export const nbRepondus = (t: Tour): number => t.ids.filter((id) => t.reponses[id]).length;
