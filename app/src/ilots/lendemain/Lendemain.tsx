// Question du lendemain (lot 3, F1) : feuille du bas de Pour toi, maquette docs/maquettes/lot3/lendemain.html.
// Une question par visite ; le statut est relu au serveur avant de la poser ; elle ne bloque rien.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Title } from '../../engine/engine';
import { actions, type Etoiles, mesure } from '../actions';
import { Affiche, CROIX, Feuille } from '../pourtoi/commun';
import { lireDonnees, memo, memoriser } from '../pourtoi/logique';
import { afficherToast } from '../pourtoi/toast';
import { donnees } from '../store';
import './lendemain.css';
import { choisirQuestion, ligneJuste, type Suivi, TROIS_JOURS, titreDeQuestion } from './logique';

/** Une seule question par visite : l'état survit au changement d'onglet, pas au rechargement. */
let posee = false;

const MOTS: [Etoiles, string][] = [
  [4, 'Adoré'],
  [3, 'Bien'],
  [2, 'Bof'],
  [1, 'Pas aimé'],
];

function prenomPartenaire(): string | null {
  const w = window as unknown as {
    Flair?: { data?: { state?: { partenaire?: { prenom?: string } | null } } };
  };
  const p = w.Flair?.data?.state?.partenaire?.prenom;
  return p ? String(p) : null;
}

export function Lendemain(_props: Record<string, string> = {}) {
  const [t, setT] = useState<Title | null>(null);
  const [apres, setApres] = useState<{ ligne: string; aide: string | null } | null>(null);
  const [aDeux, setADeux] = useState(false);
  const monte = useRef(true);
  const fin = useRef(false);

  useEffect(() => {
    monte.current = true;
    let relu = false;
    let occupe = false;
    const essayer = async () => {
      if (posee || occupe) return;
      const d = lireDonnees();
      if (!d.uid || !d.titres.length) return;
      const suivi = memo<Suivi>('lendemain', d.uid, {});
      if (!choisirQuestion(d.titres, Date.now(), suivi)) return;
      occupe = true;
      const a = actions();
      // Le statut vit au serveur : on le relit avant de poser la question (une fois).
      if (a && !relu) {
        relu = true;
        await a.relire();
      }
      occupe = false;
      if (posee || !monte.current) return;
      const q = choisirQuestion(lireDonnees().titres, Date.now(), suivi);
      if (!q) return;
      posee = true;
      setADeux(!!q.aDeux);
      setT(q);
      mesure('question_lendemain', { action: 'vue' });
    };
    void essayer();
    const off = donnees.ecouter(() => void essayer());
    return () => {
      monte.current = false;
      off();
    };
  }, []);

  if (!t) return null;
  const d = lireDonnees();
  const uid = d.uid;
  const suivi = (): Suivi => memo<Suivi>('lendemain', uid, {});
  const noter = (e: Suivi) => memoriser('lendemain', uid, e);
  const fermer = () => {
    if (fin.current) return;
    fin.current = true;
    setT(null);
  };

  /** Fermer sans répondre : la question revient (deux fois au plus). */
  const fermerSansReponse = () => {
    const s = suivi();
    s[t.id] = { ...s[t.id], fermees: (s[t.id]?.fermees ?? 0) + 1 };
    noter(s);
    mesure('question_lendemain', { action: 'ferme' });
    fermer();
  };

  const repondre = async (e: Etoiles) => {
    const a = actions();
    if (!a) return;
    mesure('question_lendemain', { action: 'note' });
    const prevu = (t.prev as { m?: number } | null | undefined)?.m;
    await a.noter(t.id, e, 'lendemain');
    const l = ligneJuste(prevu, e);
    if (l) {
      setApres(l);
      setTimeout(fermer, 2000);
    } else fermer();
  };
  const pasFini = async () => {
    mesure('question_lendemain', { action: 'pas_fini' });
    await actions()?.reporter(t.id);
    const s = suivi();
    s[t.id] = { ...s[t.id], jusqua: Date.now() + TROIS_JOURS };
    noter(s);
    afficherToast('On te redemande dans 3 jours.', [], 3500);
    fermer();
  };
  const pasRegarde = async () => {
    mesure('question_lendemain', { action: 'pas_regarde' });
    await actions()?.pasRegarde(t.id);
    afficherToast('Il revient dans tes choix.', [], 3500);
    fermer();
  };
  const arrete = async () => {
    mesure('question_lendemain', { action: 'arrete' });
    await actions()?.arrete(t.id);
    afficherToast("C'est noté.", [], 3500);
    fermer();
  };

  const tt = titreDeQuestion(t.titre, aDeux ? prenomPartenaire() : null);
  return (
    <Feuille nom={tt.titre} onFermer={fermerSansReponse} classe="ld">
      <button type="button" class="ld-x" aria-label="Fermer" onClick={fermerSansReponse}>
        {CROIX}
      </button>
      <div class="ld-tete">
        <div class="ld-aff">
          <Affiche t={t} texte={false} />
        </div>
        <div>
          <h2>{tt.titre}</h2>
          {tt.sous ? <p class="pt-petit">{tt.sous}</p> : null}
        </div>
      </div>
      {apres ? (
        <div class="ld-apres" role="status">
          <p>{apres.ligne}</p>
          {apres.aide ? <p class="pt-petit">{apres.aide}</p> : null}
        </div>
      ) : (
        <>
          <div class="ld-notes">
            {MOTS.map(([n, mot]) => (
              <button
                type="button"
                key={n}
                class={`ld-note${n === 4 ? ' pt-p' : ''}`}
                onClick={() => void repondre(n)}
              >
                {mot}
              </button>
            ))}
          </div>
          <div class="ld-liens">
            <button type="button" class="pt-lien" onClick={() => void pasFini()}>
              Pas encore fini
            </button>
            <button type="button" class="pt-lien" onClick={() => void pasRegarde()}>
              Finalement, pas regardé
            </button>
            <button type="button" class="pt-lien" onClick={() => void arrete()}>
              J'ai arrêté
            </button>
          </div>
        </>
      )}
    </Feuille>
  );
}
