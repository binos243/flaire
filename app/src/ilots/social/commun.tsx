// Briques communes du social : droit d'accès, bandeaux d'erreur, avatars.
import { useEffect, useState } from 'preact/hooks';
import { mesurer } from '../globaux';
import { boite } from '../store';
import '../pourtoi/pourtoi.css';
import './social.css';
import { type CodeErreur, ErreurSocial, type MonSocial, messageErreur, monSocial } from './serveur';

/** Dernier droit lu (une lecture à la fois ; relu à chaque ouverture d'écran). */
export const droit = boite<MonSocial | null>(null);

export function useDroit(): { soc: MonSocial | null; erreur: CodeErreur | null } {
  const [soc, setSoc] = useState<MonSocial | null>(droit.get());
  const [erreur, setErreur] = useState<CodeErreur | null>(null);
  useEffect(() => {
    let vivant = true;
    monSocial()
      .then((s) => {
        droit.set(s);
        if (vivant) setSoc(s);
      })
      .catch((e) => vivant && setErreur(e instanceof ErreurSocial ? e.code : 'inconnue'));
    return () => {
      vivant = false;
    };
  }, []);
  return { soc, erreur };
}

/** Compte non vérifié : « Vérifie ton e-mail » (textes 1.2). */
export function VerifieTonEmail({ places }: { places: number | null }) {
  return (
    <section class="so-carte so-centre" data-so="verifie">
      <h2>Vérifie ton e-mail</h2>
      <p>Pour ajouter des amis, garde d'abord tes résultats.</p>
      {places !== null && places > 0 ? (
        <p class="pt-petit">Il reste {places} places gratuites pour les amis et les groupes.</p>
      ) : null}
      <a class="pt-btn pt-p" href="#profil" data-act="garder-resultats">
        Garder mes résultats
      </a>
    </section>
  );
}

/** Offre terminée (textes 1.4) : ne s'affiche que si le serveur refuse avec `social_reserve`. */
export function SocialFerme({ onPlusTard }: { onPlusTard?: () => void }) {
  return (
    <section class="so-carte so-centre" data-so="ferme">
      <h2>Amis et groupes : Flair+</h2>
      <p>Les 100 places gratuites sont prises. Les amis sont dans Flair+.</p>
      <p class="pt-petit">Le couple reste gratuit.</p>
      <a class="pt-btn pt-p" href="#flairplus">
        Voir Flair+
      </a>
      {onPlusTard ? (
        <button type="button" class="pt-lien" onClick={onPlusTard}>
          Pas maintenant
        </button>
      ) : null}
    </section>
  );
}

export function Erreur({ code, prenom }: { code: CodeErreur | null; prenom?: string }) {
  if (!code) return null;
  if (code === 'pas_ami' || code === 'email_non_verifie') return <Msg t={messageErreur(code)} />;
  void prenom;
  return <Msg t={messageErreur(code)} />;
}
function Msg({ t }: { t: string }) {
  return (
    <p class="so-err" role="alert">
      {t}
    </p>
  );
}

const TEINTES = [330, 200, 40, 20];
export function Av({ nom, n = 0, grand = false }: { nom: string; n?: number; grand?: boolean }) {
  const h = TEINTES[n % 4] as number;
  return (
    <span
      class={`so-av${grand ? ' so-av-l' : ''}`}
      aria-hidden="true"
      style={{ background: `linear-gradient(160deg,hsl(${h} 45% 38%),hsl(${h} 50% 14%))` }}
    >
      {(nom || '?').charAt(0).toUpperCase()}
    </span>
  );
}

export function estSocialReserve(e: unknown): boolean {
  return (
    e instanceof ErreurSocial && (e.code === 'social_reserve' || e.code === 'email_non_verifie')
  );
}

const vus = new Set<string>();
/** Un événement d'affichage n'est envoyé qu'une fois par page, pas à chaque rendu. */
export function uneFois(nom: string): void {
  if (vus.has(nom)) return;
  vus.add(nom);
  mesurer(nom);
}
