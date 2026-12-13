// Lecture du catalogue historique (window.Flair.CATALOG) dans un contexte isolé.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

export function chargerCatalogue(chemin) {
  const window = {};
  vm.runInNewContext(readFileSync(chemin, 'utf8'), { window }, { timeout: 5000 });
  const brut = window.Flair?.CATALOG;
  if (!brut || typeof brut !== 'object') throw new Error('catalogue introuvable');
  return Object.entries(brut).map(([cle, v]) => {
    const [media, id] = cle.split(':');
    return { ...v, cle, media, id: Number(id) };
  });
}
