# Indicateurs de Flair : définitions

Écrit par `dev-back` (lot 0), à relire par `analyste-donnees`. Contrat : `docs/contrat-admin.md`. Migrations : `supabase/migrations/20261211*`. Tests : `supabase/tests/admin_lot0.sql`.

## Règles communes

- **Population** : `public.population_reelle()`. Les comptes dont l'e-mail finit par `@example.com`, les admins (table `admins`) et les comptes anonymes sont exclus de tous les chiffres.
- **Jours** à l'heure de Paris (`at time zone 'Europe/Paris'`), semaines ISO du lundi au dimanche (`date_trunc('week', …)`).
- **Format** `{ v, n, unite, fiable, personnes }` : `unite` décrit `n` (la taille d'échantillon). `fiable` est faux si `v` est nul, si `n` est sous le seuil indiqué ci-dessous, ou, pour un indicateur fondé sur des titres, si ces titres viennent de moins de 20 personnes (`personnes`, brief section 7 ; migration 20261211180000).
- **Indisponible** : `{ v: null, n: 0, fiable: false, indispo: "…" }` quand la source n'existe pas encore.
- Toutes les RPC `admin_*` exigent un admin en double authentification (`exiger_admin_fort()` : `admin_requis`, puis `mfa_requise` si le jeton n'est pas `aal2`). Le code tourne dans le schéma `prive` (non exposé). Les fonctions `public.admin_*` ne font que le relayer.

## Champs d'un titre (`titres.doc`), fonction `public.flair_titres()`

| Notion | Définition |
|---|---|
| noté | statut `vu` ou `abandon`, avec une note sur 10 valide (1 à 10) ou des étoiles valides (1 à 4) |
| prévision figée | `doc.prev` est un objet (prédiction enregistrée avant la note) |
| quand | `doc.maj` (millisecondes), sinon `titres.maj` |
| **recommandé** | noté, prévision figée, source ni `seed`, ni `questionnaire`, ni `demo`, ni `import`, et soit `doc.origine` vaut `pour_toi`, `ensemble` ou `ma_liste`, soit (**repli pour les anciens titres**) `doc.origine` est absent, `doc.source = 'tmdb'` et `doc.aNoter` n'est pas vrai |
| aimé | note ≥ 7 si la note sur 10 existe, sinon étoiles ≥ 3 |
| déçu | note ≤ 5 si la note sur 10 existe, sinon étoiles ≤ 2 |
| sûr | `doc.prev.sure` vaut vrai |

**Limite du repli** : avant le 11 décembre 2026, la recherche et la file Noter ne sont pas séparables. L'appli remettait `aNoter` à faux au moment de la note et figeait une prévision juste avant la note, quel que soit l'endroit d'où l'on notait. Les anciens titres `tmdb` notés depuis la recherche ou la file Noter peuvent donc être comptés comme recommandés. Depuis cette date, l'appli écrit `doc.origine` à la première note.

## Santé (`admin_sante()`)

| Indicateur | En clair | Calcul | Seuil |
|---|---|---|---|
| Phare : visionnages réussis | Titres que Flair a recommandés, regardés et aimés cette semaine | `v` = recommandés aimés dont « quand » tombe dans la semaine en cours ; `n` = recommandés notés de la semaine ; `personnes` en plus ; `serie` = les 8 dernières semaines `{semaine, v, n}` | 30 titres |
| Feux App Store | Les 5 feux de l'ancien écran, sur les vraies personnes seulement | `public.flair_feux()` : justesse = **`predictions` de l'onglet Moteur** (prévisions vérifiées par les notes ; seuil 75 %, min. 20 notes ; fiable à 30 notes et 20 personnes), Valeur sûre = même définition que l'onglet Moteur (recommandés « sûrs » notés, aimés ; seuil 90 %, min. 20), Valeur sûre (90 %, min. 20), activation (questionnaire fait et 10 notes ou profil de départ ; 70 %, min. 5), rétention S2 / S4 (40 % / 25 %, min. 5), satisfaction (moyenne des avis ≥ 4/5, orange dès 3,5, et NPS ≥ +30, min. 5). État : gris sous le minimum, vert au seuil, orange à moins de 10 points, rouge sinon (pire des deux pour rétention et satisfaction). `v` est en pourcentage (note sur 5 pour la satisfaction). | min. de chaque feu ; `fiable` = pas gris et au moins 20 personnes (30 titres pour les deux feux du moteur) |
| Revenus jour / mois | Pas encore de paiement ni de pub | indisponible | |
| Alertes | Anomalies non nulles du contrôle des données | `flair_controle()`, `nombre > 0` | |
| Population | Nombre de vraies personnes | `count(population_reelle())` | |
| Depuis | Date du premier événement mesuré | `min(evenements.cree)` | |

Écarts avec `metriques_appstore()` : vraies personnes seulement, jours à l'heure de Paris, une fenêtre de rétention ne compte que lorsqu'elle est entièrement passée, et les visites incluent les événements `visite`.

## Acquisition (`admin_acquisition(p_jours)`, 30 jours par défaut)

- Événements depuis minuit (Paris) il y a `p_jours − 1` jours. Population des événements : `population_premier_contact()` (vraies personnes plus comptes anonymes ; toujours ni `@example.com` ni admin). Exclus : ceux des comptes test ou admin, et ceux des appareils ayant déjà servi à l'un d'eux. Un appareil passé par un compte anonyme n'est donc plus exclu.
- **sources** : par `source` de l'événement, `visiteurs` = appareils distincts ayant un événement `visite`, `inscrits` = personnes (ou appareils) distinctes ayant un événement `inscription`.
- **entonnoir** (lot 2, migration 20261212110000) : appareils distincts, dans l'ordre « Visite », « Accueil commencé » (`demo_debut`), « Révélation » (`demo_resultats`), « Questionnaire fini » (`questionnaire_fini`, juste après la révélation), « Écran d'inscription » (`inscription_ouverte`), « Compte gardé » (`inscription`) ; pour « première note » et « 10 notes », vraies personnes inscrites dans la période ayant au moins 1 ou 10 titres notés.
- **liens** : les sources qui ne sont pas un référent connu (direct, google, bing, tiktok, instagram, facebook, youtube, ia, autre, inconnu), donc venues d'un `?src=`. Approximation : un `?src=tiktok` se confond avec le référent tiktok.

## Rétention (`admin_retention()`)

Inscription = `auth.users.created_at` à l'heure de Paris (jour J0). Jours actifs = table `visites` plus événements `visite` (jour de Paris), `public.flair_jours_actifs()`.

| Indicateur | En clair | Calcul | Seuil |
|---|---|---|---|
| J1 | Revenu le lendemain | visite à J0+1 | |
| J7 | Revenu autour d'une semaine | visite entre J0+6 et J0+8 | |
| S2 | Revenu la 2e semaine | visite entre J0+7 et J0+13 | |
| S4 | Revenu la 4e semaine | visite entre J0+21 et J0+27 | |

Par cohorte (semaine d'inscription) : part de 0 à 1 parmi les personnes dont la fenêtre est entièrement passée (`n_j1`, `n_j7`, `n_s2`, `n_s4`), `null` si aucune ne l'est encore (cohorte trop jeune).
**collant** : actifs des 7 derniers jours parmi les actifs des 30 derniers jours ; `n` = actifs sur 30 jours ; seuil 20 personnes.

## Moteur (`admin_moteur()`), seuil 30 titres pour chaque indicateur

| Indicateur | En clair | Calcul |
|---|---|---|
| predictions | Sur 10 notes, combien de fois la prévision figée avant la note était juste (écart d'au plus 1,5 point avec la note sur 10). Depuis le 13/12/2026, c'est **la** justesse de Flair : chaque note est un test, pas seulement les titres recommandés puis regardés | notes avec prévision figée, hors graine, questionnaire, démo, import et accueil ; juste si `abs(prev_m - y) <= 1.5` |
| justesse | Sur 10 titres recommandés regardés, combien ont plu | aimés / recommandés notés |
| vu_juste (Profil, côté appli) | « On a vu juste X fois sur 10 pour toi » : chaque note vérifie la prévision figée juste avant elle | prévisions vérifiées = titres notés avec `doc.prev` figée, hors `source` `seed`, `questionnaire`, `demo`, `import`, `accueil` et hors `origine` `accueil`, `questionnaire`, `import` ; vu juste = écart ≤ 1,5 point entre `prev.m` et la note sur 10 (`noteFromStars` du moteur si seules les étoiles existent) / prévisions vérifiées ; affiché dès 10 prévisions vérifiées (`verification()` dans `app/src/engine/profil.ts`). Le serveur (admin, feu App Store) reprendra la même définition : pas encore fait |
| valeur_sure | Quand Flair se dit sûr, combien ont plu | aimés / recommandés notés « sûrs » |
| deception | Combien ont déçu | déçus / recommandés notés |
| decouvertes | Part de titres peu connus parmi les recommandés notés | `notoriete` ≤ 1 / recommandés notés (notoriété absente = pas une découverte) |
| adn_claude | Part des prévisions faites sur un ADN étiqueté à la main | titres à prévision figée dont l'id est dans `adn_etiquete` (origine `claude` ou `main`) / titres à prévision figée |
| par_personne | Justesse de chaque personne | `{prenom, n, justesse}` sur ses recommandés notés |

`adn_etiquete` : 495 ids de `js/catalog.js` (origine `claude`) et 105 de `js/seed.js` + `js/library.js` (origine `main`), extraits par script Node.

## Usage (`admin_usage()`)

- **notes_semaine** : sur 8 semaines, titres notés (selon « quand ») et personnes distinctes.
- **couples** : nombre de couples liés (profils avec partenaire / 2) ; `n` = vraies personnes ; seuil 20.
- **deja_vu**, **invitations**, **cartes** : nombre d'événements `deja_vu`, `invitation_envoyee`, `carte_partagee` ; `n` = personnes ; seuil 20. Indisponibles tant qu'aucun événement n'existe.
- **inscrits_invitation** : personnes ayant un événement `inscription` de source `invit…`. Indisponible pour l'instant.

## Revenus (`admin_revenus()`)

Tous indisponibles (pas de régie pub ni de Flair+) ; renvoie aussi les `reglages`.

## Utilisateurs (`admin_utilisateurs()`, `admin_fiche(p_user)`, `admin_avis()`)

- `notes` = titres notés ; `verifiees` = notés avec prévision figée ; `justesse` = aimés / recommandés de la personne ; `derniere_activite` = la plus récente entre connexion, titre, visite et événement ; `abonnement` = `null` (pas de table) ; `exclu` = `test` (`@example.com` ou anonyme) ou `admin`. Vraies personnes d'abord.
- Fiche : 10 dernières prédictions vérifiées `{titre, prevu, reel (note sur 10, ou étoiles converties 4→9, 3→6,5, 2→4,5, 1→2), etoiles, sur, quand}` et avis.
- Avis : tous, du plus récent au plus ancien, avec `exclu`.

## Contrôle des données (`admin_controle()`), vraies personnes seulement, 20 exemples au plus

| Code | Compté quand |
|---|---|
| `pred_sans_valeur` | `doc.prev` existe mais `prev.m` n'est pas un nombre |
| `sans_adn` | `doc.t` absent, pas un objet, ou vide |
| `adn_devine` | `doc.tInf` vrai (ADN déduit des mots-clés TMDB) |
| `doublons` | même personne, même titre TMDB (`media:id`) sur plusieurs lignes : un par groupe |
| `hors_echelle` | `note` présente mais pas entre 1 et 10, ou `etoiles` présentes mais pas entre 1 et 4 |
| `vu_sans_note` | statut `vu` sans note ni étoiles valides |
| `ecart_abonnements` | indisponible (pas de table abonnements) |
| `pub_sans_consentement` | événement `pub_affichee` sans `pub_consentement` antérieur de la même personne ou du même appareil (doit rester à 0) |

## Réglages (`admin_reglages()`, `admin_set_reglage()`)

`reglages` (4 interrupteurs), `journal` (50 dernières actions de `journal_admin`), `offre_100` : `verifies` = vraies personnes à l'e-mail confirmé, `limite` = 100. `admin_set_reglage` écrit `{avant, apres}` au journal.

## Mesure (`evenement()`)

Liste blanche du contrat (réservés compris). Ignorés sans erreur : nom hors liste, `p_props` qui n'est pas un objet JSON ou dépasse 2 000 octets, `p_source` ou `p_appareil` de plus de 64 caractères, au-delà de 600 événements par heure pour un même appareil, une même personne, ou (sans les deux) pour l'ensemble des appels anonymes sans appareil.

## Acquisition : précisions (migration 20261211181500)

- Les événements de source `test` (appli servie en local par les tests automatiques, voir `js/mesure.js`) sont exclus.
- Les étapes « Première note » et « 10 notes » ne comptent que les personnes inscrites depuis le début de la mesure, pour que toutes les étapes de l'entonnoir couvrent la même période.
- Sans compte, seuls `visite`, `demo_debut`, `demo_resultats`, `inscription_ouverte`, `installation`, `fiche_ouverte`, `bande_annonce`, `pub_consentement`, `pub_affichee` et `flairplus_page` sont acceptés : les inscrits par source ne peuvent pas être forgés (migration 20261211183000).

## Premier contact (`admin_premier_contact(p_jours)`, 30 jours par défaut ; migration 20261212110000)

Onglet Acquisition, bloc « Premier contact ». Mêmes règles d'événements que l'acquisition : population `population_premier_contact()`, événements de source `test` exclus, appareils des comptes test ou admin exclus. On compte par **appareil** (`coalesce(appareil, user_id)`), sauf la vérification par e-mail, comptée par compte. Seuil : 30 par indicateur (taille d'échantillon = le nombre d'appareils ou de comptes distincts de la définition, affiché sous la valeur) ; « pas encore fiable » en dessous, ou sous 20 personnes.

| Indicateur | En clair | Calcul | Échantillon (`n`) |
|---|---|---|---|
| `duree_mediane` | Temps que prend l'accueil, de premier cœur à révélation | médiane, en secondes, de `demo_resultats.duree_s` (si > 0), sinon de l'écart entre le premier `demo_debut` de l'appareil et sa première révélation suivante ; un appareil compte une fois | accueils terminés |
| `taux_revelation` | Part des accueils commencés qui vont jusqu'à la révélation | appareils avec `demo_debut` suivi d'un `demo_resultats` / appareils avec `demo_debut` | accueils commencés |
| `comptes_gardes` | Part des révélations qui se terminent par un compte | appareils ayant un `demo_resultats` et un `inscription` (le compte anonyme devenu inscrit, ou la création directe) / appareils ayant un `demo_resultats` | révélations vues |
| `verifies_24h` | Part des inscrits par e-mail qui confirment leur adresse dans la journée | comptes dont `email_verifie` tombe dans les 24 h suivant leur premier `inscription` / comptes inscrits par e-mail (`methode` = `email` ou absente) depuis plus de 24 h. Les comptes Google ou Apple sont vérifiés d'office et ne comptent pas ; un compte de moins de 24 h ne compte pas encore | inscrits par e-mail depuis plus de 24 h |
| `visite_finie` | Part des visites guidées ouvertes qui vont au bout | appareils avec `visite_guidee` `action = finie` / appareils avec un événement `visite_guidee` | visites guidées ouvertes |
| `visite_passee` | Part des visites guidées abandonnées par « Passer » | appareils avec `action = passee` et sans `finie` / mêmes appareils | visites guidées ouvertes |
| `integres` | Part des arrivées depuis un navigateur intégré (TikTok, Instagram…) | appareils dont une `visite` a `integre` ≠ `non` / appareils ayant une `visite` avec la propriété `integre` (les visites d'avant le lot 2 n'en ont pas et sont ignorées) | appareils venus |
| `ouvrir_navigateur` | Part de ces arrivées qui touchent « Ouvrir dans ton navigateur » | appareils intégrés avec un événement `ouvrir_navigateur` / appareils intégrés | appareils en navigateur intégré |

Les valeurs sont des parts de 0 à 1 (secondes pour la durée), affichées en pourcentage (« 2 min 40 s » pour la durée).

## Événements du lot 2 (liste blanche de `prive.evenement`)

Noms ajoutés. Les cinq premiers sont acceptés sans compte (appareil obligatoire) ; les quatre suivants exigent une session, anonyme comprise.

| Événement | Sens | Propriétés |
|---|---|---|
| `coup_de_coeur` | Un titre est mis en coup de cœur dans l'accueil | `origine`, `lien` (vrai si c'est le titre du lien de vidéo) |
| `recherche` | Une recherche de titre dans l'accueil | `origine`, `n_resultats` |
| `reponse_accueil` | Une réponse à un bloc de l'accueil | `bloc` (plateformes, epoque, format, duel, decu), `choix` |
| `ouvrir_navigateur` | Touche « Ouvrir dans ton navigateur » (en navigateur intégré) | `integre` |
| `reprise` | Les réponses de l'accueil sont reprises dans un autre navigateur grâce au code | `src` |
| `compte_anonyme` | Un compte anonyme vient d'être créé pour garder les réponses de l'accueil | |
| `email_verifie` | Compte devenu non anonyme et adresse confirmée (envoyé par le navigateur qui confirme) ; ignoré si le compte est encore anonyme | `meme_navigateur` |
| `bandeau_verification` | Bandeau « confirme ton e-mail » | `action` (vu, renvoyer, changer) |
| `visite_guidee` | Bulle de la visite guidée | `etape` (1 à 3), `action` (vue, suivant, finie, passee, relancee) |

Sens des événements existants dans l'accueil du lot 2 : `demo_debut` = premier cœur ; `demo_resultats` = révélation (`n_coups`, `duree_s`) ; `questionnaire_fini` est envoyé juste après la révélation ; `inscription_ouverte` = toucher d'un bouton de compte (`methode`) ; `inscription` (`methode`) = compte devenu non anonyme, ignoré si le compte est encore anonyme ; `visite` porte aussi `integre` (`non`, `tiktok`, `instagram`, `facebook`, `autre`) et `titre_lien`.
Propriétés ajoutées à la liste blanche : `titre_lien`, `integre`, `lien`, `n_resultats`, `bloc`, `duree_s`, `meme_navigateur`, `etape`, `action`.
