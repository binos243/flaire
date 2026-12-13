// Arrivée par un lien (#/ami/…, #/compare/…, #/i/…, #/groupe/…) : le code est gardé en attente, puis appliqué
// dès que le compte est vérifié (docs/lot4-parcours.md §2 A3 et §4 C1 à C4 ; textes §2.3 et §4.2).
import { useEffect, useState } from 'preact/hooks';
import { integre } from '../../premier/integre';
import { accueil } from '../accueil/store';
import { mesurer } from '../globaux';
import { afficherToast } from '../pourtoi/toast';
import { boite, ecrire, lire } from '../store';
import { phraseGouts } from './logique';
import { goutsCommuns } from './serveur';
import './social.css';
import { segment, toucherSocial } from './etat';
import { type LienEntrant, lireLien, type TypeLien } from './logique';
import {
  ajouterAmi,
  codeDe,
  groupeRejoindre,
  invitationInfo,
  messageErreur,
  monCodeAmi,
  monSocial,
} from './serveur';

interface Attente extends LienEntrant {
  prenom?: string | null;
  commence?: boolean;
}
const CLE = 'invitation_en_attente';
const lireAttente = (): Attente | null => lire<Attente | null>(CLE, null);
const garder = (a: Attente | null) => ecrire(CLE, a);

/** Une fois par page : un lien dans l'adresse devient une invitation en attente. */
export function capturerLien(): void {
  const l = lireLien(location.hash);
  if (!l) return;
  garder({ ...l });
  mesurer(
    l.type === 'ami'
      ? 'ami_lien_ouvert'
      : l.type === 'compare'
        ? 'compare_lien_ouvert'
        : 'invitation_ouverte',
  );
  location.hash = '#ensemble';
}

interface FlairData {
  lier?: (code: string) => Promise<string | undefined>;
  state?: {
    partenaire?: { prenom?: string; userId?: string } | null;
    profil?: { code_partage?: string } | null;
  };
}
const donnees = (): FlairData =>
  (window as unknown as { Flair?: { data?: FlairData } }).Flair?.data ?? {};

interface Resultat {
  prenom: string;
  id: string | null;
  type: TypeLien;
}
const resultatInvite = boite<Resultat | null>(null);

async function appliquer(a: Attente, montrer = false): Promise<'fait' | 'echec' | 'attente'> {
  try {
    if (a.type === 'groupe') {
      const r = await groupeRejoindre(a.code);
      if (!r) return 'echec';
      mesurer('groupe_rejoint');
      afficherToast(`Tu as rejoint ${r.nom}.`);
      segment.set('groupes');
    } else if (a.type === 'couple') {
      const n = await donnees().lier?.(a.code);
      mesurer('couple_lie');
      afficherToast(`Comptes liés${n ? ` avec ${n}` : ''}.`);
      segment.set('couple');
      if (montrer)
        resultatInvite.set({
          prenom: n || a.prenom || '',
          id: donnees().state?.partenaire?.userId ?? null,
          type: a.type,
        });
    } else {
      if (a.code === (await monCodeAmi())) {
        afficherToast("C'est ton propre lien.");
        return 'echec';
      }
      const r = await ajouterAmi(a.code);
      if (!r) return 'echec';
      mesurer('ami_ajoute', { via: 'lien' });
      afficherToast(r.deja ? 'Vous êtes déjà amis.' : `${r.prenom} est ton ami.`);
      segment.set('amis');
      if (montrer) resultatInvite.set({ prenom: r.prenom, id: r.ami, type: a.type });
    }
    toucherSocial();
    return 'fait';
  } catch (e) {
    const c = codeDe(e);
    if (c === 'email_non_verifie') return 'attente';
    afficherToast(messageErreur(c));
    return 'echec';
  }
}

export function Lien() {
  const [a, setA] = useState<Attente | null>(lireAttente());
  const [verifie, setVerifie] = useState<boolean | null>(null);
  const [invalide, setInvalide] = useState(false);
  const [changer, setChanger] = useState(false);

  // le lien peut arriver après le montage (hashchange)
  useEffect(() => {
    const f = () => {
      capturerLien();
      setA(lireAttente());
    };
    f();
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);

  // prénom de la personne qui invite
  useEffect(() => {
    if (!a || a.type === 'groupe' || a.prenom !== undefined) return;
    invitationInfo(a.code)
      .then((r) => {
        if (!r) setInvalide(true);
        const n = { ...a, prenom: r?.prenom ?? null };
        garder(n);
        setA(n);
      })
      .catch(() => undefined);
  }, [a]);

  // état du compte : relu à l'arrivée, à la fin de l'accueil, au retour au premier plan et toutes les 4 s en attente
  useEffect(() => {
    if (!a) return;
    let vivant = true;
    const lire2 = async () => {
      try {
        const s = await monSocial();
        if (vivant) setVerifie(s.verifie);
        return s.verifie;
      } catch {
        if (vivant) setVerifie(false);
        return false;
      }
    };
    const t = setInterval(() => void lire2(), 4000);
    const f = () => void lire2();
    window.addEventListener('flair:accueil-fini', f);
    document.addEventListener('visibilitychange', f);
    void lire2();
    return () => {
      vivant = false;
      clearInterval(t);
      window.removeEventListener('flair:accueil-fini', f);
      document.removeEventListener('visibilitychange', f);
    };
  }, [a]);

  // compte vérifié et invitation déjà acceptée (questionnaire fini) : application automatique
  useEffect(() => {
    if (!a || !verifie || !a.commence || invalide) return;
    garder(null);
    setA(null);
    void appliquer(a, true);
  }, [a, verifie, invalide]);

  // événements du questionnaire d'un invité
  useEffect(() => {
    if (!a?.commence) return;
    return accueil.ecouter((e) => {
      const f = lire<Record<string, boolean>>('invite_evts', {});
      const une = (n: string) => {
        if (f[n]) return;
        f[n] = true;
        ecrire('invite_evts', f);
        mesurer(n);
      };
      if (e.etape === 'revelation') une('invitation_questionnaire_termine');
      if (e.email) une('invitation_garder_touche');
    });
  }, [a?.commence]);
  const enCours = !!a?.commence;
  useEffect(() => {
    document.body.classList.toggle('so-invite', enCours);
    return () => document.body.classList.remove('so-invite');
  }, [enCours]);
  const res = useBoite(resultatInvite);
  if (res) return <ResultatInvite r={res} />;
  if (!a) return null;
  const nom = a.prenom || null;
  const ferme = () => {
    garder(null);
    setA(null);
  };
  // Arrivée d'une personne sans compte vérifié : « Commencer » ouvre l'accueil (questionnaire) qui est dessous.
  if (verifie === false && !a.commence && a.type !== 'groupe') {
    const titre =
      a.type === 'couple'
        ? nom
          ? `${nom} t'invite à regarder à deux`
          : 'On t’invite à regarder à deux'
        : nom
          ? `${nom} te propose d'être amis`
          : 'On te propose d’être amis';
    return (
      <div class="so-pleine" role="dialog" aria-label="Invitation" data-so="invitation">
        <h1 class="so-h1">
          {invalide ? 'Ce lien n’est plus valable. Demande-en un nouveau.' : titre}
        </h1>
        {invalide ? null : (
          <>
            <p>Réponds à quelques questions. On te dit ce que vous aimez en commun.</p>
            <button
              type="button"
              class="pt-btn pt-p"
              data-so="commencer"
              onClick={() => {
                const n = { ...a, commence: true };
                garder(n);
                setA(n);
                mesurer('invitation_questionnaire_commence');
              }}
            >
              Commencer
            </button>
            <p class="pt-petit">Une minute. Sans compte.</p>
            {integre(navigator.userAgent) !== 'non' ? (
              <button
                type="button"
                class="pt-lien"
                data-so="ouvrir-navigateur"
                onClick={() => {
                  mesurer('ouvrir_navigateur', { integre: integre(navigator.userAgent) });
                  void navigator.clipboard
                    ?.writeText(location.href)
                    .then(() => afficherToast('Lien copié. Colle-le dans ton navigateur.'));
                }}
              >
                Ouvrir dans le navigateur
              </button>
            ) : null}
          </>
        )}
        <button type="button" class="pt-lien" onClick={ferme}>
          {invalide ? 'Fermer' : 'Non merci'}
        </button>
      </div>
    );
  }
  // Questionnaire en cours (sous l'overlay) : un bandeau garde le prénom de la personne qui invite.
  if (verifie === false && a.type !== 'groupe')
    return (
      <div class="so-bandeau" data-so="bandeau-invite">
        {a.type === 'couple' ? 'Invitation de' : 'Invitation de'} {nom ?? 'un proche'}
      </div>
    );
  if (verifie === false || verifie === null) return null;
  if (a.type === 'groupe') return null; // appliqué sans question dès que « commence » vaut vrai
  // Compte vérifié, lien ouvert : demander avant d'agir.
  const dejaLie = donnees().state?.partenaire?.prenom;
  const titre =
    a.type === 'couple'
      ? nom
        ? `${nom} t'invite à regarder à deux`
        : 'On t’invite à regarder à deux'
      : nom
        ? `${nom} te propose d'être amis`
        : 'On te propose d’être amis';
  const accepter = async () => {
    const r = await appliquer(a);
    if (r === 'fait') {
      garder(null);
      setA(null);
    }
  };
  if (invalide)
    return (
      <div class="so-pleine" role="dialog" aria-label="Invitation">
        <h1 class="so-h1">Ce lien n'est plus valable. Demande-en un nouveau.</h1>
        <button type="button" class="pt-btn" onClick={ferme}>
          Fermer
        </button>
      </div>
    );
  if (a.type === 'couple' && dejaLie && !changer)
    return (
      <div class="so-pleine" role="dialog" aria-label="Invitation">
        <h1 class="so-h1">Tu es déjà lié à {dejaLie}</h1>
        <p>Changer pour {nom ?? 'cette personne'} ?</p>
        <button type="button" class="pt-btn pt-p" onClick={() => setChanger(true)}>
          Changer
        </button>
        <button type="button" class="pt-lien" onClick={ferme}>
          Garder
        </button>
      </div>
    );
  return (
    <div class="so-pleine" role="dialog" aria-label="Invitation" data-so="invitation">
      <h1 class="so-h1">{titre}</h1>
      <p>
        {a.type === 'couple'
          ? 'Vous verrez les titres que vous aimerez tous les deux.'
          : 'Vous verrez chacun ce que l’autre aime et ses titres adorés.'}
      </p>
      <button type="button" class="pt-btn pt-p" data-so="accepter" onClick={accepter}>
        {a.type === 'couple' ? 'Lier nos comptes' : 'Devenir amis'}
      </button>
      <button
        type="button"
        class="pt-lien"
        onClick={() => {
          if (a.type !== 'couple') mesurer('ami_refuse');
          ferme();
        }}
      >
        Non merci
      </button>
    </div>
  );
}

function useBoite<T>(b: { get(): T; ecouter(f: (v: T) => void): () => boolean | undefined }): T {
  const [v, setV] = useState<T>(b.get());
  useEffect(() => {
    b.ecouter(setV);
  }, [b.ecouter]);
  return v;
}

function ResultatInvite({ r }: { r: Resultat }) {
  const [txt, setTxt] = useState<string | null>(null);
  useEffect(() => {
    mesurer('invitation_resultat_vu');
    if (!r.id) return setTxt('Pas encore assez de titres en commun.');
    goutsCommuns(r.id)
      .then((g) => setTxt(phraseGouts(g.pct, g.n) ?? 'Pas encore assez de titres en commun.'))
      .catch(() => setTxt('Pas encore assez de titres en commun.'));
  }, [r.id]);
  const pct = txt?.includes('sur 10');
  return (
    <div class="so-pleine" role="dialog" aria-label="Résultat" data-so="resultat-invite">
      <p class="pt-petit">Toi et {r.prenom}</p>
      <h1 class="so-h1">{txt ?? '…'}</h1>
      {!pct && txt ? <p>Plus vous notez, plus on trouve.</p> : null}
      <button type="button" class="pt-btn pt-p" onClick={() => resultatInvite.set(null)}>
        Continuer
      </button>
    </div>
  );
}
