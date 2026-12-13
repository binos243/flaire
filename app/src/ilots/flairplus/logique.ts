// Flair+ (lot 3, F2) : fonctions pures. Aucun accès au DOM, au réseau ni à `window`.
// Textes : docs/lot3-textes.md, section 4 (et 3.9 pour la ligne du Profil).

export interface Moi {
  actif: boolean;
  statut: string | null;
  finPeriode: string | null;
  essaiPossible: boolean;
  debloqueJusqua: string | null;
}

/** Réponse brute de `mon_flairplus()` -> forme sûre. Faux au moindre doute. */
export function lireMoi(brut: Record<string, unknown> | null | undefined): Moi {
  const b = brut ?? {};
  const s = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
  return {
    actif: b.actif === true,
    statut: s(b.statut),
    finPeriode: s(b.fin_periode),
    essaiPossible: b.essai_possible === true,
    debloqueJusqua: s(b.debloque_jusqua),
  };
}

const JOUR = 24 * 3600 * 1000;

/** Jours entiers restants avant `fin` (0 = dernier jour), ou null si la date est inconnue ou passée. */
export function joursRestants(fin: string | null, maintenant = Date.now()): number | null {
  if (!fin) return null;
  const t = Date.parse(fin);
  if (Number.isNaN(t) || t <= maintenant) return null;
  return Math.floor((t - maintenant) / JOUR);
}

export function dateLongue(iso: string | null): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(new Date(t));
}

/** « 14 h 30 » */
export function heureCourte(iso: string | null): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const d = new Date(t);
  return `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Un déblocage par la pub est en cours (24 h). */
export function estDebloque(m: Moi, maintenant = Date.now()): boolean {
  if (!m.debloqueJusqua) return false;
  const t = Date.parse(m.debloqueJusqua);
  return !Number.isNaN(t) && t > maintenant;
}

/** La personne a les fonctions Flair+ : abonnée, en essai, ou débloquée pour 24 h. */
export function aFlairplus(m: Moi, maintenant = Date.now()): boolean {
  return m.actif || estDebloque(m, maintenant);
}

export type TypeLigne = 'proposition' | 'actif' | 'essai' | 'impaye' | 'debloque';
export interface Ligne {
  type: TypeLigne;
  titre: string;
  sous?: string;
  /** Lien « Gérer mon abonnement » proposé (abonné, essai, impayé). */
  gerer: boolean;
}

/** Ligne Flair+ du Profil (3.9). null : aucune ligne (interrupteur éteint et personne non abonnée). */
export function ligneProfil(m: Moi, interrupteur: boolean, maintenant = Date.now()): Ligne | null {
  if (m.actif) {
    if (m.statut === 'impaye')
      return { type: 'impaye', titre: 'Seriiz+ : paiement à mettre à jour', gerer: true };
    if (m.statut === 'essai') {
      const n = joursRestants(m.finPeriode, maintenant);
      const titre =
        n === null || n === 0
          ? 'Essai Seriiz+, dernier jour'
          : n === 1
            ? 'Essai Seriiz+, encore 1 jour'
            : `Essai Seriiz+, encore ${n} jours`;
      return { type: 'essai', titre, gerer: true };
    }
    return { type: 'actif', titre: 'Seriiz+ actif', gerer: true };
  }
  if (estDebloque(m, maintenant))
    return {
      type: 'debloque',
      titre: `Seriiz+ jusqu'à demain, ${heureCourte(m.debloqueJusqua)}`,
      gerer: false,
    };
  if (!interrupteur) return null;
  return {
    type: 'proposition',
    titre: 'Seriiz+',
    sous: 'Voir ce que Seriiz+ ajoute.',
    gerer: false,
  };
}

/** Rappel de fin d'essai (J-2) : en essai, deux jours ou moins avant la fin. */
export function rappelEssai(m: Moi, maintenant = Date.now()): boolean {
  if (!m.actif || m.statut !== 'essai') return false;
  const n = joursRestants(m.finPeriode, maintenant);
  return n !== null && n <= 2;
}

/** Offre d'essai à 30 et 60 notes : jamais avant 30 notes, une seule relance à 60. */
export type Palier = 30 | 60;
export function palierOffre(avant: number, apres: number): Palier | null {
  if (avant < 30 && apres >= 30) return 30;
  if (avant < 60 && apres >= 60) return 60;
  return null;
}

export type Formule = 'mensuel' | 'annuel';

export type CodePaiement =
  | 'essai_impossible'
  | 'deja_abonne'
  | 'non_verifie'
  | 'reseau'
  | 'ouverture'
  | 'inattendu';

/** Code du serveur (et statut HTTP) -> code d'interface. */
export function codeErreur(statut: number | null, code: string | null): CodePaiement {
  if (statut === null) return 'reseau';
  if (code === 'essai_impossible') return 'essai_impossible';
  if (statut === 409 || code === 'deja_abonne') return 'deja_abonne';
  if (code === 'non_verifie') return 'non_verifie';
  if (statut >= 500 || code === 'paiement_non_configure' || code === 'stripe') return 'ouverture';
  return 'inattendu';
}

/** Message d'erreur (4.4), selon le contexte pour `essai_impossible`. */
export function messageErreur(
  c: CodePaiement,
  ctx: { dejaAbonne?: boolean; notes?: number } = {},
): string {
  switch (c) {
    case 'essai_impossible':
      if (ctx.dejaAbonne) return 'Tu as déjà eu ton essai de 7 jours.';
      if (typeof ctx.notes === 'number' && ctx.notes < 30) return "L'essai arrive après 30 notes.";
      return "L'essai n'est pas possible pour ce compte. Tu peux choisir une formule.";
    case 'deja_abonne':
      return 'Tu es déjà abonné à Seriiz+.';
    case 'non_verifie':
      return "Pour t'abonner, garde d'abord tes résultats.";
    case 'reseau':
      return 'Pas de connexion. Réessaie dans un instant.';
    case 'ouverture':
      return 'La page de paiement ne s’ouvre pas. Réessaie dans un instant.';
    default:
      return "Ça n'a pas marché. Réessaie dans quelques minutes.";
  }
}

/** Seules les pages de paiement de Stripe, ou la page de l'appli elle-même, sont ouvertes. */
export function urlSure(url: unknown, origine: string): string | null {
  if (typeof url !== 'string') return null;
  try {
    const u = new URL(url, origine);
    const ok =
      u.origin === origine || (u.protocol === 'https:' && /(^|\.)stripe\.com$/.test(u.hostname));
    return ok ? u.href : null;
  } catch {
    return null;
  }
}
