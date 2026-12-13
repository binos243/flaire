// Un titre reçu (ami, groupe, balayage) devient un titre de ma bibliothèque, avec ses traits, sans toucher à l'existant.
import type { Title } from '../../engine/engine';
import { completer } from '../accueil/sync';
import { note1 } from './logique';
import { mesTitres, notePrevue } from './partage';
import type { TitreEnvoye } from './serveur';

interface Donnees {
  data?: { saveTitle?: (t: Record<string, unknown>) => Promise<unknown> };
}
const donnees = (): Donnees['data'] => (window as unknown as { Flair?: Donnees }).Flair?.data;

export function trouver(t: TitreEnvoye): Title | null {
  return (
    mesTitres().find(
      (x) =>
        x.id === t.id || (!!t.tmdb && x.tmdb?.id === t.tmdb.id && x.tmdb?.media === t.tmdb.media),
    ) ?? null
  );
}

/** Rend l'identifiant du titre dans ma bibliothèque et ma note prévue (« 8,2 »), en l'ajoutant au besoin. */
export async function assurerTitre(
  t: TitreEnvoye,
): Promise<{ id: string; note: string | null } | null> {
  let local = trouver(t);
  if (!local) {
    try {
      const base = {
        id: t.id,
        titre: t.titre,
        annee: t.annee ?? null,
        type: t.type ?? 'film',
        poster: t.poster ?? null,
        tmdb: t.tmdb ?? undefined,
      } as unknown as Title;
      const plein = await completer(base);
      if (!plein.t) return null; // sans traits, aucune note prévue honnête
      await donnees()?.saveTitle?.({ ...plein, statut: 'candidat', ajoute: Date.now() });
      local = trouver(t) ?? plein;
    } catch {
      return null;
    }
  }
  const n = notePrevue(local.id);
  return { id: local.id, note: n === null ? null : note1(n) };
}
