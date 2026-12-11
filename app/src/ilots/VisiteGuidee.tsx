// Visite guidée : 3 bulles ancrées sur [data-visite="chiffre|noter|sure"] (docs/lot2-textes.md, section F).
// L'état { etape, finie } vit dans store.ts, avec une clé par compte ; la visite reprend à la même bulle après un rechargement.
import { useEffect, useRef, useState } from 'preact/hooks';
import { mesurer } from './globaux';
import './VisiteGuidee.css';
import { chargerVisite, gardeVisite, idCompte, visite, visiteConnue } from './store';
import {
  actionSuivant,
  ancre,
  apresNote,
  type EtatVisite,
  passer,
  relancer,
  suivant,
} from './visite/logique';

const TEXTES: Record<string, string> = {
  chiffre: "C'est la note que tu lui mettrais. Flair la devine avant que tu regardes.",
  noter: 'Note quelques titres ici. Flair vise de plus en plus juste.',
  sure: "Ce badge, c'est un titre qu'on est très sûr que tu aimes.",
};

function routeCourante(): string {
  return location.hash.replace(/^#/, '').split(/[/?]/)[0] || 'pour-toi';
}

function cible(nom: string): HTMLElement | null {
  const el = document.querySelector<HTMLElement>(`[data-visite="${nom}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? el : null;
}

/** Garde l'état de la visite du compte et prévient les autres écouteurs. */
function enregistrer(uid: string, etat: EtatVisite): void {
  gardeVisite(uid, etat);
  visite.set({ uid, etat });
}

/** Appelé par l'ancien code après chaque première note (rate) : ferme la bulle Noter. */
export function visiteApresNote(): void {
  const v = visite.get();
  if (!v) return;
  const e = apresNote(v.etat);
  if (e === v.etat) return;
  mesurer('visite_guidee', { etape: 2, action: 'suivant' });
  enregistrer(v.uid, e);
}

/** « Revoir la visite » (Profil). */
export function visiteRelancer(): void {
  const uid = idCompte();
  if (!uid) return;
  enregistrer(uid, relancer());
  mesurer('visite_guidee', { etape: 1, action: 'relancee' });
}

interface Pos {
  haut: number;
  gauche: number;
  largeur: number;
  hauteur: number;
  bulleHaut: number | null;
  bulleBas: number | null;
  fleche: number;
  dessus: boolean;
  sansFleche: boolean;
}

export function VisiteGuidee(_props: Record<string, string> = {}) {
  const [v, setV] = useState(visite.get());
  const [pos, setPos] = useState<Pos | null>(null);
  const [route, setRoute] = useState(routeCourante());
  const vuePour = useRef<string>('');
  const defile = useRef<string>('');

  useEffect(() => visite.ecouter(setV) as unknown as undefined, []);

  // Démarrage : première entrée dans Pour toi d'un compte qui n'a jamais eu la visite ; reprise sinon.
  useEffect(() => {
    const tic = () => {
      setRoute(routeCourante());
      const uid = idCompte();
      const cur = visite.get();
      if (!uid) {
        if (cur) visite.set(null);
        return;
      }
      if (cur && cur.uid === uid) return;
      if (document.body.classList.contains('bare')) return; // écran de compte ou accueil : pas encore
      if (!visiteConnue(uid)) {
        if (routeCourante() !== 'pour-toi') return;
        enregistrer(uid, { etape: 0, finie: false });
        return;
      }
      visite.set({ uid, etat: chargerVisite(uid) });
    };
    tic();
    const id = setInterval(tic, 500);
    window.addEventListener('hashchange', tic);
    return () => {
      clearInterval(id);
      window.removeEventListener('hashchange', tic);
    };
  }, []);

  const nom = v && !v.etat.finie ? ancre(v.etat) : null;

  // Position de la bulle : recalculée à chaque défilement, redimensionnement et re-rendu de l'ancien code.
  useEffect(() => {
    if (!nom) {
      setPos(null);
      return;
    }
    const calcule = () => {
      const surPourToi = routeCourante() === 'pour-toi';
      if ((nom === 'chiffre' || nom === 'sure') && !surPourToi) return setPos(null);
      if (document.body.classList.contains('bare')) return setPos(null);
      const el = cible(nom);
      if (!el) return setPos(null);
      let r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      if (nom !== 'noter' && (r.bottom < 70 || r.top > vh - 190) && defile.current !== nom) {
        defile.current = nom;
        el.scrollIntoView({ block: 'center' });
        r = el.getBoundingClientRect();
      }
      // Sur l'écran Noter, la bulle va en haut : elle ne couvre ni le bouton collé en bas ni les réponses.
      const enHaut = nom === 'noter' && routeCourante() === 'noter';
      const entete =
        document.querySelector<HTMLElement>('header.top')?.getBoundingClientRect().bottom ?? 56;
      const place = enHaut || vh - r.bottom >= 190;
      const vw = document.documentElement.clientWidth;
      const largeur = Math.min(520, vw - 32);
      const gauche = Math.max(16, (vw - largeur) / 2);
      const centre = r.left + r.width / 2;
      setPos({
        haut: r.top - 3,
        gauche: r.left - 3,
        largeur: r.width + 6,
        hauteur: r.height + 6,
        bulleHaut: enHaut ? entete + 8 : place ? r.bottom + 14 : null,
        sansFleche: enHaut,
        bulleBas: place ? null : vh - r.top + 14,
        fleche: Math.max(18, Math.min(largeur - 34, centre - gauche - 8)),
        dessus: !place,
      });
    };
    calcule();
    const id = setInterval(calcule, 400);
    window.addEventListener('scroll', calcule, true);
    window.addEventListener('resize', calcule);
    return () => {
      clearInterval(id);
      window.removeEventListener('scroll', calcule, true);
      window.removeEventListener('resize', calcule);
    };
  }, [nom, route]);

  // Mesure : une fois par bulle affichée.
  useEffect(() => {
    if (!v || !nom || !pos) return;
    const cle = `${v.uid}:${v.etat.etape}`;
    if (vuePour.current === cle) return;
    vuePour.current = cle;
    mesurer('visite_guidee', { etape: v.etat.etape + 1, action: 'vue' });
  }, [v, nom, pos]);

  if (!v || !nom || !pos) return null;
  const etape = v.etat.etape;
  const fin = etape >= 2;
  const largeurBulle = Math.min(520, document.documentElement.clientWidth - 32);

  const valider = () => {
    if (nom === 'noter') {
      // La bulle Noter reste ouverte jusqu'au premier titre noté : « Suivant » mène à l'écran Noter.
      if (routeCourante() !== 'noter') location.hash = '#noter';
      return;
    }
    mesurer('visite_guidee', {
      etape: etape + 1,
      action: actionSuivant(v.etat) === 'finie' ? 'finie' : 'suivant',
    });
    enregistrer(v.uid, suivant(v.etat));
  };
  const passe = () => {
    mesurer('visite_guidee', { etape: etape + 1, action: 'passee' });
    enregistrer(v.uid, passer(v.etat));
  };

  return (
    <div class="vg" data-testid="visite-bulle" data-etape={nom}>
      <div
        class={`vg-halo${nom === 'noter' ? ' sans-voile' : ''}`}
        style={{
          top: `${pos.haut}px`,
          left: `${pos.gauche}px`,
          width: `${pos.largeur}px`,
          height: `${pos.hauteur}px`,
        }}
      />
      <div
        class="vg-bulle"
        role="dialog"
        aria-label="Visite guidée"
        style={{
          left: `${Math.max(16, (document.documentElement.clientWidth - largeurBulle) / 2)}px`,
          width: `${largeurBulle}px`,
          ...(pos.bulleHaut !== null
            ? { top: `${pos.bulleHaut}px` }
            : { bottom: `${pos.bulleBas}px` }),
        }}
      >
        {!pos.sansFleche && (
          <i class={`vg-fleche${pos.dessus ? ' bas' : ''}`} style={{ left: `${pos.fleche}px` }} />
        )}
        <p class="vg-texte">{TEXTES[nom]}</p>
        <div class="vg-pied">
          <span class="vg-prog">{etape + 1} sur 3</span>
          <button type="button" class="vg-passer" onClick={passe}>
            Passer
          </button>
          {!(nom === 'noter' && route === 'noter') && (
            <button type="button" class="vg-ok" onClick={valider}>
              {fin ? "C'est parti" : 'Suivant'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
