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
- **Lot 6** (dettes avant la bascule, décidé le 13 décembre avec Aubin, une conversation, mode économe, branche `lot6`) : à faire.
  1. Sécurité du lot 4 : D3 (blocage d'une personne), D9 (plafonds sans verrou) ; relire D5 avant de vendre Flair+.
  2. Réécrire les 4 attendus périmés de `supabase/tests/lot4_social.sql` ; la même transaction annulée doit passer à 100 %.
  3. Pages « Comment ça marche » et « Mentions légales » (statiques, générées au build comme les 14 pages ; éditeur et adresse : laisser un champ à remplir par Aubin, ne rien inventer) ; les liens des pages du lot 5 y pointent.
  4. Déployer les fonctions edge `desabo` (verify_jwt = false) et `email-semaine` (le déploiement est autorisé, `dry_run` par défaut ; `desabo/page.ts` importe `../email-semaine/rendu.ts` : déployer en copiant `rendu.ts`). Aucune tâche planifiée, aucun envoi réel (il manque les secrets d'Aubin).
  5. Retirer `email_semaine_*` de la liste blanche des événements appelables par un client, et limiter la lecture de `semaine` et `email_semaine` par le partenaire lié (mineurs de la revue du lot 5).
  6. Petits défauts d'ergonomie du Profil (zones tactiles : « Grille stricte », « Tout le catalogue », « Importer », liens TMDB et JustWatch, affiches des petites cartes).
  7. Mesure par l'agent `moteur` du « X % de goûts communs » avant de le mettre en avant (sinon le laisser discret).
  8. Fin de lot : contrôle unique, passation, mise en ligne de la préversion, liste pour Aubin. Ne pas allumer d'interrupteur, ne pas toucher au compte d'Aubin (262 titres constatés le 13 décembre, à lui de confirmer).
