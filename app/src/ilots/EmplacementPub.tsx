// Emplacement publicitaire (lot 1, M5) : seulement sur l'écran de récompense, après `pub_active`,
// identifiant d'éditeur et consentement. Sinon il ne rend rien. Séquence détaillée dans src/pub.ts.
import { useEffect, useRef, useState } from 'preact/hooks';
import { decider, identifiantEditeur, lancerSequence, lirePubActive, modeEssai } from '../pub';
import './pub.css';
import { serieNoter } from './store';

type Props = Record<string, string | undefined>;

const interdit = (): boolean => serieNoter.get() !== null || document.fullscreenElement !== null;

export function EmplacementPub(props: Props = {}) {
  const lieu = props.lieu;
  const [actif, setActif] = useState(false);
  const [visible, setVisible] = useState(false);
  const hote = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (lieu !== 'recompense' || interdit()) return;
    let annule = false;
    const coupe = () => {
      if (interdit()) setVisible(false);
    };
    document.addEventListener('fullscreenchange', coupe);
    const off = serieNoter.ecouter(coupe);
    (async () => {
      if (modeEssai()) {
        if (annule) return;
        setActif(true);
        setVisible(true);
        return;
      }
      const client = identifiantEditeur();
      if (!client) return;
      const pubActive = await lirePubActive();
      if (annule || !decider({ lieu, actif: pubActive, client }) || interdit()) return;
      setActif(true);
      await new Promise((r) => setTimeout(r, 0));
      if (annule || !hote.current) return;
      const issue = await lancerSequence(hote.current, client, (r) => !annule && setVisible(r));
      if (issue !== 'affichee' && !annule) setActif(false);
    })();
    return () => {
      annule = true;
      document.removeEventListener('fullscreenchange', coupe);
      off();
    };
  }, [lieu]);

  if (lieu !== 'recompense' || !actif) return null;
  return (
    <div class="flair-pub" hidden={!visible} data-pub>
      <p class="flair-pub__etiquette">Publicité</p>
      <div class="flair-pub__bloc" ref={hote}>
        {modeEssai() && <div class="flair-pub__essai">PUB 320 × 100</div>}
      </div>
    </div>
  );
}
