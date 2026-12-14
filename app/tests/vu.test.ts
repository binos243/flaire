// « Déjà vu » ouvre la note : verdict, feuille et promesse de `vuNoter` (docs/ux-textes-parcours.md, section 4).
import { afterEach, describe, expect, test, vi } from 'vitest';
import { feuilleVu, vuNoter } from '../src/ilots/vu/etat';
import { etaitJuste, MOTS_NOTE, verdict } from '../src/ilots/vu/logique';

describe('verdict de la prévision figée', () => {
  test('les 4 mots', () => {
    expect(MOTS_NOTE.map((m) => m.mot)).toEqual(['Adoré', 'Bien', 'Bof', 'Pas aimé']);
  });
  test('vu juste', () => {
    expect(verdict(8.4, 4)).toBe('On avait prévu 8,4 : vu juste.');
    expect(etaitJuste(7.5, 4)).toBe(true);
  });
  test('une prévision loin de la note : on ajuste (audit 2.6)', () => {
    expect(verdict(6.1, 4)).toBe('On avait prévu 6,1. Tu as mis Adoré : on ajuste.');
    expect(verdict(5.6, 1)).toBe('On avait prévu 5,6. Tu as mis Pas aimé : on ajuste.');
  });
  test('sans prévision', () => {
    expect(verdict(null, 3)).toBe("C'est noté.");
  });
});

function brancher(titre: unknown) {
  (globalThis as unknown as { window: unknown }).window = {
    Flair: {
      actions: { titre: () => titre, noter: vi.fn(), marquer: vi.fn(), prevision: () => 8.4 },
    },
  };
}
afterEach(() => {
  feuilleVu.set(null);
});

describe('vuNoter', () => {
  test('titre inconnu : annulé sans ouvrir de feuille', async () => {
    brancher(null);
    await expect(vuNoter('inconnu', 'pour_toi')).resolves.toBe('annule');
    expect(feuilleVu.get()).toBeNull();
  });
  test('ouvre la feuille puis rend l issue choisie', async () => {
    brancher({ id: 'a', titre: 'Un titre', annee: 2022 });
    const p = vuNoter('a', 'ma_liste');
    expect(feuilleVu.get()?.titre.titre).toBe('Un titre');
    expect(feuilleVu.get()?.origine).toBe('ma_liste');
    feuilleVu.get()?.fin('vu');
    await expect(p).resolves.toBe('vu');
    expect(feuilleVu.get()).toBeNull();
  });
  test('une seule feuille à la fois : la première est annulée', async () => {
    brancher({ id: 'a', titre: 'A' });
    const p1 = vuNoter('a', 'pour_toi');
    const p2 = vuNoter('a', 'pour_toi');
    await expect(p1).resolves.toBe('annule');
    feuilleVu.get()?.fin('note');
    await expect(p2).resolves.toBe('note');
  });
});
