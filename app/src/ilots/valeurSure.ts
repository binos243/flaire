// Règle d'affichage du chiffre « Valeur sûre » (docs/lot1-plan.md, section 7). Jamais de chiffre inventé.
export type SourceChiffre = 'perso' | 'collectif' | 'aucun';
export interface ChiffreValeurSure {
  source: SourceChiffre;
  /** « X fois sur 10 », entier de 0 à 10 ; absent pour `aucun`. */
  x?: number;
  n?: number;
}
export const SEUIL_PERSO = 10;
export const SEUIL_COLLECTIF_N = 30;
export const SEUIL_COLLECTIF_PERSONNES = 5;

const nombre = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

/** `v` est une part entre 0 et 1 ; renvoie un entier sur 10 (ou null si invalide). */
export function surDix(v: unknown): number | null {
  const p = nombre(v);
  if (p === null || p < 0 || p > 1) return null;
  return Math.round(p * 10);
}

export function perso(
  p: { v?: unknown; n?: unknown } | null | undefined,
): ChiffreValeurSure | null {
  const n = nombre(p?.n);
  const x = surDix(p?.v);
  return n !== null && n >= SEUIL_PERSO && x !== null ? { source: 'perso', x, n } : null;
}

export function collectif(
  c: { v?: unknown; n?: unknown; personnes?: unknown } | null | undefined,
): ChiffreValeurSure | null {
  const n = nombre(c?.n);
  const pers = nombre(c?.personnes);
  const x = surDix(c?.v);
  return n !== null &&
    pers !== null &&
    n >= SEUIL_COLLECTIF_N &&
    pers >= SEUIL_COLLECTIF_PERSONNES &&
    x !== null
    ? { source: 'collectif', x, n }
    : null;
}

/** Personnel d'abord ; sinon collectif ; sinon aucun chiffre. */
export function choisirChiffre(
  p: { v?: unknown; n?: unknown } | null | undefined,
  c: { v?: unknown; n?: unknown; personnes?: unknown } | null | undefined,
): ChiffreValeurSure {
  return perso(p) ?? collectif(c) ?? { source: 'aucun' };
}
