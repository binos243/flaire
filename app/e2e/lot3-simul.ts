// Lot 3, F2 : simulation du serveur Flair+ DANS LA PAGE DU TEST seulement (Playwright route).
// Jamais d'interrupteur allumé en vrai, jamais d'appel réel à Stripe : `reglages_app` est lu puis modifié au vol,
// `mon_flairplus`, `deception_fiable`, `paiement` et `portail` sont répondus sur place.
import type { Page, Request, Route } from '@playwright/test';

export interface Moi {
  actif: boolean;
  statut: string | null;
  fin_periode: string | null;
  essai_possible: boolean;
  debloque_jusqua: string | null;
}
export interface Simul {
  interrupteurs: Record<string, boolean>;
  moi: Moi;
  /** `mon_flairplus` répond « pas encore actif » jusqu'à cet instant (ms), puis `moiApres`. */
  activationA: number | null;
  moiApres: Moi | null;
  deceptionFiable: boolean;
  paiements: Record<string, unknown>[];
  portails: number;
  /** URL rendue par `paiement` et par `portail` (adresse de l'appli, jamais Stripe). */
  retourPaiement: string;
  retourPortail: string;
  /** Au moment du portail, l'état devient celui-ci (annulation). */
  moiApresPortail: Moi | null;
}

export const GRATUIT: Moi = {
  actif: false,
  statut: null,
  fin_periode: null,
  essai_possible: true,
  debloque_jusqua: null,
};

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
};

export function nouvelleSimul(extra: Partial<Simul> = {}): Simul {
  return {
    interrupteurs: { flairplus_actif: false, pub_active: false, sponsorise_actif: false },
    moi: { ...GRATUIT },
    activationA: null,
    moiApres: null,
    deceptionFiable: false,
    paiements: [],
    portails: 0,
    retourPaiement: '',
    retourPortail: '',
    moiApresPortail: null,
    ...extra,
  };
}

export async function simuler(page: Page, s: Simul, base: string): Promise<void> {
  s.retourPaiement ||= `${base}/?flairplus=merci`;
  s.retourPortail ||= `${base}/?flairplus=portail`;
  const json = (route: Route, corps: unknown, status = 200) =>
    route.fulfill({
      status,
      headers: { ...CORS, 'content-type': 'application/json' },
      body: JSON.stringify(corps),
    });
  const preflight = (route: Route, req: Request) =>
    req.method() === 'OPTIONS'
      ? route.fulfill({ status: 204, headers: CORS }).then(() => true)
      : Promise.resolve(false);

  await page.route('**/rest/v1/reglages_app*', async (route, req) => {
    if (await preflight(route, req)) return;
    const r = await route.fetch();
    const lignes = (await r.json().catch(() => [])) as { cle: string; valeur: unknown }[];
    const sortie = lignes.filter((l) => !(l.cle in s.interrupteurs));
    for (const [cle, valeur] of Object.entries(s.interrupteurs)) sortie.push({ cle, valeur });
    await route.fulfill({ response: r, json: sortie });
  });
  await page.route('**/rest/v1/rpc/mon_flairplus*', async (route, req) => {
    if (await preflight(route, req)) return;
    const apres = s.activationA !== null && Date.now() >= s.activationA;
    await json(route, apres ? (s.moiApres ?? s.moi) : s.moi);
  });
  await page.route('**/rest/v1/rpc/deception_fiable*', async (route, req) => {
    if (await preflight(route, req)) return;
    await json(route, s.deceptionFiable);
  });
  await page.route('**/functions/v1/paiement', async (route, req) => {
    if (await preflight(route, req)) return;
    s.paiements.push(req.postDataJSON() as Record<string, unknown>);
    s.activationA = Date.now() + 3500;
    await json(route, { url: s.retourPaiement });
  });
  await page.route('**/functions/v1/portail', async (route, req) => {
    if (await preflight(route, req)) return;
    s.portails++;
    if (s.moiApresPortail) {
      s.moi = s.moiApresPortail;
      s.moiApres = null;
      s.activationA = null;
    }
    await json(route, { url: s.retourPortail });
  });
}
