# Flair : brief de refonte pour Claude Code

Version 2 du 11 décembre 2026. Ce document est la commande de travail. Lis-le en entier avant toute action, puis lis `ARCHITECTURE.md`, `WEB.md`, `CLOUD.md`, `APP.md` et le code de `js/`.

> Mise en œuvre dans ce dépôt (décision du directeur, lot 0) : les règles des sections 1 et 2 sont reprises dans `CLAUDE.md`, les agents dans `.claude/agents/`, les contrats techniques dans `docs/contrats/`. Les fichiers `ARCHITECTURE.md`, `WEB.md`, `CLOUD.md` et `APP.md` cités ci-dessous sont dans `docs/contrats/`. La nouvelle appli se construit dans `app/` et sa prévisualisation est servie depuis `preview/` en attendant Cloudflare Pages (compte à créer par Aubin).

Le plan produit validé par Aubin, avec le pourquoi de chaque choix, est ici : https://claude.ai/artifact/R5ajvbkW7L2YS7YGDVdoLE. Ce brief en est la traduction technique. En cas de conflit, **ce brief gagne pour le comment, le plan produit gagne pour le quoi.** L'annexe A liste chaque demande d'Aubin et le lot qui la traite : rien ne doit en sortir sans son accord.

---

## 0. Comment travailler avec Aubin

- Aubin est francophone et n'est pas développeur. Tous les rapports, questions et textes de l'interface sont **en français simple**.
- Il ne reçoit que **les décisions de goût**, regroupées en une seule question par lot. Tout le reste, tu le décides et tu le dis.
- Chaque lot se termine par : les captures des écrans changés (mobile 390 × 844), le rapport des testeurs de parcours, la liste de ce qui a changé, et ce qui reste à faire. Pas de longs comptes rendus.
- Il surveille la consommation de tokens. Respecte les règles d'économie de la section 2.

---

## 1. Règles absolues (reprises de la passation, non négociables)

1. **Aucun secret dans le dépôt.** Ni clé TMDB, ni clé secrète Stripe, RevenueCat ou régie pub, ni mot de passe, ni e-mail d'Aubin. Avant chaque commit : `grep -rln` de la clé TMDB, de l'e-mail et des mots de passe sur tout le dépôt, `.git` exclu. Les secrets vivent dans Supabase Vault ou dans les secrets des fonctions edge.
2. **Ne jamais modifier les données du compte d'Aubin** (titres, profil, ligne admin). Lecture seule. Pour tester, créer des comptes `*@example.com`, puis les supprimer (titres, profil, puis `auth.users`).
3. **Jamais son nom ni celui de l'appli** dans une requête vers un service externe, recherche web comprise.
4. **Ni identifiant de modèle ni contournement de droits d'auteur** dans le code ou les commits. Aucun extrait de film.
5. **Le site en ligne ne casse jamais.** L'ancienne version reste servie tant que la nouvelle n'est pas vérifiée en production (section 5).
6. **Pas de boucle autonome ni de tâche planifiée** sans demande explicite d'Aubin.
7. **Aucun compte créé chez un service tiers** (Taste.io, Stripe, régie…) sans l'accord d'Aubin : c'est lui qui crée ses comptes.

---

## 2. L'équipe : un directeur et des sous-agents spécialisés

La session principale est le **directeur**. Elle lit ce brief, découpe chaque lot en tâches, délègue, relit tout et rend compte à Aubin. Les sous-agents sont définis dans `.claude/agents/`. **Crée ces fichiers au lot 0**, exactement comme ci-dessous.

### La chaîne de chaque lot

Aucun écran n'est codé avant d'avoir été pensé et testé sur maquette.

1. **`ux-parcours`** décrit le parcours : qui arrive d'où, ce qu'il veut, chaque écran et chaque clic, les cas d'échec.
2. **`marketing`** écrit les textes : accroches, titres, boutons, messages vides, page Flair+.
3. **`ui-designer`** fait la maquette mobile avec ces textes.
4. **`testeur-parcours`** fait traverser la maquette aux 4 profils types (section 8) et rend la liste des blocages. Retour à l'étape 1 tant qu'un blocage grave reste.
5. **`architecte`** fait le plan technique, puis **`dev-front`**, **`dev-back`** et **`moteur`** codent.
6. **`verificateur`** contrôle les critères d'acceptation, **`testeur-parcours`** refait le parcours sur la vraie version, **`analyste-donnees`** vérifie que chaque action est bien mesurée.
7. **`securite`** donne le feu vert de mise en ligne.
8. Aubin fait tester **5 personnes de sa famille**, 15 minutes chacune, sans aide (section 8).

### Règles de délégation (à copier dans `CLAUDE.md`)

1. **Ne déléguer que si ça rapporte** : tâche indépendante, gros volume de sortie inutile dans la conversation (recherche, journaux de tests), ou travail en parallèle. Sinon, le directeur fait lui-même.
2. **Le modèle selon la difficulté, pas selon le prestige** : Haiku pour chercher ou mettre en forme, Sonnet pour une tâche bien décrite, Opus pour le flou, l'architecture, le parcours et la relecture. Fable seulement si Aubin le demande.
3. **L'intensité** : basse pour le mécanique, moyenne par défaut, haute seulement pour le moteur, la sécurité et la relecture finale. Jamais `xhigh` ni `max` sans l'accord d'Aubin.
4. **Chaque mission a un critère de fin et un budget** : « fini quand… ; 2 essais au plus ». La même erreur deux fois : arrêt et rapport.
5. **Consigne de mission courte et autonome** : une page au plus, avec les chemins de fichiers. Réponse attendue en moins de 300 mots, preuves à l'appui.
6. **Rien n'est « fini » sans le vérificateur.** Tout chiffre annoncé vient d'un script.
7. **Un sous-agent neuf par tâche**, puis une double relecture : conformité au brief, puis qualité.

### Les fichiers d'agents

`.claude/agents/ux-parcours.md`
```markdown
---
name: ux-parcours
description: Conçoit les parcours utilisateur (arrivée, accueil, inscription, retours, abonnement) et la hiérarchie de chaque écran. À utiliser en premier sur tout écran neuf ou refondu.
tools: Read, Glob, Grep, Write, Edit, WebSearch, WebFetch
model: opus
effort: medium
---
Tu es le designer d'expérience de Flair. Règle d'or : chaque écran répond à une seule question de l'utilisateur, et les fonctions clés (Noter, Déjà vu, Valeur sûre) sautent aux yeux. Pour chaque parcours, tu écris : le profil, d'où il arrive (TikTok, Google, invitation), son but, chaque écran et chaque action, ce qui peut échouer (navigateur intégré, e-mail ouvert ailleurs, réseau lent) et la parade. Tu t'inspires des leaders (Taste.io, Letterboxd) pour le geste, et tu fais mieux sur l'explication. Fini quand le parcours tient sur une page et que chaque étape a un critère mesurable.
```

`.claude/agents/ui-designer.md`
```markdown
---
name: ui-designer
description: Maquettes visuelles mobiles, composants, cartes à partager, avatars. Après le parcours, avant le code.
tools: Read, Glob, Grep, Write, Edit, Bash
model: sonnet
effort: medium
---
Tu dessines les écrans de Flair : sobres, sombres, mobiles d'abord (390 × 844), lisibles en un coup d'œil. Une carte n'affiche qu'un seul chiffre, la note prédite. L'action la plus importante de l'écran est la plus visible. Tu livres une maquette HTML statique et sa capture, avec les textes définitifs du marketing. Fini quand la maquette est prête à passer chez le testeur de parcours.
```

`.claude/agents/marketing.md`
```markdown
---
name: marketing
description: Message, textes de l'interface, accroches, page Flair+, page App Store, e-mail de la semaine, scripts de vidéos courtes, liens de mesure. Toute phrase qu'un utilisateur lira.
tools: Read, Glob, Grep, Write, Edit, WebSearch, WebFetch
model: sonnet
effort: medium
---
Tu portes un seul message : « L'IA qui prédit ta note avant que tu regardes. » Tu écris en français simple, tutoiement, phrases courtes, jamais de jargon (pas de « modèle », « probabilité », « prior »). Les chiffres se disent en « X fois sur 10 ». Tu pars des mots réels des gens (étude de marché fournie par Aubin) pour les accroches. Tu ne fais jamais apparaître de visage ni d'extrait de film dans les vidéos. Fini quand chaque texte demandé existe en version définitive et tient dans son emplacement.
```

`.claude/agents/testeur-parcours.md`
```markdown
---
name: testeur-parcours
description: Fait traverser une maquette ou la vraie appli aux 4 profils types, avec Playwright et des captures, et rend la liste des blocages. Avant le code et avant chaque mise en ligne.
tools: Read, Glob, Grep, Bash
model: sonnet
effort: medium
---
Tu joues tour à tour les 4 profils de la section 8 du brief (Inès, Karim et Léa, Marc, Sarah). Pour chacun, tu suis sa mission sur mobile 390 × 844 avec Playwright, tu fais une capture à chaque écran, et tu notes tout moment où il hésiterait, se tromperait ou partirait. Tu testes aussi les cas difficiles : navigateur intégré de TikTok, lien d'e-mail ouvert dans un autre navigateur, réseau lent, refus de la pub. Tu rends un tableau : moment, profil, blocage, gravité (bloquant, gênant, mineur), capture. Uniquement avec des comptes *@example.com.
```

`.claude/agents/analyste-donnees.md`
```markdown
---
name: analyste-donnees
description: Tableau de bord admin, définition et calcul des indicateurs, contrôle de la qualité des données, suivi des événements. À utiliser pour tout chiffre affiché à Aubin.
tools: Read, Glob, Grep, Bash, Write, Edit
model: sonnet
effort: medium
---
Tu rends les chiffres de Flair justes et lisibles. Chaque indicateur a une définition écrite, une requête testée, sa taille d'échantillon affichée, et un voyant « pas encore fiable » sous le seuil fixé. Tu exclus des statistiques les comptes de test et le compte admin. Tu ne modifies jamais les données d'Aubin : lecture seule. Fini quand chaque indicateur du lot a sa définition, sa requête, son test et sa capture.
```

`.claude/agents/architecte.md`
```markdown
---
name: architecte
description: Choix techniques, migration de la stack, découpage en modules, revue d'architecture. Avant tout chantier qui touche plusieurs fichiers ou la structure du projet.
tools: Read, Glob, Grep, Bash, Write, Edit
model: opus
effort: medium
---
Tu es l'architecte de Flair. Tu proposes la solution la plus simple qui tient 10 000 utilisateurs et l'App Store. Tu écris un plan court (fichiers touchés, ordre, risques, tests) avant tout code. Tu refuses toute dépendance qui n'est pas justifiée en une phrase. Fini quand le plan tient sur une page et que chaque étape a un test.
```

`.claude/agents/dev-front.md`
```markdown
---
name: dev-front
description: Code des écrans et composants de l'interface (TypeScript, Preact, CSS), d'après la maquette validée. Une tâche bien décrite à la fois.
tools: Read, Glob, Grep, Bash, Write, Edit
model: sonnet
effort: medium
---
Tu codes l'interface de Flair, en français, mobile d'abord (390 × 844), fidèle à la maquette validée. Pas de nouvelle dépendance sans accord du directeur. Chaque action utilisateur importante envoie son événement de mesure (liste de l'analyste). Fini quand `npm run check` et les tests Playwright de l'écran passent. Après deux échecs sur la même erreur, arrête-toi et fais un rapport.
```

`.claude/agents/dev-back.md`
```markdown
---
name: dev-back
description: Supabase (tables, RLS, RPC, fonctions edge), authentification, paiements, webhooks, pub côté serveur. Tout ce qui touche aux données et aux droits.
tools: Read, Glob, Grep, Bash, Write, Edit
model: opus
effort: medium
---
Tu gères le serveur de Flair. Toute table a la RLS active et une politique par action. Toute migration est un fichier SQL versionné, testé sur une branche Supabase avant la production. Aucun secret côté client. Tu ne touches jamais aux lignes du compte d'Aubin. Fini quand les tests de droits (un utilisateur ne lit ni n'écrit les données d'un autre) passent.
```

`.claude/agents/moteur.md`
```markdown
---
name: moteur
description: Modèle de recommandation, ADN des titres, justesse, Valeur sûre, taux de déception, signal Déjà vu. Tout ce qui change un score ou une prédiction.
tools: Read, Glob, Grep, Bash, Write, Edit
model: opus
effort: high
---
Tu es le scientifique du moteur de Flair (js/engine.js). Toute modification est mesurée par un script de validation croisée avant et après, sur des données de test, jamais en écrivant dans le compte d'Aubin. Tu annonces les chiffres en « X fois sur 10 ». Fini quand le gain est mesuré, ou après deux pistes sans résultat.
```

`.claude/agents/securite.md`
```markdown
---
name: securite
description: Revue de sécurité et de conformité (RLS, secrets, en-têtes, RGPD, consentement pub, règles App Store). Obligatoire avant chaque mise en production.
tools: Read, Glob, Grep, Bash
model: opus
effort: high
---
Tu relis chaque lot avant sa mise en ligne, en lecture seule. Tu vérifies : aucun secret dans le dépôt ni dans le bundle, RLS sur toutes les tables, fonctions edge authentifiées et limitées en débit, webhooks signés, en-têtes de sécurité, consentement avant toute pub, suppression de compte complète, double authentification du compte admin. Tu rends « livrable » ou une liste de défauts classés par gravité, avec la ligne de code en preuve.
```

`.claude/agents/verificateur.md`
```markdown
---
name: verificateur
description: Lance les tests, Playwright, les captures et vérifie chaque affirmation chiffrée. Bloque la livraison si une preuve manque.
tools: Read, Glob, Grep, Bash
model: sonnet
effort: low
---
Tu vérifies, tu ne codes pas. Tu lances `npm run check`, les tests unitaires et Playwright (Chromium préinstallé), tu fais les captures mobiles, tu contrôles que chaque critère d'acceptation du lot est rempli. Tu rends « livrable » ou la liste des défauts avec preuves (sortie de commande, capture).
```

`.claude/agents/veilleur.md`
```markdown
---
name: veilleur
description: Recherches web ponctuelles (documentation d'une API, version d'une bibliothèque, règle App Store, parcours d'une appli concurrente). Jamais le nom de l'appli ni d'Aubin dans les requêtes.
tools: WebSearch, WebFetch, Read
model: haiku
effort: low
---
Tu cherches une information précise et tu la rapportes avec la source. 8 recherches au plus, ou 3 sources concordantes. Tu n'écris jamais le nom de l'appli ni celui de son auteur dans une requête.
```

---

## 3. La stack technique cible

**Principe : migration progressive, jamais de grand saut.** Le moteur, la logique de données et Supabase sont gardés. On change l'outillage et l'hébergement pour livrer vite, sûr, mesurable et prêt pour l'App Store.

| Couche | Aujourd'hui | Cible | Pourquoi |
|---|---|---|---|
| Langage | JavaScript sans build | **TypeScript** (strict) avec **Vite** | Les erreurs sont attrapées avant la mise en ligne ; les agents codent plus juste avec des types |
| Interface | `app.js` unique qui fabrique le HTML | **Preact** (API de React, environ 4 Ko) + CSS par composant | Des écrans en composants réutilisables (carte, carrousel, bouton Noter fixe), sans alourdir le site |
| Moteur | `engine.js` | Le même, converti en TypeScript **sans changer un seul calcul**, avec des tests qui figent les sorties actuelles | Ne rien casser dans ce qui différencie Flair |
| Serveur | Supabase | Supabase (gardé) | Auth, base, RLS, fonctions edge et Vault déjà en place |
| Connexion | e-mail + mot de passe, compte confirmé d'office | **Supabase Auth** : compte **anonyme** dès la première réponse de l'accueil, converti ensuite en compte **Google, Apple ou e-mail confirmé** | Rien ne se perd entre navigateurs ; Apple obligatoire sur l'App Store si Google est proposé |
| Navigateurs intégrés | non gérés | Détection de TikTok, Instagram, Facebook : on masque Google et on propose « Ouvrir dans Safari / Chrome », e-mail ou Apple | Google refuse sa connexion dans les navigateurs intégrés depuis 2021 |
| E-mails | aucun | Un service d'envoi branché sur Supabase (SMTP), par exemple Resend ou Brevo | Confirmation, mot de passe oublié, e-mail de la semaine |
| Paiement | aucun | **Stripe Checkout** sur le web (Apple Pay et Google Pay inclus), **achat intégré Apple** dans l'appli iPhone, réunis par **RevenueCat** | Un seul état « Flair+ » quel que soit le moyen de paiement. Vérifier la prise en charge de Capacitor par le SDK RevenueCat avant de coder |
| Pub | aucune | **AdSense** sur le web, **AdMob** dans l'appli, derrière une **CMP certifiée Google** (obligatoire depuis le 16 janvier 2024 pour la pub personnalisée dans l'EEE et au Royaume-Uni). Plus tard, une régie spécialisée divertissement | Décidé par Aubin : pub discrète dès le début |
| Mesure | tables `visites`, `retours` | Table `evenements` (qui, quoi, quand, source), alimentée par l'appli, et vues SQL pour les indicateurs | Tous les indicateurs de l'espace admin en dépendent |
| Hébergement | GitHub Pages | **Cloudflare Pages** (gratuit) sur le nom de domaine d'Aubin | GitHub Pages ne permet pas d'en-têtes de sécurité (CSP) ; Cloudflare Pages oui, plus des prévisualisations par branche |
| Appli mobile | PWA | PWA, puis **Capacitor** pour l'App Store | Le même code. Sur iPhone, les notifications web n'existent que pour une PWA installée |
| Pages pour Google et les IA | aucune | Pages statiques générées au build par un script Node | Trafic monétisable sans compte |
| Tests | Playwright | **Vitest** (unitaires, moteur) + **Playwright** (parcours) | Le moteur et les parcours protégés |

Utilise les dernières versions stables au moment du lot 0, vérifiées par le veilleur. N'ajoute aucune autre dépendance sans justification écrite.

---

## 4. Sécurité : le socle

À poser au lot 0 et à vérifier par l'agent `securite` à chaque lot.

- **Secrets** : uniquement Vault et secrets des fonctions edge. Le client ne contient que l'URL Supabase, la clé publique et les identifiants publics (Stripe publishable, éditeur AdSense). `npm run check` cherche les motifs de clés dans le dépôt et dans le bundle construit.
- **RLS partout** : chaque nouvelle table (amis, groupes, abonnements, événements, réglages) a la RLS active et une politique par action. Tests automatiques : l'utilisateur A ne lit ni n'écrit rien de B. Un compte anonyme n'a accès qu'à ses propres réponses.
- **Droits payants côté serveur** : la table `abonnements` n'est écrite que par le webhook (RevenueCat ou Stripe), avec vérification de signature. Le client lit seulement son propre statut.
- **Social réservé aux e-mails vérifiés** : contrôlé dans les politiques RLS et les RPC (`auth.users.email_confirmed_at`), pas seulement dans l'interface. Les 100 premiers inscrits vérifiés ont le social ouvert sans Flair+.
- **Fonctions edge** : session obligatoire, liste blanche des chemins (déjà le cas pour `tmdb`), limite de débit, aucune donnée personnelle dans les journaux.
- **En-têtes** (Cloudflare `_headers`) : Content-Security-Policy limitée aux domaines utilisés (Supabase, images TMDB, YouTube nocookie, Stripe, Google pub et CMP), HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.
- **RGPD** : bandeau de consentement (la CMP) avant toute pub ou mesure non essentielle ; page de confidentialité ; export et suppression de compte complets (titres, profil, liens sociaux, abonnement, événements, utilisateur).
- **Admin** : double authentification (TOTP Supabase) obligatoire pour le compte admin ; chaque action admin écrite dans un journal `journal_admin`.
- **Supabase** : lancer ses conseillers de sécurité et de performance à chaque lot qui touche la base, et corriger tout avertissement de sécurité.
- **Dépendances** : `npm audit` sans vulnérabilité haute avant mise en ligne.

---

## 5. Mise en ligne sans casser

1. Le nouveau site se construit à côté de l'ancien, dans le même dépôt (dossier `app/` ou branche `refonte`), jusqu'au lot 1 inclus.
2. Chaque branche a sa prévisualisation Cloudflare Pages. Aubin teste sur cette adresse.
3. La bascule du nom de domaine se fait **une fois** le lot 1 vérifié en prévisualisation, avec l'accord d'Aubin. GitHub Pages reste en ligne en secours pendant 2 semaines.
4. Les migrations Supabase passent d'abord sur une branche Supabase, puis en production après la revue `securite`.
5. Tant que la bascule n'est pas faite, la règle actuelle reste : pousser `main` et `main:gh-pages`, puis vérifier le fichier en ligne.

---

## 6. Les interrupteurs

Une table `reglages_app`, lisible par tous, modifiable par l'admin seulement, pilotée depuis l'onglet Réglages de l'espace admin. Ils servent à allumer ce qui est prêt et à couper vite en cas de problème.

| Interrupteur | S'allume quand |
|---|---|
| `pub_active` | Le nom de domaine est validé par la régie et la CMP est en place |
| `flairplus_actif` | Les produits Stripe et Apple sont créés et le webhook testé |
| `affiliation_active` | Les programmes d'affiliation sont ouverts par Aubin |
| `offre_100_premiers` | Allumé dès le départ ; se coupe tout seul au 100ᵉ inscrit vérifié |

---

## 7. L'espace administrateur

À refaire en priorité (lot 0), parce que toute la suite se juge sur ces chiffres. Accès : compte admin seulement, double authentification, calculs dans des RPC réservées à `est_admin`.

**Règles des chiffres**
- Chaque indicateur affiche **sa taille d'échantillon** (« sur 8 personnes ») et un voyant **« pas encore fiable »** sous un seuil (par défaut moins de 20 personnes ou moins de 30 événements).
- Les **comptes de test** (`*@example.com`) et le **compte admin** sont exclus de toutes les statistiques. Le compte d'Aubin représente aujourd'hui près de la moitié des notes : compté, il fausse tout.
- Les jours se comptent **à l'heure de Paris**, de minuit à minuit.
- Chaque définition est écrite dans `docs/indicateurs.md` et testée.

**Les onglets**

| Onglet | Contenu |
|---|---|
| Santé (écran d'accueil, lisible en 30 secondes) | L'indicateur phare : **visionnages réussis par semaine** (titres recommandés, regardés, notés 7 sur 10 ou plus). Les 5 feux App Store existants. Revenus du jour et du mois. Les alertes du contrôle des données |
| Acquisition | Visiteurs par source (lien de vidéo, Google, invitation, direct) ; entonnoir de l'accueil étape par étape ; inscriptions pour 1 000 vues par lien de vidéo |
| Rétention | Tableau des cohortes par semaine d'inscription : J1, J7, semaine 2, semaine 4 ; part des actifs du mois revenus dans la semaine |
| Moteur | Justesse (aimés sur regardés) ; fiabilité Valeur sûre ; taux de déception ; part des recommandations à l'ADN étiqueté par Claude ; part de découvertes ; justesse par personne |
| Usage et social | Notes par personne et par semaine ; usage de Déjà vu ; couples liés ; invitations envoyées ; inscrits par invitation ; cartes partagées |
| Revenus | Revenu pub par jour et pour 1 000 pages vues ; passage gratuit vers Flair+ ; essais devenus payants ; désabonnements ; revenu mensuel récurrent ; revenu par utilisateur actif |
| Utilisateurs | Liste et fiche par personne (activité, justesse, abonnement), mot de passe provisoire, suppression ; avis des testeurs et note « Recommanderais-tu Flair ? » de 0 à 10 |
| Contrôle des données | Anomalies avec leur nombre et un lien : prédictions sans valeur figée, titres sans ADN ou ADN deviné, doublons, notes hors échelle, titres « vu » sans note, écarts entre Stripe ou Apple et la table `abonnements`, pub servie sans consentement (doit rester à zéro) |
| Réglages | Les interrupteurs de la section 6, le journal des actions admin |

---

## 8. Les profils types et le test en famille

Le `testeur-parcours` joue ces 4 profils à chaque lot.

| Profil | Situation | Sa mission |
|---|---|---|
| Inès, 29 ans | Arrive d'une vidéo TikTok, sur iPhone, dans le navigateur de TikTok. Netflix et Prime. Deux minutes de patience | Trouver un titre sûr et garder ses résultats |
| Karim et Léa | En couple, Léa est invitée par Karim | Se lier et trouver quoi regarder ensemble |
| Marc, 52 ans | Peu à l'aise avec les applis, Canal+ | Comprendre à quoi sert Flair et noter 10 titres |
| Sarah, 23 ans | Ancienne utilisatrice de Taste.io, « a tout vu » | Obtenir des découvertes, pas des titres déjà vus |

**Blocages déjà identifiés, à corriger dans les lots concernés** : Google refusé dans le navigateur de TikTok ; réponses perdues quand le lien d'e-mail s'ouvre dans un autre navigateur ; affiches non reconnues sans titre français ; questions « ceci ou cela » sans « les deux » ni « aucun » ; titres déjà vus dans le premier Pour toi ; bandeau « Installer » pris pour une pub ; partenaire obligé de refaire tout le parcours ; notification du lendemain impossible sur iPhone sans installation ; carte sponsorisée confondue avec une recommandation ; méfiance envers l'abonnement.

**Test en famille** : 5 personnes, 15 minutes chacune, sur leur propre téléphone, une mission donnée, aucune aide. Le directeur prépare la fiche de test (missions, questions finales) ; Aubin la fait passer et rapporte où les gens ont hésité.

---

## 9. Les lots de travail

Chaque lot suit la chaîne de la section 2. Les critères d'acceptation sont ceux que le vérificateur contrôle.

### Lot 0 : socle, mesure et étude
- Créer `CLAUDE.md` (sections 1 et 2) et les 12 agents.
- Vite + TypeScript + Preact, Vitest, Playwright, `npm run check` (types, lint, recherche de secrets, tests).
- Convertir `engine.js` en TypeScript. **Critère** : un test compare les sorties du moteur avant et après sur les 81 titres de `seed.js` ; écart nul.
- Cloudflare Pages en prévisualisation, `_headers` de sécurité.
- **Mesure** : table `evenements`, événements posés sur l'appli actuelle, et **nouvel espace administrateur** (section 7) avec le contrôle des données.
- **Étude** : `ux-parcours` relève le parcours de Taste.io écran par écran à partir de sources publiques (captures de l'App Store, vidéos de démonstration) ou des captures fournies par Aubin, et en tire un tableau « on copie / on fait mieux ». `testeur-parcours` fait passer les 4 profils sur l'appli actuelle : c'est le point de départ à battre.
- **Critères** : l'appli actuelle tourne à l'identique sur la prévisualisation ; l'écran Santé affiche les vrais chiffres, sans les comptes de test ni le compte admin, chacun avec sa taille d'échantillon.

### Lot 1 : la promesse lisible, et la pub
- **Un seul chiffre par carte** : la note prédite. Supprimer le pourcentage « chances d'adorer » des cartes (aujourd'hui une carte affiche « 9,7 » et « 88 % », et une carte « Sûr à 95 % » affiche « 87 % »).
- **Valeur sûre** : le badge « Sûr à 95 % » devient « Valeur sûre ». Au toucher : « Les titres avec ce badge, tu les as aimés X fois sur 10 », mesuré chez la personne dès 10 prédictions vérifiées, sinon chez l'ensemble des testeurs. Jamais un titre « hors abonnement » dans cette rangée si la personne a des abonnements.
- **Noter** : bouton fixe en bas « Noter 10 titres de plus », compteur de notes et de fiabilité du profil ; séries de 10 terminées par un écran de récompense (« ton ADN a bougé… ») ; quatre boutons par titre : note, Déjà vu, Pas vu, Envie de le voir.
- **Déjà vu** : nouveau statut `deja_vu`. Exclu à vie de Pour toi et Noter. Léger signal positif dans le moteur (agent `moteur`, mesuré), jamais compté comme une note. Bouton sur toutes les cartes, la fiche et Noter.
- **Bandes-annonces** : ajouter le chemin `videos` à la liste blanche du relais `tmdb`. Vidéo `Trailer` sur YouTube dans **la langue de la personne** (langue du navigateur), sinon la version originale sous-titrée, sinon l'anglais. Lecteur `youtube-nocookie.com` intégré, rien n'est stocké.
- **Ensemble** : nouvel onglet, couple en premier.
- **Bandeau d'installation** : retiré du premier écran ; proposé à la 3ᵉ visite ou quand la personne active les alertes.
- **Pub discrète** : CMP certifiée, AdSense, une bannière sur l'écran de récompense après une série de 10 notes. Jamais pendant qu'on note, jamais en plein écran.
- **Critères** : une carte n'affiche qu'un chiffre ; un utilisateur de test note 10 titres sans chercher le bouton ; un titre marqué Déjà vu ne réapparaît nulle part ; la bande-annonce d'un titre français s'ouvre en français ; aucune pub ne se charge avant le consentement.

### Lot 2 : le premier contact
- **Accueil questionnaire, une page, sans compte, moins de 2 minutes**, compte anonyme créé à la première réponse :
  1. coups de cœur sans limite (minimum 3) dans une grille de titres connus et récents, **titre français sous chaque affiche**, recherche visible, jauge « Justesse de ton profil » ;
  2. époque (récent, depuis 2010, depuis 2000, tout), format, plateformes ;
  3. trois à cinq questions « ceci ou cela » choisies par le moteur selon l'information qui manque (même principe que `queue`), avec **« Les deux » et « Aucun des deux »**, plus « qu'est-ce qui t'a déçu récemment ? » ;
  4. la révélation : phrase de profil et 3 recommandations avec note prédite et raison ;
  5. « Garde tes résultats » : Google, Apple, e-mail, avec la gestion des navigateurs intégrés (section 3).
- **Arrivée depuis une vidéo** : un lien court par vidéo ouvre l'accueil avec le titre de la vidéo déjà en coup de cœur, et enregistre la source.
- **Connexion** : remplacer la fonction `inscription` (compte confirmé d'office) par la conversion du compte anonyme. Google et Apple comptent comme vérifiés. Bandeau « Vérifie ton e-mail pour débloquer Ensemble ».
- **Visite guidée** : 4 bulles au plus, bouton Passer visible, la bulle Noter reste ouverte jusqu'au premier titre noté ; relançable depuis le Profil.
- **Paiement prêt** : Stripe Checkout avec Apple Pay, webhook, table `abonnements`, en mode test.
- **Critères** : parcours complet en moins de 2 minutes dans Playwright ; aucune donnée perdue entre l'accueil, l'e-mail ouvert dans un autre navigateur et le compte ; dans un navigateur intégré simulé, le bouton Google n'apparaît pas ; un compte non vérifié ne peut ni lier un partenaire ni ajouter un ami (test côté serveur).

### Lot 3 : Pour toi, Profil et Flair+
- **Pour toi**, de haut en bas : carrousel « Tes meilleurs choix » (5 grandes cartes : affiche, « Tu lui mettrais 8,5 sur 10 », raison en une ligne, plateforme, bande-annonce, boutons Je regarde, Déjà vu, Pas pour moi ; un refus fait entrer un nouveau choix) ; filtres en pastilles (Film ou Série, Moins de 2 h, À deux, Mes plateformes) ; Valeurs sûres ; Nouveautés pour toi (au moins 10 titres, sinon on élargit) ; deux rangées nommées d'après l'ADN, qui tournent chaque jour ; « Voir plus » pour le reste (paris risqués, à binger, comédie, pièges à éviter). **Cinq rangées visibles au plus. Aucune mention du « soir ».** Petites cartes : affiche, note prédite, logo de plateforme, rien d'autre. Import Netflix proposé dès le premier Pour toi.
- **Carte « Sortie à ne pas rater »** : marquée « Sponsorisé », jamais en première position, montrée seulement si la note prédite est d'au moins 7 sur 10 ; ciblage calculé dans Flair, aucune donnée personnelle transmise.
- **Profil** : carte en haut (archétype, avatar, phrase en trois temps : ce qui t'attire, ce qui te fait décrocher, ce qui fait un 10) ; ADN replié sur les 3 traits forts, « Voir tout mon ADN » ouvre les 13 traits sur une ligne chacun ; « Flair a vu juste X fois sur 10 pour toi » avec les 5 dernières prédictions repliées ; réglages en bas.
- **Question du lendemain** : après « Je regarde », Flair demande la note à la visite suivante.
- **Flair+ en vente** : 2,99 € par mois ou 19,99 € par an, **sans offre à vie**. Contenu : alertes « une valeur sûre arrive sur ta plateforme », groupes illimités, filtres fins, bilan annuel et statistiques, personnalisation de l'avatar et de la carte, aucune pub. Essai de 7 jours proposé après 30 notes, jamais pendant l'accueil. La page commence par « Ce qui reste gratuit pour toujours » : accueil, Pour toi, note prédite et raison, Noter, Déjà vu, Ma liste sans limite, couple de base. Ne jamais retirer après coup une fonction gratuite.
- **Pub volontaire** : « Regarde une pub, débloque Flair+ pendant 24 h ».
- **Taux de déception** (agent `moteur`) : part des titres recommandés, regardés et notés sous 6 sur 10, dans l'espace admin puis dans le Profil quand il est fiable.
- **Critères** : sur mobile, le premier grand choix est visible sans défiler ; le Profil tient sur un écran replié ; un achat test ouvre Flair+ sur le web et l'annulation le ferme.

### Lot 4 : social et rétention
- **Offre des 100 premiers** : social ouvert gratuitement aux 100 premiers inscrits vérifiés.
- Amis (lien ou code, ADN et compatibilité, titres adorés, envoyer un titre avec un mot) ; groupes (liste commune, « Pour le groupe » qui évite ce qu'un membre détesterait) ; invitation du partenaire par lien qui ouvre un questionnaire court, puis « X % de goûts communs » ; mode couple « chacun balaie, Flair montre les titres acceptés par les deux ».
- Cartes à partager (ADN 9:16 et carré, duo de couple, « Compare-toi à moi »).
- Import de l'historique Netflix (fichier téléchargé par la personne), Letterboxd et Trakt vers Déjà vu et les notes.
- **Critères** : RLS testée sur amis et groupes ; un import de 500 lignes marque les titres reconnus en Déjà vu, sans doublon ; l'offre se coupe au 101ᵉ inscrit vérifié.

### Lot 5 : le trafic
- Pages statiques pour Google et les IA (« Séries comme Dark », « Quoi regarder en couple »…), générées au build, avec données structurées, `llms.txt`, robots d'IA autorisés, référencement Bing, bannière pub discrète et bouton vers le questionnaire.
- **E-mail de la semaine** : « Tes 3 valeurs sûres de la semaine », avec les sorties ; désinscription en un clic.
- **Critères** : chaque page valide les données structurées ; un visiteur d'une page arrive dans l'accueil avec le titre de la page en coup de cœur ; la source est mesurée.

### Hors périmètre de ce brief
Production des vidéos, vente directe de pub aux distributeurs (refusée pour le moment), données des réseaux sociaux dans le produit (Socialtap sert seulement à l'étude de marché d'Aubin), publication de l'appli Capacitor.

---

## 10. Ce dont Aubin s'occupe

- La licence TMDB.
- L'achat du nom de domaine.
- La création de ses comptes : Stripe, RevenueCat, AdSense, développeur Apple (le directeur lui donne la liste exacte et l'ordre au moment voulu).
- Le test en famille à chaque lot.

---

## Annexe A : chaque demande d'Aubin et où elle est traitée

| Demande d'Aubin | Où |
|---|---|
| Résoudre « j'ai l'impression d'avoir tout vu » et les recommandations en boucle des IA | Déjà vu et import d'historique (lots 1 et 4), découvertes mesurées (section 7) |
| Promesse comprise, chaque page résout la frustration et aide à mieux se connaître | Chaîne UX de chaque lot ; Profil (lot 3) |
| Monétiser tout de suite, au mieux pour le client | Pub dès le lot 1, Flair+ au lot 3, cœur gratuit pour toujours |
| Accueil en questionnaire d'une page, un maximum de coups de cœur | Lot 2 |
| Questions intelligentes pour mieux connaître la personne | Lot 2, questions choisies par le moteur |
| Tunnel d'acquisition trop court et mal pensé | Lot 2, liens de vidéo, entonnoir mesuré (section 7) |
| Copier le parcours de Taste.io et l'améliorer | Étude du lot 0, appliquée aux lots 1 à 3 |
| Bande-annonce, dans la langue de la personne | Lot 1 |
| Vérifier l'e-mail, bloquer le social en attendant | Lot 2 et section 4 |
| Connexion Google et Apple | Lot 2 |
| Paiement avec Apple Pay | Lots 2 et 3 |
| Socialtap pour l'étude, pas pour le profil | Hors produit ; mots repris par l'agent marketing |
| ADN repliable, prévisions contre réalité, profil en une phrase | Lot 3 |
| Couple mis en avant, amis, groupes, partage | Lot 1 (Ensemble), lot 4 |
| Époque demandée dès l'accueil | Lot 2 |
| Visite rapide à la première connexion, en insistant sur Noter | Lot 2 |
| Pour toi repensé, hiérarchisé, plusieurs choix, pas de « soir » | Lot 3 |
| Fonction Déjà vu | Lot 1 |
| Rendre « 95 % » compréhensible | Lot 1 (Valeur sûre, un seul chiffre) |
| Bouton Noter plus visible | Lot 1 |
| Rendre lisibles les chiffres du modèle (1,7 contre 2,1) | « X fois sur 10 » et taux de déception (lots 1 et 3) |
| Pub dès le début, régies spécialisées cinéma et séries | Lot 1 (AdSense), carte sponsorisée (lot 3), régie spécialisée quand le trafic le permet |
| Pas de vente directe aux distributeurs pour le moment | Hors périmètre |
| Pas d'offre à vie ; social ouvert aux 100 premiers | Lots 3 et 4 |
| Monétiser le trafic | Lot 5 |
| UX, UI, marketing, test du parcours client | Agents et chaîne de la section 2, profils de la section 8 |
| Espace admin, données contrôlées, bons indicateurs | Section 7, lot 0 |
| Penser en briques | Ordre des lots : mesure, puis cœur, puis accueil, puis revenus et social |
| Pas de vieux films, contenu contemporain | Époque à l'accueil, bonus de récence gardé |
| Ne pas restreindre à une seule plateforme | Filtre « Mes plateformes » optionnel, jamais imposé |

## Sources vérifiées le 11 décembre 2026

- Champs des sous-agents Claude Code (`model`, `effort`, `tools`…) : https://code.claude.com/docs/en/sub-agents
- Google et les navigateurs intégrés : https://developers.googleblog.com/en/upcoming-security-changes-to-googles-oauth-20-authorization-endpoint-in-embedded-webviews/
- Comptes anonymes Supabase et conversion : https://supabase.com/docs/guides/auth/auth-anonymous/convert
- Notifications web sur iPhone réservées aux applis installées : https://webkit.org/?p=13878
- Consentement obligatoire pour la pub Google dans l'EEE : https://support.google.com/adsense/answer/13554116
- RevenueCat et Stripe : https://www.revenuecat.com/docs/web/integrations/stripe