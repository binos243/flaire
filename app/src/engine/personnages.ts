/* Seriiz, archétype : un personnage connu et un « titre parfait » pour chacun des 12 archétypes.
   Correspondance fixe (traits dominants -> archétype -> personnage + titre), vérifiée par tests/personnages.test.ts.
   Le titre est un identifiant de la bibliothèque commune (affiche TMDB) : aucune autre image n'est utilisée.
   Personnages et titres sont contemporains et très connus. Aucun extrait, aucune image de film. */
import type { CleArchetype } from './profil';

export interface Perso {
  /** Le personnage : « Sherlock Holmes ». */
  perso: string;
  /** Où on le voit : « dans Sherlock ». */
  dans: string;
  /** Identifiant (bibliothèque commune) du titre parfait pour ce profil. */
  titre: string;
  /** Pourquoi ce personnage : une phrase courte, en « tu ». */
  pourquoi: string;
}

export const PERSONNAGES: Readonly<Record<CleArchetype, Perso>> = {
  detective: {
    perso: 'Sherlock Holmes',
    dans: 'dans Sherlock',
    titre: 'sherlock-2010',
    pourquoi: 'Comme lui, tu veux trouver la clé avant tout le monde.',
  },
  stratege: {
    perso: 'Tyrion Lannister',
    dans: 'dans Game of Thrones',
    titre: 'peaky-blinders-2013',
    pourquoi: 'Comme lui, tu aimes voir le plus malin gagner.',
  },
  nerfs: {
    perso: 'Joe Goldberg',
    dans: 'dans You',
    titre: 'baby-reindeer-2024',
    pourquoi: 'Comme lui, tu aimes quand ça devient obsédant.',
  },
  bonne_humeur: {
    perso: 'Phil Dunphy',
    dans: 'dans Modern Family',
    titre: 'intouchables-2011',
    pourquoi: 'Comme lui, tu veux rire de bon cœur.',
  },
  reveur: {
    perso: 'Eleven',
    dans: 'dans Stranger Things',
    titre: 'wednesday-2022',
    pourquoi: 'Comme elle, tu aimes ce qui est étrange et un peu magique.',
  },
  spectacle: {
    perso: 'Jake Sully',
    dans: 'dans Avatar',
    titre: 'the-matrix-1999',
    pourquoi: 'Comme lui, tu veux de la grande aventure sur grand écran.',
  },
  ironique: {
    perso: 'Sheldon Cooper',
    dans: 'dans The Big Bang Theory',
    titre: 'parasite-2019',
    pourquoi: 'Comme lui, tu as l’œil qui pique et l’esprit vif.',
  },
  affaires: {
    perso: 'Patrick Jane',
    dans: 'dans The Mentalist',
    titre: 'criminal-minds-2005',
    pourquoi: 'Comme lui, tu aimes une affaire résolue à chaque épisode.',
  },
  rythme: {
    perso: 'Seong Gi-hun',
    dans: 'dans Squid Game',
    titre: 'money-heist-2017',
    pourquoi: 'Comme lui, tu veux que ça n’arrête jamais de rebondir.',
  },
  chutes: {
    perso: 'Amy Dunne',
    dans: 'dans Gone Girl',
    titre: 'shutter-island-2010',
    pourquoi: 'Comme elle, tu aimes les histoires qui finissent là où on ne l’attend pas.',
  },
  aller_au_bout: {
    perso: 'Beth Harmon',
    dans: 'dans The Queen’s Gambit',
    titre: 'dark-2017',
    pourquoi: 'Comme elle, tu vas jusqu’au bout, et tu veux une vraie fin.',
  },
  curieux: {
    perso: 'Amélie Poulain',
    dans: 'dans Amélie',
    titre: 'inception-2010',
    pourquoi: 'Comme elle, tu es curieux de tout, sans étiquette.',
  },
};

export const persoDe = (cle: CleArchetype): Perso => PERSONNAGES[cle];
