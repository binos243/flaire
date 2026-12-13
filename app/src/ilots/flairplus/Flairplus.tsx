// Page Flair+ (lot 3, F2), route #flairplus. Maquettes : docs/maquettes/lot3/flairplus.html et flairplus-abonne.html.
// L'état qui doit survivre aux re-rendus de l'ancien code (erreur, attente du paiement) vit hors du composant.
import { useEffect, useState } from 'preact/hooks';
import {
  fournisseurRecompense,
  lancerPubVolontaire,
  mesurerPubRecompense,
  pubVolontaireAutorisee,
} from '../../pub';
import { abonnement } from '../abonnement';
import { mesure } from '../actions';
import { moiNonVerifie, relireVerification } from '../BandeauVerification';
import { boite } from '../store';
import {
  finRetour,
  installerRetour,
  installerSurcouche,
  retourBoite,
  useAbonnement,
} from './commun';
import {
  type CodePaiement,
  dateLongue,
  estDebloque,
  type Formule,
  heureCourte,
  ligneProfil,
  messageErreur,
} from './logique';
import {
  aller,
  attendreActivation,
  demanderPaiement,
  dire,
  gerer,
  origineOuverture,
} from './serveur';

installerSurcouche();
installerRetour();

const ETAT = boite<{ erreur: CodePaiement | null; occupe: boolean }>({
  erreur: null,
  occupe: false,
});
const MERCI = boite<'verif' | 'actif' | 'attente' | null>(null);
const PUB = boite<'repos' | 'encours' | 'accordee'>('repos');
let attenteLancee = false;
let pageVue = false;
let pubProposee = false;
window.addEventListener('hashchange', () => {
  if (location.hash.split('?')[0] !== '#flairplus') {
    pageVue = false;
    pubProposee = false;
  }
});

function lancerAttente(): void {
  if (attenteLancee) return;
  attenteLancee = true;
  MERCI.set('verif');
  attendreActivation((actif, fini) => {
    if (actif) MERCI.set('actif');
    else if (fini) MERCI.set('attente');
  });
}

// Activation qui arrive après les 20 s : un message court, la page passe à « actif ».
abonnement.ecouter((e) => {
  if (e.abonne && MERCI.get() === 'attente') {
    MERCI.set('actif');
    dire('Seriiz+ est actif.');
  }
});

function useBoite<T>(b: {
  get(): T;
  ecouter(f: (v: T) => void): () => boolean | undefined | void;
}): T {
  const [v, setV] = useState(b.get());
  useEffect(() => {
    setV(b.get());
    const off = b.ecouter(setV);
    return () => {
      off();
    };
  }, [b]);
  return v;
}

const Coche = () => (
  <svg class="fp-ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m5 12.500 4.500 4.500L19 7.500" />
  </svg>
);
const Plus = () => (
  <svg class="fp-ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);
const Chevron = () => (
  <svg class="fp-ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m9 6 6 6-6 6" />
  </svg>
);

function compteNonVerifie(): boolean {
  const w = window as unknown as {
    Flair?: { data?: { state?: { compte?: { anonyme?: boolean } } } };
  };
  return w.Flair?.data?.state?.compte?.anonyme === true || moiNonVerifie();
}

/** Ouvre le Profil sur la ligne Compte (garder ses résultats). */
function versCompte(): void {
  const w = window as unknown as { Flair?: { pfUi?: { open?: Record<string, boolean> } } };
  w.Flair = w.Flair ?? {};
  w.Flair.pfUi = w.Flair.pfUi ?? {};
  w.Flair.pfUi.open = { ...(w.Flair.pfUi.open ?? {}), compte: true };
  location.hash = '#profil';
}

async function acheter(formule: Formule, essai: boolean): Promise<void> {
  if (ETAT.get().occupe) return;
  mesure('achat_ouvert', { formule, depuis: 'page' });
  ETAT.set({ erreur: null, occupe: true });
  dire('On ouvre la page de paiement.');
  const r = await demanderPaiement(formule, essai);
  if (r.ok) {
    aller(r.url);
    return;
  }
  ETAT.set({ erreur: r.code, occupe: false });
}

function Prix({ essai, occupe }: { essai: boolean; occupe: boolean }) {
  return (
    <div class="fp-prix">
      <div class="fp-prix-annuel">
        <span class="fp-badge">Le moins cher</span>
        <button
          type="button"
          class="fp-btn fp-btn-p"
          data-fp="annuel"
          disabled={occupe}
          onClick={() => acheter('annuel', essai)}
        >
          {essai ? 'Essayer 7 jours' : '19,99 € par an'}
          <small>{essai ? 'puis 19,99 € par an (1,67 € par mois)' : 'soit 1,67 € par mois'}</small>
        </button>
      </div>
      <button
        type="button"
        class="fp-btn"
        data-fp="mensuel"
        disabled={occupe}
        onClick={() => acheter('mensuel', essai)}
      >
        {essai ? 'Essayer 7 jours' : '2,99 € par mois'}
        <small>{essai ? 'puis 2,99 € par mois' : 'sans durée minimale'}</small>
      </button>
    </div>
  );
}

function Erreur({ code, essaiDeja }: { code: CodePaiement; essaiDeja: boolean }) {
  return (
    <div class="fp-erreur" role="alert" data-fp="erreur">
      <p>{messageErreur(code, { dejaAbonne: essaiDeja })}</p>
      {code === 'deja_abonne' && (
        <button type="button" class="fp-btn" onClick={() => void gerer('page')}>
          Gérer mon abonnement
        </button>
      )}
      {code === 'non_verifie' && (
        <button type="button" class="fp-btn" onClick={versCompte}>
          Garder mes résultats
        </button>
      )}
    </div>
  );
}

function PubVolontaire() {
  const { etat, moi } = useAbonnement();
  const phase = useBoite(PUB);
  const f = fournisseurRecompense();
  const autorise = pubVolontaireAutorisee({
    pubActive: etat.pubActive,
    flairplusActif: etat.flairplusActif,
    abonne: moi.actif,
    debloque: estDebloque(moi),
    compteVerifie: !compteNonVerifie(),
  });
  const visible = autorise && f !== null;
  useEffect(() => {
    if (!autorise || pubProposee) return;
    pubProposee = true;
    mesurerPubRecompense(f ? 'proposee' : 'indisponible');
  }, [autorise, f]);
  if (!visible || phase === 'accordee') return null;
  async function lancer() {
    PUB.set('encours');
    const r = await lancerPubVolontaire(f);
    if (r.issue === 'accordee') {
      PUB.set('accordee');
      await import('../abonnement').then((m) => m.relire());
      dire(`Seriiz+ est débloqué jusqu'à demain, ${heureCourte(r.jusqua)}.`);
      return;
    }
    PUB.set('repos');
    if (r.issue === 'interrompue') dire('Pub fermée trop tôt. Rien n’est débloqué.');
  }
  return (
    <div class="fp-pub">
      <button
        type="button"
        class="fp-btn"
        data-fp="pub"
        disabled={phase === 'encours'}
        onClick={lancer}
      >
        Regarde une pub, débloque Seriiz+ pendant 24 h
      </button>
      <p class="fp-petit">Regarde-la jusqu'au bout pour débloquer Seriiz+.</p>
    </div>
  );
}

function Gratuit() {
  return (
    <section class="fp-carte" aria-labelledby="fp-g">
      <h2 id="fp-g">Ce qui reste gratuit pour toujours</h2>
      <ul class="fp-liste">
        {[
          "L'accueil et Pour toi",
          'La note prévue et sa raison',
          'Noter, autant que tu veux',
          'Je regarde et Déjà vu',
          'Ma liste, sans limite',
          'Ensemble, pour un couple',
          'Ton portrait de spectateur',
        ].map((t) => (
          <li key={t}>
            <Coche />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p class="fp-petit" style={{ marginTop: '10px' }}>
        Rien de tout cela ne deviendra payant.
      </p>
    </section>
  );
}

function Ajoute({ sponsorise }: { sponsorise: boolean }) {
  return (
    <section class="fp-carte fp-plus" aria-labelledby="fp-a">
      <h2 id="fp-a">Ce que Seriiz+ ajoute</h2>
      <ul class="fp-liste">
        {[
          'Des filtres plus fins',
          'Tes statistiques et le bilan de ton année',
          'Ton avatar et ta carte à ton goût',
          sponsorise ? 'Aucune pub, aucune carte sponsorisée' : 'Aucune pub',
        ].map((t) => (
          <li key={t}>
            <Plus />
            <span>{t}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Abonne() {
  const { etat, moi } = useAbonnement();
  const ligne = ligneProfil(moi, etat.flairplusActif);
  return (
    <>
      <p class="fp-bandeau" data-fp="merci-abonne">
        Merci d'être là. Tout est débloqué.
      </p>
      <section class="fp-carte" aria-labelledby="fp-actif">
        <div class="fp-tete">
          <h2 id="fp-actif">{ligne?.titre ?? 'Seriiz+ actif'}</h2>
          {ligne?.type === 'actif' && <span class="fp-pastille">Actif</span>}
        </div>
        {ligne?.type === 'essai' && (
          <button
            type="button"
            class="fp-btn fp-btn-p"
            style={{ marginTop: '12px' }}
            onClick={() => void gerer('page')}
          >
            Garder Seriiz+
          </button>
        )}
        <button
          type="button"
          class="fp-btn"
          style={{ marginTop: '12px' }}
          data-fp="gerer"
          onClick={() => void gerer('page')}
        >
          Gérer mon abonnement
        </button>
        <p class="fp-petit">Annuler, changer de formule ou de carte.</p>
      </section>
      <section class="fp-carte fp-plus" aria-labelledby="fp-chg">
        <h2 id="fp-chg">Ce qui change pour toi</h2>
        <ul class="fp-liste">
          <li>
            <a href="#pour-toi">
              Plus de filtres <Chevron />
            </a>
          </li>
          <li>
            <a href="#profil">
              Modifier mon avatar <Chevron />
            </a>
          </li>
          <li>
            <a href="#profil">
              Mes statistiques <Chevron />
            </a>
          </li>
          <li>
            <Coche />
            <span>
              {etat.sponsoriseActif ? 'Aucune pub, aucune carte sponsorisée' : 'Aucune pub'}
            </span>
          </li>
        </ul>
      </section>
    </>
  );
}

function RetourPaiement({ retour }: { retour: string }) {
  const phase = useBoite(MERCI);
  const { moi } = useAbonnement();
  useEffect(() => {
    if (retour === 'merci') lancerAttente();
  }, [retour]);
  const sortir = () => {
    finRetour();
    location.hash = '#pour-toi';
  };
  if (retour === 'annule')
    return (
      <section class="fp-carte fp-etat" aria-live="polite" data-fp="annule">
        <h2>Paiement annulé. Rien n'a été prélevé.</h2>
        <button
          type="button"
          class="fp-btn fp-btn-p"
          onClick={() => {
            finRetour();
            ETAT.set({ erreur: null, occupe: false });
          }}
        >
          Revoir les prix
        </button>
      </section>
    );
  if (phase === 'actif')
    return (
      <section class="fp-carte fp-etat" aria-live="polite" data-fp="merci">
        <h2>
          {moi.statut === 'essai'
            ? `Ton essai commence. Il finit le ${dateLongue(moi.finPeriode)}.`
            : 'Merci. Seriiz+ est actif.'}
        </h2>
        <button type="button" class="fp-btn fp-btn-p" onClick={sortir}>
          Retour à Pour toi
        </button>
      </section>
    );
  return (
    <section class="fp-carte fp-etat" aria-live="polite" data-fp="verif">
      <h2>{phase === 'attente' ? "Paiement reçu, l'activation arrive." : 'On active Seriiz+…'}</h2>
    </section>
  );
}

export function Flairplus(_props: Record<string, string> = {}) {
  const { etat, moi } = useAbonnement();
  const st = useBoite(ETAT);
  const merci = useBoite(MERCI);
  const retour = useBoite(retourBoite);
  useEffect(() => {
    relireVerification().catch(() => undefined);
    if (!pageVue) {
      pageVue = true;
      mesure('flairplus_page', {
        depuis: origineOuverture.depuis ?? (retour ? 'retour' : 'lien'),
        ...(origineOuverture.fonction ? { fonction: origineOuverture.fonction } : {}),
      });
      origineOuverture.depuis = null;
      origineOuverture.fonction = undefined;
    }
  }, [retour]);

  // Rien à montrer avant la première lecture, ni quand la route est fermée (l'ancien code renvoie vers Pour toi).
  if (!etat.charge || !(etat.flairplusActif || etat.abonne)) return null;
  const abonne = moi.actif;
  const enRetour = retour === 'merci' || retour === 'annule';
  const dejaEssaye = moi.statut !== null;
  const verifie = !compteNonVerifie();
  const barre = !abonne && !enRetour && verifie && moi.essaiPossible && etat.flairplusActif;
  void merci;

  return (
    <section class="fp-page" aria-labelledby="fp-h1" data-fp="page">
      <div class="fp-haut">
        <a class="fp-retour" href="#pour-toi">
          <span class="sr">Retour</span>
          <svg class="fp-ico" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m15 5-7 7 7 7" />
          </svg>
        </a>
        <h1 id="fp-h1">Seriiz+</h1>
      </div>
      {enRetour && <RetourPaiement retour={retour as string} />}
      {!enRetour && abonne && <Abonne />}
      {!enRetour && !abonne && (
        <>
          {estDebloque(moi) && <p class="fp-bandeau">{ligneProfil(moi, true)?.titre}</p>}
          <Gratuit />
          <Ajoute sponsorise={etat.sponsoriseActif} />
          {verifie ? (
            <section class="fp-carte" aria-labelledby="fp-p">
              {moi.essaiPossible ? (
                <>
                  <h2 id="fp-p">Essaie 7 jours</h2>
                  <p style={{ marginTop: '6px' }}>Tu testes tout, sans carte bancaire.</p>
                  <p class="fp-petit" style={{ marginTop: '6px' }}>
                    Au 7ᵉ jour, Seriiz+ s'arrête tout seul. Tu reviens au gratuit, sans rien perdre.
                  </p>
                  <p class="fp-petit" style={{ marginTop: '6px' }}>
                    Pour le garder, ajoute ta carte avant la fin.
                  </p>
                </>
              ) : (
                <h2 id="fp-p">Choisis ta formule</h2>
              )}
              <Prix essai={moi.essaiPossible} occupe={st.occupe} />
              {st.erreur && <Erreur code={st.erreur} essaiDeja={dejaEssaye} />}
              <p style={{ marginTop: '14px' }}>
                Sans engagement : tu arrêtes en quelques touchers depuis ton Profil.
              </p>
              <p class="fp-petit" style={{ marginTop: '4px' }}>
                Seriiz+ dure jusqu'à la fin de la période payée.
              </p>
            </section>
          ) : (
            <section class="fp-carte">
              <p>Pour t'abonner, garde d'abord tes résultats.</p>
              <button
                type="button"
                class="fp-btn fp-btn-p"
                style={{ marginTop: '12px' }}
                onClick={versCompte}
              >
                Garder mes résultats
              </button>
            </section>
          )}
          <PubVolontaire />
        </>
      )}
      {barre && (
        <div class="fp-barre" data-fp="barre">
          <button
            type="button"
            class="fp-btn fp-btn-p"
            data-fp="barre-essai"
            disabled={st.occupe}
            onClick={() => acheter('annuel', true)}
          >
            Essayer 7 jours
            <small>puis 19,99 € par an (1,67 € par mois)</small>
          </button>
        </div>
      )}
    </section>
  );
}
