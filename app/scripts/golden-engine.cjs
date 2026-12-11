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
global.window = {};
['seed', 'library', 'engine', 'traits', 'catalog'].forEach(function (f) {
  require(path.join(jsDir, f + '.js'));
});
const engine = global.window.Flair.engine;

const result = run(engine, data);
const out = path.join(root, 'app', 'tests', 'fixtures', 'engine-golden.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(result));
console.log(
  'golden écrit : ' +
    path.relative(root, out) +
    ' (' +
    countValues(result) +
    ' valeurs, ' +
    Object.keys(engine).length +
    ' clés exportées)',
);
