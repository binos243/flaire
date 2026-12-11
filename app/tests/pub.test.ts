import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { consentementDonne, decider, lancerSequence, lirePubActive } from '../src/pub';

// Environnement node : on simule le strict nécessaire de `window` et `document`.
type Fake = Record<string, unknown>;
let srcs: string[];
let observateurs: (() => void)[];

function el(): Fake {
  const attrs: Record<string, string> = {};
  const e: Fake = {
    style: {},
    dataset: {},
    children: [] as Fake[],
    setAttribute: (k: string, v: string) => {
      attrs[k] = v;
    },
    getAttribute: (k: string) => attrs[k] ?? null,
    appendChild(c: Fake) {
      (e.children as Fake[]).push(c);
      return c;
    },
  };
  return e;
}

function installerMonde(tcf?: unknown) {
  srcs = [];
  observateurs = [];
  const g = globalThis as unknown as Fake;
  const win: Fake = { Flair: { mesure: { ev: vi.fn() } }, __tcfapi: tcf, adsbygoogle: [] };
  g.window = win;
  g.document = {
    createElement: () => el(),
    head: {
      appendChild: (s: Fake & { src: string; onload?: () => void }) => {
        srcs.push(s.src);
        queueMicrotask(() => s.onload?.());
        return s;
      },
    },
  };
  g.MutationObserver = class {
    constructor(cb: () => void) {
      observateurs.push(cb);
    }
    observe() {}
    disconnect() {}
  };
  return win;
}

const flair = (f: unknown) => {
  (globalThis as unknown as Fake).window = { Flair: f };
};
const client = (data: unknown, error: unknown = null) => ({
  from: () => ({ select: () => Promise.resolve({ data, error }) }),
});

describe('lirePubActive', () => {
  test('pub_active faux -> faux', async () => {
    flair({ cloud: { client: client([{ cle: 'pub_active', valeur: false }]) } });
    expect(await lirePubActive()).toBe(false);
  });
  test('pub_active vrai -> vrai', async () => {
    flair({ cloud: { client: client([{ cle: 'pub_active', valeur: true }]) } });
    expect(await lirePubActive()).toBe(true);
  });
  test('client absent ou erreur -> faux', async () => {
    flair({});
    expect(await lirePubActive()).toBe(false);
    flair({ cloud: { client: client(null, { message: 'x' }) } });
    expect(await lirePubActive()).toBe(false);
  });
});

describe('decider', () => {
  test('rien si pub_active faux', () =>
    expect(decider({ lieu: 'recompense', actif: false, client: 'ca-pub-1' })).toBe(false));
  test('rien si identifiant vide', () =>
    expect(decider({ lieu: 'recompense', actif: true, client: '' })).toBe(false));
  test('rien si lieu autre que recompense', () => {
    expect(decider({ lieu: 'noter', actif: true, client: 'ca-pub-1' })).toBe(false);
    expect(decider({ lieu: undefined, actif: true, client: 'ca-pub-1' })).toBe(false);
  });
  test('oui sinon', () =>
    expect(decider({ lieu: 'recompense', actif: true, client: 'ca-pub-1' })).toBe(true));
});

describe('consentement', () => {
  beforeEach(() => vi.useRealTimers());
  afterEach(() => {
    delete (globalThis as unknown as Fake).document;
    delete (globalThis as unknown as Fake).MutationObserver;
  });
  const tcf =
    (consent: boolean) => (_c: string, _v: number, cb: (d: unknown, ok: boolean) => void) =>
      cb({ eventStatus: 'useractioncomplete', purpose: { consents: { '1': consent } } }, true);

  test('lecture du choix TCF', () => {
    expect(consentementDonne({ purpose: { consents: { '1': true } } })).toBe(true);
    expect(consentementDonne({ purpose: { consents: { '1': false } } })).toBe(false);
    expect(consentementDonne({})).toBe(false);
  });

  test('refus : la CMP seule est chargée, jamais AdSense', async () => {
    const win = installerMonde(tcf(false));
    const issue = await lancerSequence(el() as unknown as HTMLElement, 'ca-pub-1', () => {});
    expect(issue).toBe('refuse');
    expect(srcs.some((s) => s.includes('googlesyndication'))).toBe(false);
    expect(srcs.some((s) => s.includes('fundingchoicesmessages'))).toBe(true);
    const ev = (win.Flair as { mesure: { ev: ReturnType<typeof vi.fn> } }).mesure.ev;
    expect(ev).toHaveBeenCalledWith('pub_consentement', { choix: 'refuse' });
    expect(ev).not.toHaveBeenCalledWith('pub_affichee', expect.anything());
  });

  test("accord : AdSense chargé, pub_affichee une fois l'annonce remplie", async () => {
    const win = installerMonde(tcf(true));
    const hote = el();
    const p = lancerSequence(hote as unknown as HTMLElement, 'ca-pub-1', () => {});
    await vi.waitFor(() => expect(srcs.some((s) => s.includes('adsbygoogle.js'))).toBe(true));
    await vi.waitFor(() => expect((hote.children as Fake[]).length).toBe(1));
    ((hote.children as Fake[])[0] as { setAttribute: (k: string, v: string) => void }).setAttribute(
      'data-ad-status',
      'filled',
    );
    for (const o of observateurs) o();
    expect(await p).toBe('affichee');
    const ev = (win.Flair as { mesure: { ev: ReturnType<typeof vi.fn> } }).mesure.ev;
    expect(ev).toHaveBeenCalledWith('pub_consentement', { choix: 'accepte' });
    expect(ev).toHaveBeenCalledWith('pub_affichee', { ecran: 'recompense' });
  });
});
