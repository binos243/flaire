// Offre d'essai de 7 jours à 30 notes (et une relance à 60), à la place de la bannière pub sur l'écran de récompense.
// Aucune offre avant 30 notes ; seulement si l'interrupteur est allumé et que le serveur dit que l'essai est possible.
import { useState } from 'preact/hooks';
import { mesure } from '../actions';
import { ecrire, idCompte, lire } from '../store';
import { installerSurcouche, useAbonnement } from './commun';
import { type Palier, palierOffre } from './logique';
import { aller, demanderPaiement, dire } from './serveur';
import './flairplus.css';

installerSurcouche();

const cleOffre = (): string => `offre_essai:${idCompte() ?? 'anonyme'}`;
/** Paliers déjà montrés à cette personne (une fois chacun). */
function dejaMontres(): number[] {
  return lire<number[]>(cleOffre(), []);
}

/** Vrai si l'offre doit remplacer la bannière : palier franchi, essai possible, palier pas encore montré. */
export function offreAFaire(
  avant: number | null,
  apres: number | null,
  essaiPossible: boolean,
): Palier | null {
  if (avant === null || apres === null || !essaiPossible) return null;
  const p = palierOffre(avant, apres);
  return p && !dejaMontres().includes(p) ? p : null;
}

export function OffreEssai({ palier }: { palier: Palier }) {
  const { etat } = useAbonnement();
  const [visible, setVisible] = useState(true);
  const [occupe, setOccupe] = useState(false);
  if (!visible || !etat.flairplusActif) return null;
  // Un palier n'est plus proposé dès que la personne a répondu (essayer ou plus tard).
  const marquer = () => {
    if (!dejaMontres().includes(palier)) ecrire(cleOffre(), [...dejaMontres(), palier]);
  };
  async function essayer() {
    if (occupe) return;
    marquer();
    setOccupe(true);
    mesure('achat_ouvert', { formule: 'annuel', depuis: `offre_${palier}` });
    dire('On ouvre la page de paiement.');
    const r = await demanderPaiement('annuel', true);
    if (r.ok) return aller(r.url);
    setOccupe(false);
    dire(
      r.code === 'reseau'
        ? 'Pas de connexion. Réessaie dans un instant.'
        : r.code === 'essai_impossible'
          ? "L'essai n'est pas possible pour ce compte. Tu peux choisir une formule."
          : "Ça n'a pas marché. Réessaie dans quelques minutes.",
    );
  }
  return (
    <section class="fp-offre" aria-labelledby="fp-offre-t" data-fp="offre">
      <h2 id="fp-offre-t">{palier === 30 ? 'Tu as noté 30 titres' : 'Tu as noté 60 titres'}</h2>
      <p>
        {palier === 30
          ? 'Pour te remercier : 7 jours de Seriiz+, sans carte.'
          : 'Tes 7 jours de Seriiz+ t’attendent toujours.'}
      </p>
      <button
        type="button"
        class="fp-btn fp-btn-p"
        data-fp="offre-essai"
        disabled={occupe}
        onClick={essayer}
      >
        Essayer 7 jours
      </button>
      <button
        type="button"
        class="fp-lien"
        onClick={() => {
          marquer();
          setVisible(false);
        }}
      >
        Plus tard
      </button>
    </section>
  );
}
