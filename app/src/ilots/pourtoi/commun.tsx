// Briques de Pour toi : affiche, logo, icônes, feuille du bas.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Title } from '../../engine/engine';
import { LOGOS, urlAffiche } from './logique';

function teinte(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 360;
}

/** Affiche : le titre en texte d'abord (fond de couleur à la bonne taille), l'image par-dessus quand elle arrive. */
export function Affiche({ t, texte = true }: { t: Title; texte?: boolean }) {
  const [ko, setKo] = useState(false);
  const h = teinte(t.id);
  const u = urlAffiche(t.poster);
  return (
    <span class="pt-aff">
      <span
        class="pt-po"
        style={{
          background: `linear-gradient(160deg,hsl(${h} 42% 36%),hsl(${(h + 14) % 360} 50% 11%))`,
        }}
      >
        {texte ? <span>{t.titre}</span> : null}
      </span>
      {u && !ko ? (
        <img src={u} alt="" loading="lazy" decoding="async" onError={() => setKo(true)} />
      ) : null}
    </span>
  );
}

export function Logo({ nom }: { nom: string }) {
  const [l, c] = LOGOS[nom] ?? [nom.charAt(0).toUpperCase(), '#333333'];
  return (
    <span class="pt-logo" style={{ background: c }} role="img" aria-label={`Plateforme ${nom}`}>
      {l}
    </span>
  );
}

export const OEIL = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);
export const PLAY = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M8 5v14l11-7z" />
  </svg>
);
export const CROIX = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

/** Feuille du bas : voile, titre, Échap pour fermer, focus sur la feuille puis retour à l'élément d'origine. */
export function Feuille({
  titre,
  nom,
  onFermer,
  children,
  classe = '',
  fermable = true,
}: {
  titre?: string;
  nom: string;
  onFermer: () => void;
  children: ComponentChildren;
  classe?: string;
  fermable?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const fermer = useRef(onFermer);
  fermer.current = onFermer;
  useEffect(() => {
    const avant = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && fermable) fermer.current();
    };
    document.addEventListener('keydown', touche);
    return () => {
      document.removeEventListener('keydown', touche);
      if (avant && document.contains(avant)) avant.focus({ preventScroll: true });
    };
  }, [fermable]);
  return (
    <>
      <div class="pt-voile" onClick={fermable ? onFermer : undefined} aria-hidden="true" />
      <section
        class={`pt-feuille ${classe}`}
        role="dialog"
        aria-label={nom}
        tabIndex={-1}
        ref={ref}
      >
        <div class="pt-poignee" aria-hidden="true" />
        {titre ? <h2>{titre}</h2> : null}
        {children}
      </section>
    </>
  );
}
