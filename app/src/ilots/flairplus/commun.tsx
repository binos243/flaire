// Éléments communs de Flair+ : lecture de l'état, surcouche (feuille d'une fonction, message court) et retours de paiement.
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { abonnement, type EtatAbonnement, flairplusOuvert, retourPaiement } from '../abonnement';
import { boite } from '../store';
import { lireMoi, type Moi } from './logique';
import { dire, type Fonction, feuille, message, ouvrirPage } from './serveur';
import './flairplus.css';

export function useAbonnement(): { etat: EtatAbonnement; moi: Moi } {
  const [etat, setEtat] = useState(abonnement.get());
  useEffect(() => abonnement.ecouter(setEtat), []);
  return { etat, moi: lireMoi(etat.brut) };
}

const FEUILLES: Record<Fonction, { titre: string; phrase: string }> = {
  filtres: {
    titre: 'Des filtres plus fins',
    phrase: 'C’est dans Seriiz+. Les filtres de base restent gratuits.',
  },
  avatar: {
    titre: 'Ton avatar, à ton goût',
    phrase: 'Change ses couleurs et sa carte avec Seriiz+.',
  },
  statistiques: {
    titre: 'Tes statistiques',
    phrase: 'Ton bilan et tes chiffres sont dans Seriiz+.',
  },
};

function Feuille() {
  const [f, setF] = useState(feuille.get());
  useEffect(() => feuille.ecouter(setF), []);
  useEffect(() => {
    if (!f) return;
    const touche = (e: KeyboardEvent) => e.key === 'Escape' && feuille.set(null);
    document.addEventListener('keydown', touche);
    return () => document.removeEventListener('keydown', touche);
  }, [f]);
  if (!f) return null;
  const t = FEUILLES[f.fonction];
  return (
    <div class="fp-voile">
      <button
        type="button"
        class="fp-fond"
        aria-label="Fermer"
        tabIndex={-1}
        onClick={() => feuille.set(null)}
      />
      <section class="fp-feuille" role="dialog" aria-modal="true" aria-labelledby="fp-feuille-t">
        <div class="fp-prise" aria-hidden="true" />
        <h2 id="fp-feuille-t">{t.titre}</h2>
        <p>{t.phrase}</p>
        <button
          type="button"
          class="fp-btn fp-btn-p"
          data-fp="voir"
          onClick={() => ouvrirPage('feuille', f.fonction)}
        >
          Voir Seriiz+
        </button>
        <button type="button" class="fp-lien" onClick={() => feuille.set(null)}>
          Pas maintenant
        </button>
      </section>
    </div>
  );
}

function Message() {
  const [m, setM] = useState(message.get());
  useEffect(() => message.ecouter(setM), []);
  if (!m) return null;
  return (
    <div class="fp-message" role="status" key={m.id}>
      {m.texte}
    </div>
  );
}

function Surcouche() {
  return (
    <>
      <Feuille />
      <Message />
    </>
  );
}

let installee = false;
/** La surcouche vit dans sa propre racine : elle survit aux re-rendus de l'ancien code. */
export function installerSurcouche(): void {
  if (installee || typeof document === 'undefined') return;
  installee = true;
  const monter = () => {
    const racine = document.createElement('div');
    racine.id = 'flairplus-surcouche';
    document.body.appendChild(racine);
    render(<Surcouche />, racine);
  };
  if (document.body) monter();
  else document.addEventListener('DOMContentLoaded', monter, { once: true });
  // Autres écrans (filtres de Pour toi, F1) : window.dispatchEvent(new CustomEvent('flair:flairplus-feuille', { detail: { fonction: 'filtres' } }))
  window.addEventListener('flair:flairplus-feuille', (e) => {
    const f = (e as CustomEvent<{ fonction?: string }>).detail?.fonction;
    if (f === 'filtres' || f === 'avatar' || f === 'statistiques') feuille.set({ fonction: f });
  });
}

// ---- Retour du paiement ou du portail (`?flairplus=merci|annule|portail`) ----
/** Retour lu au chargement : l'adresse est nettoyée ensuite, pour qu'un rechargement ne le rejoue pas. */
export const RETOUR_INITIAL: string | null =
  typeof location === 'undefined' ? null : retourPaiement();

let traite = false;
export function installerRetour(): void {
  if (traite || !RETOUR_INITIAL) return;
  traite = true;
  const cible = RETOUR_INITIAL === 'portail' ? '#profil' : '#flairplus';
  const aller = () => {
    if (RETOUR_INITIAL === 'portail' || flairplusOuvert()) {
      if (location.hash.split('?')[0] !== cible) location.hash = cible;
    }
  };
  if (abonnement.get().charge) aller();
  else window.addEventListener('flair:abonnement', aller, { once: true });
  // Garde la valeur : la page Flair+ la lit par `retourEnCours()`.
  setTimeout(() => {
    const u = new URL(location.href);
    if (u.searchParams.has('flairplus')) {
      u.searchParams.delete('flairplus');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    }
  }, 0);
}

/** Retour en cours de traitement (merci, annule, portail) ; vidé quand la personne quitte l'écran de retour. */
export const retourBoite = boite<string | null>(RETOUR_INITIAL);
export function retourEnCours(): string | null {
  return retourBoite.get();
}
export function finRetour(): void {
  retourBoite.set(null);
}

export { dire };
