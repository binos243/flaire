import { describe, expect, it } from 'vitest';
import { duree, enSurDix, pct, surN, valeur } from '../src/admin/format';

describe('format admin', () => {
  it('écrit les taux du moteur en fois sur 10', () => {
    expect(enSurDix(0.72)).toBe('7 fois sur 10');
    expect(valeur(0.04, 'sur10')).toBe('0 fois sur 10');
  });
  it('écrit les autres taux en pourcentage entier', () => {
    expect(pct(0.376)).toBe('38 %');
    expect(valeur(null, 'pct')).toBe('–');
  });
  it('écrit les durées en minutes et secondes', () => {
    expect(duree(45)).toBe('45 s');
    expect(duree(160)).toBe('2 min 40 s');
    expect(duree(180)).toBe('3 min');
    expect(valeur(160, 'duree')).toBe('2 min 40 s');
    expect(valeur(null, 'duree')).toBe('–');
  });
  it('donne la taille d’échantillon', () => {
    expect(surN(8, 'personnes')).toBe('sur 8 personnes');
  });
});
