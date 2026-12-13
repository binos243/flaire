# Passation entre conversations

Aubin a demandé, le 12 décembre 2026, **une nouvelle conversation Claude Code par lot**, pour économiser les tokens : chaque conversation part de `CLAUDE.md`, du brief et de ce fichier, sans l'historique des précédentes. Mets ce fichier à jour à la fin de chaque lot (section « État »).

## Démarrer une conversation de lot

1. Lis `CLAUDE.md` (règles absolues, équipe, **mode économe**), puis ce fichier, puis la section du lot dans `docs/brief-refonte.md` (§9).
2. Travaille sur la branche `lotN` (créée depuis `main`). Commite et pousse souvent sur cette branche, jamais de travail non vérifié sur `main`.
3. Réponds à Aubin en français simple, rapports courts. Il a délégué les choix de goût : tranche toi-même et note-les dans « Décisions du directeur » du document concerné.
4. Les outils Supabase (MCP) restent dans la conversation principale : les sous-agents écrivent les migrations et les tests, le directeur les applique.

## Repères techniques

- **Projet Supabase** `asiqgjhrxjzstkvlntsq`. Code `security definer` dans le schéma `prive`, relais `public` en `security invoker`. `exiger_admin_fort()` (admin et double authentification), `population_reelle()` (exclut `@example.com`, admin et anonymes), `population_premier_contact()` (garde les anonymes), `flair_ind()`, `flair_part()`.
- **Tests SQL** : `supabase/tests/*.sql`, passés avec `execute_sql` sous la forme `begin; … ; rollback;`.
- **Fonctions edge** déployées : `tmdb` (v4, limite 240 par minute et 3 000 par heure par compte), `compte` (v3), `inscription` (v2, crée encore des comptes confirmés pour l'ancienne appli). **Pas encore déployées** (attendent le compte Stripe d'Aubin) : `stripe-webhook`, `paiement`, `portail`, et la nouvelle `compte` qui annule l'abonnement Stripe.
- **Interrupteurs** (`reglages_app`) : `flairplus_actif`, `pub_active`, `sponsorise_actif`, `affiliation_active`, `connexion_google`, `connexion_apple` sont **éteints** ; ne jamais les allumer en production pour un test.
- **Appli** : `app/` (Vite, TypeScript, Preact). Les écrans neufs sont des îlots (`app/src/ilots/`), l'ancien code est dans `app/src/legacy/`. `npm run check` dans `app/` = types, lint, recherche de secrets, `legacy-drift` (la racine `js/` reste figée), vitest, golden du moteur (doit rester identique à l'octet).
- **e2e** : `cd app && npx playwright test --trace off`. Ils créent de vrais comptes `@example.com` sur Supabase.
- **Nettoyage après les tests** : détacher les événements (`update evenements set user_id = null` pour ces comptes), supprimer `titres` et `profils` des comptes anonymes ou `@example.com` non admin, puis `auth.users` avec le même filtre. Contrôle : 8 vrais inscrits (ou plus s'il y en a de nouveaux), et 242 titres pour le compte d'Aubin (lecture seule, jamais modifié).

## Mise en ligne de la préversion

1. Fusionner la branche du lot dans `main`.
2. `cd app && npm run build:preview`, puis commiter `preview/`.
3. `git push origin main`, puis `git push origin main:gh-pages`.
4. Vérifier en ligne : `https://binos243.github.io/flaire/preview/index.html` doit charger le même fichier `assets/main-….js` que la construction locale, et le `js/app.js` de la racine en ligne doit avoir la même empreinte qu'en local (le site de la famille n'a pas bougé).

## Ce qu'Aubin doit faire (à lui redonner à la fin de chaque lot, sans bloquer)

1. Dans Supabase : ajouter l'adresse de retour `https://binos243.github.io/flaire/preview/**`, coller les deux modèles d'e-mail de `docs/lot2-gabarits-email.md`, durée du code e-mail 900 secondes.
2. Brancher un service d'envoi d'e-mails (Brevo ou Resend) ; sans lui, les e-mails ne partent qu'à lui.
3. Activer la double authentification sur son compte admin.
4. Faire tester 5 proches sur la préversion, 15 minutes chacun, sans aide.
5. Acheter un nom de domaine, puis créer le compte Cloudflare.
6. Créer un compte Stripe en mode test : clé limitée (Abonnements et Portail client en écriture), enregistrer les réglages du portail (annulation, ajout d'un moyen de paiement), relances sur 1 semaine puis annulation.
7. Plus tard : Google Ad Manager ou AdMob (pub volontaire), comptes Google Cloud et Apple Developer (boutons Google et Apple).
8. Question en attente : remplacer son code de partenaire (ancien format court) par un code de 10 signes ? On ne touche pas à son compte sans son accord.
9. Les alertes Flair+ demandent une tâche planifiée côté serveur : il faut son accord explicite (règle 6).
10. Compléter les champs « [À compléter : … ] » de la page Mentions légales (éditeur, adresse, e-mail de contact, hébergeur, directeur de publication) : dis-les-moi, je les écris.
11. Pour l'e-mail de la semaine : secrets `EMAIL_API_KEY`, `EMAIL_FROM`, `EMAIL_ADRESSE_POSTALE` dans les secrets des fonctions edge (via le tableau de bord Supabase), puis un envoi d'essai à toi seul ; et un nom de domaine à toi pour que la page de désinscription s'affiche correctement.
12. Dire si on fait un écran « Bloquer une personne » (le serveur est prêt).

## État

- **Lots 0, 1, 2** : terminés, en ligne sur la préversion.
- **Lot 3** : terminé le 12 décembre, en ligne sur la préversion (branche `lot3` fusionnée dans `main`). Rapport, preuves et défauts corrigés : `docs/lot3-controle.md`.
  - Pour toi (carrousel « 1 / 5 », 4 rangées au plus, Voir plus, Trier mes prochains choix, filtres, Envie du moment), question du lendemain, carte sponsorisée (éteinte), Profil (archétype, ADN, « vu juste », déception si fiable), Flair+ (page, essai, rappel J-2, offre à 30 et 60 notes, **éteint**), pub volontaire (construite, **éteinte**), écrans admin des campagnes sponsorisées et de `admin_pourtoi()`.
  - Serveur : migration `lot3_pourtoi` appliquée et testée (35 + 67 + 41 + 46 tests SQL) ; revue de sécurité : feu vert de la préversion.
  - **Conditions avant d'allumer les interrupteurs** (le détail est dans `lot3-controle.md`) : `sponsorise_actif` demande de ne compter qu'un événement par personne, campagne, action et jour dans `admin_sponsorises` ; `pub_active` demande la vérification serveur signée de la régie dans `pub_debloquer()`. `flairplus_actif` attend le compte Stripe d'Aubin et le test du `lot3-serveur.md` §4.
  - Mesure « moins connus devant » (pour Sarah) : mesurée, sans gain, laissée débranchée (`docs/moteur-lot3.md`).
  - Détails d'ergonomie à reprendre (mineurs) : cases « Grille stricte » et « Tout le catalogue » du Profil (13 × 22 px), bouton « Importer » (26 px), liens TMDB et JustWatch (19 px), affiches des petites cartes (110 × 38 px), pastille d'une lettre sur les cartes sans libellé.
  - Les alertes Flair+ et « Préviens-moi » sont reportées : elles demandent une tâche planifiée, donc l'accord explicite d'Aubin.
- **Lot 4** : terminé le 12 décembre, en ligne sur la préversion (branche `lot4` fusionnée dans `main`). Plan : `docs/lot4-plan.md` ; parcours, textes et maquettes : `docs/lot4-parcours.md`, `lot4-textes.md`, `docs/maquettes/lot4/` ; serveur : `docs/lot4-serveur.md` ; contrôle : `docs/lot4-controle.md`.
  - Écrans : Ensemble avec Couple / Amis / Groupes (aucun onglet ajouté), liens `#/ami/CODE`, `#/groupe/CODE`, `#/i/CODE`, envoi d'un titre avec un mot, « Pour le groupe », « Chacun balaie », import Netflix / Letterboxd / Trakt, cartes à partager (ADN, Compare-toi à moi, Nous deux).
  - Serveur : migrations `lot4_social`, `lot4_evenements` et `lot4_securite` appliquées ; tests SQL `lot4_social.sql` (107, dont 4 attendus périmés par les correctifs de sécurité : à réécrire) et `lot4_securite.sql` (fumée). Revue de sécurité (Opus) : défauts D1 à D8 et D10 corrigés ; restent D3 (blocage d'une personne), D5 (le social reste ouvert à tout compte vérifié tant que `flairplus_actif` est éteint : choix du directeur), D9 (plafonds sans verrou).
  - Écarts connus : le questionnaire court de l'invité est l'accueil complet ; « X % de goûts communs » n'arrive qu'après la vérification du compte ; « Pour le groupe » n'utilise que la prédiction de la personne (les modèles des autres ne sont pas lisibles) ; sous 3 membres, les listes « à éviter » et « déjà vus » sont vides ; pas de point rouge sur Ensemble, pas de « Renvoyer le lien », pas de glisser pour balayer, pas de file hors connexion du balayage, « Changer mon code d'ami » sans bouton (la RPC `nouveau_code_ami` existe) ; Netflix donne seulement des Déjà vu ; le « X % » doit être mesuré par l'agent `moteur` avant d'être mis en avant.
  - **Conditions avant de vendre Flair+** : relire D5 (les groupes d'un compte sans Flair+ seront alors refusés par `social_reserve`).
- **Lot 5** : terminé le 13 décembre, en ligne sur la préversion (branche `lot5`). Textes et gabarit : `docs/lot5-parcours-textes.md` ; référencement : `docs/lot5-seo.md`.
  - **14 pages statiques** générées au build (`app/scripts/pages-seo.mjs`, `app/scripts/seo/`) : 8 « Séries comme X », 3 « Films comme X », 3 thématiques (couple, séries bouclées, ce soir sans prise de tête). HTML pur sans script, JSON-LD (ItemList, FAQPage, BreadcrumbList), bouton vers l'accueil avec `?src=seo-…&titre=…`, bannière pub réservée (aucun script de régie), `robots.txt` (robots d'IA et Bing autorisés), `sitemap.xml`, `llms.txt`. Trois pages ont un `src` raccourci (limite de 32 signes de `lireLien`) : `seo-series-night-manager`, `seo-series-bouclees`, `seo-ce-soir-sans-prise`. La source est mesurée par `p_source` de l'événement `visite` (déjà en place, visible dans `admin_acquisition`). Les pages n'ont pas de script : pas de mesure des vues de page (seulement l'arrivée dans l'appli).
  - **E-mail de la semaine** : migration `lot5_email_semaine` appliquée (consentement décoché par défaut, 3 valeurs sûres écrites par l'appli, lien de désinscription signé, clé `email_desabo_cle` créée dans le Vault) ; test SQL 61/61 (2 vérifications de test corrigées après coup : instantané de la requête). Case « Recevoir l'e-mail de la semaine » dans le Profil. Fonctions edge `desabo` et `email-semaine` écrites, testées (77 tests Node), **pas déployées** et **aucune tâche planifiée** (règle 6). Revue de sécurité (Opus) : feu vert du déploiement ; GET n'efface plus rien (bouton de confirmation), plus de réabonnement par lien. Restent : événements `email_semaine_*` encore dans la liste blanche appelable par un client (mineur) ; le partenaire lié peut lire `semaine` et `email_semaine` (mineur).
  - **Pour déployer** : `desabo` avec `verify_jwt = false` (le HTML de `*.supabase.co` est servi en texte brut : prévoir un nom de domaine à soi), `email-semaine` avec le secret `EMAIL_API_KEY`, `EMAIL_FROM`, `EMAIL_ADRESSE_POSTALE` ; `desabo/page.ts` importe `../email-semaine/rendu.ts` (déployer les deux dossiers ensemble ou copier `rendu.ts`). L'envoi réel exige `dry_run:false`. Les « sorties de la semaine » affichent « Rien de neuf… » faute de données.
  - Pas de pages « Comment ça marche » ni « Mentions légales » : les liens pointent vers l'accueil (à écrire avec les informations d'Aubin).
  - Mots interdits repérés dans l'ancien code (hors lot 5) : « L'IA qui prédit ta note » (accueil), « Ton ADN » (Profil).
  - `robots.txt`, `sitemap.xml` et `llms.txt` ne servent qu'à la racine d'un domaine : à la bascule, les placer à la racine.
- **Lot 6** : terminé le 13 décembre, en ligne sur la préversion (branche `lot6` fusionnée dans `main`). Mode économe.
  - **Sécurité serveur** : migrations `lot6_securite` et `lot6_securite_2` appliquées ; tests SQL `lot4_social.sql` **108/108** (attendus périmés réécrits : arrondi à 5, listes vides sous 3 membres, 30 appels par adresse), `lot6_securite.sql` **18/18**, `lot6_securite_2.sql` **5/5**. D3 : blocage d'une personne (`bloquer`, `debloquer`, `mes_blocages` : plus d'amitié, de lien de couple, d'ajout par code, d'envoi, ni d'adhésion à un groupe où se trouve la personne bloquée ; envois masqués chez qui bloque). D9 : verrous consultatifs par personne sur les plafonds (envois, amis, titres de groupe, balayage, codes faux). Liste blanche des événements sans `email_semaine_*`. Revue de sécurité (Opus) : défaut grave (le lien de couple contournait le blocage) corrigé, défauts moyens corrigés (groupes, envoi par lots), course `bloquer`/`ajouter_ami` corrigée.
  - **Limites connues du blocage** : les groupes déjà communs aux deux personnes restent en place ; `invitation_info` renvoie encore un prénom pour un code d'ami bloqué (on peut deviner qu'on est bloqué) ; **aucun écran** pour bloquer (les fonctions existent, l'interface reste à faire). `desabo` n'a pas de limite de débit (jeton de 256 bits, risque faible). Lecture de `semaine` et `email_semaine` par le partenaire lié : laissée telle quelle (il lit déjà tous les titres ; une protection par colonne casserait l'ancien site).
  - **Fonctions edge déployées** : `desabo` (sans vérification de JWT, le jeton signé fait foi) et `email-semaine` (version 2, simulation par défaut, 503 sans les secrets, 403 sans la clé de service). Aucune tâche planifiée, aucun envoi. Les copies déployées contiennent `rendu.ts` et `jeton.ts` dupliqués dans chaque dossier (imports relatifs locaux) ; le dépôt garde les imports `../`. La copie de `rendu.ts` déployée construit son expression de nettoyage avec `String.fromCharCode` (même comportement).
  - **Pages** : « Comment ça marche » et « Mentions légales » générées au build (16 pages au total, sitemap et llms.txt à jour, liens des 14 autres pages corrigés). Les mentions ont 5 champs « [À compléter : … ] » à remplir par Aubin (éditeur, adresse, e-mail de contact, hébergeur, directeur de publication) ; rien d'inventé.
  - **Zones tactiles** (≥ 44 px) : cases du Profil, Importer, liens TMDB et JustWatch, petites cartes ; test `e2e/lot6-zones.spec.ts`. Reste : lien « Ensemble » du Profil (72 × 22 px).
  - **« X % de goûts communs » : décision = rester discret** (`docs/moteur-gouts-communs.md`, script `app/scripts/gouts-communs.mjs`) : plancher à 74 % pour deux inconnus, instable sous 20 titres, classe mal les amis, pénalise les sévères. L'interface n'affiche plus de pourcentage : « N titres en commun », ou « Vos goûts se ressemblent » à partir de 20 titres et 85 %. Cartes à partager : « Vos goûts se ressemblent » / « On regarde à deux ».
  - Textes corrigés : « Votre ADN commun » devient « Vos goûts en commun », « voir ton ADN » devient « voir tes goûts » ; deux e2e périmés (titre de l'accueil) remis à jour.
  - **Contrôle final** : `npm run check` vert (274 tests) ; e2e complets 46 passés au premier passage, les 2 échecs étaient des textes périmés, corrigés puis revérifiés ; `lot3-profil` reste instable (`semerPredictions`, passe à la relance). Captures : `docs/captures/lot6/`. Nettoyage : 8 vrais comptes à la fin.
  - **Reste (hors lot 6)** : écran « Bloquer » ; alertes Flair+ (tâche planifiée, accord d'Aubin) ; secrets d'e-mail ; compte Stripe ; bascule (placer `robots.txt`, `sitemap.xml`, `llms.txt` à la racine d'un nom de domaine).
