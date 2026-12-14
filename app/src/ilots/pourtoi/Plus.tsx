// « Voir plus » : Envie du moment et Abonnement du mois (textes et comportement de la version actuelle, gratuits).
import { useState } from 'preact/hooks';
import { engine as E, fourchette, type Model, type Title } from '../../engine/engine';
import type { Carte } from '../../engine/pourtoi';
import { actions } from '../actions';
import { PetiteCarte } from './Rangees';

const FOCI: [string | null, string][] = [
  [null, 'Tout'],
  ['eni', 'Énigme'],
  ['ruse', 'Ruse'],
  ['emp', 'Emprise'],
  ['com', 'Comédie chaleureuse'],
  ['ado', 'Surnaturel'],
  ['nouveau', 'Nouveautés'],
];

export function EnvieDuMoment({
  model,
  titres,
  siennes,
}: {
  model: Model;
  titres: Title[];
  siennes: string[];
}) {
  const [focus, setFocus] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState('');
  const [trouves, setTrouves] = useState<string[]>([]);
  const chercher = async (e: Event) => {
    e.preventDefault();
    const a = actions();
    if (!a || occupe) return;
    setOccupe(true);
    setMessage('');
    try {
      const liste = (await a.decouvrir({ focus: focus ?? undefined })) as { id?: string }[];
      const ids = liste.map((x) => x?.id).filter((x): x is string => typeof x === 'string');
      setTrouves(ids);
      setMessage(
        ids.length ? `${ids.length} nouveaux titres ajoutés` : 'Aucun nouveau titre cette fois.',
      );
    } catch {
      setMessage('Aucun nouveau titre cette fois.');
    } finally {
      setOccupe(false);
    }
  };
  const cartes: Carte[] = trouves
    .map((id) => titres.find((t) => t.id === id))
    .filter((t): t is Title => !!t && (t.statut === 'candidat' || t.statut === 'a_voir'))
    .slice(0, 12)
    .map((t) => {
      const p = E.predict(model, t);
      return {
        id: t.id,
        t,
        p,
        m: p.m,
        surSesPlateformes: (t.plateformes ?? []).some((x) => siennes.includes(x)),
        fourchette: fourchette(p, model.n),
      };
    })
    .sort((a, b) => b.m - a.m);
  return (
    <section class="pt-row" aria-label="Envie du moment" data-rangee="envie">
      <div class="pt-hd">
        <h2>Envie du moment</h2>
        <p class="pt-petit">Choisis une ambiance, on cherche pour toi.</p>
      </div>
      <form class="pt-envie" onSubmit={chercher}>
        {/* biome-ignore lint/a11y/useSemanticElements: groupe de pastilles-boutons */}
        <div class="pt-choix" role="group" aria-label="Envie du moment">
          {FOCI.map(([k, l]) => (
            <button
              type="button"
              key={l}
              class="pt-pastille"
              aria-pressed={focus === k}
              onClick={() => setFocus(k)}
            >
              {l}
            </button>
          ))}
        </div>
        <button type="submit" class="pt-btn pt-p" disabled={occupe}>
          Trouver de nouveaux titres
        </button>
        <p class="pt-petit" role="status">
          {occupe ? 'On cherche de nouveaux titres pour toi…' : message}
        </p>
      </form>
      {cartes.length ? (
        <ul class="track pt-cards" data-row="envie" aria-label="Envie du moment">
          {cartes.map((c) => (
            <li key={c.id}>
              <PetiteCarte c={c} siennes={siennes} />
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function AbonnementDuMois({
  model,
  titres,
  plateformes,
}: {
  model: Model;
  titres: Title[];
  plateformes: string[];
}) {
  const liste = E.planner(model, titres, plateformes);
  const top = liste[0];
  return (
    <section class="pt-row" aria-label="Abonnement du mois" data-rangee="abonnement">
      <div class="pt-hd">
        <h2>Abonnement du mois</h2>
        <p class="pt-petit">Où se trouve la plus grande valeur pour toi.</p>
      </div>
      <div class="pt-plan">
        {top ? (
          <>
            <div class="pt-plan-top">
              <div class="pt-plan-nom">{top.plateforme}</div>
              <div>
                <b>
                  {top.n} titre{top.n > 1 ? 's' : ''}
                </b>{' '}
                à 7,5 ou plus, environ <b>{top.heures} h</b> de visionnage.
                <br />
                <span class="pt-petit">
                  {top.abonne
                    ? 'Tu es déjà abonné : garde-le.'
                    : "Tu n'y es pas abonné : c'est la meilleure valeur pour un mois."}
                </span>
              </div>
            </div>
            <div class="pt-plan-liste">
              {liste.slice(0, 5).map((e) => (
                <div key={e.plateforme} class={`pt-plan-item${e.abonne ? ' on' : ''}`}>
                  <b>{e.plateforme}</b>
                  {e.n} titre{e.n > 1 ? 's' : ''} · {e.heures} h{e.abonne ? ' · abonné' : ''}
                </div>
              ))}
            </div>
            <a class="pt-btn pt-sm" href="#liste">
              Voir le détail dans Ma liste
            </a>
          </>
        ) : (
          <p class="pt-petit">
            Pas encore assez de titres à 7,5 ou plus sur une plateforme. Trouve de nouveaux titres
            ou note quelques candidats pour que le calcul ait de quoi comparer.
          </p>
        )}
      </div>
    </section>
  );
}
