// Rendu de l'e-mail de la semaine (docs/lot5-parcours-textes.md, section 4). Module pur : aucun réseau, aucune variable d'environnement.
// Tous les textes viennent du document ; les valeurs (titres, phrases, plateformes) sont échappées pour le HTML.
// Tests : rendu.test.ts.

export interface Pick {
  titre: string;
  tmdb_id: number;
  media: 'tv' | 'movie';
  pourquoi: string;
  plateforme?: string | null;
}

export interface EntreeRendu {
  prenom: string;
  picks: Pick[];
  /** Lien du bouton « Voir mes recommandations » (https, `?src=email-semaine`). */
  urlAccueil: string;
  /** Lien signé de désinscription (https). */
  urlDesabo: string;
  /** Adresse postale de l'éditeur, lue du secret EMAIL_ADRESSE_POSTALE. */
  adressePostale: string;
  variante?: 'A' | 'B';
}

export interface Rendu {
  sujet: string;
  preheader: string;
  html: string;
  texte: string;
}

export const PREHEADER = 'Choisis sans hésiter ce soir.';
export const SORTIES_VIDE = 'Rien de neuf qui te ressemble cette semaine.';
const COULEUR = '#ff4f5e';

export function echapper(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Retire les retours à la ligne et signes de contrôle : rien ne peut s'ajouter à un en-tête ou à une ligne de texte brut. */
export function nettoyer(s: unknown): string {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: on retire justement ces signes
  return String(s ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim();
}

export function urlSure(u: string): string {
  let x: URL;
  try {
    x = new URL(u);
  } catch {
    throw new Error('url_invalide');
  }
  if (x.protocol !== 'https:') throw new Error('url_invalide');
  return x.toString();
}

export function sujet(prenom: string, variante: 'A' | 'B' = 'A'): string {
  const p = nettoyer(prenom);
  if (variante === 'B') return p ? `3 titres où tu risques peu d'être déçu, ${p}` : "3 titres où tu risques peu d'être déçu";
  return p ? `${p}, tes 3 valeurs sûres de la semaine` : 'Tes 3 valeurs sûres de la semaine';
}

/** Rend l'e-mail. Exactement 3 valeurs sûres (texte du document) : sinon `null`, la personne est ignorée cette semaine. */
export function rendre(e: EntreeRendu): Rendu | null {
  if (!Array.isArray(e.picks) || e.picks.length !== 3) return null;
  const accueil = urlSure(e.urlAccueil);
  const desabo = urlSure(e.urlDesabo);
  const prenom = nettoyer(e.prenom);
  const picks = e.picks.map((p) => ({
    titre: nettoyer(p.titre),
    pourquoi: nettoyer(p.pourquoi),
    plateforme: nettoyer(p.plateforme),
  }));
  if (picks.some((p) => !p.titre || !p.pourquoi)) return null;
  const adresse = nettoyer(e.adressePostale);
  const premier = picks[0];
  const bonjour = prenom ? `Salut ${prenom},` : 'Salut,';
  const intro =
    'Voici 3 valeurs sûres pour toi cette semaine. Une valeur sûre, c’est un titre où tu as au plus 1 chance sur 10 d’être déçu.';
  const debut = premier.plateforme
    ? `Le plus simple pour commencer : ${premier.titre}, disponible sur ${premier.plateforme}.`
    : `Le plus simple pour commencer : ${premier.titre}.`;
  const sorties = SORTIES_VIDE;
  const action =
    'Une chose à faire : note ce que tu as regardé cette semaine, tes prochaines valeurs sûres seront plus justes.';
  const pied = `Tu reçois ce message parce que tu as activé l'e-mail de la semaine dans Flair.`;

  const texte = [
    bonjour,
    '',
    intro,
    '',
    ...picks.map((p, i) => `${i + 1}. ${p.titre} : ${p.pourquoi}`),
    '',
    debut,
    '',
    'Les sorties de la semaine',
    sorties,
    '',
    `Voir mes recommandations : ${accueil}`,
    '',
    action,
    '',
    '--',
    pied,
    `Me désabonner en un clic : ${desabo}`,
    `Flair, ${adresse}`,
    '',
  ].join('\n');

  const h = echapper;
  const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(sujet(prenom, e.variante))}</title></head>
<body style="margin:0;background:#0e0e12;color:#f2f2f5;font-family:Manrope,Arial,sans-serif;font-size:16px;line-height:1.5">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${h(PREHEADER)}</div>
<div style="max-width:480px;margin:0 auto;padding:24px 20px">
<p style="margin:0 0 16px">${h(bonjour)}</p>
<p style="margin:0 0 16px">${h(intro)}</p>
<ol style="margin:0 0 16px;padding-left:20px">
${picks.map((p) => `<li style="margin:0 0 8px"><strong>${h(p.titre)}</strong> : ${h(p.pourquoi)}</li>`).join('\n')}
</ol>
<p style="margin:0 0 16px">${h(debut)}</p>
<p style="margin:0 0 4px"><strong>Les sorties de la semaine</strong></p>
<p style="margin:0 0 24px">${h(sorties)}</p>
<p style="margin:0 0 24px"><a href="${h(accueil)}" style="display:inline-block;background:${COULEUR};color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:12px;min-height:20px">Voir mes recommandations</a></p>
<p style="margin:0 0 32px">${h(action)}</p>
<p style="margin:0;font-size:13px;color:#b8b8c4">${h(pied)} <a href="${h(desabo)}" style="color:#b8b8c4">Me désabonner en un clic</a> · Flair, ${h(adresse)}</p>
</div></body></html>`;

  return { sujet: sujet(prenom, e.variante), preheader: PREHEADER, html, texte };
}
