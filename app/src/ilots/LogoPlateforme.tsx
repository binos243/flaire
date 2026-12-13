// Vrais logos des plateformes (images servies par TMDB, données de disponibilité JustWatch).
// Composant commun : accueil, Pour toi, Noter, Ma liste. Nom inconnu : pastille avec l'initiale.
import './LogoPlateforme.css';

const BASE = 'https://image.tmdb.org/t/p/w92';

/** Chemins des logos TMDB, relevés le 13 décembre 2026 (région FR). */
export const CHEMINS_LOGOS: Record<string, string> = {
  Netflix: '/rK1KljqmbvO9HQa1PBFLILWah72.png',
  'Prime Video': '/gMZdpavHmxFNnLpMHwVxfqeux2g.png',
  'Disney+': '/5eZ872CghnHFLB1j8grszbrx0dx.png',
  'Canal+': '/gliWKhLJVdm7QwL1braBCRko5dx.png',
  'Apple TV+': '/v9SnyvYt0U3KGgBH3Sbh3z4yODe.png',
  'HBO Max': '/skypuy7SXuugIQeYg0IglmzoKaS.png',
  'Paramount+': '/pkx3klJlwW5JdtaulvDx6hDNtch.png',
  Crunchyroll: '/uFL3c4Cq8M6WoLymlC5Y8bmGytV.png',
  Arte: '/ieo2l4zOaljYqJNGxWY8jWryld5.png',
  'M6+': '/9o7nQnmlVE94XqPcMhVPGycatxU.png',
  'TF1+': '/j5w5U61YwOM6Adiaa5zuEVqrpP8.png',
};

/** Les plateformes proposées à l'accueil et dans « Mes plateformes ». */
export const PLATEFORMES_PRINCIPALES = [
  'Netflix',
  'Prime Video',
  'Disney+',
  'Canal+',
  'Apple TV+',
  'HBO Max',
  'Paramount+',
];

export function urlLogo(nom: string): string | null {
  const c = CHEMINS_LOGOS[nom];
  return c ? BASE + c : null;
}

/** Logo carré aux coins arrondis. `taille` en pixels (24 par défaut). */
export function LogoPlateforme({ nom, taille = 24 }: { nom: string; taille?: number }) {
  const u = urlLogo(nom);
  const style = { width: `${taille}px`, height: `${taille}px` };
  if (!u)
    return (
      <span class="logo-pf logo-pf-lettre" style={style} title={nom} role="img" aria-label={nom}>
        {nom.charAt(0).toUpperCase()}
      </span>
    );
  return (
    <img
      class="logo-pf"
      src={u}
      alt={nom}
      title={nom}
      width={taille}
      height={taille}
      loading="lazy"
      style={style}
    />
  );
}
