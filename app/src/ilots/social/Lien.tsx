// Arrivée par un lien (#/ami/…, #/compare/…, #/i/…, #/groupe/…) : le code est gardé en attente, puis appliqué
// dès que le compte est vérifié (docs/lot4-parcours.md §2 A3 et §4 C1 à C4 ; textes §2.3 et §4.2).
import { useEffect, useState } from 'preact/hooks';
import { mesurer } from '../globaux';
import { afficherToast } from '../pourtoi/toast';
import { ecrire, lire } from '../store';
import './social.css';
import { segment, toucherSocial } from './etat';
import { type LienEntrant, lireLien } from './logique';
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
  state?: { partenaire?: { prenom?: string } | null; profil?: { code_partage?: string } | null };
}
const donnees = (): FlairData =>
  (window as unknown as { Flair?: { data?: FlairData } }).Flair?.data ?? {};

async function appliquer(a: Attente): Promise<'fait' | 'echec' | 'attente'> {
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
    void appliquer(a);
  }, [a, verifie, invalide]);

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
            <p>Réponds à quelques questions. Flair te dit ce que vous aimez en commun.</p>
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
          </>
        )}
        <button type="button" class="pt-lien" onClick={ferme}>
          {invalide ? 'Fermer' : 'Non merci'}
        </button>
      </div>
    );
  }
  // Questionnaire en cours (sous l'overlay) : rien à montrer, on attend la vérification.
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
          : "Vous verrez chacun l'ADN et les titres adorés de l'autre."}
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
