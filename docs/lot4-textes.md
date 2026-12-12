# Lot 4 : textes définitifs du social, des cartes et des imports

Sources : `lot4-parcours.md` (écrans et cas), `lot3-textes.md` et `lot1-textes.md` (ton, textes réutilisés). Les règles du lot 3 s'appliquent : tutoiement, phrases courtes, pas de jargon, pas de point d'exclamation, pas d'emoji, aucun extrait de film. Chiffres : « X fois sur 10 », « X % de goûts communs » (seul pourcentage autorisé), note prédite `8,5` puis « sur 10 ».

`{…}` = valeur lue dans les données. Largeurs : titre 20 px = 26 caractères par ligne ; texte 16 px = 38 ; petit 13 px = 48 ; bouton plein = 22. **Max** = espaces compris.

Interrupteurs : si `flairplus_actif` est éteint, aucun texte ne contient « Flair+ » (voir 1.4).

---

## 1. Accès et offre des 100 premiers

### 1.1 Navigation

| Emplacement | Texte | Max |
|---|---|---|
| Onglet (inchangé) | Ensemble | 9 |
| Choix en haut de l'onglet | Couple · Amis · Groupes | 8 chacun |
| Point sur l'onglet ou sur un choix, nom accessible | Nouveau | 7 |

### 1.2 Compte non vérifié (écrans Amis et Groupes)

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Vérifie ton e-mail | 26 |
| Phrase | Pour ajouter des amis, garde d'abord tes résultats. | 2 × 38 |
| Phrase, si l'offre court | Il reste {n} places gratuites pour les amis et les groupes. | 2 × 38 |
| Bouton | Garder mes résultats | 22 |

### 1.3 Premier accès (feuille, une seule fois, à la vérification)

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Un des 100 premiers | 26 |
| Phrase | Les amis et les groupes sont gratuits pour toi, pour toujours. | 2 × 38 |
| Bouton | Ajouter un ami | 22 |
| Discret | Plus tard | 9 |

### 1.4 Offre terminée

| Cas | Texte | Max |
|---|---|---|
| Titre (`flairplus_actif` allumé, non abonné) | Amis et groupes : Flair+ | 26 |
| Phrase | Les 100 places gratuites sont prises. Les amis sont dans Flair+. | 2 × 38 |
| Petit | Le couple reste gratuit. | 48 |
| Bouton | Voir Flair+ | 22 |
| Discret | Pas maintenant | 14 |
| Quand on touche « Inviter » ou « Créer un groupe » sans accès, `flairplus_actif` éteint | rien ne change : l'accès reste ouvert (voir parcours, décision 1) | n/a |
| Personne invitée, sans accès propre, touche Inviter | Tu peux rejoindre tes amis. Pour en inviter, il faut Flair+. | 2 × 38 |

---

## 2. Amis

### 2.1 Liste

| Emplacement | Texte | Max |
|---|---|---|
| Titre de l'écran | Amis | 4 |
| Sans ami, titre de carte | Compare tes goûts | 26 |
| Sans ami, phrase | Ajoute un ami. Flair te dit ce que vous aimez tous les deux. | 2 × 38 |
| Bouton | Ajouter un ami | 22 |
| Lien | J'ai un code | 12 |
| Lien | Partager ma carte | 18 |
| Rubrique des titres reçus | Titres reçus | 12 |
| Ligne d'un ami, ligne 1 | {prénom} | 20 |
| Ligne d'un ami, ligne 2, petit | {X} % de goûts communs | 48 |
| Ligne 2, trop peu de titres communs, petit | Pas encore assez de titres en commun. | 48 |
| Bouton sous la liste | Ajouter un ami | 22 |

### 2.2 Ajouter un ami (feuille)

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Ajouter un ami | 26 |
| Bouton plein | Envoyer mon lien | 22 |
| Petit, sous le bouton | Ton ami verra ton ADN et tes titres adorés. | 48 |
| Séparateur | ou | 3 |
| Étiquette du champ | Son code | 8 |
| Indication du champ | Le code de ton ami | 18 |
| Bouton du champ | Ajouter | 22 |
| Ton code, petit | Ton code : {CODE} · Copier | 40 |
| Message partagé | Compare tes goûts avec les miens sur Flair : {adresse} | 2 lignes |
| Sans partage natif | Bouton « Copier le message » ; toast « Message copié. » | 14 |

### 2.3 Arrivée par le lien d'un ami (compte déjà vérifié)

| Emplacement | Texte | Max |
|---|---|---|
| Titre | {prénom} te propose d'être amis | 2 × 26 |
| Phrase | Vous verrez chacun l'ADN et les titres adorés de l'autre. | 2 × 38 |
| Bouton | Devenir amis | 22 |
| Discret | Non merci | 9 |
| Toast | {prénom} est ton ami. | 24 |

Un compte non vérifié ou anonyme passe d'abord par le questionnaire court et « Garder mes résultats » (section 4) : le lien d'ami et le lien de couple suivent le même chemin.

### 2.4 Erreurs et cas limites

| Cas | Texte | Max |
|---|---|---|
| Code faux | Ce code ne marche pas. Vérifie-le. | 34 |
| Son propre code | C'est ton propre code. | 22 |
| Déjà amis | Vous êtes déjà amis. | 25 |
| Lien périmé ou changé | Ce lien n'est plus valable. Demande-en un nouveau. | 2 × 38 |
| Ami pas encore vérifié | {prénom} doit d'abord vérifier son e-mail. | 2 × 38 |
| Limite atteinte | Tu as atteint 50 amis. | 24 |
| Réseau coupé | Pas de connexion. Réessaie dans un instant. | 45 |
| Erreur inattendue | Ça n'a pas marché. Réessaie dans quelques minutes. | 2 × 38 |

### 2.5 Fiche d'un ami

| Emplacement | Texte | Max |
|---|---|---|
| Retour, nom accessible | Amis | 4 |
| Nom | {prénom} | 20 |
| Archétype (textes du lot 3) | {archétype} | 26 |
| Chiffre | {X} % de goûts communs | 26 |
| Base, petit | Calculé sur {n} titres que vous avez tous les deux notés. | 48 |
| Détail, petit | Même avis sur {a} titres. Avis opposés sur {b}. | 48 |
| Section | Votre ADN commun | 26 |
| Phrase | Vous aimez tous les deux {attire}. | 2 × 38 |
| Phrase, aucun trait commun | Vous n'avez pas encore de trait en commun. | 2 × 38 |
| Section | Ce qui vous sépare | 26 |
| Phrase | {prénom} aime {attire}. Pas toi. | 2 × 38 |
| Section | Ses titres adorés | 26 |
| Aucun titre adoré | {prénom} n'a pas encore adoré de titre. | 38 |
| Titres adorés masqués par l'ami | {prénom} garde ses titres adorés pour lui. | 2 × 38 |
| Sous un titre adoré, petit | Toi : {8,2} | 11 |
| Nom accessible, sous un titre | Tu lui mettrais 8,2 sur 10 | 28 |
| Bouton plein | Envoyer un titre | 22 |
| Lien | Retirer cet ami | 22 |
| Confirmation, titre | Retirer {prénom} ? | 26 |
| Confirmation, phrase | Vous ne verrez plus vos ADN ni vos titres adorés. | 2 × 38 |
| Confirmation, boutons | Retirer · Garder | 22 |
| Toast | {prénom} est retiré de tes amis. | 38 |

Trop peu de titres communs (moins de 8) : à la place du chiffre, « Pas encore assez de titres en commun. » puis « Plus vous notez, plus on trouve. » et le bouton « Noter 10 titres de plus ».

### 2.6 Envoyer un titre avec un mot

| Emplacement | Texte | Max |
|---|---|---|
| Bouton sur une fiche titre | Envoyer | 8 |
| Nom accessible | Envoyer ce titre à un ami | 28 |
| Titre de la feuille | Envoyer à un ami | 26 |
| Champ, indication | Un mot pour {prénom} | 22 |
| Compteur, petit | {n} / 80 | 8 |
| Bouton | Envoyer | 22 |
| Lien (hors amis) | Envoyer à quelqu'un d'autre | 28 |
| Message partagé (hors amis) | Je pense à toi pour {titre}. Compare nos goûts sur Flair : {adresse} | 2 lignes |
| Toast | Envoyé à {prénom}. | 24 |
| Échec | Pas pu envoyer. Réessaie. | 26 |
| Trop d'envois | Tu as envoyé beaucoup de titres. Réessaie demain. | 2 × 38 |
| Aucun ami | Ajoute d'abord un ami. | 24 |

**Titre reçu** (rubrique « Titres reçus »)

| Emplacement | Texte | Max |
|---|---|---|
| Ligne 1 | {prénom} t'envoie | 26 |
| Titre | {titre français} | 2 × 22 |
| Mot de l'ami | {mot} | 2 × 34 |
| Note | Tu lui mettrais {8,2} sur 10 | 28 |
| Boutons | Je regarde · Déjà vu · Pas pour moi | 24 · 12 · 12 |
| Retour à l'envoyeur, petit (seulement après Je regarde) | {prénom} va le regarder. | 48 |
| Rubrique vide | aucune rubrique | n/a |
| Titre déjà vu par la personne | La carte arrive avec « Déjà vu » déjà touché, sans note | n/a |

Jamais de retour à l'envoyeur après « Pas pour moi » ou « Déjà vu ».

### 2.7 Profil, ligne « Mes amis »

| Emplacement | Texte | Max |
|---|---|---|
| Ligne dépliable | Mes amis | 20 |
| Interrupteur | Montrer mes titres adorés | 26 |
| Aide, petit | Tes amis voient toujours ton ADN. | 48 |
| Lien | Changer mon code d'ami | 24 |
| Aide du lien, petit | L'ancien code et l'ancien lien ne marchent plus. | 48 |
| Toast | Nouveau code créé. | 20 |

---

## 3. Groupes

| Emplacement | Texte | Max |
|---|---|---|
| Titre de l'écran | Groupes | 7 |
| Sans groupe, titre | Choisir à plusieurs | 26 |
| Sans groupe, phrase | Crée un groupe. Flair propose des titres que personne ne détestera. | 2 × 38 |
| Bouton | Créer un groupe | 22 |
| Lien | J'ai un code de groupe | 24 |
| Ligne d'un groupe | {nom} | 24 |
| Ligne d'un groupe, petit | {n} personnes | 14 |
| Création, titre | Nouveau groupe | 26 |
| Champ, indication | Nom du groupe | 16 |
| Exemple (affiché grisé) | Soirée du jeudi | 16 |
| Bouton | Créer | 22 |
| Invitation, titre | Invite les autres | 26 |
| Invitation, bouton | Envoyer le lien | 22 |
| Invitation, petit | Code du groupe : {CODE} · Copier | 48 |
| Message partagé | Rejoins notre groupe « {nom} » sur Flair : {adresse} | 2 lignes |
| Bouton « Inviter » dans le groupe | Inviter | 8 |
| Rangée | Pour le groupe | 26 |
| Sous la rangée, petit | Le chiffre est la note la plus basse du groupe. | 48 |
| Étiquette sur une carte | Sans mauvaise surprise | 22 |
| Titre déjà vu par certains, petit | {prénom} l'a déjà vu | 24 |
| Titres écartés, petit | {n} titres écartés : quelqu'un du groupe ne les aimerait pas. | 2 × 48 |
| Titres masqués, petit | {n} titres masqués : déjà vus par plusieurs d'entre vous. | 2 × 48 |
| Rangée | Notre liste | 26 |
| Bouton | Ajouter un titre | 18 |
| Bouton sur un titre de la liste | Partant | 8 |
| Compteur, petit | {n} partants | 14 |
| Liste vide | La liste est vide. Ajoute un titre depuis une fiche. | 2 × 38 |
| Bouton sur une fiche titre | Ajouter à un groupe | 22 |
| Pas assez de titres | Pas encore assez de titres pour le groupe. | 2 × 38 |
| Aide, deuxième ligne | Chacun doit noter quelques titres. | 34 |
| Quitter, lien | Quitter le groupe | 18 |
| Quitter, confirmation | Tu ne verras plus la liste du groupe. | 2 × 38 |
| Quitter, boutons | Quitter · Rester | 22 |
| Groupe complet | Ce groupe est complet : 8 personnes. | 38 |
| Code de groupe faux | Ce code ne marche pas. Vérifie-le. | 34 |
| Membre non vérifié qui rejoint | Vérifie ton e-mail pour rejoindre ce groupe. | 2 × 38 |
| Toast, groupe rejoint | Tu as rejoint {nom}. | 28 |
| Toast, titre ajouté | Ajouté à {nom}. | 28 |

Jamais le nom de la personne qui écarte un titre. « Pour le groupe » écarte un titre si la note prévue de l'un des membres est sous 6 sur 10 ou s'il l'a rejeté.

---

## 4. Invitation du partenaire (et lien « Compare-toi à moi »)

### 4.1 Côté Karim (invitant), onglet Couple

| Emplacement | Texte | Max |
|---|---|---|
| Titre de la carte (lot 1, inchangé) | Regarder à deux | 16 |
| Phrase (lot 1, inchangée) | Invite quelqu'un. Flair te montre les titres que vous aimerez tous les deux. | 2 lignes |
| Bouton | Inviter | 8 |
| Message partagé (remplace celui du lot 1) | Viens voir ce qu'on aimerait regarder à deux sur Flair. Réponds à quelques questions : {adresse} | 3 lignes |
| Invitation en attente, titre | Invitation envoyée | 26 |
| Invitation en attente, phrase | On attend que {prénom} réponde et vérifie son e-mail. | 2 × 38 |
| Invitation en attente, bouton | Renvoyer le lien | 22 |
| Invitation en attente, lien | Annuler l'invitation | 20 |
| Quand le lien a servi (toast, à l'ouverture suivante) | Comptes liés avec {prénom}. | 30 |
| Compte non vérifié | Vérifie ton e-mail pour inviter. | 38 |
| Code (secours, lot 1) | inchangé | n/a |

### 4.2 Côté Léa (invitée)

**Écran 1 : arrivée**

| Emplacement | Texte | Max |
|---|---|---|
| Titre | {prénom} t'invite à regarder à deux | 2 × 26 |
| Titre, prénom absent | On t'invite à regarder à deux | 2 × 26 |
| Phrase | Réponds à quelques questions. Flair te dit ce que vous aimez en commun. | 3 × 38 |
| Bouton | Commencer | 22 |
| Petit | Une minute. Sans compte. | 48 |

**Écran 2 : questionnaire court** (même composant que l'accueil du lot 2, version courte)

| Emplacement | Texte | Max |
|---|---|---|
| Étape 1, titre | Qu'as-tu aimé ? | 26 |
| Étape 1, aide, petit | Touche au moins 3 titres. | 48 |
| Compteur | {n} touchés | 14 |
| Bouton | Suivant | 22 |
| Étape 2, titre | Ceci ou cela ? | 26 |
| Boutons de duel | les choix du lot 2, avec « Les deux » et « Aucun des deux » | n/a |
| Progression, petit | Étape {1} sur 2 | 14 |
| Lien | Passer | 7 |

**Écran 3 : résultat**

| Emplacement | Texte | Max |
|---|---|---|
| Petit, au-dessus | Toi et {prénom} | 26 |
| Chiffre | {X} % de goûts communs | 26 |
| Phrase | Vous aimez tous les deux {attire}. | 2 × 38 |
| Phrase, aucun trait commun | Vous aimez des choses différentes. C'est une bonne nouvelle pour choisir à deux. | 3 × 38 |
| Base, petit | Calculé sur tes {n} réponses. Plus tu notes, plus c'est juste. | 2 × 48 |
| Si moins de 6 réponses communes | Encore {n} réponses pour voir vos goûts communs. | 2 × 38 |
| Teaser | Un titre pour vous deux : {titre}, au moins {8,1} sur 10. | 2 × 38 |
| Bouton | Garder mes résultats | 22 |
| Petit, sous le bouton | Pour lier vos comptes, vérifie ton e-mail. | 48 |
| Après la vérification (toast) | Comptes liés avec {prénom}. | 30 |
| Lien « Compare-toi à moi » : bouton | Garder mes résultats | 22 |
| Lien « Compare-toi à moi » : petit | Ensuite, tu pourras devenir ami avec {prénom}. | 48 |
| Lien « Compare-toi à moi » : toast | {prénom} est ton ami. | 24 |

### 4.3 Erreurs

| Cas | Texte | Max |
|---|---|---|
| Lien déjà utilisé | Ce lien a déjà servi. Demande-en un nouveau à {prénom}. | 2 × 38 |
| Lien périmé (7 jours) | Ce lien n'est plus valable. Demande-en un nouveau. | 2 × 38 |
| Son propre lien | C'est ton propre lien. | 22 |
| Déjà lié à quelqu'un, titre | Tu es déjà lié à {prénom} | 26 |
| Déjà lié, phrase | Changer pour {nouveau prénom} ? | 2 × 38 |
| Déjà lié, boutons | Changer · Garder | 22 |
| Lien inutilisable (l'autre est déjà en couple) | Ce lien ne peut pas être utilisé. | 38 |
| E-mail ouvert dans un autre navigateur | Tes réponses sont gardées. Ouvre le lien sur l'appareil où tu as commencé. | 3 × 38 |
| Réseau coupé | Pas de connexion. Tes réponses sont gardées. | 45 |

---

## 5. Couple : chacun balaie

### 5.1 Entrée (onglet Couple, avec partenaire)

| Emplacement | Texte | Max |
|---|---|---|
| Titre de la carte | Chacun balaie | 26 |
| Phrase | Réponds à 20 titres. Flair montre ceux que vous voulez tous les deux. | 2 × 38 |
| Bouton | Balayer | 22 |
| Reprise | Reprendre : {n} sur 20 | 22 |
| Petit | {prénom} ne voit jamais tes refus. | 48 |
| Point « Nouveau », nom accessible, quand l'autre a fini | {prénom} a fini | 20 |

### 5.2 Les cartes

| Emplacement | Texte | Max |
|---|---|---|
| Compteur | {n} / 20 | 7 |
| Titre du film ou de la série | titre français, 2 lignes | 2 × 22 |
| Phrase de note | Tu lui mettrais 8,4 sur 10 | 28 |
| Plateforme | logo seul | n/a |
| Bouton gauche | Pas envie | 9 |
| Bouton du milieu | Déjà vu | 7 |
| Bouton droit | Envie | 5 |
| Aide, première fois seulement, petit | Glisse à droite pour Envie, à gauche pour Pas envie. | 2 × 48 |
| Annuler (toast, 5 s) | Annuler | 7 |
| Pas de réseau | Hors connexion. Tes réponses sont gardées. | 42 |

### 5.3 Fin et titres communs

| Cas | Texte | Max |
|---|---|---|
| Fin, l'autre n'a pas fini : titre | Tu as fini | 26 |
| Phrase | Il manque {prénom}. Tu verras vos titres communs à la fin. | 2 × 38 |
| Bouton | Prévenir {prénom} | 22 |
| Message partagé | J'ai fini mes 20 titres sur Flair. À ton tour : {adresse} | 2 lignes |
| Lien | Encore 20 titres | 16 |
| Titres communs : titre | Vous voulez tous les deux | 26 |
| Compteur | {n} titres en commun | 22 |
| Un seul | 1 titre en commun | 22 |
| Sur chaque titre, petit | Au moins {8,1} sur 10 pour vous deux | 48 |
| Bouton sur chaque titre | On regarde ça | 22 |
| Après le toucher (étiquette) | Vous regardez | 14 |
| Aucun titre commun | Aucun titre en commun cette fois. | 38 |
| Aucun titre commun, bouton | Encore 20 titres | 22 |
| Plus de titres à proposer | Vous avez fait le tour. Reviens quand vous aurez noté de nouveaux titres. | 2 × 38 |
| Partenaire délié en cours de route | Tu n'es plus lié. Tes réponses sont gardées. | 2 × 38 |

---

## 6. Cartes à partager

### 6.1 Feuille « Ta carte »

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Ta carte | 26 |
| Choix du modèle | Mon ADN · Compare-toi à moi · Nous deux | 14 chacun |
| Choix du format | Story · Carré | 7 |
| Interrupteur (Nous deux) | Mettre nos prénoms | 20 |
| Bouton plein | Partager | 22 |
| Bouton | Enregistrer l'image | 22 |
| Bouton | Copier le lien | 22 |
| Toast | Lien copié. | 14 |
| Toast | Image enregistrée. | 20 |
| Sans partage natif ou navigateur intégré | Garde l'image appuyée pour l'enregistrer. | 2 × 38 |
| Échec de l'image | Pas pu créer l'image. Copie le lien. | 38 |
| « Nous deux » sans partenaire | Lie ton couple pour créer cette carte. | 2 × 38 |
| « Mon ADN » avant 10 notes | Note 10 titres pour créer ta carte. | 38 |

### 6.2 Messages de partage

| Modèle | Texte |
|---|---|
| Mon ADN | Voilà mon ADN de goûts sur Flair. Et toi ? {adresse} |
| Compare-toi à moi | Compare-toi à moi : combien de goûts a-t-on en commun ? {adresse} |
| Nous deux | Nous deux : {X} % de goûts communs sur Flair. {adresse} |
| Nous deux, avec prénoms | {prénom} et moi : {X} % de goûts communs sur Flair. {adresse} |

### 6.3 Texte porté par chaque carte

Aucune affiche ni image de film : seulement des titres écrits. Les traits sont ceux du lot 3 (noms et mots « beaucoup » / « un peu »).

**Mon ADN** (Story 1080 × 1920 et Carré 1080 × 1080)

| Zone | Texte |
|---|---|
| Haut, petit | Mon ADN sur Flair |
| Grand | {archétype} |
| Phrase | {phrase de l'archétype, lot 3} |
| Trois traits | {nom du trait} · beaucoup (ou un peu) |
| Bas, grand | Et toi, tu aimes quoi ? |
| Pied | {adresse} |

Aucun chiffre sur cette carte.

**Compare-toi à moi**

| Zone | Texte |
|---|---|
| Haut, petit | Flair |
| Grand | Compare-toi à moi |
| Phrase | Combien de goûts a-t-on en commun ? |
| Petit | Une minute, sans compte. |
| Pied | {adresse} |

**Nous deux**

| Zone | Texte |
|---|---|
| Haut, petit | Nous deux sur Flair |
| Grand (le seul chiffre) | {X} % de goûts communs |
| Phrase | Vous aimez tous les deux {attire}. (version « nous » : « On aime tous les deux {attire}. ») |
| Rubrique | À regarder ensemble |
| Trois lignes | {titre} · {titre} · {titre} |
| Pied | {adresse} |

Le carré garde les mêmes textes, sans la phrase.

---

## 7. Import de l'historique

### 7.1 Porte d'entrée

| Emplacement | Texte | Max |
|---|---|---|
| Carte du premier Pour toi, titre | Importe ton historique | 26 |
| Phrase | Netflix, Letterboxd ou Trakt : Flair marque ce que tu as déjà vu. | 2 × 38 |
| Bouton | Importer | 22 |
| Discret | Plus tard | 9 |
| Ligne du Profil | Importer mon historique | 24 |
| Carte « Trier mes prochains choix » (lot 3, inchangée) | n'en parle pas | n/a |
| Carte de reprise (import interrompu) | Il reste {n} titres à importer. | 38 |
| Bouton de reprise | Reprendre | 22 |

### 7.2 Choix de la source

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Importer mon historique | 26 |
| Phrase, petit | Ton fichier reste sur ton appareil. Seuls les titres sont cherchés. | 2 × 48 |
| Carte 1, nom | Netflix | 8 |
| Carte 1, ligne | Les titres que tu as regardés | 30 |
| Carte 2, nom | Letterboxd | 10 |
| Carte 2, ligne | Tes films vus et tes notes | 30 |
| Carte 3, nom | Trakt | 5 |
| Carte 3, ligne | Tes films et séries vus, avec notes | 36 |
| Lien | Pas de fichier ? Touche ce que tu as vu. | 40 |

### 7.3 Marche à suivre

**Netflix**

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Importer depuis Netflix | 26 |
| Étape 1 | Ouvre netflix.com dans ton navigateur, pas dans l'appli. | 2 × 38 |
| Étape 2 | Choisis ton profil, puis Compte, puis Activité de visionnage. | 2 × 38 |
| Étape 3 | Tout en bas, touche Tout télécharger. | 2 × 38 |
| Étape 4 | Reviens ici et choisis le fichier. | 2 × 38 |
| Petit | Chaque profil Netflix a son historique. | 48 |
| Bouton | Choisir le fichier | 22 |
| Petit | Le fichier s'appelle ViewingActivity.csv. | 48 |

**Letterboxd**

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Importer depuis Letterboxd | 26 |
| Étape 1 | Sur letterboxd.com, ouvre Réglages, puis Données. | 2 × 38 |
| Étape 2 | Touche Exporter tes données. | 2 × 38 |
| Étape 3 | Ouvre le dossier reçu, puis choisis ratings.csv. | 2 × 38 |
| Petit | Pour tes films vus sans note, choisis aussi watched.csv. | 48 |
| Bouton | Choisir le fichier | 22 |

**Trakt**

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Importer depuis Trakt | 26 |
| Étape 1 | Sur trakt.tv, ouvre Réglages, puis Données. | 2 × 38 |
| Étape 2 | Exporte ton historique et tes notes. | 2 × 38 |
| Étape 3 | Reviens ici et choisis le fichier .json. | 2 × 38 |
| Bouton | Choisir le fichier | 22 |

Les chemins de menu sont à revérifier sur les vrais sites avant la mise en ligne (ils changent) : voir les points à signaler du parcours.

### 7.4 Pendant et après

| Emplacement | Texte | Max |
|---|---|---|
| Titre pendant | On reconnaît tes titres | 26 |
| Compteur | {n} sur {total} | 14 |
| Petit | Garde cet écran ouvert. | 48 |
| Pause (réseau coupé) | Pas de connexion. On reprend dès que ça revient. | 2 × 38 |
| Ralentissement | On va doucement. Encore environ {m} min. | 2 × 38 |
| Bouton | Annuler | 22 |
| Aperçu après 100 titres, petit | Ton Pour toi se met déjà à jour. | 48 |
| Titre après (Netflix) | {n} titres marqués Déjà vu | 2 × 26 |
| Titre après (un seul) | 1 titre marqué Déjà vu | 2 × 26 |
| Phrase (Netflix) | Ils ne reviendront plus dans Pour toi. | 2 × 38 |
| Titre après (Letterboxd, Trakt) | {n} titres ajoutés | 2 × 26 |
| Phrase (Letterboxd, Trakt) | {a} notés, {b} marqués Déjà vu. | 2 × 38 |
| Déjà présents | {d} titres étaient déjà dans Flair. On n'a rien changé. | 2 × 38 |
| Non reconnus | {k} titres non reconnus | 26 |
| Bouton | Les vérifier | 22 |
| Lien | Ignorer | 8 |
| Vérification, ligne | {titre du fichier} · Choisir | 38 |
| Vérification, ignorer une ligne | Passer | 7 |
| Bouton final | Voir mon Pour toi | 22 |
| Annulation, toast | Import arrêté. Ce qui est fait est gardé. | 2 × 38 |
| Notes importées, petit | Les notes importées ne comptent pas dans « Flair a vu juste ». | 2 × 48 |

### 7.5 Erreurs

| Cas | Texte | Max |
|---|---|---|
| Mauvais fichier | Ce fichier n'est pas reconnu. Choisis {nom du fichier attendu}. | 2 × 38 |
| Fichier vide | Ce fichier est vide. | 22 |
| Fichier trop gros | Ce fichier est trop gros : 10 Mo au plus. | 2 × 38 |
| Dossier compressé | C'est un dossier compressé. Ouvre-le, puis choisis le fichier dedans. | 2 × 38 |
| Rien d'exploitable | On n'a trouvé aucun titre dans ce fichier. | 2 × 38 |
| Trop de titres | On prend les 1 500 plus récents. | 38 |
| Erreur inattendue | Ça n'a pas marché. Réessaie dans quelques minutes. | 2 × 38 |
| Compte non vérifié, import | aucun blocage : l'import est ouvert à tous les comptes | n/a |

---

## 8. Mesure du texte

Chiffres lus dans les données : `{X}` (goûts communs), `{n}`, `{a}`, `{b}`, `{k}`, `{d}`, `{m}`, la note prévue. Aucun chiffre fixe de justesse. Toutes les variantes sans valeur : on retire la phrase, on n'invente rien.
