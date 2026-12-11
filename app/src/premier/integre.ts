// Détection des navigateurs intégrés (applis sociales) et de la plateforme. Fonctions pures.
export type Integre =
  | 'tiktok'
  | 'instagram'
  | 'facebook'
  | 'messenger'
  | 'snapchat'
  | 'linkedin'
  | 'autre'
  | 'non';
export type Plateforme = 'iphone' | 'android' | 'autre';

const REGLES: [Integre, RegExp][] = [
  ['tiktok', /musical_ly|BytedanceWebview|TikTok|trill_/i],
  ['instagram', /Instagram/i],
  ['messenger', /FB_IAB\/MESSENGER|FBAN\/Messenger|\bMessenger(Lite)?\b/i],
  ['facebook', /FBAN|FBAV|FB_IAB|FBIOS/],
  ['snapchat', /Snapchat/i],
  ['linkedin', /LinkedInApp/i],
  ['autre', /;\s*wv\)/i],
];

export function integre(ua: string | null | undefined): Integre {
  const u = typeof ua === 'string' ? ua.slice(0, 1000) : '';
  for (const [nom, re] of REGLES) if (re.test(u)) return nom;
  return 'non';
}

export function plateforme(ua: string | null | undefined): Plateforme {
  const u = typeof ua === 'string' ? ua.slice(0, 1000) : '';
  if (/iPhone|iPod|iPad/.test(u)) return 'iphone';
  if (/Android/i.test(u)) return 'android';
  return 'autre';
}

/** Google refuse ses écrans de connexion dans un navigateur intégré. */
export const googlePermis = (ua: string | null | undefined): boolean => integre(ua) === 'non';
