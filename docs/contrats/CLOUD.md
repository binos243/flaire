# Flair v3 : comptes, questionnaire, couple

**État actuel (à lire avant) :** `WEB.md`, `ARCHITECTURE.md`, puis le code de `js/`. Flair est un site statique sur GitHub Pages (`https://binos243.github.io/flaire/`). Jusqu'ici, chaque navigateur collait son jeton TMDB, et tout était gardé dans `localStorage`.

**Objectif :** Aubin partage l'appli avec sa femme. Chacun a son compte, ses notes et son modèle. À la première connexion, un questionnaire construit le profil. Les deux comptes peuvent être liés pour une rangée « À regarder ensemble ». Personne n'a plus de jeton TMDB à coller.

Toute l'interface est en français. Le style visuel ne change pas.

## Serveur (fait, ne pas modifier)

Projet Supabase `https://asiqgjhrxjzstkvlntsq.supabase.co`. La clé publique est dans `js/config.js` (`Flair.CONFIG`). Le client JS est en local, `js/vendor/supabase.js` (UMD, global `supabase`) : `supabase.createClient(url, key)`.

### Inscription

```
POST {url}/functions/v1/inscription
en-têtes : apikey, Content-Type: application/json
corps : {email, password, prenom, site: ""}
```

Elle crée un compte confirmé d'office : aucun e-mail à valider. La connexion se fait ensuite avec `auth.signInWithPassword`.

| Réponse | Code HTTP | Message à afficher |
|---|---|---|
| `{ok:true}` | | |
| `{error:"deja_inscrit"}` | 409 | « Cette adresse a déjà un compte : connecte-toi. » |
| `{error:"mot_de_passe"}` | 400 | « 8 caractères minimum. » |
| `{error:"email"}` | | « Adresse e-mail invalide. » |
| `{error:"prenom"}` | | « Indique ton prénom. » |
| `{error:"trop_essais"}` | 429 | « Trop d'essais, réessaie dans une heure. » |

### Relais TMDB

```
GET {url}/functions/v1/tmdb?path=/search/tv&query=Dark&language=fr-FR&...
en-têtes : apikey: <clé publique>, Authorization: Bearer <access_token de la session>
```

- Il renvoie exactement le JSON de TMDB v3 ; la clé est ajoutée côté serveur.
- Sans session : 401 `{error:"non_connecte"}`.
- Chemins autorisés : `/search/(multi|movie|tv|keyword)`, `/movie/{id}`, `/tv/{id}`, `/movie|tv/{id}/(recommendations|similar)`, `/discover/(movie|tv)`, `/trending/(all|movie|tv)/(day|week)`, `/configuration`, `/genre/(movie|tv)/list`, `/watch/providers/(movie|tv)`.
- Les images restent sur `https://image.tmdb.org/t/p/...` en direct : pas de clé nécessaire.

### Tables (RLS active)

| Table | Colonnes | Accès |
|---|---|---|
| `profils` | `user_id` (pk = `auth.uid()`), `prenom`, `reglages` jsonb, `questionnaire` jsonb (null tant que le questionnaire n'est pas fait), `code_partage` (6 caractères, unique), `partenaire` (uuid ou null), `maj` | Créé automatiquement à l'inscription. Lecture du sien et de celui du partenaire, modification du sien. |
| `titres` | `user_id`, `id` text, `doc` jsonb (l'objet Titre complet), `maj`. Clé primaire `(user_id, id)` | CRUD sur les siens, lecture de ceux du partenaire. Upsert : `from('titres').upsert({id, doc, maj: new Date().toISOString()})`, où `user_id` prend `auth.uid()` par défaut. |

### Fonctions RPC

- `lier_partenaire(code)` : renvoie le prénom du partenaire. Elle lie les deux comptes dans les deux sens. Une erreur « code inconnu » est possible.
- `delier_partenaire()`.

## Données communes (faites)

| Fichier | Contenu |
|---|---|
| `js/seed.js` | `Flair.SEED` : les 84 titres d'Aubin, avec ses notes |
| `js/library.js` | Ajoute à chaque titre de SEED `tmdb`, `poster`, `vote`, `votes` et `genreIds`, donc plus besoin de liaison. Définit `Flair.EXTRA` (21 titres grand public étiquetés), `Flair.ONBOARD` (44 ids du questionnaire, dans l'ordre) et `Flair.libraryTitle(id)` (titre sans état utilisateur) |
| `js/catalog.js` | `Flair.CATALOG` : 495 titres étiquetés |

## Moteur (`js/engine.js`, fait, ne pas modifier)

- `train(titles, alpha, priors)` et `evaluate(titles, {priors, grid})` acceptent un prior par personne.
- `priorsFromQuestionnaire(q)` transforme les réponses du questionnaire en prior.
- `QUESTIONS` donne la liste des clés.
- Pour Aubin (`reglages.seed === true`) : `priors = null` et `grid = [1]`.
- Pour les autres : `priors = engine.priorsFromQuestionnaire(profil.questionnaire)` et `grid = [1, 0.7, 0.5]`. Les voisins par genres et mots-clés captent alors les goûts hors des 13 traits, comme la romance.

## Fichiers à écrire

| Fichier | Rôle | Agent |
|---|---|---|
| `js/cloud.js` | Accès Supabase | DATA |
| `js/tmdb.js` | Passe par le relais | DATA |
| `js/data.js` | Persistance par compte | DATA |
| `index.html` | Coquille et CSS | UI |
| `js/app.js` | Écrans, questionnaire, couple | UI |

Ordre des scripts :

1. `js/vendor/supabase.js`
2. `js/config.js`
3. `js/seed.js`
4. `js/library.js`
5. `js/engine.js`
6. `js/traits.js`
7. `js/catalog.js`
8. `js/tmdb.js`
9. `js/cloud.js`
10. `js/data.js`
11. `js/app.js`

### `Flair.cloud` (`js/cloud.js`)

```js
Flair.cloud = {
  client,                                // instance supabase
  session(),                             // Promise<session|null>
  onAuth(cb),                            // cb(session|null) à chaque changement
  inscrire({email, password, prenom}),   // Promise ; rejette avec Error.code parmi : deja_inscrit, mot_de_passe, email, prenom, trop_essais, reseau
  connecter(email, password),            // Promise ; rejette avec code "identifiants" ou "reseau"
  deconnecter(),
  token(),                               // access_token courant (synchrone, mis en cache)
  profil(),                              // Promise<profil|null> (le sien)
  majProfil(patch),                      // Promise : update de prenom, reglages et/ou questionnaire
  titres(userId?),                       // Promise<Titre[]> (les siens par défaut, ceux du partenaire avec son id), via doc
  ecrire(t),                             // Promise : upsert d'un titre, file par id
  supprimer(id),
  lier(code),                            // Promise<prénom>
  delier(),
  partenaire()                           // Promise<{user_id, prenom, reglages, questionnaire}|null> : le profil dont partenaire = moi
}
```

### `Flair.data` (`js/data.js`, réécrit)

Même forme qu'aujourd'hui, pour que `app.js` change peu.

- `state.sampleState` vaut `"on"` quand on est connecté (TMDB passe par le relais), et `"off"` sinon.
- `state` gagne :
  - `compte: {etat: "chargement" | "deconnecte" | "connecte", email, prenom, userId}` ;
  - `profil` (ligne `profils`) ;
  - `besoinQuestionnaire` (booléen) ;
  - `partenaire: {prenom, titles, priors, alpha} | null` ;
  - `importLocal: {n} | null`, qui signale qu'il y a des notes de l'ancienne version sur cet appareil.
- Fusion des titres :
  - Si `profil.reglages.seed === true` (compte d'Aubin) : SEED (avec library) + documents de la base, comme avant.
  - Sinon : uniquement les documents de la base. SEED n'est **pas** fusionné pour les autres comptes.
- `settings` = `profil.reglages`. Valeurs par défaut : `{plateformes: [], strict: true, toutAcces: true}`. `saveSettings` met à jour `profils.reglages`.
- Écritures :
  - `saveTitle` et `patchTitle` passent par `cloud.ecrire`, `removeTitle` par `cloud.supprimer`. Pierre tombale pour un titre de SEED.
  - La mise à jour de `state` est optimiste. En cas d'échec, `state.error` prend la valeur `"sauvegarde"`.
- Cache `localStorage` par compte (`flair:v3:<userId>:titres`), pour un affichage immédiat au rechargement, puis rafraîchissement depuis la base.
- `connecter`, `inscrire` et `deconnecter` délèguent à `cloud`, puis chargent le profil et les titres. Après la connexion, si le profil a `questionnaire === null` :
  - si l'appareil a des données de l'ancienne version (`flair:v1:titres` ou `flair:v1:reglages`), proposer l'import (`state.importLocal`) ;
  - sinon, `besoinQuestionnaire = true`.
- `importerLocal()` est pour Aubin sur son téléphone :
  - envoie chaque document de `flair:v1:titres` ;
  - met `reglages = {seed: true, plateformes, toutAcces, strict}` (repris de `flair:v1:reglages`, sans le jeton) ;
  - met `questionnaire = {type: "import", date}`.
- `profilDepart()` est pour Aubin sur un appareil sans données : `reglages.seed = true`, `questionnaire = {type: "seed", date}`.
- `terminerQuestionnaire({reponses, format, plateformes, toutAcces, notes})` :
  - `reponses` : `{eni..fin}` de -2 à 2 ;
  - `format` : `"films"`, `"series"` ou `"les deux"` ;
  - `notes` : `[{id, etoiles} | {id, statut: "passe"}]`.
  - Enregistre `questionnaire = {type: "questionnaire", reponses, format, date}` et `reglages = {plateformes, toutAcces, strict: true}`.
  - Pour chaque note, écrit `libraryTitle(id)`, à qui on ajoute `statut "vu"`, `etoiles`, `source "questionnaire"`, `ajoute` et `maj`. Les titres « passe » ne sont pas écrits.
- `modele()` donne ce dont `app.js` a besoin : `{priors, grid}`. Il vaut `{priors: null, grid: [1]}` si `reglages.seed`, sinon `{priors: engine.priorsFromQuestionnaire(questionnaire), grid: [1, 0.7, 0.5]}`.
- Partenaire : après la connexion, `cloud.partenaire()`. S'il existe, charger ses titres et son questionnaire. `state.partenaire.titles` suit la même règle de fusion (SEED s'il a `reglages.seed`). Exposer `lier(code)` et `delier()`.
- Tout le reste reste disponible :
  - `discover`, `search`, `identify`, `toRate`, `findKnown`, `searchLocal`, export et import JSON, `download` ;
  - `linkSeed` devient inutile (SEED est déjà relié) : le garder comme fonction vide qui se résout tout de suite.

### `Flair.tmdb`

`get()` appelle le relais avec `Authorization: Bearer cloud.token()` et `apikey`. Tout le reste ne change pas. Un 401 donne `code "non_connecte"`. `setToken`, `hasToken` et `check` restent compatibles : `hasToken` renvoie vrai si on est connecté.

## Écrans (agent UI)

### Pas connecté

Écran d'accueil Flair avec deux onglets :

- **Connexion** : e-mail, mot de passe, bouton « Me connecter ».
- **Créer un compte** : prénom, e-mail, mot de passe (8 caractères ou plus), bouton « Créer mon compte ». Ensuite, connexion automatique.

Messages d'erreur clairs. Lien « Mot de passe oublié ? » qui affiche : « Demande à Aubin de le réinitialiser. »

### Import

Si `importLocal` est présent, après la connexion, une carte :

> « Tu as déjà des notes Flair sur cet appareil (N titres). Les reprendre dans ton compte ? »

Deux boutons : [Reprendre mes notes], [Non, faire le questionnaire]. Ce second bouton fait passer au questionnaire.

### Questionnaire (`besoinQuestionnaire`)

Plein écran, 3 étapes, barre de progression, retour possible.

1. **Bienvenue {prénom}.**
   - « Plutôt films, plutôt séries, les deux ? » (3 pastilles).
   - « Tes abonnements » : cases `Flair.PLATFORMS`.
   - Interrupteur « J'ai accès à tout le catalogue ».
2. **Ce qui te fait aimer un titre.** 12 cartes, une par clé de `engine.QUESTIONS`. Chacune a une échelle à 5 boutons : Je déteste, Bof, Égal, J'aime, J'adore (valeurs -2 à 2), et 2 exemples connus.

   | Clé | Libellé | Exemples |
   |---|---|---|
   | `eni` | Une énigme qui t'obsède, un jeu à règles | Dark, Squid Game |
   | `ruse` | Le plus malin qui gagne par la ruse | La Casa de Papel, Lupin |
   | `emp` | Une emprise qui se resserre sur une vie ordinaire | You, Mon petit renne |
   | `com` | Une comédie chaleureuse, sans cynisme | Intouchables, Friends |
   | `ado` | Adolescence et surnaturel | Stranger Things, Mercredi |
   | `act` | Le grand spectacle d'action | Fast & Furious, Avatar |
   | `sat` | La satire, l'humour grinçant | The Office, The Dictator |
   | `proc` | Une enquête bouclée à chaque épisode | Esprits criminels, Mentalist |
   | `lent` | Les histoires lentes et contemplatives | The Crown, Severance |
   | `ryt` | Un retournement à chaque épisode | Prison Break, You |
   | `real` | Les thrillers réalistes à twist | Gone Girl, Double piège |
   | `fin` | Une histoire qui a une vraie fin | les mini-séries |

3. **Note ce que tu as déjà vu.** Grille d'affiches tirée de `Flair.ONBOARD` via `libraryTitle`, avec les vraies affiches. Chaque tuile propose : Adoré, Bien, Bof, Rejeté, Pas vu.
   - Compteur : « 7 notes : encore 3 pour des recommandations fiables ».
   - Le bouton « Terminer » est actif dès 5 notes. Le texte devient « Parfait » à partir de 10.
   - Terminer appelle `data.terminerQuestionnaire(...)`, puis lance automatiquement `discover` et affiche « Pour toi ».

Lien discret à l'étape 1 : « Je suis Aubin : charger mon profil de départ ». Il appelle `data.profilDepart()`. N'afficher ce lien que si le prénom contient « aubin », sans tenir compte des majuscules ni des accents.

### Modèle par compte

Partout où `app.js` appelle `engine.evaluate` ou `engine.train`, passer les options de `data.modele()` :

```js
ev = E.evaluate(titles, {priors, grid}); model = E.train(titles, ev.alpha, priors)
```

Avec 0 titre noté, montrer le modèle du questionnaire. Les chiffres de justesse sont remplacés par « Note au moins 10 titres pour mesurer la justesse ».

### À deux

Si `state.partenaire` existe :

- Entraîner son modèle à part (`partnerModel`).
- Sur « Pour toi », une rangée « À regarder ensemble » (après « Sûr à 95 % ») :
  - candidats = candidats et « à voir » des deux comptes (dédoublonnés par `findKnown`), moins ce que l'un ou l'autre a déjà vu ou refusé ;
  - score = `min(pLike_moi, pLike_partenaire)` ;
  - badge « Sûr pour vous deux » si les deux sont `sure` ;
  - sous chaque carte : « Toi 8,7 · {prénom} 8,1 ».
- Dans la fiche : une ligne « Pour {prénom} : note prévue 8,1, 87 % d'aimer » et, s'il a noté ce titre, « {prénom} l'a noté : Adoré ».

### Profil

- Section **Compte** : prénom, e-mail, « Me déconnecter ».
- Section **Couple** :
  - « Ton code de partage : F656D5 » avec un bouton Copier ;
  - un champ « Code de ton ou ta partenaire » et le bouton « Lier nos comptes » ;
  - une fois liés : « Lié à {prénom} » et le bouton « Délier ».
- Section **Refaire le questionnaire**, qui remet `besoinQuestionnaire`. Les notes ne sont pas effacées.
- Supprimer l'ancien champ du jeton TMDB : plus besoin.

### Écran TMDB

L'écran « Connecter TMDB » disparaît. Il est remplacé par l'écran de connexion au compte.

## Tests (les deux agents)

Le serveur est réel et joignable depuis cet environnement. Pour les tests, créer des comptes via `/functions/v1/inscription` (voir `APP.md`, sans code).

| Compte | Mot de passe |
|---|---|
| `test.flair@example.com` (existe déjà) | (mot de passe de test, hors dépôt) |
| `test2.flair@example.com` (à créer) | (mot de passe de test, hors dépôt) |

Servir `/home/user/flair-web` en local avec `python3 -m http.server` et Playwright (déjà installé). Pour le proxy : `chromium.launch({proxy: {server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1'}})`.

Aucune clé TMDB ni aucun secret ne doit apparaître dans les fichiers du projet.
