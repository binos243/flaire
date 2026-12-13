// Accueil : petites briques partagées (affiche, jauge, logos, état).
import { useEffect, useState } from 'preact/hooks';
import type { Title } from '../../engine/engine';
import { LogoPlateforme } from '../LogoPlateforme';
import { PALIERS, palier } from './logique';
import { accueil, type EtatAccueil } from './store';

export function useEtat(): EtatAccueil {
  const [e, setE] = useState(accueil.get());
  useEffect(() => accueil.ecouter(setE), []);
  return e;
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}
const urlSure = (u: unknown): string | null =>
  typeof u === 'string' && u.startsWith('https://image.tmdb.org/') ? u : null;

/** Affiche : le titre en texte d'abord (fond de couleur à la bonne taille), l'image par-dessus quand elle arrive. */
export function Affiche({ t }: { t: Title }) {
  const [ko, setKo] = useState(false);
  const h = hash(t.id) % 360;
  const u = urlSure(t.poster);
  return (
    <span class="ac-aff">
      <span
        class="ac-po"
        style={{
          background: `linear-gradient(160deg,hsl(${h} 45% 34%),hsl(${(h + 14) % 360} 50% 11%))`,
        }}
      >
        <span>{t.titre}</span>
      </span>
      {u && !ko ? (
        <img src={u} alt="" loading="lazy" decoding="async" onError={() => setKo(true)} />
      ) : null}
    </span>
  );
}

export function Logo({ nom }: { nom: string }) {
  return <LogoPlateforme nom={nom} taille={26} />;
}

export function Jauge({ e }: { e: EtatAccueil }) {
  const p = palier(e);
  return (
    <div
      class="ac-jauge"
      role="status"
      aria-label={`Précision de tes recommandations : ${PALIERS[p]}`}
    >
      <div class="r">
        <span class="ac-petit">Précision de tes recommandations</span>
        <b>{PALIERS[p]}</b>
      </div>
      <div class="ac-barre" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <i key={i} class={i <= p ? 'on' : ''} />
        ))}
      </div>
    </div>
  );
}

export const COEUR = (
  <svg class="ac-svg" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"
      fill="currentColor"
    />
  </svg>
);
export const OEIL = (
  <svg class="ac-svg" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    <path d="m4 4 16 16" />
  </svg>
);
export const COCHE = (
  <svg class="ac-svg" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m5 12 5 5 9-10" />
  </svg>
);
export const LOUPE = (
  <svg class="ac-svg" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

export function defiler(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  const reduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'start' });
}
