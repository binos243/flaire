import { TRAITS } from './pourquoi.mjs';

const parVote = (a, b) => b.vote - a.vote;

/** Garde au plus `max` titres par plateforme (première plateforme de la liste). */
function limitePlateforme(liste, max, n = 8) {
  const compte = {};
  const out = [];
  for (const v of liste) {
    const p = (v.plateformes && v.plateformes[0]) || '';
    if (p) {
      if ((compte[p] ?? 0) >= max) continue;
      compte[p] = (compte[p] ?? 0) + 1;
    }
    out.push(v);
    if (out.length === n) break;
  }
  return out;
}

export function commeX(catalogue, x, type) {
  const score = (v) =>
    TRAITS.filter((k) => Math.abs((v.t[k] ?? 0) - (x.t[k] ?? 0)) <= 1).length +
    (v.genreIds || []).filter((g) => (x.genreIds || []).includes(g)).length;
  const c = catalogue
    .filter((v) => v.cle !== x.cle && v.type === type && v.votes >= 300)
    .map((v) => ({ v, s: score(v) }))
    .sort((a, b) => b.s - a.s || b.v.vote - a.v.vote)
    .map((e) => e.v);
  return limitePlateforme(c, 5);
}

export function enCouple(catalogue) {
  const ok = catalogue
    .filter(
      (v) =>
        v.vote >= 7.5 &&
        v.votes >= 1000 &&
        (v.genreIds || []).some((g) => [35, 10749, 12, 14, 18].includes(g)) &&
        !(v.genreIds || []).includes(27),
    )
    .sort(parVote);
  const compte = { film: 0, serie: 0 };
  const out = [];
  for (const v of ok) {
    if (compte[v.type] >= 4) continue;
    compte[v.type] += 1;
    out.push(v);
  }
  return limitePlateforme(out, 5);
}

export function seriesBouclees(catalogue) {
  return limitePlateforme(
    catalogue.filter((v) => v.type === 'serie' && v.t.fin >= 2 && v.t.lent === 0).sort(parVote),
    5,
  );
}

export function sansPriseDeTete(catalogue) {
  return limitePlateforme(
    catalogue
      .filter(
        (v) =>
          (v.t.com >= 1 || (v.genreIds || []).includes(35)) &&
          v.t.lent === 0 &&
          v.vote >= 7 &&
          v.votes >= 1000,
      )
      .sort(parVote),
    5,
  );
}
