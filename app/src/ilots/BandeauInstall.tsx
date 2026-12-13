// Bandeau d'installation (docs/lot1-textes.md, section 8). Absent des visites 1 et 2.
import { useEffect, useState } from 'preact/hooks';
import { mesurer } from './globaux';
import './BandeauInstall.css';
import {
  type CasBandeau,
  CLE_ALERTES,
  CLE_REFUS,
  casBandeau,
  doitProposer,
  enregistrerVisite,
} from './install';
import { ecrire, lire } from './store';

interface EvtInstall extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
let evtInstall: EvtInstall | null = null;
let visites = 0;
const abonnes = new Set<() => void>();
const prevenir = () => {
  for (const f of abonnes) f();
};
if (typeof window !== 'undefined') {
  visites = enregistrerVisite();
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    evtInstall = e as EvtInstall;
    prevenir();
  });
  window.addEventListener('appinstalled', () => {
    mesurer('installation');
    evtInstall = null;
    ecrire(CLE_REFUS, Date.now());
    prevenir();
  });
  // L'ancien code déclenche cet événement quand la personne active les alertes.
  window.addEventListener('flair:alertes-activees', () => {
    ecrire(CLE_ALERTES, true);
    prevenir();
  });
}

const TEXTES: Record<Exclude<CasBandeau, 'aucun'>, { t: string; p: string; b?: string }> = {
  direct: {
    t: 'Garde Seriiz sur ton téléphone',
    p: 'Une icône sur ton écran d’accueil. Rien à télécharger.',
    b: 'Installer',
  },
  ordinateur: {
    t: 'Garde Seriiz sur ton écran',
    p: 'Ouvre le menu du navigateur, puis « Installer l’application ».',
  },
  'safari-iphone': {
    t: 'Garde Seriiz sur ton iPhone',
    p: 'Appuie sur Partager, puis sur « Sur l’écran d’accueil ».',
  },
  integre: {
    t: 'Ouvre Seriiz dans ton navigateur',
    p: 'Ici, l’installation ne marche pas. Copie le lien et ouvre-le dans ton navigateur.',
    b: 'Copier le lien',
  },
};

function installee(): boolean {
  return !!(
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as { standalone?: boolean }).standalone
  );
}

export function BandeauInstall(_props: Record<string, string> = {}) {
  const [, force] = useState(0);
  const [hash, setHash] = useState(location.hash);
  const [toast, setToast] = useState('');
  useEffect(() => {
    const f = () => force((n) => n + 1);
    const h = () => setHash(location.hash);
    abonnes.add(f);
    window.addEventListener('hashchange', h);
    return () => {
      abonnes.delete(f);
      window.removeEventListener('hashchange', h);
    };
  }, []);

  const cas = casBandeau({
    ua: navigator.userAgent,
    promptDisponible: !!evtInstall,
    dejaInstallee: installee(),
  });
  const ecranOk = !/^#(noter|recompense)/.test(hash);
  const montrer =
    ecranOk && doitProposer({ visites, alertes: lire(CLE_ALERTES, false), maintenant: Date.now() });

  async function action() {
    if (cas === 'direct' && evtInstall) {
      const e = evtInstall;
      evtInstall = null;
      await e.prompt();
      await e.userChoice;
      prevenir();
    } else if (cas === 'integre') {
      try {
        await navigator.clipboard.writeText(location.href);
        setToast('Lien copié.');
        setTimeout(() => setToast(''), 3000);
      } catch {
        /* presse-papiers refusé : rien à faire */
      }
    }
  }
  const fermer = () => {
    ecrire(CLE_REFUS, Date.now());
    prevenir();
  };

  const texte = cas === 'aucun' || !montrer ? null : TEXTES[cas];
  return (
    <>
      {texte && (
        <section class="bi" aria-label="Installer Seriiz" data-cas={cas}>
          <button type="button" class="bi-x" aria-label="Fermer" onClick={fermer}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
          <div class="bi-corps">
            <span class="bi-icone" aria-hidden="true">
              F
            </span>
            <div>
              <p class="bi-titre">{texte?.t}</p>
              <p class="bi-texte">{texte?.p}</p>
            </div>
          </div>
          {texte?.b && (
            <button type="button" class="bi-btn" onClick={action}>
              {texte.b}
            </button>
          )}
        </section>
      )}
      {toast && (
        <div class="bi-toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
