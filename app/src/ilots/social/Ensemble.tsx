// Onglet Ensemble : choix Couple / Amis / Groupes (aucun onglet ajouté). Le couple garde l'écran du lot 1.
import { useEffect, useRef, useState } from 'preact/hooks';
import { BandeauVerification } from '../BandeauVerification';
import { donnees } from '../store';
import { Amis } from './Amis';
import { Couple } from './Couple';
import { type Segment, segment } from './etat';
import { Groupes } from './Groupes';
import './social.css';

const CHOIX: [Segment, string][] = [
  ['couple', 'Couple'],
  ['amis', 'Amis'],
  ['groupes', 'Groupes'],
];

export function Ensemble() {
  const [seg, setSeg] = useState<Segment>(segment.get());
  useEffect(() => segment.ecouter(setSeg), []);
  const [, rafraichir] = useState(0);
  useEffect(() => donnees.ecouter((n) => rafraichir(n)), []);
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div class="so" ref={ref}>
      <BandeauVerification ou="ensemble" />
      <h1>Ensemble</h1>
      {/* biome-ignore lint/a11y/useSemanticElements: choix à trois, boutons à bascule */}
      <div class="so-seg" role="group" aria-label="Ensemble">
        {CHOIX.map(([k, nom]) => (
          <button
            type="button"
            key={k}
            aria-pressed={seg === k}
            data-so-seg={k}
            onClick={() => segment.set(k)}
          >
            {nom}
          </button>
        ))}
      </div>
      {seg === 'couple' ? <Couple /> : seg === 'amis' ? <Amis /> : <Groupes />}
    </div>
  );
}
