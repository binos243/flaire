import { boite } from '../store';
import type { TitreEnvoye } from './serveur';

/** Feuilles ouvertes depuis une fiche de titre (rendues par les îlots fixes, hors de la fiche). */
export const feuilleEnvoi = boite<TitreEnvoye | null>(null);
export const feuilleGroupe = boite<TitreEnvoye | null>(null);
/** Feuille « Ta carte » (modèle de départ). */
export const feuilleCarte = boite<'adn' | 'compare' | 'couple' | null>(null);
/** Un nouveau calcul de l'archétype ou une amitié : les listes se relisent. */
export const versionSocial = boite<number>(0);
export const toucherSocial = (): void => versionSocial.set(versionSocial.get() + 1);

/** Choix Couple / Amis / Groupes de l'onglet Ensemble. */
export type Segment = 'couple' | 'amis' | 'groupes';
export const segment = boite<Segment>('couple');

/** Écran d'import ouvert (carte de Pour toi, ligne du Profil). */
export const importOuvert = boite<boolean>(false);
