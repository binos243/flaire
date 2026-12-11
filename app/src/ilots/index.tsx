// Îlots Preact dans l'ancienne interface (docs/lot1-plan.md, section 2).
// - Îlots fixes (bulle, bandeau, pub de consentement…) : rendus une fois dans #ilots.
// - Îlots en place : l'ancien code laisse <div data-ilot="nom" data-...> dans son HTML, puis appelle
//   window.Flair.ilots.monter(racine) après chaque rendu ; chaque emplacement reçoit son composant.
import { type ComponentType, render } from 'preact';
import { BandeAnnonce } from './BandeAnnonce';
import { BandeauInstall } from './BandeauInstall';
import { BulleValeurSure } from './BulleValeurSure';
import { EmplacementPub } from './EmplacementPub';
import { NoterSerie } from './NoterSerie';
import { reinitialiserNoter } from './noter/etat';
import { bulleValeurSure } from './store';

type Props = Record<string, string>;
const EN_PLACE: Record<string, ComponentType<Props>> = {
  ba: BandeAnnonce as ComponentType<Props>,
  noter: NoterSerie as ComponentType<Props>,
  pub: EmplacementPub as ComponentType<Props>,
};

function Fixes() {
  return (
    <>
      <BulleValeurSure />
      <BandeauInstall />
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
    /** Ouvre la bulle d'explication « Valeur sûre » pour un titre. */
    ouvrirValeurSure: (titreId: string, ecran = 'pour_toi') =>
      bulleValeurSure.set({ titreId, ecran }),
    /** Déconnexion : vide l'état en mémoire des îlots (les clés locales sont effacées par l'ancien code). */
    reinitialiser: () => {
      reinitialiserNoter();
      bulleValeurSure.set(null);
    },
  };
  monter(document);
}
