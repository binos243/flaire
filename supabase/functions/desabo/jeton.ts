// Jeton de désinscription : « <uuid>.<signature hexadécimale de 64 signes> ». La signature (HMAC-SHA256, clé dans le Vault) est
// calculée et vérifiée uniquement par la base ; ce module ne fait que construire et lire la forme du jeton. Module pur.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SIG = /^[0-9a-f]{64}$/;

export interface Jeton {
  uid: string;
  sig: string;
}

export function lireJeton(t: string | null | undefined): Jeton | null {
  if (!t || t.length > 120) return null;
  const i = t.indexOf('.');
  if (i < 0) return null;
  const uid = t.slice(0, i).toLowerCase();
  const sig = t.slice(i + 1);
  return UUID.test(uid) && SIG.test(sig) ? { uid, sig } : null;
}

export function construireJeton(uid: string, sig: string): string {
  if (!UUID.test(uid) || !SIG.test(sig)) throw new Error('jeton_invalide');
  return `${uid}.${sig}`;
}

export function urlDesabo(base: string, uid: string, sig: string): string {
  return `${base.replace(/\/+$/, '')}/desabo?t=${construireJeton(uid, sig)}`;
}
