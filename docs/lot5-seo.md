# Lot 5 : mise en ligne des pages et référencement

Les 14 pages, `robots.txt`, `sitemap.xml` et `llms.txt` sont produits par `npm run build` et `npm run build:preview` (dossier `app/scripts/seo/`). L'adresse de base vient de `FLAIR_SITE` (défaut : `https://binos243.github.io/flaire/preview/`). Le jour de la bascule, construire avec `FLAIR_SITE=https://binos243.github.io/flaire/`.

Aucun compte n'est créé par l'équipe : c'est Aubin qui fait les étapes ci-dessous, une fois les pages en ligne.

## Bing Webmaster Tools (couvre aussi une partie des moteurs d'IA)
1. Aller sur bing.com/webmasters et se connecter avec un compte Microsoft.
2. Choisir « Ajouter un site » puis saisir l'adresse du site (celle de `FLAIR_SITE`).
3. Choisir la vérification par balise ou par fichier, et transmettre le code à l'équipe : on l'ajoute au build.
4. Une fois le site vérifié : « Sitemaps » puis « Envoyer un sitemap » avec `<adresse>/sitemap.xml`.
5. Dans « Inspection d'URL », demander l'indexation des 14 pages (10 par jour au plus).

## Google Search Console
1. Aller sur search.google.com/search-console et se connecter.
2. « Ajouter une propriété », type « Préfixe d'URL », saisir l'adresse du site.
3. Vérifier la propriété (fichier HTML ou balise : transmettre le code à l'équipe).
4. Menu « Sitemaps » : saisir `sitemap.xml` puis « Envoyer ».
5. Menu « Inspection de l'URL » : coller chaque page, puis « Demander une indexation ».
6. Après quelques jours, menu « Résultats enrichis » : vérifier 0 erreur (FAQ, fil d'Ariane, liste).

## Remarques
- GitHub Pages sert `robots.txt` à la racine du domaine seulement : tant que le site est dans `/flaire/preview/`, les robots ne le lisent pas ; il compte à la bascule.
- Pas de clé IndexNow : le sitemap suffit pour démarrer.
- La bannière pub est un emplacement vide de 100 px, sans script, tant qu'Aubin n'a pas de compte de régie.
