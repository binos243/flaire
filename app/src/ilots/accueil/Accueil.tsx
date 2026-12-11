// Accueil sans compte : de l'arrivée au compte gardé (docs/lot2-plan.md, section 1).
// L'état vit dans store.ts (clé flair2_accueil) : un rechargement ramène au même écran, aux mêmes réponses.
import { useEffect } from 'preact/hooks';
import { useEtat } from './commun';
import { initialiser } from './entree';
import { Grille } from './Grille';
import { Revelation } from './Revelation';
import { repartir } from './store';
import './accueil.css';

interface Props {
  redo?: string;
}

export function Accueil({ redo }: Props) {
  const e = useEtat();
  const refaire = redo === '1';
  useEffect(() => {
    initialiser();
    const w = window as unknown as {
      Flair?: { data?: { state?: { compte?: { etat?: string } } } };
    };
    // une personne revient après « Refaire le questionnaire » ou après la fin d'un accueil : page neuve
    const etat = w.Flair?.data?.state?.compte?.etat;
    if (
      (refaire && (!e.redo || e.etape === 'fini')) ||
      (etat === 'deconnecte' && e.etape === 'fini')
    )
      repartir(refaire);
    // biome-ignore lint/correctness/useExhaustiveDependencies: au montage seulement
  }, []);
  return e.etape === 'revelation' ? <Revelation /> : <Grille redo={e.redo} />;
}
