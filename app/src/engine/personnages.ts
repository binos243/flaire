/* Seriiz, archétype : un « titre parfait » (avec son acteur principal) pour chacun des 12 archétypes.
   Correspondance fixe (traits dominants -> archétype -> personnage + titre), vérifiée par tests/personnages.test.ts.
   Le titre est un identifiant de la bibliothèque commune (affiche TMDB) : aucune autre image n'est utilisée.
   Personnages et titres sont contemporains et très connus. Aucun extrait, aucune image de film. */
import type { CleArchetype } from './profil';

export interface Perso {
  /** L'acteur ou l'actrice principal du titre parfait : « Benedict Cumberbatch ». */
  acteur: string;
  /** Identifiant (bibliothèque commune) du titre parfait pour ce profil. */
  titre: string;
  /** Pourquoi ce titre : un compliment court, en « tu ». */
  pourquoi: string;
}

export const PERSONNAGES: Readonly<Record<CleArchetype, Perso>> = {
  detective: {
    acteur: 'Benedict Cumberbatch',
    titre: 'sherlock-2010',
    pourquoi: 'Tu ne laisses rien t’échapper : ce titre est fait pour ton œil.',
  },
  stratege: {
    acteur: 'Cillian Murphy',
    titre: 'peaky-blinders-2013',
    pourquoi: 'Tu as toujours un coup d’avance : ici, tout est affaire de stratégie.',
  },
  nerfs: {
    acteur: 'Richard Gadd',
    titre: 'baby-reindeer-2024',
    pourquoi: 'Tu aimes qu’une histoire te tienne en haleine : celle-ci ne te lâche pas.',
  },
  bonne_humeur: {
    acteur: 'Omar Sy',
    titre: 'intouchables-2011',
    pourquoi: 'Tu as le sens de la bonne humeur : ce titre fait du bien.',
  },
  reveur: {
    acteur: 'Jenna Ortega',
    titre: 'wednesday-2022',
    pourquoi: 'Tu as de l’imagination à revendre : ici, elle se sent chez elle.',
  },
  spectacle: {
    acteur: 'Keanu Reeves',
    titre: 'the-matrix-1999',
    pourquoi: 'Tu vois grand : ce titre mérite le plus grand écran.',
  },
  ironique: {
    acteur: 'Song Kang-ho',
    titre: 'parasite-2019',
    pourquoi: 'Tu as l’esprit vif et l’œil qui pique : ce titre te ressemble.',
  },
  affaires: {
    acteur: 'Joe Mantegna',
    titre: 'criminal-minds-2005',
    pourquoi: 'Tu aimes comprendre : une enquête, un déclic, et tout s’éclaire.',
  },
  rythme: {
    acteur: 'Álvaro Morte',
    titre: 'money-heist-2017',
    pourquoi: 'Tu aimes quand ça va vite : celui-ci ne te laisse pas souffler.',
  },
  chutes: {
    acteur: 'Leonardo DiCaprio',
    titre: 'shutter-island-2010',
    pourquoi: 'Tu aimes qu’on te surprenne : la fin de celui-ci te cueille.',
  },
  aller_au_bout: {
    acteur: 'Louis Hofmann',
    titre: 'dark-2017',
    pourquoi: 'Tu vas toujours jusqu’au bout : celui-ci te le rend bien.',
  },
  curieux: {
    acteur: 'Leonardo DiCaprio',
    titre: 'inception-2010',
    pourquoi: 'Tu es curieux de tout : ce titre te donne envie de tout comprendre.',
  },
};

export const persoDe = (cle: CleArchetype): Perso => PERSONNAGES[cle];
