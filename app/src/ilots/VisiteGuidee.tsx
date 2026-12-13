// Visite guidée : un écran, une bulle (docs/ux-textes-parcours.md, section 6). Six bulles ancrées sur [data-visite] :
// la note de la première grande carte, puis les cinq onglets. Aucune bulle ne change d'écran, ne reste ouverte sur un
// autre écran ni ne bloque : une ancre introuvable laisse la place à la bulle suivante.
// L'état { etape, finie } vit dans store.ts, avec une clé par compte ; la visite reprend à la même bulle après un rechargement.
import { useEffect, useRef, useState } from 'preact/hooks';
import { mesurer } from './globaux';
import './VisiteGuidee.css';
import { chargerVisite, gardeVisite, idCompte, visite, visiteConnue } from './store';
import {
  actionSuivant,
  ancre,
  compteur,
  ETAPES,
  type EtatVisite,
  PATIENCE_MS,
  passer,
  relancer,
  suivant,
  texteBulle,
} from './visite/logique';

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

/** Gardé pour l'ancien code : la visite ne dépend plus d'aucune note. */
export function visiteApresNote(): void {}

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
  note: string | null;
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
  const absentDepuis = useRef<number>(0);

  // Position de la bulle : recalculée à chaque défilement, redimensionnement et re-rendu de l'ancien code.
  useEffect(() => {
    if (!nom) {
      setPos(null);
      return;
    }
    absentDepuis.current = 0;
    const calcule = () => {
      const bare = document.body.classList.contains('bare');
      const surPourToi = routeCourante() === 'pour-toi';
      if (bare) return setPos(null);
      const el = cible(nom);
      if (!el) {
        setPos(null);
        // Ancre absente : la bulle suivante. Hors de Pour toi, la note de la première carte ne se fait pas attendre.
        const cur = visite.get();
        if (!cur || cur.etat.finie) return;
        if (nom === 'chiffre' && !surPourToi) {
          mesurer('visite_guidee', { etape: cur.etat.etape + 1, action: 'passee_auto' });
          enregistrer(cur.uid, suivant(cur.etat));
          return;
        }
        absentDepuis.current ||= Date.now();
        const patience = nom === 'chiffre' ? PATIENCE_MS : 1500;
        if (Date.now() - absentDepuis.current > patience) {
          mesurer('visite_guidee', { etape: cur.etat.etape + 1, action: 'passee_auto' });
          enregistrer(cur.uid, suivant(cur.etat));
        }
        return;
      }
      absentDepuis.current = 0;
      let r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      if (nom === 'chiffre' && (r.bottom < 70 || r.top > vh - 190) && defile.current !== nom) {
        defile.current = nom;
        el.scrollIntoView({ block: 'center' });
        r = el.getBoundingClientRect();
      }
      const place = vh - r.bottom >= 190;
      const vw = document.documentElement.clientWidth;
      const largeur = Math.min(520, vw - 32);
      const gauche = Math.max(16, (vw - largeur) / 2);
      const centre = r.left + r.width / 2;
      setPos({
        haut: r.top - 3,
        gauche: r.left - 3,
        largeur: r.width + 6,
        hauteur: r.height + 6,
        bulleHaut: place ? r.bottom + 14 : null,
        sansFleche: false,
        bulleBas: place ? null : vh - r.top + 14,
        fleche: Math.max(18, Math.min(largeur - 34, centre - gauche - 8)),
        dessus: !place,
        note: el.getAttribute('data-note'),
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
  const derniere = etape >= ETAPES.length - 1;
  const largeurBulle = Math.min(520, document.documentElement.clientWidth - 32);

  const valider = () => {
    mesurer('visite_guidee', {
      etape: etape + 1,
      action: actionSuivant(v.etat) === 'finie' ? 'finie' : 'suivant',
    });
    enregistrer(v.uid, suivant(v.etat));
    // La dernière bulle mène à Noter : c'est la personne qui le demande, jamais la visite seule.
    if (derniere) location.hash = '#noter';
  };
  const passe = () => {
    mesurer('visite_guidee', { etape: etape + 1, action: 'passee' });
    enregistrer(v.uid, passer(v.etat));
  };
  const texte = texteBulle(nom, pos.note);
  const i = texte.indexOf(' : ');
  const tete = nom !== 'chiffre' && i > 0 ? texte.slice(0, i) : null;

  return (
    <div class="vg" data-testid="visite-bulle" data-etape={nom}>
      <div
        class="vg-halo"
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
        <p class="vg-texte">
          {tete ? (
            <>
              <b>{tete}</b>
              {texte.slice(i)}
            </>
          ) : (
            texte
          )}
        </p>
        <div class="vg-pied">
          <span class="vg-prog">{compteur(v.etat)}</span>
          <button type="button" class="vg-passer" onClick={passe}>
            Passer
          </button>
          <button type="button" class="vg-ok" onClick={valider}>
            {derniere ? 'Noter mes premiers titres' : 'Suivant'}
          </button>
        </div>
      </div>
    </div>
  );
}
