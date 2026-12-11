// Signature des webhooks Stripe (en-tête Stripe-Signature), sans SDK : Web Crypto seulement (Deno et Node).
// En-tête : « t=<horodatage unix>,v1=<hmac hex>[,v1=<hmac hex>…][,v0=…] » (deux v1 pendant un changement de secret).
// Valeur signée : HMAC-SHA256, clé = le secret du webhook tel quel, données = « <t>.<corps brut> ».
// Module pur : aucune variable d'environnement, aucun réseau. Tests : signature.test.ts.

export const TOLERANCE_S = 300; // 5 minutes, dans les deux sens (horloge du serveur Stripe et de Supabase)

export type Verdict = { ok: true; t: number } | { ok: false; raison: 'entete' | 'signature' | 'trop_vieux' };

const enc = new TextEncoder();

export function lireEntete(entete: string | null | undefined): { t: number; v1: string[] } | null {
  if (!entete || entete.length > 4096) return null;
  let t = Number.NaN;
  const v1: string[] = [];
  for (const morceau of entete.split(',')) {
    const i = morceau.indexOf('=');
    if (i < 1) continue;
    const k = morceau.slice(0, i).trim();
    const v = morceau.slice(i + 1).trim();
    if (k === 't' && Number.isNaN(t) && /^\d{1,12}$/.test(v)) t = Number(v);
    else if (k === 'v1' && /^[0-9a-f]{64}$/.test(v) && v1.length < 8) v1.push(v);
  }
  if (Number.isNaN(t) || v1.length === 0) return null;
  return { t, v1 };
}

function hexEnOctets(h: string): Uint8Array {
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(h.slice(2 * i, 2 * i + 2), 16);
  return out;
}

function octetsEnHex(o: Uint8Array): string {
  return Array.from(o, (x) => x.toString(16).padStart(2, '0')).join('');
}

// Comparaison à temps constant : la durée ne dépend pas de la position du premier octet différent.
export function egalTempsConstant(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false; // longueur publique (32 octets pour SHA-256)
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= (a[i] as number) ^ (b[i] as number);
  return d === 0;
}

async function hmacSha256(secret: string, donnees: Uint8Array): Promise<Uint8Array> {
  const cle = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', cle, donnees as BufferSource));
}

function valeurSignee(t: number, corps: Uint8Array): Uint8Array {
  const prefixe = enc.encode(`${t}.`);
  const out = new Uint8Array(prefixe.length + corps.length);
  out.set(prefixe);
  out.set(corps, prefixe.length);
  return out;
}

// corps : les octets bruts reçus (jamais un JSON relu puis réécrit). maintenantS : horodatage unix en secondes.
export async function verifierSignature(
  corps: Uint8Array | string,
  entete: string | null | undefined,
  secret: string,
  maintenantS: number = Math.floor(Date.now() / 1000),
  toleranceS: number = TOLERANCE_S,
): Promise<Verdict> {
  const e = lireEntete(entete);
  if (!e || !secret) return { ok: false, raison: 'entete' };
  const octets = typeof corps === 'string' ? enc.encode(corps) : corps;
  const attendu = await hmacSha256(secret, valeurSignee(e.t, octets));
  let bon = false;
  for (const v of e.v1) bon = egalTempsConstant(attendu, hexEnOctets(v)) || bon; // toutes les v1 sont comparées
  if (!bon) return { ok: false, raison: 'signature' };
  if (Math.abs(maintenantS - e.t) > toleranceS) return { ok: false, raison: 'trop_vieux' };
  return { ok: true, t: e.t };
}

// Fabrique un en-tête Stripe-Signature (tests locaux, essais du directeur avec un secret factice).
export async function entetePour(corps: Uint8Array | string, secret: string, t: number): Promise<string> {
  const octets = typeof corps === 'string' ? enc.encode(corps) : corps;
  return `t=${t},v1=${octetsEnHex(await hmacSha256(secret, valeurSignee(t, octets)))}`;
}
