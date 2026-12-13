import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, test } from 'vitest';
// @ts-expect-error module .mjs sans types
import { genererSeo } from '../scripts/pages-seo.mjs';
import { lireLien } from '../src/premier/lien';

const BASE = 'https://exemple-test.invalid/flair/';
let dir = '';
let slugs: string[] = [];
const lire = (s: string) => readFileSync(join(dir, s, 'index.html'), 'utf8');

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'seo-'));
  slugs = genererSeo(dir, BASE).map((p: { slug: string }) => p.slug);
});

describe('pages statiques', () => {
  test('comment ça marche et mentions légales', () => {
    for (const s of ['comment-ca-marche', 'mentions-legales']) {
      const html = lire(s);
      expect(html).toContain(`<link rel="canonical" href="${BASE}${s}/">`);
      expect(html).toContain('"@type":"BreadcrumbList"');
      expect(html).not.toMatch(/<script(?![^>]*ld\+json)/i);
      expect(html.replace(/<!doctype html>/i, '')).not.toContain('!');
      expect(html).toContain(`href="${BASE}comment-ca-marche/"`);
      expect(html).toContain(`href="${BASE}mentions-legales/"`);
      expect(readFileSync(join(dir, 'sitemap.xml'), 'utf8')).toContain(`${BASE}${s}/`);
      expect(readFileSync(join(dir, 'llms.txt'), 'utf8')).toContain(`${BASE}${s}/`);
    }
    expect(lire('mentions-legales')).toContain('[À compléter');
  });
});

describe('pages SEO', () => {
  test('14 pages', () => {
    expect(slugs).toHaveLength(14);
    expect(new Set(slugs).size).toBe(14);
    for (const s of ['robots.txt', 'sitemap.xml', 'llms.txt']) {
      expect(readFileSync(join(dir, s), 'utf8').length).toBeGreaterThan(50);
    }
    expect(readFileSync(join(dir, 'robots.txt'), 'utf8')).toContain(`Sitemap: ${BASE}sitemap.xml`);
  });

  test('JSON-LD valide avec les bons types', () => {
    for (const s of slugs) {
      const blocs = [...lire(s).matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)];
      const types = blocs.map((b) => JSON.parse(b[1] ?? '')['@type']);
      expect(types).toEqual(['ItemList', 'FAQPage', 'BreadcrumbList']);
    }
  });

  test('aucun script exécutable', () => {
    for (const s of slugs) {
      const html = lire(s);
      expect(html).not.toMatch(/<script[^>]*\ssrc=/i);
      const autres = [...html.matchAll(/<script([^>]*)>/gi)].filter(
        (m) => !(m[1] ?? '').includes('application/ld+json'),
      );
      expect(autres).toHaveLength(0);
      expect(html).not.toMatch(/\son[a-z]+=/i);
    }
  });

  test('liens du bouton valides, deux fois', () => {
    for (const s of slugs) {
      const liens = [...lire(s).matchAll(/class="btn" href="([^"]+)"/g)].map((m) =>
        (m[1] ?? '').replace(/&amp;/g, '&'),
      );
      expect(liens).toHaveLength(2);
      for (const l of liens) {
        const u = new URL(l);
        expect(`${u.origin}${u.pathname}`).toBe(BASE.slice(0, -1) + '/');
        const r = lireLien(u.search);
        expect(r.src?.startsWith('seo-')).toBe(true);
        expect(r.titre).not.toBeNull();
      }
    }
  });

  test('cartes, plateformes, mots interdits, méta', () => {
    for (const s of slugs) {
      const html = lire(s);
      const cartes = [...html.matchAll(/<article class="c">(.*?)<\/article>/g)].map(
        (m) => m[1] ?? '',
      );
      expect(cartes.length).toBeGreaterThan(0);
      expect(cartes.length).toBeLessThanOrEqual(8);
      const compte: Record<string, number> = {};
      for (const c of cartes) {
        const pf = /<p class="m">[^·]*· [^·]*· ([^·]*) ·/.exec(c)?.[1] ?? '';
        const premiere = pf.split(',')[0] ?? '';
        compte[premiere] = (compte[premiere] ?? 0) + 1;
      }
      for (const [pf, n] of Object.entries(compte)) {
        if (!pf.startsWith('Disponibilité')) expect(n).toBeLessThanOrEqual(5);
      }
      const texte = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, ' ');
      expect(texte).not.toMatch(/algorithme|\bAPI\b|\bADN\b|\bIA\b/i);
      expect(html.match(/<h1>/g)).toHaveLength(1);
      expect(html).toContain('<meta name="robots" content="index,follow">');
      expect(html).toContain(`<link rel="canonical" href="${BASE}${s}/">`);
      const meta = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '';
      expect(meta.length).toBeGreaterThan(20);
      expect(meta.length).toBeLessThan(155);
    }
  });
});
