// Bandeau « Vérifie ton e-mail » (docs/lot2-textes.md, section « Bandeau »). Visible pour un compte anonyme avec une adresse en
// attente, ou un e-mail jamais confirmé. Posé par l'ancien code : <div data-ilot="bandeau-verif" data-ou="ensemble|pourtoi">.
import { useEffect, useRef, useState } from 'preact/hooks';
import './BandeauVerification.css';
import { flair as flairGlobal, mesurer } from './globaux';
import { utilisateurAuth } from './store';
import {
  adresseEnAttente,
  DELAI_RENVOI_MS,
  nonVerifie,
  renvoiPossible,
  typeRenvoi,
  type UtilisateurAuth,
} from './visite/logique';

interface AuthClient {
  getUser(): PromiseLike<{ data?: { user?: UtilisateurAuth | null }; error?: unknown }>;
  resend(p: { type: string; email: string }): PromiseLike<{ error?: unknown }>;
}
interface CloudAuth {
  client?: { auth?: AuthClient };
  session?: () => PromiseLike<unknown>;
  onAuth?: (cb: () => void) => () => void;
  convertirEmail?: (email: string) => PromiseLike<unknown>;
}
const cloud = (): CloudAuth => (flairGlobal() as unknown as { cloud?: CloudAuth }).cloud ?? {};

let lecture: Promise<void> | null = null;
/** Relit l'utilisateur Auth (une lecture à la fois). Sans compte ou sans réseau : on garde la dernière valeur connue. */
export function relireVerification(): Promise<void> {
  if (lecture) return lecture;
  lecture = (async () => {
    try {
      const c = cloud();
      const s = c.session ? await c.session() : null;
      if (!s) return void utilisateurAuth.set(null);
      const r = await c.client?.auth?.getUser();
      if (r?.data?.user) utilisateurAuth.set(r.data.user);
      else if (r && !r.error) utilisateurAuth.set(null);
    } catch {
      /* réseau coupé : on garde l'affichage actuel */
    }
  })().finally(() => {
    lecture = null;
  });
  return lecture;
}

/** Vrai si le compte courant a une adresse non vérifiée (lu par l'ancien code pour le message de liaison). */
export function moiNonVerifie(): boolean {
  return nonVerifie(utilisateurAuth.get());
}

// Départ du compte à rebours de 30 s : partagé entre les emplacements pour ne pas repartir à chaque re-rendu.
let depuis = 0;
let vuMesure = false;

function messageErreur(e: unknown): string {
  const m = String((e as { message?: string } | null)?.message ?? '');
  const st = (e as { status?: number } | null)?.status;
  const k = (e as { code?: string } | null)?.code;
  if (k === 'trop_essais') return 'Trop d’essais, réessaie dans 1 minute.';
  if (k === 'adresse_refusee') return 'Cette adresse est refusée.';
  if (st === 0 || /fetch|network/i.test(m)) return 'Pas de connexion. Réessaie dans un instant.';
  if (/not authorized|not allowed/i.test(m))
    return 'L’envoi d’e-mails n’est pas encore ouvert. Tes résultats restent gardés sur ce téléphone.';
  return 'Ça n’a pas marché. Réessaie dans quelques minutes.';
}

/** Envoi d'e-mails coupé pour l'instant (demande d'Aubin) : le bandeau reste, sans bouton d'envoi. */
const ENVOI_EMAILS = false;
export function BandeauVerification(props: Record<string, string> = {}) {
  const [u, setU] = useState(utilisateurAuth.get());
  const [, forcer] = useState(0);
  const [envoye, setEnvoye] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');
  const [changer, setChanger] = useState(false);
  const [adr, setAdr] = useState('');
  const monte = useRef(true);

  useEffect(() => {
    monte.current = true;
    const abo = utilisateurAuth.ecouter(setU);
    relireVerification();
    const relit = () => {
      if (document.visibilityState !== 'hidden') relireVerification();
    };
    document.addEventListener('visibilitychange', relit);
    window.addEventListener('focus', relit);
    const off = cloud().onAuth?.(relit);
    const id = setInterval(() => forcer((n) => n + 1), 1000);
    return () => {
      monte.current = false;
      abo();
      off?.();
      clearInterval(id);
      document.removeEventListener('visibilitychange', relit);
      window.removeEventListener('focus', relit);
    };
  }, []);

  const visible = nonVerifie(u);
  useEffect(() => {
    if (!visible) return;
    if (!depuis) depuis = Date.now();
    if (!vuMesure) {
      vuMesure = true;
      mesurer('bandeau_verification', { action: 'vu' });
    }
  }, [visible]);

  // Une fois vérifié, le prochain bandeau repart de zéro.
  useEffect(() => {
    if (!visible && u !== null) {
      depuis = 0;
      vuMesure = false;
    }
  }, [visible, u]);

  if (!u || !visible) return null;
  const adresse = adresseEnAttente(u);
  const pret = renvoiPossible(depuis || Date.now(), Date.now());
  const reste = Math.max(
    0,
    Math.ceil((DELAI_RENVOI_MS - (Date.now() - (depuis || Date.now()))) / 1000),
  );

  const renvoyer = async () => {
    if (!pret || occupe) return;
    setOccupe(true);
    setErreur('');
    mesurer('bandeau_verification', { action: 'renvoyer' });
    try {
      const r = await cloud().client?.auth?.resend({ type: typeRenvoi(u), email: adresse });
      if (r?.error) throw r.error;
      depuis = Date.now();
      if (monte.current) setEnvoye(true);
    } catch (e) {
      if (monte.current) setErreur(messageErreur(e));
    } finally {
      if (monte.current) setOccupe(false);
    }
  };

  const envoyerAdresse = async (ev: Event) => {
    ev.preventDefault();
    const nouvelle = adr.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nouvelle) || occupe) {
      setErreur("Cette adresse n'a pas l'air bonne.");
      return;
    }
    setOccupe(true);
    setErreur('');
    mesurer('bandeau_verification', { action: 'changer' });
    try {
      await cloud().convertirEmail?.(nouvelle);
      depuis = Date.now();
      setChanger(false);
      setAdr('');
      setEnvoye(true);
      await relireVerification();
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      if (monte.current) setOccupe(false);
    }
  };

  return (
    <>
      <div class="bv" role="status" data-testid="bandeau-verif">
        <div class="bv-haut">
          <svg class="bv-i" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="m3 7 9 6 9-6" />
          </svg>
          <div>
            <p class="bv-titre">Vérifie ton e-mail pour débloquer Ensemble</p>
            {adresse && <p class="bv-adr">On a écrit à {adresse}</p>}
          </div>
        </div>
        {changer ? (
          <form class="bv-form" onSubmit={envoyerAdresse} noValidate>
            <label class="bv-lbl" for="bv-adr">
              Nouvelle adresse e-mail
            </label>
            <input
              id="bv-adr"
              type="email"
              autocomplete="email"
              value={adr}
              onInput={(e) => setAdr((e.target as HTMLInputElement).value)}
            />
            <div class="bv-actions">
              <button type="submit" class="bv-lien fort" disabled={occupe}>
                {occupe ? 'Envoi en cours…' : 'Envoyer'}
              </button>
              <button type="button" class="bv-lien" onClick={() => setChanger(false)}>
                Retour
              </button>
            </div>
          </form>
        ) : !ENVOI_EMAILS ? null : (
          <div class="bv-actions">
            <button
              type="button"
              class="bv-lien fort"
              disabled={!pret || occupe}
              aria-disabled={!pret || occupe}
              onClick={renvoyer}
              title={pret ? undefined : `Disponible dans ${reste} s`}
            >
              {occupe ? 'Envoi en cours…' : 'Renvoyer le lien'}
            </button>
            <button type="button" class="bv-lien" onClick={() => setChanger(true)}>
              Changer d'adresse
            </button>
          </div>
        )}
        {envoye && !erreur && <p class="bv-note">Lien envoyé.</p>}
        {erreur && (
          <p class="bv-note err" role="alert">
            {erreur}
          </p>
        )}
      </div>
      {props.ou === 'ensemble' && (
        <p class="bv-aide">Ensemble sert à choisir à deux. On vérifie que c'est bien toi.</p>
      )}
    </>
  );
}
