# Lot 2 : serveur (B1)

Migration `supabase/migrations/20261212090000_lot2_comptes.sql`, tests `supabase/tests/lot2.sql`. Rien n'est appliqué.

## Objets
| Objet | Rôle |
|---|---|
| `prive.verifie(uid)` | Non anonyme **et** (e-mail confirmé **ou** identité `google`/`apple`). Interne, à réutiliser par les RPC d'amis (lot 4). |
| `prive.lier_partenaire` + relais `public.lier_partenaire` | Refuse si l'un des deux comptes n'est pas vérifié : erreur `email_non_verifie` (code 42501). Le reste est inchangé. |
| Droits sur `profils` | `update` limité à `prenom, reglages, questionnaire, modele, maj` ; `insert` sans `partenaire` ni `code_partage`. Colonnes vérifiées dans `js/cloud.js`, `js/data.js` et leurs copies `app/src/legacy/`. |
| `prive.reprises`, `prive.reprise_echecs` | RLS sans politique, aucun droit client. Seul le haché SHA-256 du code est gardé. Réponses : objet de 4 Ko au plus, clés `titres, epoque, format, plateformes, duels, src, titre_lien`. |
| `reprise_creer(p_reponses)` → `text`, `reprise_lire(p_code)` → `jsonb` | Ouvertes à anon et authenticated (noms et paramètres déjà appelés par `app/src/legacy/cloud.js`). Code de 10 signes, alphabet de 32 signes, 30 min, usage unique. Débit : 10 par heure par compte, 300 par heure pour tous les appels sans session. Lecture : `null` si le code est faux, expiré ou déjà pris, et pour tous au-delà de 100 échecs en 10 min. Erreurs : `reponses_invalides`, `trop_de_demandes`. |
| `prive.evenement` | Liste blanche complétée (plan, section 4). Permis sans compte : `coup_de_coeur, recherche, reponse_accueil, ouvrir_navigateur, reprise`. Seul ajout de contrôle : `inscription` et `email_verifie` sont ignorés tant que le compte est anonyme. |
| `public.population_premier_contact()` | `population_reelle()` plus les comptes anonymes. Interne. |
| `prive.admin_acquisition` | `ev` et `app_exclus` utilisent `population_premier_contact()`. Libellés et entonnoir inchangés. |
| `admin_purger_anonymes(p_confirmer = false)` | Réservée à `exiger_admin_fort`. Par défaut, ne fait que compter. Avec `true` : supprime les anonymes sans activité depuis 90 jours (connexion, session, visite, événement ou titre), garde leurs événements avec `user_id` nul, écrit `purger_anonymes` dans `journal_admin`. |
| `reglages_app` | `connexion_google` et `connexion_apple` à `false`. |

## Ordre
1. Sur une **branche** Supabase : appliquer la migration.
2. Exécuter `supabase/tests/lot2.sql` d'un bloc, en tant que postgres. Attendu : `reussis = total` et `echecs` nul.
3. Lancer les conseillers sécurité et performance : aucune nouvelle alerte attendue.
4. Relancer `admin_lot0.sql`, `evenement_garde_fous.sql` et `lot1.sql`. Ils ne doivent pas régresser.
5. Ensuite seulement, appliquer en production. Puis relire, sans rien écrire, le nombre de titres du compte d'Aubin.

## À vérifier par le directeur
- **Écarts avec le plan, choisis d'après la consigne** : l'erreur s'appelle `email_non_verifie` (le plan dit `non_verifie`). Le bandeau F2 doit afficher son message pour ce texte. Les RPC s'appellent `reprise_creer` et `reprise_lire` (le plan dit `creer_reprise` et `prendre_reprise`), comme le code F0.
- **Pas de débit par appareil sur `reprise_creer`** : la signature n'a pas de paramètre d'appareil. Le débit se compte par compte, plus un plafond global sans session.
- **Test `admin_acquisition` identique** : il compare la nouvelle fonction à une copie de l'ancienne (`pg_temp`), dans la même transaction. S'il y a déjà des comptes anonymes en base (connexions anonymes allumées), une différence est normale.
- **Non fait ici** : les libellés de l'entonnoir (« Accueil commencé », « Révélation », « Compte gardé ») et `admin_premier_contact()`. Ils reviennent à A1, pour que la sortie reste identique.
- **La purge supprime dans `auth.users`** par SQL (rôle postgres). Le test le vérifie. Si le droit manque, il faudra passer par la fonction edge `compte`.
- **Le contenu interne de `titres` et `duels` dans une reprise n'est pas validé** : seules la taille et les clés de premier niveau le sont. Point à faire relire par l'agent `securite`.

## Corrections de la revue de sécurité (11 décembre, migration `20261212120000_lot2_revue_securite`, appliquée)

- **Reprise** : plafond global d'échecs relevé à 5 000 en 10 minutes (au lieu de 100, qui permettait de bloquer toutes les reprises), plus 20 échecs par compte.
- **Codes de partenaire** : 10 signes (40 bits) au lieu de 6 signes hexadécimaux (24 bits). Les codes existants sont renouvelés, sauf celui du compte admin (aucune écriture dans les données d'Aubin) ; aucun couple n'était lié. Le compte admin garde son ancien code jusqu'à ce qu'Aubin le renouvelle lui-même.
- **Données collectives** : seuls les vrais comptes y entrent (ni anonymes ni `@example.com`) ; un titre n'est rendu que s'il est noté par au moins 2 autres personnes ; un compte anonyme reçoit un résultat vide ; le point de départ commun exige 3 modèles. Contrôle sur la vraie base (transaction annulée) : 7 sur 7.
- **Reportés (mineurs)** : limite de débit de la fonction `tmdb` (lot 3) ; durée du code à 6 chiffres à régler à 15 minutes dans Supabase (Auth, action d'Aubin) ; flux PKCE avant d'allumer Google ou Apple ; `inscription` en 410 avant le social du lot 4.
