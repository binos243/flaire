# Lot 2 : textes définitifs du premier contact

Agent `marketing`, 11 décembre 2026. Sources : `CLAUDE.md`, `lot2-parcours.md` (écrans A à F, décisions du directeur), `lot1-textes.md` (ton et vocabulaire), `etude-taste.md`.

**Le message unique** : « L'IA qui prédit ta note avant que tu regardes. » Il s'écrit en entier à un seul endroit du lot 2 : l'arrivée. Partout ailleurs, les textes le prouvent sans le répéter.

## Règles (identiques au lot 1, rappel)

- Tutoiement, phrases courtes, un verbe par phrase. Jamais : modèle, algorithme, prior, probabilité, score, pourcentage, TMDB. « ADN » n'est pas utilisé dans ce lot. « IA » apparaît seulement dans la promesse.
- Chiffres : « X fois sur 10 ». Note prédite : `8,5` puis `/10`. Jamais de « % ». Aucune promesse chiffrée non mesurée (pas de « en 2 minutes », pas de « 9 fois sur 10 »).
- Pas de point d'exclamation, pas d'emoji, aucun visage ni extrait de film dans les visuels.
- Largeur utile 390 px (358 px) : titre 20 px gras = 26 caractères par ligne ; texte 16 px = 38 ; bouton plein = 22 ; petit texte 13 px = 48 ; carte de rangée = 11. **Max** = espaces compris, tenu sur 390 px. Trop long : on raccourcit, on ne réduit pas la police.
- `{…}` = valeur lue dans les données. Si elle manque, on prend la variante sans valeur. On n'invente jamais un chiffre.

---

## A. Arrivée

| Emplacement | Texte | Max |
|---|---|---|
| Accroche (promesse, titre 20 px, 2 lignes) | L'IA qui prédit ta note avant que tu regardes. | 2 × 26 |
| Sous-titre (16 px, 2 lignes) | Choisis quelques titres que tu aimes. Flair devine la suite. | 2 × 38 |
| Bouton (plein) | Je commence | 22 |
| Sous le bouton, petit | Pas de compte à créer. | 48 |

Le bloc des coups de cœur (B) est visible sous le bouton sans défiler : le bouton fait défiler doucement vers la grille.

**Variante : on arrive d'une vidéo avec un titre déjà en coup de cœur**

| Emplacement | Texte | Max |
|---|---|---|
| Accroche | Tu viens pour {titre} ? On part de là. | 2 × 26 |
| Accroche si le titre est trop long (plus de 18 caractères) | Tu viens pour ce titre ? On part de là. | 2 × 26 |
| Sous-titre | Ajoute-en quelques autres. Flair devine la suite. | 2 × 38 |
| Bouton | Je continue | 22 |
| Étiquette sur l'affiche, en tête de grille | Tu viens pour lui | 16 |
| Titre du lien inconnu ou faux | variante normale ci-dessus, aucun message | n/a |

**Personne déjà connue sur l'appareil** (carte, en haut de Pour toi)

| Emplacement | Texte | Max |
|---|---|---|
| Phrase | Ce titre te plaît ? | 26 |
| Boutons | J'adore · Pas vraiment | 22 chacun |

---

## B. Grille de coups de cœur

| Emplacement | Texte | Max |
|---|---|---|
| Consigne (titre) | Touche ce que tu adores | 26 |
| Aide, petit | Un titre vu et pas aimé ? Touche encore. | 48 |
| Touche 1 (cœur), nom accessible | J'adore | 8 |
| Touche 2, nom accessible et étiquette | Vu, sans plus | 13 (rangée de 110 px : « Vu, sans plus » sur 2 lignes) |
| Touche 3 | annule, aucun texte | n/a |
| Nom accessible, annulation | Retirer ce choix | 16 |
| Recherche, indication | Cherche un titre | 24 |
| Recherche, aucun résultat | Pas trouvé ? Essaie le titre original. | 38 |
| Recherche, réseau coupé | Pas de connexion. Tes choix sont gardés. | 42 |
| Affiches lentes | titre en texte d'abord, affiche grise à la bonne taille | n/a |

### Jauge « Justesse de ton profil »

Collée en haut. Jamais de pourcentage, jamais de chiffre inventé : une barre et un mot.

| Emplacement | Texte | Max |
|---|---|---|
| Titre de la jauge, petit | Justesse de ton profil | 22 |
| Palier 0 (aucun choix) | On ne te connaît pas encore | 28 |
| Palier 1 (1 ou 2 coups de cœur) | On te découvre | 16 |
| Palier 2 (3 coups de cœur, bouton actif) | Premier aperçu | 14 |
| Palier 3 (époque, format ou duels commencés) | Ça se précise | 14 |
| Palier 4 (duels finis) | Plutôt juste | 12 |
| Palier 5 (tout rempli, déçus compris) | On te connaît bien | 18 |
| Nom accessible | Justesse de ton profil : {palier} | 40 |

Le palier 2 dit « aperçu » : on ne promet rien de plus qu'un début. Le mot « bien » du palier 5 reste vrai tant qu'il n'y a pas de chiffre : on ne dit jamais « très juste » sans mesure.

### Bouton collé en bas

| Emplacement | Texte | Max |
|---|---|---|
| Moins de 3 coups de cœur : 0 | Encore 3 coups de cœur | 22 |
| 1 | Encore 2 coups de cœur | 22 |
| 2 | Encore 1 coup de cœur | 21 |
| 3 ou plus (actif) | Voir mes recommandations | 24 (bouton collé, pleine largeur : 2 caractères de marge, tient à 16 px gras) |
| Si le bouton est touché avant la fin des blocs, aucun message | on passe à la révélation | n/a |

---

## Époque, format, plateformes

Ils apparaissent sous la grille dès 3 coups de cœur.

| Emplacement | Texte | Max |
|---|---|---|
| Titre époque | Tu regardes plutôt quoi comme époque ? | 2 × 26 |
| Choix | Récent · Depuis 2010 · Depuis 2000 · Tout | 11 chacun |
| Titre format | Des films, des séries ? | 26 |
| Choix | Films · Séries · Les deux | 8 chacun |
| Titre plateformes | Tu as quoi comme abonnements ? | 2 × 26 |
| Aide, petit | Plusieurs choix possibles. Tu pourras changer. | 48 |
| Choix sans abonnement | Aucun | 8 |
| Aide si « Aucun » | On te proposera tout de même des titres. | 42 |

---

## Duels

3 à 5, un à la fois. Chaque réponse fait avancer la jauge.

| Emplacement | Texte | Max |
|---|---|---|
| Consigne (titre) | Plutôt l’un ou l’autre ? | 26 |
| Aide sous la consigne, petit | Pas besoin de connaître les titres. | 48 |
| Progression, petit | Question 2 sur 4 | 18 |
| Carte A et carte B | une ambiance en mots (2 lignes de 24 caractères), puis un titre en petit | 2 × 24 + 24 |
| Exemple d'ambiance | Un thriller qui te serre le ventre | 2 × 24 |
| Exemple d'ambiance | Une comédie qui te met de bonne humeur | 2 × 24 |
| Bouton | Les deux | 8 |
| Bouton | Aucun des deux | 14 |
| Bouton, discret (sous les deux autres) | Je ne connais pas | 17 |
| Aide « Je ne connais pas », petit | On ne s'en sert pas pour te cerner. | 48 |

« Les deux » et « Aucun des deux » ont la même taille. « Je ne connais pas » est plus discret et ne compte pas comme un refus.

---

## « Qu'est-ce qui t'a déçu récemment ? »

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Qu'est-ce qui t'a déçu récemment ? | 2 × 26 |
| Aide, petit | Un film ou une série. On évitera ce genre de titres. | 48 (2 lignes) |
| Recherche, indication | Cherche un titre | 24 |
| Titre choisi, bouton pour retirer | Retirer | 8 |
| Bouton discret | Passer | 6 |
| Aucun résultat | Pas trouvé ? Essaie le titre original. | 38 |

---

## C. Révélation

| Emplacement | Texte | Max |
|---|---|---|
| Chargement (écran bref, centré) | On cherche ce qui te plaira. | 28 |
| Titre de l'écran | Voilà ce qu'on a pour toi | 26 |

### Phrase de profil, en trois temps

Une phrase par temps, trois lignes de texte 16 px (38 caractères par ligne). Ce que tu aimes, ce que tu fuis, comment tu regardes.

| Temps | Texte | Max |
|---|---|---|
| 1. Ce que tu aimes | Tu aimes {ambiance_1} et {ambiance_2}. | 38 |
| 2. Ce que tu fuis | Tu fuis {ambiance_3}. | 38 |
| 3. Comment tu regardes | Tu regardes surtout {format}, {époque}. | 38 |

Exemple : « Tu aimes le suspense et l'humour noir. / Tu fuis les histoires trop lentes. / Tu regardes surtout des séries récentes. »

Variantes si la valeur manque :
- Temps 2 absent : « Ce que tu fuis, on le saura mieux avec tes notes. » (50, 2 lignes)
- Temps 3 absent : « Dis-nous tes abonnements pour affiner. » (40)
- Tout absent : « Voilà un premier aperçu de tes goûts. » (38)

Les trois valeurs sont des mots courants (suspense, humour, rythme lent), jamais un nom de genre technique ni un nombre.

### Les 3 cartes

| Emplacement | Texte | Max |
|---|---|---|
| Titre | titre français, 2 lignes au plus | 2 × 26 |
| Note prévue (le chiffre) | `8,5` en grand puis `/10` | 3 + 3 |
| Note prévue, phrase en petit | Tu lui mettrais 8,5 sur 10 | 30 |
| Raison, une ligne | voir modèles ci-dessous | 38 |
| Plateforme | logo seul | n/a |
| Bouton | Déjà vu | 8 |
| Bouton | Envie | 5 |
| Après « Déjà vu » (3 s, petit) | Remplacé. Annuler | 20 |

Modèles de raison (une seule, 38 caractères au plus) :
- Parce que tu as aimé {titre} : « Comme {titre}, que tu as aimé. » (avec un titre de 8 caractères : 38)
- Si le titre est trop long : « Dans l'esprit de ton premier choix. » (36)
- D'après une ambiance choisie en duel : « Tu as choisi {ambiance} : le voilà. » (38)
- Titre moins connu (beaucoup de cœurs) : « Moins connu, mais fait pour toi. » (34)
- Hors de tes abonnements : « Pas sur tes abonnements. » (25)
- Aucune raison disponible : on n'écrit rien, jamais « raison inconnue ».

### Sous les cartes

| Emplacement | Texte | Max |
|---|---|---|
| Lien | Voir toutes mes recommandations | 31 |
| Moins de 3 titres sur tes plateformes (étiquette sur la carte) | Hors abonnement | 15 |

---

## D. Garde tes résultats

Une carte sous les 3 titres, pas une fenêtre qui bloque.

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Garde tes résultats | 26 |
| Phrase | Pour les retrouver sur tous tes appareils. | 38 (2 lignes) |
| Bouton Apple (iPhone en premier) | Continuer avec Apple | 22 |
| Bouton Google | Continuer avec Google | 22 |
| Bouton e-mail | Continuer par e-mail | 22 |
| Discret | Plus tard | 8 |
| Après « Plus tard », dans Profil (carte) | Garde tes résultats pour ne rien perdre. | 40 |

Les boutons Apple et Google sont absents tant que leurs interrupteurs sont éteints. Hors iPhone, Google passe en premier.

### E-mail

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Ton adresse e-mail | 26 |
| Indication du champ | prenom@example.com | 24 |
| Aide, petit | Pas de mot de passe. On t'envoie un lien. | 48 |
| Bouton | Envoyer le lien | 22 |
| Adresse mal écrite | Cette adresse n'a pas l'air bonne. | 38 |

### E-mail envoyé

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Regarde tes e-mails | 26 |
| Phrase | On a envoyé un lien et un code à {adresse}. | 2 × 38 |
| Champ du code, indication | Code à 6 chiffres | 24 |
| Bouton | Valider le code | 22 |
| Aide, petit | Rien reçu ? Regarde dans tes courriers indésirables. | 48 (2 lignes) |
| Renvoyer (actif après 30 s) | Renvoyer | 8 |
| Renvoyer, avant 30 s | Renvoyer dans {n} s | 18 |
| Changer | Changer d'adresse | 17 |
| E-mail déjà connu (même texte pour tous, aucune fuite) | On t'a envoyé un lien de connexion. | 38 |
| Code faux | Ce code n'est pas bon. Réessaie. | 38 |
| Code ou lien expiré | Ce lien a expiré. Renvoie-en un autre. | 38 |
| Retour au premier plan, compte confirmé | C'est bon, tes résultats sont gardés. | 38 |

### Lien ouvert dans un autre navigateur

| Emplacement | Texte | Max |
|---|---|---|
| Titre, sur le second navigateur | Te revoilà | 26 |
| Phrase | Tes résultats sont là. Rien à refaire. | 38 |
| Bouton | Voir mes résultats | 22 |
| Sur le premier navigateur, au retour | Ton compte est confirmé. | 28 |

### Navigateur intégré (TikTok, Instagram, Facebook)

Pas de bouton Google. Ordre : ouvrir dans le navigateur, e-mail, Apple.

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Ouvre dans ton navigateur | 26 |
| Phrase | Ici, la connexion ne marche pas toujours. | 38 (2 lignes) |
| Bouton (Android) | Ouvre dans ton navigateur | 25, bouton sur 2 lignes si besoin |
| Bouton (iPhone) | Copier le lien | 14 |
| Après copie, iPhone | Lien copié. Touche ··· puis « Ouvrir dans le navigateur ». | 2 × 38 |
| Si le lien ne s'ouvre pas | Colle-le dans ton navigateur. | 30 |
| Code de reprise, retrouvé dans l'autre navigateur | Tes résultats sont là. Rien à refaire. | 38 |
| Code expiré ou déjà utilisé | Ce lien ne marche plus. Recommence ici en 1 minute. | 2 × 38 |

« Recommence ici en 1 minute » est à retirer tant que la durée n'est pas mesurée : écrire « Recommence ici. » (17).

### Erreurs

| Cas | Texte | Max |
|---|---|---|
| Google ou Apple annulé | Connexion annulée. Rien n'est perdu. | 38 |
| Réseau coupé | Pas de connexion. Réessaie dans un instant. | 45 |
| Erreur inattendue | Ça n'a pas marché. Réessaie. | 38 |
| Compte pas encore prêt | aucun bouton, aucun message | n/a |

---

## Bandeau « Vérifie ton e-mail »

En haut d'Ensemble (et une fois dans Pour toi), seulement pour un e-mail non confirmé.

| Emplacement | Texte | Max |
|---|---|---|
| Bandeau | Vérifie ton e-mail pour débloquer Ensemble | 2 × 38 |
| Aide, petit (sous le bandeau, dans Ensemble) | Ensemble sert à choisir à deux. On vérifie que c'est bien toi. | 48 (2 lignes) |
| Action | Renvoyer | 8 |
| Action | Changer d'adresse | 17 |
| Après renvoi | Lien envoyé. | 12 |
| Lien expiré | Ce lien a expiré. Renvoyer un lien | 38 |
| Partenaire non vérifié, côté qui invite | {prénom} doit d'abord vérifier son e-mail. | 38 |
| Partenaire non vérifié, côté qui est invité | Vérifie ton e-mail pour rejoindre {prénom}. | 38 |

---

## F. Visite guidée

3 bulles à la première entrée dans Pour toi. « Passer » visible sur chaque bulle. Chaque bulle : une phrase de 2 lignes au plus (38 caractères par ligne), un bouton, « Passer ». Ensemble est présenté par le bandeau.

| Bulle | Texte | Max |
|---|---|---|
| 1. Pour toi (pointe le chiffre) | C'est la note que tu lui mettrais. Flair la devine avant que tu regardes. | 2 × 38 |
| 2. Noter (pointe l'onglet, reste jusqu'au premier titre noté) | Note quelques titres ici. Flair vise de plus en plus juste. | 2 × 38 |
| 3. Valeur sûre (pointe le badge) | Ce badge, c'est un titre qu'on est très sûr que tu aimes. | 2 × 38 |
| Bouton, bulles 1 et 2 | Suivant | 8 |
| Bouton, bulle 3 | C'est parti | 12 |
| Discret | Passer | 6 |
| Progression, petit | 1 sur 3 | 8 |
| Relance, depuis Profil | Revoir la visite | 16 |
| Après la relance | La visite recommence. | 22 |

La bulle 2 reste ouverte tant qu'aucun titre n'est noté, sans bloquer le reste de l'écran. Aucun chiffre dans les bulles.

---

## Chargement et échec réseau

| Emplacement | Texte | Max |
|---|---|---|
| Chargement de la grille | titres en texte d'abord | n/a |
| Chargement de la révélation | On cherche ce qui te plaira. | 28 |
| Chargement lent (plus de quelques secondes) | Ça arrive. | 12 |
| Chargement de Pour toi, cartes | cartes grises à la bonne taille, aucun texte | n/a |
| Réseau coupé, bandeau d'une ligne | Hors connexion. Tes réponses sont gardées. | 42 |
| Retour du réseau | aucun message | n/a |
| Échec d'enregistrement, bandeau discret | Pas pu enregistrer. On réessaie. | 33 |
| Bouton si l'échec dure | Réessayer | 9 |
| Chargement des plateformes ou affiches en échec | rien, on garde le texte | n/a |
| Écran vide (jamais « tu as tout noté » avant une vraie réponse vide) | Rien pour l'instant. Reviens vite. | 34 |

---

## Couverture des emplacements de `lot2-parcours.md`

A arrivée (3 entrées, variante vidéo, personne déjà connue) : ok. B grille, recherche, jauge, bouton minimum 3, époque, format, plateformes, duels, déçu : ok. C phrase de profil, 3 cartes, Déjà vu, Envie, liens, hors abonnement : ok. D carte de compte, e-mail, code, reprise, navigateur intégré, erreurs : ok. E bandeau : ok. F visite guidée et relance : ok. Chargements et échecs : ok.

---

## Textes ajoutés par `ui-designer` (à valider par `marketing`)

| Emplacement | Texte | Max |
|---|---|---|
| Duels, consigne sous le titre | Touche celui qui te ressemble | 48 |
| Grille, aide (remplace « Un titre vu et pas aimé ? Touche encore. ») | Vu sans plus ? Touche encore : on l'écarte. | 48 |
| Bandeau, adresse rappelée | On a écrit à {adresse} | 48 |
| Bandeau, action (remplace « Renvoyer ») | Renvoyer le lien | 16 |
| Navigateur intégré iPhone, bouton après copie | Lien copié | 14 |
| E-mail, retour | Retour | 6 |
| Ensemble grisé, carte | Choisir à deux : Invite quelqu'un, vous trouvez le même film. | 48 |

---

## Textes ajoutés par `dev-front` (F3, à valider par `marketing`)

| Emplacement | Texte | Max |
|---|---|---|
| Ensemble, compte anonyme, titre de la carte | Garde tes résultats pour te lier à ton ou ta partenaire | 2 × 38 |
| Ensemble, compte anonyme, phrase | Un compte gardé permet de vous retrouver tous les deux. | 2 × 38 |
| Ensemble, compte anonyme, bouton (mène à « Garde tes résultats », dans Profil) | Garder mes résultats | 20 |
| Ensemble, refus du serveur, mon compte non vérifié ou anonyme | Vérifie ton e-mail pour rejoindre ton ou ta partenaire. | 2 × 38 |
| Ensemble, refus du serveur, mon compte vérifié | Cette personne doit d'abord vérifier son e-mail. | 2 × 38 |
| Phrase de profil, temps 2, quand un duel le permet (remplace « Tu fuis X ») | Tu préfères {ambiance} à {autre ambiance}. | 38 |
| Phrase de profil, temps 3, abonnements choisis | Tes abonnements sont pris en compte. | 38 |
| Phrase de profil, temps 3, « Aucun » choisi | Pas d'abonnement : on te montre tout. | 38 |
| Révélation, aucun titre sur les plateformes choisies (aucune étiquette « Hors abonnement ») | Aucun de ces titres n'est sur tes abonnements pour l'instant. Les notes prévues restent justes. | 3 × 38 |
| Révélation, bouton (plein, sous les cartes) | Voir toutes mes recommandations | 31 |
| Révélation, enregistrement impossible | Pas pu enregistrer. Réessaie dans un instant. | 2 × 38 |
| E-mail, envoi pas encore ouvert | L'envoi d'e-mails n'est pas encore ouvert. Tes résultats restent gardés sur ce téléphone. | 3 × 38 |
| E-mail, erreur inattendue (remplace « Ça n'a pas marché. Réessaie. ») | Ça n'a pas marché. Réessaie dans quelques minutes. | 2 × 38 |
| Lien d'e-mail, un compte est déjà ouvert (confirmation) | Cet appareil est déjà connecté avec {adresse}. Ouvrir ce lien te connecte avec un autre compte. Continuer ? | confirmation |
| Lien d'e-mail, adresse déjà connue (confirmation) | Ajouter les titres choisis sur cet appareil à ton compte ? | confirmation |
| Grille, bouton sous les affiches | Plus de titres | 14 |
