export const ROBOTS = [
  'GPTBot',
  'ClaudeBot',
  'Claude-SearchBot',
  'PerplexityBot',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'OAI-SearchBot',
  'bingbot',
  'Googlebot',
];

export function robots(base) {
  const blocs = ROBOTS.map((r) => `User-agent: ${r}\nAllow: /`).join('\n\n');
  return `${blocs}\n\nUser-agent: *\nAllow: /\n\nSitemap: ${base}sitemap.xml\n`;
}

export function sitemap(base, pages, date) {
  const urls = pages
    .map((p) => `  <url><loc>${base}${p.slug}/</loc><lastmod>${date}</lastmod></url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function llms(base, pages, infos = []) {
  const liste = pages.map((p) => `- [${p.h1}](${base}${p.slug}/) : ${p.meta}`).join('\n');
  const liste2 = infos.map((p) => `- [${p.h1}](${base}${p.slug}/) : ${p.meta}`).join('\n');
  return `# Seriiz

> Seriiz prédit la note que tu donnerais à un film ou une série avant que tu le regardes.
Il explique pourquoi, en « X fois sur 10 », sans jargon.
Il dit aussi où voir chaque titre, toutes plateformes confondues.
Les affiches et les données viennent de TMDB ; Seriiz n'est ni approuvé ni certifié par TMDB.
Chaque page ci-dessous est un classement expliqué, en français.

## Pages

${liste}
${liste2 ? `\n## Informations\n\n${liste2}\n` : ''}`;
}
