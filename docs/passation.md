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
- **Lot 3** (branche `lot3`), état au 12 décembre :
  - Fait : textes (`lot3-textes.md`), plan (`lot3-plan.md`), maquettes (`maquettes/lot3/`), F0 (contrat ancien code / îlots), M1 (moteur `engine/pourtoi.ts`, `engine/profil.ts`, 209 tests verts, golden identique), B1 (fichiers écrits et testés sur un PostgreSQL local).
  - **À faire, dans cet ordre :**
    1. **Appliquer** `supabase/migrations/20261214090000_lot3_pourtoi.sql` avec `apply_migration` (nom `lot3_pourtoi`), puis passer `supabase/tests/lot3_pourtoi.sql` (67 tests) et `lot3_recommandes.sql` (35 tests) dans une transaction annulée.
    2. Mettre à jour deux anciens tests qui échoueront, c'est attendu : `lot3_flairplus.sql` (`mon_flairplus` a 5 clés au lieu de 4, `debloque_jusqua` en plus) et `admin_lot0.sql` (`ecart_abonnements` vaut 0 au lieu d'« indisponible »). Les repasser.
    3. Conseillers de sécurité Supabase : seules les alertes déjà connues (connexion anonyme) sont acceptées.
    4. F1 (Pour toi, question du lendemain, carte sponsorisée) et F2 (Profil, Flair+, offre d'essai, pub volontaire éteinte), en parallèle, sur Sonnet, selon `lot3-plan.md` §1, §5, §7 et les décisions de `maquettes/lot3/DECISIONS.md`. Contrat des événements fixé par B1 : `deja_vu.zone = 'carrousel'` pour un Déjà vu du carrousel ; `carrousel.vues` = nombre de cartes affichées ; `sponsorise.action` parmi `vue`, `je_regarde`, `pas_pour_moi`, `pourquoi`, avec `campagne` et `m`. Les écrans admin des campagnes sponsorisées et de `admin_pourtoi()` sont à ajouter (onglets existants de `app/src/admin/tabs.tsx`). Contrat F0 : `Flair.ilots.rafraichir` fait avancer la boîte `donnees` de `store.ts` ; `abonnement.ts` lit `mon_flairplus().actif`.
    5. Un seul contrôle final (Sonnet, intensité basse) : critères du §7 de `lot3-plan.md`, les 4 profils sur la vraie version, chaque événement vu dans `evenements`.
    6. Revue de sécurité (Opus) des seuls fichiers serveur changés au lot 3.
    7. Nettoyage des comptes de test, préversion, vérification en ligne, rapport court à Aubin avec captures et sa liste ci-dessus.
  - **Conditions avant d'allumer la pub volontaire** : `pub_debloquer()` ne vérifie pas encore que la pub a été vue ; il faut la vérification serveur de la régie (Ad Manager ou AdMob). Tant que `pub_active` est éteint, rien n'est exposé.
  - Mesure « moins connus devant » (pour Sarah) : mesurée, sans gain, laissée débranchée (`docs/moteur-lot3.md`).
- **Lots 4 et 5** : à faire, une conversation chacun, en mode économe.
