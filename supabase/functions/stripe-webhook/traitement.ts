// Traitement d'un appel du webhook Stripe, sans dépendance à Deno ni à Supabase (testable sous Node).
// index.ts fournit les secrets et deux fonctions : appliquer (RPC abonnement_appliquer, clé de service) et
// lireAbonnement (GET /v1/subscriptions/{id} chez Stripe).
//
// Réponses : 405 hors POST ; 503 si un secret manque (paiement pas encore configuré, rien n'est lu) ;
// 400 sans écriture si l'en-tête manque, si la signature est fausse, si l'horodatage a plus de 5 min, si le JSON
// est illisible ; 200 si l'événement est écrit ou volontairement ignoré (déjà traité : 200 « deja_vu » sans écriture,
// pour que Stripe cesse de le renvoyer ; type non suivi, compte inconnu, événement plus ancien que l'état gardé) ; 500 si Stripe ou la base échouent
// (Stripe renverra l'événement plus tard, et rien n'a été marqué comme vu).
import { verifierSignature } from './signature.ts';

export type Statut = 'actif' | 'essai' | 'impaye' | 'incomplet' | 'annule' | 'pause';
export type Ecriture = {
  evenement: string; // id de l'événement Stripe (evt_…), clé anti-rejeu
  user_id: string | null; // null : retrouvé par la base grâce à abonnement_ext
  statut: Statut;
  client_ext: string | null;
  abonnement_ext: string;
  fin_periode: string | null; // ISO 8601
  date: string; // date de création de l'événement (ISO 8601) : un événement plus ancien que l'état gardé est ignoré
};
export type Resultat = 'ok' | 'rejeu' | 'inconnu' | 'ancien';
export type AbonnementStripe = {
  id?: unknown;
  status?: unknown;
  customer?: unknown;
  current_period_end?: unknown;
  metadata?: unknown;
  items?: { data?: Array<{ current_period_end?: unknown }> };
};
export type Secrets = { webhook?: string; cleSecrete?: string };
export type Dependances = {
  appliquer: (e: Ecriture) => Promise<Resultat>;
  lireAbonnement: (id: string) => Promise<AbonnementStripe>;
  maintenantS?: () => number;
  journal?: (...x: unknown[]) => void;
};

const TAILLE_MAX = 512 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ID_STRIPE = /^[A-Za-z0-9_]{1,255}$/;
const STATUTS: Record<string, Statut> = {
  active: 'actif',
  trialing: 'essai',
  past_due: 'impaye',
  unpaid: 'impaye',
  incomplete: 'incomplet',
  incomplete_expired: 'incomplet',
  canceled: 'annule',
  paused: 'pause',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
function idDe(x: unknown): string | null {
  const v = typeof x === 'string' ? x : x && typeof x === 'object' ? (x as { id?: unknown }).id : null;
  return typeof v === 'string' && ID_STRIPE.test(v) ? v : null;
}
function uuidDe(x: unknown): string | null {
  return typeof x === 'string' && UUID.test(x.toLowerCase()) ? x.toLowerCase() : null;
}
function iso(s: unknown): string | null {
  return typeof s === 'number' && Number.isFinite(s) && s > 0 ? new Date(s * 1000).toISOString() : null;
}
// Fin de période : au niveau de l'abonnement (anciennes versions de l'API Stripe) ou de ses lignes (versions 2025 et après).
function finPeriode(a: AbonnementStripe): string | null {
  if (typeof a.current_period_end === 'number') return iso(a.current_period_end);
  const fins = (a.items?.data ?? []).map((i) => i?.current_period_end).filter((x): x is number => typeof x === 'number');
  return fins.length ? iso(Math.max(...fins)) : null;
}
function statutDe(a: AbonnementStripe): Statut {
  return (typeof a.status === 'string' && STATUTS[a.status]) || 'incomplet'; // inconnu : jamais actif
}
function userDeMetadata(a: AbonnementStripe): string | null {
  const m = a.metadata;
  return m && typeof m === 'object' ? uuidDe((m as { user_id?: unknown }).user_id) : null;
}

export async function traiterWebhook(req: Request, secrets: Secrets, deps: Dependances): Promise<Response> {
  const log = deps.journal ?? (() => {});
  if (req.method !== 'POST') return json({ error: 'methode' }, 405);
  if (!secrets.webhook || !secrets.cleSecrete) return json({ error: 'paiement_non_configure' }, 503);
  if (Number(req.headers.get('Content-Length') || 0) > TAILLE_MAX) return json({ error: 'taille' }, 400);
  const brut = new Uint8Array(await req.arrayBuffer());
  if (brut.length > TAILLE_MAX) return json({ error: 'taille' }, 400);

  const maintenant = deps.maintenantS ? deps.maintenantS() : Math.floor(Date.now() / 1000);
  const v = await verifierSignature(brut, req.headers.get('Stripe-Signature'), secrets.webhook, maintenant);
  if (!v.ok) return json({ error: v.raison }, 400);

  let ev: { id?: unknown; type?: unknown; created?: unknown; data?: { object?: Record<string, unknown> } };
  try {
    ev = JSON.parse(new TextDecoder().decode(brut));
  } catch {
    return json({ error: 'json' }, 400);
  }
  const evId = typeof ev?.id === 'string' && /^evt_[A-Za-z0-9]{1,251}$/.test(ev.id) ? ev.id : null;
  const date = iso(ev?.created);
  const obj = ev?.data?.object;
  if (!evId || !date || !obj || typeof obj !== 'object') return json({ error: 'evenement' }, 400);
  const type = String(ev.type);

  let e: Ecriture;
  if (type === 'checkout.session.completed') {
    // Lien entre le compte (client_reference_id) et l'abonnement ; l'état est relu chez Stripe (la session n'a
    // ni statut d'abonnement ni fin de période).
    const user = uuidDe(obj.client_reference_id);
    const abo = idDe(obj.subscription);
    if (obj.mode !== 'subscription' || !user || !abo) return json({ ok: true, ignore: 'session' });
    let a: AbonnementStripe;
    try {
      a = await deps.lireAbonnement(abo);
    } catch (err) {
      log('stripe-webhook', evId, type, 'lecture_abonnement', String((err as Error)?.message || err));
      return json({ error: 'stripe' }, 500);
    }
    e = { evenement: evId, user_id: user, statut: statutDe(a), client_ext: idDe(obj.customer), abonnement_ext: abo, fin_periode: finPeriode(a), date };
  } else if (type === 'customer.subscription.updated' || type === 'customer.subscription.deleted') {
    const a = obj as AbonnementStripe;
    const abo = idDe(a.id);
    if (!abo) return json({ error: 'evenement' }, 400);
    e = {
      evenement: evId,
      user_id: userDeMetadata(a), // posé par la fonction paiement (subscription_data.metadata.user_id)
      statut: type === 'customer.subscription.deleted' ? 'annule' : statutDe(a),
      client_ext: idDe(a.customer),
      abonnement_ext: abo,
      fin_periode: finPeriode(a),
      date,
    };
  } else {
    return json({ ok: true, ignore: 'type' });
  }

  let r: Resultat;
  try {
    r = await deps.appliquer(e);
  } catch (err) {
    log('stripe-webhook', evId, type, 'base', String((err as Error)?.message || err));
    return json({ error: 'serveur' }, 500);
  }
  log('stripe-webhook', evId, type, r); // ni compte ni e-mail dans les journaux
  if (r === 'rejeu') return json({ ok: true, deja_vu: true }); // aucune écriture ; Stripe arrête de renvoyer
  if (r === 'ok') return json({ ok: true });
  return json({ ok: true, ignore: r });
}
