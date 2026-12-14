// Petites cartes et rangées. Les classes et les data-act sont ceux de l'ancien code : son gestionnaire de clics
// ouvre la fiche (open), marque Déjà vu avec Annuler (dejavu) et la bulle Valeur sûre (sure).
import type { Carte, Rangee } from '../../engine/pourtoi';
import { Affiche, Logo, OEIL } from './commun';
import { noteVue, phraseNote, plateformesDe } from './logique';

export function PetiteCarte({ c, siennes }: { c: Carte; siennes: string[] }) {
  const t = c.t;
  const pl = plateformesDe(t, siennes)[0];
  const note = noteVue(c.m, c.fourchette);
  return (
    <article class="card pt-sc" data-id={t.id}>
      <div class="pt-pw">
        <button
          type="button"
          class="pbtn"
          data-act="open"
          data-id={t.id}
          aria-label={`Ouvrir la fiche : ${t.titre}`}
        >
          <Affiche t={t} />
        </button>
        <button
          type="button"
          class="eyeb"
          data-act="dejavu"
          data-id={t.id}
          aria-label={`Déjà vu : ${t.titre}`}
        >
          <span>{OEIL}</span>
        </button>
      </div>
      <button type="button" class="ct sr" data-act="open" data-id={t.id}>
        {t.titre}
      </button>
      <div class="cb pt-sf">
        <span class="nb" role="img" aria-label={phraseNote(c.m, c.fourchette)}>
          <b aria-hidden="true">{note}</b>
        </span>
        {pl ? <Logo nom={pl} /> : null}
      </div>
    </article>
  );
}

export function RangeeCartes({ r, siennes }: { r: Rangee; siennes: string[] }) {
  return (
    <section class="pt-row" aria-label={r.titre} data-rangee={r.id}>
      <div class="pt-hd">
        <h2>{r.titre}</h2>
        <p class="pt-petit">{r.sous}</p>
      </div>
      <ul class="track pt-cards" data-row={r.id} aria-label={r.titre}>
        {r.items.map((c) => (
          <li key={c.id}>
            <PetiteCarte c={c} siennes={siennes} />
          </li>
        ))}
      </ul>
    </section>
  );
}
