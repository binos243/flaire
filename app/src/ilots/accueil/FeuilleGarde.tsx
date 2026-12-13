// « Garde tes résultats » en feuille : point d'entrée unique de l'e-mail (`window.Flair.actions.garder(raison)`).
// La promesse rend vrai quand le compte a son e-mail, faux si la personne ferme la feuille sans l'avoir ajouté.
import { useEffect, useState } from 'preact/hooks';
import { Feuille } from '../pourtoi/commun';
import '../pourtoi/pourtoi.css';
import { donnees } from '../store';
import { estAnonyme } from '../verrou';
import { mesurer } from './legacy';
import './accueil.css';
import { boite } from '../store';
import { type EcranCompte, Garde } from './Garde';

interface Ouverte {
  raison: string;
  fin: (ok: boolean) => void;
}
export const feuilleGarde = boite<Ouverte | null>(null);

/** Ouvre la feuille ; sans effet (vrai tout de suite) si le compte a déjà son e-mail. */
export function garder(raison: string): Promise<boolean> {
  if (!estAnonyme()) return Promise.resolve(true);
  feuilleGarde.get()?.fin(false);
  mesurer('inscription_ouverte', { methode: 'feuille', raison: String(raison).slice(0, 40) });
  return new Promise<boolean>((resolve) => {
    const o: Ouverte = {
      raison,
      fin: (ok) => {
        if (feuilleGarde.get() === o) feuilleGarde.set(null);
        resolve(ok);
      },
    };
    feuilleGarde.set(o);
  });
}

export function FeuilleGarde() {
  const [o, setO] = useState(feuilleGarde.get());
  const [ecran, setEcran] = useState<EcranCompte>('choix');
  useEffect(() => feuilleGarde.ecouter(setO), []);
  // Le compte a son e-mail (lien ouvert, code validé, retour au premier plan) : tout se débloque, la feuille se ferme.
  useEffect(() => {
    if (!o) return;
    const verifie = () => {
      if (!estAnonyme()) o.fin(true);
    };
    verifie();
    return donnees.ecouter(verifie);
  }, [o]);
  useEffect(() => {
    if (!o) setEcran('choix');
  }, [o]);
  if (!o) return null;
  return (
    <Feuille nom="Garde tes résultats" onFermer={() => o.fin(!estAnonyme())}>
      <div class="ac" data-ecran="garde-feuille" style={{ paddingBottom: '8px' }}>
        <Garde profil ecran={ecran} setEcran={setEcran} onFini={() => o.fin(!estAnonyme())} />
      </div>
    </Feuille>
  );
}
