// Pour toi (lot 3, F1) : carrousel « Tes meilleurs choix », rangées, filtres, Voir plus, carte sponsorisée.
// Le calcul se fait sur l'appareil (engine/pourtoi.ts) : aucun appel au relais TMDB, sauf la découverte voulue.
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Model } from '../../engine/engine';
import {
  type CampagneSponsorisee,
  type Carte,
  type Filtres,
  type PagePourToi,
  pagePourToi,
  prochains,
  remplacer,
} from '../../engine/pourtoi';
import { abonnement } from '../abonnement';
import { questionnaireVus } from '../accueil/logique';
import { actions, type Etoiles, mesure } from '../actions';
import { proposerValeursSures } from '../profil/emailSemaine';
import { boite, donnees } from '../store';
import { BlocVerrou, useAnonyme } from '../verrou';
import {
  CarteSponsorisee,
  campagnesRefusees,
  chargerSponsorises,
  consentementPub,
  refuserCampagne,
  vuesParCampagne,
} from './CarteSponsorisee';
import { FeuillePlateformes, FeuilleTrier } from './Feuilles';
import { GrandeCarte } from './GrandeCarte';
import {
  campagnesDe,
  contexte,
  decouverteVoulue,
  dejaVuDuJour,
  enChargement,
  garderDe,
  jourCourant,
  type LigneSponsorisee,
  lireDonnees,
  memo,
  memoriser,
  messageDejaVu,
  messagePasPourMoi,
  noterVus,
  repousserTri,
  signature,
  triPropose,
  triRepousse,
  vusDe,
} from './logique';
import { AbonnementDuMois, EnvieDuMoment } from './Plus';
import { RangeeCartes } from './Rangees';
import './pourtoi.css';
import { afficherToast } from './toast';

/** Filtres : gardés pendant la session (le retour sur l'écran les retrouve), jamais d'une visite à l'autre. */
const filtresSession = boite<Filtres>({});

const NOMS_FILTRES: Record<string, string> = {
  type_film: 'Films',
  type_serie: 'Séries',
  moins2h: 'Moins de 2 h',
  aDeux: 'À deux',
  plateformes: 'Mes plateformes',
};
function filtresEnClair(f: Filtres): string[] {
  const l: string[] = [];
  if (f.type === 'film') l.push(NOMS_FILTRES.type_film as string);
  if (f.type === 'serie') l.push(NOMS_FILTRES.type_serie as string);
  if (f.moins2h) l.push(NOMS_FILTRES.moins2h as string);
  if (f.aDeux) l.push(NOMS_FILTRES.aDeux as string);
  if (f.plateformes) l.push(NOMS_FILTRES.plateformes as string);
  return l;
}

/** Envoie `deja_vu` avec la zone du carrousel : une seule mesure, celle de l'ancien code, complétée.
 *  La mesure part après un `await` dans `marquer` : on garde le complément jusqu'à la fin de l'action. */
async function avecZone<T>(nom: string, zone: string, faire: () => Promise<T>): Promise<T> {
  const m = (window as unknown as { Flair?: { mesure?: { ev?: (n: string, p?: object) => void } } })
    .Flair?.mesure;
  const ev0 = m?.ev;
  if (!m || !ev0) return faire();
  m.ev = (n, p) => ev0.call(m, n, n === nom ? { ...p, zone } : p);
  try {
    return await faire();
  } finally {
    m.ev = ev0;
  }
}

type Avant = unknown;
const carteGrise = (i: number) => (
  <div class="pt-big pt-gris" key={i} aria-hidden="true">
    <div class="pt-bp" />
    <div class="pt-bb">
      <div class="pt-barre l1" />
      <div class="pt-barre l2" />
      <div class="pt-barre l3" />
    </div>
  </div>
);

export function Pourtoi(_props: Record<string, string> = {}) {
  const [, setVersion] = useState(0);
  const anonyme = useAnonyme();
  const [ab, setAb] = useState(abonnement.get());
  const [filtres, setFiltres] = useState<Filtres>(filtresSession.get());
  const [page, setPage] = useState<PagePourToi | null>(null);
  const [ecartes, setEcartes] = useState<string[]>([]);
  const [locaux, setLocaux] = useState<Record<string, string>>({});
  const [annulables, setAnnulables] = useState<string[]>([]);
  const [lecture, setLecture] = useState<string | null>(null);
  const [courant, setCourant] = useState(0);
  const [plus, setPlus] = useState(false);
  const [feuille, setFeuille] = useState<null | 'trier' | 'plateformes'>(null);
  const [cartesTri, setCartesTri] = useState<Carte[]>([]);
  const [sp, setSp] = useState<{ lignes: LigneSponsorisee[]; consent: boolean } | null>(null);
  const [refusSp, setRefusSp] = useState<string[]>([]);
  const [hors, setHors] = useState(typeof navigator !== 'undefined' && navigator.onLine === false);
  const precedent = useRef<Carte[] | null>(null);
  const filtresPrec = useRef('');
  const avants = useRef<Record<string, Avant>>({});
  const mesure1 = useRef(false);
  const decouverte = useRef(false);
  const rail = useRef<HTMLUListElement>(null);

  useEffect(() => donnees.ecouter(() => setVersion((n) => n + 1)), []);
  useEffect(() => abonnement.ecouter(setAb), []);
  useEffect(() => {
    const maj = () => setHors(navigator.onLine === false);
    window.addEventListener('online', maj);
    window.addEventListener('offline', maj);
    return () => {
      window.removeEventListener('online', maj);
      window.removeEventListener('offline', maj);
    };
  }, []);

  const d = lireDonnees();
  const modele = (actions()?.modele() ?? null) as Model | null;
  const sponsoActif = ab.charge && ab.sponsoriseActif && !ab.abonne;

  // Carte sponsorisée : un appel serveur par jour au plus, puis le consentement. Rien si l'interrupteur est éteint.
  useEffect(() => {
    if (!sponsoActif || !d.uid || sp) return;
    let annule = false;
    (async () => {
      const consent = await consentementPub();
      if (!consent || annule) return;
      const lignes = await chargerSponsorises(d.uid, Date.now());
      if (!annule) setSp({ lignes, consent });
    })();
    return () => {
      annule = true;
    };
  }, [sponsoActif, d.uid, sp]);

  const sponsorisesActifs = sponsoActif && sp?.consent ? sp.lignes : [];
  const sig = signature(d, modele, [
    filtres,
    ecartes,
    sponsorisesActifs.map((l) => l.campagne),
    refusSp,
  ]);

  const contexteCourant = (o = {}) =>
    contexte(d, modele as Model, filtres, {
      exclure: [...ecartes, ...questionnaireVus()],
      vus: vusDe(d.uid),
      ...o,
    });

  // Calcul : après le premier affichage (cartes grises d'abord), puis seulement quand une donnée a changé.
  useEffect(() => {
    if (!modele || !d.titres.length) return;
    const h = setTimeout(() => {
      const cle = JSON.stringify(filtres);
      const garder = garderDe(
        filtresPrec.current === cle ? precedent.current : null,
        d.titres,
        filtres,
        d.plateformes,
      );
      filtresPrec.current = cle;
      const refus = new Set([...refusSp, ...campagnesRefusees(d.uid)]);
      const vues = vuesParCampagne(d.uid);
      const campagnes: CampagneSponsorisee[] = campagnesDe(
        sponsorisesActifs.filter((l) => !refus.has(String(l.campagne))),
        vues,
      );
      const p = pagePourToi(
        contexteCourant({
          garder,
          sponsorises: campagnes,
          abonne: ab.abonne,
          consentement: !!sp?.consent,
        }),
      );
      precedent.current = p.carrousel;
      setPage(p);
      noterVus(
        d.uid,
        [
          ...p.carrousel.map((c) => c.id),
          ...p.rangees.flatMap((r) => r.items.slice(0, 4).map((c) => c.id)),
        ],
        Date.now(),
      );
      void proposerValeursSures(d.uid, p, d.plateformes); // e-mail de la semaine : 1 fois par 24 h, si la case est cochée
    }, 0);
    return () => clearTimeout(h);
  }, [sig]);

  // Mesure : une fois par visite, quand le carrousel est affiché.
  useEffect(() => {
    if (!page || mesure1.current || !page.carrousel.length) return;
    mesure1.current = true;
    mesure('carrousel', { vues: page.carrousel.length });
  }, [page]);

  // Découverte voulue (seule source d'appels au relais) : une fois par jour pour les Nouveautés, une fois par 10 minutes sinon.
  // Les voisins TMDB se remplissent ensuite, une seule fois par visite, jamais en même temps qu'une découverte.
  useEffect(() => {
    if (!page || decouverte.current || !d.uid || !actions()) return;
    decouverte.current = true;
    const maintenant = Date.now();
    const derniere = memo<{ jour: string; ts: number } | null>('decouverte', d.uid, null);
    const voulue = decouverteVoulue(page, derniere, maintenant, filtresEnClair(filtres).length > 0);
    const apres = () => void actions()?.remplirVoisins?.();
    if (!voulue) return apres();
    memoriser('decouverte', d.uid, { jour: jourCourant(maintenant), ts: maintenant });
    const fin = actions()?.decouvrir(
      voulue === 'nouveau' ? { focus: 'nouveau', depuisMois: page.fenetre } : {},
    );
    void Promise.resolve(fin).then(apres, apres);
  }, [page]);

  const statutDe = (id: string): string | undefined =>
    locaux[id] ?? d.titres.find((t) => t.id === id)?.statut;

  /* ---------- filtres ---------- */
  function changerFiltres(f: Filtres, quoi: string, etat: boolean) {
    filtresSession.set(f);
    setFiltres(f);
    setCourant(0);
    rail.current?.scrollTo({ left: 0 });
    mesure('filtre', { quoi, etat: etat ? 'on' : 'off' });
  }
  const basculeType = (type: 'film' | 'serie') =>
    changerFiltres(
      { ...filtres, type: filtres.type === type ? undefined : type },
      type === 'film' ? 'films' : 'series',
      filtres.type !== type,
    );
  const basculePlateformes = () => {
    if (!d.plateformes.length) return setFeuille('plateformes');
    changerFiltres(
      { ...filtres, plateformes: !filtres.plateformes },
      'plateformes',
      !filtres.plateformes,
    );
  };
  const toutEffacer = () => {
    filtresSession.set({});
    setFiltres({});
    mesure('filtre', { quoi: 'tout', etat: 'off' });
  };
  const nomsFiltres = filtresEnClair(filtres);

  /* ---------- gestes sur les grandes cartes ---------- */
  const aDeux = !!filtres.aDeux && !!d.partenaire;

  function retirerDuCarrousel(c: Carte): Carte[] {
    const avant = precedent.current ?? page?.carrousel ?? [];
    const apres = remplacer(contexteCourant(), avant, c.id);
    precedent.current = apres;
    setPage((p) => (p ? { ...p, carrousel: apres } : p));
    setEcartes((l) => [...l, c.id]);
    return avant;
  }
  function remettre(c: Carte, avantCarrousel: Carte[]) {
    const rang = avantCarrousel.findIndex((x) => x.id === c.id);
    setEcartes((l) => l.filter((x) => x !== c.id));
    const courantL = precedent.current ?? [];
    const apres = courantL.slice();
    if (rang >= 0 && rang <= apres.length) {
      if (apres.length >= avantCarrousel.length) apres.splice(rang, 1, c);
      else apres.splice(rang, 0, c);
    }
    precedent.current = apres;
    setPage((p) => (p ? { ...p, carrousel: apres } : p));
  }

  async function jeRegarde(c: Carte, rang: number) {
    const a = actions();
    if (!a) return;
    setLocaux((l) => ({ ...l, [c.id]: 'je_regarde' }));
    const avant = await a.jeRegarde(c.id, { origine: 'pour_toi', zone: 'carrousel', rang, aDeux });
    setLocaux((l) => {
      const { [c.id]: _x, ...reste } = l;
      return reste;
    });
    if (avant === undefined) return;
    avants.current[c.id] = avant;
    setAnnulables((l) => [...l, c.id]);
    setTimeout(() => setAnnulables((l) => l.filter((x) => x !== c.id)), 5000);
    afficherToast('On te demandera ce que tu en as pensé.', [], 3500);
  }
  async function annulerJeRegarde(c: Carte) {
    setAnnulables((l) => l.filter((x) => x !== c.id));
    await actions()?.annuler(c.id, avants.current[c.id]);
  }

  async function dejaVuAncien(c: Carte) {
    const a = actions();
    if (!a) return;
    const avantCarrousel = retirerDuCarrousel(c);
    const avant = await avecZone('deja_vu', 'carrousel', () =>
      a.marquer(c.id, 'deja_vu', 'pour_toi'),
    );
    const noter = () =>
      afficherToast(
        'Et tu l’as…',
        ([4, 3, 2, 1] as Etoiles[]).map((n) => ({
          texte: { 4: 'Adoré', 3: 'Bien', 2: 'Bof', 1: 'Pas aimé' }[n],
          faire: () => void a.noter(c.id, n, 'pour_toi'),
        })),
      );
    afficherToast(messageDejaVu(c.t.titre), [
      {
        texte: 'Annuler',
        faire: () => {
          remettre(c, avantCarrousel);
          void a.annuler(c.id, avant);
        },
      },
      { texte: 'Le noter ?', faire: noter },
    ]);
  }
  /** « Déjà vu » ouvre la note : la carte quitte le carrousel seulement si la personne a noté ou répondu « Je ne sais plus ». */
  async function dejaVuGrand(c: Carte) {
    const a = actions();
    if (!a) return;
    if (!a.vuNoter) return dejaVuAncien(c);
    const r = await avecZone('deja_vu', 'carrousel', () => a.vuNoter(c.id, 'pour_toi'));
    if (r === 'annule') return;
    retirerDuCarrousel(c);
    if (r === 'vu') afficherToast('Noté. On te demandera sa note dans Noter.', [], 3500);
  }
  async function pasPourMoi(c: Carte) {
    const a = actions();
    if (!a) return;
    const avantCarrousel = retirerDuCarrousel(c);
    const avant = await a.pasPourMoi(c.id, 'pour_toi');
    afficherToast(messagePasPourMoi(c.t.titre), [
      {
        texte: 'Annuler',
        faire: () => {
          remettre(c, avantCarrousel);
          void a.annuler(c.id, avant);
        },
      },
    ]);
  }

  /* ---------- carte sponsorisée ---------- */
  async function sponsoriseJeRegarde(c: Carte, campagne: string, position: number) {
    const a = actions();
    if (!a) return;
    const deja = d.titres.some((t) => t.id === c.id);
    if (!deja) {
      // Un titre pas encore dans la base de la personne y entre seulement par ce geste.
      const w = window as unknown as {
        Flair?: { data?: { saveTitle?: (t: object) => Promise<unknown> } };
      };
      const sauver = w.Flair?.data?.saveTitle;
      if (!sauver) return;
      await sauver({ ...c.t, statut: 'candidat', ajoute: Date.now() });
    }
    mesure('sponsorise', { action: 'je_regarde', campagne, m: Math.round(c.p.m * 10) / 10 });
    const avant = await a.jeRegarde(c.id, {
      origine: 'pour_toi',
      zone: 'sponsorise',
      rang: position,
      aDeux: false,
    });
    if (avant !== undefined) afficherToast('On te demandera ce que tu en as pensé.', [], 3500);
    refuserCampagne(d.uid, campagne);
    setRefusSp((l) => [...l, campagne]);
  }
  async function sponsorisePasPourMoi(c: Carte, campagne: string) {
    mesure('sponsorise', { action: 'pas_pour_moi', campagne, m: Math.round(c.p.m * 10) / 10 });
    if (d.titres.some((t) => t.id === c.id)) await actions()?.pasPourMoi(c.id, 'pour_toi');
    refuserCampagne(d.uid, campagne);
    setRefusSp((l) => [...l, campagne]);
    afficherToast('Compris, on ne te la remontrera pas.', [], 3500);
  }

  /* ---------- trier mes prochains choix ---------- */
  const maintenant = Date.now();
  const triVisible =
    !!page &&
    page.carrousel.length > 0 &&
    triPropose(d.titres, maintenant) &&
    !triRepousse(d.uid, maintenant);
  const [triMasque, setTriMasque] = useState(false);
  const phraseTri =
    dejaVuDuJour(d.titres, maintenant) >= 2
      ? 'Tu as déjà vu beaucoup de titres. Appuie sur ceux que tu connais.'
      : 'Tu connais déjà beaucoup de titres. Appuie sur ceux que tu as vus.';

  function ouvrirTri() {
    if (!modele) return;
    setCartesTri(prochains(contexteCourant(), 24));
    setFeuille('trier');
  }
  async function triFini(ids: string[]) {
    const a = actions();
    precedent.current = null; // la page est recalculée entièrement
    await a?.trier(ids);
    repousserTri(d.uid, Date.now());
    setTriMasque(true);
    setFeuille(null);
    afficherToast('Tes choix sont à jour.', [], 3000);
  }

  /* ---------- défilement du carrousel ---------- */
  const surDefilement = () => {
    const r = rail.current;
    if (!r) return;
    const premiere = r.querySelector<HTMLElement>('.pt-big');
    const pas = (premiere?.offsetWidth ?? 300) + 12;
    const n = page?.carrousel.length ?? 5;
    setCourant(Math.max(0, Math.min(n - 1, Math.round(r.scrollLeft / pas))));
  };

  /* ---------- rendu ---------- */
  const siennes = d.plateformes;
  const carrousel = page?.carrousel ?? [];
  const rangees = (page?.rangees ?? []).map((r) => ({
    ...r,
    items: r.items.filter((c) => !carrousel.some((x) => x.id === c.id)),
  }));
  const sponso = page?.sponsorise && sponsoActif ? page.sponsorise : null;
  const aSponso = !!sponso;
  // La carte sponsorisée prend sa place entre Valeurs sûres et Nouveautés : après la rangée d'indice position - 2.
  const indexSponso = sponso ? Math.max(0, sponso.position - 2) : -1;
  const charge = enChargement();
  const vide = !!page && !charge && carrousel.length === 0;
  const squelette = !page || (charge && carrousel.length === 0);
  const rienAvecFiltres = vide && nomsFiltres.length > 0;

  const lignes: { el: JSX.Element; rangee: boolean }[] = rangees.flatMap((r, i) => {
    const l: { el: JSX.Element; rangee: boolean }[] = [];
    if (aSponso && sponso && i === indexSponso)
      l.push({
        rangee: false,
        el: (
          <CarteSponsorisee
            key={`s-${sponso.campagne}`}
            s={sponso}
            uid={d.uid}
            siennes={siennes}
            onJeRegarde={() =>
              void sponsoriseJeRegarde(sponso.carte, sponso.campagne, sponso.position)
            }
            onPasPourMoi={() => void sponsorisePasPourMoi(sponso.carte, sponso.campagne)}
          />
        ),
      });
    if (r.items.length >= 4)
      l.push({ rangee: true, el: <RangeeCartes key={r.id + i} r={r} siennes={siennes} /> });
    return l;
  });
  if (aSponso && sponso && indexSponso >= rangees.length)
    lignes.push({
      rangee: false,
      el: (
        <CarteSponsorisee
          key={`s-${sponso.campagne}`}
          s={sponso}
          uid={d.uid}
          siennes={siennes}
          onJeRegarde={() =>
            void sponsoriseJeRegarde(sponso.carte, sponso.campagne, sponso.position)
          }
          onPasPourMoi={() => void sponsorisePasPourMoi(sponso.carte, sponso.campagne)}
        />
      ),
    });
  /** Compte sans e-mail : le carrousel et la première rangée restent ouverts, le reste est flouté. */
  const premiereRangee = lignes.findIndex((l) => l.rangee);
  const nbNotes = d.titres.filter((t) => t.statut === 'vu' && (t.etoiles || t.note)).length;

  return (
    <div class="pt">
      {hors ? (
        <p class="pt-hors" role="status">
          Hors connexion. Tes réponses sont gardées.
        </p>
      ) : null}

      <section class="pt-row pt-premier" aria-label="Nos recommandations pour toi">
        {nomsFiltres.length ? (
          <p class="pt-rappel">
            <span>{nomsFiltres.join(' · ')}</span>
            <button type="button" class="pt-lien" onClick={toutEffacer}>
              Tout effacer
            </button>
          </p>
        ) : null}
        <div class="pt-hd pt-hd-flex">
          <h2>Nos recommandations pour toi</h2>
          {carrousel.length > 1 ? (
            <span
              class="pt-petit"
              role="img"
              aria-label={`Choix ${courant + 1} sur ${carrousel.length}`}
            >
              {courant + 1} / {carrousel.length}
            </span>
          ) : null}
        </div>
        {page?.elargiPlateformes && carrousel.length ? (
          <p class="pt-petit" role="status">
            On élargit à toutes les plateformes
          </p>
        ) : null}
        {vide ? (
          <div class="pt-vide">
            {rienAvecFiltres ? (
              <>
                <p>Rien ne correspond à ces filtres.</p>
                <button type="button" class="pt-btn" onClick={toutEffacer}>
                  Tout effacer
                </button>
              </>
            ) : (
              <>
                <p>Pas encore de choix pour toi. Note quelques titres.</p>
                <a class="pt-btn pt-p" href="#noter">
                  Noter 10 titres
                </a>
              </>
            )}
          </div>
        ) : (
          <ul
            class="pt-grands"
            ref={rail}
            onScroll={surDefilement}
            aria-label="Nos recommandations pour toi"
          >
            {!squelette
              ? carrousel.map((c, i) => (
                  <li class="pt-li" key={c.id}>
                    <GrandeCarte
                      c={c}
                      rang={i + 1}
                      siennes={siennes}
                      statut={statutDe(c.id)}
                      annulable={annulables.includes(c.id)}
                      lecture={lecture === c.id}
                      onJeRegarde={() => void jeRegarde(c, i + 1)}
                      onDejaVu={() => void dejaVuGrand(c)}
                      onPasPourMoi={() => void pasPourMoi(c)}
                      onAnnuler={() => void annulerJeRegarde(c)}
                      onLecture={() => setLecture(c.id)}
                    />
                  </li>
                ))
              : [0, 1, 2, 3, 4].map(carteGrise)}
          </ul>
        )}
      </section>

      {/* biome-ignore lint/a11y/useSemanticElements: groupe de pastilles-boutons */}
      <div class="pt-pastilles" role="group" aria-label="Filtres">
        <button
          type="button"
          class="pt-pastille"
          aria-pressed={filtres.type === 'film'}
          onClick={() => basculeType('film')}
        >
          Films
        </button>
        <button
          type="button"
          class="pt-pastille"
          aria-pressed={filtres.type === 'serie'}
          onClick={() => basculeType('serie')}
        >
          Séries
        </button>
        <button
          type="button"
          class="pt-pastille"
          aria-pressed={!!filtres.moins2h}
          title="Films de 2 h au plus. Séries : épisodes de 30 min au plus."
          onClick={() =>
            changerFiltres({ ...filtres, moins2h: !filtres.moins2h }, 'moins2h', !filtres.moins2h)
          }
        >
          Moins de 2 h
        </button>
        {d.partenaire ? (
          <button
            type="button"
            class="pt-pastille"
            aria-pressed={!!filtres.aDeux}
            title="On prend la note la plus basse des deux."
            onClick={() =>
              changerFiltres({ ...filtres, aDeux: !filtres.aDeux }, 'adeux', !filtres.aDeux)
            }
          >
            À deux
          </button>
        ) : null}
        <button
          type="button"
          class="pt-pastille"
          aria-pressed={!!filtres.plateformes}
          onClick={basculePlateformes}
        >
          Mes plateformes
        </button>
      </div>

      {triVisible && !triMasque ? (
        <section class="pt-carte-tri" aria-label="Trier mes prochains choix">
          <h2>Trier mes prochains choix</h2>
          <p>{phraseTri}</p>
          <div class="pt-deux">
            <button type="button" class="pt-btn pt-p" onClick={ouvrirTri}>
              Trier
            </button>
            <button
              type="button"
              class="pt-btn"
              onClick={() => {
                repousserTri(d.uid, Date.now());
                setTriMasque(true);
              }}
            >
              Plus tard
            </button>
          </div>
        </section>
      ) : null}

      {anonyme && page ? (
        <>
          {lignes.slice(0, premiereRangee + 1).map((l) => l.el)}
          <div class="pt-flouter">
            <div class="pt-flou" aria-hidden="true" inert>
              {lignes.slice(premiereRangee + 1).map((l) => l.el)}
            </div>
            <BlocVerrou
              titre="Tes autres recommandations t’attendent"
              texte="Ajoute ton e-mail pour toutes les voir."
              raison="pour_toi"
            />
          </div>
        </>
      ) : (
        lignes.map((l) => l.el)
      )}

      {!anonyme && page && modele ? (
        <section
          class="pt-carte-noter"
          data-pt="incitation-noter"
          aria-label="Plus tu notes, plus c’est juste"
        >
          <h2>Plus tu notes, plus c’est juste</h2>
          <p>
            {nbNotes === 0
              ? 'Note 10 titres pour des recommandations plus justes.'
              : `Tu as noté ${nbNotes} ${nbNotes > 1 ? 'titres' : 'titre'}. Note-en 10 de plus pour des recommandations encore plus justes.`}
          </p>
          <a class="pt-btn pt-p" href="#noter" data-act="noter-maintenant">
            Noter maintenant
          </a>
        </section>
      ) : null}

      {page && modele && !anonyme ? (
        <div class="pt-plus">
          <button
            type="button"
            class="pt-btn"
            aria-expanded={plus}
            aria-label={plus ? 'Voir moins' : 'Voir plus de rangées'}
            onClick={() => {
              if (!plus) mesure('voir_plus');
              setPlus(!plus);
            }}
          >
            {plus ? 'Voir moins' : 'Voir plus'}
          </button>
        </div>
      ) : null}
      {plus && page && modele ? (
        <div class="pt-depliees">
          {page.voirPlus.map((r) => (
            <RangeeCartes
              key={r.id}
              r={{ ...r, items: r.items.filter((c) => !carrousel.some((x) => x.id === c.id)) }}
              siennes={siennes}
            />
          ))}
          <EnvieDuMoment model={modele} titres={d.titres} siennes={siennes} />
          <AbonnementDuMois model={modele} titres={d.titres} plateformes={d.plateformes} />
        </div>
      ) : null}

      {feuille === 'trier' ? (
        <FeuilleTrier cartes={cartesTri} onFermer={() => setFeuille(null)} onFini={triFini} />
      ) : null}
      {feuille === 'plateformes' ? (
        <FeuillePlateformes
          depart={d.plateformes}
          onFermer={() => setFeuille(null)}
          onValider={async (liste) => {
            await actions()?.choisirPlateformes(liste);
            setFeuille(null);
            if (liste.length)
              changerFiltres({ ...filtres, plateformes: true }, 'plateformes', true);
          }}
        />
      ) : null}
    </div>
  );
}
