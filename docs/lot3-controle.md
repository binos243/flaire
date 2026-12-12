# Lot 3 : rapport de contrôle (12 décembre 2026)

Contrôle final en mode économe : le directeur a lancé les tests lui-même, un seul agent a fait passer les 4 profils types, un seul a relu la sécurité du serveur.

## Preuves
| Contrôle | Résultat |
|---|---|
| `npm run check` dans `app/` (types, lint, secrets, racine `js/` intacte, vitest, golden du moteur) | vert, 231 tests |
| e2e complets (`npx playwright test --trace off`), lots 1, 2 et 3, admin compris | 44 sur 44 |
| Tests SQL, transaction annulée | `lot3_recommandes` 35/35, `lot3_pourtoi` 67/67, `lot3_flairplus` 41/41, `admin_lot0` 46/46 (41 d'un coup, puis les 5 vérifications corrigées repassées à part) |
| Webhook Stripe simulé (`node --test supabase/functions/stripe-webhook/*.test.ts`) | 33 sur 33 |
| Conseillers de sécurité Supabase | rien de nouveau, hormis `prive.deblocages` et `prive.sponsorises` (RLS sans politique, voulu) |
| Événements du lot 3 | les 41 noms émis par le code sont tous sur la liste blanche du serveur ; propriétés conformes |
| Interrupteurs `flairplus_actif`, `pub_active`, `sponsorise_actif` | `false` avant et après tous les tests |
| Base après nettoyage | 8 comptes (7 vraies personnes et l'admin), 242 titres pour le compte d'Aubin, aucun compte de test |

## Critères d'acceptation (docs/lot3-plan.md §7)
1. Premier grand choix et ses 3 boutons visibles sans défiler sur 390 × 844, bandeau affiché : vérifié (e2e `lot3-pourtoi`).
2. Profil replié sur un écran : le bloc « vu juste » finit à 767 px, la barre d'onglets commence à 781 px. Le titre « Profil » est caché à l'œil (gardé pour les lecteurs d'écran) parce que la maquette le met dans la barre du haut. Aucun mot interdit (e2e `lot3-profil`).
3. Achat test puis annulation : e2e `lot3-flairplus` (réponses de `paiement` et `portail` interceptées) et simulation Node du webhook. Le test avec le vrai compte Stripe reste à faire (`lot3-serveur.md` §4).
4. 5 rangées au plus, pas de « soir », un chiffre par carte, carte sponsorisée jamais en tête ni sous 7 : vitest M1 et e2e.
5. Taux de déception : dans le Profil seulement s'il est fiable (e2e).

## Défauts trouvés et corrigés pendant le contrôle
- Recharger la page Flair+ renvoyait vers Pour toi avant que l'abonnement ne soit lu (la route attend maintenant les îlots et la première lecture).
- Le bloc « vu juste » dépassait la barre d'onglets de 34 px (titre de page caché à l'œil, voir plus haut).
- La suppression de compte des e2e ne trouvait plus son champ (réglages repliés) : `e2e/compte.ts` ouvre la ligne avant de remplir.
- `deja_vu.zone = 'carrousel'` : la mesure est maintenant gardée jusqu'à la fin de l'action.
- Simulation du webhook : n'accepte plus que `https://` (sauf base locale).

## Les 4 profils types (testeur de parcours, mobile 390 × 844, captures dans `docs/captures/lot3-parcours/`)
Aucun blocage grave. Inès (arrivée TikTok, réseau lent) : Pour toi en 15 s, 3 boutons visibles, `#flairplus` renvoie vers Pour toi. Karim et Léa : Pour toi puis Ensemble, pas de défilement horizontal, pastille « À deux » absente sans couple lié (juste). Marc : cartes lisibles, raisons en langage clair, pas de jargon. Sarah : Déjà vu remplace la carte, « Trier mes prochains choix » s'ouvre, filtre « Films » juste.
Non vérifié : la liaison de Léa par invitation (demande deux comptes) et le contenu de la grille de 24 titres de Sarah.

**Détails à reprendre (mineurs, ancien code surtout)** : cases « Grille stricte » et « Tout le catalogue » du Profil (13 × 22 px), bouton « Importer » (26 px de haut), liens TMDB et JustWatch (19 px), zone tactile des affiches des petites cartes (110 × 38 px), pastille d'une lettre sur les cartes (logo de plateforme sans libellé visible).

## Revue de sécurité (Opus, fichiers serveur du lot 3) : feu vert pour la préversion
À corriger **avant d'allumer** les interrupteurs concernés :
1. `sponsorise_actif` : les totaux montrés à un annonceur (`admin_sponsorises`) se calculent à partir d'événements envoyés par le client. Compter un seul événement par personne, par campagne, par action et par jour, et seulement pour une campagne en cours à la date de l'événement.
2. `pub_active` : `pub_debloquer()` ne vérifie pas que la pub a été vue. N'accorder le déblocage que sur le signal de récompense de la régie, reçu côté serveur et signé.
Notes : les propriétés d'événement `quoi`, `etat`, `depuis`, `fonction`, `formule` acceptent du texte libre de 40 signes, donc l'appli ne doit jamais y mettre de saisie de la personne (les valeurs envoyées aujourd'hui sont des constantes, relues par le directeur sur la liste des appels, pas par un test) ; `deception_fiable()` parcourt les titres à chaque appel, donc la garder en cache côté appareil.
