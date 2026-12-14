// HTML pur, sans aucun script exécutable. Le JSON-LD est un bloc de données.
const ech = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const SRC_MAX = 32;

const SRC_COURTS = {
  'series-comme-the-night-manager': 'seo-series-night-manager',
  'series-courtes-histoire-bouclee': 'seo-series-bouclees',
  'quoi-regarder-ce-soir-sans-prise-de-tete': 'seo-ce-soir-sans-prise',
};

export function srcDe(slug) {
  // lireLien refuse plus de 32 caractères : alias explicite pour les slugs trop longs.
  const s = SRC_COURTS[slug] ?? `seo-${slug}`;
  if (s.length > SRC_MAX) throw new Error(`src trop long : ${s}`);
  return s;
}

export function lienBouton(base, page) {
  const v = page.vedette;
  return `${base}?src=${srcDe(page.slug)}&titre=${v.media}-${v.id}`;
}

const CSS = `*{box-sizing:border-box}body{margin:0;background:#0e0e12;color:#f2f2f5;font:16px/1.5 Manrope,system-ui,sans-serif}
.w{max-width:430px;margin:0 auto;padding:0 16px 32px}a{color:inherit}
header{height:56px;display:flex;align-items:center;justify-content:space-between}
.logo{font:800 24px 'Big Shoulders Display',sans-serif;color:#ff4f5e;text-decoration:none}
header a{display:inline-flex;align-items:center;min-height:44px}header a:last-child{font-size:14px;color:#c9c9d1}
h1{font:800 32px/1.1 'Big Shoulders Display',sans-serif;margin:12px 0}
.btn{display:flex;align-items:center;justify-content:center;height:52px;border-radius:12px;background:#ff4f5e;color:#fff;font-weight:700;text-decoration:none;margin:16px 0 4px}
.sous{font-size:13px;color:#a8a8b3;text-align:center;margin:0 0 16px}
.c{display:flex;gap:12px;margin:16px 0}.c img{width:96px;height:144px;border-radius:8px;background:#1b1b22;flex:none;object-fit:cover}
.c h2{font:700 18px/1.2 Manrope,sans-serif;margin:0 0 2px}.m{font-size:13px;color:#a8a8b3;margin:0 0 6px}.c p{margin:0 0 6px;font-size:14px}
details{border-top:1px solid #2a2a33;padding:10px 0}summary{font-weight:700;cursor:pointer;min-height:44px;display:flex;align-items:center}
footer{font-size:13px;color:#a8a8b3;border-top:1px solid #2a2a33;margin-top:24px;padding-top:16px}footer a{display:inline-flex;align-items:center;min-height:44px;margin-right:12px}`;

const CSS_STATIQUE = `.etapes{list-style:none;padding:0;margin:16px 0}.etapes h2,main>h2,main>section h2{font:700 18px/1.2 Manrope,sans-serif;margin:16px 0 4px}main>h2{margin-top:24px}.todo{color:#ffb84f}`;

function carteHtml(c) {
  const img = c.poster
    ? `<img src="https://image.tmdb.org/t/p/w185${ech(c.poster)}" width="96" height="144" loading="lazy" alt="Affiche de ${ech(c.titre)}">`
    : '<img width="96" height="144" alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">';
  const pf = c.plateformes.length ? ` · ${ech(c.plateformes.join(', '))}` : '';
  return `<article class="c">${img}<div><h2>${ech(c.titre)}</h2><p class="m">${c.annee} · ${c.type}${pf} · Public ${c.vote}/10</p><p>${ech(c.pourquoi)}</p></div></article>`;
}

export function rendrePage(page, base) {
  const url = `${base}${page.slug}/`;
  if (page.corps) return rendrePageStatique(page, base, url);
  const lien = lienBouton(base, page);
  const bouton = `<a class="btn" href="${ech(lien)}">Dis-moi ce que tu aimerais voir</a><p class="sous">2 minutes, sans compte.</p>`;
  // Aucun emplacement de publicité tant que la pub est éteinte.
  const cartes = page.cartes.map(carteHtml).join('\n');
  const faq = page.faq
    .map(([q, r]) => `<details><summary>${ech(q)}</summary><p>${ech(r)}</p></details>`)
    .join('\n');
  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: page.h1,
      itemListElement: page.cartes.map((c, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: c.titre,
        description: c.pourquoi,
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: page.faq.map(([q, r]) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: r },
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Seriiz', item: base },
        { '@type': 'ListItem', position: 2, name: page.h1, item: url },
      ],
    },
  ]
    .map((o) => `<script type="application/ld+json">${json(o)}</script>`)
    .join('\n');
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${ech(page.h1)} | Seriiz</title>
<meta name="description" content="${ech(page.meta)}">
<meta name="robots" content="index,follow">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0e0e12">
<link rel="canonical" href="${ech(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Seriiz">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${ech(page.h1)}">
<meta property="og:description" content="${ech(page.meta)}">
<meta property="og:url" content="${ech(url)}">
<meta property="og:image" content="${ech(base)}og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800;900&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>${CSS}</style>
${ld}
</head>
<body>
<div class="w">
<header><a class="logo" href="${ech(base)}">Seriiz</a><a href="${ech(base)}comment-ca-marche/">Comment ça marche</a></header>
<main>
<h1>${ech(page.h1)}</h1>
<p>${ech(page.intro)}</p>
${bouton}
${cartes}
${bouton}
<section><h2>Questions fréquentes</h2>
${faq}
</section>
</main>
<footer><p>Les affiches et les données viennent de TMDB. Seriiz n'est ni approuvé ni certifié par TMDB.</p><a href="${ech(base)}comment-ca-marche/">Comment ça marche</a><a href="${ech(base)}mentions-legales/">Mentions légales</a><a href="${ech(base)}confidentialite/">Confidentialité</a></footer>
</div>
</body>
</html>
`;
}

function rendrePageStatique(page, base, url) {
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Seriiz', item: base },
      { '@type': 'ListItem', position: 2, name: page.h1, item: url },
    ],
  };
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${ech(page.h1)} | Seriiz</title>
<meta name="description" content="${ech(page.meta)}">
<meta name="robots" content="index,follow">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0e0e12">
<link rel="canonical" href="${ech(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Seriiz">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${ech(page.h1)}">
<meta property="og:description" content="${ech(page.meta)}">
<meta property="og:url" content="${ech(url)}">
<meta property="og:image" content="${ech(base)}og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800;900&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>${CSS}${CSS_STATIQUE}</style>
<script type="application/ld+json">${json(ld)}</script>
</head>
<body>
<div class="w">
<header><a class="logo" href="${ech(base)}">Seriiz</a><a href="${ech(base)}comment-ca-marche/">Comment ça marche</a></header>
<main>
<h1>${ech(page.h1)}</h1>
<p>${ech(page.intro)}</p>
${page.corps}
</main>
<footer><p>Les affiches et les données viennent de TMDB. Seriiz n'est ni approuvé ni certifié par TMDB.</p><a href="${ech(base)}comment-ca-marche/">Comment ça marche</a><a href="${ech(base)}mentions-legales/">Mentions légales</a><a href="${ech(base)}confidentialite/">Confidentialité</a></footer>
</div>
</body>
</html>
`;
}
