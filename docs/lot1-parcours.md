# Lot 1 : parcours des écrans touchés

Agent `ux-parcours`, 11 décembre 2026. Sources : brief (lot 1, section 8), `parcours-depart.md`, `etude-taste.md`, `contrat-admin.md`. Les textes exacts sont pour `marketing` ; ici, la question, l'ordre et les gestes.

**Règles communes.** Un seul chiffre par carte, partout (Pour toi, Noter, Ensemble, Ma liste) : la note prédite, sans « % » ni étiquette « Pari ». Le seul badge permis sur une carte est « Valeur sûre ». Barre d'onglets : **Pour toi · Noter · Ensemble · Ma liste · Profil** ; Chercher devient une loupe en haut de chaque écran (6 onglets ne tiennent pas en 390 px). Événements : noms de la liste blanche ; ceux marqués ★ sont réservés et s'ouvrent au lot 1, ceux marqués ✚ sont à ajouter par `dev-back` (nom ou clé de propriété).

## Décisions du directeur (11 décembre 2026, Aubin a délégué les choix de goût ; réversibles)

1. **Barre d'onglets à 5** : Pour toi, Noter, Ensemble, Ma liste, Profil ; Chercher devient une loupe en haut de l'écran.
2. **Chiffre des cartes** : « 8,5 » en grand, suivi d'un petit « /10 » discret (l'échelle se comprend dès la première carte).
3. **Note prédite cachée pendant qu'on note** : oui (évite d'influencer la note, donc garde la mesure honnête).
4. **Ensemble** : un titre déjà vu par l'un des deux est masqué.
5. **Ton de l'écran de récompense** : sobre, avec une seule touche chaleureuse (le changement d'ADN animé), pas de confettis.

## 1. Les écrans

### A. Cartes de Pour toi : « Lequel de ces titres vais-je aimer ? »
- **Hiérarchie** : affiche, puis la note prédite en gros (« 8,5 »), puis le badge Valeur sûre s'il y a lieu. Un petit bouton Déjà vu (œil) en coin, toujours au même endroit. Rien d'autre.
- **Actions** : toucher la carte → fiche ; Déjà vu → la carte s'efface, un autre titre la remplace, bandeau « Annuler » 5 s avec « Le noter ? » en option ; lien « Affiner ton profil » → lance une série de 10 dans Noter (plus le questionnaire).
- **Échecs** : réseau lent → cartes grises à la bonne taille avec titre et note en texte avant l'affiche ; Déjà vu sans réseau → appliqué tout de suite à l'écran, envoyé au retour du réseau ; plus assez de titres après beaucoup de Déjà vu → la rangée s'élargit (époque, genres) plutôt que se vider.
- **Critère** : chaque carte a exactement 1 chiffre (test Playwright sur toutes les rangées) ; 4 personnes sur 5 du test en famille disent ce que veut dire le chiffre. Mesure : `fiche_ouverte` (origine `pour_toi`), `deja_vu`★ (origine `pour_toi`).

### B. Badge Valeur sûre : « Puis-je lui faire confiance ? »
- **Hiérarchie** : au toucher, une feuille en bas d'écran (pas de nouvelle page) : la phrase « Les titres avec ce badge, tu les as aimés X fois sur 10 », puis sa base en petit (« sur tes 14 titres vérifiés », ou « chez les testeurs de Flair, sur 120 titres » tant que la personne a moins de 10 prédictions vérifiées). Bouton « Compris ».
- **Échecs** : chiffre global pas encore fiable (sous 30 titres) → phrase sans chiffre « Flair est très confiant pour ce titre » et pas de « X fois sur 10 » inventé ; personne avec abonnements → la rangée Valeur sûre ne contient jamais un titre hors abonnement ; pas assez de titres pour la remplir → rangée plus courte, jamais comblée par un titre hors abonnement.
- **Critère** : 0 titre hors abonnement dans la rangée (contrôle SQL du vérificateur) ; part des personnes qui ouvrent l'explication au moins une fois. Mesure : `explication_ouverte`✚ (`quoi: valeur_sure`) ; fiabilité suivie dans `admin_moteur().valeur_sure`.

### C. Noter, accueil de l'onglet : « Où en est mon profil ? »
- **Hiérarchie** : compteur en gros (« 42 notes »), jauge de fiabilité du profil en mots (« fiable 6 fois sur 10 »), puis le **bouton fixe en bas**, au-dessus de la barre d'onglets, toujours visible : « Noter 10 titres de plus ». C'est l'action principale, la seule en couleur pleine.
- **Échecs** : moins de 10 titres à proposer (Sarah) → la série est plus courte et le dit (« 6 titres de plus ») ; réseau lent → le bouton marche tout de suite, les 10 titres sont préchargés (texte d'abord, affiches ensuite).
- **Critère** : un utilisateur de test touche le bouton dans les 5 s après l'ouverture de l'onglet, sans défiler (Playwright, et Marc au test en famille). Mesure : première `note` (origine `noter`) après l'ouverture de l'onglet.

### D. Noter, une série de 10 : « L'ai-je vu, et qu'en ai-je pensé ? »
- **Hiérarchie** : un titre à la fois, plein écran : affiche, titre français, année, format. Progression « 3 / 10 » en haut. **Pas de note prédite affichée** (elle influencerait la réponse). En dessous, les quatre boutons :
  1. **la note** : une rangée de 4 mots (échelle actuelle Adoré, Bien, Bof, Rejeté), les plus gros ;
  2. **Déjà vu** (vu, sans avis à donner), **Pas vu**, **Envie de le voir** : une rangée de 3, plus discrète.
  Chaque toucher passe au titre suivant ; « Retour » en haut pour corriger le précédent.
- **Échecs** : départ en cours de série → les réponses données sont gardées, la série reprend où elle s'était arrêtée ; réseau coupé → réponses gardées sur l'appareil puis envoyées ; aucune pub sur cet écran, jamais.
- **Critère** : 10 titres traités en moins de 60 s par un utilisateur de test ; part des séries commencées et finies ≥ 60 %. Mesure : `note` (origine `noter`), `deja_vu`★, `envie` (origine `noter`), `serie_notee`★ (✚ `notes`, `deja_vu`, `pas_vu`, `envie` : compteurs de la série). Pas vu n'a pas d'événement propre : il est compté dans `serie_notee`.

### E. Écran de récompense : « Qu'est-ce que mes 10 réponses ont changé ? »
- **Hiérarchie** : « Ton ADN a bougé » et le trait qui a le plus changé, en une ligne ; la jauge de fiabilité avant → après ; un titre nouvellement recommandé avec sa note. Puis deux boutons : **« Noter 10 titres de plus »** (principal) et « Voir mes recommandations ». Tout en bas, séparée par un espace et marquée « Publicité » : **la seule bannière pub de l'appli**, jamais en plein écran.
- **Consentement** : la CMP n'apparaît qu'ici, la première fois qu'une pub devrait s'afficher (jamais à la première visite d'Inès, jamais pendant une série). Sans réponse, aucune pub ne se charge. « Choix publicitaires » reste modifiable dans Profil.
- **Échecs** : consentement refusé → pas de pub personnalisée (pub limitée si la régie la permet, sinon rien), l'emplacement se replie sans trou, la question ne revient pas ; `pub_active` éteint ou pub qui ne charge pas → même repli, les boutons ne bougent pas ; navigateur intégré qui oublie le stockage → la CMP peut revenir, rien de plus ; série de moins de 10 (Sarah) → même écran.
- **Critère** : `pub_sans_consentement` = 0 (`admin_controle`) ; toute `pub_affichee`★ porte ✚ `ecran: recompense` ; ≥ 40 % des écrans de récompense suivis d'une nouvelle série. Mesure : `serie_notee`★, `pub_consentement`★ (✚ `choix: accepte|refuse`), `pub_affichee`★.

### F. Déjà vu, partout : « Comment ne plus jamais revoir ce titre ? »
Même icône et même mot sur les cartes, la fiche et Noter. Effet : statut `deja_vu`, exclu à vie de Pour toi, Noter et Ensemble, jamais compté comme une note. Sur une carte : un toucher, « Annuler » 5 s. Sur la fiche : un toucher, puis la rangée de 4 mots proposée en option (« Et tu l'as… », ignorable). Dans Noter : un bouton parmi les quatre.
- **Échecs** : toucher par erreur → « Annuler » ; voulu défaire plus tard → Ma liste, section « Déjà vus », retirer.
- **Critère** : un titre marqué Déjà vu ne réapparaît nulle part (test du vérificateur, plus contrôle ✚ « déjà vu encore proposé » = 0) ; Sarah écarte 10 titres en 10 gestes (20 aujourd'hui). Mesure : `deja_vu`★ (`origine`), `admin_usage().deja_vu`.

### G. Fiche d'un titre : « Ce titre est-il pour moi ? »
- **Hiérarchie** : en haut, l'image de la bande-annonce avec un bouton Lecture ; puis « Tu lui mettrais 8,5 sur 10 », la raison en une ligne et le badge Valeur sûre ; puis où le voir. Barre d'actions : **Envie de le voir** (principale), **Déjà vu**. Résumé et détails ensuite.
- **Bande-annonce** : le lecteur `youtube-nocookie.com` ne se charge qu'au toucher (rien avant), langue du navigateur, sinon VO sous-titrée, sinon anglais ; la langue est dite si ce n'est pas celle de la personne (« en anglais »).
- **Échecs** : pas de bande-annonce → l'affiche prend la place, aucun bouton gris ; vidéo interdite d'intégration ou lecteur bloqué dans TikTok → lien « Voir sur YouTube » ; réseau lent → note, raison et boutons s'affichent avant l'image. La fiche se ferme par la croix, le geste retour et la touche Échap.
- **Critère** : la bande-annonce d'un titre français s'ouvre en français (test) ; part des fiches avec bande-annonce, suivie. Mesure : `fiche_ouverte`, `bande_annonce`★ (✚ `langue: fr|vo|en`), `envie` et `deja_vu`★ (origine `fiche`).

### H. Ensemble : « Qu'est-ce qu'on regarde à deux ? »
- **Hiérarchie, couple lié** : « Toi et Léa » en titre, puis la rangée « À regarder ensemble » (un chiffre par carte : la note la plus basse des deux ; badge Valeur sûre si sûr pour les deux), puis rien d'autre au lot 1 (amis et groupes : lot 4).
- **Pas de partenaire** : une seule carte « Regarder à deux » : bouton **Inviter** (partage natif avec le code et l'adresse de Flair) et champ « J'ai un code ». Le code quitte le bas de Profil.
- **Échecs** : partage natif absent (navigateur intégré) → « Copier le message » ; code faux → message sur place, champ gardé ; moins de 5 titres communs → la rangée l'explique et propose « Noter 10 titres de plus ».
- **Critère** : depuis l'onglet, l'invitation part en 2 gestes ; le couple est le premier bloc visible sans défiler. Mesure : `partenaire_lie`, `invitation_envoyee`★, `fiche_ouverte` (origine `ensemble`).

### I. Bandeau d'installation : « Puis-je garder Flair sur mon téléphone ? »
- **Moment** : jamais aux visites 1 et 2 ; à la 3ᵉ visite, une carte dans Pour toi **après la première rangée** (jamais en tête, jamais sur l'écran de récompense à côté de la pub), avec l'icône Flair ; ou quand la personne active les alertes. Un refus la cache pour 30 jours.
- **Échecs** : navigateur intégré (TikTok, Instagram) → pas d'instruction Safari : « Ouvre Flair dans Safari pour l'installer » avec « Copier le lien » ; navigateur sans installation possible → pas de bandeau.
- **Critère** : 0 bandeau aux visites 1 et 2 ni avec instructions Safari dans un navigateur intégré (test) ; part des personnes à 3 visites qui installent. Mesure : `visite` (`installee`), `installation`.

## 2. Les 4 profils sur ces écrans

| Profil | Parcours lot 1 | Ce qui reste dur |
|---|---|---|
| **Inès** (TikTok, Netflix + Prime) | Pour toi sans bandeau d'installation ; voit « Valeur sûre » sur un titre Netflix, touche : « 8 fois sur 10 chez les testeurs » ; fiche, bande-annonce en français, Envie. Aucune pub ni CMP pendant sa visite. | Régler ses plateformes (bas de Profil) et garder ses résultats : lot 2. |
| **Karim et Léa** | Karim : Ensemble → Inviter → partage (2 gestes). Léa : « J'ai un code » dans Ensemble ; tous deux voient « À regarder ensemble » en premier. | Léa refait encore tout le parcours avant de saisir le code : lots 2 et 4. |
| **Marc** (Canal+) | Noter → gros bouton fixe → 10 titres un par un, 4 boutons clairs, « 3 / 10 » → récompense, CMP une fois, bannière discrète. Fiche : « Tu lui mettrais 8,5 sur 10 ». | La phrase « à quoi sert Flair » à l'arrivée : lot 2. |
| **Sarah** (a tout vu) | Pour toi : Déjà vu en 1 geste par carte, remplacée aussitôt, à vie. Noter : séries où Déjà vu est un bouton direct. | Pas encore de « tout vu » en bloc : import de l'historique, lot 4. |

## 3. Blocages de `parcours-depart.md` levés par le lot 1

| Blocage | Statut au lot 1 |
|---|---|
| « Sûr à 95 % » à côté de « 73 % » (n° 5) | **Levé** : un chiffre, badge Valeur sûre expliqué |
| Titres déjà vus dans Pour toi (n° 1, Sarah) | **En partie** : 1 geste au lieu de 2, exclusion à vie ; le bloc attend l'import (lot 4) |
| Bandeau « Installer » faux dans TikTok, pris pour une pub (n° 9) | **Levé** |
| Étiquette « Pari » non expliquée | **Levé** : retirée des cartes |
| « Affiner en 1 minute » relance le questionnaire | **Levé** : lance une série de 10 |
| Code caché en bas de Profil (n° 4) | **En partie** : dans Ensemble avec partage ; lien d'invitation au lot 4 |
| Note ronde non expliquée (n° 7) | **En partie** : « sur 10 » dans la fiche ; phrase d'accueil au lot 2 |
| Échap ne ferme pas la fiche | **Levé** |
| Liste de 44 titres sans fin visible, « Terminer » grisé (n° 8) | **En partie** : Noter se fait par séries de 10 ; le questionnaire reste au lot 2 |
| Non levés | Léa refait tout (n° 2), mot de passe oublié (n° 3), plateformes cachées (n° 6), « Chercher sur TMDB » (n° 10), jargon du Profil, doublons entre rangées, Pour toi vide après le questionnaire, départ avant 10 s : lots 2 et 3 |
