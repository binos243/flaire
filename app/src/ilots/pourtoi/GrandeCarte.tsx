// Grande carte du carrousel « Tes meilleurs choix » (maquette docs/maquettes/lot3/pour-toi.html).
import { useEffect, useRef } from 'preact/hooks';
import type { Carte } from '../../engine/pourtoi';
import { BandeAnnonce } from '../BandeAnnonce';
import { Affiche, Logo, PLAY } from './commun';
import { noteVue, phraseNote, plateformesDe } from './logique';

export interface PropsGrande {
  c: Carte;
  rang: number;
  siennes: string[];
  /** Statut vivant du titre (je_regarde après le geste). */
  statut: string | undefined;
  /** « Annuler » visible pendant 5 s après Je regarde. */
  annulable: boolean;
  /** Bande-annonce ouverte sur cette carte. */
  lecture: boolean;
  onJeRegarde: () => void;
  onDejaVu: () => void;
  onPasPourMoi: () => void;
  onAnnuler: () => void;
  onLecture: () => void;
}

/** Lance la lecture dès que BandeAnnonce est monté : un seul toucher pour l'utilisateur. */
function Lecture({ c }: { c: Carte }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('.ba-play')?.click();
  }, []);
  const t = c.t;
  return (
    <div class="pt-ba" ref={ref}>
      <BandeAnnonce
        media={t.tmdb?.media === 'tv' ? 'tv' : 'movie'}
        tmdb={String(t.tmdb?.id ?? '')}
        titre={String(t.titre ?? '')}
        langueOriginale={String(t.langueOriginale ?? t.langue_originale ?? '')}
      />
    </div>
  );
}

export function GrandeCarte(p: PropsGrande) {
  const { c } = p;
  const t = c.t;
  const regarde = p.statut === 'je_regarde';
  const pl = plateformesDe(t, p.siennes);
  const horsAbo = p.siennes.length > 0 && !pl.some((x) => p.siennes.includes(x));
  const logos = horsAbo ? [] : pl.slice(0, 2);
  const note = noteVue(c.m, c.fourchette);
  return (
    <article class="pt-big" aria-label={String(t.titre ?? '')} data-id={t.id}>
      <div class="pt-bp">
        {p.lecture ? (
          <Lecture c={c} />
        ) : (
          <>
            <button
              type="button"
              class="pt-ouvrir"
              data-act="open"
              data-id={t.id}
              aria-label={`Ouvrir la fiche : ${t.titre}`}
            >
              <Affiche t={t} texte={false} />
            </button>
            {t.tmdb?.id ? (
              <button
                type="button"
                class="pt-play"
                aria-label="Voir la bande-annonce"
                onClick={p.onLecture}
              >
                {PLAY}
              </button>
            ) : null}
          </>
        )}
      </div>
      <div class="pt-bb">
        <h3>{t.titre}</h3>
        <p
          class="pt-note"
          data-visite={p.rang === 1 ? 'chiffre' : undefined}
          data-note={p.rang === 1 ? note : undefined}
        >
          {phraseNote(c.m, c.fourchette)}
          {c.p.sure && !regarde ? (
            <button
              type="button"
              class="pt-badge"
              data-act="sure"
              data-id={t.id}
              data-ecran="pour_toi"
              aria-label="Valeur sûre : comprendre ce badge"
            >
              Valeur sûre
            </button>
          ) : null}
        </p>
        {regarde ? (
          <>
            <p class="pt-etiquette">Tu regardes</p>
            <p class="pt-ou">
              {logos.length ? `Sur ${logos[0]}` : 'Pas sur tes plateformes pour l’instant.'}
            </p>
            <div class="pt-reserve">
              {p.annulable ? (
                <button type="button" class="pt-lien" onClick={p.onAnnuler}>
                  Annuler
                </button>
              ) : null}
            </div>
          </>
        ) : (
          <>
            <p class="pt-raison">{raison(c)}</p>
            <div class="pt-ou-logos">
              {logos.length ? (
                logos.map((n) => <Logo key={n} nom={n} />)
              ) : (
                <span class="pt-petit">Pas sur tes plateformes.</span>
              )}
            </div>
            <button
              type="button"
              class="pt-btn pt-p"
              aria-label="Je regarde ce titre"
              onClick={p.onJeRegarde}
            >
              Je regarde
            </button>
            <div class="pt-deux">
              <button type="button" class="pt-btn pt-sm" onClick={p.onDejaVu}>
                Déjà vu
              </button>
              <button
                type="button"
                class="pt-btn pt-sm"
                aria-label="Pas pour moi : ne plus me le proposer"
                onClick={p.onPasPourMoi}
              >
                Pas pour moi
              </button>
            </div>
          </>
        )}
      </div>
    </article>
  );
}

import { engine as E } from '../../engine/engine';

/** Une ligne rédigée par le moteur (coupée à deux lignes par le style). */
function raison(c: Carte): string {
  try {
    return E.explain(c.p, c.t);
  } catch {
    return '';
  }
}
