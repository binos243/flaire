// Feuilles du bas de Pour toi : « Trier mes prochains choix » et le choix des abonnements.
import { useState } from 'preact/hooks';
import type { Carte } from '../../engine/pourtoi';
import { Affiche, Feuille } from './commun';
import { CHOIX_PLATEFORMES } from './logique';

export function FeuilleTrier({
  cartes,
  onFermer,
  onFini,
}: {
  cartes: Carte[];
  onFermer: () => void;
  onFini: (ids: string[]) => Promise<void>;
}) {
  const [touches, setTouches] = useState<string[]>([]);
  const [calcul, setCalcul] = useState(false);
  const bascule = (id: string) =>
    setTouches((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const valider = async () => {
    if (calcul) return;
    setCalcul(true);
    await onFini(touches);
  };
  return (
    <Feuille
      titre="Qu'as-tu déjà vu ?"
      nom="Trier mes prochains choix"
      onFermer={onFermer}
      classe="pt-tri"
    >
      <p class="pt-petit">Touche chaque titre que tu as déjà vu.</p>
      <p class="pt-petit pt-compteur" role="status">
        {calcul ? 'On recalcule tes choix.' : `${touches.length} touchés`}
      </p>
      <div class="pt-grille">
        {cartes.map((c) => {
          const on = touches.includes(c.id);
          return (
            <button
              type="button"
              key={c.id}
              class={`pt-tuile${on ? ' on' : ''}`}
              aria-pressed={on}
              aria-label={on ? `Déjà vu : ${c.t.titre}. Touche pour annuler.` : String(c.t.titre)}
              onClick={() => bascule(c.id)}
            >
              <Affiche t={c.t} />
              {on ? (
                <span class="pt-coche" aria-hidden="true">
                  ✓
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div class="pt-pied">
        <button type="button" class="pt-btn pt-p" disabled={calcul} onClick={valider}>
          {touches.length ? "C'est bon" : 'Rien de déjà vu'}
        </button>
      </div>
    </Feuille>
  );
}

export function FeuillePlateformes({
  depart,
  onFermer,
  onValider,
}: {
  depart: string[];
  onFermer: () => void;
  onValider: (liste: string[]) => Promise<void>;
}) {
  const [liste, setListe] = useState<string[]>(depart);
  const [aucun, setAucun] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const bascule = (p: string) => {
    setAucun(false);
    setListe((l) => (l.includes(p) ? l.filter((x) => x !== p) : [...l, p]));
  };
  const pret = aucun || liste.length > 0;
  return (
    <Feuille titre="Tu as quoi comme abonnements ?" nom="Mes plateformes" onFermer={onFermer}>
      <p class="pt-petit">Plusieurs choix possibles. Tu pourras changer.</p>
      {/* biome-ignore lint/a11y/useSemanticElements: groupe de pastilles-boutons */}
      <div class="pt-choix" role="group" aria-label="Abonnements">
        {CHOIX_PLATEFORMES.map((p) => (
          <button
            type="button"
            key={p}
            class="pt-pastille"
            aria-pressed={!aucun && liste.includes(p)}
            onClick={() => bascule(p)}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          class="pt-pastille"
          aria-pressed={aucun}
          onClick={() => {
            setAucun(true);
            setListe([]);
          }}
        >
          Aucun
        </button>
      </div>
      <button
        type="button"
        class="pt-btn pt-p"
        disabled={!pret || occupe}
        onClick={async () => {
          setOccupe(true);
          await onValider(aucun ? [] : liste);
        }}
      >
        Valider
      </button>
    </Feuille>
  );
}
