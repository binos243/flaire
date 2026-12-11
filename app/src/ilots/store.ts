// État partagé des îlots Preact (vide pour l'instant). Toute clé locale commence par `flair2_`.
export const PREFIXE_CLE = 'flair2_';

export function cle(nom: string): string {
  return `${PREFIXE_CLE}${nom}`;
}

export const store = {};
