/* E-mail de la semaine (lot 5) : logique pure du Profil et de Pour toi. */
import { describe, expect, it } from 'vitest';
import type { Carte } from '../src/engine/pourtoi';
import {
  cartesDePage,
  choisirPicks,
  envoiVoulu,
  MAX_TEXTE,
  tronquer,
  UNE_JOURNEE,
} from '../src/ilots/profil/emailSemaine';

const carte = (
  id: string,
  o: Partial<{
    sure: boolean;
    trap: boolean;
    media: string;
    tmdb: number | null;
    sur: boolean;
    m: number;
    titre: string;
    pl: string[];
  }> = {},
): Carte =>
  ({
    id,
    t: {
      id,
      titre: o.titre ?? `Titre ${id}`,
      tmdb:
        o.tmdb === null
          ? null
          : { id: o.tmdb ?? Number(id.replace(/\D/g, '')) + 1, media: o.media ?? 'tv' },
      plateformes: o.pl ?? ['Netflix'],
    },
    p: { sure: o.sure ?? true, trap: o.trap ?? false },
    m: o.m ?? 8,
    surSesPlateformes: o.sur ?? true,
  }) as unknown as Carte;
const raison = () => 'Une phrase.';

describe('envoiVoulu', () => {
  const T = 1_800_000_000_000;
  it('jamais si la case est décochée', () => expect(envoiVoulu(false, null, T)).toBe(false));
  it('premier envoi', () => expect(envoiVoulu(true, null, T)).toBe(true));
  it('pas avant 24 h', () => {
    expect(envoiVoulu(true, T - UNE_JOURNEE + 1, T)).toBe(false);
    expect(envoiVoulu(true, T - UNE_JOURNEE, T)).toBe(true);
  });
});

describe('choisirPicks', () => {
  it("3 valeurs sûres, sur ses plateformes d'abord, puis meilleure note", () => {
    const cs = [
      carte('a1', { sur: false, m: 9.5 }),
      carte('a2', { m: 7 }),
      carte('a3', { m: 8 }),
      carte('a4', { m: 6 }),
    ];
    const p = choisirPicks(cs, ['Netflix'], raison)!;
    expect(p.map((x) => x.titre)).toEqual(['Titre a3', 'Titre a2', 'Titre a4']);
    expect(p[0]).toEqual({
      titre: 'Titre a3',
      tmdb_id: 4,
      media: 'tv',
      pourquoi: 'Une phrase.',
      plateforme: 'Netflix',
    });
  });
  it('écarte pièges, non sûres, sans TMDB, média inconnu, doublons', () => {
    const cs = [
      carte('b1', { trap: true }),
      carte('b2', { sure: false }),
      carte('b3', { tmdb: null }),
      carte('b4', { media: 'jeu' }),
      carte('b5'),
      carte('b5'),
      carte('b6'),
      carte('b7'),
    ];
    const p = choisirPicks(cs, [], raison)!;
    expect(p.map((x) => x.titre)).toEqual(['Titre b5', 'Titre b6', 'Titre b7']);
  });
  it('moins de 3 : rien à envoyer', () => {
    expect(choisirPicks([carte('c1'), carte('c2')], [], raison)).toBeNull();
  });
  it('phrase vide ou en erreur : le titre est sauté', () => {
    let n = 0;
    const p = choisirPicks([carte('d1'), carte('d2'), carte('d3'), carte('d4')], [], () => {
      if (++n === 1) throw new Error('x');
      return n === 2 ? '' : 'ok';
    });
    expect(p).toBeNull();
  });
  it('textes de 200 signes au plus', () => {
    const long = 'x'.repeat(500);
    const p = choisirPicks(
      [carte('e1', { titre: long }), carte('e2'), carte('e3')],
      [],
      () => long,
    )!;
    for (const x of p) {
      expect(x.titre.length).toBeLessThanOrEqual(MAX_TEXTE);
      expect(x.pourquoi.length).toBeLessThanOrEqual(MAX_TEXTE);
    }
    expect(tronquer('  a \n b  ')).toBe('a b');
  });
});

describe('cartesDePage', () => {
  it('réunit carrousel, rangées et voir plus', () => {
    const c = (id: string) => carte(id);
    const l = cartesDePage({
      carrousel: [c('f1')],
      rangees: [{ items: [c('f2')] }],
      voirPlus: [{ items: [c('f3')] }],
    });
    expect(l.map((x) => x.id)).toEqual(['f1', 'f2', 'f3']);
  });
});
