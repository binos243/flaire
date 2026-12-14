/* Fige les résultats du moteur d'origine (js/engine.js) dans app/tests/fixtures/engine-golden.json.
   Usage : node app/scripts/golden-engine.cjs
   Le test app/tests/engine.golden.test.ts compare ensuite le moteur TypeScript à ce fichier, sans tolérance. */
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const jsDir = path.join(root, 'js');
const { run, loadData, countValues } = require(
  path.join(root, 'app', 'tests', 'engine-scenarios.cjs'),
);

/* Données : fichiers d'origine, chargés dans un contexte isolé puis réduits en JSON pur. */
const data = loadData(jsDir);

/* Moteur d'origine : global.window = {} puis require dans l'ordre seed, library, engine, traits, catalog. */
/* Calculs changés dans app/src/engine/engine.ts après la copie (le moteur d'origine js/ n'est pas modifié) :
   on applique ici le même changement au texte source de js/engine.js, en mémoire, avant de l'exécuter.
   14/12/2026 : la pénalité « note publique < 6,2 » s'applique aussi aux titres à moins de 30 votes. */
const CALCULS = [['(t.votes || 0) >= 30 && t.vote < 6.2', 't.vote < 6.2']];
global.window = {};
['seed', 'library', 'engine', 'traits', 'catalog'].forEach((f) => {
  const file = path.join(jsDir, f + '.js');
  if (f !== 'engine') {
    require(file);
    return;
  }
  let src = fs.readFileSync(file, 'utf8');
  for (const [avant, apres] of CALCULS) {
    if (src.split(avant).length !== 2) throw new Error('motif introuvable ou multiple : ' + avant);
    src = src.split(avant).join(apres);
  }
  require('vm').runInThisContext(src, { filename: file });
});
const engine = global.window.Flair.engine;

const result = run(engine, data);
const out = path.join(root, 'app', 'tests', 'fixtures', 'engine-golden.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
/* Textes visibles réécrits dans app/src/engine/engine.ts le 13/12/2026 (charte docs/ux-textes-parcours.md) :
   le moteur d'origine garde ses anciens mots, on applique ici les mêmes remplacements. Aucun calcul n'est concerné. */
const TEXTES = [
  ['. Enquête réaliste : plafond à 8', ''],
  ['Twist réaliste', 'Enquête à rebondissements'],
  ["Pas qu'une enquête à twist", "Plus qu'une simple enquête"],
  [' sur TMDB)', ' auprès du public)'],
  ['Peu connu : son ADN est incertain', 'Peu connu : prévision moins sûre'],
  ['ADN déduit des mots-clés TMDB', 'Prévision faite avec peu d’informations'],
  [
    'Le modèle est sûr à 95 % ou plus que tu vas aimer. En test, il a eu raison 97 fois sur 100 dans ce cas.',
    'Les titres qu’on est le plus sûr que tu aimeras.',
  ],
  ['Sûr à 95 %', 'Valeurs sûres'],
  [
    'Classées par le modèle, variées, un pari glissé tous les cinq titres.',
    'Variées, avec un pari de temps en temps.',
  ],
  ['Tes meilleures chances', 'Nos recommandations pour toi'],
];
let texte = JSON.stringify(result);
for (const [avant, apres] of TEXTES) texte = texte.split(avant).join(apres);
fs.writeFileSync(out, texte);
console.log(
  'golden écrit : ' +
    path.relative(root, out) +
    ' (' +
    countValues(result) +
    ' valeurs, ' +
    Object.keys(engine).length +
    ' clés exportées)',
);
