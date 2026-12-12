// Lot 3, F0 : les statuts `je_regarde` et `pas_pour_moi` ne sont ni ouverts, ni notés, ni appris,
// pour le moteur de la racine (js/engine.js, appli en ligne) et pour engine.ts.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { engine as moteurTs } from '../src/engine/engine';

/* biome-ignore lint/suspicious/noExplicitAny: le moteur de la racine n'a pas de types */
type Moteur = any;
const here = dirname(fileURLToPath(import.meta.url));
const racine = resolve(here, '..', '..', 'js');
const req = createRequire(import.meta.url);
const scenarios = req(join(here, 'engine-scenarios.cjs')) as {
  loadData: (jsDir: string) => { pool: Record<string, unknown>[] };
};

function moteurRacine(): Moteur {
  const ctx: Record<string, unknown> = { window: {} };
  ctx.self = ctx;
  vm.createContext(ctx);
  for (const f of ['seed', 'library', 'traits', 'catalog', 'engine'])
    vm.runInContext(readFileSync(join(racine, `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` });
  return (ctx.window as { Flair: { engine: Moteur } }).Flair.engine;
}

type Titre = { id: string; statut: string; [k: string]: unknown };
const pool = scenarios.loadData(racine).pool as Titre[];
const base = pool
  .slice(0, 40)
  .map((t, i) =>
    i < 24
      ? { ...t, statut: 'vu', etoiles: (i % 4) + 1, note: null }
      : { ...t, statut: 'candidat', etoiles: null, note: null },
  );
// Titres piégés : une note ou une étoile est présente, mais le statut doit tout neutraliser.
const piegesJr = pool
  .slice(40, 46)
  .map((t) => ({ ...t, statut: 'je_regarde', etoiles: 4, note: 9 }));
const piegesPpm = pool
  .slice(46, 52)
  .map((t) => ({ ...t, statut: 'pas_pour_moi', etoiles: 1, note: 1 }));

for (const [nom, E] of [
  ['js/engine.js (racine)', moteurRacine()],
  ['engine.ts', moteurTs as Moteur],
] as const) {
  describe(`statuts du lot 3 : ${nom}`, () => {
    const tous = [...base, ...piegesJr, ...piegesPpm];
    it('ne sont pas notés ni appris', () => {
      for (const t of [...piegesJr, ...piegesPpm]) {
        expect(E.target(t)).toBeNull();
        expect(E.isRated(t)).toBe(false);
      }
    });
    it('ne changent ni le modèle, ni la justesse', () => {
      const a = E.evaluate(base, {});
      const b = E.evaluate(tous, {});
      expect(b.n).toBe(a.n);
      const ma = E.train(base, a.alpha, null, {});
      const mb = E.train(tous, b.alpha, null, {});
      expect(E.weights(mb)).toEqual(E.weights(ma));
      const cible = base[30] as Record<string, unknown>;
      expect(E.predict(mb, cible)).toEqual(E.predict(ma, cible));
    });
    it('ne sont jamais proposés', () => {
      const m = E.train(tous, 1, null, {});
      const ids = new Set<string>([...piegesJr, ...piegesPpm].map((t) => t.id));
      const rangs = E.rows(m, tous, {}) as { items: { t: { id: string } }[] }[];
      for (const r of rangs) for (const it of r.items) expect(ids.has(it.t.id)).toBe(false);
      const file = E.queue(m, tous, 60, 0) as { id: string }[];
      for (const t of file) expect(ids.has(t.id)).toBe(false);
    });
  });
}
