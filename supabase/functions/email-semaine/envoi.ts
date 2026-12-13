// Orchestration de l'envoi : rendu, lots de 50, journal minimal (nombres seulement, jamais d'adresse ni de corps). Module pur
// (la liste, le fetch et le journal sont injectés).
import { urlDesabo } from '../desabo/jeton.ts';
import { type Config, requeteBrevo } from './fournisseur.ts';
import { type Pick, rendre } from './rendu.ts';

export const TAILLE_LOT = 50;

export interface Candidat {
  user_id: string;
  email: string;
  prenom: string;
  picks: Pick[];
  sig: string;
}
export interface Options {
  baseFonctions: string; // https://<projet>.supabase.co/functions/v1
  urlApp: string; // adresse de l'appli
  adressePostale: string;
  limite?: number;
}
export interface Bilan {
  destinataires: number;
  ignores: number;
  envoyes: number;
  echecs: number;
}

const accueil = (urlApp: string) => `${urlApp.replace(/\/+$/, '')}/?src=email-semaine`;

export function preparer(c: Candidat, o: Options) {
  const rendu = rendre({
    prenom: c.prenom,
    picks: c.picks,
    urlAccueil: accueil(o.urlApp),
    urlDesabo: urlDesabo(o.baseFonctions, c.user_id, c.sig),
    adressePostale: o.adressePostale,
  });
  return rendu ? { rendu, urlDesabo: urlDesabo(o.baseFonctions, c.user_id, c.sig) } : null;
}

/** Compte les destinataires et rend un exemple FICTIF (jamais le message d'une vraie personne). Rien n'est envoyé. */
export function simulation(candidats: Candidat[], o: Options) {
  const prets = candidats.filter((c) => preparer(c, o));
  const exemple = rendre({
    prenom: 'Camille',
    picks: [
      { titre: 'Titre exemple un', tmdb_id: 1, media: 'tv', pourquoi: 'Comme ce que tu aimes : une énigme au centre.', plateforme: 'Netflix' },
      { titre: 'Titre exemple deux', tmdb_id: 2, media: 'movie', pourquoi: 'Une comédie chaleureuse.' },
      { titre: 'Titre exemple trois', tmdb_id: 3, media: 'tv', pourquoi: 'Une histoire bouclée.', plateforme: 'Prime Video' },
    ],
    urlAccueil: accueil(o.urlApp),
    urlDesabo: urlDesabo(o.baseFonctions, '00000000-0000-4000-8000-000000000000', '0'.repeat(64)),
    adressePostale: o.adressePostale || '{adresse postale}',
  });
  return { destinataires: prets.length, ignores: candidats.length - prets.length, exemple };
}

export async function envoyer(
  candidats: Candidat[],
  o: Options,
  cfg: Config,
  http: (url: string, init: RequestInit) => Promise<{ ok: boolean; status: number }>,
  journal: (...x: unknown[]) => void,
): Promise<Bilan> {
  const bilan: Bilan = { destinataires: 0, ignores: 0, envoyes: 0, echecs: 0 };
  const prets: { c: Candidat; p: NonNullable<ReturnType<typeof preparer>> }[] = [];
  for (const c of candidats.slice(0, o.limite && o.limite > 0 ? o.limite : undefined)) {
    const p = preparer(c, o);
    if (p) prets.push({ c, p });
    else bilan.ignores++;
  }
  bilan.destinataires = prets.length;
  for (let i = 0; i < prets.length; i += TAILLE_LOT) {
    const lot = prets.slice(i, i + TAILLE_LOT);
    const res = await Promise.allSettled(
      lot.map(async ({ c, p }) => {
        const r = requeteBrevo({ vers: c.email, prenom: c.prenom, sujet: p.rendu.sujet, html: p.rendu.html, texte: p.rendu.texte, urlDesabo: p.urlDesabo }, cfg);
        return await http(r.url, r.init);
      }),
    );
    const ok = res.filter((x) => x.status === 'fulfilled' && x.value.ok).length;
    bilan.envoyes += ok;
    bilan.echecs += lot.length - ok;
    const statuts = res.map((x) => (x.status === 'fulfilled' ? x.value.status : 0));
    journal('lot', { n: lot.length, ok, codes: [...new Set(statuts)] });
  }
  journal('bilan', bilan);
  return bilan;
}
