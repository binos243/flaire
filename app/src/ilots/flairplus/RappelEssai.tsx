// Rappel de fin d'essai (J-2) dans Pour toi (4.5). Rendu par l'ancien code : <div data-ilot="rappel-essai"></div>.
import { useState } from 'preact/hooks';
import { ecrire, idCompte, lire } from '../store';
import { useAbonnement } from './commun';
import { rappelEssai } from './logique';
import { gerer } from './serveur';
import './flairplus.css';

const jour = (): string => new Date().toISOString().slice(0, 10);
const cleRappel = (): string => `rappel_essai:${idCompte() ?? 'anonyme'}`;

export function RappelEssai(_props: Record<string, string> = {}) {
  const { moi } = useAbonnement();
  const [ferme, setFerme] = useState(() => lire<string>(cleRappel(), '') === jour());
  if (ferme || !rappelEssai(moi)) return null;
  return (
    <section class="fp-rappel" aria-label="Fin de l'essai" data-fp="rappel">
      <p>
        Ton essai Seriiz+ finit dans 2 jours. Pour le garder, ajoute ta carte. Sinon, tu reviens au
        gratuit.
      </p>
      <button type="button" class="fp-btn fp-btn-p" onClick={() => void gerer('rappel')}>
        Garder Seriiz+
      </button>
      <button
        type="button"
        class="fp-lien"
        onClick={() => {
          ecrire(cleRappel(), jour());
          setFerme(true);
        }}
      >
        Plus tard
      </button>
    </section>
  );
}
