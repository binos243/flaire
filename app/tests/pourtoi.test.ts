/* Pour toi (lot 3, mission M1) : page, filtres, remplacement, suivants, carte sponsorisée, rapidité.
   Mesure « les moins connus devant » : MESURE=1 npx vitest run tests/pourtoi.test.ts (docs/moteur-lot3.md). */

import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { engine as E, type Model, type Title } from '../src/engine/engine';
import {
  ANNEE_CARROUSEL,
  type CampagneSponsorisee,
  type ContextePourToi,
  estEtabli,
  estNoel,
  filtrer,
  genresHorsGout,
  moinsConnusDevant,
  moinsDeDeuxHeures,
  type PagePourToi,
  pagePourToi,
  paireDuJour,
  prefereRecent,
  prochains,
  remplacer,
  SPONSORISE_MIN,
  sponsoriseEligible,
  TEXTES_ADN,
  TEXTES_RANGEES,
  traitsQuiMontent,
} from '../src/engine/pourtoi';

const here = dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const scenarios = req(join(here, 'engine-scenarios.cjs')) as {
  loadData: (d: string) => { SEED: Title[]; pool: Title[] };
};
const data = scenarios.loadData(resolve(here, '..', '..', 'js'));
const SEED = data.SEED;
const seedIds = new Set(SEED.map((t) => t.id));
const MAINTENANT = Date.parse('2026-12-11T12:00:00Z');
const MOIS = 30.4375 * 864e5;
/* Catalogue de test : le pool hors titres notés ; un titre sur 9 est une sortie récente, un sur 3 a une durée. */
const CATALOGUE: Title[] = data.pool
  .filter((t) => !seedIds.has(t.id))
  .map((t, i) => {
    const c: Title = { ...t };
    if (i % 9 === 0) c.sortie = new Date(MAINTENANT - (i % 20) * MOIS).toISOString().slice(0, 10);
    if (i % 3 === 0) c.duree = t.type === 'film' ? 90 + (i % 60) : 20 + (i % 40);
    return c;
  });
const TITRES = SEED.concat(CATALOGUE);
const MODEL = E.train(SEED);
const ctx = (o: Partial<ContextePourToi> = {}): ContextePourToi => ({
  model: MODEL,
  titres: TITRES,
  maintenant: MAINTENANT,
  jour: '2026-12-11',
  ...o,
});
function idsDe(p: PagePourToi): string[] {
  return [
    ...p.carrousel.map((c) => c.id),
    ...p.rangees.flatMap((r) => r.items.map((c) => c.id)),
    ...(p.sponsorise ? [p.sponsorise.carte.id] : []),
    ...p.voirPlus.flatMap((r) => r.items.map((c) => c.id)),
  ];
}
function textes(p: PagePourToi): string[] {
  return [...p.rangees, ...p.voirPlus].flatMap((r) => [r.id, r.titre, r.sous]);
}
const plateformesConnues = [...new Set(CATALOGUE.flatMap((t) => t.plateformes || []))];

describe('pagePourToi : forme de la page', () => {
  const page = pagePourToi(ctx({ plateformes: ['Netflix', 'Prime Video'] }));

  it('5 grands choix, 4 rangées au plus (5 rangées au plus, carrousel compris)', () => {
    expect(page.carrousel).toHaveLength(5);
    expect(page.rangees.length).toBeGreaterThan(0);
    expect(1 + page.rangees.length).toBeLessThanOrEqual(5);
    page.rangees.concat(page.voirPlus).forEach((r) => {
      expect(r.items.length).toBeGreaterThanOrEqual(4);
      expect(r.items.length).toBeLessThanOrEqual(15);
    });
  });

  it('aucun doublon, le carrousel d’abord', () => {
    const ids = idsDe(page);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('jamais la rangée « soir », ni « % », ni jargon dans les textes', () => {
    const tout = textes(page)
      .concat(Object.values(TEXTES_RANGEES).flatMap((x) => [x.titre, x.sous]))
      .concat(Object.values(TEXTES_ADN).flatMap((x) => [x.titre, x.sous]));
    tout.forEach((s) => {
      expect(s.toLowerCase()).not.toMatch(/soir|%|modèle|algorithme|probabilit|score|pari|tmdb/);
    });
    expect(page.rangees.some((r) => /soir/i.test(r.id))).toBe(false);
  });

  it('libellés de lot3-textes.md : « Choix audacieux » et « À regarder d’une traite »', () => {
    expect(TEXTES_RANGEES.choix_audacieux.titre).toBe('Choix audacieux');
    expect(TEXTES_RANGEES.traite.titre).toBe("À regarder d'une traite");
  });

  it('les titres montrés sont ouverts', () => {
    page.carrousel.forEach((c) => {
      expect(['candidat', 'a_voir']).toContain(c.t.statut);
    });
  });

  it('Valeurs sûres : seulement sur ses abonnements, et absente sans abonnement connu', () => {
    const vs = page.rangees.find((r) => r.id === 'valeurs_sures');
    vs?.items.forEach((c) => {
      expect(c.surSesPlateformes).toBe(true);
      expect(c.p.sure).toBe(true);
    });
    const sans = pagePourToi(ctx());
    expect(sans.rangees.some((r) => r.id === 'valeurs_sures')).toBe(false);
  });
});

describe('carrousel : au moins 3 titres sur 5 sur ses plateformes', () => {
  it('pour chaque plateforme qui a au moins 3 titres prévus à 7 ou plus', () => {
    let testees = 0;
    // mêmes filtres de goût que la page : genres jamais aimés, Noël, et le contemporain si les notes le préfèrent
    const hg = genresHorsGout(TITRES);
    const recentSeul = prefereRecent(TITRES);
    const aSonGout = (t: (typeof CATALOGUE)[number]) =>
      !estNoel(t) &&
      !(t.genreIds || []).some((g) => hg.has(g)) &&
      (!recentSeul || (+(t.annee ?? 0) || 0) >= ANNEE_CARROUSEL);
    plateformesConnues.forEach((pl) => {
      const n = CATALOGUE.filter(
        (t) =>
          (t.plateformes || []).includes(pl) &&
          aSonGout(t) &&
          estEtabli(t, Date.now()) &&
          E.predict(MODEL, t).m >= 7,
      ).length;
      const page = pagePourToi(ctx({ plateformes: [pl] }));
      const sur = page.carrousel.filter((c) => c.surSesPlateformes).length;
      if (n >= 3) {
        testees++;
        expect(sur, pl).toBeGreaterThanOrEqual(3);
      }
      expect(page.carrousel).toHaveLength(5);
    });
    expect(testees).toBeGreaterThan(1);
  });

  it('un titre « Je regarde » garde sa place', () => {
    const page = pagePourToi(ctx());
    const pris = page.carrousel[3]!.t;
    const titres = TITRES.map((t) => (t.id === pris.id ? { ...t, statut: 'je_regarde' } : t));
    const apres = pagePourToi(ctx({ titres, garder: [{ id: pris.id, rang: 4 }] }));
    expect(apres.carrousel[3]!.id).toBe(pris.id);
    expect(apres.carrousel).toHaveLength(5);
  });
});

describe('rangées nommées d’après l’ADN', () => {
  const traits = traitsQuiMontent(MODEL);

  it('4 traits qui montent la note, ni « Ça traîne » ni « Énigme dévoilée trop tôt »', () => {
    expect(traits).toHaveLength(4);
    expect(traits).not.toContain('lent');
    expect(traits).not.toContain('tot');
  });

  it('la paire change avec le jour, et reste la même un même jour', () => {
    const jours = Array.from(
      { length: 14 },
      (_x, i) => `2026-12-${String(i + 1).padStart(2, '0')}`,
    );
    const paires = jours.map((j) => paireDuJour(traits, j)!.join('+'));
    expect(new Set(paires).size).toBeGreaterThan(2);
    expect(paireDuJour(traits, '2026-12-03')).toEqual(paireDuJour(traits, '2026-12-03'));
    const vus = new Set(
      jours.map((j) =>
        pagePourToi(ctx({ jour: j }))
          .rangees.filter((r) => r.id === 'adn')
          .map((r) => r.trait)
          .join('+'),
      ),
    );
    expect(vus.size).toBeGreaterThan(1);
  });

  it('les textes de rangée viennent de la table du trait', () => {
    pagePourToi(ctx())
      .rangees.filter((r) => r.id === 'adn')
      .forEach((r) => {
        expect(r.titre).toBe(TEXTES_ADN[r.trait!]!.titre);
        expect(r.items.every((c) => E.tv(c.t, r.trait!) >= 2)).toBe(true);
      });
  });

  it('ADN pas assez sûr : « Dans ton style » et « Un peu d’audace »', () => {
    const debutant = E.train(SEED.slice(0, 3));
    expect(traitsQuiMontent(debutant).length).toBeLessThan(4);
    const ids = pagePourToi(ctx({ model: debutant })).rangees.map((r) => r.id);
    expect(ids).not.toContain('adn');
    expect(ids.some((x) => x === 'dans_ton_style' || x === 'audace')).toBe(true);
  });
});

describe('filtres', () => {
  it('Moins de 2 h : film de 120 min au plus, épisodes de 30 min au plus, durée inconnue exclue', () => {
    const f = (type: string, duree?: number | null): Title => ({
      id: `${type}${duree}`,
      type,
      duree,
    });
    expect(moinsDeDeuxHeures(f('film', 120))).toBe(true);
    expect(moinsDeDeuxHeures(f('film', 121))).toBe(false);
    expect(moinsDeDeuxHeures(f('serie', 30))).toBe(true);
    expect(moinsDeDeuxHeures(f('serie', 45))).toBe(false);
    expect(moinsDeDeuxHeures(f('film'))).toBe(false);
    expect(moinsDeDeuxHeures(f('serie', null))).toBe(false);
    expect(moinsDeDeuxHeures(f('film', 0))).toBe(false);
    const page = pagePourToi(ctx({ filtres: { moins2h: true } }));
    expect(page.carrousel.length).toBeGreaterThan(0);
    idsDe(page).forEach((id) => {
      const t = TITRES.find((x) => x.id === id)!;
      expect(t.duree, id).toBeGreaterThan(0);
      expect(moinsDeDeuxHeures(t)).toBe(true);
    });
  });

  it('Films, Séries et Mes plateformes filtrent toute la page', () => {
    const films = pagePourToi(ctx({ filtres: { type: 'film' } }));
    idsDe(films).forEach((id) => {
      expect(TITRES.find((x) => x.id === id)!.type).toBe('film');
    });
    const pl = pagePourToi(ctx({ plateformes: ['Netflix'], filtres: { plateformes: true } }));
    pl.carrousel.concat(pl.rangees.flatMap((r) => r.items)).forEach((c) => {
      expect(c.surSesPlateformes).toBe(true);
    });
    expect(filtrer(TITRES, { plateformes: true }, ['Netflix']).length).toBeLessThan(TITRES.length);
  });

  it('À deux : la note montrée est la plus basse des deux', () => {
    const partenaire = E.train(
      SEED.filter((_t, i) => i % 2 === 0).map((t) => ({
        ...t,
        note: t.note ? 11 - t.note : t.note,
      })),
    );
    const page = pagePourToi(ctx({ partenaire, filtres: { aDeux: true } }));
    page.carrousel.forEach((c) => {
      expect(c.m).toBeCloseTo(Math.min(c.p.m, E.predict(partenaire, c.t).m), 9);
    });
    const ms = page.carrousel.map((c) => c.m);
    expect(ms).toEqual(ms.slice().sort((a, b) => b - a));
  });
});

describe("ordre d'affichage", () => {
  it('carrousel et rangées vont de la meilleure note prévue à la moins bonne', () => {
    const p = pagePourToi(ctx({ plateformes: ['Netflix'] }));
    for (const l of [
      p.carrousel,
      ...p.rangees.map((r) => r.items),
      ...p.voirPlus.map((r) => r.items),
    ])
      for (let i = 1; i < l.length; i++) expect(l[i - 1]!.m).toBeGreaterThanOrEqual(l[i]!.m);
  });
});

describe('remplacer et prochains', () => {
  const c0 = ctx({ plateformes: ['Netflix'] });
  const page = pagePourToi(c0);

  it('le suivant remplace le titre écarté, sans doublon, et tout reste rangé par note', () => {
    const vise = page.carrousel[1]!.id;
    const titres = TITRES.map((t) => (t.id === vise ? { ...t, statut: 'pas_pour_moi' } : t));
    const apres = remplacer({ ...c0, titres }, page.carrousel, vise);
    expect(apres).toHaveLength(5);
    expect(apres.map((c) => c.id)).not.toContain(vise);
    for (const i of [0, 2, 3, 4]) expect(apres.map((c) => c.id)).toContain(page.carrousel[i]!.id);
    for (let i = 1; i < apres.length; i++)
      expect(apres[i - 1]!.m).toBeGreaterThanOrEqual(apres[i]!.m);
    expect(new Set(apres.map((c) => c.id)).size).toBe(5);
    expect(apres.filter((c) => c.surSesPlateformes).length).toBeGreaterThanOrEqual(
      Math.min(3, page.carrousel.filter((c) => c.surSesPlateformes).length),
    );
  });

  it('prochains : les 24 suivants, hors carrousel', () => {
    const p = prochains(c0, 24);
    // Seuls les titres établis (1 000 votes, 6 mois) entrent : le petit catalogue de test en donne un peu moins de 24.
    expect(p.length).toBeGreaterThanOrEqual(20);
    expect(p.length).toBeLessThanOrEqual(24);
    const car = new Set(page.carrousel.map((c) => c.id));
    expect(p.some((c) => car.has(c.id))).toBe(false);
    expect(new Set(p.map((c) => c.id)).size).toBe(p.length);
  });
});

describe('Nouveautés', () => {
  it('fenêtre de 5 mois, élargie à 12 puis 24, elargir sous 10 titres', () => {
    const page = pagePourToi(ctx());
    expect([5, 12, 24]).toContain(page.fenetre);
    const nv = page.rangees.find((r) => r.id === 'nouveautes');
    nv?.items.forEach((c) => {
      expect(MAINTENANT - Date.parse(c.t.sortie!)).toBeLessThan(page.fenetre * MOIS);
    });
    const peu = TITRES.map((t) => (t.sortie ? { ...t, sortie: '2019-01-01' } : t));
    const vide = pagePourToi(ctx({ titres: peu }));
    expect(vide.elargir).toBe(true);
    expect(vide.rangees.some((r) => r.id === 'nouveautes')).toBe(false);
    if (page.fenetre === 24) expect(nv?.titre).toBe('Sorties récentes pour toi');
    else if (nv) expect(nv.titre).toBe('Nouveautés pour toi');
  });
});

describe('carte sponsorisée', () => {
  const hauts = CATALOGUE.filter((t) => !t.tInf && E.predict(MODEL, t).m >= 7.5);
  const bas = CATALOGUE.filter((t) => !t.tInf && E.predict(MODEL, t).m < 6.5);
  const camp = (t: Title, vues = 0): CampagneSponsorisee => ({
    campagne: `c-${t.id}`,
    annonceur: 'Distributeur',
    titre: t,
    vues,
  });
  const qui = { abonne: false, consentement: true };

  it('jamais sous 7, sur tout le catalogue', () => {
    CATALOGUE.forEach((t) => {
      if (sponsoriseEligible(MODEL, camp(t), qui))
        expect(E.predict(MODEL, t).m).toBeGreaterThanOrEqual(SPONSORISE_MIN);
    });
    expect(sponsoriseEligible(MODEL, camp(bas[0]!), qui)).toBe(false);
    expect(sponsoriseEligible(MODEL, camp(hauts[0]!), qui)).toBe(true);
  });

  it('jamais pour un abonné, ni sans consentement, ni après 3 vues, ni sur un ADN deviné, ni sur un titre fermé', () => {
    const t = hauts[0]!;
    expect(sponsoriseEligible(MODEL, camp(t), { abonne: true, consentement: true })).toBe(false);
    expect(sponsoriseEligible(MODEL, camp(t), { abonne: false, consentement: false })).toBe(false);
    expect(sponsoriseEligible(MODEL, camp(t, 3), qui)).toBe(false);
    expect(sponsoriseEligible(MODEL, camp({ ...t, tInf: true }), qui)).toBe(false);
    expect(sponsoriseEligible(MODEL, camp({ ...t, statut: 'pas_pour_moi' }), qui)).toBe(false);
    const page = pagePourToi(ctx({ sponsorises: [camp(t)], abonne: true, consentement: true }));
    expect(page.sponsorise).toBeNull();
  });

  it('jamais au rang 1 : entre Valeurs sûres et Nouveautés, jamais sans carrousel', () => {
    expect(sponsoriseEligible(MODEL, camp(hauts[0]!), qui, 1)).toBe(false);
    const camps = hauts.slice(0, 30).map((t) => camp(t));
    const page = pagePourToi(
      ctx({ plateformes: ['Netflix'], sponsorises: camps, abonne: false, consentement: true }),
    );
    expect(page.sponsorise).not.toBeNull();
    const s = page.sponsorise!;
    expect(s.position).toBeGreaterThanOrEqual(2);
    expect(s.carte.p.m).toBeGreaterThanOrEqual(7);
    expect(page.carrousel.some((c) => c.id === s.carte.id)).toBe(false);
    const vs = page.rangees.findIndex((r) => r.id === 'valeurs_sures');
    expect(s.position).toBe(1 + (vs >= 0 ? 1 : 0) + 1);
    const vide = pagePourToi(
      ctx({
        titres: SEED.filter((t) => E.isRated(t)),
        sponsorises: camps,
        abonne: false,
        consentement: true,
      }),
    );
    expect(vide.carrousel).toHaveLength(0);
    expect(vide.sponsorise).toBeNull();
  });

  it('un titre déjà noté par la personne n’est jamais sponsorisé', () => {
    const vu = SEED.find((t) => E.predict(MODEL, t).m >= 7.5 && !t.tInf)!;
    const page = pagePourToi(
      ctx({ sponsorises: [camp({ ...vu, statut: 'candidat' })], consentement: true }),
    );
    expect(page.sponsorise).toBeNull();
  });
});

describe('rapidité', () => {
  it('1 500 titres en moins de 150 ms', () => {
    const big: Title[] = SEED.slice();
    for (let k = 0; big.length < 1500 + SEED.length; k++)
      CATALOGUE.forEach((t) => {
        if (big.length < 1500 + SEED.length) big.push({ ...t, id: `${t.id}~${k}` });
      });
    expect(big.length - SEED.length).toBe(1500);
    // échauffement sur un autre modèle (les prédictions sont mémorisées par modèle)
    pagePourToi({ ...ctx(), titres: big, model: E.train(SEED) });
    const model: Model = E.train(SEED);
    const t0 = performance.now();
    const page = pagePourToi({ ...ctx({ plateformes: ['Netflix'] }), titres: big, model });
    const dt = performance.now() - t0;
    expect(page.carrousel).toHaveLength(5);
    if (process.env.MESURE) console.log(`MESURE 1500 titres : ${Math.round(dt)} ms`);
    expect(dt).toBeLessThan(150);
  });
});

/* ---------- mesure « les moins connus devant » (validation croisée sur js/seed.js et le catalogue) ---------- */

const notorieteVotes = (t: Title) => ((t.votes || 0) > 5000 ? 3 : (t.votes || 0) > 800 ? 2 : 1);

describe.skipIf(!process.env.MESURE)('mesure : les moins connus devant (Sarah)', () => {
  it('Déjà vu dans le carrousel et justesse, avant et après', () => {
    // notoriété des titres notés tirée des votes, comme pour le catalogue (library.js)
    const notes: Title[] = SEED.filter((t) => E.isRated(t)).map((t) => ({
      ...t,
      notoriete: notorieteVotes(t),
    }));
    const cat = CATALOGUE.filter((t) => !t.sortie);
    const res = { base: { dv: 0, n: 0, aim: 0, nj: 0 }, var: { dv: 0, n: 0, aim: 0, nj: 0 } };
    const TOURS = 10,
      PLIS = 5;
    for (let s = 0; s < TOURS; s++) {
      const ordre = notes
        .map((t, i) => ({ t, k: Math.sin(i * 12.9898 + s * 78.233) }))
        .sort((a, b) => a.k - b.k)
        .map((x) => x.t);
      for (let f = 0; f < PLIS; f++) {
        // Sarah : Flair ne connaît qu'un pli de ses notes ; les 4 autres sont des titres déjà vus qu'il ignore
        const connus = ordre.filter((_t, i) => i % PLIS === f);
        const ignores = ordre.filter((_t, i) => i % PLIS !== f);
        const model = E.train(connus);
        const caches = ignores.map((t) => ({
          ...t,
          statut: 'candidat',
          note: null,
          etoiles: null,
        }));
        const vraie = new Map(ignores.map((t) => [t.id, E.target(t)!.y]));
        for (const v of ['base', 'var'] as const) {
          const c = ctx({ model, titres: connus.concat(caches, cat), moinsConnus: v === 'var' });
          const car = pagePourToi(c).carrousel;
          res[v].n += car.length;
          res[v].dv += car.filter((x) => vraie.has(x.id)).length;
          // justesse : sur les seuls titres déjà vus (note connue), classés comme le carrousel
          const seuls = pagePourToi(
            ctx({ model, titres: connus.concat(caches), moinsConnus: v === 'var' }),
          ).carrousel;
          seuls.forEach((x) => {
            const y = vraie.get(x.id);
            if (y === undefined) return;
            res[v].nj++;
            if (y >= 7) res[v].aim++;
          });
        }
      }
    }
    const r = (a: number, b: number) => Math.round((a / b) * 1000) / 100;
    const sortie = {
      base: {
        dejaVu: r(res.base.dv, res.base.n),
        justesse: r(res.base.aim, res.base.nj),
        n: res.base.nj,
      },
      variante: {
        dejaVu: r(res.var.dv, res.var.n),
        justesse: r(res.var.aim, res.var.nj),
        n: res.var.nj,
      },
    };
    const parNot = (l: Title[]) => [1, 2, 3].map((k) => l.filter((t) => t.notoriete === k).length);
    console.log('MESURE moins connus (sur 10) :', JSON.stringify(sortie));
    console.log('MESURE notoriété 1/2/3 : notés', parNot(notes), 'catalogue', parNot(cat));
    expect(res.base.n).toBeGreaterThan(0);
    // l'ordre change bien
    expect(
      moinsConnusDevant([{ t: { id: 'a', notoriete: 3 } }, { t: { id: 'b', notoriete: 1 } }])[0]!.t
        .id,
    ).toBe('b');
  });
});
