// Accueil : « Garde tes résultats » (carte, e-mail, code, navigateur intégré, Google et Apple si leurs interrupteurs sont allumés).
import { useEffect, useState } from 'preact/hooks';
import { googlePermis, integre, plateforme } from '../../premier/integre';
import { COCHE, useEtat } from './commun';
import { cloud, type Interrupteurs, L, mesurer } from './legacy';
import { accueil, maj } from './store';
import { creerCode, source, toutSauver } from './sync';

const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const redirection = (): string => `${location.origin}${location.pathname}`;

const POMME = (
  <svg
    class="ac-svg"
    viewBox="0 0 24 24"
    aria-hidden="true"
    style={{ fill: '#111', stroke: 'none' }}
  >
    <path d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.800.9-3.500.9s-1.800-.8-3-.8C6.900 7.400 5.500 8.300 4.700 9.700 3.100 12.500 4.300 16.600 5.800 18.800c.8 1.100 1.700 2.300 2.900 2.300 1.200 0 1.600-.7 3-.7s1.800.7 3 .7 2-1.100 2.800-2.200c.9-1.300 1.200-2.500 1.300-2.600-.1 0-2.400-.9-2.400-3.700zM14.100 5.800c.6-.8 1.100-1.800.9-2.800-.9 0-2 .6-2.600 1.400-.6.700-1.100 1.700-.9 2.700 1 .1 2-.5 2.600-1.300z" />
  </svg>
);

export type EcranCompte = 'choix' | 'email';

interface Props {
  /** Dans Profil : pas de « Plus tard », phrase d'accompagnement différente. */
  profil?: boolean;
  /** `revelation` : bloc « Débloque toutes tes recommandations » avec « Continuer sans e-mail ». */
  variante?: 'revelation';
  /** Revelation : « Continuer sans e-mail ». */
  onSans?: () => void;
  /** Feuille ouverte par `Flair.actions.garder` : appelé quand la personne a fini (compte confirmé). */
  onFini?: () => void;
  ecran: EcranCompte;
  setEcran: (e: EcranCompte) => void;
}

/** Une carte, ou l'écran de l'e-mail, du code ou de la confirmation. */
export function Garde({ profil, variante, onSans, onFini, ecran, setEcran }: Props) {
  const e = useEtat();
  const ua = navigator.userAgent;
  const dedans = integre(ua) !== 'non';
  const iphone = plateforme(ua) === 'iphone';
  const [sw, setSw] = useState<Interrupteurs>({ connexion_google: false, connexion_apple: false });
  const [copie, setCopie] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => {
    let vivant = true;
    void cloud()
      ?.interrupteurs()
      .then((s) => {
        if (vivant) setSw(s);
      });
    return () => {
      vivant = false;
    };
  }, []);

  /* retour au premier plan : l'e-mail a peut-être été confirmé ailleurs */
  useEffect(() => {
    if (!e.email || e.confirme) return;
    const relire = () => {
      if (document.visibilityState === 'hidden') return;
      void cloud()
        ?.relireUtilisateur()
        .then((ok) => {
          if (!ok) return;
          maj({ confirme: true });
          void L().data?.charger?.();
        });
    };
    document.addEventListener('visibilitychange', relire);
    return () => document.removeEventListener('visibilitychange', relire);
  }, [e.email, e.confirme]);

  if (e.email && e.confirme) return <Confirme profil={!!profil} onFini={onFini} />;
  if (e.email) return <Envoye />;
  if (ecran === 'email') return <Email retour={() => setEcran('choix')} />;

  const ouvrir = async () => {
    mesurer('ouvrir_navigateur', { integre: integre(ua) });
    const code = await creerCode();
    const src = source();
    const lien =
      `${redirection()}?${src ? `src=${encodeURIComponent(src)}&` : ''}${code ? `reprise=${code}` : ''}`.replace(
        /[?&]$/,
        '',
      );
    if (iphone) {
      try {
        await navigator.clipboard.writeText(lien);
      } catch {
        /* collage impossible : la consigne reste affichée */
      }
      setCopie(true);
    } else {
      const u = new URL(lien);
      location.href = `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=com.android.chrome;end`;
    }
  };
  const fournisseur = async (p: 'google' | 'apple') => {
    mesurer('inscription_ouverte', { methode: p });
    setErreur(null);
    try {
      await toutSauver();
      await cloud()?.identite(p, redirection());
    } catch (x) {
      const code = (x as { code?: string }).code;
      if (code !== 'indisponible') setErreur('Connexion annulée. Rien n’est perdu.');
    }
  };
  const bApple = sw.connexion_apple ? (
    <button
      type="button"
      class="ac-btn blanc petit"
      key="apple"
      onClick={() => void fournisseur('apple')}
    >
      {POMME}Continuer avec Apple
    </button>
  ) : null;
  const bGoogle =
    sw.connexion_google && googlePermis(ua) ? (
      <button
        type="button"
        class="ac-btn blanc petit"
        key="google"
        onClick={() => void fournisseur('google')}
      >
        <span style={{ font: '800 18px var(--ui)', color: '#4285f4' }}>G</span>Continuer avec Google
      </button>
    ) : null;
  const bEmail = (
    <button
      type="button"
      class="ac-btn petit"
      key="email"
      data-act="garde-email"
      onClick={() => {
        mesurer('inscription_ouverte', { methode: 'email' });
        setEcran('email');
      }}
    >
      Continuer avec mon e-mail
    </button>
  );
  const ordre = dedans
    ? [bEmail, bApple]
    : iphone
      ? [bApple, bGoogle, bEmail]
      : [bGoogle, bEmail, bApple];
  return (
    <div class="ac-garde" data-garde="choix">
      <h2>
        {dedans
          ? 'Ouvre dans ton navigateur'
          : variante === 'revelation'
            ? 'Débloque toutes tes recommandations'
            : 'Garde tes résultats'}
      </h2>
      <p class="ac-mu" style={{ marginTop: '2px', fontSize: '14px' }}>
        {dedans
          ? 'Ici, la connexion ne marche pas toujours.'
          : 'Ajoute ton e-mail : tu gardes tes notes et tu les retrouves sur tous tes appareils.'}
      </p>
      <div class="col">
        {dedans ? (
          copie ? (
            <button type="button" class="ac-btn ok petit" data-act="lien-copie">
              {COCHE}Lien copié
            </button>
          ) : (
            <button
              type="button"
              class="ac-btn plein petit"
              data-act="ouvrir-navigateur"
              onClick={() => void ouvrir()}
            >
              {iphone ? 'Copier le lien' : 'Ouvre dans ton navigateur'}
            </button>
          )
        ) : null}
        {ordre}
      </div>
      {dedans && copie ? (
        <div class="ac-note-bulle">
          <p style={{ fontWeight: 700, lineHeight: 1.4 }}>
            Lien copié. Appuie sur <span style={{ letterSpacing: '.1em' }}>···</span> puis « Ouvrir
            dans le navigateur ».
          </p>
          <p class="ac-petit" style={{ marginTop: '8px' }}>
            Colle-le dans ton navigateur.
          </p>
        </div>
      ) : null}
      {erreur ? (
        <p class="ac-err" role="alert">
          {erreur}
        </p>
      ) : null}
      {variante === 'revelation' ? (
        <button
          type="button"
          class="ac-lien"
          style={{ marginTop: '2px' }}
          data-act="sans-email"
          onClick={onSans}
        >
          Continuer sans e-mail
        </button>
      ) : null}
    </div>
  );
}

/* ---------- e-mail ---------- */
async function envoyer(
  adresse: string,
  connu: boolean,
): Promise<'ok' | 'reseau' | 'ferme' | 'limite' | 'refusee' | 'erreur'> {
  const c = cloud();
  if (!c) return 'erreur';
  try {
    if (!connu) {
      // Toujours un paramètre : le modèle d'e-mail ajoute « &token_hash=…&type=… » (docs/lot2-gabarits-email.md).
      await c.convertirEmail(adresse, `${redirection()}?lien=1`);
      return 'ok';
    }
    const code = await creerCode();
    await c.connexionParLien(adresse, `${redirection()}?lien=1${code ? `&reprise=${code}` : ''}`);
    return 'ok';
  } catch (x) {
    const m = String((x as Error).message ?? '');
    const k = (x as { code?: string }).code;
    if (!connu && /already|registered|exists|déjà/i.test(m)) return envoyer(adresse, true);
    if (/not authorized|not_authorized|not allowed|n.est pas autoris/i.test(m)) return 'ferme';
    if (k === 'trop_essais') return 'limite';
    if (k === 'adresse_refusee') return 'refusee';
    return k === 'reseau' ? 'reseau' : 'erreur';
  }
}
const MSG: Record<string, string> = {
  reseau: 'Pas de connexion. Réessaie dans un instant.',
  ferme:
    'L’envoi d’e-mails n’est pas encore ouvert. Tes résultats restent gardés sur ce téléphone.',
  limite: 'Trop d’essais, réessaie dans 1 minute.',
  refusee: 'Cette adresse est refusée.',
  erreur: 'Ça n’a pas marché. Réessaie dans quelques minutes.',
};

function Email({ retour }: { retour: () => void }) {
  const [v, setV] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const valider = async (ev: Event) => {
    ev.preventDefault();
    const adresse = v.trim();
    if (!RE_EMAIL.test(adresse)) {
      setErr('Cette adresse n’a pas l’air bonne.');
      return;
    }
    setErr(null);
    setOccupe(true);
    await toutSauver();
    const r = await envoyer(adresse, false);
    setOccupe(false);
    if (r === 'ok') maj({ email: { adresse, envoye: Date.now(), connu: false } });
    else setErr(MSG[r] ?? MSG.erreur ?? null);
  };
  return (
    <form
      class="ac-pad"
      style={{ paddingTop: '22px' }}
      onSubmit={valider}
      noValidate
      data-garde="email"
    >
      <h1>Ton adresse e-mail</h1>
      <div style={{ marginTop: '16px' }}>
        <input
          class={`ac-champ${err ? ' err' : ''}`}
          type="email"
          inputMode="email"
          autocomplete="email"
          placeholder="prenom@example.com"
          aria-label="Ton adresse e-mail"
          value={v}
          onInput={(x) => setV((x.currentTarget as HTMLInputElement).value)}
        />
      </div>
      {err ? (
        <p class="ac-err" role="alert">
          {err}
        </p>
      ) : null}
      <p class="ac-petit" style={{ marginTop: '8px' }}>
        Pas de mot de passe. On t’envoie un lien.
      </p>
      <button type="submit" class="ac-btn plein" style={{ marginTop: '16px' }} disabled={occupe}>
        {occupe ? 'Envoi en cours…' : 'Envoyer le lien'}
      </button>
      <button type="button" class="ac-lien" style={{ marginTop: '4px' }} onClick={retour}>
        Retour
      </button>
    </form>
  );
}

function Envoye() {
  const e = useEtat();
  const mail = e.email;
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [reste, setReste] = useState(0);
  useEffect(() => {
    const tic = () =>
      setReste(Math.max(0, 30 - Math.floor((Date.now() - (mail?.envoye ?? 0)) / 1000)));
    tic();
    const t = setInterval(tic, 1000);
    return () => clearInterval(t);
  }, [mail?.envoye]);
  if (!mail) return null;
  const valider = async (ev: Event) => {
    ev.preventDefault();
    const c = cloud();
    if (!c) return;
    setOccupe(true);
    setErr(null);
    let ok = false;
    for (const type of mail.connu ? ['email', 'magiclink'] : ['email_change', 'email']) {
      try {
        const s = await c.verifierCode(mail.adresse, code, type);
        if (s) {
          ok = true;
          break;
        }
      } catch {
        /* on essaie le type suivant */
      }
    }
    setOccupe(false);
    if (!ok) {
      setErr('Ce code n’est pas bon. Réessaie.');
      return;
    }
    mesurer('inscription', { methode: 'email' });
    mesurer('email_verifie', { meme_navigateur: true });
    maj({ confirme: true });
    void L().data?.charger?.();
  };
  const renvoyer = async () => {
    const r = await envoyer(mail.adresse, mail.connu);
    if (r === 'ok') maj({ email: { ...mail, envoye: Date.now() } });
    else setErr(MSG[r] ?? null);
  };
  return (
    <form
      class="ac-pad"
      style={{ paddingTop: '22px' }}
      onSubmit={valider}
      noValidate
      data-garde="envoye"
    >
      <h1>Regarde tes e-mails</h1>
      <p class="ac-mu" style={{ marginTop: '8px' }}>
        On a envoyé un lien et un code à {mail.adresse}.
      </p>
      <div class="ac-code">
        <input
          type="text"
          inputMode="numeric"
          autocomplete="one-time-code"
          maxLength={6}
          aria-label="Code à 6 chiffres"
          placeholder="······"
          value={code}
          onInput={(x) =>
            setCode((x.currentTarget as HTMLInputElement).value.replace(/\D/g, '').slice(0, 6))
          }
        />
      </div>
      <p class="ac-petit" style={{ marginTop: '6px' }}>
        Code à 6 chiffres
      </p>
      {err ? (
        <p class="ac-err" role="alert">
          {err}
        </p>
      ) : null}
      <button
        type="submit"
        class="ac-btn plein"
        style={{ marginTop: '16px' }}
        disabled={occupe || code.length !== 6}
      >
        Valider le code
      </button>
      <p class="ac-petit" style={{ marginTop: '12px', textAlign: 'center' }}>
        Rien reçu ? Regarde dans tes courriers indésirables.
      </p>
      <div class="ac-ligne">
        <button type="button" class="ac-lien" disabled={reste > 0} onClick={() => void renvoyer()}>
          {reste > 0 ? `Renvoyer dans ${reste} s` : 'Renvoyer'}
        </button>
        <button
          type="button"
          class="ac-lien"
          style={{ color: 'var(--ac-tx)' }}
          onClick={() => maj({ email: null })}
        >
          Changer d’adresse
        </button>
      </div>
    </form>
  );
}

function Confirme({ profil, onFini }: { profil: boolean; onFini?: () => void }) {
  return (
    <div class="ac-pad" style={{ paddingTop: '22px' }} data-garde="confirme">
      <h1>C’est confirmé</h1>
      <div class="ac-confirme">
        {COCHE}
        <div>
          <p style={{ fontWeight: 700 }}>Ton compte est confirmé.</p>
          <p class="ac-petit" style={{ color: 'var(--ac-tx)' }}>
            C’est bon, tes résultats sont gardés.
          </p>
        </div>
      </div>
      <button
        type="button"
        class="ac-btn plein"
        style={{ marginTop: '16px' }}
        onClick={() => {
          maj({ email: null });
          if (onFini) onFini();
          else if (profil) window.dispatchEvent(new CustomEvent('flair:accueil-fini'));
        }}
      >
        Voir mes résultats
      </button>
    </div>
  );
}

/** Dans Profil : la carte pour un compte anonyme. */
export function GardeProfil() {
  const [ecran, setEcran] = useState<EcranCompte>('choix');
  void accueil;
  return <Garde profil ecran={ecran} setEcran={setEcran} />;
}
