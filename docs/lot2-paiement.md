# Lot 2 : paiement Flair+ prêt mais éteint (mission B2)

Tout est écrit, rien n'est allumé. Tant qu'Aubin n'a pas créé son compte Stripe et collé ses secrets, le webhook répond 503 et la fonction `paiement` refuse (403 tant que l'interrupteur `flairplus_actif` est éteint, puis 503 si les secrets manquent). Ce document ne contient aucune valeur secrète.

## 1. Ce qui a été créé

| Objet | Fichier | Rôle |
|---|---|---|
| Table `public.abonnements` | `supabase/migrations/20261212100000_lot2_abonnements.sql` | Une ligne par compte : `user_id`, `statut` (`actif`, `essai`, `impaye`, `incomplet`, `annule`, `pause`), `fournisseur` (`stripe`), `client_ext` (client Stripe), `abonnement_ext` (abonnement Stripe), `fin_periode`, `maj` (date de l'événement Stripe appliqué). RLS active : chacun lit sa ligne et rien d'autre ; aucun droit d'écriture client. Supprimée avec le compte. |
| Table `prive.paiements_vus` | même migration | Identifiants des événements Stripe déjà traités (anti-rejeu). RLS active, aucun accès client. |
| `prive.flairplus_actif(uid)` | même migration | Vrai si le statut est `actif` ou `essai` **et** que `fin_periode` est à venir. Fonction interne, appelée par les RPC des fonctions payantes (lot 3). L'interrupteur n'y entre pas : il ferme la vente, pas les abonnements déjà payés. |
| `abonnement_appliquer(...)` | même migration | Écriture du webhook (clé de service seulement) : marque l'événement comme vu et met à jour l'abonnement dans la même transaction. Un événement déjà vu donne « rejeu » et n'écrit rien ; un événement plus ancien que l'état gardé est ignoré (Stripe ne garantit pas l'ordre d'arrivée). |
| `paiement_droit(uid)` | même migration | Contrôle de la fonction `paiement` (clé de service seulement) : compte vérifié (`prive.verifie`), interrupteur `flairplus_actif` allumé, pas déjà abonné. |
| Fonction edge `stripe-webhook` | `supabase/functions/stripe-webhook/` (`index.ts`, `traitement.ts`, `signature.ts`) | Vérifie `Stripe-Signature` (HMAC-SHA256 de `t.corps`, Web Crypto, 5 minutes au plus, comparaison à temps constant), puis traite `checkout.session.completed`, `customer.subscription.updated` et `customer.subscription.deleted`. |
| Fonction edge `paiement` | `supabase/functions/paiement/index.ts` | Crée une session Stripe Checkout (abonnement) par `fetch`, sans SDK. `client_reference_id` et `subscription_data.metadata.user_id` = l'identifiant du compte. Retour vers la préversion (`?flairplus=merci` ou `?flairplus=annule`). |
| Tests | `supabase/tests/lot2_abonnements.sql`, `supabase/functions/stripe-webhook/signature.test.ts` | Droits et anti-rejeu en SQL (transaction annulée) ; signature et réponses du webhook avec un secret factice (`node --test supabase/functions/stripe-webhook/signature.test.ts`). |

### Réponses des deux fonctions

- **`stripe-webhook`** : 503 si `STRIPE_WEBHOOK_SECRET` ou `STRIPE_SECRET_KEY` manque ; 400 sans écriture si l'en-tête manque, si la signature est fausse, si l'horodatage a plus de 5 minutes ; 200 « deja_vu » sans écriture si l'événement a déjà été traité ; 200 si l'événement est écrit ou volontairement ignoré (autre type, compte inconnu, événement plus ancien) ; 500 si Stripe ou la base échouent (Stripe renverra l'événement).
- **`paiement`** (corps `{ "formule": "mensuel" | "annuel" }`) : 401 sans session ; 403 `non_verifie` (compte anonyme, ou ni e-mail confirmé ni Google/Apple) ; 403 `flairplus_eteint` ; 409 `deja_abonne` ; 503 `paiement_non_configure` ; 429 au-delà de 5 sessions en 10 minutes ; sinon `{ "url": ... }`, la page de paiement Stripe.

## 2. Déploiement (directeur)

1. Sur une branche Supabase : appliquer la migration, puis exécuter `supabase/tests/lot2_abonnements.sql` d'un bloc (attendu : `reussis = total`, `echecs` nul). Lancer les conseillers de sécurité.
2. Déployer `stripe-webhook` **avec `verify_jwt = false`** (Stripe n'envoie pas de jeton Supabase ; l'authenticité vient de la signature). Fichiers : `index.ts`, `traitement.ts`, `signature.ts` (le fichier de test n'est pas nécessaire).
3. Déployer `paiement` avec les mêmes réglages que `compte` (la fonction vérifie elle-même la session).
4. Essai sans Stripe, sur la branche : mettre des valeurs factices dans `STRIPE_WEBHOOK_SECRET` et `STRIPE_SECRET_KEY` de la branche, puis envoyer une charge signée localement pour un compte de test `*@example.com` :

```sh
SECRET='valeur factice mise sur la branche'; URL='adresse de la branche'; UID_TEST='uuid du compte de test'
T=$(date +%s); FIN=$((T + 2592000))
BODY='{"id":"evt_testb2a","type":"customer.subscription.updated","created":'$T',"data":{"object":{"id":"sub_testb2","customer":"cus_testb2","status":"active","metadata":{"user_id":"'$UID_TEST'"},"items":{"data":[{"current_period_end":'$FIN'}]}}}}'
SIG=$(printf '%s.%s' "$T" "$BODY" | openssl dgst -sha256 -hmac "$SECRET" | sed 's/^.* //')
curl -s -X POST "$URL/functions/v1/stripe-webhook" -H "Stripe-Signature: t=$T,v1=$SIG" -H 'Content-Type: application/json' --data-raw "$BODY"
```

   Attendu : `{"ok":true}` et une ligne `actif` dans `abonnements` ; la même commande relancée donne 200 `{"ok":true,"deja_vu":true}` sans nouvelle écriture ; un `SECRET` différent donne 400 `signature`. Retirer ensuite les secrets factices et supprimer le compte de test.

## 3. Ce qu'Aubin fera plus tard (rien n'est urgent)

1. **Créer son compte Stripe** et rester en **mode test** (bouton « Mode test » du tableau de bord).
2. **Créer le produit** (nom au choix) avec **deux prix récurrents** : 2,99 € par mois et 19,99 € par an. Noter les deux identifiants de prix (ils commencent par `price_`).
3. **Créer une clé** : de préférence une clé restreinte (elle commence par `rk_test_`) avec seulement « Checkout Sessions : écriture » et « Subscriptions : lecture » (si Stripe refuse la création d'une session, ajouter « Customers : écriture ») ; sinon la clé secrète de test (elle commence par `sk_test_`).
4. **Inscrire le webhook** (Développeurs, Webhooks, « Ajouter une destination ») :
   - adresse : `https://asiqgjhrxjzstkvlntsq.supabase.co/functions/v1/stripe-webhook` ;
   - événements : `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted` ;
   - noter le secret de signature (il commence par `whsec_`).
5. **Coller lui-même les trois secrets** dans Supabase (Edge Functions, Secrets), jamais ailleurs :
   - `STRIPE_SECRET_KEY` : la clé de l'étape 3 ;
   - `STRIPE_WEBHOOK_SECRET` : le secret de l'étape 4 ;
   - `STRIPE_PRICE_ID` : le prix mensuel, une virgule, puis le prix annuel (sans espace).
6. **Prévenir le directeur**, qui fait un achat test (carte de test Stripe), vérifie la ligne `abonnements`, puis une annulation.
7. **Allumer `flairplus_actif`** dans l'onglet Réglages de l'espace admin, seulement après ce test (brief §6). L'éteindre ferme la vente sans toucher aux abonnés.
8. **Apple Pay** : Stripe le propose dans sa page de paiement hébergée si le moyen de paiement est activé dans le tableau de bord ; la vérification de domaine sert surtout aux paiements intégrés à nos propres pages. À confirmer dans le tableau de bord au moment du test.
9. **Mode réel** : refaire les étapes 2 à 5 hors mode test (nouvelles clés, nouveau webhook, nouveaux prix), le jour de la vente.

## 4. Reste à faire (lots suivants)

- **Page Flair+ et bouton d'achat** (lot 3) : appeler `paiement`, ouvrir l'`url` rendue, lire sa ligne `abonnements` au retour (`?flairplus=merci`).
- **Annulation par l'abonné** : une fonction « portail client » Stripe, ou l'annulation à la suppression du compte (voir points ouverts).
- **Espace admin** : l'indicateur « Écarts entre Stripe ou Apple et les abonnements » et les revenus (aujourd'hui « indisponible »).
- **Apple (achat intégré) et RevenueCat** : `fournisseur` accepte déjà `apple` et `revenuecat` ; leur webhook reste à écrire.

## 5. Décisions du directeur (11 décembre)

- **Migration appliquée en production le 11 décembre, fonctions edge NON déployées** : elles le seront avec le compte Stripe de test d'Aubin (lot 3). Contrôle sur la vraie base (transaction annulée) : 11 sur 11 (écriture par la clé de service, rejeu, événement ancien, interrupteur éteint, anonyme refusé, client limité à sa ligne et sans écriture, anon refusé).

- **Rejeu : 200 « deja_vu », sans écriture.** Stripe cesse alors de renvoyer l'événement ; rien n'est écrit deux fois.
- **`STRIPE_PRICE_ID` porte les deux prix** (mensuel, annuel) séparés par une virgule : un seul secret à coller.
- **Conditions bloquantes avant d'allumer `flairplus_actif` (lot 3)** :
  1. la suppression de compte (`compte`, `supprimer`) annule d'abord l'abonnement chez Stripe ;
  2. l'impayé garde Flair+ 7 jours (le temps des nouvelles tentatives de Stripe) au lieu de le couper tout de suite ;
  3. un portail « Gérer mon abonnement » permet d'annuler soi-même ;
  4. la revue `securite` du webhook sur la vraie configuration Stripe (mode test).
