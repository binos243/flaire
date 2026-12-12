/* Lecture d'un CSV (guillemets, virgules et retours à la ligne dans les champs, BOM, CRLF). Module pur. */

export function lireCsv(texte: string): string[][] {
  const t = texte.charCodeAt(0) === 0xfeff ? texte.slice(1) : texte;
  const lignes: string[][] = [];
  let ligne: string[] = [];
  let champ = '';
  let entre = false;
  for (let i = 0; i < t.length; i++) {
    const c = t.charAt(i);
    if (entre) {
      if (c === '"') {
        if (t.charAt(i + 1) === '"') {
          champ += '"';
          i++;
        } else entre = false;
      } else champ += c;
    } else if (c === '"') entre = true;
    else if (c === ',') {
      ligne.push(champ);
      champ = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t.charAt(i + 1) === '\n') i++;
      ligne.push(champ);
      champ = '';
      if (ligne.length > 1 || ligne[0] !== '') lignes.push(ligne);
      ligne = [];
    } else champ += c;
  }
  if (champ !== '' || ligne.length > 0) {
    ligne.push(champ);
    if (ligne.length > 1 || ligne[0] !== '') lignes.push(ligne);
  }
  return lignes;
}

/** Lignes sous forme d'objets, d'après l'en-tête (noms comparés sans casse). */
export function lireCsvEnObjets(texte: string): {
  colonnes: string[];
  lignes: Record<string, string>[];
} {
  const brut = lireCsv(texte);
  const entete = (brut[0] ?? []).map((c) => c.trim().toLowerCase());
  const lignes = brut.slice(1).map((r) => {
    const o: Record<string, string> = {};
    entete.forEach((nom, i) => {
      o[nom] = (r[i] ?? '').trim();
    });
    return o;
  });
  return { colonnes: entete, lignes };
}
