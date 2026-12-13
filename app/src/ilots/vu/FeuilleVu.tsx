// Feuille « Déjà vu » : affiche, titre, les 4 notes, « Je ne sais plus », « Annuler ».
// Après la note : la prévision figée avant la note, 2 secondes, puis fermeture.
import { useEffect, useRef, useState } from 'preact/hooks';
import { actions, type Etoiles } from '../actions';
import { Feuille } from '../pourtoi/commun';
import { type FeuilleVuEtat, feuilleVu } from './etat';
import { DELAI_VERDICT, MOTS_NOTE, verdict } from './logique';
import './vu.css';

function Contenu({ e }: { e: FeuilleVuEtat }) {
  const { titre, origine, fin } = e;
  const [occupe, setOccupe] = useState(false);
  const [resultat, setResultat] = useState<string | null>(null);
  const minuteur = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(minuteur.current), []);
  const [ko, setKo] = useState(false);

  async function noter(etoiles: Etoiles) {
    const a = actions();
    if (!a || occupe) return;
    setOccupe(true);
    try {
      await a.noter(titre.id, etoiles, origine);
      const prevu = await a.prevision(titre.id);
      setResultat(verdict(prevu, etoiles));
      minuteur.current = window.setTimeout(() => fin('note'), DELAI_VERDICT);
    } catch {
      setOccupe(false);
    }
  }

  async function plusSur() {
    const a = actions();
    if (!a || occupe) return;
    setOccupe(true);
    try {
      await a.marquer(titre.id, 'deja_vu', origine);
      fin('vu');
    } catch {
      setOccupe(false);
    }
  }

  return (
    <Feuille
      nom="Tu l'as vu ? Quelle note lui donnes-tu ?"
      classe="vu-feuille"
      onFermer={() => fin('annule')}
      fermable={!occupe}
    >
      <div class="vu-tete">
        <div class="vu-affiche">
          {titre.poster && !ko ? (
            <img src={titre.poster} alt="" onError={() => setKo(true)} />
          ) : (
            <span>{titre.titre}</span>
          )}
        </div>
        <div>
          <h2 class="vu-titre">{titre.titre}</h2>
          {titre.annee ? <p class="pt-petit">{titre.annee}</p> : null}
        </div>
      </div>
      {resultat ? (
        <p class="vu-verdict" role="status">
          {resultat}
        </p>
      ) : (
        <>
          <p class="vu-question">Tu l'as vu ? Quelle note lui donnes-tu ?</p>
          <div class="vu-notes">
            {MOTS_NOTE.map((m) => (
              <button
                type="button"
                key={m.etoiles}
                class="vu-note"
                data-etoiles={m.etoiles}
                disabled={occupe}
                onClick={() => noter(m.etoiles)}
              >
                {m.mot}
              </button>
            ))}
          </div>
          <button type="button" class="pt-btn" disabled={occupe} onClick={plusSur}>
            Je ne sais plus
          </button>
          <button
            type="button"
            class="pt-lien pt-souligne vu-annuler"
            disabled={occupe}
            onClick={() => fin('annule')}
          >
            Annuler
          </button>
        </>
      )}
    </Feuille>
  );
}

export function FeuilleVu() {
  const [e, setE] = useState(feuilleVu.get());
  useEffect(() => feuilleVu.ecouter(setE), []);
  return e ? <Contenu key={e.titre.id} e={e} /> : null;
}
