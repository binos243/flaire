# Flair v4 : test familial et préparation de l'app mobile

**Contexte :** Aubin partage Flair avec sa famille pour la tester. Si le test est concluant, il en fera une vraie app sur l'App Store. Le code d'invitation disparaît. La connexion doit ressembler à celle d'une app. On ajoute ce que l'App Store exigera de toute façon, plus de quoi mesurer si ça marche.

À lire d'abord : `CLOUD.md`, puis `js/cloud.js`, `js/data.js`, `js/app.js` et `index.html`.

## Serveur (fait, ne pas modifier)

| Ressource | Rôle |
|---|---|
| `POST /functions/v1/inscription {email, verifier: true}` | Renvoie `{existe: bool}`. Limité à 40 par heure et par IP. |
| `POST /functions/v1/inscription {email, password, prenom, site: ""}` | Crée le compte, sans code. Erreurs : `email`, `mot_de_passe`, `prenom`, `deja_inscrit`, `trop_essais`. `site` est un champ piège qui doit rester vide. |
| `POST /functions/v1/compte {action: "supprimer"}` (en-tête `Authorization: Bearer <jeton>`) | Supprime le compte et toutes ses données. |
| `POST /functions/v1/compte {action: "reinitialiser", user_id}` | Réservé à l'administrateur. Renvoie `{mot_de_passe}`, un mot de passe provisoire de 10 caractères. |
| `rpc('est_admin')` | Booléen. |
| `rpc('stats_testeurs')` | Réservé à l'administrateur. Lignes `{user_id, prenom, email, inscrit, derniere_activite, titres, notes, predictions, justes, erreur_moyenne, partenaire, avis}`. `predictions` compte les titres notés après une prévision figée : c'est le vrai test. |
| Table `retours` | `insert {texte, note: 1..5, page, appareil}`. L'auteur lit ses propres avis, l'administrateur les lit tous. Pour l'administrateur : `select('id, user_id, texte, note, page, appareil, cree')`. |

## À faire

### 1. `js/cloud.js`

- `inscrire({email, password, prenom})` : sans code, avec `site: ""`.
- `verifierCompte(email)` : renvoie `Promise<bool>`.
- `supprimerCompte()` : supprime puis déconnecte.
- `envoyerAvis({texte, note, page})` : `appareil` vaut `navigator.userAgent` tronqué à 120 caractères, plus le mode installé oui ou non.
- `estAdmin()`.
- `statsTesteurs()`.
- `avisTous()`.
- `reinitialiserMotDePasse(userId)`.

Nouveaux codes d'erreur : `trop_essais`, `reserve`.

### 2. Connexion façon app (`app.js`)

Un seul écran : e-mail, mot de passe avec un bouton œil pour l'afficher, bouton **Continuer**. Les attributs `autocomplete` (`username`, `current-password`, puis `new-password` à la création) servent aux gestionnaires de mots de passe.

Au clic sur Continuer, on appelle `connecter(email, mdp)` :

- **Réussite :** on entre dans l'app.
- **Échec `identifiants` :** on appelle `verifierCompte(email)`.
  - **Le compte existe :** afficher « Mot de passe incorrect. » et un lien « Mot de passe oublié ? ». Ce lien affiche : « Demande à Aubin : depuis son tableau de bord, il te donne un mot de passe provisoire. Tu pourras le changer ensuite. »
  - **Le compte n'existe pas :** passer à l'étape 2.
- **Étape 2, « Bienvenue sur Flair » :**
  - rappel de l'adresse, avec le lien « Ce n'est pas mon adresse » pour revenir ;
  - champ prénom ;
  - champ « Confirme ton mot de passe », qui doit être identique ;
  - bouton **Créer mon compte** : `inscrire`, puis `connecter`, puis le questionnaire existant.

Le champ piège `site` est caché à l'écran par le CSS (pas avec `hidden`), avec `aria-hidden` et `tabindex=-1`. Plus aucun champ ni texte sur le code d'invitation.

Messages d'erreur :

| Code | Message |
|---|---|
| `email` | « Adresse e-mail invalide. » |
| `mot_de_passe` | « 8 caractères minimum. » |
| `deja_inscrit` | « Cette adresse a déjà un compte. » |
| `trop_essais` | « Trop d'essais depuis cette connexion, réessaie dans une heure. » |
| `reseau` | « Pas de connexion au serveur. » |

### 3. Profil

- **« Changer mon mot de passe » :** nouveau mot de passe et confirmation, puis `client.auth.updateUser({password})`. Sert après un mot de passe provisoire.
- **« Donner mon avis » :** 5 pastilles de 1 à 5 et un champ texte. Après l'envoi : « Merci, Aubin le lira. »
- **« Supprimer mon compte » :** zone danger. Confirmation en tapant `SUPPRIMER`, puis `supprimerCompte`, puis retour à l'écran de connexion.
- Dans « Pour toi », sous la dernière rangée, un lien discret « Un avis sur Flair ? » mène à cette section.

### 4. Tableau de bord administrateur

Visible seulement si `estAdmin()`. Dans Profil, un bouton « Tableau de bord des testeurs » ouvre la route `#admin`.

- **En-tête :**
  - nombre de testeurs ;
  - testeurs actifs sur 7 jours ;
  - notes au total ;
  - prédictions vérifiées au total ;
  - justesse globale (somme des réponses justes divisée par la somme des prédictions) ;
  - avis reçus.
- **Tableau, une ligne par testeur :**
  - prénom, e-mail, date d'inscription, dernière activité ;
  - notes, prédictions vérifiées ;
  - justesse en %, ou « – » s'il y a moins de 5 prédictions ;
  - erreur moyenne, partenaire, nombre d'avis ;
  - un bouton **Mot de passe provisoire**. Il demande confirmation, puis affiche le mot de passe avec un bouton Copier et la phrase : « Donne-le à {prénom} ; il ou elle pourra le changer dans Profil. »
- **Avis**, du plus récent au plus ancien : prénom, date, note, page, texte.
- Sur mobile, le tableau utilise la règle CSS `.stack` existante.

### 5. Côté app installée (PWA, en attendant l'App Store)

- **`index.html` :** les balises suivantes, plus `viewport-fit=cover` avec un padding `env(safe-area-inset-*)` en haut (barre) et en bas (onglets).
  - `apple-mobile-web-app-capable=yes`
  - `mobile-web-app-capable=yes`
  - `apple-mobile-web-app-status-bar-style=black-translucent`
  - `apple-mobile-web-app-title=Flair`
- **`manifest.webmanifest` :**
  - `id` : `./`
  - `scope` : `./`
  - `display` : `standalone`
  - `orientation` : `portrait`
  - les couleurs, et une `description`
- **Bannière « Installer Flair »** sur « Pour toi », une fois connecté :
  - Seulement hors mode installé : `matchMedia('(display-mode: standalone)')` et `navigator.standalone` faux.
  - On peut la fermer ; le choix est retenu dans `localStorage` (`flair:install:ferme`).
  - **Android et Chrome**, avec l'événement `beforeinstallprompt` : un bouton « Installer ».
  - **iPhone :** « Dans Safari : touche Partager puis "Sur l'écran d'accueil". »
  - **Autres :** « Menu ⋮ puis "Installer l'application" ».
- Pas de service worker.

### 6. Garder

Tout le reste doit continuer à marcher :

- le questionnaire et l'import local ;
- le couple et la rangée « À regarder ensemble » ;
- le mode sûr, les rangées, Noter, Chercher, Ma liste ;
- l'export et l'import JSON ;
- l'attribution TMDB.

## Tests

Le serveur est réel. Utiliser Playwright avec le proxy et le contournement de localhost. Les comptes de test sont uniquement des adresses `*@example.com` créées par toi. Pour tester l'administrateur, ajouter temporairement le compte de test dans `public.admins` (outil SQL Supabase, projet `asiqgjhrxjzstkvlntsq`), puis le retirer.

À la fin, lancer `delete from auth.users where email like '%@example.com'`. Ne jamais toucher au compte d'Aubin, le seul compte qui n'est pas en `@example.com`, ni à ses titres, ni à sa ligne dans `admins`.

Aucun secret dans les fichiers.
