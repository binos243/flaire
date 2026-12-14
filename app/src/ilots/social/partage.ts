// Ce que je publie pour mes amis (ADN, archétype, phrase, avatar) et petites aides sur les titres.
import { engine as E, type Model, type Title } from '../../engine/engine';
import {
  ARCHETYPES,
  adn as calculerAdn,
  archetype as calculerArchetype,
  avatar as calculerAvatar,
  phrase as calculerPhrase,
} from '../../engine/profil';
import { actions } from '../actions';
import { arbitrer, lireGarde } from '../profil/logique';
import { construirePartage } from './logique';
import { publierPartage } from './serveur';

interface EtatBrut {
  titles?: Title[];
  profil?: { reglages?: Record<string, unknown>; code_partage?: string; prenom?: string } | null;
  partenaire?: { prenom?: string; userId?: string } | null;
  compte?: { userId?: string | null; anonyme?: boolean };
}
export function etat(): EtatBrut {
  const w = window as unknown as { Flair?: { data?: { state?: EtatBrut } } };
  return w.Flair?.data?.state ?? {};
}
export const mesTitres = (): Title[] =>
  (etat().titles ?? []).filter((t) => t && t.statut !== 'retire');

/** Nombre de titres notés (même règle que le Profil : `actions.resume()`). */
export async function nombreNotes(): Promise<number> {
  try {
    return (await actions()?.resume())?.notes ?? 0;
  } catch {
    return 0;
  }
}

export interface Portrait {
  partage: ReturnType<typeof construirePartage>;
  lignes: { k: string; effet: number; nom: string; force: string; sens: string }[];
  cle: string | null;
  nom: string | null;
  phrase: string | null;
  notes: number;
}
/** Mon portrait calculé sur l'appareil ; null tant que le modèle manque. */
export async function monPortrait(): Promise<Portrait | null> {
  const model = (actions()?.modele() ?? null) as Model | null;
  if (!model) return null;
  const notes = await nombreNotes();
  const titres = mesTitres();
  const a = calculerAdn(model, titres);
  const courant = calculerArchetype(model, notes, titres);
  const garde = lireGarde(etat().profil?.reglages?.archetype);
  // Même arbitrage que le Profil : une seule source pour l'archétype (profil, carte et fiche d'ami).
  const cle = arbitrer(garde, courant, notes, false).cle;
  const nom = cle ? ARCHETYPES[cle].nom : null;
  const ph = notes >= 3 ? (calculerPhrase(model, notes, titres).attire ?? null) : null;
  return {
    partage: construirePartage(a.lignes, nom, ph, calculerAvatar(model)),
    lignes: a.lignes.map((l) => ({
      k: l.k,
      effet: l.effet,
      nom: l.nom,
      force: l.force,
      sens: l.sens,
    })),
    cle,
    nom,
    phrase: ph,
    notes,
  };
}

let derniere = '';
/** Publie mon ADN pour mes amis. Jamais de note : seulement l'ADN, l'archétype, la phrase et l'avatar. */
export async function publierMonAdn(): Promise<boolean> {
  try {
    const p = await monPortrait();
    if (!p || p.notes < 3) return false;
    const s = JSON.stringify(p.partage);
    if (s === derniere) return true;
    await publierPartage(p.partage);
    derniere = s;
    return true;
  } catch {
    return false;
  }
}

/** Ma note prévue pour un titre de ma bibliothèque (ou null). */
export function notePrevue(id: string): number | null {
  try {
    const model = (actions()?.modele() ?? null) as Model | null;
    const t = mesTitres().find((x) => x.id === id);
    if (!model || !t) return null;
    return E.predict(model, t).m;
  } catch {
    return null;
  }
}
