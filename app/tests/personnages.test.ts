// Correspondance archétype -> personnage + titre parfait : complète, fixe, et chaque titre existe dans la bibliothèque commune.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { PERSONNAGES, persoDe } from '../src/engine/personnages';
import { ARCHETYPES, type CleArchetype } from '../src/engine/profil';

function onboard(): string[] {
  const window: Record<string, unknown> = {};
  vm.runInNewContext(
    readFileSync(join(__dirname, '../src/legacy/library.js'), 'utf8'),
    { window },
    { timeout: 5000 },
  );
  const f = window.Flair as { ONBOARD?: string[] } | undefined;
  return f?.ONBOARD ?? [];
}

describe('personnages', () => {
  const cles = Object.keys(ARCHETYPES) as CleArchetype[];
  it('chaque archétype a un personnage, un lieu et une phrase', () => {
    for (const c of cles) {
      const p = persoDe(c);
      expect(p.perso.length).toBeGreaterThan(2);
      expect(p.dans.startsWith('dans ')).toBe(true);
      expect(p.pourquoi.length).toBeGreaterThan(10);
    }
    expect(Object.keys(PERSONNAGES).sort()).toEqual([...cles].sort());
  });
  it('les titres parfaits existent dans la bibliothèque (affiche TMDB) et diffèrent d’un archétype à l’autre', () => {
    const ids = new Set(onboard());
    expect(ids.size).toBeGreaterThan(20);
    for (const c of cles) expect(ids.has(PERSONNAGES[c].titre), c).toBe(true);
    expect(new Set(cles.map((c) => PERSONNAGES[c].titre)).size).toBe(cles.length);
    expect(new Set(cles.map((c) => PERSONNAGES[c].perso)).size).toBe(cles.length);
  });
  it('correspondances fixes (traits dominants -> personnage)', () => {
    expect(persoDe('detective').perso).toBe('Sherlock Holmes');
    expect(persoDe('stratege').perso).toBe('Tyrion Lannister');
    expect(persoDe('nerfs').titre).toBe('baby-reindeer-2024');
  });
});
