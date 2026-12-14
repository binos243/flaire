// « Déjà vu » ouvre la note (docs/ux-textes-parcours.md, section 4) : textes et verdict, sans DOM.
import { engine as E } from '../../engine/engine';
import { estVuJuste } from '../../engine/profil';

export type Issue = 'note' | 'vu' | 'annule';

/** Durée pendant laquelle la feuille montre la prévision figée avant de se fermer. */
export const DELAI_VERDICT = 2000;

export const MOTS_NOTE: { etoiles: 1 | 2 | 3 | 4; mot: string }[] = [
  { etoiles: 4, mot: 'Adoré' },
  { etoiles: 3, mot: 'Bien' },
  { etoiles: 2, mot: 'Bof' },
  { etoiles: 1, mot: 'Pas aimé' },
];

export const fr1 = (v: number): string => (Math.round(v * 10) / 10).toString().replace('.', ',');

/** Vrai si la prévision figée (sur 10) était à 1,5 point ou moins de la note donnée (en étoiles). */
export function etaitJuste(prevu: number, etoiles: number): boolean {
  const reel = E.noteFromStars(etoiles);
  return reel !== null && estVuJuste(prevu, reel);
}

/** Mot de la note donnée : « Adoré », « Bien », « Bof », « Pas aimé ». */
export const motNote = (etoiles: number): string =>
  MOTS_NOTE.find((x) => x.etoiles === etoiles)?.mot ?? '';

/** « On avait prévu 8,4 : vu juste. » quand c'est juste ; loin de la note (audit 2.6) :
    « On avait prévu 5,6. Tu as mis Bien : on ajuste. » ; sans prévision : « C'est noté. » */
export function verdict(prevu: number | null | undefined, etoiles: number): string {
  if (prevu === null || prevu === undefined) return "C'est noté.";
  if (etaitJuste(prevu, etoiles)) return `On avait prévu ${fr1(prevu)} : vu juste.`;
  const mot = motNote(etoiles);
  return mot ? `On avait prévu ${fr1(prevu)}. Tu as mis ${mot} : on ajuste.` : "C'est noté.";
}
