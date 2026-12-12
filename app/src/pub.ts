/*
 * Publicité discrète (lot 1, M5) : prête, mais éteinte.
 *
 * DOMAINES À AJOUTER À LA CSP LE JOUR DE L'ACTIVATION (app/index.html et public/_headers),
 * pas avant. Ne rien ajouter tant que `pub_active` est faux et `ADSENSE_CLIENT` vide.
 *   script-src : https://pagead2.googlesyndication.com  https://fundingchoicesmessages.google.com
 *                https://www.googletagservices.com  https://adservice.google.com
 *   frame-src  : https://googleads.g.doubleclick.net  https://tpc.googlesyndication.com
 *                https://fundingchoicesmessages.google.com  https://*.safeframe.googlesyndication.com
 *   img-src    : https://pagead2.googlesyndication.com  https://googleads.g.doubleclick.net
 *                https://tpc.googlesyndication.com  https://www.google.com  https://*.adtrafficquality.google
 *   connect-src: https://pagead2.googlesyndication.com  https://fundingchoicesmessages.google.com
 *                https://googleads.g.doubleclick.net  https://*.adtrafficquality.google
 * (liste à confirmer avec la fenêtre de la régie au moment de l'activation.)
 *
 * Séquence stricte : lieu = « recompense » -> interrupteur `pub_active` -> identifiant d'éditeur
 * non vide -> CMP certifiée de Google -> consentement donné -> script AdSense -> bloc d'annonce.
 * Au moindre « non », aucune requête vers un domaine publicitaire.
 */

/** Identifiant d'éditeur AdSense (« ca-pub-… »). Vide tant qu'Aubin n'a pas créé son compte. */
export const ADSENSE_CLIENT = '';

export type Lieu = string | undefined;
export type Issue = 'rien' | 'test' | 'refuse' | 'sans-reponse' | 'affichee' | 'non-remplie';

interface Flair {
  cloud?: {
    client?: {
      from: (t: string) => {
        select: (c: string) => PromiseLike<{ data: unknown; error: unknown }>;
      };
    };
  };
  mesure?: { ev?: (nom: string, props?: Record<string, unknown>) => void };
}
const flair = (): Flair => (window as unknown as { Flair?: Flair }).Flair ?? {};

const SCRIPT_CMP = 'https://fundingchoicesmessages.google.com/i/';
const SCRIPT_ADSENSE = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=';

export const estLocal = (h = location.hostname): boolean =>
  /^(localhost|127(\.\d{1,3}){3}|\[::1\])$/.test(h);

/** Identifiant d'éditeur : constante, sauf en local où `?pubclient=` permet d'essayer la séquence. */
export function identifiantEditeur(): string {
  if (ADSENSE_CLIENT) return ADSENSE_CLIENT;
  if (!estLocal()) return '';
  return new URLSearchParams(location.search).get('pubclient') ?? '';
}

export const modeEssai = (): boolean =>
  estLocal() && new URLSearchParams(location.search).get('pubtest') === '1';

/** Lit l'interrupteur `pub_active` ; faux au moindre doute. */
export async function lirePubActive(): Promise<boolean> {
  try {
    const c = flair().cloud?.client;
    if (!c) return false;
    const r = await c.from('reglages_app').select('cle,valeur');
    if (r.error || !Array.isArray(r.data)) return false;
    return (r.data as { cle: string; valeur: boolean }[]).some(
      (l) => l.cle === 'pub_active' && l.valeur === true,
    );
  } catch {
    return false;
  }
}

/** Décision pure : faut-il aller plus loin que « ne rien rendre » ? */
export function decider(p: { lieu: Lieu; actif: boolean; client: string }): boolean {
  return p.lieu === 'recompense' && p.actif && p.client !== '';
}

interface TcData {
  eventStatus?: string;
  gdprApplies?: boolean;
  purpose?: { consents?: Record<string, boolean> };
}
type Tcf = (cmd: string, v: number, cb: (d: TcData, ok: boolean) => void, id?: number) => void;

export const consentementDonne = (d: TcData): boolean =>
  d.gdprApplies === false || d.purpose?.consents?.['1'] === true;

/** Attend le choix de la personne via l'API TCF de la CMP ; null si aucune réponse à temps. */
export function attendreChoix(delaiMs = 60000): Promise<boolean | null> {
  return new Promise((resolve) => {
    let fini = false;
    const t = setTimeout(() => fin(null), delaiMs);
    const fin = (v: boolean | null) => {
      if (fini) return;
      fini = true;
      clearTimeout(t);
      resolve(v);
    };
    const essai = (n: number) => {
      const api = (window as unknown as { __tcfapi?: Tcf }).__tcfapi;
      if (!api) {
        if (n < 200 && !fini) setTimeout(() => essai(n + 1), 100);
        return;
      }
      api('addEventListener', 2, (d, ok) => {
        if (!ok) return;
        if (d.eventStatus === 'tcloaded' || d.eventStatus === 'useractioncomplete')
          fin(consentementDonne(d));
      });
    };
    essai(0);
  });
}

function charger(src: string, attrs: Record<string, string> = {}): Promise<boolean> {
  return new Promise((resolve) => {
    const s = document.createElement('script');
    s.async = true;
    s.src = src;
    for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.head.appendChild(s);
  });
}

const mesurer = (nom: string, props: Record<string, unknown>) => {
  try {
    flair().mesure?.ev?.(nom, props);
  } catch {
    /* la mesure ne casse jamais l'appli */
  }
};

/** Après décision positive : CMP, choix, puis seulement si accord, AdSense et bloc d'annonce. */
export async function lancerSequence(
  hote: HTMLElement,
  client: string,
  surRempli: (rempli: boolean) => void,
): Promise<Issue> {
  const cmp = await charger(`${SCRIPT_CMP}${client.replace(/^ca-/, '')}?ers=1`);
  if (!cmp) return 'sans-reponse';
  const choix = await attendreChoix();
  if (choix === null) return 'sans-reponse';
  mesurer('pub_consentement', { choix: choix ? 'accepte' : 'refuse' });
  if (!choix) return 'refuse';
  if (
    !(await charger(`${SCRIPT_ADSENSE}${encodeURIComponent(client)}`, { crossorigin: 'anonymous' }))
  )
    return 'non-remplie';
  const ins = document.createElement('ins');
  ins.className = 'adsbygoogle';
  ins.style.display = 'block';
  ins.dataset.adClient = client;
  ins.dataset.adFormat = 'horizontal';
  ins.dataset.fullWidthResponsive = 'true';
  hote.appendChild(ins);
  return new Promise<Issue>((resolve) => {
    const fin = (rempli: boolean) => {
      obs.disconnect();
      clearTimeout(t);
      surRempli(rempli);
      if (rempli) mesurer('pub_affichee', { ecran: 'recompense' });
      resolve(rempli ? 'affichee' : 'non-remplie');
    };
    const obs = new MutationObserver(() => {
      const s = ins.getAttribute('data-ad-status');
      if (s) fin(s === 'filled');
    });
    obs.observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
    const t = setTimeout(() => fin(false), 8000);
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      w.adsbygoogle = w.adsbygoogle || [];
      w.adsbygoogle.push({});
    } catch {
      fin(false);
    }
  });
}

/* ------------------------------------------------------------------------------------------------------------
 * Pub volontaire (lot 3, F2) : « Regarde une pub, débloque Flair+ pendant 24 h ». Construite, mais ÉTEINTE.
 *
 * Rien n'est affiché tant que `pub_active` est faux. Aucun fournisseur d'annonce récompensée n'est branché : il
 * attend Ad Manager sur le web, ou AdMob dans l'appli. Sans fournisseur, la personne ne voit aucun bouton ; seul
 * l'événement « indisponible » part. En local, `?pubtest=1` simule une pub de quelques secondes.
 * Le déblocage lui-même est décidé par le serveur (`pub_debloquer`, une fois par 24 h, refusé à un abonné).
 * ------------------------------------------------------------------------------------------------------------ */
export type ActionPubVolontaire =
  | 'proposee'
  | 'commencee'
  | 'accordee'
  | 'interrompue'
  | 'indisponible';

export interface FournisseurRecompense {
  /** Charge une annonce ; faux si aucune n'est disponible. */
  charger(): Promise<boolean>;
  /** Montre l'annonce ; vrai si elle est allée jusqu'au bout. */
  montrer(): Promise<boolean>;
}

/** Aucun fournisseur réel pour l'instant : seul le mode d'essai local en simule un. */
export function fournisseurRecompense(): FournisseurRecompense | null {
  if (!modeEssai()) return null;
  const attente = Number(new URLSearchParams(location.search).get('pubduree') ?? 1500);
  return {
    charger: async () => true,
    montrer: () => new Promise((r) => setTimeout(() => r(attente > 0), Math.max(0, attente))),
  };
}

export interface ConditionsPubVolontaire {
  pubActive: boolean;
  flairplusActif: boolean;
  /** Abonné, en essai ou impayé dans sa grâce. */
  abonne: boolean;
  /** Un déblocage de 24 h est déjà en cours. */
  debloque: boolean;
  /** Compte vérifié : le serveur refuse les comptes anonymes. */
  compteVerifie: boolean;
}

/** Décision pure : faut-il envisager le bouton ? (le fournisseur est vérifié à part). */
export function pubVolontaireAutorisee(c: ConditionsPubVolontaire): boolean {
  return c.pubActive && c.flairplusActif && !c.abonne && !c.debloque && c.compteVerifie;
}

export function mesurerPubRecompense(action: ActionPubVolontaire): void {
  mesurer('pub_recompense', { action });
}

interface ClientRpc {
  rpc(n: string): PromiseLike<{ data: unknown; error: unknown }>;
}

export type IssuePubVolontaire =
  | { issue: 'accordee'; jusqua: string | null }
  | { issue: 'interrompue' | 'indisponible' | 'refusee' };

/** Charge, montre, puis demande le déblocage au serveur. Ne lève jamais. */
export async function lancerPubVolontaire(
  f: FournisseurRecompense | null,
  client: ClientRpc | null = (flair().cloud?.client as unknown as ClientRpc | undefined) ?? null,
): Promise<IssuePubVolontaire> {
  if (!f || !client || !(await f.charger().catch(() => false))) {
    mesurerPubRecompense('indisponible');
    return { issue: 'indisponible' };
  }
  mesurerPubRecompense('commencee');
  const fini = await f.montrer().catch(() => false);
  if (!fini) {
    mesurerPubRecompense('interrompue');
    return { issue: 'interrompue' };
  }
  try {
    const r = await client.rpc('pub_debloquer');
    const d = r.data as { debloque_jusqua?: unknown; refus?: unknown } | null;
    if (r.error || !d || d.refus) return { issue: 'refusee' };
    mesurerPubRecompense('accordee');
    return {
      issue: 'accordee',
      jusqua: typeof d.debloque_jusqua === 'string' ? d.debloque_jusqua : null,
    };
  } catch {
    return { issue: 'refusee' };
  }
}
