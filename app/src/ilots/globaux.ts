// Services globaux de l'ancien code utilisés par BandeAnnonce, BulleValeurSure et BandeauInstall.
// (`window.Flair.actions` est typé dans actions.ts ; on n'y ajoute ici que `valeurSurePerso`.)
export interface FlairGlobaux {
  actions?: { valeurSurePerso?: () => { v: number; n: number } };
  tmdb?: { get(chemin: string, params?: Record<string, unknown>): Promise<unknown> };
  cloud?: {
    client?: {
      rpc(
        nom: string,
        args?: Record<string, unknown>,
      ): PromiseLike<{ data: unknown; error: unknown }>;
    };
  };
  mesure?: { ev?: (nom: string, props?: Record<string, unknown>) => void };
}
export function flair(): FlairGlobaux {
  return ((window as unknown as { Flair?: FlairGlobaux }).Flair ?? {}) as FlairGlobaux;
}
export function mesurer(nom: string, props: Record<string, unknown> = {}): void {
  try {
    flair().mesure?.ev?.(nom, props);
  } catch {
    /* la mesure ne casse jamais l'appli */
  }
}
