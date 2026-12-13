// Pages de la désinscription (docs/lot5-parcours-textes.md, section 4). Module pur. Textes du document, valeurs échappées.
import { echapper } from '../email-semaine/rendu.ts';

export type Etat = 'confirmer' | 'desabo' | 'invalide';

export function enTetes(nonce: string): Record<string, string> {
  return {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex',
  };
}

export function page(etat: Etat, o: { prenom?: string; jeton?: string; urlApp: string; nonce: string }): string {
  const h = echapper;
  const prenom = (o.prenom || '').replace(/[\u0000-\u001f]+/g, ' ').trim();
  let corps: string;
  if (etat === 'confirmer') {
    corps = `<h1>Me désabonner ?</h1>
<p>Tu ne recevras plus l'e-mail de la semaine. Ton compte et tes notes ne changent pas.</p>
<form method="post" action="?t=${h(o.jeton || '')}"><input type="hidden" name="action" value="page"><button type="submit">Me désabonner</button></form>
<a class="b" href="${h(o.urlApp)}">Retour à Flair</a>`;
  } else if (etat === 'desabo') {
    corps = `<h1>${prenom ? `C'est fait, ${h(prenom)}.` : "C'est fait."}</h1>
<p>Tu ne recevras plus l'e-mail de la semaine. Ton compte et tes notes ne changent pas.</p>
<p>Pour te réabonner, ouvre Profil dans Flair.</p>
<a class="b" href="${h(o.urlApp)}">Retour à Flair</a>`;
  } else {
    corps = `<h1>Ce lien ne marche plus.</h1>
<p>Tu peux gérer l'e-mail de la semaine dans Profil.</p>
<a class="b" href="${h(o.urlApp)}">Retour à Flair</a>`;
  }
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>E-mail de la semaine</title>
<style nonce="${o.nonce}">body{margin:0;background:#0e0e12;color:#f2f2f5;font:16px/1.5 Manrope,Arial,sans-serif}main{max-width:420px;margin:0 auto;padding:32px 20px}h1{font:700 32px 'Big Shoulders Display',Arial,sans-serif;margin:0 0 12px}button,.b{display:block;box-sizing:border-box;width:100%;min-height:48px;margin:12px 0 0;padding:12px;border-radius:12px;font:inherit;font-weight:700;text-align:center;text-decoration:none;cursor:pointer}button{background:#ff4f5e;color:#fff;border:0}.b{background:transparent;color:#f2f2f5;border:1px solid #5a5a68}</style></head>
<body><main>${corps}</main></body></html>`;
}
