// Tests locaux de la limite de débit du relais TMDB (limiteur.ts). Aucun réseau, horloge simulée.
// Lancer : node --test supabase/functions/tmdb/limiteur.test.ts   (ou : deno test supabase/functions/tmdb/)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { creerLimiteur, LIMITES } from './limiteur.ts';

const T0 = 1_800_000_000_000; // horloge fixe (ms)
const S = 1000;
const MIN = 60 * S;

function remplir(l: ReturnType<typeof creerLimiteur>, id: string, n: number, t: number): number {
  let ok = 0;
  for (let i = 0; i < n; i++) if (l.accepter(id, t).ok) ok++;
  return ok;
}

test('réglages par défaut : 240 par minute, 3 000 par heure', () => {
  assert.equal(LIMITES.parMinute, 240);
  assert.equal(LIMITES.parHeure, 3000);
});

test('limite par minute : la 241e requête est refusée, avec un délai de reprise', () => {
  const l = creerLimiteur();
  assert.equal(remplir(l, 'a', 240, T0), 240);
  const v = l.accepter('a', T0 + 10 * S);
  assert.deepEqual(v, { ok: false, reessayerDansS: 50 });
});

test("la fenêtre d'une minute repart après 60 s", () => {
  const l = creerLimiteur();
  remplir(l, 'a', 240, T0);
  assert.equal(l.accepter('a', T0 + MIN - 1).ok, false);
  assert.equal(l.accepter('a', T0 + MIN).ok, true);
});

test('les comptes sont indépendants', () => {
  const l = creerLimiteur();
  remplir(l, 'a', 240, T0);
  assert.equal(l.accepter('a', T0).ok, false);
  assert.equal(l.accepter('b', T0).ok, true);
});

test("limite par heure : 3 000, puis refus jusqu'à la fin de l'heure, même minute neuve", () => {
  const l = creerLimiteur();
  let ok = 0;
  for (let m = 0; m < 13; m++) ok += remplir(l, 'a', 240, T0 + m * MIN); // 13 × 240 = 3 120 demandes
  assert.equal(ok, 3000);
  const v = l.accepter('a', T0 + 13 * MIN);
  assert.equal(v.ok, false);
  assert.equal(!v.ok && v.reessayerDansS, 47 * 60);
  assert.equal(l.accepter('a', T0 + 60 * MIN).ok, true); // nouvelle heure
});

test("une requête refusée n'est pas comptée", () => {
  const l = creerLimiteur({ parMinute: 2, parHeure: 3, maxComptes: 10 });
  assert.equal(remplir(l, 'a', 10, T0), 2); // 8 refus
  assert.equal(l.accepter('a', T0 + MIN).ok, true); // 3e de l'heure : les refus n'ont rien consommé
  assert.equal(l.accepter('a', T0 + MIN).ok, false);
});

test("nettoyage : les comptes dont l'heure est finie sont retirés", () => {
  const l = creerLimiteur();
  for (let i = 0; i < 50; i++) l.accepter(`c${i}`, T0);
  assert.equal(l.taille(), 50);
  l.accepter('neuf', T0 + 61 * MIN);
  assert.equal(l.taille(), 1);
});

test('mémoire bornée : au-delà de maxComptes, les plus anciens partent', () => {
  const l = creerLimiteur({ parMinute: 5, parHeure: 10, maxComptes: 100 });
  for (let i = 0; i < 1000; i++) l.accepter(`c${i}`, T0 + i);
  assert.ok(l.taille() <= 101, `taille ${l.taille()}`);
  // Le plus récent garde son compteur : 4 de plus passent, la 6e est refusée.
  assert.equal(remplir(l, 'c999', 5, T0 + 1000), 4);
});
