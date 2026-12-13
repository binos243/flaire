// Génère les 16 pages statiques de trafic, robots.txt, sitemap.xml et llms.txt.
// Usage : node scripts/pages-seo.mjs <dossier de sortie>  (FLAIR_SITE = adresse de base)
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chargerCatalogue } from './seo/catalogue.mjs';
import { llms, robots, sitemap } from './seo/fichiers.mjs';
import { construirePages } from './seo/pages.mjs';
import { rendrePage } from './seo/rendu.mjs';
import { PAGES_STATIQUES } from './seo/statiques.mjs';

const app = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAUT = 'https://binos243.github.io/flaire/preview/';

export function genererSeo(outDir, site = DEFAUT) {
  const base = site.endsWith('/') ? site : `${site}/`;
  const pages = construirePages(chargerCatalogue(join(app, 'src/legacy/catalog.js')));
  const toutes = [...pages, ...PAGES_STATIQUES];
  for (const p of toutes) {
    mkdirSync(join(outDir, p.slug), { recursive: true });
    writeFileSync(join(outDir, p.slug, 'index.html'), rendrePage(p, base));
  }
  writeFileSync(join(outDir, 'robots.txt'), robots(base));
  writeFileSync(
    join(outDir, 'sitemap.xml'),
    sitemap(base, toutes, new Date().toISOString().slice(0, 10)),
  );
  writeFileSync(join(outDir, 'llms.txt'), llms(base, pages, PAGES_STATIQUES));
  return pages; // les 14 pages de classement ; les 2 pages statiques sont dans PAGES_STATIQUES
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const sortie = process.argv[2];
  if (!sortie) throw new Error('dossier de sortie requis');
  const pages = genererSeo(resolve(sortie), process.env.FLAIR_SITE || DEFAUT);
  console.log(`${pages.length + PAGES_STATIQUES.length} pages SEO écrites dans ${sortie}`);
}
