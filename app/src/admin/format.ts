// Mise en forme des chiffres de l'espace admin. Les taux arrivent en parts de 0 à 1.

export type Indic = {
  v: number | null;
  n: number;
  unite: string;
  fiable: boolean;
  indispo?: string;
  personnes?: number;
};

export type Format = 'nombre' | 'pct' | 'sur10' | 'duree';

export function enSurDix(part: number): string {
  const k = Math.max(0, Math.min(10, Math.round(part * 10)));
  return `${k} fois sur 10`;
}

export function pct(part: number): string {
  return `${Math.round(part * 100)} %`;
}

/** Durée en secondes : « 45 s », « 2 min 40 s », « 3 min ». */
export function duree(secondes: number): string {
  const s = Math.max(0, Math.round(secondes));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const reste = s % 60;
  return reste === 0 ? `${m} min` : `${m} min ${reste} s`;
}

export function valeur(v: number | null, format: Format): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '–';
  if (format === 'sur10') return enSurDix(v);
  if (format === 'pct') return pct(v);
  if (format === 'duree') return duree(v);
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(v);
}

export function surN(n: number, unite: string, personnes?: number | null): string {
  const base = `sur ${n} ${unite}`;
  if (personnes === undefined || personnes === null || unite.startsWith('personne')) return base;
  return `${base}, ${personnes} personne${personnes > 1 ? 's' : ''}`;
}

/** Valeur d'un feu App Store : un pourcentage, sauf la satisfaction (note sur 5). */
export function valeurFeu(cle: string, v: number | null): string {
  if (v === null || v === undefined) return '–';
  if (cle === 'satisfaction') return `${String(Math.round(v * 10) / 10).replace('.', ',')}/5`;
  return `${Math.round(v)} %`;
}

export function dateCourte(iso: string | null | undefined): string {
  if (!iso) return '–';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '–';
  return d.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Europe/Paris',
  });
}

export function dateHeure(iso: string | null | undefined): string {
  if (!iso) return '–';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '–';
  return d.toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Paris',
  });
}
