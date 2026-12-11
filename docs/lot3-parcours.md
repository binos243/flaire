# Lot 3 : parcours de Pour toi, du Profil et de Flair+

Agent `ux-parcours`, 11 décembre 2026. Sources : brief (lot 3, §6, §8, annexe A), `etude-taste.md`, `parcours-lot2.md`, `lot1-parcours.md`, `lot2-parcours.md`, `lot2-paiement.md`, `indicateurs.md`, captures `final-07-pour-toi.png` et `marc-08-pour-toi.png`, `viewPourToi` et `viewProfil` (`app/src/legacy/app.js`). Textes exacts : `marketing`. Événements : existants en clair, ★ réservés, ✚ à ajouter (nom, propriété ou valeur).

**Point de départ.** Dans Pour toi, à 390 × 844, la 1ʳᵉ carte commence à mi-écran, sans boutons, et jusqu'à 9 rangées suivent, dont « Ce soir, un film ». Le Profil parle d'« intervalle à 95 % » et d'« erreur moyenne ».

**Règles communes.**
- **Un chiffre par carte** (lot 1). Une petite carte montre l'affiche, la note prédite, le logo de plateforme (une des siennes d'abord, rien si on ne sait pas) et l'œil Déjà vu en coin. Le badge Valeur sûre ne paraît que sur les grandes cartes et la fiche.
- **Un titre une seule fois à l'écran**, avec priorité au carrousel.
- **Aucun « soir »** (ni « ce soir », « soirée », « bonsoir ») dans Pour toi, la question du lendemain et les messages. La rangée `soir` du moteur disparaît.
- **Pas d'import d'historique** : ni bouton, ni « bientôt ». Il arrive au lot 4.
- **Interrupteurs** : `flairplus_actif`, `pub_active`, `sponsorise_actif` (nouveau, créé éteint par la migration `20261213090000`). Un interrupteur éteint ne laisse aucune trace : ni cadenas, ni prix, ni emplacement vide.
- **Le gratuit d'aujourd'hui le reste**, même déplacé : Envie du moment, Abonnement du mois, tableau par trait, prévisions contre réalité, export et import.

## 1. Les écrans

### A. Pour toi : « Qu'est-ce que je regarde ? »
**Profil** : tous, après la révélation et à chaque retour. **But** : choisir un titre en moins de 30 s.
- **Hiérarchie** :
  1. **En-tête** « Pour toi » avec la loupe. La phrase d'explication disparaît. Le bandeau « Vérifie ton e-mail » tient sur une ligne (44 px).
  2. **Carrousel « Tes meilleurs choix »** de 5 grandes cartes. La suivante dépasse au bord, avec le repère « 1 / 5 ». Chaque carte montre :
     - l'affiche avec ▶ (bande-annonce) ;
     - le titre français et « Tu lui mettrais 8,5 sur 10 » ;
     - le badge Valeur sûre, s'il y a lieu ;
     - la raison en une ligne et le logo de plateforme ;
     - en dessous, **Je regarde** (bouton plein), **Déjà vu** et **Pas pour moi**.

     Ce sont les 5 titres les mieux prédits, en variant genres et formats. Si la personne a déclaré des plateformes (hors « Tout le catalogue »), au moins 3 cartes sur 5 viennent de chez elle, s'il en existe à 7 ou plus.
  3. **Pastilles** : Films · Séries (l'une ou l'autre) · Moins de 2 h · À deux (si le couple est lié) · Mes plateformes (éteinte par défaut ; sans plateformes déclarées, le choix s'ouvre sur place). Elles filtrent toute la page, carrousel compris. Une ligne au-dessus du carrousel rappelle les filtres actifs, avec « Tout effacer ».
  4. **Valeurs sûres** : jamais hors abonnement.
  5. **Nouveautés pour toi** : sorties des 5 derniers mois. S'il y en a moins de 10, on élargit à 12 mois, puis 24, puis on cherche d'autres sorties.
  6. **Deux rangées ADN**, tirées des 4 traits qui font le plus monter sa note. La paire change chaque jour.
  7. **« Voir plus »** se déplie sur place : Paris risqués, À binger, Comédie chaleureuse, Pièges à éviter, Envie du moment, Abonnement du mois. Il est oublié à la visite suivante.

  Le carrousel et 4 rangées font **5 au plus**. Une rangée de moins de 4 titres s'efface. La carte sponsorisée (E) ne compte pas comme une rangée. « À regarder ensemble » et « Affiner ton profil » quittent l'écran : on les retrouve dans Ensemble, la pastille À deux et l'onglet Noter.
- **Gestes** :
  - **Je regarde** : la prédiction est figée aussitôt (`doc.prev`, origine `pour_toi`). Le titre prend le statut ✚ `je_regarde` et monte en tête de Ma liste (« En cours »). La carte reste, marquée « Tu regardes », avec où le voir et « Annuler » pendant 5 s. Elle part après la question du lendemain (B).
  - **Déjà vu** : le 6ᵉ choix prend **la même place**. « Annuler » et « Le noter ? » restent 5 s.
  - **Pas pour moi** : un seul toucher, sans question, avec le même remplacement. Statut ✚ `pas_pour_moi` : le titre sort de Pour toi et de Noter, mais la recherche le trouve encore. Aucun effet sur le moteur avant mesure par `moteur`.
  - **Affiche ou titre** : ouvre la fiche, où **Je regarde** devient l'action principale.
  - **Rangées** : un toucher ouvre la fiche, l'œil marque Déjà vu.
- **Sarah, qui « a tout vu »** :
  1. Elle a déjà « Vu, sans plus » à l'accueil et Déjà vu à vie.
  2. Le remplacement est immédiat : jamais de trou.
  3. ✚ **« Trier mes prochains choix »** apparaît après 2 Déjà vu dans le carrousel le même jour, ou si l'accueil a compté 15 coups de cœur. Une carte sous le carrousel ouvre la grille des 24 titres que Flair proposerait ensuite. Un toucher marque Déjà vu ; « C'est bon » recalcule la page.
  4. Les titres moins connus passent ensuite devant, si `moteur` mesure que les Déjà vu baissent sans perte de justesse.
  5. Les Nouveautés sont en 3ᵉ position : le récent est rarement déjà vu.
- **Échecs** :
  - Réseau lent : cartes grises à la bonne taille, titre et note en texte d'abord. Le moteur tourne sur l'appareil, donc l'écran n'est jamais vide.
  - Hors ligne : chaque action s'applique à l'écran tout de suite, puis s'envoie au retour du réseau.
  - Trop de refus : on élargit (époque, genres, recherche) plutôt que de vider.
  - Filtres sans résultat : « Aucun titre avec ces filtres », et un toucher pour les retirer.
  - Durée inconnue : le titre est exclu de « Moins de 2 h ».
- **Critères** :
  - Playwright : à 390 × 844, la 1ʳᵉ grande carte **et ses 3 boutons** sont visibles sans défiler, bandeau compris ; 5 rangées au plus ; 1 chiffre par petite carte ; 0 doublon ; 0 « soir ».
  - Au moins 50 % des visites comptent une action sur le carrousel.
  - Moins de 15 % des cartes du carrousel marquées Déjà vu. Pour Sarah, après le tri : moins d'une sur 5.
- **Mesure** : `je_regarde`★, `deja_vu`★, ✚ `pas_pour_moi`, ✚ `carrousel`, ✚ `filtre`, ✚ `voir_plus`, ✚ `tri_choix`, `fiche_ouverte`.

### B. Question du lendemain : « Alors, il t'a plu ? »
**Profil** : quiconque a touché Je regarde. **Départ** : la 1ʳᵉ ouverture au moins 6 h après, dans n'importe quel navigateur du compte (statut gardé au serveur). **But** : noter en 1 toucher et voir si Flair a vu juste.
- **Écran** : une feuille en bas de Pour toi, qui ne bloque rien. On y voit une petite affiche, « Alors, [titre] ? » et les 4 mots de Noter (Adoré, Bien, Bof, Rejeté). En petit : « Pas encore fini », « Finalement, pas regardé », « J'ai arrêté ».
- **Après la note** : 2 s de révélation, « Flair avait prévu 8,5. Vu juste. » ou « Raté, Flair en tient compte ». Le titre quitte le carrousel et un nouveau entre. La note compte comme recommandée (indicateur phare).
- **Autres réponses** :
  - « Pas encore fini » : la question revient 3 jours après, 3 fois au plus.
  - « Finalement, pas regardé » : le titre redevient un choix.
  - « J'ai arrêté » : statut abandon, avec les 4 mots en option.
- **Règles** :
  - Une question par visite, la plus ancienne d'abord.
  - Fermée sans réponse, elle revient 2 fois au plus, puis le titre passe dans Ma liste, « À noter ».
  - On peut noter à tout moment depuis la carte ou Ma liste.
  - Pas de notification au lot 3.
  - Avec « À deux », la question va aux deux.
- **Échecs** :
  - Hors ligne : la réponse est gardée, puis envoyée.
  - Déjà répondue ailleurs : la feuille ne s'affiche pas, car le statut est relu au serveur.
- **Critère** :
  - Au moins 50 % des Je regarde notés sous 7 jours.
  - Au moins 70 % des questions vues obtiennent une réponse.
  - Contrôle ✚ `je_regarde_sans_prev` = 0.
- **Mesure** : ✚ `question_lendemain` (`action` : vue, notee, pas_fini, pas_regarde, arrete, fermee), `note` (✚ `origine: lendemain`).

### C. Profil : « Quel spectateur suis-je, et Flair me connaît-il ? »
**Profil** : tous, surtout après 10 notes. **But** : se reconnaître en 10 s, puis vérifier que Flair tient parole. Replié, tout tient sur un écran :
1. **Carte d'identité** :
   - un avatar tiré de l'ADN (formes et couleurs, sans photo) ;
   - un archétype, parmi une douzaine écrits par `marketing`, choisi d'après les 2 traits dominants ;
   - la phrase en trois temps : ce qui t'attire, ce qui te fait décrocher, ce qui fait un 10 ;
   - le nombre de notes.

   Avant 10 notes, la carte porte « provisoire ». L'archétype ne change qu'après une série de 10 ou une question du lendemain, et l'écran de récompense l'annonce.
2. **Ton ADN**, replié sur les 3 traits les plus forts et les plus sûrs. Chaque trait tient sur une ligne : son nom, une barre partant du centre (vers la gauche, ta note baisse ; vers la droite, elle monte) et un mot, « beaucoup » ou « un peu ». Aucun chiffre : un trait incertain a simplement une barre pâle. **« Voir tout mon ADN »** déplie les 13 traits. Toucher un trait affiche « Sur tes 12 titres où il pèse : 9 adorés, 1 raté ».
3. **« Flair a vu juste X fois sur 10 pour toi »**, à partir de 10 prédictions vérifiées, avec sa base (« sur tes 14 titres regardés »). Avant ce seuil : « Encore 4 titres pour le mesurer ». En dessous, repliées : « Mes 5 dernières prédictions », chacune avec la note prévue, ta note et ✓ ou ✗.
4. **Déception**, en une ligne : « Ses conseils t'ont déçu 1 fois sur 10 ». Elle n'apparaît que si la personne a 10 titres recommandés notés et que l'indicateur admin est fiable (30 titres, 20 personnes). Au-delà de 3 sur 10, la ligne propose « Affiner ton profil ».
5. **Réglages en bas**, une ligne dépliable par entrée : Flair+ (si allumé), Mes plateformes, Époque, Grille stricte, Tout le catalogue, Compte, Donner mon avis, Choix publicitaires, Revoir la visite, Refaire le questionnaire, Exporter / Importer, Supprimer mon compte.
- **Échecs** :
  - Moins de 3 traits sûrs : on montre ceux qui le sont, avec « Note 10 titres pour révéler ton ADN ».
  - Aucune prédiction vérifiée : le bloc 3 renvoie vers Je regarde.
- **Critère** :
  - Replié, le bas du bloc 3 reste au-dessus de la barre d'onglets, avec 13 traits (Playwright).
  - Aucun des mots « modèle », « intervalle », « % » ou « erreur moyenne ».
  - Au test en famille, 4 personnes sur 5 redisent leur archétype et un trait.
- **Mesure** : ✚ `profil_vu`, ✚ `explication_ouverte` (✚ `quoi` : adn, predictions, deception).

### D. Flair+ : « Qu'est-ce que j'y gagne, et puis-je en sortir facilement ? »
**Profil** : compte gardé ; 30 notes pour l'essai. **Départ** : jamais pendant l'accueil, la révélation, la 1ʳᵉ visite ni une série de 10.
- **Trois portes pour le découvrir** :
  1. La ligne Flair+ du Profil.
  2. L'offre d'essai sur l'écran de récompense de la série qui franchit 30 notes. Ce jour-là, elle **remplace la bannière pub**. Une seule relance, à 60 notes.
  3. Le toucher d'une fonction Flair+ (« Plus de filtres » au bout des pastilles, crayon de l'avatar, « Préviens-moi » sur une fiche, « Mes statistiques »). Une feuille présente la fonction et mène à la page.
- **La page** :
  1. « Ce qui reste gratuit pour toujours » : accueil, Pour toi, note prédite et raison, Noter, Déjà vu, Ma liste sans limite, couple de base, Profil.
  2. Ce que Flair+ ajoute, seulement ce qui marche déjà : alertes « une valeur sûre arrive sur ta plateforme », filtres fins, statistiques et bilan de l'année, avatar et carte personnalisés, aucune pub. Les groupes illimités viendront avec le lot 4.
  3. L'essai, si la personne y a droit.
  4. Deux boutons directs : « 19,99 € par an (1,67 € par mois) », marqué « le moins cher », puis « 2,99 € par mois ».
  5. « Sans engagement : tu arrêtes en 3 touchers depuis ton Profil. »
  6. En petit, la pub volontaire (E).

  Ni compte à rebours, ni case cochée d'avance.
- **Essai de 7 jours** :
  - Sans carte et sans prélèvement à la fin (décision 17).
  - Une fois par compte. Le serveur vérifie le droit (`essai_possible`).
  - Le Profil affiche « Essai Flair+, encore 5 jours ». Un rappel paraît à J-2 dans Pour toi, et par e-mail quand l'envoi sera en place.
  - À la fin, retour au gratuit sans rien perdre. L'avatar personnalisé est mis de côté jusqu'à un éventuel abonnement.
- **Achat** :
  1. La personne touche une formule. Sans compte vérifié, elle passe d'abord par « Garde tes résultats », puis revient sur la page.
  2. La fonction `paiement` ouvre la page Stripe : carte, Apple Pay, Google Pay.
  3. Au retour (`?flairplus=merci`), l'écran affiche « On active Flair+… » et relit l'abonnement pendant 20 s.
  4. Si l'activation tarde : « Paiement reçu, l'activation arrive », avec une nouvelle lecture à chaque ouverture.
- **Annulation** : Profil → Flair+ → « Gérer mon abonnement » (portail Stripe) → Annuler, soit 3 touchers au plus, comme le veut la loi française (« résiliation en trois clics »). Aucun écran culpabilisant, une question facultative. Le Profil affiche « Flair+ jusqu'au 11 janvier, pas renouvelé » avec « Reprendre ». Supprimer son compte annule d'abord l'abonnement, et l'écran le dit.
- **Ce que voit un abonné** :
  - ni bannière pub (l'espace se replie) ni carte sponsorisée ;
  - « Plus de filtres » actif, et le crayon de l'avatar ;
  - les alertes, réglables dans le Profil (notification si l'appareil la permet ; sur iPhone, seulement dans l'appli installée) ;
  - « Mes statistiques », et un « + » près de l'avatar.
- **Échecs et parades** :
  - Navigateur intégré : pas d'Apple Pay. On affiche « Ouvre dans ton navigateur pour payer avec Apple Pay » ; la carte bancaire marche partout.
  - Appli installée sur iPhone : le paiement s'ouvre dans une vue Safari, et l'abonnement est relu au retour.
  - `?flairplus=annule` : retour à la page, sans reproche.
  - Déjà abonné (409) : « Tu es déjà abonné ».
  - Impayé : Flair+ est gardé 7 jours, et le Profil affiche « Mets à jour ton moyen de paiement ».
- **Interrupteur éteint** : un non-abonné ne voit rien de Flair+. Pas de ligne au Profil, pas d'offre à 30 notes (la bannière pub reste), ni « Plus de filtres », ni crayon, ni « Préviens-moi », ni prix ; `#flairplus` renvoie vers Pour toi. Un abonné garde tout et voit toujours « Gérer mon abonnement ». Les 4 conditions de `lot2-paiement.md` (§5) restent bloquantes.
- **Critère** :
  - Interrupteur éteint : Playwright parcourt tous les écrans et ne trouve aucun « Flair+ », « 2,99 », « 19,99 » ni « essai ».
  - Interrupteur allumé : un achat test ouvre Flair+ en moins de 20 s. L'annulation tient en 3 touchers au plus et ferme Flair+ en fin de période (horloge de test Stripe).
  - 0 offre d'essai avant 30 notes (test serveur).
  - Objectif suivi : 30 % des essais deviennent payants.
- **Mesure** : `flairplus_page`★ (✚ `depuis` : profil, essai_30, fonction, pub), `flairplus_essai`★ (`action`), ✚ `achat_ouvert` (✚ `formule`), `achat`★ et `desabonnement`★ (écrits par le serveur à la confirmation Stripe), ✚ `gerer_abonnement`.

### E. Pub volontaire et carte sponsorisée : « Pourquoi cette pub, et qu'est-ce que j'y gagne ? »
**Pub volontaire « Regarde une pub, débloque Flair+ pendant 24 h »**
- **Conditions** : il faut que `pub_active` **et** `flairplus_actif` soient allumés, un compte gardé, ni abonnement ni essai en cours, aucun déblocage dans les 24 h (contrôle serveur) et une pub chargée d'avance. Sinon, pas de bouton.
- **Où** : en bas de la page Flair+ et dans la feuille d'une fonction Flair+. Jamais dans Pour toi ni Noter, jamais proposée d'office.
- **Gestes** :
  1. La CMP s'affiche d'abord si la personne n'a jamais répondu.
  2. La pub passe en plein écran, avec une croix.
  3. La récompense n'est accordée que sur le signal de la régie. Le serveur enregistre l'échéance à +24 h (✚, hors `abonnements`).
  4. L'écran affiche « Flair+ jusqu'à demain, 21 h 14 ».
- **Échecs** :
  - Pub fermée avant la fin : « Rien n'est débloqué, tu peux réessayer ».
  - Aucune pub disponible : pas de bouton.
  - Consentement refusé : une pub non personnalisée si la régie le permet, sinon pas de bouton.
- **Point ouvert** : sur le web, AdSense ne fait de pub récompensée que dans son « Offerwall », qui conditionne l'accès à une page. Une pub récompensée à la demande passe par Google Ad Manager sur le web ou AdMob dans l'appli. `architecte` tranche avec Aubin quand il ouvrira la régie.

**Carte « Sortie à ne pas rater »** (`sponsorise_actif`)
- **Conditions** :
  - une campagne en cours, saisie dans l'admin (✚ table `sponsorises` : titre, annonceur, dates, plafond) ;
  - une personne non abonnée, qui a accepté la pub (par prudence, tant que `securite` n'a pas jugé le ciblage fait sur l'appareil) ;
  - un titre ni noté, ni Déjà vu, ni « Pas pour moi », dont l'ADN est étiqueté et non deviné ;
  - une **note prédite d'au moins 7**, sans aucun bonus.
- **Place** : une carte seule, entre Valeurs sûres et Nouveautés. **Jamais** en 1ʳᵉ position, ni dans le carrousel, ni dans une rangée. Une seule par écran, et le même titre 3 fois au plus par personne.
- **Aspect** : cadre et fond distincts. « Sponsorisé · par [annonceur] » en haut à gauche, avant le titre. Puis « Tu lui mettrais 7,8 sur 10 », Je regarde et Pas pour moi. « Pourquoi je vois ça ? » ouvre : « Un distributeur paie pour la montrer. Flair ne te la montre que s'il prévoit au moins 7 pour toi. Il ne reçoit rien sur toi. » L'annonceur ne reçoit que des totaux, à partir de 20 personnes.
- **Interrupteur éteint** : aucun trou, et le mot « Sponsorisé » est absent de la page.
- **Critère (E)** :
  - Test unitaire : la carte n'est jamais au rang 1, jamais sous 7, jamais montrée à un abonné.
  - 0 `pub_affichee` sans consentement.
  - Au plus 1 déblocage par 24 h et par compte (test serveur).
  - Au test en famille, 0 personne sur 5 prend la carte pour une recommandation.
- **Mesure** : ✚ `pub_recompense` (`action` : proposee, commencee, accordee, interrompue, indisponible), `pub_consentement`★, `pub_affichee`★ (✚ `ecran`), ✚ `sponsorise` (`action` : vue, ouverte, je_regarde, pas_pour_moi, pourquoi ; ✚ `campagne`).

## 2. Les 4 profils

| Profil | Parcours du lot 3 | Ce qui reste dur |
|---|---|---|
| **Inès** (TikTok, Netflix + Prime) | Carrousel sur un titre Netflix, ▶, puis Je regarde : 3 gestes en moins de 30 s. Le lendemain, dans Safari (compte gardé) : « Adoré » → « Vu juste ». | Restée anonyme dans TikTok, elle perd la question si le stockage est effacé. |
| **Karim et Léa** | Pastille À deux, avec la plus basse des deux notes. Je regarde, puis chacun reçoit sa question. | Groupes et choix à deux en glissant : lot 4. |
| **Marc** (Canal+) | Une grande carte, trois boutons écrits, Canal+ en priorité. Le lendemain, 4 gros mots. Profil : son archétype et son ADN sans chiffre. Rien de Flair+ avant 30 notes. | Glisser le carrousel et trouver « Voir plus » : à vérifier en famille. |
| **Sarah** (a tout vu) | 2 Déjà vu → « Trier mes prochains choix » → 15 affiches touchées sur 24 → carrousel recalculé. | Écarter tout son historique : import, lot 4. |

## 3. Mesure à prévoir (`analyste-donnees`, `dev-back`)
- **Statuts** ✚ `je_regarde` et `pas_pour_moi`, exclus des indicateurs de notes. La note donnée après Je regarde garde l'origine `pour_toi` : la définition de « recommandé » ne change pas.
- **Propriétés** ✚ : `zone` (carrousel, rangee, sponsorise), `rang`, `a_deux`, `vues` (cartes du carrousel affichées dans la visite, base de la part de Déjà vu), `vus`, `quoi`, `etat`, `depuis`, `fonction`, `formule`, `campagne`, `ecran`. Les réservés ★ `je_regarde`, `flairplus_page`, `flairplus_essai`, `achat` et `desabonnement` s'ouvrent.
- **Indicateurs** ✚ :
  - Je regarde notés sous 7 jours (ils nourrissent le phare) ;
  - part de Déjà vu dans le carrousel, globale et par personne ;
  - taux de déception (`admin_moteur`) ;
  - essais commencés, puis payants ;
  - pubs volontaires vues jusqu'au bout ;
  - ouvertures et refus de la carte sponsorisée.
- **Contrôles** ✚ : `je_regarde_sans_prev`, `sponsorise_sous_7` et `sponsorise_abonne`, à 0 comme `pub_sans_consentement`.

## 4. Décisions du directeur (choix de goût délégués par Aubin ; réversibles)
1. **Les filtres s'appliquent à toute la page, carrousel compris.** Un carrousel qui ignore le filtre qu'on vient de toucher casse la confiance.
2. **« À deux » n'apparaît que si le couple est lié.** Sinon, on retombe dans l'impasse B2 du lot 2.
3. **« Moins de 2 h » = films de 2 h au plus, et séries aux épisodes de 30 min au plus.** La vraie question est « j'ai peu de temps ».
4. **L'œil Déjà vu reste sur les petites cartes.** C'est un geste, pas une information ; sans lui, Sarah repasse à 2 gestes par titre.
5. **Après « Je regarde », la carte reste en place jusqu'à la question.** On retrouve son choix une heure après.
6. **« Pas pour moi » se fait en un toucher, sans « pourquoi », et ne touche pas le moteur avant mesure.** La vitesse compte plus qu'une raison que personne ne remplit.
7. **Le titre remplaçant prend la même place, et « Voir plus » s'oublie à la visite suivante.** L'écran reste calme.
8. **« À regarder ensemble » sort de Pour toi au profit de la pastille « À deux ».** Sinon, on dépasse 5 rangées.
9. **Deux rangées ADN, choisies parmi 4 traits, avec une paire qui change chaque jour.** On varie sans perdre le fil.
10. **Pour Sarah, « Trier mes prochains choix » plutôt qu'une annonce de l'import.** On ne promet pas le lot 4.
11. **La question du lendemain arrive en feuille, 6 h au plus tôt, avec « prévu contre réel », sans notification au lot 3.** C'est la meilleure preuve de la promesse.
12. **L'ADN s'affiche sans chiffres.** Ni jargon, ni « 1,7 contre 2,1 » (annexe A).
13. **« Vu juste » s'affiche dès 10 prédictions vérifiées, la déception dès 10 titres recommandés notés et un indicateur fiable.** C'est le même seuil que Valeur sûre.
14. **Rien de l'actuel Pour toi ni de l'actuel Profil ne devient payant.** C'est l'erreur de Taste qu'on évite.
15. **Flair+ n'a que trois portes, et une offre à 30 notes qui remplace la pub ce jour-là (relancée une fois à 60).** Une offre qui enlève une pub est un cadeau.
16. **Deux boutons de prix, l'annuel d'abord, rien de coché, aucun compte à rebours.** C'est honnête et ça se fait en un toucher.
17. **Essai sans carte et sans prélèvement automatique**, pour répondre à la méfiance envers l'abonnement. **Contredit le code en cours** (`supabase/functions/paiement/session.ts` demande la carte et prélève au 8ᵉ jour). À la place : `payment_method_collection=if_required`, puis `missing_payment_method=cancel` en fin d'essai ; Stripe reste le seul à écrire dans `abonnements`. Si la carte est gardée, afficher la date du 1ᵉʳ prélèvement sur le bouton et dans le Profil, avec un rappel obligatoire à J-2.
18. **Pas de groupes illimités sur la page avant le lot 4, et Flair+ retire aussi la carte sponsorisée.** On ne vend que ce qui marche, et « aucune pub » veut dire aucune.
19. **La pub volontaire ne vient qu'à la demande, une fois par 24 h, avec un compte gardé.** Une pub qu'on vient chercher ne gêne pas.
20. **La carte sponsorisée est seule, avec un ADN étiqueté, 3 vues au plus et le consentement pub.** Elle ne peut plus être confondue avec une recommandation.
21. **« Mes plateformes » est éteint par défaut, mais 3 grands choix sur 5 viennent des plateformes de la personne quand c'est possible.** Marc trouve sur Canal+, et Aubin n'est pas restreint.
22. **La bulle 1 de la visite guidée montre « Je regarde »** (« demain, Flair te demande ta note »). La grande carte explique déjà le chiffre.

## Sources (consultées le 11 décembre 2026)
- AdSense, Offerwall : https://support.google.com/adsense/answer/13865318
- Pub récompensée sur le web (Ad Manager) : https://developers.google.com/publisher-tag/samples/display-rewarded-ad
- Essai Stripe sans moyen de paiement : https://docs.stripe.com/payments/checkout/free-trials
- Résiliation en trois clics : https://www.service-public.gouv.fr/particuliers/actualites/A16599
- App Store, règle 3.1.1 (rien d'explicite sur une pub qui débloque une fonction ; à vérifier avant l'appli iPhone) : https://developer.apple.com/app-store/review/guidelines/
