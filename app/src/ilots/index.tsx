// Îlots Preact dans l'ancienne interface (docs/lot1-plan.md, section 2).
// - Îlots fixes (bulle, bandeau, pub de consentement…) : rendus une fois dans #ilots.
// - Îlots en place : l'ancien code laisse <div data-ilot="nom" data-...> dans son HTML, puis appelle
//   window.Flair.ilots.monter(racine) après chaque rendu ; chaque emplacement reçoit son composant.
import { type ComponentType, render } from 'preact';
import {
  abonnementEnAttente,
  demarrer as demarrerAbonnement,
  flairplusOuvert,
  reinitialiserAbonnement,
} from './abonnement';
import { Accueil } from './accueil/Accueil';
import { voulu as accueilVoulu, initialiser as initialiserAccueil } from './accueil/entree';
import { FeuilleGarde, garder } from './accueil/FeuilleGarde';
import { GardeProfil } from './accueil/Garde';
import { repartir as repartirAccueil } from './accueil/store';
import { BandeAnnonce } from './BandeAnnonce';
import { BandeauInstall } from './BandeauInstall';
import { BandeauVerification, moiNonVerifie, relireVerification } from './BandeauVerification';
import { BulleValeurSure } from './BulleValeurSure';
import { EmplacementPub } from './EmplacementPub';
import { Flairplus } from './flairplus/Flairplus';
import { FlairplusLigne } from './flairplus/FlairplusLigne';
import { RappelEssai } from './flairplus/RappelEssai';
import { CarteImport, LignesProfil } from './import/Cartes';
import { Lendemain } from './lendemain/Lendemain';
import { NoterSerie } from './NoterSerie';
import { reinitialiserNoter } from './noter/etat';
import { Pourtoi } from './pourtoi/Pourtoi';
import { Profil } from './profil/Profil';
import { Ensemble } from './social/Ensemble';
import { FeuillesSociales } from './social/Feuilles';
import { TitreSocial } from './social/TitreSocial';
import { bulleValeurSure, donnees, utilisateurAuth, visite } from './store';
import { VisiteGuidee, visiteApresNote, visiteRelancer } from './VisiteGuidee';
import { vuNoter } from './vu/etat';
import { FeuilleVu } from './vu/FeuilleVu';

type Props = Record<string, string>;
const EN_PLACE: Record<string, ComponentType<Props>> = {
  ba: BandeAnnonce as ComponentType<Props>,
  noter: NoterSerie as ComponentType<Props>,
  pub: EmplacementPub as ComponentType<Props>,
  'bandeau-verif': BandeauVerification as ComponentType<Props>,
  accueil: Accueil as ComponentType<Props>,
  garde: GardeProfil as ComponentType<Props>,
  pourtoi: Pourtoi as ComponentType<Props>,
  lendemain: Lendemain as ComponentType<Props>,
  profil: Profil as ComponentType<Props>,
  ensemble: Ensemble as ComponentType<Props>,
  'carte-import': CarteImport as ComponentType<Props>,
  'lignes-profil': LignesProfil as ComponentType<Props>,
  'titre-social': TitreSocial as ComponentType<Props>,
  flairplus: Flairplus as ComponentType<Props>,
  'flairplus-ligne': FlairplusLigne as ComponentType<Props>,
  'rappel-essai': RappelEssai as ComponentType<Props>,
};

function Fixes() {
  return (
    <>
      <BulleValeurSure />
      <BandeauInstall />
      <VisiteGuidee />
      <FeuillesSociales />
      <FeuilleGarde />
      <FeuilleVu />
    </>
  );
}

/** Monte chaque emplacement [data-ilot] trouvé sous `racine` (idempotent : un emplacement déjà monté est ignoré). */
export function monter(racine: ParentNode = document): void {
  for (const el of Array.from(racine.querySelectorAll<HTMLElement>('[data-ilot]'))) {
    const nom = el.dataset.ilot ?? '';
    const C = EN_PLACE[nom];
    if (!C || el.dataset.ilotMonte === '1') continue;
    el.dataset.ilotMonte = '1';
    const props: Props = {};
    for (const [k, v] of Object.entries(el.dataset)) if (v !== undefined) props[k] = v;
    render(<C {...props} />, el);
  }
}

export function monterIlots(): void {
  const racine = document.getElementById('ilots');
  if (racine) render(<Fixes />, racine);
  const w = window as unknown as { Flair?: Record<string, unknown> };
  w.Flair = w.Flair || {};
  w.Flair.ilots = {
    monter,
    /** Premier titre noté : ferme la bulle Noter de la visite guidée. */
    apresNote: visiteApresNote,
    /** « Revoir la visite » (Profil). */
    relancerVisite: visiteRelancer,
    /** Vrai si l'e-mail du compte n'est pas confirmé (message de liaison de partenaire). */
    moiNonVerifie,
    /** « Déjà vu » : ouvre la feuille de note ; promesse 'note', 'vu' ou 'annule' (via `Flair.actions.vuNoter`). */
    vuNoter,
    /** « Garde tes résultats » en feuille (via `Flair.actions.garder`). */
    garder,
    relireVerification,
    /** Règle de l'accueil sans compte (accountGate) : vrai si l'îlot « accueil » doit remplacer l'écran. */
    accueilVoulu,
    /** Ouvre la bulle d'explication « Valeur sûre » pour un titre. */
    ouvrirValeurSure: (titreId: string, ecran = 'pour_toi') =>
      bulleValeurSure.set({ titreId, ecran }),
    /** Les données ont changé : les îlots déjà montés (Pour toi) se mettent à jour sans être détruits. */
    rafraichir: () => donnees.set(donnees.get() + 1),
    /** Route #flairplus : ouverte si l'interrupteur est allumé ou si la personne est abonnée. */
    flairplusOuvert,
    /** Première lecture de l'abonnement pas finie : ne pas décider de la route #flairplus. */
    abonnementEnAttente,
    /** Déconnexion : vide l'état en mémoire des îlots (les clés locales sont effacées par l'ancien code). */
    reinitialiser: () => {
      reinitialiserNoter();
      bulleValeurSure.set(null);
      visite.set(null);
      utilisateurAuth.set(null);
      repartirAccueil();
      reinitialiserAbonnement();
    },
  };
  initialiserAccueil();
  monter(document);
  demarrerAbonnement();
}
