// Logique pure de la visite guidée et du bandeau de vérification (docs/lot2-plan.md, section 5). Sans DOM.

export const ETAPES = ['chiffre', 'noter', 'sure'] as const;
export type Ancre = (typeof ETAPES)[number];

/** `etape` : index de la bulle en cours (0 = chiffre, 1 = noter, 2 = valeur sûre). `finie` : plus jamais de bulle. */
export interface EtatVisite {
  etape: number;
  finie: boolean;
}

export const DEBUT: EtatVisite = { etape: 0, finie: false };

/** Relit un état gardé sur l'appareil ; tout ce qui est douteux repart du début (jamais d'erreur). */
export function lireEtat(brut: unknown): EtatVisite {
  const b = brut as Partial<EtatVisite> | null;
  if (!b || typeof b !== 'object') return { ...DEBUT };
  if (b.finie === true) return { etape: ETAPES.length - 1, finie: true };
  const e = Number(b.etape);
  return { etape: Number.isInteger(e) && e >= 0 && e < ETAPES.length ? e : 0, finie: false };
}

export function ancre(e: EtatVisite): Ancre | null {
  return e.finie ? null : (ETAPES[e.etape] ?? null);
}

/** Bouton « Suivant » / « C'est parti » : la dernière bulle termine la visite. */
export function suivant(e: EtatVisite): EtatVisite {
  if (e.finie) return e;
  return e.etape >= ETAPES.length - 1
    ? { etape: e.etape, finie: true }
    : { etape: e.etape + 1, finie: false };
}

/** « Passer » : la visite est finie, on ne la recommence jamais seule. */
export function passer(e: EtatVisite): EtatVisite {
  return { etape: e.etape, finie: true };
}

/** Premier titre noté : ferme la bulle Noter et passe à la suivante. Sans effet ailleurs. */
export function apresNote(e: EtatVisite): EtatVisite {
  return !e.finie && ETAPES[e.etape] === 'noter' ? suivant(e) : e;
}

/** « Revoir la visite » (Profil). */
export function relancer(): EtatVisite {
  return { ...DEBUT };
}

/** Action de mesure d'un passage : « finie » quand la dernière bulle est validée. */
export function actionSuivant(e: EtatVisite): 'vue' | 'finie' {
  return e.etape >= ETAPES.length - 1 ? 'finie' : 'vue';
}

// ---- Bandeau de vérification ----

export interface UtilisateurAuth {
  is_anonymous?: boolean;
  email?: string | null;
  new_email?: string | null;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
}

/** Compte anonyme avec une adresse en attente de confirmation, ou e-mail jamais confirmé. Google et Apple sont confirmés. */
export function nonVerifie(u: UtilisateurAuth | null | undefined): boolean {
  if (!u) return false;
  if (u.is_anonymous === true) return !!u.new_email;
  return !!u.email && !u.email_confirmed_at;
}

/** Adresse à laquelle le lien a été envoyé. */
export function adresseEnAttente(u: UtilisateurAuth | null | undefined): string {
  return (u?.new_email || u?.email || '').trim();
}

export const DELAI_RENVOI_MS = 30000;

/** Le bouton « Renvoyer » devient actif 30 s après l'affichage (ou après le dernier envoi). */
export function renvoiPossible(depuis: number, maintenant: number): boolean {
  return maintenant - depuis >= DELAI_RENVOI_MS;
}

/** Type d'e-mail à renvoyer selon l'état du compte. */
export function typeRenvoi(u: UtilisateurAuth): 'email_change' | 'signup' {
  return u.new_email ? 'email_change' : 'signup';
}
