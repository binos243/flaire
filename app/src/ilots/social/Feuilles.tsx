// Feuilles du social ouvertes hors de l'onglet Ensemble (fiche d'un titre, arrivée par lien). Rendues dans #ilots.
import { useEffect, useState } from 'preact/hooks';
import { Import } from '../import/Import';
import { Partager } from '../partage/Partager';
import { Envoyer } from './Envoyer';
import { feuilleEnvoi, feuilleGroupe } from './etat';
import { FeuilleGroupe } from './Groupes';
import { Lien } from './Lien';

export function FeuillesSociales() {
  const [envoi, setEnvoi] = useState(feuilleEnvoi.get());
  const [groupe, setGroupe] = useState(feuilleGroupe.get());
  useEffect(() => feuilleEnvoi.ecouter(setEnvoi), []);
  useEffect(() => feuilleGroupe.ecouter(setGroupe), []);
  return (
    <>
      {envoi ? <Envoyer titre={envoi} onFermer={() => feuilleEnvoi.set(null)} /> : null}
      {groupe ? <FeuilleGroupe titre={groupe} onFermer={() => feuilleGroupe.set(null)} /> : null}
      <Lien />
      <Import />
      <Partager />
    </>
  );
}
