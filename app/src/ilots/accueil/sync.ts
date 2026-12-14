// Accueil : tout ce qui parle au serveur ou au réseau (compte anonyme, écriture au fil de l'eau, recherche, reprise).
// Aucune erreur n'est montrée à la personne : un échec est rejoué au toucher suivant.
import { reponsesDuels } from '../../engine/duels';
import type { Title } from '../../engine/engine';
import { cloud, L, mesurer } from './legacy';
import {
  cleTmdb,
  decoderReprise,
  docDe,
  encoderReprise,
  parTmdb,
  repriseSure,
  titreParId,
} from './logique';
import { accueil, type EtatAccueil, maj } from './store';

/** Événement envoyé une seule fois par accueil (clé = nom). */
export function unefois(nom: string, props: Record<string, unknown> = {}): void {
  const e = accueil.get();
  if (e.evts[nom]) return;
  maj({ evts: { ...e.evts, [nom]: true } });
  mesurer(nom, props);
}
export function source(): string | null {
  const m = (L() as unknown as { mesure?: { source?: () => string } }).mesure;
  try {
    return m?.source?.() ?? null;
  } catch {
    return null;
  }
}

/* ---------- compte anonyme ---------- */
export async function session() {
  const c = cloud();
  if (!c) return null;
  const s = await c.geste();
  if (s) {
    if (c.estAnonyme(s)) unefois('compte_anonyme');
    if (accueil.get().uid !== s.user.id) maj({ uid: s.user.id });
  }
  return s;
}

/* ---------- écriture au fil de l'eau ---------- */
const ecrits: Record<string, string> = {};
interface Voulu {
  t: Title;
  patch: Record<string, unknown>;
}
function voulus(e: EtatAccueil): Record<string, Voulu> {
  const out: Record<string, Voulu> = {};
  const poser = (id: string | null, patch: Record<string, unknown>) => {
    const t = id ? titreParId(id, e) : null;
    if (t) out[t.id] = { t, patch };
  };
  // Chaque titre montré en recommandation entre dans la base (candidat) ; ce que la personne en fait passe ensuite devant.
  for (const id of e.recos ?? []) poser(id, { statut: 'candidat' });
  for (const p of e.picks)
    poser(p.id, p.e === 'coeur' ? { statut: 'vu', etoiles: 4 } : { statut: 'deja_vu' });
  poser(e.decu, { statut: 'vu', etoiles: 2 });
  for (const id of e.vus) poser(id, { statut: 'deja_vu' });
  for (const id of e.envies) poser(id, { statut: 'a_voir' });
  return out;
}
let chaine: Promise<unknown> = Promise.resolve();
async function faire(): Promise<void> {
  const c = cloud();
  if (!c) return;
  const e = accueil.get();
  const s = await session();
  if (!s) return;
  const v = voulus(e);
  const jobs: Promise<unknown>[] = [];
  for (const id of Object.keys(v)) {
    const { t, patch } = v[id] as Voulu;
    const sig = JSON.stringify(patch);
    if (ecrits[id] === sig) continue;
    const now = Date.now();
    jobs.push(
      c.ecrire(docDe(t, { ...patch, source: 'accueil', ajoute: now, maj: now })).then(
        () => {
          ecrits[id] = sig;
        },
        () => undefined,
      ),
    );
  }
  for (const id of Object.keys(ecrits)) {
    if (v[id]) continue;
    jobs.push(
      c.supprimer(id).then(
        () => {
          delete ecrits[id];
        },
        () => undefined,
      ),
    );
  }
  await Promise.all(jobs);
}
/** Écrit ce qui a changé depuis la dernière fois (file : jamais deux passages en même temps). */
export function synchro(): Promise<void> {
  const p = chaine.then(faire, faire).then(
    () => undefined,
    () => undefined,
  );
  chaine = p;
  return p;
}

/** Profil : questionnaire de l'accueil et réglages (les réglages existants sont gardés). */
export async function ecrireProfil(e: EtatAccueil): Promise<boolean> {
  const c = cloud();
  if (!c) return false;
  try {
    const s = await session();
    if (!s) return false;
    const actuel = (await c.profil().catch(() => null))?.reglages ?? {};
    const epoque = e.epoque == null ? 2010 : e.epoque;
    const plats = e.plats ?? [];
    await c.majProfil({
      questionnaire: {
        type: 'accueil',
        format: e.format ?? 'les deux',
        reponses: e.duels.length ? reponsesDuels(e.duels) : (e.reponses ?? {}),
        epoque,
        date: new Date().toISOString(),
      },
      reglages: {
        ...actuel,
        plateformes: plats,
        toutAcces: plats.length === 0,
        strict: true,
        epoque,
      },
    });
    return true;
  } catch {
    return false;
  }
}
/** Tout ce qui est fait part sur le serveur (titres, profil) : avant l'e-mail et avant la reprise. */
export async function toutSauver(): Promise<boolean> {
  await synchro();
  const ok = await ecrireProfil(accueil.get());
  await cloud()
    ?.toutEnvoye()
    .catch(() => undefined);
  return ok;
}

/** Fin de l'accueil : le compte est rechargé, l'ancienne appli prend la suite (Pour toi). */
export async function finir(): Promise<boolean> {
  const ok = await toutSauver();
  if (!ok) return false;
  maj({ etape: 'fini' });
  try {
    await L().data?.charger?.();
  } catch {
    /* l'ancien code relira le compte au prochain rendu */
  }
  window.dispatchEvent(new CustomEvent('flair:accueil-fini'));
  return true;
}

/* ---------- recherche et détails TMDB ---------- */
/** null : réseau coupé. */
export async function chercherTmdb(q: string): Promise<Title[] | null> {
  const tm = L().tmdb;
  if (!tm) return null;
  try {
    const s = await session();
    if (!s) return null;
    const r = await tm.search(q);
    return r
      .filter((t) => t.id && t.titre)
      .map((t) => (t.tmdb ? (parTmdb(t.tmdb.media, t.tmdb.id) ?? t) : t))
      .slice(0, 12);
  } catch {
    return null;
  }
}
/** Titre complet (avec ses traits) pour un identifiant « movie-603 ». */
export async function titreTmdb(cle: string): Promise<Title | null> {
  const m = /^(movie|tv)-(\d{1,9})$/.exec(cle);
  const tm = L().tmdb;
  if (!m || !tm) return null;
  const connu = parTmdb(m[1] as string, Number(m[2]));
  if (connu) return connu;
  try {
    const s = await session();
    if (!s) return null;
    return await tm.details(m[1] as string, Number(m[2]));
  } catch {
    return null;
  }
}
export async function completer(t: Title): Promise<Title> {
  if (t.t || !t.tmdb) return t;
  const c = cleTmdb(t);
  const plein = c ? await titreTmdb(c) : null;
  return plein ? { ...plein, id: t.id } : t;
}

/* ---------- code de reprise ---------- */
export async function creerCode(): Promise<string | null> {
  const c = cloud();
  if (!c) return null;
  await toutSauver();
  try {
    return await c.repriseCreer(encoderReprise(accueil.get(), source()));
  } catch {
    return null;
  }
}
/** Relit les réponses d'un code de reprise et reconstruit l'accueil : vrai si le code a servi. */
export async function appliquerReprise(code: string): Promise<boolean> {
  const c = cloud();
  if (!c) return false;
  const brut = await c.repriseLire(code);
  if (!brut) return false;
  const r = repriseSure(brut);
  const d = decoderReprise(r);
  const titres: Record<string, Title> = {};
  for (const cle of d.tmdb) {
    const t = await titreTmdb(cle);
    if (t) titres[`tmdb:${cle}`] = { ...t, id: `tmdb:${cle}` };
  }
  const garde = (id: string) => !id.startsWith('tmdb:') || !!titres[id];
  const e0 = accueil.get();
  maj({
    etape: 'revelation',
    revoila: true,
    debut: e0.debut || Date.now(),
    titres: { ...e0.titres, ...titres },
    picks: d.picks.filter((p) => garde(p.id)),
    decu: d.decu && garde(d.decu) ? d.decu : null,
    decuPasse: !d.decu,
    vus: d.vus.filter(garde),
    envies: d.envies.filter(garde),
    duels: d.duels,
    duelsTotal: d.duels.length || null,
    epoque: r.epoque ?? null,
    format: (r.format as EtatAccueil['format']) ?? null,
    plats: r.plateformes ?? null,
    lien: r.titre_lien ? { src: r.src ?? null, titre: r.titre_lien, id: null } : e0.lien,
  });
  mesurer('reprise', { src: r.src ?? undefined });
  return true;
}
