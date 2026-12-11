// Façade typée vers l'ancien code (window.Flair) : pool de titres, TMDB, comptes, mesure.
import type { Title } from '../../engine/engine';
import { flair, mesurer } from '../globaux';

export type Session = { access_token: string; user: { id: string; is_anonymous?: boolean } } | null;
export interface Interrupteurs {
  connexion_google: boolean;
  connexion_apple: boolean;
}
export interface Cloud {
  geste(): Promise<Session>;
  session(): Promise<Session>;
  estAnonyme(s: Session): boolean;
  toutEnvoye(): Promise<boolean>;
  convertirEmail(email: string, redirect?: string): Promise<boolean>;
  connexionParLien(email: string, redirect?: string): Promise<boolean>;
  verifierLien(tokenHash: string, type?: string): Promise<Session>;
  verifierCode(email: string, code: string, type?: string): Promise<Session>;
  relireUtilisateur(): Promise<boolean>;
  interrupteurs(): Promise<Interrupteurs>;
  identite(provider: 'google' | 'apple', redirect?: string): Promise<boolean>;
  repriseCreer(reponses: unknown): Promise<string | null>;
  repriseLire(code: string): Promise<ReponsesReprise | null>;
  ecrire(doc: Record<string, unknown>): Promise<unknown>;
  supprimer(id: string): Promise<unknown>;
  majProfil(patch: Record<string, unknown>): Promise<unknown>;
  profil(): Promise<{
    questionnaire?: Questionnaire | null;
    reglages?: Record<string, unknown>;
  } | null>;
  titres(): Promise<Array<Record<string, unknown>>>;
}
export interface Questionnaire {
  type?: string;
  format?: string;
  reponses?: Record<string, number>;
  epoque?: number | null;
}
/** Contenu d'un code de reprise (clés permises par le serveur). */
export interface ReponsesReprise {
  titres?: string[];
  epoque?: number | null;
  format?: string | null;
  plateformes?: string[] | null;
  duels?: string[];
  src?: string | null;
  titre_lien?: string | null;
}
export interface Legacy {
  demoPool?: () => Title[];
  libraryTitle?: (id: string) => Title | null;
  ONBOARD?: string[];
  tmdb?: {
    search(q: string): Promise<Title[]>;
    details(media: string, id: number): Promise<Title>;
  };
  cloud?: Cloud;
  data?: {
    charger?: () => Promise<unknown>;
    state?: {
      compte?: { etat?: string; userId?: string | null; anonyme?: boolean; email?: string | null };
    };
  };
}
export function L(): Legacy {
  return flair() as unknown as Legacy;
}
/** Compte non anonyme déjà ouvert sur l'appareil (son adresse, ou « un autre compte »), sinon null. */
export function compteOuvert(): string | null {
  const c = L().data?.state?.compte;
  return c?.etat === 'connecte' && c.anonyme !== true ? (c.email ?? 'un autre compte') : null;
}
export function cloud(): Cloud | null {
  return L().cloud ?? null;
}
export { mesurer };
