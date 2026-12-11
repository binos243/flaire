# Lot 3 : textes définitifs de Pour toi, du Profil et de Flair+

Agent `marketing`, 11 décembre 2026. Sources : `CLAUDE.md`, `lot3-parcours.md` (écrans A à E, décisions et arbitrages du directeur), `lot2-textes.md` et `lot1-textes.md` (ton, vocabulaire, textes à garder), `brief-refonte.md` (lot 3).

**Le message unique** : « L'IA qui prédit ta note avant que tu regardes. » Il n'est pas répété au lot 3. Ici, chaque texte le prouve : une note prévue, puis « prévu contre réel », puis « Flair a vu juste X fois sur 10 ».

## Règles (identiques aux lots 1 et 2, rappel)

- Tutoiement, phrases courtes, un verbe par phrase. Jamais : modèle, algorithme, probabilité, prior, score, pourcentage, pari, TMDB. Jamais le mot interdit du lot 3 (celui des horaires de fin de journée) : ni dans un titre, ni dans une phrase, ni dans un nom accessible.
- Chiffres : « X fois sur 10 ». Note prédite : `8,5` puis `/10`. Jamais de « % ». Aucun chiffre promis qui ne vient pas d'une mesure.
- Pas de point d'exclamation, pas d'emoji, aucun visage ni extrait de film.
- `{…}` = valeur lue dans les données. Si elle manque, on prend la variante sans valeur. On n'invente jamais un chiffre.
- Largeurs utiles (écran de 390 px, marges de 16 px, soit 358 px) :
  - titre 20 px gras : 26 caractères par ligne ;
  - texte 16 px : 38 ; petit texte 13 px : 48 ;
  - bouton plein 16 px gras : 22 (pleine largeur collée : 24) ;
  - carte de rangée : 11 ;
  - **grande carte du carrousel** (300 px de large, le bord de la suivante dépasse) : titre 18 px gras 2 × 22 ; phrase de note 16 px : 28 ; raison 14 px : 2 × 34 ; bouton plein : 24 ; deux boutons côte à côte : 12 chacun.
- **Max** = espaces compris. Trop long : on raccourcit, on ne réduit pas la police.
- **Interrupteurs** : `flairplus_actif`, `pub_active`, `sponsorise_actif`. Éteint = aucune trace (ni cadenas, ni prix, ni mot « Flair+ », ni « essai », ni « Sponsorisé »). La section 6 réunit toutes les variantes « éteint ».
- Noms de rangées changés par rapport au brief : « Paris risqués » devient « Choix audacieux » (le mot « pari » est banni depuis le lot 1) et « À binger » devient « À regarder d'une traite » (plus simple).

---

## 1. Pour toi

### 1.1 En-tête et bandeau

| Emplacement | Texte | Max |
|---|---|---|
| Titre de l'écran | Pour toi | 8 |
| Phrase d'explication sous le titre | aucune | n/a |
| Loupe, nom accessible | Chercher un titre | 20 |
| Bandeau e-mail non vérifié (1 ligne, 44 px, 13 px) | Vérifie ton e-mail pour débloquer Ensemble | 48 |

### 1.2 Carrousel « Tes meilleurs choix »

| Emplacement | Texte | Max |
|---|---|---|
| Titre de la rangée | Tes meilleurs choix | 26 |
| Sous-titre | aucun (la carte parle d'elle-même) | n/a |
| Repère, petit | 1 / 5 | 5 |
| Repère, nom accessible | Choix 1 sur 5 | 14 |
| Bande-annonce (▶), nom accessible | Voir la bande-annonce | 22 |
| Titre du film ou de la série | titre français, 2 lignes au plus | 2 × 22 |
| Phrase de note | Tu lui mettrais 8,5 sur 10 | 28 |
| Badge (seulement s'il y a lieu) | Valeur sûre | 11 |
| Raison | une ligne rédigée par le moteur, coupée avec « … » | 2 × 34 |
| Plateforme | logo seul ; si aucune : « Pas sur tes plateformes. » | 24 |
| Bouton plein | Je regarde | 24 |
| Bouton secondaire | Déjà vu | 12 |
| Bouton secondaire | Pas pour moi | 12 |
| Nom accessible, Je regarde | Je regarde ce titre | 22 |
| Nom accessible, Pas pour moi | Pas pour moi : ne plus me le proposer | 40 |

### 1.3 Après un geste sur une grande carte

| Cas | Texte | Max |
|---|---|---|
| Je regarde, étiquette sur la carte | Tu regardes | 12 |
| Je regarde, ligne sous l'étiquette | Sur {plateforme} | 28 |
| Je regarde, ligne si aucune plateforme | Pas sur tes plateformes pour l'instant. | 2 × 34 |
| Je regarde, bouton discret (5 s) | Annuler | 7 |
| Je regarde, message (toast) | On te demandera ce que tu en as pensé. | 2 × 38 |
| Déjà vu, message (toast, 5 s) | Déjà vu : {titre court}. | 40 |
| Déjà vu, si le titre est long | Déjà vu. | 8 |
| Déjà vu, actions du toast | Annuler · Le noter ? | 7 + 9 |
| Pas pour moi, message (toast, 5 s) | Pas pour moi : {titre court}. | 40 |
| Pas pour moi, si le titre est long | C'est noté. | 11 |
| Pas pour moi, action | Annuler | 7 |

Sans réseau : l'effet est immédiat à l'écran, aucun message. Au retour du réseau : rien.

### 1.4 Filtres (pastilles)

| Emplacement | Texte | Max |
|---|---|---|
| Pastille | Films | 16 |
| Pastille | Séries | 16 |
| Pastille | Moins de 2 h | 16 |
| Pastille (couple lié seulement) | À deux | 16 |
| Pastille | Mes plateformes | 16 |
| Pastille Flair+ (seulement si `flairplus_actif`) | Plus de filtres | 16 |
| Aide « Moins de 2 h » (petit, au toucher long) | Films de 2 h au plus. Séries : épisodes de 30 min au plus. | 2 × 48 |
| Aide « À deux » (petit, au toucher long) | On prend la note la plus basse des deux. | 48 |
| Rappel au-dessus du carrousel | {filtre} · {filtre} | n/a |
| Lien du rappel | Tout effacer | 13 |
| Aucun résultat avec ces filtres | Rien ne correspond à ces filtres. | 2 × 38 |
| Bouton sous « aucun résultat » | Tout effacer | 22 |
| « Mes plateformes », aucune plateforme connue : titre de la feuille | Tu as quoi comme abonnements ? | 2 × 26 |
| Feuille, aide | Plusieurs choix possibles. Tu pourras changer. | 48 |
| Feuille, bouton | Valider | 22 |

La feuille des plateformes reprend les choix du lot 2 (Aucun compris).

### 1.5 Rangées fixes

| Rangée | Titre (max 26) | Sous-titre, petit (max 48) |
|---|---|---|
| Valeurs sûres | Valeurs sûres | Des titres dont Flair est très sûr. |
| Nouveautés pour toi (sorties des 12 derniers mois) | Nouveautés pour toi | Des sorties récentes à ton goût. |
| Nouveautés, quand on a dû chercher plus loin (plus de 12 mois) | Sorties récentes pour toi | Un peu moins neuves, toujours à ton goût. |

Rien de plus sur les petites cartes que l'affiche, le chiffre, la plateforme et l'œil Déjà vu. Une rangée de moins de 4 titres disparaît, sans message.

### 1.6 Les deux rangées nommées d'après l'ADN

**Règle de nommage.**
1. Le titre dit ce que le trait fait aimer, en mots de tous les jours. Jamais le nom technique du trait, jamais « ADN », jamais un chiffre.
2. Un groupe nominal ou une courte phrase, 26 caractères au plus. Pas de point.
3. Le sous-titre, en tutoyant, dit la cause : « Tu aimes… » + ce que le trait fait aimer. 48 caractères au plus.
4. Les deux rangées viennent de deux traits différents, parmi les 4 traits qui font le plus monter ta note. La paire change chaque jour.
5. Les traits qui font baisser la note (Ça traîne, Énigme dévoilée trop tôt) ne donnent jamais de rangée.
6. Si le trait est déjà couvert par une rangée de « Voir plus » (comédie chaleureuse), cette rangée de « Voir plus » disparaît : un titre n'apparaît qu'une fois.

**11 exemples, un par trait qui peut donner une rangée.**

| Trait | Titre de la rangée | Max 26 | Sous-titre | Max 48 |
|---|---|---|---|---|
| Énigme ou jeu à règles | Des mystères à résoudre | 23 | Tu aimes les questions qui obsèdent. | 36 |
| Le plus malin de la pièce | Le plus malin gagne | 19 | Tu aimes quand l'intelligence l'emporte. | 40 |
| L'emprise | Tension du quotidien | 20 | Tu aimes la menace qui s'installe. | 34 |
| Comédie chaleureuse | Comédie qui fait du bien | 24 | Tu aimes rire sans cynisme. | 27 |
| Adolescence et surnaturel | Pouvoirs et secrets d'ado | 25 | Tu aimes le surnaturel qui trouble. | 35 |
| Grand spectacle d'action | Du grand spectacle | 18 | Tu aimes quand ça explose et ça cogne. | 38 |
| Satire ou ironie | Ça se moque du monde | 20 | Tu aimes l'ironie qui pique. | 28 |
| Une affaire par épisode | Une affaire par épisode | 23 | Tu aimes les affaires bouclées vite. | 36 |
| Un retournement par épisode | Ça va vite | 11 | Tu aimes quand ça avance sans temps mort. | 43 |
| Enquête réaliste à retournement | Enquêtes à retournement | 23 | Tu aimes la chute qu'on n'attend pas. | 37 |
| Histoire bouclée | Avec une vraie fin | 18 | Tu aimes les histoires qui se terminent. | 40 |

Ces 11 exemples couvrent tous les traits capables de donner une rangée.

**Si l'ADN n'est pas assez sûr** (moins de 4 traits sûrs) : les deux rangées s'appellent « Dans ton style » (15) et « Un peu d'audace » (16), avec les sous-titres « Proche de ce que tu as aimé. » (27) et « Un cran au-dessus de ton goût habituel. » (40).

### 1.7 « Voir plus »

| Emplacement | Texte | Max |
|---|---|---|
| Bouton (fin des 5 rangées) | Voir plus | 22 |
| Bouton une fois ouvert | Voir moins | 22 |
| Nom accessible | Voir plus de rangées | 22 |

| Rangée dépliée | Titre (max 26) | Sous-titre, petit (max 48) |
|---|---|---|
| Choix audacieux | Choix audacieux | Moins sûrs, mais ils peuvent te plaire. |
| À regarder d'une traite | À regarder d'une traite | Des séries qu'on enchaîne sans lever la tête. |
| Comédie chaleureuse | Comédie chaleureuse | Du rire sans cynisme. |
| Pièges à éviter | Pièges à éviter | Connus, mais Flair prévoit une note basse. |
| Envie du moment | Envie du moment | Choisis une ambiance, Flair cherche. |
| Abonnement du mois | Abonnement du mois | Où se trouve la plus grande valeur pour toi. |

Les choix d'ambiance de « Envie du moment » et le contenu de « Abonnement du mois » restent ceux de la version actuelle, gratuits pour toujours.

### 1.8 États vides et chargement

| Cas | Texte | Max |
|---|---|---|
| Moins de 5 choix : le carrousel montre ce qu'il a | aucun message | n/a |
| Aucun choix du tout | Pas encore de choix pour toi. Note quelques titres. | 2 × 38 |
| Bouton sous ce message | Noter 10 titres | 22 |
| Toutes les rangées vides | Rien pour l'instant. Reviens vite. | 34 |
| Rangée de moins de 4 titres | la rangée disparaît, aucun message | n/a |
| Titre sans durée connue sous « Moins de 2 h » | le titre n'apparaît pas, aucun message | n/a |
| Chargement | cartes grises à la bonne taille, titre et note en texte d'abord | n/a |
| Réseau coupé (bandeau 1 ligne) | Hors connexion. Tes réponses sont gardées. | 42 |
| Échec d'enregistrement (bandeau discret) | Pas pu enregistrer. On réessaie. | 33 |
| Bouton si l'échec dure | Réessayer | 9 |

### 1.9 « Trier mes prochains choix » (Sarah)

Une carte qui apparaît après 2 Déjà vu le même jour, ou dès 15 coups de cœur à l'accueil. Elle ouvre la grille des 24 titres qui viendraient ensuite.

| Emplacement | Texte | Max |
|---|---|---|
| Titre de la carte | Trier mes prochains choix | 26 |
| Phrase (après 2 Déjà vu) | Tu as déjà vu beaucoup de titres. Touche ceux que tu connais. | 2 × 38 |
| Phrase (dès 15 coups de cœur) | Tu connais déjà beaucoup de titres. Touche ceux que tu as vus. | 2 × 38 |
| Bouton de la carte | Trier | 22 |
| Discret | Plus tard | 9 |
| Titre de la grille | Qu'as-tu déjà vu ? | 26 |
| Aide, petit | Touche chaque titre que tu as déjà vu. | 48 |
| Compteur, petit | {n} touchés | 14 |
| Bouton (au moins un titre touché) | C'est bon | 22 |
| Bouton (aucun titre touché) | Rien de déjà vu | 22 |
| Pendant le recalcul | On recalcule tes choix. | 24 |
| Après le recalcul (toast) | Tes choix sont à jour. | 24 |
| Nom accessible d'un titre touché | Déjà vu : {titre}. Touche pour annuler. | 48 |

La carte ne parle jamais de l'import (lot 4).

### 1.10 Carte « Sortie à ne pas rater » (si `sponsorise_actif`)

| Emplacement | Texte | Max |
|---|---|---|
| Étiquette en haut à gauche, avant le titre, petit | Sponsorisé · par {annonceur} | 48 |
| Titre de la carte | Sortie à ne pas rater | 26 |
| Titre du film ou de la série | titre français, 2 lignes au plus | 2 × 26 |
| Phrase de note | Tu lui mettrais 7,8 sur 10 | 28 |
| Bouton plein | Je regarde | 22 |
| Bouton secondaire | Pas pour moi | 12 |
| Lien, petit | Pourquoi cette carte ? | 24 |
| Après « Pas pour moi » (toast) | Compris, on ne te la remontrera pas. | 38 |

**Bulle « Pourquoi cette carte ? »** (feuille en bas d'écran)

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Pourquoi cette carte ? | 26 |
| Phrase 1 | Un distributeur paie pour la montrer. | 38 |
| Phrase 2 | Flair ne te la propose que s'il prévoit au moins 7 sur 10 pour toi. | 2 × 38 |
| Phrase 3 | Le distributeur ne reçoit rien sur toi. Il voit seulement des totaux. | 2 × 38 |
| Phrase 4, petit | Tu peux changer ton choix dans Choix publicitaires. | 2 × 48 |
| Bouton | Compris | 22 |

Aucun chiffre sur le nombre de personnes ici : le seuil de 20 personnes est une règle interne, pas une promesse à l'écran.

### 1.11 Visite guidée : bulle 1 remplacée

La bulle 1 du lot 2 (« C'est la note que tu lui mettrais… ») est remplacée. Elle pointe le bouton Je regarde de la première grande carte, car la grande carte explique déjà le chiffre. Les bulles 2 et 3 restent inchangées.

| Emplacement | Texte | Max |
|---|---|---|
| Bulle 1 (pointe Je regarde) | Touche Je regarde sur ce que tu veux voir. Flair te demandera ensuite ce que tu en as pensé. | 3 × 38 |
| Boutons, progression, « Passer » | inchangés | n/a |

---

## 2. Question du lendemain

Feuille en bas de Pour toi, à la première ouverture au moins 6 h après Je regarde. Elle ne bloque rien.

| Emplacement | Texte | Max |
|---|---|---|
| Petite affiche | affiche du titre | n/a |
| Titre (titre court, 17 caractères au plus) | Alors, {titre} ? | 26 |
| Titre (titre long) | Alors, il t'a plu ? | 26 |
| Sous le titre, quand le titre est long (petit) | {titre} | 48 |
| Titre lancé à deux | Tu l'as regardé avec {prénom}. Et toi ? | 2 × 38 |
| Les 4 mots de note | Adoré · Bien · Bof · Rejeté | 6 chacun |
| Lien, petit | Pas encore fini | 16 |
| Lien, petit | Finalement, pas regardé | 24 |
| Lien, petit | J'ai arrêté | 12 |
| Fermer, nom accessible | Fermer | 8 |
| Après « Pas encore fini » (toast) | On te redemande dans 3 jours. | 30 |
| Après « Finalement, pas regardé » (toast) | Il revient dans tes choix. | 28 |
| Après « J'ai arrêté » (toast) | C'est noté. | 12 |
| Échec d'enregistrement | Pas pu enregistrer. On réessaie. | 33 |

### Prévu contre réel

Une ligne, 2 secondes, juste après la note. Le chiffre vient de la prévision figée au moment du Je regarde.

| Cas | Texte | Max |
|---|---|---|
| Vu juste (Adoré ou Bien) | Flair avait prévu {8,5}. Vu juste. | 38 |
| Raté (Bof ou Rejeté) | Flair avait prévu {8,5}. Pas cette fois. | 38 |
| Raté, ligne suivante, petit | Ta note l'aide à mieux viser. | 48 |
| Arrêté ou sans note | aucune ligne | n/a |

### Ma liste, rubrique « À noter »

Un titre dont la question est restée sans réponse (2 relances au plus) passe ici.

| Emplacement | Texte | Max |
|---|---|---|
| Titre de la rubrique | À noter | 26 |
| Sous-titre, petit | Tu les as regardés. Alors ? | 48 |
| Rubrique vide | aucune rubrique | n/a |

---

## 3. Profil

### 3.1 Carte d'identité

| Emplacement | Texte | Max |
|---|---|---|
| Avatar | tiré de l'ADN, aucune photo | n/a |
| Nom de l'archétype | voir 3.2 | 26 |
| Étiquette avant 10 notes | Premier portrait | 16 |
| Aide sous « Premier portrait », petit | Il se précisera avec tes notes. | 48 |
| Changement d'archétype (écran de récompense) | Nouveau portrait : {archétype} | 2 × 26 |

### 3.2 Les 12 archétypes

Choisis d'après les 2 traits les plus forts. Il ne change qu'après une série de 10 ou une question du lendemain. Nom : 26 caractères au plus. Phrase : 2 lignes de 38 au plus.

| Archétype (nom) | Choisi quand les traits forts sont | Phrase |
|---|---|---|
| Détective dans l'âme | Énigme, Enquête réaliste | Tu veux trouver la clé avant la fin. |
| Esprit stratège | Le plus malin, Énigme | Tu aimes voir le plus malin gagner. |
| Les nerfs à vif | Emprise, Rythme | Tu aimes sentir l'étau se resserrer. |
| Bonne humeur | Comédie chaleureuse | Tu veux rire sans cynisme, avec du cœur. |
| Rêveur du bizarre | Adolescence et surnaturel | Tu aimes ce qui trouble et ce qui s'éveille. |
| Grand spectacle | Action | Tu veux que ça explose, que ça cogne. |
| Regard ironique | Satire | Tu aimes qu'on se moque du monde, avec esprit. |
| Adepte des affaires | Une affaire par épisode | Tu aimes une affaire bouclée par épisode. |
| Rythme d'enfer | Un retournement par épisode | Tu veux un coup de théâtre à chaque épisode. |
| Amateur de chutes | Enquête réaliste, Retournement | Tu aimes la fin qu'on n'attend pas. |
| Pour aller au bout | Histoire bouclée | Tu veux une histoire qui finit vraiment. |
| Curieux de tout | aucun trait dominant | Tu aimes des genres très différents. |

Avant 3 notes : pas d'archétype, voir 3.7.

### 3.3 La phrase en trois temps

Trois lignes de 38 caractères au plus, une par temps. Les fragments viennent du tableau ci-dessous : jamais un nom technique de trait, jamais un nombre.

| Temps | Gabarit | Max |
|---|---|---|
| 1. Ce qui t'attire | Tu aimes {attire_1} et {attire_2}. | 2 × 38 |
| 2. Ce qui te fait décrocher | Tu décroches quand {décroche}. | 2 × 38 |
| 3. Ce qui fait un 10 | Ton 10 : {attire_1}, avec {plus}. | 2 × 38 |

Le temps 3 prend pour `{plus}` le trait « finition » le plus fort s'il y en a un (voir colonne « plus »), sinon on écrit « Ton 10 : {attire_1} et {attire_2}. »

**Exemple.** « Tu aimes les mystères qui obsèdent et les esprits les plus malins. / Tu décroches quand ça traîne en longueur. / Ton 10 : les mystères qui obsèdent, avec une vraie fin. »

| Trait | {attire} (après « Tu aimes ») | {décroche} (après « Tu décroches quand ») | {plus} (après « avec ») |
|---|---|---|---|
| Énigme | les mystères qui obsèdent | le mystère n'avance pas | n/a |
| Ruse | les esprits les plus malins | les héros gagnent sans réfléchir | n/a |
| Emprise | la menace qui se resserre | la menace s'éloigne | n/a |
| Comédie | la comédie sans cynisme | l'humour est cynique | n/a |
| Surnaturel | le surnaturel qui trouble | tout est expliqué | n/a |
| Action | le grand spectacle | tout est spectacle | n/a |
| Satire | l'ironie qui pique | tout est moquerie | n/a |
| Procédural | une affaire par épisode | chaque épisode se ressemble | n/a |
| Lenteur | prendre son temps | ça traîne en longueur | n/a |
| Dévoilée | savoir très tôt | le mystère est expliqué trop tôt | n/a |
| Rythme | les coups de théâtre | ça ralentit | un rythme qui ne retombe pas |
| Twist réaliste | les enquêtes à retournement | la fin est prévisible | une chute qu'on n'attend pas |
| Bouclée | les histoires bouclées | l'histoire n'a pas de fin | une vraie fin |

Variantes si une valeur manque (reprises du lot 2) :
- Temps 2 absent : « Ce que tu fuis, on le saura mieux avec tes notes. » (52, 2 lignes)
- Temps 3 absent : « Note quelques titres pour trouver ton 10. » (42, 2 lignes)
- Tout absent : « Voilà un premier aperçu de tes goûts. » (38)

### 3.4 Ton ADN, replié

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Ton ADN | 26 |
| Sous-titre, petit | Ce qui fait monter ou baisser ta note. | 48 |
| Légende de la barre, petit | À gauche, il baisse ta note. À droite, il la monte. | 2 × 48 |
| Mot sur un trait fort | beaucoup | 9 |
| Mot sur un trait léger | un peu | 7 |
| Légende d'une barre pâle, petit | Barre pâle : Flair n'est pas encore sûr. | 48 |
| Bouton qui déplie | Voir tout mon ADN | 22 |
| Bouton qui replie | Replier | 8 |
| Nom accessible d'un trait | {nom} : monte ta note, beaucoup | 48 |
| Nom accessible d'un trait (baisse) | {nom} : baisse ta note, un peu | 48 |
| Nom accessible d'un trait pâle | {nom} : pas encore sûr | 48 |

Au toucher d'un trait (2 lignes de 48 au plus) :

| Cas | Texte |
|---|---|
| Usuel | Sur tes {n} titres où il pèse : {a} adorés, {b} ratés |
| Un seul raté | Sur tes {n} titres où il pèse : {a} adorés, 1 raté |
| Aucun raté | Sur tes {n} titres où il pèse : {a} adorés, aucun raté |
| Aucun titre noté avec ce trait | Pas encore de titre noté avec ce trait. |

### 3.5 Les 13 traits, une ligne chacun (sans chiffres)

Nom : 20 caractères au plus (bloc gauche). Ligne : 48 caractères au plus, 13 px. Aucun chiffre ni pourcentage. Ordre : les 5 traits qui attirent, les 5 qui peuvent faire décrocher, les 3 qui nuancent.

| Trait | Nom affiché | Ligne | Max ligne |
|---|---|---|---|
| Énigme ou jeu à règles | Énigme | Un mystère qui obsède, un jeu à règles. | 40 |
| Le plus malin de la pièce | Ruse | Le plus malin gagne par la tête. | 33 |
| L'emprise | Emprise | Une menace qui se resserre sur le quotidien. | 44 |
| Comédie chaleureuse | Comédie | Une comédie chaleureuse, sans cynisme. | 39 |
| Adolescence et surnaturel | Surnaturel | Des ados, du surnaturel trouble, des pouvoirs. | 46 |
| Grand spectacle d'action | Action | Poursuites, combats, grand spectacle. | 37 |
| Satire ou ironie | Satire | L'ironie et la satire sur la société. | 38 |
| Une affaire par épisode | Affaire par épisode | Une affaire bouclée à chaque épisode. | 37 |
| Ça traîne | Lenteur | Un rythme lent, des épisodes de trop. | 37 |
| Énigme dévoilée trop tôt | Mystère dévoilé | Le mystère est expliqué trop tôt. | 33 |
| Un retournement par épisode | Rythme rapide | Un coup de théâtre à chaque épisode. | 36 |
| Enquête réaliste à retournement | Chute finale | Une enquête réaliste, avec sa chute à la fin. | 45 |
| Histoire bouclée | Vraie fin | Une histoire qui a une vraie fin. | 33 |

### 3.6 « Flair a vu juste X fois sur 10 pour toi » et les 5 dernières prédictions

| Emplacement | Texte | Max |
|---|---|---|
| Titre (dès 10 prédictions vérifiées) | Flair a vu juste {X} fois sur 10 pour toi | 2 × 26 |
| Base, petit | Sur tes {N} titres vérifiés. | 48 |
| Définition, petit (au toucher de « ? ») | On compte les titres que Flair te conseillait, que tu as notés, et que tu as aimés. | 2 × 48 |
| Encouragement, petit | Plus tu notes, plus Flair vise juste. | 48 |
| Bouton qui déplie | Voir mes 5 dernières prédictions | 32 |
| Bouton qui replie | Replier | 8 |
| Ligne d'une prédiction, ligne 1 | {titre} | 38 |
| Ligne d'une prédiction, ligne 2, petit | Prévu {8,5} · Toi : {Adoré} | 48 |
| Marque, vu juste | ✓ (nom accessible : Vu juste) | 9 |
| Marque, raté | ✗ (nom accessible : Raté) | 5 |

Le chiffre `{X}` suit la même définition que l'indicateur `justesse` : un seul chiffre circule dans Flair et dans l'espace admin.

### 3.7 Taux de déception, en clair

La ligne ne s'affiche que si la personne a noté au moins 10 titres recommandés et que l'indicateur est fiable.

| Cas | Texte | Max |
|---|---|---|
| Titre (1 à 3 fois sur 10) | Ses conseils t'ont déçu {X} fois sur 10 | 2 × 26 |
| Titre, aucun conseil raté | Aucun de ses conseils ne t'a déçu. | 2 × 26 |
| Définition, petit | Déçu : tu as mis moins de 6 sur 10. | 48 |
| Plus de 3 fois sur 10, ligne qui suit | C'est trop. Affine ton profil pour qu'il vise mieux. | 2 × 38 |
| Plus de 3 fois sur 10, lien | Affiner ton profil : 10 titres | 30 |

### 3.8 États « pas encore assez de notes »

| Cas | Texte | Max |
|---|---|---|
| Carte d'identité, moins de 3 notes (pas d'archétype) | Pas encore assez de notes pour te cerner. | 2 × 38 |
| Bouton sous ce message | Note 10 titres | 22 |
| ADN, moins de 3 traits sûrs : phrase | On ne montre que les traits sûrs. | 38 |
| ADN, moins de 3 traits sûrs : lien | Note 10 titres pour en voir plus. | 48 |
| ADN, aucun trait sûr | Note 10 titres pour voir ton ADN. | 38 |
| Justesse, avant 10 prédictions vérifiées | Flair a vu juste ? Encore {n} titres pour le mesurer. | 2 × 38 |
| Justesse, à 1 titre | Flair a vu juste ? Encore 1 titre pour le mesurer. | 2 × 38 |
| Justesse, aucune prédiction | Touche Je regarde, puis note. Tu verras si Flair a vu juste. | 2 × 38 |
| Déception, pas assez de titres | aucune ligne | n/a |
| Cinq dernières prédictions, aucune | aucune ligne | n/a |

### 3.9 Réglages, en bas

Une ligne dépliable chacun, textes inchangés sauf indiqué. Ordre : Flair+ (seulement si `flairplus_actif` ou abonnement en cours), Mes plateformes, Époque, Grille stricte, Tout le catalogue, Compte, Avis, Choix publicitaires, Revoir la visite, Refaire le questionnaire, Exporter / Importer, Supprimer mon compte.

| Emplacement | Texte | Max |
|---|---|---|
| Ligne Flair+, non abonné | Flair+ | 20 |
| Sous-texte, non abonné, petit | Voir ce que Flair+ ajoute. | 48 |
| Ligne Flair+, essai (n jours) | Essai Flair+, encore {n} jours | 32 |
| Ligne Flair+, essai, 1 jour | Essai Flair+, encore 1 jour | 32 |
| Ligne Flair+, essai, dernier jour | Essai Flair+, dernier jour | 32 |
| Ligne Flair+, abonné | Flair+ actif | 20 |
| Ligne Flair+, arrêt programmé | Flair+ jusqu'au {date}, pas renouvelé | 48 |
| Bouton, arrêt programmé | Reprendre | 22 |
| Ligne Flair+, impayé | Flair+ : paiement à mettre à jour | 48 |
| Ligne Flair+, pub volontaire | Flair+ jusqu'à demain, {heure} | 32 |
| Lien (abonné, en essai ou en arrêt programmé) | Gérer mon abonnement | 22 |
| Choix publicitaires | inchangé (lot 1) | n/a |

---

## 4. Flair+

La page n'existe que si `flairplus_actif` est allumé. Départ : jamais pendant l'accueil, la révélation, la première visite ni une série de 10.

### 4.1 Les trois portes

**Porte 2 : l'offre à 30 notes** (écran de récompense qui franchit 30 notes, à la place de la bannière pub ce jour-là ; une seule relance à 60 notes)

| Emplacement | Texte | Max |
|---|---|---|
| Titre (30 notes) | Tu as noté 30 titres | 26 |
| Phrase | Pour te remercier : 7 jours de Flair+, sans carte. | 2 × 38 |
| Bouton plein | Essayer 7 jours | 22 |
| Discret | Plus tard | 9 |
| Titre (relance à 60 notes) | Tu as noté 60 titres | 26 |
| Phrase (relance) | Tes 7 jours de Flair+ t'attendent toujours. | 2 × 38 |
| Boutons (relance) | Essayer 7 jours · Plus tard | 22 · 9 |

**Porte 3 : feuille d'une fonction Flair+** (la personne touche une fonction payante)

| Fonction | Titre (max 26) | Phrase (max 2 × 38) |
|---|---|---|
| Plus de filtres | Des filtres plus fins | C'est dans Flair+. Les filtres de base restent gratuits. |
| Crayon de l'avatar | Ton avatar, à ton goût | Change ses couleurs et sa carte avec Flair+. |
| « Préviens-moi » sur une fiche | Une alerte, avec Flair+ | On te prévient quand ce titre arrive sur ta plateforme. |
| « Mes statistiques » | Tes statistiques | Ton bilan et tes chiffres sont dans Flair+. |

| Emplacement | Texte | Max |
|---|---|---|
| Bouton plein | Voir Flair+ | 22 |
| Discret | Pas maintenant | 14 |
| Bouton « Préviens-moi » sur la fiche (Flair+ allumé) | Préviens-moi | 16 |

### 4.2 La page

Les blocs se lisent de haut en bas, dans cet ordre. Rien n'est coché d'avance, aucun compte à rebours.

**Titre de la page** : Flair+ (7).

**Bloc 1. Ce qui reste gratuit pour toujours**

| Emplacement | Texte | Max |
|---|---|---|
| Titre (2 lignes) | Ce qui reste gratuit pour toujours | 2 × 26 |
| Ligne | L'accueil et Pour toi | 38 |
| Ligne | La note prévue et sa raison | 38 |
| Ligne | Noter, autant que tu veux | 38 |
| Ligne | Je regarde et Déjà vu | 38 |
| Ligne | Ma liste, sans limite | 38 |
| Ligne | Ensemble, pour un couple | 38 |
| Ligne | Ton profil et ton ADN | 38 |
| Ligne de clôture, petit | Rien de tout cela ne deviendra payant. | 48 |

**Bloc 2. Ce que Flair+ ajoute**

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Ce que Flair+ ajoute | 26 |
| Ligne | Une alerte quand une valeur sûre arrive sur ta plateforme | 2 × 38 |
| Ligne | Des filtres plus fins | 38 |
| Ligne | Tes statistiques et le bilan de ton année | 2 × 38 |
| Ligne | Ton avatar et ta carte à ton goût | 38 |
| Ligne | Aucune pub, aucune carte sponsorisée | 38 |
| Aide sous les alertes, petit (iPhone) | Sur iPhone, installe Flair sur ton écran d'accueil pour les alertes. | 2 × 48 |

Les groupes illimités ne sont pas écrits ici (lot 4). Chaque ligne est supprimée tant que la fonction ne marche pas.

**Bloc 3. L'essai** (seulement si la personne y a droit : 30 notes, essai jamais utilisé)

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Essaie 7 jours | 26 |
| Phrase | Tu testes tout, sans carte bancaire. | 2 × 38 |
| Phrase, le 7ᵉ jour | Au 7ᵉ jour, Flair+ s'arrête tout seul. Tu reviens au gratuit, sans rien perdre. | 3 × 38 |
| Phrase, pour le garder | Pour le garder, ajoute ta carte avant la fin. | 2 × 38 |

**Bloc 4. Les prix** : deux boutons, l'annuel d'abord. Chaque bouton est sur 2 lignes : une ligne principale (16 px gras, 22 max), une ligne en petit (13 px, 40 max).

| Bouton | Ligne 1 | Ligne 2 (petit) |
|---|---|---|
| Annuel, avec essai | Essayer 7 jours | puis 19,99 € par an (1,67 € par mois) |
| Mensuel, avec essai | Essayer 7 jours | puis 2,99 € par mois |
| Annuel, sans essai | 19,99 € par an | soit 1,67 € par mois |
| Mensuel, sans essai | 2,99 € par mois | sans durée minimale |
| Badge sur l'annuel | Le moins cher | 13 |

**Bloc 5. Sans engagement**

| Emplacement | Texte | Max |
|---|---|---|
| Phrase | Sans engagement : tu arrêtes en quelques touchers depuis ton Profil. | 2 × 38 |
| Phrase, petit | Flair+ dure jusqu'à la fin de la période payée. | 48 |

**Bloc 6. La pub volontaire** (voir section 5) apparaît en bas, en bouton secondaire, seulement si `pub_active` est allumé.

**Avant l'achat, compte non vérifié**

| Emplacement | Texte | Max |
|---|---|---|
| Phrase | Pour t'abonner, garde d'abord tes résultats. | 2 × 38 |
| Bouton | Garder mes résultats | 22 |

### 4.3 Paiement et retours

| Cas | Texte | Max |
|---|---|---|
| Ouverture du paiement | On ouvre la page de paiement. | 30 |
| Navigateur intégré (pas d'Apple Pay) | Ouvre dans ton navigateur pour payer avec Apple Pay. La carte marche partout. | 3 × 38 |
| Retour `?flairplus=merci`, vérification | On active Flair+… | 20 |
| Merci, abonnement actif | Merci. Flair+ est actif. | 26 |
| Merci, essai commencé | Ton essai commence. Il finit le {date}. | 2 × 38 |
| Merci, bouton | Retour à Pour toi | 22 |
| Merci, activation encore en attente | Paiement reçu, l'activation arrive. | 38 |
| Activation qui arrive plus tard (toast) | Flair+ est actif. | 20 |
| Retour `?flairplus=annule` | Paiement annulé. Rien n'a été prélevé. | 38 |
| Retour `?flairplus=annule`, bouton | Revoir les prix | 22 |
| Erreur d'ouverture du paiement | La page de paiement ne s'ouvre pas. Réessaie dans un instant. | 2 × 38 |

### 4.4 Messages d'erreur

| Code | Texte | Max |
|---|---|---|
| `essai_impossible` (générique) | L'essai n'est pas possible pour ce compte. Tu peux choisir une formule. | 2 × 38 |
| `essai_impossible` (essai déjà utilisé) | Tu as déjà eu ton essai de 7 jours. | 2 × 38 |
| `essai_impossible` (moins de 30 notes) | L'essai arrive après 30 notes. | 2 × 38 |
| `deja_abonne` (code 409) | Tu es déjà abonné à Flair+. | 2 × 38 |
| `deja_abonne`, bouton | Gérer mon abonnement | 22 |
| `abonnement_actif` à la suppression du compte | Ton abonnement Flair+ est encore actif. Arrête-le d'abord, puis supprime ton compte. | 3 × 38 |
| `abonnement_actif`, bouton | Gérer mon abonnement | 22 |
| `abonnement_actif`, discret | Garder mon compte | 17 |
| Réseau coupé | Pas de connexion. Réessaie dans un instant. | 45 |
| Erreur inattendue | Ça n'a pas marché. Réessaie dans quelques minutes. | 2 × 38 |
| Paiement non passé (impayé) | Ton paiement n'est pas passé. Flair+ reste actif 7 jours. | 2 × 38 |
| Impayé, bouton | Mettre à jour | 22 |

### 4.5 Rappel de fin d'essai et fin de l'essai

| Cas | Texte | Max |
|---|---|---|
| Rappel à J-2, dans Pour toi (carte) | Ton essai Flair+ finit dans 2 jours. Pour le garder, ajoute ta carte. Sinon, tu reviens au gratuit. | 3 × 38 |
| Bouton du rappel | Garder Flair+ | 22 |
| Discret | Plus tard | 9 |
| Essai fini, sans carte | Ton essai est fini. Tu retrouves Flair gratuit, sans rien perdre. | 2 × 38 |
| Bouton | Choisir une formule | 22 |
| Essai fini, avec carte | Ton essai est fini. Flair+ continue : premier paiement le {date}. | 2 × 38 |
| Flair+ terminé après annulation (carte dans Pour toi) | Flair+ est terminé. Tu gardes tout le gratuit. | 2 × 38 |

### 4.6 Gérer mon abonnement et annuler

| Emplacement | Texte | Max |
|---|---|---|
| Lien dans le Profil | Gérer mon abonnement | 22 |
| Aide sous le lien, petit | Annuler, changer de formule ou de carte. | 48 |
| Ouverture du portail | On ouvre ta page d'abonnement. | 30 |
| Retour du portail, arrêt programmé (toast) | C'est noté. Flair+ dure jusqu'au {date}. | 2 × 38 |
| Retour du portail, aucune annulation | aucun message | n/a |

La page de l'annulation est celle du portail de paiement : Flair n'y ajoute ni culpabilisation, ni offre de dernière minute. Une seule question, facultative.

### 4.7 Abonné : ce qui change à l'écran

| Emplacement | Texte | Max |
|---|---|---|
| Bandeau en haut de la page Flair+ | Merci d'être là. Tout est débloqué. | 38 |
| Fonction active, « Plus de filtres » | Plus de filtres | 16 |
| Fonction active, crayon | Modifier mon avatar | 20 |
| Fonction active, fiche | Préviens-moi | 16 |
| Fonction active, nom du lien | Mes statistiques | 20 |
| Alerte, notification | Une valeur sûre pour toi arrive sur {plateforme}. | 2 × 38 |

---

## 5. Pub volontaire (quand `pub_active` et `flairplus_actif` sont allumés)

Bouton en bas de la page Flair+ et dans la feuille d'une fonction Flair+. Jamais dans Pour toi ni dans Noter. Pas de bouton si la personne est abonnée ou en essai, si elle a déjà débloqué Flair+ dans les 24 h, si aucune pub n'est chargée ou si elle a refusé tout choix publicitaire.

| Emplacement | Texte | Max |
|---|---|---|
| Bouton secondaire (2 lignes) | Regarde une pub, débloque Flair+ pendant 24 h | 2 × 26 |
| Aide sous le bouton, petit | Regarde-la jusqu'au bout pour débloquer Flair+. | 48 |
| Pub fermée avant la fin | Pub fermée trop tôt. Rien n'est débloqué. | 41 |
| Pub accordée | Flair+ est débloqué jusqu'à demain, {heure}. | 2 × 38 |
| Bouton après accord | Retour à Pour toi | 22 |
| Pub qui ne charge pas | aucun bouton, aucun message | n/a |
| Après les 24 h (carte dans Pour toi) | Ton Flair+ de 24 h est fini. | 38 |

L'écran de consentement du lot 1 s'affiche d'abord si la personne n'a jamais répondu : aucun texte nouveau.

---

## 6. Variantes quand un interrupteur est éteint

Un interrupteur éteint ne laisse aucune trace. Test attendu : les mots « Flair+ », « 2,99 », « 19,99 » et « essai » n'apparaissent sur aucun écran quand `flairplus_actif` est éteint, sauf chez une personne déjà abonnée.

| Élément | `flairplus_actif` allumé | `flairplus_actif` éteint |
|---|---|---|
| Ligne Flair+ du Profil | voir 3.9 | absente (présente seulement pour un abonné, sous « Flair+ actif » et « Gérer mon abonnement ») |
| Pastille « Plus de filtres » | présente | absente |
| Crayon de l'avatar | ouvre la feuille Flair+ | absent |
| « Préviens-moi » sur la fiche | présent | absent |
| « Mes statistiques » | présent | absent |
| Offre à 30 notes (écran de récompense) | « Tu as noté 30 titres » + essai | rien ; la bannière pub reste |
| Rappel de fin d'essai | présent | absent |
| Lien `#flairplus` | page Flair+ | renvoie vers Pour toi, aucun message |
| Bandeau « Merci d'être là » (abonné) | présent | présent (l'abonné garde tout) |
| Pub volontaire | présente si `pub_active` | absente |
| Aucune pub (liste « Ce que Flair+ ajoute ») | présente | absente avec toute la page |
| Question du lendemain, Profil, ADN, Pour toi | inchangés | inchangés |

| Élément | `sponsorise_actif` allumé | `sponsorise_actif` éteint |
|---|---|---|
| Carte « Sortie à ne pas rater » | entre Valeurs sûres et Nouveautés, sauf pour un abonné | aucun trou ; le mot « Sponsorisé » n'apparaît pas dans la page |
| Bulle « Pourquoi cette carte ? » | présente | absente |
| Ligne « Aucune pub, aucune carte sponsorisée » (Flair+) | présente | « Aucune pub » seulement |

| Élément | `pub_active` allumé | `pub_active` éteint |
|---|---|---|
| Bouton « Regarde une pub, débloque Flair+ » | présent si les conditions sont remplies | absent |
| Ligne « Choix publicitaires » du Profil | présente | inchangée (lot 1) |

---

## 7. Mesure du texte

Aucun texte du lot 3 ne contient un chiffre fixe de justesse. Les seuls chiffres lus dans les données sont `{X}` (justesse et déception), `{N}` (titres vérifiés), `{n}` (jours restants, titres à noter) et la note prévue. Chacun a sa variante sans chiffre.

## 8. Couverture des écrans de `lot3-parcours.md`

A Pour toi (en-tête, carrousel, gestes, filtres, rangées, ADN, Voir plus, vides, Sarah) : sections 1.1 à 1.9, 1.11. B Question du lendemain et prévu contre réel : section 2. C Profil (archétypes, phrase, ADN, 13 traits, justesse, déception, vides, réglages) : section 3. D Flair+ (portes, page, essai, prix, annulation, erreurs, abonné) : section 4. E Pub volontaire et carte sponsorisée : sections 5 et 1.10. Variantes éteintes : section 6.

---

## 9. Points à signaler au directeur

1. **« Annulation en 3 touchers »** : Profil, ligne Flair+, « Gérer mon abonnement », puis « Annuler » et sa confirmation dans le portail Stripe font plus de 3 touchers. Soit le portail est configuré pour annuler sans confirmation, soit la phrase du bloc 5 devient « Tu arrêtes en quelques touchers depuis ton Profil. » (50, 2 lignes). La phrase du bloc 5 reste celle demandée tant que le portail n'est pas vérifié.
2. **« Garder Flair+ » pendant l'essai sans carte** (4.5) suppose que le portail permet d'ajouter une carte. Sinon, le bouton mène à « Choisir une formule ».
3. **Renommages** : « Paris risqués » devient « Choix audacieux » et « À binger » devient « À regarder d'une traite ».
4. **« Trier mes prochains choix »** fait exactement 26 caractères (titre de carte) : aucune marge, ne pas agrandir la police.

## Décisions du directeur (11 décembre 2026)

1. **Annulation** : on écrit « quelques touchers ». Le nombre exact dépend du portail Stripe, qu'on ne peut pas vérifier avant le compte d'Aubin.
2. **« Garder Flair+ » pendant l'essai** : le bouton ouvre le portail Stripe, avec l'ajout d'un moyen de paiement activé dans ses réglages (à faire par Aubin, ajouté à sa liste). Si le portail le refuse, le bouton mène à « Choisir une formule ».
3. **Rangées renommées** : « Choix audacieux » et « À regarder d'une traite » sont retenus.
4. **« Trier mes prochains choix »** (26 signes) est retenu ; le designer vérifie qu'il tient sur la largeur de 390 px.
