// Accueil : ce qui se passe à l'arrivée sur la page (lien de vidéo, code de reprise, lien d'e-mail) et la règle
// qui dit à l'ancien code quand montrer l'accueil.
import type { Title } from '../../engine/engine';
import { lireLien } from '../../premier/lien';
import { cloud, L, mesurer } from './legacy';
import { decoderReprise, docDe, parTmdb, titreParId } from './logique';
import { accueil, maj, repartir } from './store';
import { appliquerReprise, completer, synchro, titreTmdb, unefois } from './sync';

export interface CompteVu {
  etat?: string;
  anonyme?: boolean;
  userId?: string | null;
  besoin?: boolean;
  ecranAuth?: boolean;
}

/** L'ancien code appelle cette règle à chaque rendu (accountGate). */
export function voulu(c: CompteVu): boolean {
  const e = accueil.get();
  if (c.etat === 'deconnecte') return !c.ecranAuth;
  if (c.etat !== 'connecte') return false;
  if (c.besoin) return true;
  if (e.etape === 'fini') return false;
  return c.anonyme === true || e.confirme;
}

function nettoyerUrl(cles: string[]): void {
  try {
    const u = new URL(location.href);
    for (const k of cles) u.searchParams.delete(k);
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  } catch {
    /* adresse illisible : on laisse */
  }
}

/** Titre du lien de vidéo : déjà en coup de cœur (catalogue local d'abord, sinon TMDB sous session anonyme). */
async function titreDuLien(cle: string): Promise<void> {
  const m = /^(movie|tv)-(\d+)$/.exec(cle);
  if (!m) return;
  let t: Title | null = parTmdb(m[1] as string, Number(m[2]));
  if (!t) t = await titreTmdb(cle);
  if (!t) return;
  const plein = await completer(t);
  maj((e) => ({
    lien: { src: e.lien?.src ?? null, titre: cle, id: plein.id },
    titres: parTmdb(m[1] as string, Number(m[2])) ? e.titres : { ...e.titres, [plein.id]: plein },
    picks: e.picks.some((p) => p.id === plein.id)
      ? e.picks
      : [{ id: plein.id, e: 'coeur' }, ...e.picks],
    debut: e.debut || Date.now(),
  }));
  unefois('demo_debut');
  mesurer('coup_de_coeur', { origine: 'questionnaire', lien: true });
  void synchro();
}

/** Seuls ces types de lien d'e-mail sont appliqués. */
export const TYPES_LIEN = ['email_change', 'email', 'magiclink'];

/** Adresse du compte non anonyme déjà ouvert sur cet appareil, sinon null. */
function compteOuvert(): string | null {
  const c = L().data?.state?.compte as
    | { etat?: string; anonyme?: boolean; email?: string | null }
    | undefined;
  return c?.etat === 'connecte' && c.anonyme !== true ? (c.email ?? 'un autre compte') : null;
}

/** Lien d'e-mail ouvert où que ce soit : ouvre la même personne, reprend ses résultats. */
async function lienEmail(th: string, type: string, code: string | null): Promise<void> {
  const c = cloud();
  if (!c) return;
  if (TYPES_LIEN.indexOf(type) < 0) return;
  const ouvert = compteOuvert();
  if (
    ouvert &&
    !window.confirm(
      `Cet appareil est déjà connecté avec ${ouvert}. Ouvrir ce lien te connecte avec un autre compte. Continuer ?`,
    )
  )
    return;
  const e0 = accueil.get();
  const memeNavigateur = e0.picks.length > 0 && e0.email != null;
  try {
    const s = await c.verifierLien(th, type);
    if (!s) throw new Error('pas de session');
    mesurer('inscription', { methode: 'email' });
    mesurer('email_verifie', { meme_navigateur: memeNavigateur });
    if (type === 'email_change' || memeNavigateur) {
      if (memeNavigateur) maj({ confirme: true });
      else await depuisServeur();
    } else if (code) {
      if (window.confirm('Ajouter les titres choisis sur cet appareil à ton compte ?'))
        await fusionner(code);
      else {
        repartir();
        maj({ etape: 'fini' });
      }
    }
    await L().data?.charger?.();
    window.dispatchEvent(new CustomEvent('flair:accueil-fini'));
  } catch {
    maj({ lienExpire: true });
  }
}

/** Autre navigateur : l'accueil est reconstruit à partir de ce que le serveur garde. */
export async function depuisServeur(): Promise<boolean> {
  const c = cloud();
  if (!c) return false;
  const [docs, profil] = await Promise.all([
    c.titres().catch(() => []),
    c.profil().catch(() => null),
  ]);
  const picks: { id: string; e: 'coeur' | 'vu' }[] = [];
  const titres: Record<string, Title> = {};
  const envies: string[] = [];
  let decu: string | null = null;
  for (const d of docs as unknown as Title[]) {
    if (d.source !== 'accueil') continue;
    if (!parTmdb(d.tmdb?.media ?? '', d.tmdb?.id ?? 0)) titres[d.id] = d;
    if (d.statut === 'a_voir') envies.push(d.id);
    else if (d.statut === 'vu' && d.etoiles === 4) picks.push({ id: d.id, e: 'coeur' });
    else if (d.statut === 'vu' && d.etoiles === 2) decu = d.id;
    else if (d.statut === 'deja_vu') picks.push({ id: d.id, e: 'vu' });
  }
  if (!picks.some((p) => p.e === 'coeur')) return false;
  const q = profil?.questionnaire;
  const plats = (profil?.reglages?.plateformes as string[] | undefined) ?? [];
  maj({
    etape: 'revelation',
    revoila: true,
    confirme: true,
    picks,
    titres,
    envies,
    decu,
    decuPasse: !decu,
    duels: [],
    reponses: q?.reponses ?? null,
    epoque: q?.epoque ?? null,
    format: (q?.format as 'films' | 'series' | 'les deux' | undefined) ?? null,
    plats: plats.length ? plats : null,
  });
  return true;
}

/** E-mail déjà connu : les titres de l'accueil rejoignent le compte (ceux qui n'ont pas encore de statut). */
async function fusionner(code: string): Promise<void> {
  const c = cloud();
  if (!c) return;
  const r = await c.repriseLire(code);
  if (!r) return;
  const connus = new Set(
    ((await c.titres().catch(() => [])) as unknown as Title[])
      .filter((d) => d.statut)
      .map((d) => d.id),
  );
  const vide = accueil.get();
  for (const p of decoderReprise(r).picks) {
    const t = titreParId(p.id, vide);
    if (!t || connus.has(t.id)) continue;
    const now = Date.now();
    await c.ecrire(
      docDe(t, {
        statut: p.e === 'coeur' ? 'vu' : 'deja_vu',
        ...(p.e === 'coeur' ? { etoiles: 4 } : {}),
        source: 'accueil',
        ajoute: now,
        maj: now,
      }),
    );
  }
  repartir();
  maj({ etape: 'fini' });
}

let fait = false;
/** Une seule fois par page, avant le premier rendu de l'accueil. */
export function initialiser(): void {
  if (fait) return;
  fait = true;
  const q = new URLSearchParams(location.search);
  const th = q.get('token_hash');
  const type = q.get('type');
  const reprise = (q.get('reprise') ?? '').toUpperCase();
  if (th && type) {
    nettoyerUrl(['token_hash', 'type', 'reprise']);
    void lienEmail(th, type, /^[A-Z0-9]{10}$/.test(reprise) ? reprise : null);
    return;
  }
  const e = accueil.get();
  if (/^[A-Z0-9]{10}$/.test(reprise)) {
    nettoyerUrl(['reprise']);
    if (e.etape !== 'fini') void appliquerReprise(reprise);
    return;
  }
  if (e.etape === 'fini' && !e.redo) return;
  const lien = lireLien(location.search);
  if (lien.titre && !(e.lien?.titre === lien.titre)) {
    maj((x) => ({ lien: { src: lien.src, titre: lien.titre, id: null }, debut: x.debut }));
    void titreDuLien(lien.titre);
  } else if (e.lien?.titre && !e.lien.id) {
    void titreDuLien(e.lien.titre);
  }
}
