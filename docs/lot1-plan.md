# Lot 1 : plan technique (architecte)

**Principe.** Le site en ligne (racine, `js/`) est figé. Le lot 1 vit uniquement dans `app/`, se voit dans `preview/`, et la bascule consistera à servir `app/` à la place de la racine. Aucune nouvelle dépendance npm : la CMP (celle de Google, fournie avec AdSense et certifiée) et le lecteur YouTube sont des balises chargées à la demande.

## 1. Où vit le code
- **M0** copie `js/*.js` (sauf `engine.js`, remplacé par `src/engine/engine.ts`, et `vendor/`, remplacé par le paquet npm) dans `app/src/legacy/`. `main.ts` n'importe plus que ces copies. La racine ne bouge plus, sauf pour un correctif urgent.
- **Contrôle de divergence.** `app/legacy-base.json` garde l'empreinte sha256 de chaque fichier `js/` au moment de la copie. `app/scripts/legacy-drift.mjs` (ajouté à `npm run check`) échoue dès qu'un fichier de la racine change. Le correctif doit alors être reporté dans `legacy/`, puis l'empreinte mise à jour dans le même commit. Les copies divergent librement ; la référence, elle, ne change jamais en silence.
- La référence du golden reste `js/engine.js` à la racine. À la bascule, on la déplace dans `app/tests/fixtures/` et on supprime `js/`.

## 2. Preact ou code existant
Règle : ce qui est **dans** les listes rendues par `render()` (chaînes HTML) reste dans le code existant. Ce qui est **fixe, superposé ou a son propre état** devient un îlot Preact, monté dans `#ilots` (hors de `$view`) ou dans un emplacement que le code existant laisse, et remonté par `afterRender()`. L'état de chaque îlot vit dans `src/ilots/store.ts`, jamais dans le composant, pour survivre aux re-rendus.

| Élément | Où | Pourquoi |
|---|---|---|
| Carte à un seul chiffre | Existant (`card`, `tile`, `dCard`, `lrow`, `predRing`) | Les cartes sont dans toutes les vues : les passer en Preact revient à réécrire tous les écrans (lot 3). |
| Badge « Valeur sûre » | Existant (`tagsFor`, filtre « hors abonnement » dans la rangée `sur`) | Il suffit de changer un texte et un filtre dans le code de la carte. |
| Explication « Valeur sûre » | Preact (`BulleValeurSure`) | C'est une bulle superposée, avec un état (chiffre personnel ou collectif, en chargement). |
| Fiche | Existant (`detail`) | 80 lignes liées au couple et aux explications, sans besoin d'état nouveau. |
| Bande-annonce dans la fiche | Preact (`BandeAnnonce`), dans `<div data-ilot="ba">` | Elle a un état (chargement, absente, lecture) ; l'iframe ne se charge qu'au toucher. |
| Noter : bouton fixe, séries de 10, récompense, quatre boutons | Preact (`NoterSerie`), la route `#noter` montant l'îlot | C'est un parcours nouveau, avec compteur et progression d'une série ; les quatre boutons appartiennent à la série. |
| Statut Déjà vu | Existant (`data-act="status" data-v="deja_vu"` sur cartes et fiche, `STATUTS` de `data.js`) et Preact dans Noter | On réutilise le mécanisme de statut qui existe déjà. |
| Onglet Ensemble | Existant (route `ensemble`, réutilise `rail`/`card` et la rangée « À regarder ensemble ») | Les données et le rendu existent déjà ; il manque seulement une route. |
| Bandeau d'installation | Preact (`BandeauInstall`, fixe), `installBanner()` retiré de Pour toi | Il est fixe et a sa propre logique (3ᵉ visite ou alertes activées, `beforeinstallprompt`). |
| Pub et CMP | Preact (`EmplacementPub lieu="recompense"`), plus un module `pub.ts` | La séquence est stricte : `pub_active`, puis consentement, puis AdSense. Elle ne se montre que sur l'écran de récompense. |

## 3. Serveur (dev-back, branche Supabase d'abord, puis revue `securite`)
- **`tmdb`** : récupérer le code déployé, le versionner dans `supabase/functions/tmdb/`, ajouter seulement `^/(movie|tv)/\d+/videos$` à la liste blanche. Ce changement ne fait qu'ajouter : le site en ligne n'est pas touché.
- **`deja_vu`** : aucune contrainte SQL sur `doc->>'statut'` ; les vues de mesure comptent `('vu','abandon')`, donc `deja_vu` n'est jamais compté comme une note. Les événements `deja_vu`, `bande_annonce`, `serie_notee`, `pub_*` sont déjà dans la liste blanche.
- **`reglages_app`** : déjà lisible par `anon` et `authenticated`. On ajoute `reglages()` dans `legacy/cloud.js`. On crée la RPC `valeur_sure_collectif()` (taux « aimé » des titres Valeur sûre notés, sans les comptes de test ni l'admin, avec `n`).

## 4. Moteur (agent `moteur`, intensité haute)
- Dans `engine.ts` : `target()` renvoie pour `deja_vu` un signal léger (y ≈ moyenne de la personne + petit bonus, w ≤ 0,3, valeur choisie par validation croisée parmi {0 ; 0,1 ; 0,2 ; 0,3}) et `isRated()` renvoie faux. Le titre n'entre donc ni dans le compteur, ni dans la justesse, ni dans Valeur sûre. `isOpen()` l'exclut déjà de Pour toi et de Noter.
- **Golden** : `engine-golden.json` doit rester identique à l'octet près (aucun scénario de `seed.js` n'a ce statut ; preuve : `git diff --exit-code` sur le fixture). S'il faut quand même le régénérer, c'est un commit séparé : la même branche est appliquée à `js/engine.js` dans une copie temporaire, et un script vérifie que seules les sections contenant un `deja_vu` changent. Les nouveaux cas vont dans `tests/engine-deja-vu.test.ts`.

## 5. Missions (M0 d'abord ; ensuite M1 à M5 en parallèle ; M6 à la fin)
| # | Agent | Fichiers | Fini quand | Test |
|---|---|---|---|---|
| M0 | dev-front | `app/src/legacy/`, `main.ts`, `legacy-drift.mjs`, `legacy-base.json`, `app/index.html` (`#ilots`), coquilles vides de `src/ilots/` dont `EmplacementPub` | La prévisualisation tourne à l'identique sur les copies | `npm run check` vert ; e2e `smoke` vert ; modifier un `js/` racine fait échouer `check` |
| M1 | dev-back | `supabase/functions/tmdb/`, migration `valeur_sure_collectif`, `supabase/tests/lot1.sql` | `videos` répond, les autres chemins sont toujours refusés | test SQL (A ne lit rien de B, comptes test exclus) ; appel avec session : `/movie/{id}/videos` 200, chemin hors liste 403 ; conseillers Supabase sans alerte |
| M2 | moteur | `src/engine/engine.ts`, `tests/engine-deja-vu.test.ts`, rapport de validation croisée | Poids choisi sur mesure (justesse non dégradée), sinon w = 0 | golden inchangé ; Déjà vu absent de `queue` et de `homeRows`, `isRated` faux, `ev.n` inchangé |
| M3 | dev-front | `legacy/app.js`, `legacy/data.js`, `app/index.html` (onglet) | Un chiffre par carte ; Valeur sûre ; Déjà vu sur cartes et fiche ; onglet Ensemble, couple en premier | e2e `lot1-cartes.spec.ts` : chaque `.card` contient un seul nombre ; un titre marqué Déjà vu n'apparaît plus dans Pour toi, Noter ni la recherche ; pas de titre hors abonnement dans la rangée `sur` |
| M4a | dev-front | `src/ilots/NoterSerie.tsx`, `store.ts` | Bouton fixe, série de 10, récompense (avec `EmplacementPub`), quatre boutons | e2e : un compte `@example.com` note 10 titres sans quitter l'écran et voit la récompense ; la série survit à une sauvegarde qui provoque un re-rendu |
| M4b | dev-front | `src/ilots/BandeAnnonce.tsx`, `BulleValeurSure.tsx`, `BandeauInstall.tsx` | Bande-annonce dans la langue du navigateur, sinon VO, sinon anglais ; bulle « X fois sur 10 » ; bandeau absent du 1ᵉʳ écran | vitest sur le choix de vidéo (fr, VO, en) ; e2e : la fiche d'un titre français ouvre la vidéo `fr` sur `youtube-nocookie.com` ; bandeau visible seulement à la 3ᵉ visite |
| M5 | dev-front | `src/ilots/EmplacementPub.tsx`, `src/pub.ts`, CSP de `app/index.html` et `public/_headers` | CMP, puis AdSense, seulement si `pub_active` est vrai et le consentement donné | e2e avec interception réseau : 0 requête Google pub si `pub_active` est faux, si le consentement est refusé, ou sur l'écran Noter |
| M6 | verificateur, testeur-parcours, analyste, securite | `preview/` (`npm run build:preview`) | Les 5 critères du lot 1 cochés sur la prévisualisation | rapport du vérificateur, captures 390 × 844, événements vus dans `evenements` |

## 6. Risques et parades
- **Les deux copies divergent** : `legacy-drift.mjs` bloque le commit.
- **Un re-rendu efface l'état d'un îlot** : état dans `store.ts` et remontage dans `afterRender()` ; testé dans M4a.
- **Le site en ligne et la prévisualisation partagent la base, et le même domaine (localStorage)** : un `deja_vu` est ignoré par l'ancien code (ni ouvert, ni noté) ; on le vérifie avec un compte de test sur le site en ligne. Les nouvelles clés locales portent le préfixe `flair2_`.
- **Le redéploiement de `tmdb` touche le site en ligne** : le changement ne fait qu'ajouter un chemin ; l'ancien parcours est rejoué juste après le déploiement.
- **AdSense refuse `github.io`** : `pub_active` reste faux jusqu'au domaine d'Aubin (règle 7). L'emplacement est testé avec une fausse annonce en mode dev.
- **Déjà vu dégrade les prédictions** : décision prise par validation croisée ; repli à w = 0.
- **Bascule** : servir le build de `app/` à la racine (Cloudflare Pages sur le domaine), garder GitHub Pages 2 semaines, puis supprimer `js/` et `legacy-base.json`.

## 7. Contrat entre l'ancien code et les îlots (directeur, à respecter par M3, M4a, M4b, M5)

**M3 expose `window.Flair.actions`** (dans `app/src/legacy/app.js`, qui garde ses fonctions internes `rate`, `persist`, `ev`, `origine`) :

| Fonction | Rôle |
|---|---|
| `fileNoter(n)` → `Titre[]` | Les n prochains titres à noter (même source que la file Noter actuelle, `D.claude.toRate`/`E.queue`), sans Déjà vu, vus, refusés ni passés, et respectant l'époque choisie |
| `noter(id, etoiles, origine)` → `Promise` | Même chemin que l'actuel `rate` : prévision figée, `doc.origine`, événement `note` |
| `marquer(id, statut, origine)` → `Promise` | `statut` ∈ `deja_vu`, `passe`, `a_voir` ; événement `deja_vu` ou `envie` |
| `annuler(id, avant)` → `Promise` | Remet le titre dans l'état `avant` (copie prise avant l'action), pour « Annuler » pendant 5 s |
| `resume()` → `{ notes, fiabilite, traits }` | Nombre de notes, fiabilité du profil (0 à 1, la jauge actuelle), 3 traits forts (libellé et poids), pour le compteur de Noter et l'écran de récompense (« Tes goûts ont bougé », comparaison avant et après la série) |
| `valeurSurePerso()` → `{ v, n }` | Part des titres « Valeur sûre » (`prev.sure`) notés et aimés, sur les titres de la personne ; `n` prédictions vérifiées |
| `ouvrir(id)` | Ouvre la fiche d'un titre |
| `rendre()` | Redessine l'écran courant |

**Emplacements laissés par M3 dans le HTML** (montés par `Flair.ilots.monter(racine)` dans `afterRender`) :
- fiche : `<div data-ilot="ba" data-media="movie|tv" data-tmdb="70523" data-titre="…" data-langue-originale="de">` ;
- route `#noter` : `<div data-ilot="noter"></div>` à la place de l'ancien écran Noter ;
- badge « Valeur sûre » : un toucher appelle `Flair.ilots.ouvrirValeurSure(id, ecran)`.

**Règles d'affichage du chiffre Valeur sûre (bulle, M4b)** : chiffre personnel si `valeurSurePerso().n ≥ 10` ; sinon chiffre des testeurs par la RPC `valeur_sure_collectif()` seulement si `n ≥ 30` et `personnes ≥ 5` ; sinon la phrase sans chiffre. Événement `explication_ouverte` avec `ecran` et `source_chiffre` (`perso`, `collectif`, `aucun`).

**Statut `deja_vu`** : M3 l'ajoute à `STATUTS` (`legacy/data.js`) ; il n'est jamais compté comme une note (le moteur le gère déjà : `isRated` faux, exclu des rangées et de la file).

**Les 8 points gênants du test des maquettes** (`docs/lot1-test-maquettes.md`) sont à corriger dans le code : plateforme visible sur les cartes de Pour toi (logo ou nom court), badge Valeur sûre avec « i » et zone de 44 px, rangée libellée « ta note prévue », œil Déjà vu de 44 px, code d'invitation affiché après « Inviter », Déjà vu et Pas vu bien distincts dans Noter avec des sous-titres lisibles, « Tes goûts ont bougé » au lieu de « ADN » sur la récompense avec une légende, et le cas « lecteur bloqué » de la bande-annonce avec le lien « Voir sur YouTube ».
