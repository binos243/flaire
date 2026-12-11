# Flair web : contrat de la version TMDB

On part de l'appli Flair existante, qui tourne dans Claude. Dans ce dossier :

- `index.html` et `js/app.js` : l'interface ;
- `js/engine.js` : le moteur ;
- `js/seed.js` : les 84 titres de départ ;
- `js/traits.js` : NOUVEAU, déduit les 13 traits à partir des données TMDB ;
- `js/data.js` : l'ancienne couche, basée sur Claude, à remplacer.

La version web est un **site statique** hébergé sur GitHub Pages (`https://binos243.github.io/flair/`) et ouvert dans Chrome, sur téléphone et sur ordinateur. Elle ne passe plus par Claude : il n'y a ni `window.claude`, ni `sample`, ni `db`.

Les données viennent de **l'API TMDB v3**, appelée depuis le navigateur (TMDB accepte le CORS). Le jeton est collé par l'utilisateur et gardé dans `localStorage`. La persistance passe par `localStorage`, avec export et import JSON.

Ordre de chargement des scripts :

1. `js/seed.js`
2. `js/engine.js`
3. `js/traits.js`
4. `js/tmdb.js`
5. `js/data.js`
6. `js/app.js`

Tout le texte de l'interface est en français. Aucune clé n'est écrite dans le code.

## TMDB : rappel de l'API

- **Base** : `https://api.themoviedb.org/3`
- **Authentification** :
  - jeton v4 « lecture » (commence par `eyJ`) → en-tête `Authorization: Bearer <jeton>` ;
  - clé v3 (32 caractères hexadécimaux) → paramètre `api_key=<clé>`.

  Gérer les deux. Toujours ajouter `language=fr-FR`.
- **Vérifier le jeton** : `GET /configuration`. Un 401 donne le code d'erreur `bad_token`.
- **Recherche** :
  - `/search/multi?query=` : ne garder que `media_type` `movie` ou `tv` ;
  - `/search/movie?query=&year=` ;
  - `/search/tv?query=&first_air_date_year=`.
- **Détails** : `/movie/{id}` ou `/tv/{id}`, avec `?append_to_response=keywords,watch/providers,credits`.
  - Mots-clés : `keywords.keywords[]` pour un film, `keywords.results[]` pour une série.
  - Plateformes : `["watch/providers"].results.FR` donne `flatrate[]`, `free[]`, `ads[]`, `rent[]`, `buy[]` et `link`.
  - Champs utiles d'un film : `runtime`, `release_date`, `genres[]`, `overview`, `original_title`, `title`, `poster_path`, `production_countries`.
  - Champs utiles d'une série : `episode_run_time[]`, `number_of_seasons`, `number_of_episodes`, `status`, `created_by[]`, `first_air_date`, `name`, `original_name`, `origin_country[]`, `last_episode_to_air`.
  - `status` d'une série : « Ended » → `terminee`, « Canceled » → `annulee`, sinon `en_cours`.
- **Recommandations** : `/movie/{id}/recommendations` ou `/tv/{id}/recommendations` (page 1).
- **Découverte** : `/discover/movie` et `/discover/tv`. Paramètres utiles :
  - `with_keywords=ID1|ID2`
  - `with_genres`
  - `without_genres=99,10763,10764,10766,10767` pour les séries, `99,10770` pour les films
  - `watch_region=FR`
  - `with_watch_monetization_types=flatrate`
  - `with_watch_providers=8|119|...`
  - `sort_by=vote_average.desc` ou `popularity.desc`
  - `vote_count.gte=150`
  - `first_air_date.gte` et `primary_release_date.gte`
- **Identifiants de mots-clés** : `/search/keyword?query=time loop`. Mettre le résultat en cache.
- **Tendances** : `/trending/all/week`.
- **Plateformes de France** : `/watch/providers/movie?watch_region=FR` et `/watch/providers/tv?watch_region=FR`.
- **Images** : `https://image.tmdb.org/t/p/w342{poster_path}`, ou `w185` pour les vignettes. Les images distantes sont autorisées sur le web.
- **Limites** : environ 40 requêtes par seconde. Concurrence de 4 au plus. Sur un 429, attendre 1,5 s puis réessayer, 3 fois au plus.
- **Attribution obligatoire**, en pied de page de Profil et sur l'écran d'accueil du jeton : « Ce produit utilise l'API TMDB mais n'est ni approuvé ni certifié par TMDB. » Mettre un lien vers `https://www.themoviedb.org`, et ajouter « Disponibilités : JustWatch » avec un lien vers `https://www.justwatch.com/fr`.

## Correspondance des plateformes

`Flair.PLATFORMS` reste la même :

```
Netflix, Prime Video, Disney+, Apple TV+, Canal+, HBO Max, Paramount+, France.tv, Arte, TF1+, M6+, Crunchyroll
```

On fait correspondre les `provider_name` TMDB par motif insensible à la casse :

| Motif | Plateforme |
|---|---|
| `netflix` (sauf « with ads », qu'on regroupe aussi sous Netflix) | Netflix |
| `amazon prime video` ou `prime video` | Prime Video |
| `disney` | Disney+ |
| `apple tv` | Apple TV+ |
| `canal` | Canal+ |
| `^max$`, `hbo max` | HBO Max |
| `paramount` | Paramount+ |
| `france\.tv` ou `france tv` | France.tv |
| `arte` | Arte |
| `tf1` | TF1+ |
| `m6` | M6+ |
| `crunchyroll` | Crunchyroll |

On garde aussi les noms bruts dans `t.fournisseurs`. Sources : `flatrate`, puis `free` et `ads`.

## Objet Titre (ajouts à ARCHITECTURE.md de l'appli Claude)

Le titre garde tous les champs existants : `id`, `titre`, `original`, `annee`, `type`, `pays`, `genres`, `tags`, `createurs`, `acteurs`, `saisons`, `episodes`, `duree`, `statut_prod`, `resume`, `plateformes`, `notoriete`, `t`, `statut`, `note`, `etoiles`, `raisons`, `prev`, `aNoter`, `source`, `ajoute`, `maj`. S'y ajoutent :

```js
{
  tmdb: { id: 70523, media: "tv" | "movie" },
  poster: "https://image.tmdb.org/t/p/w342/xxx.jpg" | null,
  kw: ["time travel", ...],        // mots-clés TMDB (anglais), 30 au maximum
  genreIds: [18, 9648],
  sortie: "2017-12-01",            // date de sortie ou de première diffusion
  lien: "https://www.themoviedb.org/tv/70523/watch?locale=FR",   // page « où regarder », fournie par JustWatch
  fournisseurs: ["Netflix", ...],  // noms bruts des plateformes TMDB en abonnement, gratuites ou avec pub en France
  cf: 0..1,                        // signal collectif : part des recommandations TMDB venant de titres que tu as adorés
  vote: 7.9, votes: 12000          // note publique TMDB : AFFICHÉE seulement, jamais utilisée pour classer
}
```

- `id` d'un titre venant de TMDB : `slug(original) + "-" + annee`, comme dans l'appli Claude, pour que les doublons avec SEED se détectent par titre et année.
- Pour un titre de SEED, on garde son `id` et ses traits `t` faits main. On y ajoute `tmdb`, `poster`, `kw`, `genreIds`, `sortie`, `lien`, `fournisseurs`, `plateformes`, `duree`, `saisons`, `episodes`, `statut_prod`, `resume`, `createurs` et `acteurs`.
- Pour un titre nouveau, `t = Flair.traits.infer({type, genreIds, kw, statut_prod, saisons, episodes, duree})`. `notoriete` vaut 3 si `votes > 5000`, 2 si `votes > 800`, 1 si `votes > 100`, 0 sinon.

## API de `Flair.tmdb` (fichier `js/tmdb.js`)

```js
Flair.tmdb = {
  setToken(token),          // mémorise le jeton pour cette session
  hasToken(),
  check(),                  // Promise<true> ou rejet {code: "bad_token" | "network"}
  get(path, params),        // Promise<json> : authentification, langue fr-FR, file de 4 requêtes, nouvel essai sur 429
  search(query),            // Promise<Titre léger[]> via search/multi ; sans traits ; avec poster, tmdb, annee, type, titre, original, resume
  details(media, id),       // Promise<Titre complet> normalisé, avec t = traits.infer(...)
  recommendations(media, id),   // Promise<[{media, id, titre, annee, poster, votes, genreIds}]>
  discover(media, params),      // Promise<même forme>
  keywordIds(names),            // Promise<ids[]>, en cache dans localStorage "flair:v1:kwids"
  trending(),                   // Promise<même forme>
  posterUrl(path, size)
}
```

## API de `Flair.data` (fichier `js/data.js`, réécrit)

On garde **la même forme** que l'appli Claude, pour que `app.js` change peu.

```js
Flair.data = {
  state: {
    dbState: "off",                      // toujours local sur le web
    sampleState: "loading" | "on" | "off" | "error",   // "on" = jeton TMDB valide ; "off" = pas de jeton
    titles, settings: { plateformes: [], strict: true, token: "" },
    busy: null | { kind: "discover" | "identify" | "toRate" | "link", since, done, total },
    link: { done, total, errors }        // liaison des 84 titres de SEED à TMDB
  },
  init(onChange),
  setToken(token),                       // Promise : check puis enregistrement, puis lance linkSeed()
  linkSeed(),                            // relie chaque titre de SEED sans tmdb, via search/{movie|tv} sur l'original et l'année ±1, puis details ; progression dans busy et link
  saveTitle, patchTitle, removeTitle, saveSettings, findKnown, searchLocal,   // comme avant
  claude: {                              // le nom est gardé pour la compatibilité ; la source est TMDB
    discover({ n = 40, type, focus }),   // détail ci-dessous
    search(query),                       // NOUVEAU : Promise<Titre léger[]> TMDB, au plus 8, en marquant ceux déjà connus
    identify(queryOrLight),              // une chaîne → premier résultat de search ; un Titre léger → details ; Promise<Titre complet NON enregistré>, ou le titre connu s'il existe
    toRate(n = 12),                      // titres très vus (trending et populaires très notés), inconnus ; details ; enregistrés en candidat avec aNoter: true
    cancel()
  },
  exportJSON(), importJSON(str),         // importJSON accepte aussi l'export de l'appli Claude ({app: "flair", titres: [...]})
  download(filename, text)               // Blob + <a download> (autorisé sur le web)
}
```

### `discover` : génération de candidats à deux étages (comme YouTube et Netflix)

1. **Sources.** Prendre les 20 titres les plus aimés qui ont un `tmdb`, avec `note >= 8` ou `etoiles == 4`, les plus récents en tête. Appeler `recommendations` sur chacun.
   - Le score collectif d'un candidat c est `cf_raw(c) = Σ (y_source - 6)`, sommé sur les sources qui le recommandent.
   - On normalise ensuite par le maximum pour obtenir `cf` entre 0 et 1.
2. **Mécaniques.** Pour chaque moteur, appeler `discover` sur film et série avec `with_keywords` (identifiants obtenus par `keywordIds`), `vote_count.gte=150` et `sort_by=vote_average.desc` :
   - énigme : `time loop|time travel|parallel world|survival game|mystery box|conspiracy` ;
   - ruse : `con artist|heist|genius|chess|manipulation` ;
   - emprise : `stalker|obsession|home invasion|gaslighting|toxic relationship` ;
   - surnaturel : `teenage girl|telekinesis|mass hysteria`.

   Si `focus` est donné, ne garder que ce moteur. Il y a aussi `comedie`, qui passe par `with_genres=35` et `without_keywords` sur satire/parody, et `nouveau`, qui passe par `first_air_date.gte` / `primary_release_date.gte` à 120 jours, sur les plateformes FR en abonnement.
3. **Nouveautés.** `discover` sur la période des 120 derniers jours, `watch_region=FR`, `with_watch_monetization_types=flatrate`, `sort_by=popularity.desc`, films et séries.
4. **Tri des candidats.** Fusionner, retirer ce qui est connu (`findKnown`) ou exclu (`traits.excluded`), puis trier par `cf_raw` puis par votes. Prendre les n premiers et appeler `details` sur chacun (concurrence de 4). Les enregistrer en `candidat`, avec `source: "tmdb"` et `cf`.
5. Respecter `type` (film ou série) s'il est donné. Mettre à jour `busy.done` et `busy.total` pour la barre de progression.

### Persistance

- `localStorage` :
  - `flair:v1:titres` : objet id → document, uniquement les titres modifiés ou ajoutés (fusion SEED + documents, comme avant) ;
  - `flair:v1:reglages` : y compris le jeton ;
  - `flair:v1:kwids` : identifiants de mots-clés.
- Tout passe par des try/catch.
- Si le quota est plein, avertir dans `state.error`. On ne stocke que les champs utiles.

## Interface (`index.html`, `js/app.js`) : changements

- **Accueil sans jeton.** Écran « Connecter TMDB » :
  - 3 étapes : créer un compte TMDB, demander une clé API (usage personnel), copier le « Jeton d'accès en lecture » ;
  - un champ mot de passe, puis le bouton « Connecter » ;
  - l'attribution TMDB et JustWatch.

  Une fois connecté, lancer la liaison des 84 titres, avec une barre de progression « Je relie ta base à TMDB : 34 / 84 ».
- **Vraies affiches** : `<img loading="lazy" src=poster>`, en gardant l'affiche générée en secours si `poster` manque ou si l'image ne charge pas (`onerror` → remplacer par le SVG).
- **Pour toi** :
  - le champ libre « Envie du moment » disparaît, remplacé par des pastilles de focus : Tout, Énigme, Ruse, Emprise, Comédie chaleureuse, Surnaturel, Nouveautés ;
  - un bouton « Trouver de nouveaux titres » appelle `discover` ;
  - une barre de progression affiche done / total ;
  - la nouvelle rangée « Nouveautés pour toi » est fournie par `engine.rows`.
- **Fiche** :
  - de vraies plateformes, venant de JustWatch : pastilles « Netflix », etc. ; la mention « à vérifier » disparaît ;
  - un lien « Où regarder » vers `t.lien` ;
  - « Note publique TMDB 7,9 (12 000 votes), affichée pour info : Flair ne s'en sert pas pour classer » ;
  - les mots-clés TMDB, 8 au maximum.
- **Chercher** : résultats locaux, puis « Chercher sur TMDB ». La liste de résultats TMDB affiche affiches et années. Un clic appelle `identify(light)`, puis affiche le panneau de prédiction.
- **Profil** :
  - champ du jeton (masqué, avec bouton « Changer ») ;
  - état de la liaison ;
  - le bouton « Relier à nouveau » ;
  - l'attribution.
- **PWA** :
  - fichier `manifest.webmanifest` (`name` Flair, `short_name` Flair, `start_url` `./`, `display` standalone, `background_color` et `theme_color` aux couleurs du thème) ;
  - icônes PNG `icons/icon-192.png`, `icons/icon-512.png` et `icons/maskable-512.png`, générées par script et dessinées dans le style de la marque ;
  - `<link rel="manifest">`, `<meta name="theme-color">` et `apple-touch-icon`.
  - Pas de service worker.
- Les textes qui citent Claude sont remplacés : « Claude cherche… » devient « Je cherche sur TMDB… ».
- Toujours mobile d'abord, sans débordement à 360 px. Échapper toutes les valeurs. Un lien n'est accepté que s'il commence par `https://`.
