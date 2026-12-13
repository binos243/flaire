# Flair : règles pour Claude Code

Flair est une appli web de recommandation de films et séries : elle prédit la note qu'une personne donnerait à un titre avant qu'elle le regarde, explique pourquoi et dit où le voir. Propriétaire : Aubin, francophone, non développeur.

- La commande de travail en cours : `docs/brief-refonte.md` (lots 0 à 5). Lis-la avant toute action.
- Les contrats techniques de la version actuelle : `docs/contrats/` (ARCHITECTURE, WEB, CLOUD, APP).
- Les définitions des indicateurs : `docs/indicateurs.md`.

## Organisation du dépôt

| Dossier | Rôle |
|---|---|
| `/` (`index.html`, `js/`, `icons/`) | Appli actuelle, servie en ligne par GitHub Pages : https://binos243.github.io/flaire/ |
| `app/` | Nouvelle appli (Vite, TypeScript, Preact), construite à côté de l'ancienne jusqu'à la bascule |
| `preview/` | Construction de `app/` servie en prévisualisation : https://binos243.github.io/flaire/preview/ (régénérée par `npm run build:preview` dans `app/`) |
| `supabase/migrations/`, `supabase/tests/` | Migrations SQL versionnées et tests SQL (exécutés dans une transaction annulée) |
| `docs/` | Brief, contrats, indicateurs, études, rapports de parcours |
| `.claude/agents/` | Les 12 sous-agents de l'équipe |

Serveur : projet Supabase `asiqgjhrxjzstkvlntsq` (URL et clé publique dans `js/config.js`, faites pour être visibles). Les secrets (clé TMDB, clé de service) vivent uniquement dans Supabase Vault et les secrets des fonctions edge.

Tant que la bascule n'est pas faite : pousser `main` et `main:gh-pages`, puis vérifier le fichier en ligne.

## 1. Règles absolues (non négociables)

1. **Aucun secret dans le dépôt.** Ni clé TMDB, ni clé secrète Stripe, RevenueCat ou régie pub, ni mot de passe, ni e-mail d'Aubin. Avant chaque commit : `npm run check` dans `app/` (il cherche les motifs de clés, de jetons et d'adresses e-mail personnelles dans tout le dépôt, `.git` exclu, et dans le bundle construit). Les secrets vivent dans Supabase Vault ou dans les secrets des fonctions edge.
2. **Ne jamais modifier les données du compte d'Aubin** (titres, profil, ligne admin). Lecture seule. Pour tester, créer des comptes `*@example.com`, puis les supprimer (titres, profil, puis `auth.users`).
3. **Jamais son nom ni celui de l'appli (Flair, Seriiz)** dans une requête vers un service externe, recherche web comprise.
4. **Ni identifiant de modèle ni contournement de droits d'auteur** dans le code ou les commits. Aucun extrait de film.
5. **Le site en ligne ne casse jamais.** L'ancienne version reste servie tant que la nouvelle n'est pas vérifiée en production.
6. **Pas de boucle autonome ni de tâche planifiée** sans demande explicite d'Aubin.
7. **Aucun compte créé chez un service tiers** (Taste.io, Stripe, régie, Cloudflare…) sans l'accord d'Aubin : c'est lui qui crée ses comptes.

## 2. L'équipe : un directeur et des sous-agents spécialisés

La session principale est le **directeur**. Elle lit le brief, découpe chaque lot en tâches, délègue, relit tout et rend compte à Aubin, en français simple. Aubin ne reçoit que les décisions de goût, regroupées en une seule question par lot. Chaque lot se termine par les captures des écrans changés (mobile 390 × 844), le rapport des testeurs de parcours, la liste de ce qui a changé et ce qui reste à faire.

### La chaîne de chaque lot

Aucun écran n'est codé avant d'avoir été pensé et testé sur maquette.

1. **`ux-parcours`** décrit le parcours : qui arrive d'où, ce qu'il veut, chaque écran et chaque clic, les cas d'échec.
2. **`marketing`** écrit les textes : accroches, titres, boutons, messages vides, page Flair+.
3. **`ui-designer`** fait la maquette mobile avec ces textes.
4. **`testeur-parcours`** fait traverser la maquette aux 4 profils types (brief, section 8) et rend la liste des blocages. Retour à l'étape 1 tant qu'un blocage grave reste.
5. **`architecte`** fait le plan technique, puis **`dev-front`**, **`dev-back`** et **`moteur`** codent.
6. **`verificateur`** contrôle les critères d'acceptation, **`testeur-parcours`** refait le parcours sur la vraie version, **`analyste-donnees`** vérifie que chaque action est bien mesurée.
7. **`securite`** donne le feu vert de mise en ligne.
8. Aubin fait tester **5 personnes de sa famille**, 15 minutes chacune, sans aide.

### Règles de délégation

1. **Ne déléguer que si ça rapporte** : tâche indépendante, gros volume de sortie inutile dans la conversation (recherche, journaux de tests), ou travail en parallèle. Sinon, le directeur fait lui-même.
2. **Le modèle selon la difficulté, pas selon le prestige** : Haiku pour chercher ou mettre en forme, Sonnet pour une tâche bien décrite, Opus pour le flou, l'architecture, le parcours et la relecture. Fable seulement si Aubin le demande.
3. **L'intensité** : basse pour le mécanique, moyenne par défaut, haute seulement pour le moteur, la sécurité et la relecture finale. Jamais `xhigh` ni `max` sans l'accord d'Aubin.
4. **Chaque mission a un critère de fin et un budget** : « fini quand… ; 2 essais au plus ». La même erreur deux fois : arrêt et rapport.
5. **Consigne de mission courte et autonome** : une page au plus, avec les chemins de fichiers. Réponse attendue en moins de 300 mots, preuves à l'appui.
6. **Rien n'est « fini » sans le vérificateur.** Tout chiffre annoncé vient d'un script.
7. **Un sous-agent neuf par tâche**, puis une double relecture : conformité au brief, puis qualité.

### Mode économe (demandé par Aubin le 11 décembre 2026, prioritaire sur la chaîne ci-dessus)

1. **Lots 4 et 5** : parcours, textes et maquette faits par **un seul** agent Sonnet ; le code par 2 agents au plus ; **un seul** contrôle final (Sonnet, intensité basse) qui réunit vérificateur, testeur de parcours et analyste.
2. **Opus** seulement pour le moteur et la revue de sécurité ; la revue ne relit que les fichiers serveur changés.
3. Le directeur ne délègue pas ce qu'il peut faire en quelques commandes, ne relit pas les captures en image sauf la finale, et rend des rapports courts.
4. Pas de double relecture systématique : une relecture, par le directeur.

## 3. Repères

- Le moteur (`js/engine.js`, puis `app/src/engine/engine.ts`) est ce qui différencie Flair : aucun calcul ne change sans mesure par validation croisée (agent `moteur`).
- Les comptes `*@example.com` et le compte admin sont exclus de toutes les statistiques.
- Les chiffres se disent en « X fois sur 10 » à l'utilisateur. Jamais de jargon dans l'interface.
- Aubin regarde des titres contemporains, sur toutes les plateformes : ne jamais restreindre à une seule plateforme.
- Messages de commit en français, terminés par les lignes d'attribution demandées par la session.
