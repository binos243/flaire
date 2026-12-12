// Parcours Noter (lot 1) : accueil, série de 10 un titre à la fois, récompense.
// Parle à l'ancien code uniquement par window.Flair.actions (src/ilots/actions.ts).
import { useEffect, useRef, useState } from 'preact/hooks';
import { actions, type Etoiles, mesure, type Resume, type Titre } from './actions';
import { EmplacementPub } from './EmplacementPub';
import { useAbonnement } from './flairplus/commun';
import { lireMoi } from './flairplus/logique';
import { OffreEssai, offreAFaire } from './flairplus/OffreEssai';
import { assurerCompte, compterSerieFaite, etat, maj, seriesFaites } from './noter/etat';
import {
  annuler,
  comparer,
  compteurs,
  courant,
  demarrer,
  type Genre,
  libelleBouton,
  ligneFiabilite,
  ligneTrait,
  MOTS,
  memoriserAvant,
  type Reponse,
  repondre,
  type Serie,
  TAILLE_SERIE,
  terminee,
  texteReponse,
  titreRecompense,
} from './noter/logique';
import './noter.css';

const ORIGINE = 'noter';
const DELAI_ANNULER = 5000;
/** Actions en cours par titre : `annuler` attend la fin de l'action pour avoir l'état d'avant. */
const enCours = new Map<string, Promise<unknown>>();

function useEtat() {
  const [e, setE] = useState(etat.get());
  useEffect(() => etat.ecouter(setE), []);
  return e;
}

function useHorsLigne(): boolean {
  const [hors, setHors] = useState(typeof navigator !== 'undefined' && navigator.onLine === false);
  useEffect(() => {
    const a = () => setHors(true);
    const b = () => setHors(false);
    window.addEventListener('offline', a);
    window.addEventListener('online', b);
    return () => {
      window.removeEventListener('offline', a);
      window.removeEventListener('online', b);
    };
  }, []);
  return hors;
}

async function lireResume(): Promise<Resume | null> {
  try {
    return (await actions()?.resume()) ?? null;
  } catch {
    return null;
  }
}

async function chercherFile(): Promise<Titre[]> {
  try {
    return (await actions()?.fileNoter(TAILLE_SERIE)) ?? [];
  } catch {
    return [];
  }
}

async function lancer(titres: Titre[]) {
  const avant = await lireResume();
  maj({
    phase: 'serie',
    serie: demarrer(titres, avant, Date.now(), seriesFaites() === 0),
    apres: null,
    restaure: false,
  });
}

function Affiche({ t, grand }: { t: Titre; grand?: boolean }) {
  const [ko, setKo] = useState(false);
  const classe = `nt-affiche${grand ? ' nt-affiche-g' : ''}`;
  return (
    <div class={classe}>
      {t.poster && !ko ? (
        <img src={t.poster} alt="" loading="lazy" onError={() => setKo(true)} />
      ) : (
        <span class="nt-affiche-texte">{t.titre}</span>
      )}
    </div>
  );
}

function Accueil() {
  const [resume, setResume] = useState<Resume | null>(null);
  const [file, setFile] = useState<Titre[] | null>(null);
  useEffect(() => {
    let vivant = true;
    lireResume().then((r) => vivant && setResume(r));
    chercherFile().then((f) => vivant && setFile(f));
    return () => {
      vivant = false;
    };
  }, []);
  const notes = resume?.notes ?? 0;
  const fiab = resume?.fiabilite;
  const sur10 = typeof fiab === 'number' ? Math.round(fiab * 10) : null;
  return (
    <section class="nt-accueil" aria-labelledby="nt-titre">
      <h1 id="nt-titre" class="nt-h1">
        Noter
      </h1>
      {resume && notes === 0 ? (
        <>
          <p class="nt-compteur-zero">Pas encore de note</p>
          <p class="nt-aide">Dis ce que tu penses de 10 titres. Flair prédira mieux tes notes.</p>
        </>
      ) : (
        <p class="nt-compteur" aria-live="polite">
          <b>{resume ? notes : ''}</b>
          <span>{notes === 1 ? ' note' : ' notes'}</span>
        </p>
      )}
      {resume && notes > 0 && (
        <div class="nt-fiab">
          <p>
            {sur10 === null ? (
              'Ton profil se précise. Continue de noter.'
            ) : (
              <>
                Ton profil est fiable <b>{sur10} fois sur 10</b>.
              </>
            )}
          </p>
          {sur10 !== null && <p class="nt-petit">Plus tu notes, plus Flair vise juste.</p>}
          {sur10 !== null && (
            <div class="nt-jauge" role="img" aria-label={`Fiabilité du profil : ${sur10} sur 10`}>
              <i style={{ width: `${sur10 * 10}%` }} />
            </div>
          )}
        </div>
      )}
      {file === null && (
        <p class="nt-aide" aria-live="polite">
          Je prépare tes titres…
        </p>
      )}
      {file !== null && file.length === 0 && (
        <p class="nt-vide">Tu as tout noté pour l'instant. Reviens bientôt.</p>
      )}
      {file !== null && file.length > 0 && (
        <div class="nt-fixe">
          <button type="button" class="nt-btn nt-btn-p" onClick={() => lancer(file)}>
            {libelleBouton(file.length)}
          </button>
        </div>
      )}
    </section>
  );
}

function EcranSerie({ s, restaure }: { s: Serie; restaure: boolean }) {
  const hors = useHorsLigne();
  const [toast, setToast] = useState<Reponse | null>(null);
  const minuteur = useRef<number | undefined>(undefined);
  const t = courant(s);

  useEffect(() => () => window.clearTimeout(minuteur.current), []);

  function montrer(r: Reponse) {
    window.clearTimeout(minuteur.current);
    setToast(r);
    minuteur.current = window.setTimeout(() => setToast(null), DELAI_ANNULER);
  }

  function repondreA(genre: Genre, etoiles?: Etoiles) {
    const a = actions();
    const cur = courant(s);
    if (!a || !cur) return;
    const id = cur.id;
    const suivante = repondre(s, genre, etoiles);
    const r = suivante.reponses[suivante.reponses.length - 1] as Reponse;
    const p: Promise<unknown> =
      genre === 'note' && etoiles
        ? a.noter(id, etoiles, ORIGINE)
        : a.marquer(
            id,
            genre === 'envie' ? 'a_voir' : genre === 'pas_vu' ? 'passe' : 'deja_vu',
            ORIGINE,
          );
    const suivi = p.then(
      (avant) => {
        const e = etat.get();
        if (e.serie && e.serie.debut === s.debut)
          maj({ serie: memoriserAvant(e.serie, id, avant) });
        return avant;
      },
      () => undefined,
    );
    enCours.set(id, suivi);
    maj({ serie: suivante, restaure: false });
    montrer(r);
    if (terminee(suivante)) void finir(suivante);
  }

  async function defaire() {
    window.clearTimeout(minuteur.current);
    setToast(null);
    const { serie, reponse } = annuler(etat.get().serie ?? s);
    if (!reponse) return;
    maj({ phase: 'serie', serie, restaure: false });
    await enCours.get(reponse.id);
    const courante = etat.get().serie;
    const avant = courante?.reponses.find((r) => r.id === reponse.id)?.avant ?? reponse.avant;
    try {
      await actions()?.annuler(reponse.id, avant);
    } catch {
      /* l'ancien code garde l'état */
    }
  }

  if (!t) return null;
  const n = s.titres.length;
  const aides = s.premiere && s.index < 3;
  const sousTitre = [t.type === 'serie' ? 'Série' : t.type === 'film' ? 'Film' : null, t.annee]
    .filter(Boolean)
    .join(' · ');
  return (
    <section class="nt-serie" aria-label="Série de titres à noter">
      <header class="nt-haut">
        <button type="button" class="nt-retour" onClick={defaire} disabled={s.index === 0}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m15 5-7 7 7 7" />
          </svg>
          Retour
        </button>
        <span class="nt-prog" role="img" aria-label={`Titre ${s.index + 1} sur ${n}`}>
          {s.index + 1} / {n}
        </span>
      </header>
      <div class="nt-barre" aria-hidden="true">
        {s.titres.map((x, i) => (
          <i key={x.id} class={i < s.index ? 'ok' : i === s.index ? 'on' : ''} />
        ))}
      </div>
      {restaure && (
        <p class="nt-bandeau">
          On reprend à {s.index + 1} / {n}.
        </p>
      )}
      {hors && <p class="nt-bandeau">Hors connexion. Tes réponses sont gardées.</p>}
      <Affiche t={t} grand />
      <div class="nt-titre">
        <h2>{t.titre}</h2>
        {sousTitre && <p class="nt-petit">{sousTitre}</p>}
      </div>
      <p class="nt-question">Et toi, tu en penses quoi ?</p>
      <div class="nt-notes">
        {MOTS.map((m) => (
          <button
            type="button"
            key={m.etoiles}
            class="nt-note"
            data-etoiles={m.etoiles}
            onClick={() => repondreA('note', m.etoiles)}
          >
            {m.mot}
          </button>
        ))}
      </div>
      <div class="nt-autres">
        <Autre
          genre="deja_vu"
          mot="Déjà vu"
          aide="Vu, sans avis à donner"
          visible={aides}
          onClick={repondreA}
        />
        <Autre
          genre="pas_vu"
          mot="Pas vu"
          aide="Je ne connais pas"
          visible={aides}
          onClick={repondreA}
        />
        <Autre
          genre="envie"
          mot="Envie de le voir"
          aide="Je le garde pour plus tard"
          visible={aides}
          onClick={repondreA}
        />
      </div>
      {toast && (
        <div class="nt-toast" role="status">
          <span>{texteReponse(toast)}</span>
          <button type="button" onClick={defaire}>
            Annuler
          </button>
        </div>
      )}
    </section>
  );
}

function Autre(p: {
  genre: Genre;
  mot: string;
  aide: string;
  visible: boolean;
  onClick: (g: Genre) => void;
}) {
  return (
    <div class="nt-autre">
      <button
        type="button"
        data-genre={p.genre}
        aria-describedby={`nt-aide-${p.genre}`}
        onClick={() => p.onClick(p.genre)}
      >
        {p.mot}
      </button>
      <p id={`nt-aide-${p.genre}`} class={p.visible ? 'nt-aide-bouton' : 'nt-sr'}>
        {p.aide}
      </p>
    </div>
  );
}

/** Fin de série : attend les actions en cours, relit le résumé, mesure une seule fois. */
async function finir(s: Serie) {
  await Promise.all(s.titres.map((t) => enCours.get(t.id)));
  const apres = await lireResume();
  const e = etat.get();
  if (!e.serie || e.serie.debut !== s.debut || !terminee(e.serie)) return;
  maj({ phase: 'recompense', apres });
  if (e.mesuree !== s.debut) {
    const c = compteurs(e.serie);
    mesure('serie_notee', { n: e.serie.reponses.length, ...c });
    compterSerieFaite();
    maj({ mesuree: s.debut });
  }
}

function Recompense({ s, apres }: { s: Serie; apres: Resume | null }) {
  const [file, setFile] = useState<Titre[] | null>(null);
  useEffect(() => {
    let vivant = true;
    chercherFile().then((f) => vivant && setFile(f));
    return () => {
      vivant = false;
    };
  }, []);
  const utiles = s.reponses.filter((r) => r.genre === 'note').length;
  const c = comparer(s.avant, apres, utiles);
  const encore = file && file.length > 0 ? file : null;
  // Offre d'essai à 30 notes (relance à 60) : à la place de la bannière pub ce jour-là, jamais avant 30 notes.
  const { etat } = useAbonnement();
  const palier =
    etat.charge && etat.flairplusActif
      ? offreAFaire(s.avant?.notes ?? null, apres?.notes ?? null, lireMoi(etat.brut).essaiPossible)
      : null;
  return (
    <section class="nt-recompense" aria-labelledby="nt-rec">
      <h1 id="nt-rec" class="nt-h1">
        {titreRecompense(c, s.titres.length)}
      </h1>
      <div class="nt-panneau">
        <p class="nt-ligne-trait">{ligneTrait(c.bouge)}</p>
        {c.bouge.sorte !== 'merci' && (
          <p class="nt-petit">Plus un goût est marqué, plus il compte dans tes recommandations.</p>
        )}
        {c.bouge.sorte !== 'merci' && <p class="nt-fiab-ligne">{ligneFiabilite(c)}</p>}
      </div>
      <div class="nt-actions">
        {encore ? (
          <button type="button" class="nt-btn nt-btn-p" onClick={() => lancer(encore)}>
            {libelleBouton(encore.length)}
          </button>
        ) : (
          file && <p class="nt-vide">Tu as tout noté pour l'instant. Reviens bientôt.</p>
        )}
        <button
          type="button"
          class="nt-btn"
          onClick={() => {
            maj({ phase: 'accueil', serie: null, apres: null });
            location.hash = '#pour-toi';
          }}
        >
          Voir mes recommandations
        </button>
      </div>
      <div class="nt-pub">
        {palier ? (
          <OffreEssai palier={palier} />
        ) : (
          etat.charge && <EmplacementPub lieu="recompense" />
        )}
      </div>
    </section>
  );
}

export function NoterSerie(_props: Record<string, string> = {}) {
  assurerCompte();
  const e = useEtat();
  if (e.phase === 'serie' && e.serie && !terminee(e.serie))
    return <EcranSerie s={e.serie} restaure={e.restaure} />;
  if (e.phase === 'serie' && e.serie && terminee(e.serie)) {
    // Série finie mais récompense pas encore prête (départ pendant la fin) : on la termine.
    void finir(e.serie);
    return <p class="nt-bandeau">Un instant…</p>;
  }
  if (e.phase === 'recompense' && e.serie) return <Recompense s={e.serie} apres={e.apres} />;
  return <Accueil />;
}
