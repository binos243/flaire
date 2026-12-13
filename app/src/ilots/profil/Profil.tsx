// Profil, blocs 1 à 4 (lot 3, F2) : carte d'identité, ADN, « vu juste ». Les réglages restent dans l'ancien code.
// Maquettes : docs/maquettes/lot3/profil*.html. Textes : docs/lot3-textes.md, section 3.
// L'ancien code reconstruit la page à chaque changement de données : l'état (dépliages, lectures serveur) vit hors du composant.
import { useEffect, useState } from 'preact/hooks';
import type { Model, Title } from '../../engine/engine';
import {
  ARCHETYPES,
  adn as calculerAdn,
  archetype as calculerArchetype,
  avatar as calculerAvatar,
  deception as calculerDeception,
  phrase as calculerPhrase,
  verification as calculerVuJuste,
  detailTrait,
  foisSur10,
} from '../../engine/profil';
import { actions, mesure } from '../actions';
import { installerSurcouche, useAbonnement } from '../flairplus/commun';
import { aFlairplus, lireMoi } from '../flairplus/logique';
import { ouvrirFeuille } from '../flairplus/serveur';
import { publierMonAdn } from '../social/partage';
import { boite } from '../store';
import { AvatarSvg } from './Avatar';
import { CaseEmailSemaine } from './CaseEmailSemaine';
import {
  arbitrer,
  etatProfil,
  fr1,
  ligneDeception,
  lireGarde,
  longueurBarre,
  motReel,
  TEINTES_AVATAR,
  texteAvantJustesse,
} from './logique';
import './profil.css';

installerSurcouche();

interface FlairData {
  state?: {
    titles?: Title[];
    profil?: { reglages?: Record<string, unknown> };
    compte?: { userId?: string | null };
  };
  saveSettings?: (p: Record<string, unknown>) => PromiseLike<unknown>;
}
const donnees = (): FlairData => {
  const w = window as unknown as { Flair?: { data?: FlairData } };
  return w.Flair?.data ?? {};
};

/** État du Profil qui survit à la reconstruction de la page. */
const UI = boite({
  adn: false,
  trait: null as string | null,
  definition: false,
  predictions: false,
  palette: false,
});
const maj = (p: Partial<ReturnType<typeof UI.get>>) => UI.set({ ...UI.get(), ...p });
/** Nouveau portrait vu pendant cette session (changement d'archétype). */
const NOUVEAU = boite<string | null>(null);
let vuEnvoye = false;
let recalculDemande = false;
let fiable: { v: boolean; t: number } | null = null;
window.addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#profil')) vuEnvoye = false;
});
window.addEventListener('flair:prediction-verifiee', () => {
  recalculDemande = true;
});

async function deceptionFiable(): Promise<boolean> {
  if (fiable && Date.now() - fiable.t < 5 * 60 * 1000) return fiable.v;
  let v = false;
  try {
    const w = window as unknown as {
      Flair?: {
        cloud?: { client?: { rpc(n: string): PromiseLike<{ data: unknown; error: unknown }> } };
      };
    };
    const r = await w.Flair?.cloud?.client?.rpc('deception_fiable');
    v = !r?.error && r?.data === true;
  } catch {
    v = false;
  }
  fiable = { v, t: Date.now() };
  return v;
}

function useBoite<T>(b: { get(): T; ecouter(f: (v: T) => void): unknown }): T {
  const [v, setV] = useState(b.get());
  useEffect(() => {
    setV(b.get());
    const off = b.ecouter(setV) as () => void;
    return () => {
      off();
    };
  }, [b]);
  return v;
}

function Barre({ effet, sens, sur }: { effet: number; sens: 'monte' | 'baisse'; sur: boolean }) {
  const l = longueurBarre(effet);
  return (
    <span class="pf-barre" aria-hidden="true" style={sur ? undefined : { opacity: 0.45 }}>
      <i
        style={
          sens === 'monte'
            ? {
                left: '60px',
                width: `${l}px`,
                background: 'var(--ok)',
                borderRadius: '0 4px 4px 0',
              }
            : {
                right: '60px',
                width: `${l}px`,
                background: 'var(--warn)',
                borderRadius: '4px 0 0 4px',
              }
        }
      />
      <b />
    </span>
  );
}

const libelleTrait = (nom: string, sens: string, force: string, sur: boolean): string =>
  sur
    ? `${nom} : ${sens === 'monte' ? 'monte' : 'baisse'} ta note, ${force === 'beaucoup' ? 'beaucoup' : 'un peu'}`
    : `${nom} : pas encore sûr`;

export function Profil(_props: Record<string, string> = {}) {
  const { etat } = useAbonnement();
  const ui = useBoite(UI);
  const nouveau = useBoite(NOUVEAU);
  const [notes, setNotes] = useState<number | null>(null);
  const [fiableLu, setFiableLu] = useState<boolean | null>(fiable ? fiable.v : null);

  useEffect(() => {
    let vivant = true;
    Promise.resolve(actions()?.resume())
      .then((r) => vivant && setNotes(r?.notes ?? 0))
      .catch(() => vivant && setNotes(0));
    return () => {
      vivant = false;
    };
  }, []);

  const model = (actions()?.modele() ?? null) as Model | null;
  const titres = (donnees().state?.titles ?? []).filter((t) => t && t.statut !== 'retire');
  const calcule = model && notes !== null;

  const adn = calcule ? calculerAdn(model, titres) : null;
  const courant = calcule ? calculerArchetype(model, notes) : null;
  const phrase = calcule ? calculerPhrase(model, notes) : null;
  const avatar = calcule ? calculerAvatar(model) : null;
  const vj = calculerVuJuste(titres);
  const dec = calculerDeception(titres);
  const regl = donnees().state?.profil?.reglages ?? {};

  // Archétype gardé dans les réglages : recalculé sur une série de 10 ou une prévision vérifiée.
  const choix = calcule
    ? arbitrer(lireGarde(regl.archetype), courant, notes, recalculDemande)
    : null;
  useEffect(() => {
    if (!choix) return;
    recalculDemande = false;
    if (choix.change) NOUVEAU.set(choix.cle ? ARCHETYPES[choix.cle].nom : null);
    if (choix.sauver && donnees().saveSettings) {
      void donnees().saveSettings?.({ archetype: choix.sauver });
      void publierMonAdn(); // les amis voient le nouvel archétype (jamais de notes)
    }
  }, [choix?.cle, choix?.sauver?.n, choix?.sauver?.cle]);

  const etatP = notes === null ? null : etatProfil(notes);
  useEffect(() => {
    if (etatP && !vuEnvoye) {
      vuEnvoye = true;
      mesure('profil_vu', { notes: notes ?? 0, etat: etatP });
    }
  }, [etatP]);

  // Taux de déception : lu seulement quand la liste des prédictions est ouverte.
  useEffect(() => {
    if (!ui.predictions || fiableLu !== null) return;
    let vivant = true;
    deceptionFiable().then((v) => vivant && setFiableLu(v));
    return () => {
      vivant = false;
    };
  }, [ui.predictions, fiableLu]);

  if (!calcule || !adn || !phrase || !avatar || etatP === null) {
    return <div class="pf-bloc" aria-busy="true" />;
  }

  const moi = lireMoi(etat.brut);
  const crayon = etat.flairplusActif || etat.abonne || aFlairplus(moi);
  const abonne = aFlairplus(moi);
  const teinteChoisie =
    typeof regl.avatar_teinte === 'number' ? (regl.avatar_teinte as number) : null;
  const arch = choix?.cle ? ARCHETYPES[choix.cle] : null;
  const forts = adn.forts;
  const lignesVisibles = ui.adn ? adn.lignes : forts;
  const provisoire = etatP === 'provisoire';
  const justeX = vj.n >= 10 ? foisSur10(vj.v) : null;
  const decLigne = ligneDeception(dec, fiableLu === true, foisSur10);

  const aSaisirCrayon = () => {
    if (abonne) maj({ palette: !ui.palette });
    else ouvrirFeuille('avatar');
  };

  return (
    <div class="pf-bloc" data-pf="profil" data-etat={etatP}>
      {/* 1. Carte d'identité */}
      <section class="pf-carte pf-premier" aria-label="Ton archétype">
        {etatP === 'debutant' ? (
          <>
            <div class="pf-id">
              <div class="pf-av">
                <AvatarSvg a={avatar} teinte={teinteChoisie} libelle="Avatar" />
              </div>
              <p>Pas encore assez de notes pour te cerner.</p>
            </div>
            <a class="pf-btn pf-btn-p" href="#noter">
              Note 10 titres
            </a>
          </>
        ) : (
          <>
            <div class="pf-id">
              <div class="pf-av">
                <AvatarSvg
                  a={avatar}
                  teinte={teinteChoisie}
                  libelle={`Avatar : ${arch?.nom ?? ''}`}
                />
                {crayon && (
                  <button
                    type="button"
                    class="pf-crayon"
                    aria-label="Modifier mon avatar"
                    data-pf="crayon"
                    onClick={aSaisirCrayon}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4 20l1-4L16.500 4.500a2.100 2.100 0 013 3L8 19z" />
                    </svg>
                  </button>
                )}
              </div>
              <div>
                {provisoire ? (
                  <p class="pf-petit pf-gras">Premier portrait</p>
                ) : (
                  <p class="pf-petit pf-gras">Ton archétype</p>
                )}
                <h2 class="pf-archetype" data-pf="archetype">
                  {arch?.nom}
                </h2>
              </div>
            </div>
            {nouveau && !provisoire && (
              <p class="pf-nouveau" role="status">
                Nouveau portrait : {nouveau}
              </p>
            )}
            {provisoire && <p class="pf-petit">Il se précisera avec tes notes.</p>}
            {ui.palette && abonne && (
              <fieldset class="pf-palette">
                <legend class="sr">Modifier mon avatar</legend>
                {TEINTES_AVATAR.map((t) => (
                  <button
                    key={t}
                    type="button"
                    class="pf-pastille-c"
                    aria-label={`Couleur ${TEINTES_AVATAR.indexOf(t) + 1}`}
                    aria-pressed={teinteChoisie === t}
                    style={{ background: `hsl(${t} 85% 60%)` }}
                    onClick={() => void donnees().saveSettings?.({ avatar_teinte: t })}
                  />
                ))}
              </fieldset>
            )}
            <div class="pf-phrase">
              {phrase.lignes.map((l, i) => (
                <p key={l} class={!provisoire && i === 2 && phrase.dix ? 'pf-gras' : undefined}>
                  {l}
                </p>
              ))}
            </div>
          </>
        )}
      </section>

      {/* 2. ADN */}
      <section class="pf-carte" id="adn" aria-labelledby="pf-adn-t">
        <h2 id="pf-adn-t">Ce que tu aimes</h2>
        <p class="pf-petit">Ce qui fait monter ou baisser ta note.</p>
        {etatP === 'debutant' || forts.length === 0 ? (
          <p class="pf-vide" data-pf="adn-vide">
            Note 10 titres pour voir ce qui fait monter ou baisser ta note.
          </p>
        ) : (
          <>
            <ul class="pf-traits">
              {lignesVisibles.map((l) => {
                const ouvert = ui.adn && ui.trait === l.k;
                const corps = (
                  <>
                    <b class="pf-nom">{l.nom}</b>
                    <Barre effet={l.effet} sens={l.sens} sur={l.sur} />
                    <span class="pf-petit pf-force">
                      {l.force === 'beaucoup' ? 'beaucoup' : 'un peu'}
                    </span>
                  </>
                );
                const lib = libelleTrait(l.nom, l.sens, l.force, l.sur);
                return (
                  <li key={l.k} class="pf-trait" data-k={l.k}>
                    {ui.adn ? (
                      <button
                        type="button"
                        class="pf-trait-l"
                        aria-label={lib}
                        aria-expanded={ouvert}
                        onClick={() => {
                          if (!ouvert) mesure('explication_ouverte', { quoi: 'trait' });
                          maj({ trait: ouvert ? null : l.k });
                        }}
                      >
                        {corps}
                      </button>
                    ) : (
                      <div class="pf-trait-l">
                        <span class="sr">{lib}</span>
                        {corps}
                      </div>
                    )}
                    {ui.adn && <p class="pf-petit pf-ligne-t">{l.ligne}</p>}
                    {ouvert && <p class="pf-detail">{detailTrait(l)}</p>}
                  </li>
                );
              })}
            </ul>
            <p class="pf-petit pf-legende">À gauche, il baisse ta note. À droite, il la monte.</p>
            {ui.adn && <p class="pf-petit">Barre pâle : on n’est pas encore sûr.</p>}
            {forts.length < 3 && (
              <>
                <p class="pf-petit">On ne montre que les traits sûrs.</p>
                <a class="pf-lien" href="#noter">
                  Note 10 titres pour en voir plus.
                </a>
              </>
            )}
            <button
              type="button"
              class="pf-btn pf-btn-s"
              data-pf="adn-bouton"
              aria-expanded={ui.adn}
              onClick={() => {
                if (!ui.adn) mesure('explication_ouverte', { quoi: 'adn' });
                maj({ adn: !ui.adn, trait: null });
              }}
            >
              {ui.adn ? 'Replier' : 'Voir tout ce que tu aimes'}
            </button>
          </>
        )}
      </section>

      {/* 3. Vu juste */}
      <section class="pf-carte" id="justesse" aria-labelledby="pf-j-t">
        {justeX === null ? (
          <>
            <h2 id="pf-j-t">{texteAvantJustesse(vj.n)}</h2>
          </>
        ) : (
          <>
            <div class="pf-j-tete">
              <h2 id="pf-j-t">On a vu juste {justeX} fois sur 10 pour toi</h2>
              <button
                type="button"
                class="pf-aide"
                aria-label="Comment on compte"
                aria-expanded={ui.definition}
                onClick={() => {
                  if (!ui.definition) mesure('explication_ouverte', { quoi: 'justesse' });
                  maj({ definition: !ui.definition });
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M9.500 9.500a2.500 2.500 0 115 .5c0 1.500-2.500 2-2.500 3.500M12 17h.01" />
                </svg>
              </button>
            </div>
            <p class="pf-petit">Sur tes {vj.n} prévisions vérifiées.</p>
            {ui.definition && (
              <p class="pf-petit">
                On compte les titres que tu as notés quand notre note prévue était à moins de 1,5
                point de la tienne.
              </p>
            )}
            <p class="pf-petit">Plus tu notes, plus on vise juste.</p>
            <button
              type="button"
              class="pf-btn pf-btn-s"
              data-pf="pred-bouton"
              aria-expanded={ui.predictions}
              onClick={() => {
                if (!ui.predictions) mesure('explication_ouverte', { quoi: 'predictions' });
                maj({ predictions: !ui.predictions });
              }}
            >
              {ui.predictions ? 'Replier' : 'Voir mes 5 dernières prévisions'}
            </button>
            {ui.predictions && (
              <div class="pf-preds" data-pf="preds">
                <ul>
                  {vj.dernieres.map((p) => (
                    <li key={p.id}>
                      <span
                        class="pf-marque"
                        role="img"
                        aria-label={p.juste ? 'Vu juste' : 'On corrige'}
                      >
                        {p.juste ? '✓' : '✗'}
                      </span>
                      <span>
                        <span class="pf-pt">{p.titre}</span>
                        <span class="pf-petit pf-pl">
                          Prévu {fr1(p.prevu)} · {motReel(p.etoiles, p.reel)} ·{' '}
                          {p.juste ? 'vu juste' : 'on corrige'}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
                {decLigne && (
                  <div class="pf-dec" data-pf="deception">
                    <h3>{decLigne.titre}</h3>
                    <p class="pf-petit">Déçu : tu as mis moins de 6 sur 10.</p>
                    {decLigne.trop && (
                      <>
                        <p>C'est trop. Affine ton profil pour qu'il vise mieux.</p>
                        <a class="pf-lien" href="#noter">
                          Affiner ton profil : 10 titres
                        </a>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {/* 4. E-mail de la semaine (lot 5) */}
      <CaseEmailSemaine uid={donnees().state?.compte?.userId ?? null} />
    </div>
  );
}
