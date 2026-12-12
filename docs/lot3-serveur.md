# Lot 3 : serveur de Flair+ (mission B3)

Les conditions bloquantes 1 à 3 de `docs/lot2-paiement.md` §5 sont levées côté serveur. La 4e (revue `securite` du webhook sur la vraie configuration Stripe) attend le compte Stripe d'Aubin. Rien n'est appliqué ni déployé. Ce document ne contient aucune valeur secrète.

## 1. Objets

| Objet | Fichier | Rôle |
|---|---|---|
| Colonne `abonnements.impaye_depuis` | `supabase/migrations/20261213090000_lot3_flairplus.sql` | Date du passage en impayé : posée au premier événement « impayé », gardée tant que l'abonnement reste impayé, effacée au changement de statut. Les lignes déjà impayées reçoivent `maj`. Écart avec la consigne (« à compter de `maj` ») : `maj` bouge à chaque événement, et Stripe en envoie plusieurs pendant un impayé (`past_due` puis `unpaid`, tous deux « impayé ») ; compter depuis `maj` aurait prolongé la grâce. |
| `prive.flairplus_actif(uid)` (redéfinie) | même migration | Vrai pour `actif` ou `essai` avec `fin_periode` à venir, **et pour `impaye` pendant 7 jours** après `impaye_depuis`. Toujours sans droit client. |
| `prive.abonnement_appliquer` (redéfinie) | même migration | Inchangée (rejeu, inconnu, ancien, ok), plus l'écriture de `impaye_depuis`. |
| `prive.essai_possible(uid)` | même migration | Compte vérifié (`prive.verifie`), **jamais abonné** (aucune ligne `abonnements`, quel qu'en soit le statut), **au moins 30 notes**. Une note se compte comme `flair_titres().note` (vu ou abandon, note de 1 à 10 ou 1 à 4 étoiles), mais seulement sur les titres du compte. Sans droit client. |
| `prive.paiement_droit(uid)` (redéfinie) | même migration | Rend aussi `essai_possible`. Un impayé encore dans sa grâce reçoit `deja_abonne` : il règle son paiement par le portail. |
| `public.mon_flairplus()` | même migration | RPC client, relais `security invoker` vers `prive.mon_flairplus()`. Sans paramètre : rend `{ actif, statut, fin_periode, essai_possible }` pour l'appelant seulement (`statut` et `fin_periode` nuls sans abonnement). Ouverte à `authenticated`, refusée à `anon`, erreur `non_connecte` sans `sub`. |
| `reglages_app.sponsorise_actif` | même migration | Interrupteur de la carte sponsorisée, à `false`. Il faudra lui donner un libellé dans `NOMS` de `app/src/admin/tabs.tsx` (dev-front). |
| `compte` (modifiée) | `supabase/functions/compte/index.ts`, `abonnement.ts` | Avant `supprimer` et `supprimer_utilisateur`, si `STRIPE_SECRET_KEY` existe et que le compte a un `abonnement_ext` Stripe : `DELETE /v1/subscriptions/{id}`. Si Stripe refuse, l'abonnement est relu : déjà annulé, expiré ou inconnu (404) donne le feu vert. Sinon, **le compte n'est pas supprimé** : 409 `abonnement_actif` (et `echec` au journal pour l'admin). Lecture de la base impossible : 500 `serveur`, sans suppression. Sans clé : comportement inchangé. |
| `portail` (nouvelle) | `supabase/functions/portail/index.ts` | `POST`, session obligatoire. Crée une session du portail client Stripe (`POST /v1/billing_portal/sessions`) pour le `client_ext` de l'appelant, avec retour vers la préversion (`?flairplus=portail`). Réponses : 401 `non_connecte`, 503 `paiement_non_configure`, 404 `aucun_abonnement`, 429 `trop_de_demandes` (10 par 10 minutes), 502 `stripe`, sinon `{ url }`. Mêmes origines CORS et journaux que `paiement`. |
| `paiement` (modifiée) | `supabase/functions/paiement/index.ts`, `session.ts` | Corps `{ "formule": "mensuel" \| "annuel", "essai": true }`. L'essai (`subscription_data[trial_period_days]=7`) n'est accordé que si `paiement_droit` rend `essai_possible = true`. Demandé sans y avoir droit : 403 `essai_impossible` (plutôt qu'un prélèvement immédiat inattendu). `essai` qui n'est pas un booléen : 400 `requete`. **L'essai ne demande plus la carte** (décision 17 de `lot3-parcours.md`) : `payment_method_collection=if_required` et `subscription_data[trial_settings][end_behavior][missing_payment_method]=cancel` (`session.ts`). Sans carte ajoutée, Stripe annule l'abonnement au 7ᵉ jour : aucun prélèvement surprise, Flair+ se ferme (`annule`). Avec une carte ajoutée pendant l'essai, l'abonnement passe `actif` au 8ᵉ jour. |
| `tmdb` (modifiée) | `supabase/functions/tmdb/index.ts`, `limiteur.ts` | Limite par compte (anonymes compris), en mémoire de l'instance, sans écriture en base : **240 requêtes par minute et 3 000 par heure** (une actualisation de « Pour toi » fait jusqu'à ~95 appels ; 120 par minute aurait refusé la deuxième actualisation d'une même minute). Au-delà : 429 `trop_de_demandes` avec `Retry-After` (l'appli réessaie déjà trois fois sur 429). Nettoyage une fois par minute, 10 000 comptes au plus en mémoire. Une ligne de journal par minute au plus, sans identifiant. |
| Tests | `supabase/tests/lot3_flairplus.sql` ; `supabase/functions/{tmdb/limiteur,paiement/session,compte/abonnement}.test.ts` | SQL en transaction annulée (grâce, passage en impayé non prolongé, essai, `mon_flairplus` limité à l'appelant, droits). Node : limiteur, demande et essai, annulation Stripe avec un faux `fetch`. |

`supabase/tests/lot2_abonnements.sql` change d'une ligne : un impayé récent y est désormais attendu actif (grâce).

## 2. Vérifications faites ici

- `node --test` sur les 4 fichiers de test des fonctions : 40 sur 40.
- Toutes les migrations appliquées dans l'ordre sur un PostgreSQL 16 local (schémas `auth` et `vault` simulés), puis la migration du lot 3 rejouée sans erreur : `lot3_flairplus.sql` 41 sur 41, `lot2_abonnements.sql` 52 sur 52, `lot2_premier_contact.sql` 18 sur 18. `lot1.sql` et `lot2.sql` ne tournent pas sur cette simulation (colonnes et droits propres à Supabase) : à relancer sur la branche.
- pglast lit la migration et les tests ; `tsc --strict` passe sur les fichiers des fonctions modifiées ; Biome passe sur les nouveaux fichiers.

## 3. Ordre d'application et de déploiement (directeur)

1. Sur une **branche** Supabase : appliquer `20261213090000_lot3_flairplus.sql`.
2. Exécuter d'un bloc `lot3_flairplus.sql` puis `lot2_abonnements.sql` (attendu : `reussis = total`, `echecs` nul) ; relancer `lot2.sql`, `lot1.sql`, `admin_lot0.sql`, `evenement_garde_fous.sql`, `lot2_premier_contact.sql`. Lancer les conseillers de sécurité et de performance.
3. Appliquer en production. Relire, sans rien écrire, le nombre de titres du compte d'Aubin.
4. Déployer **`tmdb`** (fichiers `index.ts`, `limiteur.ts`) avec les mêmes réglages qu'aujourd'hui : c'est la seule fonction déjà en ligne qui change. Vérifier ensuite une recherche et une actualisation de « Pour toi » sur la préversion.
5. Déployer **`compte`** (`index.ts`, `abonnement.ts`) : sans `STRIPE_SECRET_KEY`, rien ne change pour la suppression.
6. `paiement` (`index.ts`, `session.ts`), `portail` (`index.ts`, mêmes réglages que `compte` : la fonction vérifie elle-même la session) et `stripe-webhook` (`verify_jwt = false`) : avec le compte Stripe de test d'Aubin (§4). Les fichiers `*.test.ts` ne se déploient pas.

## 4. Ce qui attend le compte Stripe d'Aubin

En plus de `docs/lot2-paiement.md` §3 :

1. **Clé restreinte** : droits « Checkout Sessions : écriture », **« Subscriptions : écriture »** (l'annulation à la suppression du compte, au lieu de « lecture ») et **« Customer portal : écriture »** (le portail) ; noms exacts à confirmer dans le tableau de bord. Ou la clé secrète de test.
2. **Portail client** (Paramètres, Facturation, Portail client, en mode test) : enregistrer une fois le réglage (annulation permise, changement de carte, factures, changement de formule entre les deux prix). Sans ce réglage, `portail` répond 502.
3. **Paiements échoués** (Paramètres, Facturation, Abonnements et e-mails, « Gérer les paiements échoués ») : nouvelles tentatives sur **1 semaine**, puis **annuler l'abonnement** (libellés à confirmer dans le tableau de bord). La grâce de 7 jours suit alors les tentatives de Stripe, et un impayé ne peut pas rester ouvert à côté d'un nouvel abonnement.
4. **Tests du directeur en mode test** : un essai sans carte (compte de test vérifié avec 30 notes : Checkout ne demande pas de carte, ligne `essai`, `mon_flairplus().actif` vrai ; au 7ᵉ jour, ou en avançant l'horloge de test de Stripe, l'abonnement est annulé sans prélèvement), un essai avec carte ajoutée (`actif` au 8ᵉ jour), un paiement refusé (carte de test qui échoue au renouvellement : `impaye`, Flair+ gardé), le portail (annulation), puis la suppression d'un compte de test abonné (abonnement annulé chez Stripe avant la suppression).
5. **Revue `securite`** du webhook et des trois fonctions sur cette configuration (4e condition bloquante), puis seulement l'allumage de `flairplus_actif`.

## 5. Points ouverts

- La limite de `tmdb` est par instance : plusieurs instances, ou une instance neuve, repartent de zéro. Le nombre de comptes anonymes qu'un robot peut créer est borné par la limite de connexions anonymes de Supabase Auth (réglage d'Aubin).
- L'essai se rattache au compte : une personne qui supprime son compte puis en recrée un peut retrouver un essai. Comme l'essai ne demande plus la carte, rien ne lie deux comptes de la même personne : l'abus n'est freiné que par l'e-mail vérifié et les 30 notes exigés. À surveiller avec l'indicateur « essais » de `admin_pourtoi()` (lot 3, B1).
- Deux pages de paiement ouvertes en même temps peuvent créer deux abonnements (risque déjà présent au lot 2, essai ou non) : à surveiller avec l'indicateur « Écarts entre Stripe et les abonnements » de l'espace admin.
- Côté appli (dev-front) : bouton « Gérer mon abonnement » (`portail`), message pour `abonnement_actif` à la suppression du compte, offre d'essai seulement si `mon_flairplus().essai_possible`, message pour `essai_impossible`.
