// Cartes à partager (docs/lot4-parcours.md §6, textes §6) : le texte de chaque carte et son dessin, sur l'appareil.
// Aucune affiche ni image de film : du texte et les couleurs de l'ADN. Un seul chiffre au plus (le pourcentage du duo).

export type Modele = 'adn' | 'compare' | 'couple';
export type Format = 'story' | 'carre';
export const TAILLES: Record<Format, [number, number]> = {
  story: [1080, 1920],
  carre: [1080, 1080],
};

export interface SpecCarte {
  modele: Modele;
  format: Format;
  /** « adresse » du pied de carte */
  adresse: string;
  archetype?: string | null;
  phrase?: string | null;
  traits?: { nom: string; force: 'beaucoup' | 'un peu' }[];
  pct?: number | null;
  attire?: string | null;
  titres?: string[];
  prenoms?: [string, string] | null;
  teinte?: number;
}

export interface Bloc {
  /** petit, grand ou corps */
  t: 'petit' | 'grand' | 'corps' | 'pied';
  texte: string;
}

/** Les textes de la carte, dans l'ordre du dessin. Le pied (adresse) n'est pas compté dans les chiffres. */
export function textesCarte(s: SpecCarte): Bloc[] {
  const b: Bloc[] = [];
  if (s.modele === 'adn') {
    b.push({ t: 'petit', texte: 'Mon portrait de spectateur' });
    b.push({ t: 'grand', texte: s.archetype ?? 'Mon portrait' });
    if (s.phrase && s.format === 'story') b.push({ t: 'corps', texte: s.phrase });
    for (const t of (s.traits ?? []).slice(0, 3))
      b.push({ t: 'corps', texte: `${t.nom} · ${t.force}` });
    b.push({ t: 'grand', texte: 'Et toi, tu aimes quoi ?' });
  } else if (s.modele === 'compare') {
    b.push({ t: 'petit', texte: 'Seriiz' });
    b.push({ t: 'grand', texte: 'Compare-toi à moi' });
    b.push({ t: 'corps', texte: 'Combien de goûts a-t-on en commun ?' });
    b.push({ t: 'petit', texte: 'Une minute, sans compte.' });
  } else {
    b.push({
      t: 'petit',
      texte: s.prenoms ? `${s.prenoms[0]} et ${s.prenoms[1]} sur Seriiz` : 'Nous deux sur Seriiz',
    });
    b.push({ t: 'grand', texte: s.pct != null ? 'Vos goûts se ressemblent' : 'On regarde à deux' });
    if (s.attire && s.format === 'story')
      b.push({ t: 'corps', texte: `On aime tous les deux ${s.attire}.` });
    if (s.titres?.length) {
      b.push({ t: 'petit', texte: 'À regarder ensemble' });
      for (const t of s.titres.slice(0, 3)) b.push({ t: 'corps', texte: t });
    }
  }
  b.push({ t: 'pied', texte: s.adresse });
  return b;
}

/** Nombre de chiffres écrits sur la carte (pied exclu) : le contrôle automatique en refuse plus d'un nombre. */
export function nombresSurCarte(blocs: Bloc[]): number {
  return blocs
    .filter((x) => x.t !== 'pied')
    .reduce((n, x) => n + (x.texte.match(/\d+/g)?.length ?? 0), 0);
}

export function messagePartage(s: SpecCarte, lien: string): string {
  if (s.modele === 'adn') return `Voilà mes goûts de films et séries sur Seriiz. Et toi ? ${lien}`;
  if (s.modele === 'compare')
    return `Compare-toi à moi : combien de goûts a-t-on en commun ? ${lien}`;
  const phrase = s.pct != null ? 'nos goûts se ressemblent' : 'on cherche quoi regarder à deux';
  return s.prenoms
    ? `${s.prenoms[0]} et moi : ${phrase} sur Seriiz. ${lien}`
    : `Nous deux : ${phrase} sur Seriiz. ${lien}`;
}

const POLICES = {
  petit: '700 38px Manrope, system-ui, sans-serif',
  grand: "800 112px 'Big Shoulders Display', Oswald, Impact, sans-serif",
  corps: '600 48px Manrope, system-ui, sans-serif',
  pied: '600 34px Manrope, system-ui, sans-serif',
} as const;
const INTERLIGNE = { petit: 52, grand: 112, corps: 66, pied: 46 } as const;

function lignes(ctx: CanvasRenderingContext2D, texte: string, max: number): string[] {
  const mots = texte.split(' ');
  const out: string[] = [];
  let cur = '';
  for (const m of mots) {
    const essai = cur ? `${cur} ${m}` : m;
    if (cur && ctx.measureText(essai).width > max) {
      out.push(cur);
      cur = m;
    } else cur = essai;
  }
  if (cur) out.push(cur);
  return out;
}

/** Dessine la carte dans un canvas de la bonne taille. */
export function dessiner(canvas: HTMLCanvasElement, s: SpecCarte): void {
  const [w, h] = TAILLES[s.format];
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  const t = s.teinte ?? 350;
  const fond = ctx.createLinearGradient(0, 0, w * 0.4, h);
  fond.addColorStop(0, `hsl(${t} 45% 28%)`);
  fond.addColorStop(1, `hsl(${(t + 20) % 360} 55% 8%)`);
  ctx.fillStyle = fond;
  ctx.fillRect(0, 0, w, h);
  const blocs = textesCarte(s);
  const marge = 96;
  const max = w - marge * 2;
  const corps = blocs.filter((x) => x.t !== 'pied');
  const mesures = corps.map((b) => {
    ctx.font = POLICES[b.t];
    const l = lignes(ctx, b.t === 'grand' ? b.texte.toUpperCase() : b.texte, max);
    return { b, l, h: l.length * INTERLIGNE[b.t] + (b.t === 'grand' ? 28 : 18) };
  });
  const total = mesures.reduce((n, m) => n + m.h, 0);
  let y = Math.max(marge + 40, (h - total) / 2);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  for (const m of mesures) {
    ctx.font = POLICES[m.b.t];
    ctx.fillStyle =
      m.b.t === 'petit'
        ? 'rgba(255,255,255,0.65)'
        : m.b.t === 'grand'
          ? '#ffffff'
          : 'rgba(255,255,255,0.92)';
    for (const l of m.l) {
      ctx.fillText(l, marge, y);
      y += INTERLIGNE[m.b.t];
    }
    y += m.b.t === 'grand' ? 28 : 18;
  }
  const pied = blocs.find((x) => x.t === 'pied');
  if (pied) {
    ctx.font = POLICES.pied;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(pied.texte, marge, h - marge - 34);
  }
  ctx.fillStyle = '#ff4f5e';
  ctx.fillRect(marge, marge, 72, 10);
}

export const blobDe = (canvas: HTMLCanvasElement): Promise<Blob | null> =>
  new Promise((r) => canvas.toBlob((b) => r(b), 'image/png'));
