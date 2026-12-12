# Lot 4 : parcours du social, des cartes et des imports

Agent unique parcours + textes + maquette, 12 décembre 2026. Textes : `lot4-textes.md`. Maquettes : `docs/maquettes/lot4/`. Profils : brief §8 (Inès, Karim et Léa, Marc, Sarah).

Une règle par écran : **chaque écran répond à une seule question.** Fonctions clés qui sautent aux yeux : Noter, Déjà vu et Valeur sûre restent partout où un titre apparaît (cartes reçues, titres communs, titres adorés d'un ami : le bouton Déjà vu est toujours là).

**Maquettes** (`docs/maquettes/lot4/`) : amis, ajouter-ami, fiche-ami, groupe, invitation-recue, invitation-resultat, couple-balayage, couple-communs, import, import-resultat, cartes. Les captures PNG se produisent avec `node docs/maquettes/lot4/captures.js` depuis `app/` (cette session n'avait pas de terminal : les PNG restent à générer, la vérification des zones tactiles de 44 px se lance au même moment).

## 0. Où ça se place (aucun onglet ajouté)

| Écran | Place |
|---|---|
| Couple, Amis, Groupes | **Onglet Ensemble**, avec un choix à trois en haut (Couple d'abord, comme au lot 1). Un point rouge sur l'onglet quand il y a un titre reçu, un titre commun ou un ami qui a fini |
| Fiche d'un ami, groupe | Écrans ouverts depuis Amis et Groupes, bouton retour |
| Envoyer / Ajouter à un groupe | Boutons sur la fiche d'un titre (à côté de Je regarde et Déjà vu) |
| Invitation reçue, Compare-toi à moi | Liens `#/i/{jeton}` (couple) et `#/a/{jeton}` (ami) : ouvrent le questionnaire court plein écran, sans onglets |
| Cartes à partager | Bouton « Partager ma carte » sur la carte d'identité du Profil, dans Amis et dans Couple ; feuille en bas d'écran |
| Import | Carte dans le premier Pour toi, ligne « Importer mon historique » dans les réglages du Profil. Écran plein, depuis ces deux portes |

## 1. Règle d'accès (offre des 100 premiers)

| Situation | Peut voir Amis et Groupes | Peut inviter et créer |
|---|---|---|
| Non vérifié ou anonyme | non (écran « Vérifie ton e-mail ») | non |
| Vérifié, dans les 100 premiers | oui, pour toujours | oui |
| Vérifié, après le 100ᵉ, `flairplus_actif` allumé, non abonné | oui s'il a rejoint par invitation d'une personne qui a l'accès ; sinon écran « Amis et groupes : Flair+ » | non (Flair+) |
| Vérifié, après le 100ᵉ, `flairplus_actif` **éteint** | oui, tout est ouvert | oui |
| Couple (lien, balayage, À regarder ensemble) | toujours gratuit pour tout compte vérifié | n/a |

- Le rang est celui de la date de vérification, parmi les vrais comptes (ni `@example.com`, ni admin, ni anonymes). Le 101ᵉ éteint `offre_100_premiers` côté serveur, dans la même transaction. Un compte supprimé libère sa place ; un nouveau compte repart au bout de la file.
- Le contrôle est dans les politiques RLS et les RPC (fonction `prive.verifie`), pas seulement dans l'écran.
- Mesure : `offre_100_vue`, `social_ferme_vu`.

## 2. Parcours A : Amis

**Profils** : Inès (reçoit un lien d'une copine), Marc (reçoit un titre de sa fille), Sarah (compare avec son frère).
**Arrive de** : lien d'ami partagé dans Messages, WhatsApp ou TikTok ; code tapé ; carte « Compare-toi à moi ».
**But** : savoir en 10 secondes ce qu'on aime en commun et s'envoyer des idées.

| # | Écran (une question) | Actions | Mesure |
|---|---|---|---|
| A1 | Amis : « Qui sont mes amis ? » | Ajouter un ami (action la plus visible), J'ai un code, Partager ma carte, ouvrir une fiche, ouvrir un titre reçu | `amis_vu` |
| A2 | Feuille Ajouter : « Comment j'invite ? » | Envoyer mon lien (partage natif), ou saisir un code | `ami_lien_copie`, `ami_code_saisi` |
| A3 | Arrivée par lien : « Qui m'invite ? » | Devenir amis / Non merci. Non vérifié : passe par C2 et C3 puis revient ici | `ami_lien_ouvert`, `ami_ajoute`, `ami_refuse` |
| A4 | Fiche ami : « Est-ce qu'on s'entend en goûts ? » | Lire X % et sa base, voir l'ADN commun, toucher un titre adoré, Envoyer un titre, Retirer | `ami_fiche_vue`, `ami_retire` |
| A5 | Envoyer un titre : « Que veux-tu lui dire ? » | choisir l'ami, un mot de 80 signes au plus, Envoyer | `titre_envoye` |
| A6 | Titres reçus : « Qu'en pense-je ? » | Je regarde, Déjà vu, Pas pour moi (avec « Tu lui mettrais 8,2 sur 10 ») | `titre_recu_ouvert`, `titre_recu_action` |

**Règles**
- Le code ou le lien vaut consentement de celui qui l'a donné ; l'autre accepte en touchant « Devenir amis ». Un lien se change (Profil, Mes amis) : l'ancien meurt aussitôt.
- Séparé du code de partenaire : un code d'ami ne donne jamais accès aux titres.
- Un ami voit : archétype, ADN (les 3 traits forts et ce qui vous sépare), titres adorés (désactivable). Il ne voit jamais : Déjà vu, Pas pour moi, Ma liste, notes basses.
- X % de goûts communs = part des titres notés par les deux où les deux sont du même côté (aimé 3 ou 4 sur 4, ou pas aimé 1 ou 2). Minimum 8 titres communs, sinon pas de chiffre. Le chiffre est arrondi à 5 près et sa base est toujours écrite. **Le moteur doit mesurer** (validation croisée) que ce chiffre prévoit l'accord sur des titres que les deux ont notés ensuite ; sans gain, on n'affiche que « Même avis sur {a} titres. Avis opposés sur {b}. ».
- Au plus 50 amis. Un titre envoyé : 10 par jour et par ami. Retirer un ami retire ses titres reçus.
- Sans notification poussée (iPhone) : le point sur l'onglet et la rubrique « Titres reçus » suffisent.
- L'envoyeur voit « {prénom} va le regarder » seulement après Je regarde. Jamais après Pas pour moi ni Déjà vu (pas de pression).

**Échecs et parades**
| Cas | Parade |
|---|---|
| Lien ouvert dans le navigateur de TikTok ou d'Instagram | Questionnaire court sans Google ; bouton « Ouvrir dans le navigateur » ; le jeton est conservé dans le code de reprise du lot 2 |
| Lien d'e-mail ouvert dans un autre navigateur | Les réponses et l'action en attente (devenir ami) sont dans le code de reprise ; la liaison se fait après vérification, à la prochaine ouverture |
| Lien changé, périmé, déjà ami, son propre lien | Messages du §2.4 des textes ; jamais de page blanche |
| Ami non vérifié | Il reste en attente : « {prénom} doit d'abord vérifier son e-mail », le lien reste valable 7 jours |
| Réseau lent | Envoi gardé en file locale, message « Hors connexion. Tes réponses sont gardées. » |
| Abus d'un mot | Retirer l'ami suffit ; le mot n'est lu que par le destinataire ; 80 signes, texte brut |

**Critères mesurables**
1. De l'ouverture du lien à « ami ajouté », un compte vérifié met **moins de 15 secondes** et **2 touchers** (`ami_lien_ouvert` puis `ami_ajoute`).
2. Au moins 60 % des liens d'amis ouverts par un compte vérifié finissent en `ami_ajoute` (cible, à confirmer sur 20 liens).
3. Un titre envoyé s'écrit en moins de 20 secondes (`titre_envoye` moins l'ouverture de la feuille).
4. RLS : A ne lit jamais Déjà vu ni Ma liste de B ; un compte non vérifié reçoit l'erreur `email_non_verifie` sur chaque RPC d'amis (test SQL).

## 3. Parcours B : Groupes

**Profils** : Karim (organise une soirée à 4), Sarah (colocation).
**But** : un titre que personne ne détestera, sans débat.

| # | Écran | Actions | Mesure |
|---|---|---|---|
| B1 | Groupes : « Quels sont mes groupes ? » | Créer un groupe, J'ai un code | `groupes_vu` |
| B2 | Nouveau groupe : « Comment ça s'appelle ? » | Nom, Créer, puis feuille Inviter (lien ou code) | `groupe_cree` |
| B3 | Groupe : « Qu'est-ce qu'on regarde ? » | rangée **Pour le groupe** (en premier), Notre liste, Inviter, Quitter | `groupe_pour_le_groupe_vu` |
| B4 | Notre liste | Ajouter un titre (depuis une fiche), Partant | `groupe_titre_ajoute`, `groupe_partant` |

**Règles de « Pour le groupe »** (calcul par le moteur, mesuré)
- Un titre est écarté si l'un des membres a une note prévue sous 6 sur 10 ou l'a rejeté. Jamais de nom : « {n} titres écartés : quelqu'un du groupe ne les aimerait pas. »
- Le chiffre d'une carte est la note la plus basse du groupe (même règle que le couple).
- Titre déjà vu : masqué si au moins la moitié des membres l'a vu ; sinon montré avec « {prénom} l'a déjà vu ». Compté en « titres masqués ».
- Au plus 8 membres. Le créateur gère le groupe ; s'il part, le plus ancien prend le relais.
- Créer et inviter : accès social (§1). Rejoindre : tout compte vérifié.

**Échecs et parades** : groupe complet, code faux, membre non vérifié (« Vérifie ton e-mail pour rejoindre ce groupe »), moins de 3 membres ayant assez de notes (« Pas encore assez de titres pour le groupe »), membre qui quitte (la liste reste aux autres).

**Critères** : créer et inviter en moins de 30 secondes ; `groupe_cree` puis au moins 1 `groupe_rejoint` dans 50 % des groupes sous 48 h (cible) ; test SQL : un membre ne lit que les groupes où il figure, un non-membre rien ; aucun titre de « Pour le groupe » n'a une note prévue sous 6 pour un membre (test automatique).

## 4. Parcours C : invitation du partenaire

**Profils** : Karim invite, Léa reçoit. Léa arrive d'un SMS ou de WhatsApp, sur iPhone, dans le navigateur intégré ou dans Safari. Elle n'a pas de compte et veut juste voir « est-ce qu'on a les mêmes goûts ».

| # | Écran (une question) | Actions | Mesure |
|---|---|---|---|
| C0 | Karim, onglet Couple : « Comment j'invite ? » | Inviter (partage natif du lien à usage unique) ; le code reste en secours | `invitation_partenaire_envoyee` |
| C1 | Léa, arrivée : « Qui m'invite, que dois-je faire ? » | Commencer (une minute, sans compte) | `invitation_ouverte` |
| C2 | Questionnaire court : « Qu'est-ce que j'ai aimé ? » | 3 titres au moins parmi une grille, puis 3 « ceci ou cela » (Les deux et Aucun compris), Passer | `invitation_questionnaire_commence`, `invitation_questionnaire_termine` |
| C3 | Résultat : « Combien on a de goûts communs ? » | Voir **X % de goûts communs**, la phrase des traits communs, un titre pour deux ; Garder mes résultats | `invitation_resultat_vu`, `invitation_garder_touche` |
| C4 | Après vérification | Comptes liés (toast chez les deux), retour dans Couple : À regarder ensemble et Chacun balaie | `couple_lie` |

**Règles**
- Le lien est un **jeton à usage unique**, valable 7 jours, créé par une RPC (`creer_invitation`). Il remplace le code de partenaire dans les messages : le code seul donnait l'accès aux titres à qui le trouvait. La RPC `lier_partenaire(code)` reste pour la saisie manuelle.
- Un compte anonyme est créé à la première réponse (lot 2). Le **résultat s'affiche avant toute vérification** ; la liaison ne se fait qu'après (serveur : `email_non_verifie`).
- Le jeton est gardé dans le code de reprise du lot 2 (4 Ko), donc la liaison survit à un e-mail ouvert ailleurs.
- Même chemin pour « Compare-toi à moi » (`#/a/…`) : le résultat finit sur « Devenir amis » au lieu de la liaison de couple.
- Le X % du questionnaire court repose sur les réponses de Léa comparées à celles de Karim (titres touchés, duels). Moins de 6 réponses communes : « Encore {n} réponses » au lieu du chiffre.
- Si l'un des deux est déjà lié à quelqu'un : on demande avant de remplacer, et on délie l'ancien partenaire des deux côtés (aujourd'hui `lier_partenaire` laisse l'ancien partenaire lié à sens unique : défaut à corriger côté serveur).

**Échecs et parades** : navigateur intégré (pas de Google, e-mail ou Apple), lien déjà utilisé ou périmé, e-mail ouvert ailleurs, Karim non vérifié (il ne peut pas créer d'invitation : « Vérifie ton e-mail pour inviter »), réseau coupé (réponses gardées).

**Critères** : de l'ouverture du lien au résultat, **moins de 90 secondes** ; au moins 60 % des liens ouverts atteignent `invitation_resultat_vu` ; au moins 40 % de ceux-là finissent en `couple_lie` (cibles, à confirmer) ; aucune réponse perdue dans le test Playwright « e-mail ouvert dans un autre navigateur ».

## 5. Parcours D : couple, chacun balaie

**Profils** : Karim et Léa, un soir, chacun sur son téléphone, pas forcément en même temps.
**But** : trouver un titre que les deux veulent, sans négocier.

| # | Écran | Actions | Mesure |
|---|---|---|---|
| D1 | Couple : « Que faire ce soir ? » | À regarder ensemble (lot 1), carte Chacun balaie, Balayer | `couple_balayage_commence` |
| D2 | Carte : « Ça me tente ? » | Envie (droite), Pas envie (gauche), Déjà vu (milieu), Annuler ; glisser fonctionne mais les trois boutons sont toujours là | `couple_balayage_carte` {action} |
| D3 | Fin : « Et mon ou ma partenaire ? » | Prévenir {prénom} (partage natif), Encore 20 titres | `couple_balayage_termine` |
| D4 | Titres communs : « On regarde quoi ? » | On regarde ça (marque Je regarde pour les deux), Déjà vu | `couple_match_vu`, `couple_match_regarde` |

**Règles**
- 20 titres par tour, choisis parmi ceux dont la note prévue est d'au moins 6,5 pour les deux, hors titres vus par l'un des deux, hors Pas pour moi. Triés pour ne pas commencer par les plus connus.
- **Confidentialité par construction** : table `balayages` (RLS) ; le partenaire ne peut lire que les lignes « envie ». Un refus ou un Déjà vu ne sort jamais du téléphone de la personne. Un « Déjà vu » compte comme Déjà vu normal pour elle (signal du lot 1), jamais comme refus pour l'autre.
- Les titres communs sont ceux où les deux ont répondu Envie ; la note affichée est la plus basse des deux.
- Asynchrone : l'autre peut balayer plus tard. Pas de notification poussée : point sur l'onglet, bandeau dans Couple, message partagé pour prévenir.

**Échecs** : partenaire qui n'a jamais ouvert le balayage (message D3 et partage), plus de titres à proposer (« Vous avez fait le tour »), réseau coupé (file locale), lien rompu en cours de tour (réponses gardées).

**Critères** : un tour de 20 se fait en **moins de 90 secondes** (mesure `couple_balayage_commence` à `couple_balayage_termine`) ; sur les tours finis par les deux, au moins 3 titres communs en médiane (cible) ; au moins 25 % des `couple_match_vu` mènent à `couple_match_regarde` ; test SQL : le partenaire ne lit aucune ligne « pas envie ».

## 6. Parcours E : cartes à partager

**Profils** : Inès (poste son ADN en story), Karim et Léa (carte duo), Sarah (lance « Compare-toi à moi »).
**Question de l'écran** : « À quoi ressemble ma carte, et où l'envoyer ? »

| # | Écran | Actions | Mesure |
|---|---|---|---|
| E1 | Feuille Ta carte | choisir Mon ADN, Compare-toi à moi ou Nous deux ; Story ou Carré ; **Partager** (plus visible), Enregistrer l'image, Copier le lien | `carte_creee` {modele, format} |
| E2 | Partage natif ou secours | Web Share avec l'image ; sinon image à garder appuyée et lien à copier | `carte_partagee` {canal, modele}, `carte_lien_copie` |
| E3 | Quelqu'un ouvre le lien | arrive en C1 (questionnaire court) | `compare_lien_ouvert` |

**Règles** : image dessinée sur le téléphone (canvas), 1080 × 1920 et 1080 × 1080, aucune affiche ni image de film, que du texte et des couleurs de l'ADN ; **un seul chiffre au plus** (X % sur la carte duo, aucun sur les deux autres) ; aucun prénom par défaut (interrupteur « Mettre nos prénoms ») ; « Mon ADN » demande 10 notes. Le lien porte l'identifiant de partage, pas l'e-mail.

**Échecs** : partage natif absent ou navigateur de TikTok (image à garder appuyée, lien à copier), échec de l'image (message et lien seul), presse-papiers refusé (le lien s'affiche sélectionnable). L'aperçu du lien dans une messagerie est un visuel fixe de Flair : pas d'image par personne (pas de serveur d'images dans ce lot).

**Critères** : carte créée en **moins de 3 touchers** depuis le Profil ; `carte_partagee` pour au moins 15 % des `carte_creee` (cible) ; au moins 10 % des `compare_lien_ouvert` finissent en `invitation_resultat_vu` ; un contrôle automatique refuse tout texte de carte contenant plus d'un chiffre.

## 7. Parcours F : import Netflix, Letterboxd, Trakt

**Profils** : Sarah (« a tout vu », Letterboxd et Trakt), Karim (Netflix), Marc (n'ira sans doute pas jusqu'au fichier : il a une sortie).
**But** : ne plus revoir ce qu'on a vu, sans tout retaper.
**Arrive de** : carte du premier Pour toi, ou ligne du Profil.

| # | Écran | Actions | Mesure |
|---|---|---|---|
| F1 | Importer : « D'où vient mon historique ? » | Netflix, Letterboxd, Trakt ; ou « Pas de fichier ? Touche ce que tu as vu » (grille Qu'as-tu déjà vu du lot 3) | `import_commence` {source} |
| F2 | Marche à suivre : « Comment j'obtiens le fichier ? » | 3 ou 4 étapes courtes ; Choisir le fichier | `import_fichier_choisi` |
| F3 | Progression : « Où en est-on ? » | compteur, Annuler ; l'écran reste ouvert | `import_progression` |
| F4 | Résultat : « Qu'est-ce qui a changé ? » | titres ajoutés, déjà présents, non reconnus ; Voir mon Pour toi ; Les vérifier | `import_termine` {source, lus, reconnus, ajoutes} |
| F5 | Vérifier les non reconnus | Choisir le bon titre ou Passer (20 lignes au plus par page) | `import_a_verifier_ouvert` |

**Règles de lecture** (le fichier reste sur l'appareil ; seuls les noms de titres passent par le relais `tmdb`)
- **Netflix** (ViewingActivity.csv, tolérant : colonnes repérées par leur nom, ordre libre, Title seul accepté) : on ignore les lignes de bandes-annonces et extraits (colonne de type de vidéo remplie). « Série : Saison : Épisode » se ramène au nom de la série. Série vue = au moins 2 épisodes ou 60 minutes cumulées ; film vu = au moins 40 minutes (si la durée manque : présent = vu). Résultat : **Déjà vu**, jamais une note.
- **Letterboxd** (ratings.csv, watched.csv ; colonnes Name, Year, Rating) : note de 0,5 à 5 → Adoré (4,5 et 5), Bien (3,5 et 4), Bof (2,5 et 3), Rejeté (2 et moins) ; watched.csv seul → Déjà vu.
- **Trakt** (JSON ; films, séries, notes, historique) : note de 1 à 10 → Adoré (9 et 10), Bien (7 et 8), Bof (5 et 6), Rejeté (1 à 4) ; historique sans note → Déjà vu.
- Reconnaissance par titre et année ; une série ou un film déjà présent dans Flair n'est **jamais écrasé** (ni note ni statut). Sans doublon : on dédoublonne par identifiant de titre avant écriture, et deux imports du même fichier ne changent rien.
- Au plus 1 500 titres uniques par import et 10 Mo ; lots de 25 titres, repris là où on s'est arrêté (le relais `tmdb` limite à 240 appels par minute : un import de 500 lignes prend moins de 2 minutes, 1 500 titres environ 6).
- Les notes importées ne comptent pas dans « Flair a vu juste » (aucune prédiction n'existait).
- Ouvert à tous les comptes, vérifiés ou non, y compris anonymes.

**Échecs et parades** : mauvais fichier, fichier vide ou trop gros, dossier compressé (on explique comment l'ouvrir), réseau coupé (pause puis reprise), import interrompu (carte « Reprendre » dans Pour toi), non reconnus (liste à vérifier, jamais perdus en silence), chemins de menu des sites qui changent (à revérifier avant la mise en ligne ; on ne promet que le nom du fichier).

**Critères** : un import de 500 lignes Netflix marque tous les titres reconnus en Déjà vu, **0 doublon**, et un second import du même fichier ajoute 0 ligne (test automatique) ; au moins 85 % des titres uniques reconnus sur le fichier d'essai (mesuré, sinon la liste « à vérifier » est la parade) ; un titre importé n'apparaît plus dans Pour toi ni Noter ; `import_termine` porte les trois nombres (lus, reconnus, ajoutés).

## 8. Événements de mesure proposés (snake_case)

Chaque événement est envoyé à la table `evenements` avec la source. Les noms ci-dessous complètent la liste de `analyste-donnees`.

| Famille | Événements |
|---|---|
| Offre et accès | `offre_100_vue`, `social_verrou_vu`, `social_ferme_vu`, `offre_100_prise` |
| Amis | `amis_vu`, `ami_lien_copie`, `ami_code_saisi`, `ami_lien_ouvert`, `ami_ajoute`, `ami_refuse`, `ami_retire`, `ami_fiche_vue`, `titre_envoye`, `titre_recu_ouvert`, `titre_recu_action` {action} |
| Groupes | `groupes_vu`, `groupe_cree`, `groupe_rejoint`, `groupe_pour_le_groupe_vu`, `groupe_titre_ajoute`, `groupe_partant`, `groupe_quitte` |
| Couple | `invitation_partenaire_envoyee`, `invitation_ouverte`, `invitation_questionnaire_commence`, `invitation_questionnaire_termine`, `invitation_resultat_vu`, `invitation_garder_touche`, `couple_lie`, `couple_balayage_commence`, `couple_balayage_carte` {action}, `couple_balayage_termine`, `couple_match_vu`, `couple_match_regarde` |
| Cartes | `carte_creee` {modele, format}, `carte_partagee` {canal, modele}, `carte_lien_copie`, `compare_lien_ouvert` |
| Import | `import_commence` {source}, `import_fichier_choisi`, `import_fichier_refuse` {raison}, `import_progression`, `import_termine` {source, lus, reconnus, ajoutes}, `import_a_verifier_ouvert`, `import_annule` |

Aucune propriété ne contient de titre de film, de nom ni d'e-mail : seulement des nombres et des codes courts.

## 9. Passe « testeur » sur les maquettes (4 profils)

**Inès** (TikTok, iPhone, 2 minutes, reçoit « Compare-toi à moi »)
- Bloquant corrigé : Google s'affichait au moment de garder ses résultats dans le navigateur intégré. Le texte et la maquette ne montrent plus que e-mail et Apple, avec « Ouvrir dans le navigateur ».
- Gênant corrigé : « Devenir amis » demandait un compte vérifié avant même d'avoir vu un résultat. Ordre inversé : questionnaire, résultat, puis « Garder mes résultats », puis l'ami s'ajoute tout seul.
- Gênant corrigé : le questionnaire du lien montrait 8 écrans ; passé à 2 étapes (titres touchés, puis 3 duels), « Passer » toujours visible.

**Karim et Léa**
- Bloquant corrigé : le lien de couple reposait sur le code de partenaire, donc quiconque trouvait le message pouvait lire les titres de Karim. Remplacé par un jeton à usage unique.
- Bloquant corrigé : Léa voyait « Vérifie ton e-mail » avant son résultat et partait. Le résultat (X % de goûts communs) vient d'abord.
- Gênant corrigé : Karim ne savait pas si Léa avait reçu le lien. Ajout de la carte « Invitation envoyée » avec Renvoyer le lien.
- Gênant corrigé : « chacun balaie » faisait craindre que l'autre voie ses refus. La phrase « {prénom} ne voit jamais tes refus » est sur l'entrée et sur la première carte, et c'est vrai côté serveur.
- Gênant corrigé : si Léa balaie plus tard, Karim attend sans savoir. Ajout de « Prévenir {prénom} » et du point sur l'onglet.
- Gênant corrigé : une liaison remplaçait silencieusement un ancien partenaire. Confirmation « Changer pour… ? ».

**Marc** (52 ans, peu à l'aise)
- Bloquant corrigé : « ADN » et « goûts communs » n'étaient pas expliqués. Chaque chiffre a sa base écrite (« Calculé sur 31 titres que vous avez tous les deux notés ») et l'ADN commun est dit en phrase.
- Bloquant corrigé : taper un code à 8 signes est pénible. Le lien est le chemin principal, le code est en secours, sans signes ambigus (pas de O, 0, I, 1), en majuscules automatiques.
- Gênant corrigé : le fichier Netflix est hors de sa portée. Sortie visible dès l'écran d'import : « Pas de fichier ? Touche ce que tu as vu ».
- Gênant corrigé : un titre reçu d'un proche arrivait sans note. Il affiche « Tu lui mettrais 8,2 sur 10 » et le mot, donc il sait quoi faire.

**Sarah** (« a tout vu »)
- Bloquant corrigé : un import Letterboxd ou Trakt de 2 000 lignes durait trop sans retour. Compteur, aperçu du Pour toi à 100 titres, reprise après interruption, plafond de 1 500 titres.
- Gênant corrigé : les titres non reconnus disparaissaient. Liste « à vérifier » avec Choisir ou Passer.
- Gênant corrigé : « Pour le groupe » masquait presque tout dans un groupe de 6. Règle de la moitié et mention « {prénom} l'a déjà vu ».
- Gênant corrigé : la fiche ami n'expliquait pas pourquoi 74 %. Ajout de « Même avis sur 23 titres. Avis opposés sur 5. ».

**Reste mineur** (non bloquant) : le titre de l'écran Groupes et Amis est court et sans phrase d'aide (volontaire) ; l'aperçu de lien dans les messageries est fixe.

## 10. Points à signaler au directeur

1. **Défaut serveur existant** : `lier_partenaire` laisse un ancien partenaire lié à sens unique quand l'un des deux change de partenaire (et le code de 6 signes donne l'accès aux titres). Corriger avec la RPC d'invitation à usage unique.
2. **Chemins de menu** de Netflix, Letterboxd et Trakt : les noms de colonnes et de menus ne sont pas garantis (les sources trouvées divergent selon les années). Le lecteur est tolérant ; le test réel avec un vrai fichier reste à faire par Aubin ou un proche.
3. **Aperçu de lien** par personne : demanderait un serveur d'images ; hors lot.
4. **Export du compte** : doit inclure amis, groupes, balayages et titres envoyés ; suppression complète à étendre (RGPD).

## Décisions du directeur (12 décembre 2026)

1. **Social ouvert à tous tant que Flair+ n'est pas en vente.** Si `flairplus_actif` est éteint, un compte vérifié après le 100ᵉ garde l'accès : on ne bloque pas derrière un achat impossible. La fermeture ne se voit que quand Flair+ est allumé.
2. **Rejoindre est gratuit, créer et inviter demandent l'accès.** Un ami ou un groupe invité par quelqu'un qui a l'accès suffit à un compte vérifié ; sinon l'invitation ne ferait jamais boule de neige. Le couple reste gratuit pour toujours (promesse du lot 3).
3. **Ce que voit un ami** : ADN, archétype et titres adorés. Jamais Déjà vu, Pas pour moi, Ma liste. Les titres adorés se coupent d'un interrupteur.
4. **Lien et code d'ami séparés** du code de partenaire, et lien de couple à usage unique de 7 jours. Le lien est le chemin principal, le code reste en secours.
5. **Pas de notification poussée** dans ce lot (règle 6 et limite iPhone) : point sur l'onglet et rubrique dédiée.
6. **Cartes sans affiche ni image de film** : seulement du texte et les couleurs de l'ADN, pour éviter tout droit d'image. Un seul chiffre au plus, prénoms désactivés par défaut.
7. **« Pour le groupe »** : écarte un titre sous 6 sur 10 pour un membre ou rejeté ; jamais de nom donné ; le chiffre est la note la plus basse.
8. **Balayage par tour de 20**, seuil de 6,5 pour les deux, le partenaire ne voit que les « Envie » (garanti par le serveur).
9. **Imports** : Netflix donne Déjà vu seulement ; Letterboxd et Trakt donnent des notes en quatre mots ; jamais d'écrasement de l'existant ; les notes importées ne comptent pas dans « Flair a vu juste » ; ouvert même sans compte vérifié.
10. **Pas d'onglet ajouté** : Ensemble devient Couple, Amis, Groupes.
