// Question du lendemain (lot 3, F1) : quel titre interroger, et la ligne « prévu contre réel ». Fonctions sans écran.
import type { Title } from '../../engine/engine';
import { fr1 } from '../pourtoi/logique';
import { etaitJuste, motNote } from '../vu/logique';

export const SIX_HEURES = 6 * 3600 * 1000;
export const TROIS_JOURS = 3 * 864e5;
/** Une question fermée sans réponse revient deux fois au plus : trois affichages en tout. */
export const AFFICHAGES_MAX = 3;

/** Mémoire locale par titre : jusqu'à quand on attend (« Pas encore fini ») et combien de fois la question a été fermée. */
export type Suivi = Record<string, { jusqua?: number; fermees?: number }>;

/** Le plus ancien « Je regarde » d'au moins 6 h, hors titres repoussés ou déjà fermés trois fois. Une seule question. */
export function choisirQuestion(titres: Title[], maintenant: number, suivi: Suivi): Title | null {
  const l = titres
    .filter((t) => {
      if (t.statut !== 'je_regarde') return false;
      const quand = +(t.jeRegardeLe as number);
      if (!(quand > 0) || maintenant - quand < SIX_HEURES) return false;
      const s = suivi[t.id];
      if (s?.jusqua && s.jusqua > maintenant) return false;
      return (s?.fermees ?? 0) < AFFICHAGES_MAX;
    })
    .sort((a, b) => +(a.jeRegardeLe as number) - +(b.jeRegardeLe as number));
  return l[0] ?? null;
}

/** Titre court : 17 signes au plus (docs/lot3-textes.md, 2). */
export function titreDeQuestion(
  titre: string | undefined,
  prenomPartenaire?: string | null,
): {
  titre: string;
  sous: string | null;
} {
  if (prenomPartenaire) {
    return { titre: `Tu l'as regardé avec ${prenomPartenaire}. Et toi ?`, sous: titre ?? null };
  }
  if (titre && titre.length <= 17) return { titre: `Alors, ${titre} ?`, sous: null };
  return { titre: "Alors, il t'a plu ?", sous: titre ?? null };
}

/** Ligne « prévu contre réel » : vu juste pour Adoré (4) ou Bien (3) ; rien du tout sinon. */
export function ligneJuste(
  prevu: number | null | undefined,
  etoiles: number,
): {
  ligne: string;
  aide: string | null;
} | null {
  if (typeof prevu !== 'number' || !Number.isFinite(prevu)) return null;
  if (etoiles >= 3 && etaitJuste(prevu, etoiles))
    return { ligne: `On avait prévu ${fr1(prevu)}. Vu juste.`, aide: null };
  // prévision loin de la note : on le dit, et on ajuste (audit 2.6)
  const mot = motNote(etoiles);
  return mot
    ? { ligne: `On avait prévu ${fr1(prevu)}. Tu as mis ${mot} : on ajuste.`, aide: null }
    : null;
}
