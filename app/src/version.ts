// Toujours la dernière version (18/12/2026, retour d'Aubin : après une actualisation, il est retombé sur un ancien accueil).
// À l'ouverture et à chaque retour sur l'appli (téléphone rallumé, onglet repris, page restaurée), on compare la version
// en cours à version.json, jamais mis en cache. Si une version plus récente est en ligne, on recharge une seule fois.
declare const __VERSION__: string;
const CLE = 'seriiz-recharge-version';

async function verifier(): Promise<void> {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!r.ok) return;
    const { v } = (await r.json()) as { v?: string };
    if (v && v !== __VERSION__ && sessionStorage.getItem(CLE) !== v) {
      sessionStorage.setItem(CLE, v);
      location.reload();
    }
  } catch {
    // hors ligne : on garde la version en cours
  }
}

export function surveillerVersion(): void {
  if (import.meta.env.DEV) return;
  void verifier();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void verifier();
  });
  window.addEventListener('pageshow', (e) => {
    if ((e as PageTransitionEvent).persisted) void verifier();
  });
}
