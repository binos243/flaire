// Avatar déterministe tiré de l'ADN (engine/profil.ts : `avatar`), dessiné en SVG. Aucune photo.
import type { Avatar as DonneesAvatar } from '../../engine/profil';

const FORMES = [
  // loupe
  <g key="0">
    <circle cx="32" cy="31" r="12" fill="none" stroke="#fff" stroke-width="4" />
    <path d="M41 40l13 13" stroke="#fff" stroke-width="5" stroke-linecap="round" />
  </g>,
  // étoile
  <path
    key="1"
    d="M36 14l6 14 15 1.500-11.500 10 3.500 15L36 46.500 22.500 54.500 26 39.500 14.500 29.500 29.500 28z"
    fill="#fff"
  />,
  // éclair
  <path key="2" d="M40 12L22 40h12l-4 20 20-30H38z" fill="#fff" />,
  // vagues
  <g key="3" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round">
    <path d="M16 28q10-10 20 0t20 0" />
    <path d="M16 40q10-10 20 0t20 0" />
    <path d="M16 52q10-10 20 0t20 0" />
  </g>,
  // losange
  <path
    key="4"
    d="M36 12l22 24-22 24-22-24z"
    fill="none"
    stroke="#fff"
    stroke-width="4"
    stroke-linejoin="round"
  />,
  // anneaux
  <g key="5" fill="none" stroke="#fff" stroke-width="4">
    <circle cx="28" cy="36" r="13" />
    <circle cx="44" cy="36" r="13" />
  </g>,
];

export function AvatarSvg({
  a,
  teinte,
  libelle,
}: {
  a: DonneesAvatar;
  teinte?: number | null;
  libelle: string;
}) {
  const h = teinte ?? a.teinte;
  const id = `pf-av-${a.graine}`;
  return (
    <svg
      width="72"
      height="72"
      viewBox="0 0 72 72"
      role="img"
      aria-label={libelle}
      class="pf-avatar"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color={`hsl(${h} 85% 60%)`} />
          <stop offset="1" stop-color={`hsl(${(h + 60) % 360} 50% 28%)`} />
        </linearGradient>
      </defs>
      <circle cx="36" cy="36" r="35" fill={`url(#${id})`} />
      {FORMES[a.forme % FORMES.length]}
      <circle cx="26" cy="22" r="3" fill="rgba(255,255,255,.55)" />
    </svg>
  );
}
