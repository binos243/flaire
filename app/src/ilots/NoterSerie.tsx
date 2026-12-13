// Parcours Noter (lot 1) : accueil, série de 10 un titre à la fois, récompense.
// Parle à l'ancien code uniquement par window.Flair.actions (src/ilots/actions.ts).
import { useEffect, useRef, useState } from 'preact/hooks';
import { actions, type Etoiles, mesure, type Resume, type Titre } from './actions';
import { EmplacementPub } from './EmplacementPub';
import { useAbonnement } from './flairplus/commun';
import { lireMoi } from './flairplus/logique';
import { OffreEssai, offreAFaire } from './flairplus/OffreEssai';
import { LogoPlateforme } from './LogoPlateforme';
import {
  assurerCompte,
  compterSerieFaite,
  demanderEmail,
  estAnonyme,
  etat,
  maj,
  seriesFaites,
} from './noter/etat';
import {
  annuler,
  comparer,
  compteurs,
  demarrer,
  type Genre,
  libelleBouton,
  ligneFiabilite,
  ligneReponse,
  ligneTrait,
  MOTS,
  memoriserAvant,
  nbOuverts,
  type Reponse,
  repondreA,
  reponseDe,
  type Serie,
  TAILLE_SERIE,
  terminee,
  texteReponse,
  titreRecompense,
  titreVerrou,
} from './noter/logique';
import { donnees } from './store';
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

/** Vrai tant que le compte est anonyme ; se met à jour sans recharger dès que l'e-mail est confirmé. */
function useAnonyme(): boolean {
  const [a, setA] = useState(estAnonyme());
  useEffect(() => {
    const relire = () => setA(estAnonyme());
    relire();
    const fin = donnees.ecouter(relire);
    const minuteur = window.setInterval(relire, 1000);
    window.addEventListener('flair:accueil-fini', relire);
    return () => {
      fin();
      window.clearInterval(minuteur);
      window.removeEventListener('flair:accueil-fini', relire);
    };
  }, []);
  return a;
}

/** Arrivée : les 10 titres à noter se chargent et la liste s'affiche, sans bouton intermédiaire. */
function Accueil() {
  const [vide, setVide] = useState(false);
  useEffect(() => {
    let vivant = true;
    chercherFile().then((f) => {
      if (!vivant) return;
      if (f.length > 0) void lancer(f);
      else setVide(true);
    });
    return () => {
      vivant = false;
    };
  }, []);
  return (
    <section class="nt-accueil" aria-labelledby="nt-titre">
      <EnTete notes={null} />
      {!vide && (
        <p class="nt-aide" aria-live="polite">
          Je prépare tes titres…
        </p>
      )}
      {vide && <p class="nt-vide">Tu as tout noté pour l'instant. Reviens bientôt.</p>}
    </section>
  );
}

function EnTete({ notes }: { notes: number | null }) {
  return (
    <>
      <h1 id="nt-titre" class="nt-h1">
        Noter
      </h1>
      <p class="nt-aide">
        Note les films et séries que tu as vus. Chaque note rend tes recommandations plus justes.
      </p>
      {notes !== null && (
        <p class="nt-compteur" aria-live="polite">
          <b>{notes}</b>
          <span>{notes <= 1 ? ' titre noté' : ' titres notés'}</span>
        </p>
      )}
    </>
  );
}

function Ligne({
  t,
  reponse,
  onRepondre,
}: {
  t: Titre;
  reponse: Reponse | null;
  onRepondre: (id: string, genre: Genre, etoiles?: Etoiles) => void;
}) {
  const sousTitre = [t.type === 'serie' ? 'Série' : t.type === 'film' ? 'Film' : null, t.annee]
    .filter(Boolean)
    .join(' · ');
  return (
    <li class={`nt-ligne${reponse ? ' nt-ligne-faite' : ''}`} data-id={t.id}>
      <Affiche t={t} />
      <div class="nt-l-corps">
        <h2 class="nt-l-titre">{t.titre}</h2>
        <p class="nt-petit nt-l-sous">
          {sousTitre}
          {(t.plateformes ?? []).slice(0, 2).map((p) => (
            <LogoPlateforme key={p} nom={p} taille={18} />
          ))}
        </p>
        {reponse ? (
          <p class="nt-l-reponse" role="status">
            {ligneReponse(reponse)}
          </p>
        ) : (
          <>
            {t.dejaVu && <p class="nt-l-vu">Tu l'as vu : quelle note ?</p>}
            <div class="nt-notes">
              {MOTS.map((m) => (
                <button
                  type="button"
                  key={m.etoiles}
                  class="nt-note"
                  data-etoiles={m.etoiles}
                  onClick={() => onRepondre(t.id, 'note', m.etoiles)}
                >
                  {m.mot}
                </button>
              ))}
            </div>
            <div class="nt-autres">
              <button type="button" data-genre="pas_vu" onClick={() => onRepondre(t.id, 'pas_vu')}>
                Pas vu
              </button>
              <button type="button" data-genre="envie" onClick={() => onRepondre(t.id, 'envie')}>
                À voir
              </button>
              <button
                type="button"
                data-genre="deja_vu"
                onClick={() => onRepondre(t.id, 'deja_vu')}
              >
                Vu, je ne sais plus
              </button>
            </div>
          </>
        )}
      </div>
    </li>
  );
}

function EcranSerie({ s, restaure }: { s: Serie; restaure: boolean }) {
  const hors = useHorsLigne();
  const anonyme = useAnonyme();
  const [toast, setToast] = useState<Reponse | null>(null);
  const minuteur = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(minuteur.current), []);

  // Série finie (tous les titres ouverts répondus) : la récompense, une seule fois par série.
  const fini = terminee(s, anonyme);
  useEffect(() => {
    if (fini) void finir(s);
  }, [fini, s]);

  function montrer(r: Reponse) {
    window.clearTimeout(minuteur.current);
    setToast(r);
    minuteur.current = window.setTimeout(() => setToast(null), DELAI_ANNULER);
  }

  function repondreLigne(id: string, genre: Genre, etoiles?: Etoiles) {
    const a = actions();
    const cur = etat.get().serie ?? s;
    if (!a || reponseDe(cur, id)) return;
    const suivante = repondreA(cur, id, genre, etoiles);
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
      async (avant) => {
        // La prévision figée avant la note, lue une fois la note écrite.
        let prevu: number | null | undefined;
        if (genre === 'note') {
          try {
            prevu = (await a.prevision?.(id)) ?? null;
          } catch {
            prevu = null;
          }
        }
        const e = etat.get();
        if (e.serie && e.serie.debut === s.debut)
          maj({ serie: memoriserAvant(e.serie, id, avant, prevu) });
        return avant;
      },
      () => undefined,
    );
    enCours.set(id, suivi);
    maj({ serie: suivante, restaure: false });
    montrer(r);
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

  const ouverts = nbOuverts(s, anonyme);
  const verrouilles = s.titres.slice(ouverts);
  const notes = (s.avant?.notes ?? 0) + s.reponses.filter((r) => r.genre === 'note').length;
  return (
    <section class="nt-serie" aria-labelledby="nt-titre">
      <EnTete notes={notes} />
      {restaure && s.reponses.length > 0 && <p class="nt-bandeau">On reprend où tu en étais.</p>}
      {hors && <p class="nt-bandeau">Hors connexion. Tes réponses sont gardées.</p>}
      <ul class="nt-liste">
        {s.titres.slice(0, ouverts).map((t) => (
          <Ligne key={t.id} t={t} reponse={reponseDe(s, t.id)} onRepondre={repondreLigne} />
        ))}
      </ul>
      {verrouilles.length > 0 && (
        <div class="nt-verrou" data-verrou>
          <ul class="nt-liste nt-flou" aria-hidden="true" inert>
            {verrouilles.map((t) => (
              <Ligne key={t.id} t={t} reponse={null} onRepondre={() => undefined} />
            ))}
          </ul>
          <div class="nt-appel">
            <h2>{titreVerrou(verrouilles.length)}</h2>
            <p>Ajoute ton e-mail pour les débloquer et garder tes notes.</p>
            <button type="button" class="nt-btn nt-btn-p" onClick={() => demanderEmail('noter')}>
              Ajouter mon e-mail
            </button>
          </div>
        </div>
      )}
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

/** Fin de série : attend les actions en cours, relit le résumé, mesure une seule fois. */
let finEnCours: number | null = null;
async function finir(s: Serie) {
  if (finEnCours === s.debut) return;
  finEnCours = s.debut;
  await Promise.all(s.titres.map((t) => enCours.get(t.id)));
  const apres = await lireResume();
  finEnCours = null;
  const e = etat.get();
  if (!e.serie || e.serie.debut !== s.debut || e.phase !== 'serie') return;
  if (!terminee(e.serie, estAnonyme())) return;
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
  if (e.phase === 'serie' && e.serie) return <EcranSerie s={e.serie} restaure={e.restaure} />;
  if (e.phase === 'recompense' && e.serie) return <Recompense s={e.serie} apres={e.apres} />;
  return <Accueil />;
}
