// Chasse aux mots interdits dans les textes visibles (charte : docs/ux-textes-parcours.md, section 1).
// Lit les chaînes de caractères qui contiennent une espace (les phrases, pas les clés) et le texte JSX
// de src/ (sauf l'espace admin, réservé à Aubin). Un ligne finissant par « // mots-ok » est ignorée.
// Sortie : une ligne par faute, code 1 s'il y en a.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const RACINE = new URL('..', import.meta.url).pathname;
const SRC = join(RACINE, 'src');
// L'espace admin (réservé à Aubin) et les fiches de titres (résumés venus de TMDB) ne sont pas des textes de l'interface.
const EXCLUS = [
  join(SRC, 'admin'),
  join(SRC, 'legacy', 'catalog.js'),
  join(SRC, 'legacy', 'library.js'),
  join(SRC, 'legacy', 'seed.js'),
];

const INTERDITS = [
  [/\bdevin(e|es|er|ons|ez|ent|é|ée)?\b/i, 'deviner'],
  [/\bIA\b/, 'IA'],
  [/\balgorithmes?\b/i, 'algorithme'],
  [/\bmodèles?\b/i, 'modèle'],
  [/\bADN\b/, 'ADN'],
  [/\bprobabilit/i, 'probabilité'],
  [/\bplafond/i, 'plafond'],
  [/\bcatalogue\b/i, 'catalogue'],
  [/\bTMDB\b/, 'TMDB (hors mentions légales)'],
  [/\btwists?\b/i, 'twist'],
  [/(^|[«"'>\s])Touche\b/, '« Touche »'],
  [/\bSeriiz a vu juste\b/, '« Flair a vu juste »'],
  [/\b(Flair|Seriiz) (te )?(devine|prédit)\b/, 'Flair sujet qui prédit'],
];
// Mentions obligatoires (attribution TMDB et JustWatch) : autorisées.
const PERMIS = [/ni approuvé ni certifié/, /JustWatch/];

function fichiers(d) {
  const out = [];
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (EXCLUS.includes(p)) continue;
    if (statSync(p).isDirectory()) out.push(...fichiers(p));
    else if (/\.(tsx?|js)$/.test(n) && !/\.test\./.test(n)) out.push(p);
  }
  return out;
}

/** Retire les commentaires (approximatif mais suffisant ici) en gardant les numéros de ligne. */
function sansCommentaires(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .split('\n')
    .map((l) => (/^\s*\/\//.test(l) ? '' : l.replace(/(^|[^:'"`])\/\/(?![^'"`]*['"`]).*$/, '$1')));
}

const fautes = [];
for (const f of fichiers(SRC)) {
  const lignes = sansCommentaires(readFileSync(f, 'utf8'));
  const brut = readFileSync(f, 'utf8').split('\n');
  lignes.forEach((l, i) => {
    if (/\/\/ mots-ok\s*$/.test(brut[i] ?? '')) return;
    const morceaux = [];
    for (const m of l.matchAll(/(['"`])((?:\\.|(?!\1).)*)\1/g))
      if (/\s/.test(m[2])) morceaux.push(m[2]);
    if (f.endsWith('.tsx')) for (const m of l.matchAll(/>([^<>{}]+)</g)) morceaux.push(m[1]);
    if (f.endsWith('.tsx') && !/[<>{}'"`;=()]/.test(l) && l.trim()) morceaux.push(l.trim());
    for (const t of morceaux) {
      if (PERMIS.some((r) => r.test(t))) continue;
      for (const [r, nom] of INTERDITS)
        if (r.test(t))
          fautes.push(`${relative(RACINE, f)}:${i + 1} ${nom} : ${t.trim().slice(0, 90)}`);
    }
  });
}
if (fautes.length) {
  console.log(`Mots interdits (${fautes.length}) :\n${fautes.join('\n')}`);
  process.exit(1);
}
console.log('Mots interdits : rien trouvé.');
