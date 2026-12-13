// Appels du social (docs/lot4-serveur.md) : un seul chemin, des erreurs à codes stables.
import { flair } from '../globaux';

export const CODES = [
  'email_non_verifie',
  'social_reserve',
  'trop_de_demandes',
  'trop_d_amis',
  'pas_ami',
  'mot_trop_long',
  'titre_invalide',
  'trop_d_envois',
  'nom_invalide',
  'trop_de_groupes',
  'groupe_plein',
  'pas_membre',
  'pas_createur',
  'trop_de_titres',
  'interdit',
  'introuvable',
  'partage_invalide',
  'profil_absent',
] as const;
export type CodeErreur = (typeof CODES)[number] | 'reseau' | 'inconnue';

export class ErreurSocial extends Error {
  code: CodeErreur;
  constructor(code: CodeErreur) {
    super(code);
    this.code = code;
  }
}

export function codeDe(e: unknown): CodeErreur {
  const m = String((e as { message?: unknown } | null)?.message ?? e ?? '').trim();
  const trouve = CODES.find((c) => m === c || m.includes(c));
  if (trouve) return trouve;
  if (/fetch|network|réseau|load failed/i.test(m)) return 'reseau';
  return 'inconnue';
}

/** Appelle une RPC. Une erreur du serveur devient une `ErreurSocial` à code stable. */
export async function rpc<T>(nom: string, args: Record<string, unknown> = {}): Promise<T> {
  const c = flair().cloud?.client;
  if (!c) throw new ErreurSocial('reseau');
  let r: { data: unknown; error: unknown };
  try {
    r = await c.rpc(nom, args);
  } catch (e) {
    throw new ErreurSocial(codeDe(e) === 'inconnue' ? 'reseau' : codeDe(e));
  }
  if (r.error) throw new ErreurSocial(codeDe(r.error));
  return r.data as T;
}

export interface MonSocial {
  verifie: boolean;
  droit: boolean;
  raison: 'premier_100' | 'flairplus' | 'test' | null;
  places_restantes: number | null;
}
export interface AmiLigne {
  ami: string;
  prenom: string;
  archetype: string | null;
  depuis: string;
}
export interface Partage {
  adn?: Record<string, number>;
  archetype?: string;
  phrase?: string;
  avatar?: unknown;
}
export interface TitreEnvoye {
  id: string;
  titre: string;
  annee?: number | null;
  type?: string | null;
  poster?: string | null;
  tmdb?: { media: string; id: number } | null;
}
export interface FicheAmiDonnees {
  prenom: string;
  partage: Partage | null;
  adores: { id: string; titre: string; annee: number | null; type: string | null }[];
  communs: number;
  accord_pct: number | null;
}
export interface Envoi {
  id: number;
  de: string;
  de_prenom: string;
  a: string;
  a_prenom: string;
  titre: TitreEnvoye;
  mot: string | null;
  cree: string;
  lu: boolean;
}
export interface GroupeDonnees {
  id: string;
  nom: string;
  code: string;
  cree_par: string;
  membres: { user: string; prenom: string; role: string }[];
  titres: { titre_id: string; titre: TitreEnvoye; ajoute_par: string; cree: string }[];
}
export interface ContraintesGroupe {
  membres: { user: string; prenom: string }[];
  a_eviter: string[];
  deja_vus: string[];
}

export const monSocial = () => rpc<MonSocial>('mon_social');
export const monCodeAmi = () => rpc<string>('mon_code_ami');
export const ajouterAmi = (code: string) =>
  rpc<{ ami: string; prenom: string; deja: boolean } | null>('ajouter_ami', { p_code: code });
export const retirerAmi = (ami: string) => rpc<void>('retirer_ami', { p_ami: ami });
export const mesAmis = () => rpc<AmiLigne[]>('mes_amis');
export const publierPartage = (p: Partage) => rpc<void>('publier_partage', { p_partage: p });
export const amiFiche = (ami: string) => rpc<FicheAmiDonnees>('ami_fiche', { p_ami: ami });
export const goutsCommuns = (autre: string) =>
  rpc<{ pct: number | null; n: number }>('gouts_communs', { p_autre: autre });
export const envoyerTitre = (ami: string, titre: TitreEnvoye, mot: string) =>
  rpc<number>('envoyer_titre', { p_ami: ami, p_titre: titre, p_mot: mot });
export const mesEnvois = () => rpc<Envoi[]>('mes_envois');
export const envoiLu = (id: number) => rpc<void>('envoi_lu', { p_id: id });
export const groupeCreer = (nom: string) =>
  rpc<{ id: string; code: string }>('groupe_creer', { p_nom: nom });
export const groupeRejoindre = (code: string) =>
  rpc<{ id: string; nom: string } | null>('groupe_rejoindre', { p_code: code });
export const groupeQuitter = (id: string) => rpc<void>('groupe_quitter', { p_id: id });
export const groupeAjouterTitre = (id: string, titre: TitreEnvoye) =>
  rpc<void>('groupe_ajouter_titre', { p_id: id, p_titre: titre });
export const mesGroupes = () => rpc<GroupeDonnees[]>('mes_groupes');
export const groupeContraintes = (id: string) =>
  rpc<ContraintesGroupe>('groupe_contraintes', { p_id: id });
export const invitationInfo = (code: string) =>
  rpc<{ prenom: string } | null>('invitation_info', { p_code: code });
export const coupleMatchs = () => rpc<{ titre_id: string; titre: TitreEnvoye }[]>('couple_matchs');
export const lierPartenaire = (code: string) => rpc<unknown>('lier_partenaire', { p_code: code });

/** Le message montré pour chaque erreur (docs/lot4-textes.md, §2.4 et §3). */
export function messageErreur(code: CodeErreur): string {
  switch (code) {
    case 'email_non_verifie':
      return 'Vérifie ton e-mail pour continuer.';
    case 'trop_de_demandes':
      return 'Trop d’essais. Réessaie dans un moment.';
    case 'trop_d_amis':
      return 'Tu as atteint 50 amis.';
    case 'pas_ami':
      return 'Vous n’êtes plus amis.';
    case 'trop_d_envois':
      return 'Tu as envoyé beaucoup de titres. Réessaie demain.';
    case 'groupe_plein':
      return 'Ce groupe est complet : 8 personnes.';
    case 'trop_de_groupes':
      return 'Tu es déjà dans 5 groupes.';
    case 'nom_invalide':
      return 'Donne un nom au groupe, 40 signes au plus.';
    case 'reseau':
      return 'Pas de connexion. Réessaie dans un instant.';
    case 'pas_membre':
      return 'Tu ne fais plus partie de ce groupe.';
    default:
      return 'Ça n’a pas marché. Réessaie dans quelques minutes.';
  }
}
