// Ligne Flair+ des réglages du Profil (3.9) et message du refus de suppression `abonnement_actif` (4.4).
// Rendue par l'ancien code : <div data-ilot="flairplus-ligne"></div> (ou data-mode="suppression").
import { useState } from 'preact/hooks';
import { useAbonnement } from './commun';
import { ligneProfil } from './logique';
import { dire, gerer, ouvrirPage } from './serveur';
import './flairplus.css';

interface InterfaceProfil {
  open?: Record<string, boolean>;
  delAbo?: boolean;
}
function ui(): InterfaceProfil {
  const w = window as unknown as { Flair?: { pfUi?: InterfaceProfil } };
  return w.Flair?.pfUi ?? {};
}

const Chevron = () => (
  <svg class="pf-chev" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m9 6 6 6-6 6" />
  </svg>
);

function Suppression() {
  const [vu, setVu] = useState(true);
  if (!vu || !ui().delAbo) return null;
  return (
    <div class="fp-erreur" role="alert" data-fp="suppression-abonne">
      <p>Ton abonnement Seriiz+ est encore actif. Arrête-le d'abord, puis supprime ton compte.</p>
      <button type="button" class="fp-btn" onClick={() => void gerer('suppression', dire)}>
        Gérer mon abonnement
      </button>
      <button
        type="button"
        class="fp-lien"
        onClick={() => {
          const u = ui();
          u.delAbo = false;
          setVu(false);
        }}
      >
        Garder mon compte
      </button>
    </div>
  );
}

export function FlairplusLigne(props: Record<string, string> = {}) {
  const { etat, moi } = useAbonnement();
  if (props.mode === 'suppression') return <Suppression />;
  const ligne = ligneProfil(moi, etat.flairplusActif);
  if (!ligne) return null;
  if (!ligne.gerer) {
    // Proposition ou déblocage de 24 h : la ligne ouvre la page Flair+.
    return (
      <button
        type="button"
        class="pf-ligne pf-ligne-act"
        data-k="flairplus"
        onClick={() => ouvrirPage('profil')}
      >
        <span class="pf-ligne-t">
          {ligne.titre}
          {ligne.sous && <span class="pf-petit">{ligne.sous}</span>}
        </span>
        <Chevron />
      </button>
    );
  }
  return (
    <details class="pf-ligne" data-k="flairplus" open={ui().open?.flairplus === true}>
      <summary>
        <span class="pf-ligne-t">{ligne.titre}</span>
        <Chevron />
      </summary>
      <div class="pf-corps">
        {ligne.type === 'impaye' && (
          <button type="button" class="fp-btn fp-btn-p" onClick={() => void gerer('profil')}>
            Mettre à jour
          </button>
        )}
        {ligne.type === 'essai' && (
          <button type="button" class="fp-btn fp-btn-p" onClick={() => void gerer('profil')}>
            Garder Seriiz+
          </button>
        )}
        <button type="button" class="fp-btn" data-fp="gerer" onClick={() => void gerer('profil')}>
          Gérer mon abonnement
        </button>
        <p class="pf-petit">Annuler, changer de formule ou de carte.</p>
        <button type="button" class="fp-lien" onClick={() => ouvrirPage('profil')}>
          Voir Seriiz+
        </button>
      </div>
    </details>
  );
}
