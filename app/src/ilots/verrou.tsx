// Verrou des comptes anonymes (sans e-mail) : Pour toi, Ensemble, Noter. Tout se débloque sans recharger
// dès que le compte a son e-mail : `Flair.data.state.compte.anonyme` repasse à faux, `donnees` se met à jour.
import { useEffect, useState } from 'preact/hooks';
import { actions } from './actions';
import { donnees } from './store';

interface EtatCompte {
  compte?: { anonyme?: boolean };
}

/** Vrai pour un compte anonyme (pas d'e-mail). */
export function estAnonyme(): boolean {
  const w = window as unknown as { Flair?: { data?: { state?: EtatCompte } } };
  return w.Flair?.data?.state?.compte?.anonyme === true;
}

/** Se remet à jour dès que les données changent (le compte vient d'avoir son e-mail, par exemple). */
export function useAnonyme(): boolean {
  const [a, setA] = useState(estAnonyme());
  useEffect(() => {
    const maj = () => setA(estAnonyme());
    maj();
    return donnees.ecouter(maj);
  }, []);
  return a;
}

/** Ouvre le formulaire de l'e-mail (feuille). */
export function ajouterEmail(raison: string): void {
  void actions()?.garder?.(raison);
}

/** Bloc de déblocage : titre, phrase, bouton unique « Ajouter mon e-mail ». */
export function BlocVerrou({
  titre,
  texte,
  raison,
  classe = 'pt-verrou',
}: {
  titre: string;
  texte: string;
  raison: string;
  classe?: string;
}) {
  return (
    <section class={classe} data-verrou={raison} aria-label={titre}>
      <h2>{titre}</h2>
      <p>{texte}</p>
      <button
        type="button"
        class="pt-btn pt-p"
        data-act="ajouter-email"
        onClick={() => ajouterEmail(raison)}
      >
        Ajouter mon e-mail
      </button>
    </section>
  );
}
