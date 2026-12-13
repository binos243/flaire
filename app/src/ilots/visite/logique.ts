// Logique pure de la visite guidée et du bandeau de vérification (docs/ux-textes-parcours.md, section 6). Sans DOM.

/** Six bulles, une par écran : la note de la première carte, puis les cinq onglets. */
export const ETAPES = ['chiffre', 'pour-toi', 'noter', 'ensemble', 'liste', 'profil'] as const;
export type Ancre = (typeof ETAPES)[number];

/** Textes définitifs. `{note}` : la note réelle de la première carte. */
export const TEXTES: Record<Ancre, string> = {
  chiffre: "{note}, c'est la note qu'on pense que tu lui donneras, d'après tes goûts.",
  'pour-toi': 'Pour toi : nos recommandations, faites pour toi, sur toutes les plateformes.',
  noter: 'Noter : note ce que tu as déjà vu. Chaque note rend tes recommandations plus justes.',
  ensemble: 'Ensemble : trouve quoi regarder à deux ou entre amis.',
  liste: 'Ma liste : ce que tu veux voir, ce que tu regardes, ce que tu as noté.',
  profil: 'Profil : ton portrait de spectateur, tes plateformes et tes réglages.',
};

/** `etape` : index de la bulle en cours. `finie` : plus jamais de bulle. */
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

/** Bouton « Suivant » (ou « Noter mes premiers titres » à la dernière bulle, qui termine la visite). */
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

/** « Revoir la visite » (Profil) : repart de la bulle 1, sur Pour toi. */
export function relancer(): EtatVisite {
  return { ...DEBUT };
}

/** Action de mesure d'un passage : « finie » quand la dernière bulle est validée. */
export function actionSuivant(e: EtatVisite): 'vue' | 'finie' {
  return e.etape >= ETAPES.length - 1 ? 'finie' : 'vue';
}

/** Compteur « 1 sur 6 ». */
export const compteur = (e: EtatVisite): string => `${e.etape + 1} sur ${ETAPES.length}`;

/** Texte de la bulle ; `note` : la note affichée sur la première carte (« 9,2 »). */
export function texteBulle(a: Ancre, note: string | null): string {
  return TEXTES[a].replace('{note}', note ?? 'Cette note');
}

/** Délai (ms) pendant lequel une ancre absente est attendue (cartes encore grises) avant de passer à la bulle suivante. */
export const PATIENCE_MS = 6000;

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
