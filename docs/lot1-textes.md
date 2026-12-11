# Lot 1 : textes définitifs

Agent `marketing`, 11 décembre 2026. Sources : `CLAUDE.md`, `lot1-parcours.md` (écrans A à I, décisions du directeur), brief lot 1, ton de `js/app.js`.

**Le message unique** : « L'IA qui prédit ta note avant que tu regardes. » Il ne s'écrit en entier que dans les endroits marqués « promesse » ; partout ailleurs, les textes le prouvent sans le répéter.

## Règles d'écriture (pour `ui-designer` et `dev-front`)

- Tutoiement, phrases courtes, un verbe par phrase. Pas de jargon : jamais « modèle », « probabilité », « prior », « algorithme », « pari », « score », « pourcentage ».
- Les chiffres : « X fois sur 10 ». La note prédite : « 8,5 » (virgule française) et « /10 ». Jamais de « % ». Jamais de promesse chiffrée non mesurée.
- Les `{X}`, `{N}`, `{prénom}`, `{trait}` sont des valeurs lues dans les données. **Si la valeur manque, on bascule sur la variante sans chiffre indiquée. On n'invente jamais un chiffre.**
- Pas de point d'exclamation (une exception : aucune). Pas d'emoji. Pas de majuscules criardes. Aucun visage, aucun extrait de film dans les visuels.
- Largeur utile mobile 390 px : 358 px (marges de 16 px). Repères : titre 20 px gras = 26 caractères par ligne ; texte 16 px = 38 caractères par ligne ; bouton plein 16 px gras = 22 caractères ; petit texte 13 px = 48 caractères ; carte de rangée (110 px de large) : une ligne de 11 caractères.
- **Max** = longueur maximale, espaces compris, tenue sur 390 px. Au-delà : le texte est trop long, on le raccourcit, on ne réduit pas la police.
- Le terme « Safari » n'apparaît que sur iPhone dans le vrai Safari (section 8).

---

## 1. Barre d'onglets et loupe

| Emplacement | Texte | Max |
|---|---|---|
| Onglet 1 | Pour toi | 8 |
| Onglet 2 | Noter | 8 |
| Onglet 3 | Ensemble | 9 |
| Onglet 4 | Ma liste | 8 |
| Onglet 5 | Profil | 8 |
| Loupe, nom accessible | Chercher un titre | 20 |
| Champ de recherche, indication | Un titre, une série… | 24 |
| Recherche, bouton de validation du clavier | Chercher | 8 |
| Recherche, aucun résultat | Rien trouvé pour « {recherche} ». Vérifie l'orthographe ou essaie un autre titre. | 2 lignes |
| Recherche, réseau coupé | Pas de connexion. Réessaie dans un instant. | 45 |
| Recherche, fermer | Fermer | 8 |

Les 5 onglets tiennent à 72 px chacun : aucun libellé ne dépasse 9 caractères, pas de retour à la ligne.

---

## 2. Les cartes (Pour toi, Noter, Ensemble, Ma liste)

| Emplacement | Texte | Max |
|---|---|---|
| Le chiffre | `8,5` en grand, puis `/10` en petit, discret | 3 + 3 |
| Nom accessible du chiffre | Tu lui mettrais 8,5 sur 10 | 30 |
| Badge | Valeur sûre | 11 |
| Bouton œil, nom accessible | Déjà vu | 8 |
| Titre de la carte (si l'affiche manque) | titre français, 2 lignes au plus, coupé avec « … » | 2 × 11 |
| Chargement lent | titre et chiffre en texte d'abord, affiche grise à la bonne taille | n/a |
| Carte sur Ensemble, chiffre | même chiffre `7,5 /10`, c'est la note la plus basse des deux | n/a |
| Nom accessible du chiffre sur Ensemble | Vous deux, au moins 7,5 sur 10 | 32 |

Il n'y a rien d'autre sur une carte : ni « Pari », ni pourcentage, ni plateforme (lot 3).

**Lien « Affiner ton profil »** (fin de rangée ou haut de Pour toi) : « Affiner ton profil : 10 titres » (30). Il ouvre une série dans Noter.

**Rangée élargie** (quand beaucoup de titres sont écartés) : aucun message. La rangée change d'époque ou de genre sans l'annoncer.

---

## 3. Bulle d'explication Valeur sûre

Feuille en bas d'écran, ouverte au toucher du badge. Trois variantes. Une seule s'affiche. Bouton unique : **Compris** (7). Fermeture aussi par glissement et par la croix.

Structure : titre (1 ligne), phrase (2 lignes au plus), base en petit (1 ligne).

**Variante A : chiffre personnel** (la personne a au moins 10 prédictions vérifiées)
- Titre : Valeur sûre (11)
- Phrase : Les titres avec ce badge, tu les as aimés **{X} fois sur 10**. (62)
- Base, petit : Sur tes {N} titres vérifiés. (30)

**Variante B : chiffre de tous les testeurs** (moins de 10 prédictions vérifiées chez la personne, mais le chiffre global est fiable : au moins 30 titres)
- Titre : Valeur sûre (11)
- Phrase : Les titres avec ce badge, les testeurs de Flair les ont aimés **{X} fois sur 10**. (80)
- Base, petit : Sur {N} titres. Le tien viendra avec tes notes. (50)

**Variante C : pas assez de données** (chiffre global sous 30 titres ; aucun chiffre affiché)
- Titre : Valeur sûre (11)
- Phrase : Flair est très confiant pour ce titre. (40)
- Base, petit : On te donnera un chiffre quand on aura assez de titres vérifiés. (68)

Règles : dans la variante C, aucun « X fois sur 10 », aucun « presque toujours », aucun « souvent ». Le mot « aimés » veut dire note Adoré ou Bien ; ne pas le redéfinir à l'écran. Le badge « Valeur sûre » ne s'affiche jamais sur un titre hors des abonnements de la personne.

Rangée trop courte : aucun texte d'excuse ; la rangée est simplement plus courte.

---

## 4. Noter

### 4.1 Accueil de l'onglet

| Emplacement | Texte | Max |
|---|---|---|
| Titre de l'écran | Noter | 8 |
| Compteur, grand chiffre | `42` | 4 |
| Compteur, légende | notes | 8 |
| Compteur à 1 | 1 note | 8 |
| Compteur à 0 | Pas encore de note | 20 |
| Fiabilité du profil, en mots | Ton profil est fiable **6 fois sur 10**. | 38 |
| Fiabilité, aide en petit | Plus tu notes, plus Flair vise juste. | 38 |
| Fiabilité pas encore mesurable (moins de 10 prédictions vérifiées) | Ton profil se précise. Continue de noter. | 42 |
| **Bouton fixe en bas** (plein, seul bouton en couleur) | Noter 10 titres de plus | 22 |
| Bouton fixe quand moins de 10 titres | Noter {N} titres de plus (6 : « Noter 6 titres de plus ») | 22 |
| Bouton fixe à 1 titre | Noter 1 titre de plus | 22 |
| Plus aucun titre à proposer | Tu as tout noté pour l'instant. Reviens bientôt. | 2 lignes |

Le bouton fixe vit au-dessus de la barre d'onglets, pleine largeur moins 32 px, hauteur 52 px. Les mots de l'accueil ne contiennent aucune mention de « série ».

Première visite de l'onglet (compteur à 0) : sous le titre, une phrase : « Dis ce que tu penses de 10 titres. Flair prédira mieux tes notes. » (62, 2 lignes). C'est la promesse en action.

### 4.2 Un titre à la fois

| Emplacement | Texte | Max |
|---|---|---|
| Progression, en haut | 3 / 10 | 6 |
| Progression, nom accessible | Titre 3 sur 10 | 15 |
| Retour, en haut | Retour | 6 |
| Titre | titre français, 2 lignes au plus | 2 × 26 |
| Sous le titre | Film · 2023 ou Série · 2021 | 20 |
| Question au-dessus des boutons | Et toi, tu en penses quoi ? | 28 |

**Les 4 mots de note** (rangée des 4 plus gros boutons, un seul mot, pas d'icône obligatoire) :

| Valeur | Mot | Max |
|---|---|---|
| 4 | Adoré | 6 |
| 3 | Bien | 6 |
| 2 | Bof | 6 |
| 1 | Rejeté | 6 |

**Rangée de 3 boutons, plus discrets :**

| Bouton | Texte | Aide sous le bouton, petit | Max bouton |
|---|---|---|---|
| Déjà vu | Déjà vu | Vu, sans avis à donner | 8 |
| Pas vu | Pas vu | Je ne connais pas | 7 |
| Envie | Envie de le voir | Je le garde pour plus tard | 16 |

Les aides (13 px, 24 caractères au plus) n'apparaissent que sur les 3 premiers titres de la première série, puis disparaissent. Elles sont lisibles par lecteur d'écran en toute circonstance.

**La note prédite n'est jamais affichée ici.** Aucun chiffre sur cet écran.

**Annulation** : après chaque réponse, le titre suivant s'affiche et une barre discrète en bas de l'image garde 5 secondes :
- Texte : Noté : Adoré. (selon le mot ; « Déjà vu. », « Pas vu. », « Envie de le voir. ») (20)
- Action : Annuler (7)
- Le bouton « Retour » en haut fait la même chose plus tard dans la série.

**Départ en cours de route** : à la reprise, bandeau d'une ligne : « On reprend à {3} / 10. » (20)

**Réseau coupé** : bandeau en petit : « Hors connexion. Tes réponses sont gardées. » (42). Au retour : aucun message.

**Titre qui ne charge pas** (affiche) : la case garde la taille, le titre en texte reste lisible. Aucun message.

**Aucune publicité sur cet écran, ni autour.**

### 4.3 Écran de récompense

Sobre. Une seule touche chaleureuse : la ligne « Ton ADN a bougé » s'anime en douceur (traits qui glissent), sans confettis ni son.

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Ton ADN a bougé | 16 |
| Ligne du trait | Tu aimes plus : {trait}. | 30 |
| Variante trait en baisse | Tu aimes moins : {trait}. | 30 |
| Variante sans changement net | Ton ADN se confirme. | 22 |
| Fiabilité avant → après | Fiabilité de ton profil : {A} → {B} fois sur 10 | 2 lignes |
| Variante sans mesure | Ton profil se précise. | 24 |
| Titre nouvellement recommandé, étiquette | Nouveau pour toi | 16 |
| Titre nouvellement recommandé, chiffre | `8,5 /10` sous le titre | n/a |
| Bouton principal | Noter 10 titres de plus | 22 |
| Bouton secondaire | Voir mes recommandations | 24 |
| Série courte (6 titres) | Bouton principal : « Noter 6 titres de plus » ; titre : « Merci, ton ADN a bougé » | 22 |

Titre de repli quand moins de 3 réponses utiles : « Merci. » (6), avec la ligne « Tes réponses sont prises en compte. » (36).

Sous les boutons, séparée par un espace, la pub (section 9).

### 4.4 Suite

| Emplacement | Texte | Max |
|---|---|---|
| Après « Noter 10 titres de plus » | retour direct au titre 1 / 10 d'une nouvelle série | n/a |
| Après « Voir mes recommandations » | ouvre Pour toi, première rangée ; toast : « Tes recommandations sont à jour. » | 32 |
| Aucune autre série à proposer | « Tu as tout noté pour l'instant. Reviens bientôt. » | 2 lignes |

---

## 5. Déjà vu (cartes et fiche)

Même mot, même icône (œil) partout : « Déjà vu ».

**Sur une carte** (un toucher) :
- La carte s'efface, un autre titre la remplace.
- Toast, bas d'écran, 5 secondes : « Déjà vu : {titre court}. » (au plus 40 ; si le titre est long, « Déjà vu. »)
- Action dans le toast : **Annuler** (7)
- Seconde action, ignorable : **Le noter ?** (9) ouvre la rangée Adoré, Bien, Bof, Rejeté.
- Le toast reste 5 secondes puis disparaît ; il peut être balayé.

**Sur la fiche** (un toucher) :
- Le bouton passe à l'état « Déjà vu » (plein, coche).
- Toast : « Déjà vu. Il ne reviendra plus. » (30), avec **Annuler** (5 s).
- Puis, sous les boutons, la rangée optionnelle : « Et tu l'as… » (11) suivie de Adoré · Bien · Bof · Rejeté. Un « Ignorer » discret n'est pas nécessaire : la rangée se replie seule après 10 secondes.

**Annuler** : le titre revient tel quel ; aucun message.

**Sans réseau** : l'effet est immédiat à l'écran ; aucun message d'erreur. Au retour du réseau : rien.

**Défaire plus tard** : Ma liste, section « Déjà vus », bouton « Retirer » (7) ; toast : « Retiré de tes Déjà vus. » (26).

**Nom accessible du bouton** : « Déjà vu : ne plus me le proposer » (34).

---

## 6. Fiche d'un titre

| Emplacement | Texte | Max |
|---|---|---|
| Phrase de note | Tu lui mettrais **8,5** sur 10 | 28 |
| Badge | Valeur sûre | 11 |
| Où le voir, titre | Où le voir | 10 |
| Où le voir, rien d'abonné | Pas sur tes plateformes pour l'instant. | 38 |
| Bouton principal | Envie de le voir | 16 |
| Bouton principal, état actif | Dans ta liste | 14 |
| Bouton secondaire | Déjà vu | 8 |
| Fermer | Fermer | 8 |
| Raison | une ligne, rédigée par le moteur ; max 70 caractères, coupée avec « … » | 70 |

La fiche se ferme par la croix, le geste retour et la touche Échap.

### 6.1 Bande-annonce

| Emplacement | Texte | Max |
|---|---|---|
| Bouton Lecture, nom accessible | Voir la bande-annonce | 22 |
| Légende sous l'image, quand la langue est celle de la personne | aucune | n/a |
| Légende, version originale sous-titrée | Bande-annonce en VO sous-titrée | 32 |
| Légende, anglais | Bande-annonce en anglais | 24 |
| Avant le toucher | rien ne se charge ; l'image est une image de Flair | n/a |
| **Absence** | l'affiche prend la place ; **aucun bouton, aucun message** | n/a |
| **Lecteur bloqué ou vidéo non intégrable** | Lien : « Voir sur YouTube » | 15 |
| Texte d'accompagnement du lien | La vidéo ne peut pas s'ouvrir ici. | 36 |
| **Réseau coupé, au toucher** | Pas de connexion. Réessaie dans un instant. | 45 |
| Bouton de nouvel essai | Réessayer | 9 |

---

## 7. Ensemble

### 7.1 Avec partenaire

| Emplacement | Texte | Max |
|---|---|---|
| Titre | Toi et {prénom} | 26 |
| Rangée | À regarder ensemble | 22 |
| Sous la rangée, petit | Le chiffre, c'est la note la plus basse des deux. | 48 |
| Badge | Valeur sûre (seulement si sûr pour les deux) | 11 |
| Titres vus par l'un des deux | masqués, sans message | n/a |
| **Moins de 5 titres en commun** | Pas encore assez de titres en commun. | 38 |
| Aide, deuxième ligne | Plus vous notez, plus on trouve. | 34 |
| Bouton (plein) | Noter 10 titres de plus | 22 |
| Prénom du partenaire absent | « ton ou ta partenaire » | 22 |
| Délier (dans Profil, hors lot 1) | inchangé | n/a |
| Après le lien du compte, toast | Comptes liés avec {prénom}. | 30 |

Une phrase d'avertissement sur les titres masqués n'est pas nécessaire. Les titres vus par un seul des deux ne remplissent pas la rangée.

### 7.2 Sans partenaire

Une seule carte, en haut. L'invitation tient en deux gestes : toucher Inviter, choisir l'application dans le partage natif.

| Emplacement | Texte | Max |
|---|---|---|
| Titre de la carte | Regarder à deux | 16 |
| Phrase | Invite quelqu'un. Flair te montre les titres que vous aimerez tous les deux. | 2 lignes |
| **Bouton principal** | Inviter | 8 |
| Séparateur | ou | 3 |
| Champ, étiquette | J'ai un code | 14 |
| Champ, indication | Le code de ton ou ta partenaire | 32 |
| Bouton du champ | Lier nos comptes | 16 |
| Message partagé (partage natif) | Viens voir ce qu'on aimerait regarder à deux sur Flair. Mon code : {CODE}. Adresse : {adresse} | 2 lignes |
| Sans partage natif | Bouton : Copier le message (16) ; toast : « Message copié. » (14) | 16 |
| Code faux, sous le champ | Ce code ne marche pas. Vérifie-le. | 34 |
| Code déjà lié | Vous êtes déjà ensemble. | 25 |
| Réseau coupé | Pas de connexion. Réessaie dans un instant. | 45 |
| Compte pas encore vérifié (lot 2) | Vérifie ton e-mail pour débloquer Ensemble. | 44 |

Le code ne s'affiche plus en bas de Profil. Il apparaît après un toucher sur Inviter, en petit, sous le bouton : « Ton code : {CODE} » avec « Copier » (6).

---

## 8. Bandeau d'installation

Carte dans Pour toi, après la première rangée. Jamais aux visites 1 et 2. Jamais sur l'écran de récompense. Icône Flair à gauche. Croix « Fermer » (nom accessible) à droite : un refus cache le bandeau 30 jours.

| Cas | Titre (max 26) | Texte (max 2 lignes de 38) | Bouton |
|---|---|---|---|
| **Navigateur normal, installation directe** (Android, Chrome, Edge) | Garde Flair sur ton téléphone | Une icône sur ton écran d'accueil. Rien à télécharger. | Installer (8) |
| **Navigateur normal, sans bouton direct** (ordinateur) | Garde Flair sur ton écran | Ouvre le menu du navigateur, puis « Installer l'application ». | aucun |
| **iPhone, vrai Safari** | Garde Flair sur ton iPhone | Touche Partager, puis « Sur l'écran d'accueil ». | aucun |
| **Navigateur intégré** (TikTok, Instagram, Facebook, Snapchat, etc.) | Ouvre Flair dans ton navigateur | Ici, l'installation ne marche pas. Copie le lien et ouvre-le dans ton navigateur. | Copier le lien (15) |
| Navigateur intégré, après copie | toast : « Lien copié. » (11) | | |
| Navigateur sans installation possible | aucun bandeau | | |
| Activation des alertes (lot 3) | Même carte que le cas correspondant. | | |

**Règle sur « Safari »** : le mot n'apparaît que sur iPhone, quand le navigateur est réellement Safari. Dans un navigateur intégré, même sur iPhone, on écrit « ton navigateur ». Si le navigateur n'est pas reconnu : le bandeau est caché.

Fermeture : « Fermer » (nom accessible), pas de toast.

---

## 9. Publicité

Un seul endroit : sous les boutons de l'écran de récompense. Jamais en plein écran, jamais pendant la notation, jamais à la première visite.

| Emplacement | Texte | Max |
|---|---|---|
| Étiquette, au-dessus de la bannière, petit | Publicité | 10 |
| Si la pub ne charge pas ou est coupée | l'emplacement disparaît, aucun trou ; les boutons ne bougent pas | n/a |

### 9.1 Consentement

Apparaît une seule fois, la première fois qu'une pub devrait s'afficher (jamais avant). Fenêtre courte en bas d'écran. Même poids visuel pour les deux boutons : le refus ne se cache pas.

- Titre : Flair reste gratuit grâce à la pub. (34)
- Texte : Avec ton accord, les pubs peuvent s'adapter à toi. Sans accord, elles sont plus générales. (3 lignes, 92)
- Ligne en petit : Tes notes et tes goûts ne sont jamais envoyés aux annonceurs. (62)
- Bouton 1 : Accepter (8)
- Bouton 2 : Refuser (7)
- Lien : Plus d'infos (12)

La ligne en petit n'est mise que si l'équipe sécurité confirme que c'est exact pour l'intégration finale. Sinon la supprimer, ne rien promettre de plus.

**Après un refus** : la question ne revient pas ; pas de toast ; la pub moins ciblée s'affiche si la régie le permet, sinon rien. **Après un accord** : pas de toast.

**Réglage dans Profil** (hors écran de récompense) : ligne « Choix publicitaires » (19) ; sous-texte : « Change d'avis quand tu veux. » (28) ; bouton : « Modifier » (8).

---

## 10. Toasts et erreurs communs

| Cas | Texte | Max |
|---|---|---|
| Réseau coupé (générique) | Pas de connexion. Réessaie dans un instant. | 45 |
| Erreur du serveur | Un souci de notre côté. Réessaie dans un instant. | 50 |
| Envie ajoutée | Ajouté à ta liste. | 20 |
| Envie annulée | Retiré de ta liste. | 20 |
| Note enregistrée (hors série) | Noté : Bien. (le mot de la note) | 20 |
| Lien copié | Lien copié. | 12 |
| Code copié | Code copié. | 12 |
| Copie impossible | Copie impossible. Note le code affiché. | 40 |

---

## 11. Promesse (les seuls endroits où le message est dit en entier)

| Emplacement | Texte | Max |
|---|---|---|
| Phrase de marque, en tête d'une page publique ou d'un partage | L'IA qui prédit ta note avant que tu regardes. | 2 lignes |
| Phrase de partage, sous le nom Flair | Flair devine la note que tu donnerais. | 40 |
| Compteur de l'onglet Noter à 0 (voir 4.1) | Dis ce que tu penses de 10 titres. Flair prédira mieux tes notes. | 2 lignes |

Aucune autre phrase d'accroche au lot 1 : la phrase d'accueil de l'appli est prévue au lot 2.

---

## 12. Contrôle : chaque emplacement de `lot1-parcours.md` a son texte

| Écran de `lot1-parcours.md` | Section ici |
|---|---|
| Règles communes, onglets, loupe | 1 |
| A. Cartes | 2 |
| B. Valeur sûre | 3 |
| C. Noter, accueil | 4.1 |
| D. Noter, série de 10 | 4.2 |
| E. Récompense, consentement, pub | 4.3, 4.4, 9 |
| F. Déjà vu | 5 |
| G. Fiche, bande-annonce | 6 |
| H. Ensemble | 7 |
| I. Bandeau d'installation | 8 |
