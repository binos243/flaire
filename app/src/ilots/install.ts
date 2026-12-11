// Logique du bandeau d'installation (pure, testée) : navigateur, visites, refus.
import { ecrire, lire } from './store';

export type CasBandeau = 'direct' | 'ordinateur' | 'safari-iphone' | 'integre' | 'aucun';

const INTEGRE =
  /FBAN|FBAV|FB_IAB|FBIOS|Instagram|TikTok|musical_ly|BytedanceWebview|ByteLocale|Snapchat|LinkedInApp|Line\/|MicroMessenger|Twitter|Pinterest|GSA\/|; wv\)/i;

/** Navigateur intégré à une appli (TikTok, Instagram, Facebook, Snapchat…). */
export function estNavigateurIntegre(ua: string): boolean {
  return INTEGRE.test(ua);
}
export function estIphone(ua: string): boolean {
  return /iPhone|iPad|iPod/.test(ua);
}
/** Vrai Safari iPhone : ni navigateur intégré, ni Chrome/Firefox/Edge/Opera iOS. */
export function estSafariIphone(ua: string): boolean {
  return (
    estIphone(ua) &&
    /Safari\//.test(ua) &&
    !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo/.test(ua) &&
    !estNavigateurIntegre(ua)
  );
}
export function estMobile(ua: string): boolean {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
}

export interface EnvInstall {
  ua: string;
  promptDisponible: boolean;
  dejaInstallee: boolean;
}
export function casBandeau(e: EnvInstall): CasBandeau {
  if (e.dejaInstallee) return 'aucun';
  if (estNavigateurIntegre(e.ua)) return 'integre';
  if (e.promptDisponible) return 'direct';
  if (estSafariIphone(e.ua)) return 'safari-iphone';
  if (!estMobile(e.ua) && /Chrome\/|Edg\//.test(e.ua)) return 'ordinateur';
  return 'aucun';
}

export const CLE_VISITES = 'visites';
export const CLE_REFUS = 'install_refus';
export const CLE_ALERTES = 'alertes_actives';
export const JOURS_REFUS = 30;
const JOUR = 86_400_000;

type Lire = <T>(nom: string, defaut: T) => T;
type Ecrire = (nom: string, valeur: unknown) => void;

/** Incrémente le compteur de visites (une fois par session de navigation, garde injectée). */
export function compterVisite(
  dejaCompte: boolean,
  l: Lire = lire,
  e: Ecrire = ecrire,
): { visites: number; compte: boolean } {
  const actuel = Math.max(0, Math.floor(Number(l<number>(CLE_VISITES, 0)) || 0));
  if (dejaCompte) return { visites: actuel, compte: true };
  e(CLE_VISITES, actuel + 1);
  return { visites: actuel + 1, compte: true };
}

export function refuse(maintenant: number, l: Lire = lire): boolean {
  const t = Number(l<number>(CLE_REFUS, 0)) || 0;
  return t > 0 && maintenant - t < JOURS_REFUS * JOUR;
}

/** Proposé à la 3ᵉ visite ou après activation des alertes, sauf refus de moins de 30 jours. */
export function doitProposer(
  o: { visites: number; alertes: boolean; maintenant: number },
  l: Lire = lire,
): boolean {
  if (refuse(o.maintenant, l)) return false;
  return o.visites >= 3 || o.alertes;
}

let compteSession = false;
/** À appeler une fois au chargement de la page. */
export function enregistrerVisite(): number {
  let deja = compteSession;
  try {
    deja = deja || sessionStorage.getItem('flair2_visite_comptee') === '1';
  } catch {
    /* ignoré */
  }
  const r = compterVisite(deja);
  compteSession = true;
  try {
    sessionStorage.setItem('flair2_visite_comptee', '1');
  } catch {
    /* ignoré */
  }
  return r.visites;
}
