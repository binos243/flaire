// Limite de débit du relais TMDB, par compte, en mémoire de l'instance (aucune écriture en base à chaque appel).
// Deux fenêtres fixes par compte : par minute et par heure. Une fenêtre s'ouvre au premier appel et dure sa période ;
// un appel refusé n'est pas compté. Les comptes dont la fenêtre horaire est finie sont retirés au plus une fois par
// minute ; au-delà de maxComptes, les plus anciens sont retirés (leur compteur repart à zéro).
// Module pur : aucune variable d'environnement, aucun réseau. Tests : limiteur.test.ts.

export type Limites = { parMinute: number; parHeure: number; maxComptes: number };
export type Verdict = { ok: true } | { ok: false; reessayerDansS: number };

// Une actualisation de « Pour toi » fait jusqu'à ~95 appels (recommandations, découverte, puis détails des titres
// retenus) : 240 par minute en laisse passer deux de suite sans refus ; 3 000 par heure en laissent ~30.
export const LIMITES: Limites = { parMinute: 240, parHeure: 3000, maxComptes: 10000 };

const MINUTE = 60 * 1000;
const HEURE = 60 * MINUTE;

type Compteur = { debutMinute: number; nMinute: number; debutHeure: number; nHeure: number };

export function creerLimiteur(limites: Limites = LIMITES) {
  const comptes = new Map<string, Compteur>();
  let dernierNettoyage = 0;

  function nettoyer(t: number): void {
    if (t - dernierNettoyage >= MINUTE) {
      dernierNettoyage = t;
      for (const [id, c] of comptes) if (t - c.debutHeure >= HEURE) comptes.delete(id);
    }
    // Ordre d'insertion de la Map = ordre d'ouverture de la fenêtre horaire : les premiers sont les plus anciens.
    if (comptes.size > limites.maxComptes) {
      let enTrop = comptes.size - limites.maxComptes;
      for (const id of comptes.keys()) {
        if (enTrop-- <= 0) break;
        comptes.delete(id);
      }
    }
  }

  return {
    accepter(id: string, t: number = Date.now()): Verdict {
      nettoyer(t);
      let c = comptes.get(id);
      if (!c || t - c.debutHeure >= HEURE) {
        comptes.delete(id); // réinséré en fin de Map : il redevient le plus récent
        c = { debutMinute: t, nMinute: 0, debutHeure: t, nHeure: 0 };
        comptes.set(id, c);
      } else if (t - c.debutMinute >= MINUTE) {
        c.debutMinute = t;
        c.nMinute = 0;
      }
      if (c.nHeure >= limites.parHeure)
        return { ok: false, reessayerDansS: Math.ceil((c.debutHeure + HEURE - t) / 1000) };
      if (c.nMinute >= limites.parMinute)
        return { ok: false, reessayerDansS: Math.ceil((c.debutMinute + MINUTE - t) / 1000) };
      c.nMinute++;
      c.nHeure++;
      return { ok: true };
    },
    taille(): number {
      return comptes.size;
    },
  };
}
