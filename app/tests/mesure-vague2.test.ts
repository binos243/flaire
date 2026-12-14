/* Mesure du moteur, vague 2 de l’audit (chiffres dans les commentaires du moteur et les messages de commit). Validation croisée sur des données de test seulement :
   les 82 notes de js/seed.js (lecture seule, jamais le compte) et des profils simulés sur le catalogue de test.
   Lancer : MESURE=1 npx vitest run tests/mesure-vague2.test.ts --silent=false
   Chaque protocole tire k notes connues, entraîne le modèle comme l'appli (priors du compte, alpha choisi par evaluate)
   et prédit tous les autres titres notés, avec predict() (le vrai chemin de l'appli). */
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { engine as E, type PriorOverrides, type Title } from '../src/engine/engine';

const here = dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const scenarios = req(join(here, 'engine-scenarios.cjs')) as {
  loadData: (d: string) => { SEED: Title[]; pool: Title[] };
};
const DATA = scenarios.loadData(resolve(here, '..', '..', 'js'));
const SEED = DATA.SEED.filter((t) => E.isRated(t));
const POOL = DATA.pool.filter((t) => !t.sortie);

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(r: () => number): number {
  const u = r() || 1e-9,
    v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function melanger<T>(a: T[], r: () => number): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [b[i], b[j]] = [b[j] as T, b[i] as T];
  }
  return b;
}
const y = (t: Title) => (E.target(t) as { y: number }).y;

interface Score {
  n: number;
  mae: number;
  ok: number;
  /* fourchette affichée : la vraie note tombe dedans, et sa largeur moyenne */
  dans: number;
  large: number;
  /* Valeur sûre : combien de titres, combien aimés */
  sur: number;
  surOk: number;
}
const vide = (): Score => ({ n: 0, mae: 0, ok: 0, dans: 0, large: 0, sur: 0, surOk: 0 });
const fourchette = (
  E as unknown as { fourchette?: (p: unknown, n: number) => [number, number] | null }
).fourchette;

/* Entraîne sur « connus », prédit « caches ». priors : ceux du compte (null = grille d'Aubin). */
function plier(
  connus: Title[],
  caches: Title[],
  priors: PriorOverrides | null,
  grid: number[],
  s: Score,
): void {
  const ev = E.evaluate(connus, { priors, grid });
  const model = E.train(connus, ev.alpha, priors);
  for (const t of caches) {
    const p = E.predict(model, t);
    const v = y(t);
    s.n++;
    s.mae += Math.abs(p.m - v);
    if (p.m >= E.LIKE === v >= E.LIKE) s.ok++;
    const f = fourchette ? fourchette(p, model.n) : null;
    const [lo, hi] = f ?? [p.m - 1, p.m + 1];
    if (v >= lo - 0.5 && v <= hi + 0.5) s.dans++;
    s.large += hi - lo;
    if (p.sure) {
      s.sur++;
      if (v >= E.LIKE) s.surOk++;
    }
  }
}
const sur10 = (x: number) => (Math.round(x * 100) / 10).toFixed(1).replace('.', ',');
function ligne(nom: string, s: Score): string {
  return (
    `${nom.padEnd(34)} écart ${(s.mae / s.n).toFixed(3)} | aimé ou pas juste ${sur10(s.ok / s.n)} fois sur 10` +
    ` | fourchette juste ${sur10(s.dans / s.n)} (largeur ${(s.large / s.n).toFixed(2)})` +
    ` | Valeur sûre ${s.sur ? `${sur10(s.surOk / s.sur)} sur ${s.sur}` : '0'}`
  );
}

/* A : les notes d'Aubin, son propre compte (grille d'Aubin), en leave-one-out avec predict(). */
function protocoleA(): Score {
  const s = vide();
  for (let i = 0; i < SEED.length; i++) {
    const t = SEED[i] as Title;
    plier(
      SEED.filter((_x, j) => j !== i),
      [t],
      null,
      [1],
      s,
    );
  }
  return s;
}

/* B : les mêmes notes vues comme celles d'un nouveau venu (priors du nouveau compte), k notes connues. */
function protocoleB(k: number, tirages: number, priors: PriorOverrides | null): Score {
  const s = vide(),
    r = rng(1000 + k);
  for (let d = 0; d < tirages; d++) {
    const m = melanger(SEED, r);
    plier(m.slice(0, k), m.slice(k), priors, [1, 0.7, 0.5], s);
  }
  return s;
}

/* C : profils simulés sur le catalogue de test. Goût = poids aléatoires sur les traits étiquetés et les genres,
   un accord variable avec la note du public, et une part propre à chaque titre. */
/* Les 13 traits étiquetés d'origine, figés : les profils restent identiques avant et après l'ajout de traits. */
const TRAITS13 = [
  'eni',
  'ruse',
  'emp',
  'com',
  'ado',
  'act',
  'sat',
  'proc',
  'lent',
  'tot',
  'ryt',
  'real',
  'fin',
];
const GENRES = [28, 12, 16, 35, 80, 18, 14, 27, 9648, 10749, 878, 53, 10751, 10759, 10765];
function profils(nb: number): Title[][] {
  const r = rng(77);
  const out: Title[][] = [];
  for (let p = 0; p < nb; p++) {
    const w: Record<string, number> = {};
    for (const k of TRAITS13) w[k] = gauss(r) * 1.2;
    const g: Record<number, number> = {};
    for (const x of GENRES) g[x] = gauss(r) * 0.8;
    const accord = 0.2 + r() * 0.9;
    const base = 5.5 + r() * 1.5;
    const serie = gauss(r) * 0.6;
    const vus = melanger(POOL, r).slice(0, 80);
    out.push(
      vus.map((t) => {
        let v = base + (t.type === 'serie' ? serie : 0) + accord * ((t.vote ?? 7) - 7);
        for (const k of TRAITS13) v += (w[k] as number) * (E.tv(t, k) / 3);
        for (const x of t.genreIds ?? []) v += (g[x] ?? 0) * 0.5;
        v += gauss(r) * 1.1;
        v = Math.max(1, Math.min(10, v));
        return { ...t, statut: 'vu', note: Math.round(v * 2) / 2, etoiles: null };
      }),
    );
  }
  return out;
}
function protocoleC(k: number, priors: PriorOverrides | null, liste: Title[][]): Score {
  const s = vide(),
    r = rng(2000 + k);
  for (const notes of liste) {
    const m = melanger(notes, r);
    plier(m.slice(0, k), m.slice(k), priors, [1, 0.7, 0.5], s);
  }
  return s;
}

describe.skipIf(!process.env.MESURE)('mesure vague 2', () => {
  it('validation croisée', () => {
    const neuf = E.priorsFromQuestionnaire(null);
    const out: string[] = [];
    out.push(ligne('A Aubin, leave-one-out (82)', protocoleA()));
    for (const k of [5, 15, 50]) {
      out.push(ligne(`B nouveau venu ${k} notes (300)`, protocoleB(k, 300, neuf)));
      out.push(ligne(`B grille d'Aubin ${k} notes (300)`, protocoleB(k, 300, null)));
    }
    const liste = profils(150);
    for (const k of [5, 15, 50])
      out.push(ligne(`C simulés ${k} notes (150)`, protocoleC(k, neuf, liste)));
    console.log(`MESURE\n${out.join('\n')}`);
    expect(out.length).toBeGreaterThan(0);
  }, 600_000);
});
