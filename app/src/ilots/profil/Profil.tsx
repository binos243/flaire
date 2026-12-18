// Profil, blocs 1 à 4 (lot 3, F2) : carte d'identité, ADN, « vu juste ». Les réglages restent dans l'ancien code.
// Maquettes : docs/maquettes/lot3/profil*.html. Textes : docs/lot3-textes.md, section 3.
// L'ancien code reconstruit la page à chaque changement de données : l'état (dépliages, lectures serveur) vit hors du composant.
import { useEffect, useState } from 'preact/hooks';
import type { Model, Title } from '../../engine/engine';
import { persoDe, titreParfaitPossible } from '../../engine/personnages';
import {
  ARCHETYPES,
  adn as calculerAdn,
  archetype as calculerArchetype,
  avatar as calculerAvatar,
  phrase as calculerPhrase,
  reussites as calculerReussites,
  verification as calculerVuJuste,
  foisSur10,
} from '../../engine/profil';
import { L } from '../accueil/legacy';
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
  gouts as calculerGouts,
  etatProfil,
  fr1,
  lignesGouts,
  lireGarde,
  montrerChiffre,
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
    compte?: { userId?: string | null; anonyme?: boolean };
  };
  saveSettings?: (p: Record<string, unknown>) => PromiseLike<unknown>;
}
const donnees = (): FlairData => {
  const w = window as unknown as { Flair?: { data?: FlairData } };
  return w.Flair?.data ?? {};
};

/** État du Profil qui survit à la reconstruction de la page. */
const UI = boite({
  definition: false,
  predictions: false,
  palette: false,
  /** Compte sans e-mail : l'avertissement avant la déconnexion est ouvert. */
  sortie: false,
});
const maj = (p: Partial<ReturnType<typeof UI.get>>) => UI.set({ ...UI.get(), ...p });
/** Nouveau portrait vu pendant cette session (changement d'archétype). */
const NOUVEAU = boite<string | null>(null);
let vuEnvoye = false;
let recalculDemande = false;
window.addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#profil')) vuEnvoye = false;
});
window.addEventListener('flair:prediction-verifiee', () => {
  recalculDemande = true;
});

/** Garde l'adresse du compte sur l'appareil pour préremplir la connexion de l'espace admin (jamais dans une adresse web). */
function memoriserMailAdmin(): void {
  try {
    const w = window as unknown as {
      Flair?: { data?: { state?: { compte?: { email?: string } } } };
    };
    const mail = w.Flair?.data?.state?.compte?.email;
    if (mail) localStorage.setItem('seriiz-admin-mail', mail);
  } catch {
    /* sans stockage, la page admin demande l'adresse */
  }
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

/** E-mail de la semaine coupé pour l'instant (demande d'Aubin). */
const ENVOI_EMAILS = false;

export function Profil(_props: Record<string, string> = {}) {
  const { etat } = useAbonnement();
  const ui = useBoite(UI);
  const nouveau = useBoite(NOUVEAU);
  const [notes, setNotes] = useState<number | null>(null);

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
  const courant = calcule ? calculerArchetype(model, notes, titres) : null;
  const phrase = calcule ? calculerPhrase(model, notes, titres) : null;
  const avatar = calcule ? calculerAvatar(model) : null;
  const vj = calculerVuJuste(titres);
  const retenu = lignesGouts(titres);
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

  if (!calcule || !adn || !phrase || !avatar || etatP === null) {
    return <div class="pf-bloc" aria-busy="true" />;
  }

  const moi = lireMoi(etat.brut);
  const crayon = etat.flairplusActif || etat.abonne || aFlairplus(moi);
  const abonne = aFlairplus(moi);
  const teinteChoisie =
    typeof regl.avatar_teinte === 'number' ? (regl.avatar_teinte as number) : null;
  const arch = choix?.cle ? ARCHETYPES[choix.cle] : null;
  const g = calculerGouts(adn.lignes);
  const perso = choix?.cle ? persoDe(choix.cle) : null;
  const refParfait = perso ? (L().libraryTitle?.(perso.titre) ?? null) : null;
  const titreParfait = titreParfaitPossible(refParfait as Title | null, titres) ? refParfait : null;
  const posterBrut = titreParfait?.poster;
  const affiche =
    typeof posterBrut === 'string' && posterBrut.startsWith('https://image.tmdb.org/')
      ? posterBrut
      : null;
  const bonnes = calculerReussites(titres, 5);
  const anonyme = donnees().state?.compte?.anonyme === true;
  const provisoire = etatP === 'provisoire';
  const justeX = vj.n >= 10 ? foisSur10(vj.v) : null;
  const chiffre = montrerChiffre(justeX);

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
            {perso && titreParfait && (
              <div class="pf-parfait" data-pf="titre-parfait">
                {affiche && <img src={affiche} alt="" loading="lazy" width="72" height="108" />}
                <div class="pf-parfait-t">
                  <p class="pf-petit">Ton titre parfait</p>
                  <p class="pf-perso-n">{titreParfait.titre}</p>
                  <p class="pf-petit">Avec {perso.acteur}</p>
                  <p class="pf-petit" data-pf="perso">
                    {perso.pourquoi}
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* 2. Ce que tu aimes : le positif d'abord, le négatif ensuite */}
      <section class="pf-carte" id="adn" aria-labelledby="pf-adn-t">
        <h2 id="pf-adn-t">Ce que tu aimes</h2>
        {etatP === 'debutant' || g.aime.length === 0 ? (
          <p class="pf-vide" data-pf="adn-vide">
            Note 10 titres pour voir ce que tu aimes.
          </p>
        ) : (
          <>
            <ul class="pf-aime" data-pf="aime">
              {g.aime.map((x) => (
                <li key={x.k} data-k={x.k}>
                  <span class="pf-coeur" aria-hidden="true">
                    ♥
                  </span>
                  <span>{x.texte}</span>
                </li>
              ))}
            </ul>
            {g.moins.length > 0 && (
              <div class="pf-moins" data-pf="moins">
                <h3>Ce qui te plaît moins</h3>
                <ul>
                  {g.moins.map((x) => (
                    <li key={x.k} data-k={x.k}>
                      {x.texte}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {g.aime.length < 3 && (
              <a class="pf-lien" href="#noter">
                Note 10 titres pour en voir plus.
              </a>
            )}
          </>
        )}
      </section>

      {/* 2 bis. Ce que Seriiz a retenu des raisons données en notant */}
      {retenu.length > 0 && (
        <section class="pf-carte" id="raisons" aria-labelledby="pf-raisons-t">
          <h2 id="pf-raisons-t">Ce que Seriiz a retenu de tes raisons</h2>
          <p class="pf-petit">Chaque raison que tu donnes en notant change tes recommandations.</p>
          <ul class="pf-retenu" data-pf="raisons">
            {retenu.map((x) => (
              <li key={x.cle} data-k={x.cle}>
                {x.texte}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 3. On a vu juste : seulement les réussites. Une prévision ratée n'affiche rien. */}
      {(chiffre || bonnes.length > 0 || vj.n === 0) && (
        <section class="pf-carte" id="justesse" aria-labelledby="pf-j-t">
          {vj.n === 0 ? (
            <h2 id="pf-j-t">{texteAvantJustesse(0)}</h2>
          ) : (
            <>
              <div class="pf-j-tete">
                <h2 id="pf-j-t">
                  {chiffre ? `On a vu juste ${justeX} fois sur 10 pour toi` : 'On a vu juste'}
                </h2>
                {chiffre && (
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
                )}
              </div>
              {chiffre && ui.definition && (
                <p class="pf-petit">
                  On compte les titres que tu as notés quand notre note prévue était à moins de 1,5
                  point de la tienne.
                </p>
              )}
              <ul class="pf-preds-liste" data-pf="preds">
                {bonnes.map((p) => (
                  <li key={p.id}>
                    <span class="pf-marque" role="img" aria-label="Vu juste">
                      ✓
                    </span>
                    <span>
                      <span class="pf-pt">{p.titre}</span>
                      <span class="pf-petit pf-pl">
                        Prévu {fr1(p.prevu)} · {motReel(p.etoiles, p.reel)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              <p class="pf-petit">Plus tu notes, plus on vise juste.</p>
            </>
          )}
        </section>
      )}

      {/* 4. E-mail de la semaine (lot 5) */}
      {ENVOI_EMAILS && <CaseEmailSemaine uid={donnees().state?.compte?.userId ?? null} />}

      {/* 5. Compte : déconnexion bien visible, et accès à l'espace admin pour l'administrateur seulement */}
      <section class="pf-carte pf-compte" aria-label="Compte">
        {actions()?.estAdmin?.() && (
          <a
            class="pf-btn pf-btn-s"
            data-pf="admin"
            href="admin/"
            onClick={() => memoriserMailAdmin()}
          >
            Espace admin
          </a>
        )}
        {anonyme && ui.sortie ? (
          <div
            class="pf-sortie"
            data-pf="sortie-avertissement"
            role="alertdialog"
            aria-labelledby="pf-s-t"
          >
            <h3 id="pf-s-t">Tu vas perdre tes résultats</h3>
            <p class="pf-petit">
              Sans e-mail, rien n’est gardé : tes notes et tes recommandations disparaissent si tu
              te déconnectes.
            </p>
            <button
              type="button"
              class="pf-btn pf-btn-p"
              data-pf="sortie-email"
              onClick={() => {
                maj({ sortie: false });
                void actions()?.garder?.('profil');
              }}
            >
              Ajouter mon e-mail
            </button>
            <button
              type="button"
              class="pf-btn pf-btn-s"
              data-pf="sortie-quand-meme"
              onClick={() => actions()?.deconnecter?.()}
            >
              Me déconnecter quand même
            </button>
            <button type="button" class="pf-lien" onClick={() => maj({ sortie: false })}>
              Annuler
            </button>
          </div>
        ) : (
          <button
            type="button"
            class="pf-btn pf-btn-s"
            data-pf="deconnexion"
            onClick={() => (anonyme ? maj({ sortie: true }) : actions()?.deconnecter?.())}
          >
            Se déconnecter
          </button>
        )}
      </section>
    </div>
  );
}
