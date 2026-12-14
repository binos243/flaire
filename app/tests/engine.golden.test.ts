/* Test « golden » du moteur : le moteur TypeScript doit rendre exactement les mêmes valeurs que js/engine.js.
   Le fichier fixtures/engine-golden.json est produit par scripts/golden-engine.cjs à partir du moteur d'origine.
   Écart voulu : le script reporte en mémoire sur js/engine.js les calculs changés depuis (liste CALCULS du script).
   Égalité stricte (toEqual), aucune tolérance sur les nombres. */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { engine } from '../src/engine/engine';

interface Scenarios {
  run: (e: unknown, data: unknown) => Record<string, unknown>;
  loadData: (jsDir: string) => unknown;
  countValues: (x: unknown) => number;
}

const here = dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const scenarios = req(join(here, 'engine-scenarios.cjs')) as Scenarios;
const jsDir = resolve(here, '..', '..', 'js');
const golden = JSON.parse(
  readFileSync(join(here, 'fixtures', 'engine-golden.json'), 'utf8'),
) as Record<string, unknown>;

describe("moteur TypeScript = moteur d'origine", () => {
  const actual = scenarios.run(engine, scenarios.loadData(jsDir));

  it('expose exactement les mêmes clés', () => {
    expect(Object.keys(engine).sort()).toEqual(golden.exportedKeys);
  });

  for (const section of Object.keys(golden)) {
    it('section ' + section, () => {
      expect(actual[section]).toEqual(golden[section]);
    });
  }

  it(
    'aucune section en trop ni en moins, et ' +
      scenarios.countValues(golden) +
      ' valeurs comparées',
    () => {
      expect(Object.keys(actual)).toEqual(Object.keys(golden));
      expect(scenarios.countValues(actual)).toBe(scenarios.countValues(golden));
      expect(actual).toEqual(golden);
    },
  );
});
