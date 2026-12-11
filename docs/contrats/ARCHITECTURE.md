# Flair : contrat d'architecture

Flair est une appli personnelle de recommandation de films et séries, dans le style de Taste.io (sombre, affiches, note prévue sur chaque titre). Elle est plus poussée : un moteur entraîné sur les notes d'un seul utilisateur (Aubin, France), qui explique ses choix, le lien entre plateformes, et l'apprentissage actif.

Tous les textes de l'interface sont en français.

## Contraintes d'exécution

La page est publiée comme artefact Claude multi-fichiers. Elle tourne dans une iframe sandbox avec une CSP stricte :

- `fetch` vers d'autres hôtes est bloqué. Aucune API externe.
- Les images distantes ne se chargent pas. Les affiches sont générées (SVG ou CSS), déterministes par `id`.
- Scripts et feuilles de style : inline, nos propres fichiers, ou `cdnjs.cloudflare.com`, `cdn.jsdelivr.net/npm/`, `unpkg.com`. Polices : `fonts.googleapis.com` et `fonts.gstatic.com`.
- `alert`, `confirm` et `prompt` sont refusés : construire des dialogues dans la page. `window.open` échoue : utiliser `<a href target=_blank rel=noopener>`.
- Capacités, via `await window.claude.use(name)`. Le résultat vaut `null` si indisponible ; le résultat arrive plus tard, jamais pendant le premier passage du script.
  - `db` : base persistante.
  - `sample` : demander à Claude.
  - `downloads` : `save({filename, data})`.
  - Il est possible que `window.claude` n'existe pas (test local) : tout doit marcher sans, en mode local.
- Toute valeur venant de la base ou de Claude est du texte, jamais du HTML. Échapper `& < > " '` avant de l'insérer dans une chaîne HTML. Un lien n'est accepté que s'il commence par `https://`.
- JS : ES2018 simple, sans module ni bundler. Scripts classiques, chargés dans cet ordre en fin de `<body>` :
  1. `js/seed.js`
  2. `js/engine.js`
  3. `js/data.js`
  4. `js/app.js`

  Le namespace global est `window.Flair`. Chaque fichier est enveloppé dans une IIFE en `'use strict'`.

## Fichiers

| Fichier | Propriétaire | Rôle |
|---|---|---|
| `js/seed.js` | fait | `Flair.SEED` (84 titres de départ, dont 81 notés) et `Flair.PROFILE_TEXT` |
| `js/engine.js` | fait | `Flair.engine` : modèle, prédictions, classements, profil. Fonctions pures, à lire avant de coder |
| `js/data.js` | agent DATA | `Flair.data` : persistance (db ou localStorage), fusion avec SEED, appels à Claude, import et export |
| `test/mock.js` | agent DATA | faux `window.claude` (db en mémoire avec onSnapshot, sample avec réponses JSON réalistes, downloads) pour Playwright |
| `index.html` | agent UI | coquille, CSS complet, structure |
| `js/app.js` | agent UI | état, routage par hash, rendu de tous les écrans, événements |

## Objet Titre (forme canonique)

```js
{
  id: "dark-2017",               // slug(original || titre) + "-" + annee ; slug = engine.norm(x).replace(/ /g,"-").slice(0,60)
  titre: "Dark", original: "Dark", annee: 2017, type: "serie" | "film",
  pays: "Allemagne", genres: ["science-fiction"], tags: ["voyage dans le temps"],  // tags = 3 à 5 mots-clés en français, minuscules
  createurs: "Baran bo Odar, Jantje Friese", acteurs: ["Louis Hofmann"],
  saisons: 3, episodes: 26, duree: 55,          // duree en minutes : film entier, ou un épisode
  statut_prod: "terminee" | "en_cours" | "annulee" | null,
  resume: "Deux phrases sans rien dévoiler de la fin.",
  pitch: "Une phrase : pourquoi pour Aubin, en citant un titre qu'il a aimé.",
  plateformes: ["Netflix"],                     // abonnements en France, connaissance de Claude : « probable, à vérifier »
  plateforme_origine: "Netflix" | null,         // production originale : sûr
  notoriete: 0..3,                              // 3 = très connu, il l'a sans doute vu
  t: { eni, ruse, emp, com, ado, act, sat, proc, lent, tot, ryt, real, fin },   // entiers de 0 à 3, voir engine.TRAITS
  // état propre à l'utilisateur
  statut: "vu" | "abandon" | "a_voir" | "refuse" | "passe" | "candidat" | "retire",
  note: 1..10 | null, etoiles: 1..4 | null,     // etoiles : 4 adoré, 3 bien, 2 bof, 1 rejeté. Note sur 10 facultative (plus fine)
  raisons: ["trop long"],                       // valeurs de engine.REASONS
  prev: { m, sd, at } | undefined,              // prédiction figée AVANT la note : sert au test honnête engine.honesty
  aNoter: true | undefined,                     // proposé dans la file « Noter »
  source: "seed" | "claude" | "recherche" | "import",
  ajoute: ms, maj: ms
}
```

`statut` :

- `candidat` : proposé, aucune action.
- `passe` : « pas vu », retiré de la file Noter.
- `refuse` : « pas pour moi ».
- `retire` : pierre tombale, masqué partout.

## API de `Flair.engine` (existe, ne pas modifier)

| Fonction | Rôle |
|---|---|
| `train(titles, alpha)` | renvoie `model` |
| `evaluate(titles)` | renvoie `{n, alpha, acc, accBase, mae, maeBase, cls, clsBase, details[]}`. Leave-one-out, environ 50 ms. Utiliser `alpha` pour `train` |
| `predict(model, t)` | renvoie `p` (détail ci-dessous) |
| `explain(p, t)` | phrase courte |
| `rows(model, titles, {type, platforms, seed})` | lignes de l'accueil : `[{id, titre, sous, items:[{t, p, slot?}]}]`. `slot === 'pari'` signale un titre d'exploration |
| `rank(model, titles, {n, explore, strict})` | classement diversifié |
| `queue(model, titles, n)` | candidats dont la note apprendrait le plus au modèle (apprentissage actif) |
| `planner(model, titles, mesPlateformes)` | `[{plateforme, n, heures, valeur, abonne, titres:[{t,p}]}]` : abonnement du mois |
| `weights(model)` | `[{k, label, mean, lo, hi, prior}]` : ADN du goût, avec intervalle à 95 % |
| `traitStats(titles)` | `[{label, k, kind, n, love, bad}]`, la dernière ligne vaut pour l'ensemble |
| `honesty(titles)` | `{n, mae, acc, pairs:[{titre, prevu, reel}]}` : prévisions faites avant de voir, comparées aux notes |
| `snapshot(p)` | `{m, sd, at}`, à stocker dans `t.prev` au moment où l'on note un titre qui n'en a pas |
| `applyReasons(t, raisons)` | nouveaux traits `t.t` corrigés par les raisons |
| `REASONS` | liste des raisons |
| `noteFromStars`, `starsFromNote`, `classLabel` | conversions entre note et étoiles |
| `TRAITS` | `[{k, label, court, kind, desc}]`, `kind` vaut `moteur`, `tueur` ou `modif` |
| `CLASSES` | libellés des classes |
| `LOVE`, `LIKE` | seuils (7,75 et 5,5) |
| `norm(s)` | normalisation |
| `isRated(t)` | le titre est-il noté |
| `hours(t)` | durée de visionnage en heures |

Détail de `p` :

```js
{
  m, sd, pLove, pHate, stars, classe, conf: "haute" | "moyenne" | "faible",
  cap, trap, motor,
  contrib: [{k, label, v, present}],
  near: [{id, titre, y, sim}],
  flags: [{k, txt}]
}
```

## API de `Flair.data` (à écrire par l'agent DATA)

```js
Flair.data = {
  state: {
    dbState: "loading" | "on" | "off",
    sampleState: "loading" | "on" | "off",
    titles: [],                  // Titre[] fusionnés, sans les "retire"
    settings: { plateformes: [], strict: true },
    busy: null | { kind: "discover" | "identify" | "toRate", since: ms }
  },
  init(onChange),                // onChange(state) à chaque changement des titres, des réglages, de busy ou de l'état db/sample
  saveTitle(t),                  // Promise : écrit le document complet (maj = now)
  patchTitle(id, patch),         // Promise : fusion du patch avec le titre courant, venant de SEED ou de la base, puis écriture complète
  removeTitle(id),               // Promise : pierre tombale {id, statut: "retire", maj}
  saveSettings(patch),           // Promise
  findKnown(title),              // Titre connu équivalent (même titre ou original normalisé, année ±1) ou null
  searchLocal(q),                // Titre[] connus dont le titre ou l'original contient q (normalisé), 20 au maximum
  claude: {
    discover({ n = 18, type, focus, envie }),  // Promise<Titre[]> nouveaux candidats, normalisés, dédoublonnés, enregistrés (statut "candidat", source "claude")
    identify(query),                           // Promise<Titre|null> : titre connu s'il existe, sinon nouvel objet NON enregistré (source "recherche", statut "candidat")
    toRate(n = 12),                            // Promise<Titre[]> titres très connus qu'il a pu voir, enregistrés en candidat avec aNoter: true
    cancel()                                   // annule l'appel en cours
  },
  exportJSON(),                  // string
  importJSON(str),               // Promise<{ajoutes, maj}>
  download(filename, text)       // Promise : capacité downloads ; à défaut, rejet avec {code: "unavailable"}
}
```

### Persistance

- **Avec `db`** : collection `titres`, un document par titre, id = `titre.id`. Document `reglages/moi`. Les deux sont écoutés avec `onSnapshot`, une seule fois.
- **Fusion** : `Map(SEED par id)`, puis on applique chaque document de la base, qui l'emporte champ par champ (`Object.assign({}, seed, doc)`). Les `retire` sont supprimés.
- **Écriture** : on n'écrit jamais au chargement. On écrit seulement sur une action de l'utilisateur, un document à la fois. Pour un titre de SEED, on écrit le titre fusionné complet.
- **Chargement** : minuteur de 10 s. Si `use('db')` renvoie null, échoue ou expire, on passe en mode local (`dbState` "off").
- **Mode local** : localStorage, clés `flair:v1:titres` (objet id → doc) et `flair:v1:reglages`, dans un try/catch.
- **Snapshots db** :
  - `snap.exists` est un booléen et `snap.data()` renvoie un objet figé : le copier.
  - Une requête de collection a `docs`.
  - Ne pas considérer qu'il n'y a rien quand `metadata.fromCache` vaut true.

### Prompts Claude

Appel : `sample.json(prompt, {signal, cache: false})`. Le résultat est une valeur JSON.

Chaque prompt inclut :

- `Flair.PROFILE_TEXT` ;
- la grille des 13 traits avec `engine.TRAITS` (k, label, desc) et l'échelle de 0 à 3 ;
- 8 ancres d'étalonnage tirées de SEED, avec leurs traits : Dark, Severance, Fast & Furious 5, Mentalist, You, Intouchables, Gone Girl, Fringe ;
- la liste compacte des titres connus à exclure, au format « titre [original] (année) », 400 au maximum ;
- le schéma JSON exact attendu : `{"titres": [ ...objets Titre sans les champs d'état utilisateur ]}`.

Règles données à Claude :

- Seulement des titres réels, sortis avant mi-2026, connus avec certitude.
- Titre français seulement si l'on en est certain, sinon le titre original.
- Ne pas gonfler les traits : un trait vaut 3 seulement si c'est le cœur du titre.
- « plateformes » : uniquement parmi la liste française de `PLATFORMS`, abonnement seulement.
- Pour `discover` :
  - environ 60 % de titres sur ses moteurs ;
  - environ 20 % de comédies chaleureuses ;
  - environ 20 % de paris proches mais différents (autres pays, autres époques) ;
  - au moins un tiers de titres peu connus (notoriété 1 ou 2) ;
  - des pays variés.
- Pour `discover`, demander n + 4 titres : la page dédoublonne.

Normaliser chaque objet reçu :

- borner les traits à des entiers de 0 à 3 ;
- `type` vaut film ou serie ;
- les chaînes sont tronquées ;
- `plateformes` est filtré sur `PLATFORMS` ;
- générer l'id ;
- rejeter les objets sans titre ou sans année.

Codes d'erreur de `sample`, à faire remonter tels quels dans une Error avec `.code` : `not_granted`, `rate_limited`, `cancelled`, `invalid_json`, etc.

`Flair.PLATFORMS = ["Netflix","Prime Video","Disney+","Apple TV+","Canal+","HBO Max","Paramount+","France.tv","Arte","TF1+","M6+","Crunchyroll"]`. Elle est définie dans `data.js`.

## Écrans (agent UI)

Routage par hash : `#pour-toi` (accueil), `#noter`, `#chercher`, `#liste`, `#profil`. Une fiche titre s'ouvre en feuille modale, sans changer de hash. Barre d'onglets en bas sur mobile, en haut sur grand écran.

1. **Pour toi**
   - Filtres : Tout, Films, Séries ; « Sur mes plateformes ».
   - Champ « Envie du moment » et bouton « Trouver de nouveaux titres », qui appelle `data.claude.discover`.
   - Carte « Abonnement du mois », tirée de `planner`.
   - Lignes de `engine.rows` en carrousels horizontaux.
   - Chaque carte affiche l'affiche, le titre, l'année et le type, la note prévue sur 10 avec une décimale, le « x % de chances d'adorer », et un badge « Pari » ou « À voir ».
2. **Noter**
   - Grille issue de `engine.queue`, plus le bouton « D'autres titres à noter » (`toRate`).
   - Chaque tuile a les boutons Adoré, Bien, Bof, Rejeté, plus « Pas vu » et « À voir ».
   - Avant d'enregistrer une note, figer `prev`.
   - Compteur : nombre de notes et justesse du modèle (`evaluate`).
3. **Chercher : « Vais-je aimer ? »**
   - Recherche locale d'abord, puis `identify`.
   - Résultat en grand : note prévue, explication, barres de contribution, titres proches, risques, plateformes, actions.
4. **Ma liste**
   - Segments : À voir (trié par prédiction), Vus (trié par note, modifiable), Abandonnés, Écartés.
   - Filtre de type et recherche.
   - Section « Abonnement du mois » complète : par plateforme, nombre de titres, heures, abonné ou non.
5. **Profil**
   - Chiffres : notes, justesse en leave-one-out comparée à la base, erreur moyenne.
   - « Ton ADN » : barres divergentes de `weights`, avec moustaches lo/hi.
   - Tableau `traitStats`.
   - « Prévisions contre réalité » (`honesty`).
   - Phrases du profil.
   - Réglages : mes plateformes, grille stricte, export, import (fichier ou texte collé), état de la base et de Claude.
6. **Fiche**
   - Affiche, métadonnées, résumé, pitch.
   - Grande note prévue, étoiles, pLove, confiance, mention « plafond 8 » si `cap`.
   - « Pourquoi » : barres de contribution.
   - « Proche de » : titres notés.
   - Risques (`flags`).
   - Plateformes : « probable, à vérifier », et l'origine si connue.
   - Lien `https://www.justwatch.com/fr/recherche?q=` + titre original encodé.
   - Actions : 4 classes, note fine de 1 à 10, À voir, Pas pour moi, Abandonné, et pastilles de raisons (`engine.REASONS`). Les raisons sont appliquées par `applyReasons` puis enregistrées dans `raisons` et `t`.

Après chaque note, réentraîner le modèle (anti-rebond de 300 ms) et afficher un toast discret : « Modèle mis à jour ».
