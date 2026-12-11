# Lot 3 : plan technique (architecte)

**Principe.** Tout se passe dans `app/` (vu dans `preview/`). La racine `js/` reste figée et les interrupteurs `flairplus_actif`, `pub_active` et `sponsorise_actif` restent éteints en production. Aucune nouvelle dépendance. Pour toi, Profil et Flair+ deviennent des îlots Preact (état dans `store.ts`). Les petites cartes gardent les classes et les `data-act` de l'ancien code, donc son gestionnaire de clics les sert tel quel. **`engine.ts` ne change pas** : le golden compare aussi la liste des clés de `engine`. Le nouveau code va dans deux modules purs (`engine/pourtoi.ts`, `engine/profil.ts`), comme `duels.ts`. **Prérequis de F1 et F2** : `docs/lot3-textes.md` (marketing) et les maquettes testées ; M1, B1 et F0 n'en ont pas besoin.

## 1. Écrans
| Écran | Où | Données lues | Mesure |
|---|---|---|---|
| Pour toi : carrousel « 1 / 5 », pastilles, 4 rangées au plus, « Voir plus », « Trier mes prochains choix » | Îlot neuf `pourtoi` (`ilots/pourtoi/*`) ; `viewPourToi` (`legacy/app.js`) ne rend plus que les emplacements `rappel-essai`, `pourtoi` et `lendemain` | `actions.modele()`, puis `pagePourToi`, `voirPlus` et `prochains` (M1) ; ▶ : `BandeAnnonce` ; Envie du moment : `actions.decouvrir({focus})` ; Abonnement du mois : `E.planner` | `carrousel` (`vues`), `je_regarde` (`zone`, `rang`, `a_deux`), `deja_vu`, `pas_pour_moi`, `filtre` (`quoi`, `etat`), `voir_plus`, `tri_choix` (`vus`) |
| Question du lendemain | Îlot neuf `lendemain` (feuille du bas) | `actions.relire()` (statut relu au serveur), puis le plus ancien `je_regarde` d'au moins 6 h ; pour « À deux », les titres du partenaire déjà chargés | `question_lendemain` (`action`), `note` (`origine: lendemain`) |
| Fiche, Ma liste | Ancien code : Je regarde en action principale ; dans Ma liste, rubriques « En cours » et « À noter », et `pas_pour_moi` dans « Écartés » | titres | `je_regarde` (`zone: fiche`) |
| Profil, blocs 1 à 4 | Îlot neuf `profil` | `adn`, `archetype`, `phrase`, `vuJuste`, `deception` (M1) ; `deception_fiable()` (B1) | `profil_vu`, `explication_ouverte` (`quoi`) |
| Profil, réglages | Ancien code : un `<details>` par ligne, sans jargon ; la ligne Flair+ est l'îlot `flairplus-ligne` ; message clair pour le refus 409 `abonnement_actif` | `D.saveSettings` et fonctions existantes | — |
| Flair+ : page, feuille d'une fonction, rappel J-2, offre à 30 et 60 notes (à la place de `EmplacementPub` dans `NoterSerie`) | Îlots neufs `flairplus`, `flairplus-ligne`, `rappel-essai` et la feuille | `mon_flairplus()`, `paiement {formule, essai}`, `portail` ; au retour sur `?flairplus=merci`, lecture toutes les 2 s pendant 20 s | `flairplus_page` (`depuis`), `achat_ouvert`, `gerer_abonnement` ; `flairplus_essai`, `achat` et `desabonnement` écrits par le serveur |
| Pub volontaire | Dans `flairplus`, construite puis éteinte (attend Ad Manager sur le web, ou AdMob) | `pub.ts`, `pub_debloquer()` (B1) | `pub_recompense` |
| Carte sponsorisée | `pourtoi/CarteSponsorisee.tsx`, entre Valeurs sûres et Nouveautés | `sponsorises_en_cours()` (B1, une fois par jour), `sponsoriseEligible` (M1), consentement par les exports existants de `pub.ts` | `sponsorise` (`campagne`, `m`) |

Fonctions Flair+ du lot 3 : aucune pub ni carte sponsorisée, « Plus de filtres », le crayon de l'avatar, « Mes statistiques ». **Les alertes et « Préviens-moi » sont reportées** : elles demandent une tâche planifiée côté serveur, donc l'accord d'Aubin (règle 6).

## 2. Moteur, sans changer un calcul (M1)
M1 n'utilise que des fonctions déjà exportées : `predict`, `rank`, `rows`, `weights`, `traitStats`, `tv`, `epoqueOk`, `planner`, `isTrap`. Les nouveaux statuts n'exigent rien du moteur. `target()` rend `null` et `isOpen()` rend faux pour `je_regarde` et `pas_pour_moi`, donc « Pas pour moi » n'agit pas sur le moteur, contrairement à `refuse` (3,5, poids 0,3).
- **`pourtoi.ts`**
  - `pagePourToi(ctx)` rend `{carrousel[5], rangees[≤4], voirPlus, sponsorise?, elargir}`.
    - Carrousel : `rank` (lambda 0,6, sans exploration) ; au moins 3 titres sur 5 sur ses plateformes s'il en existe 3 à 7 ou plus ; un titre `je_regarde` garde sa place.
    - Valeurs sûres : seulement sur ses abonnements.
    - Nouveautés : fenêtre de 5 mois, puis 12, puis 24 ; `elargir` vaut vrai s'il reste moins de 10 titres.
    - 2 rangées ADN : une paire prise parmi les 4 traits qui font le plus monter sa note (`weights`), choisie par `hash(jour) % 6`.
    - Chaque titre une seule fois, le carrousel d'abord ; une rangée de moins de 4 titres s'efface ; jamais la rangée `soir`.
  - `filtrer` : « Moins de 2 h » (film de 120 min au plus, série aux épisodes de 30 min au plus, durée inconnue exclue) ; « À deux » (note la plus basse des deux) ; plateformes.
  - `remplacer` : le suivant prend la même place.
  - `prochains(24)` : les 24 titres qui viendraient ensuite.
  - `voirPlus` : Paris risqués (forte incertitude, note prévue de 6,5 ou plus), À binger, Comédie chaleureuse, Pièges à éviter.
  - `sponsoriseEligible` : `predict().m` brut d'au moins 7 ; non abonné et consentant ; titre ouvert ; ADN étiqueté (`tInf` faux) ; moins de 3 vues ; jamais au rang 1.
- **`profil.ts`**
  - `adn` : 13 lignes `{sens, force (« beaucoup » dès un effet de 1 point), sûr (intervalle sans 0), détail : titres, adorés, ratés}` et les 3 traits forts et sûrs.
  - `archetype` : table qui associe une paire de traits à l'une de 12 clés (noms par marketing), `provisoire` sous 10 notes.
  - `phrase` : ce qui t'attire, ce qui te fait décrocher, ce qui fait un 10.
  - `avatar` : dessin déterministe tiré de l'ADN.
  - `vuJuste` : **même définition que `flair_titres().recommande` et `aime`**, `{v, n, 5 dernières}`.
  - `deception` : note de 5 ou moins, ou 2 étoiles ou moins, sur les recommandés notés.
- **Changement de score** : « les moins connus devant pour Sarah » est mesuré par `moteur` (`docs/moteur-lot3.md`). Il n'est branché que si la justesse ne baisse pas.

## 3. Serveur (B1, sur une branche Supabase d'abord)
Migration `20261214090000_lot3_pourtoi.sql` :
- liste blanche des événements et propriétés du §1 ;
- `abonnement_appliquer` écrit `flairplus_essai`, `achat` et `desabonnement` ;
- table `sponsorises` (sans accès client) et `sponsorises_en_cours()`, vide si l'interrupteur est éteint ; saisie des campagnes dans l'admin ; totaux montrés à partir de 20 personnes ;
- `prive.deblocages` et `pub_debloquer()` : une fois par 24 h, refusé à un abonné ou à un compte en essai ; la fin du déblocage est rendue par `mon_flairplus().debloque_jusqua`, **hors de `flairplus_actif`**, sinon `paiement_droit` refuserait l'achat ;
- `deception_fiable()`, qui ne rend qu'un booléen ;
- contrôles `je_regarde_sans_prev`, `sponsorise_sous_7`, `sponsorise_abonne`, `ecart_abonnements` ;
- indicateurs : Je regarde notés sous 7 jours, part de Déjà vu dans le carrousel, essais et essais payants, pubs volontaires vues jusqu'au bout, refus de la carte sponsorisée.

Plus `stripe-webhook/simuler.ts`. Il signe localement, avec un secret factice, `customer.subscription.updated` (actif, puis `cancel_at_period_end`) et `customer.subscription.deleted`, et les passe à `traiterWebhook`, relié à la vraie RPC par la clé de service. Cette clé est lue dans une variable locale, jamais dans le dépôt. Correction de `lot3-serveur.md` : l'essai ne demande plus la carte (`if_required`, déjà dans `session.ts`).

## 4. Contrat entre l'ancien code et les îlots (F0)
- **`render()`** : l'exception de l'accueil s'applique aussi à `pourtoi`. Un îlot monté n'est pas détruit ; `Flair.ilots.rafraichir()` signale le changement de données, et `renderSheet()` est toujours appelé.
- **Actions** : `modele()` ; `jeRegarde(id, {origine, aDeux})` (prévision figée sur-le-champ, `origine` et `jeRegardeLe` écrits dans le titre ; refus sans modèle) ; `pasPourMoi`, `trier(ids)`, `reporter`, `pasRegarde`, `arrete` ; `noter(id, e, 'lendemain')`, qui garde l'origine `pour_toi` ; `decouvrir({focus | depuisMois})`, `choisirPlateformes`, `relire`.
- **Statuts** : `je_regarde` et `pas_pour_moi` dans `STATUTS`.
- **Route** : `#flairplus`, renvoyée vers Pour toi si l'interrupteur est éteint et la personne non abonnée.
- **`ilots/abonnement.ts`** : relit `mon_flairplus()` et les 3 interrupteurs au démarrage, au retour au premier plan et sur `?flairplus=`.
- **Événement** `flair:prediction-verifiee` : F2 recalcule alors l'archétype.
- **Coquilles vides** des quatre îlots ; libellé de `sponsorise_actif` dans l'admin.

## 5. Missions (M1, B1 et F0 en parallèle, puis F1 et F2 en parallèle)
| # | Agent | Fichiers (aucun en commun entre missions parallèles) | Fini quand | Test |
|---|---|---|---|---|
| M1 | moteur (intensité haute) | `src/engine/pourtoi.ts`, `profil.ts`, `tests/pourtoi.test.ts`, `profil.test.ts`, `tests/fixtures/recommandes.json`, `docs/moteur-lot3.md` | Fonctions du §2 exportées et typées ; mesure « moins connus » rendue | `git diff --exit-code` sur `engine.ts` et `engine-golden.json`, golden vert. vitest : 5 rangées au plus, sans doublon ni `soir` ; 3 titres sur 5 sur les plateformes ; la paire ADN change avec le jour ; durée inconnue exclue ; sponsorisé jamais au rang 1, jamais sous 7, jamais pour un abonné ; `vuJuste` et `deception` conformes au fixture ; 1 500 titres en moins de 150 ms |
| B1 | dev-back | migration du §3, `supabase/tests/lot3_pourtoi.sql`, `lot3_recommandes.sql` (tiré du fixture de M1), `stripe-webhook/simuler.ts` et son test, `docs/lot3-serveur.md` | Migration passée sur la branche, tests SQL verts, conseillers sans alerte | SQL : un déblocage au plus par 24 h, refusé à un abonné ; `debloque_jusqua` ne bloque pas `paiement` ; `sponsorises_en_cours` vide quand l'interrupteur est éteint ; `recommande`, `aime` et `decu` conformes au fixture. Node : `updated` actif → `mon_flairplus().actif` vrai ; `deleted` → faux ; rejeu sans écriture |
| F0 | dev-front | `legacy/app.js`, `data.js`, `tmdb.js` (compteur d'appels), `ilots/index.tsx`, `actions.ts`, `store.ts`, `abonnement.ts`, coquilles, `admin/tabs.tsx`, `tests/statuts-lot3.test.ts`, `e2e/lot3-contrat.spec.ts` | Contrat du §4 en place ; l'appli est identique à l'œil | vitest : pour `js/engine.js` (racine) et `engine.ts`, les nouveaux statuts ne sont ni ouverts, ni notés, ni appris. e2e : Je regarde fige `prev` avec l'origine `pour_toi` ; la note du lendemain garde `pour_toi` ; Pas pour moi sort de Pour toi et de Noter, mais la recherche le trouve ; les e2e des lots 1 et 2 restent verts |
| F1 | dev-front | `ilots/pourtoi/**`, `ilots/lendemain/**`, `e2e/lot3-pourtoi.spec.ts`, `lot3-lendemain.spec.ts` | Écrans A, B et la carte sponsorisée conformes à la maquette | e2e en 390 × 844, bandeau de vérification forcé : 1ʳᵉ grande carte et ses 3 boutons visibles sans défiler ; 5 rangées au plus ; un nombre par petite carte ; aucun doublon ; aucun « soir » ; un refus remplace la carte au même rang. Lendemain, horloge avancée de 6 h : une question par visite. « Sponsorisé » absent avec l'interrupteur éteint. 0 appel au relais `tmdb` sur une 2ᵉ visite sans action |
| F2 | dev-front | `ilots/profil/**`, `ilots/flairplus/**`, `NoterSerie.tsx`, `pub.ts`, `e2e/lot3-profil.spec.ts`, `lot3-flairplus.spec.ts`, `lot3-interrupteurs.spec.ts` | Écrans C, D et la pub volontaire (éteinte) conformes à la maquette | Profil (§7) ; achat et annulation (§7) ; interrupteurs éteints : « Flair+ », « 2,99 », « 19,99 » et « essai » absents de toutes les routes, et `#flairplus` renvoie vers Pour toi ; aucune offre d'essai avant 30 notes |

**Vérification** : `verificateur` (§7), `testeur-parcours` (les 4 profils), `analyste-donnees` (chaque événement du §1 vu dans `evenements`, source `test`, et mise à jour de `docs/indicateurs.md`), `securite` (webhook, nouvelles RPC, carte sponsorisée).

## 6. Risques et parades
- **Relais TMDB, 240 appels par minute et par compte.**
  - Pour toi se calcule sur l'appareil, sans aucun appel au relais.
  - Seule la découverte appelle le relais (environ 95 appels). Elle se déclenche quand les Nouveautés doivent être élargies (une fois par jour au plus) ou quand il reste moins de 15 titres à 7 ou plus (une fois par 10 minutes au plus). Jamais deux découvertes à la fois.
  - `tmdb.js` compte les appels sur une minute glissante : au-delà de 150, la découverte attend ; la recherche et la bande-annonce passent.
  - Les affiches viennent du CDN d'images.
- **Lenteur ou re-rendus.** Prédictions mémorisées par `id|maj`. Le carrousel s'affiche d'abord, avec des cartes grises tant que les données manquent. Pour toi n'est pas détruit à chaque sauvegarde.
- **Site en ligne intouché.**
  - `js/` est figé, ce que contrôle `legacy-drift`.
  - La racine ignore les nouveaux statuts : un titre `je_regarde` disparaît simplement de ses listes (test de F0).
  - Les clés locales commencent par `flair2_`.
  - L'archétype est gardé dans `profil.reglages`, que la racine conserve en fusionnant (à vérifier dans F0).
- **Interrupteurs.** Jamais allumés en production pour un test : l'e2e intercepte `reglages_app` dans sa seule page. Allumage après la revue `securite` et le compte Stripe d'Aubin ; `pub_active` attend Ad Manager.
- **Deux chiffres « vu juste ».** Le même fixture sert au vitest et au test SQL.
- **À deux.** Rien n'est écrit chez le partenaire : sa note va dans ses propres titres, avec la prévision figée au Je regarde.

## 7. Critères d'acceptation du lot 3
| Critère | Vérification |
|---|---|
| Sur mobile, le premier grand choix est visible sans défiler | e2e F1 en 390 × 844, `scrollY = 0`, bandeau affiché : la 1ʳᵉ grande carte et ses 3 boutons finissent au-dessus de la barre d'onglets ; capture |
| Le Profil replié tient sur un écran | e2e F2 avec 13 traits : le bloc « vu juste » finit au-dessus de la barre d'onglets ; ni « modèle », ni « intervalle », ni « % », ni « erreur moyenne » ; capture |
| Un achat test ouvre Flair+, l'annulation le ferme | 1. Node (B1) : des événements signés localement passent par `abonnement_appliquer` ; Flair+ s'ouvre, puis se ferme. 2. e2e F2, toujours lancé : réponses de `paiement` et `portail` interceptées (retours `?flairplus=merci`, puis `portail`) ; « Flair+ » s'affiche en moins de 20 s, puis le gratuit revient, en 3 touchers au plus. 3. Le même e2e sur le vrai serveur, si la clé de service est présente en local : `simuler.ts` sur un compte `@example.com`, supprimé ensuite. 4. Avec le compte Stripe d'Aubin : `lot3-serveur.md`, §4 |
| 5 rangées au plus, pas de « soir », un seul chiffre par carte, carte sponsorisée jamais au rang 1 ni sous 7 | vitest M1 et e2e F1 |
| Taux de déception : dans l'admin, puis dans le Profil s'il est fiable | Déjà dans `admin_moteur`. Dans le Profil, seulement avec 10 recommandés notés et `deception_fiable()` vrai (e2e F2) |

**Écarts à trancher par le directeur** : le brief propose l'import Netflix dès le premier Pour toi, mais le parcours le renvoie au lot 4. Les alertes Flair+ demandent une tâche planifiée.

## Décisions du directeur (11 décembre 2026)
1. **Import Netflix** : au lot 4, comme le parcours. Le lot 3 n'en montre rien.
2. **Alertes Flair+ et « Préviens-moi »** : reportées. Elles demandent une tâche planifiée, donc l'accord explicite d'Aubin (règle 6). La page Flair+ ne les promet pas tant qu'elles n'existent pas.
3. **Pas de branche Supabase** : B1 écrit la migration et ses tests sans outil Supabase. Le directeur relit, applique, puis passe les tests SQL dans une transaction annulée, comme aux lots 0 à 2.
4. **Noms des rangées** : ceux de `lot3-textes.md` (« Choix audacieux », « À regarder d'une traite »), pas ceux de ce plan.
