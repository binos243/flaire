// Fournisseur d'envoi : API transactionnelle HTTP (Brevo par défaut). Module pur : construit la requête, ne l'envoie pas.
// En-têtes List-Unsubscribe + List-Unsubscribe-Post (RFC 8058) ; version texte brut jointe (textContent).
export interface Message {
  vers: string;
  prenom: string;
  sujet: string;
  html: string;
  texte: string;
  urlDesabo: string;
}
export interface Config {
  cle: string;
  expediteur: string;
  nomExpediteur?: string;
}

const COURRIEL = /^[^\s@<>",;]{1,64}@[^\s@<>",;]{1,255}$/;
export const courrielValide = (s: string): boolean => COURRIEL.test(s);

export function requeteBrevo(m: Message, c: Config): { url: string; init: RequestInit } {
  if (!courrielValide(c.expediteur) || !courrielValide(m.vers)) throw new Error('adresse_invalide');
  const corps = {
    sender: { email: c.expediteur, name: c.nomExpediteur || 'Flair' },
    to: [{ email: m.vers }],
    subject: m.sujet,
    htmlContent: m.html,
    textContent: m.texte,
    headers: {
      'List-Unsubscribe': `<${m.urlDesabo}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
  return {
    url: 'https://api.brevo.com/v3/smtp/email',
    init: {
      method: 'POST',
      headers: { 'api-key': c.cle, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(corps),
    },
  };
}
