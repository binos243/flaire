# Parcours du lot 1 : la vraie version, en prévisualisation

Test du 11 décembre 2026 sur https://binos243.github.io/flaire/preview/ (visites marquées `?src=test`), mobile 390 × 844, Playwright (Chromium). Captures dans `/tmp/claude-0/s/564602802141/scratchpad/lot1-parcours/` (noms cités sans le dossier). Les 5 captures choisies pour Aubin sont en double résolution (`aubin-A1` à `aubin-A5`, plus `aubin-A3b-serie.png`).

Méthode identique à `parcours-depart.md` : un « geste » = un toucher ou une saisie ; temps d'un script avec de courtes pauses (un humain met 2 à 3 fois plus : ce sont des minimums). Inès joue dans un navigateur iPhone simulé de TikTok (agent utilisateur `musical_ly` / `BytedanceWebview`). Je n'ai lu le code que pour comprendre un comportement déjà constaté (bandeau d'installation, bande-annonce), jamais pour décider des gestes.

## 1. Résultat par profil, comparé au départ

| Profil | Mission réussie ? | Temps (script) | Gestes | Départ (lot 0) |
|---|---|---|---|---|
| Inès (TikTok, Netflix + Prime) | **Oui** | 47 s pour voir un titre « Valeur sûre » sur ses plateformes (compte et résultats gardés dès 16 s) ; bulle ouverte à 87 s avec 2 touchers inutiles de ma part | 11 pour le compte avec résultats gardés ; **15** pour voir le titre sûr sur ses abonnements ; 17 avec la bulle ouverte puis fermée (j'en ai fait 19 : 2 touchers superflus sur le filtre) | 14 ; 19 ; pas de bulle |
| Karim et Léa | **Oui** | Karim 22 s jusqu'au message d'invitation copié ; Léa 20 s jusqu'à la rangée « À regarder ensemble » | Karim **14**, Léa **14** (11 de compte + onglet Ensemble + code + « Lier nos comptes ») | Karim 24, Léa 27 |
| Marc (Canal+) | **Oui** | 34 s du premier écran à l'écran de récompense | 24 en tout : 11 pour le compte, 1 pour l'onglet Noter, 1 pour « Noter 10 titres de plus », 10 notes, 1 pour « Voir mes recommandations » | 14 + 14 = 28 ; 11 s pour les 10 notes seules |
| Sarah (« a tout vu ») | **Oui, avec réserve** | 6 titres vus écartés en 10 s, une série entière de 10 titres vus écartée en 17 s | **1 geste par titre** (carte ou Noter) au lieu de 2 ; 22 gestes pour écarter 16 titres après le compte (11 gestes) | « Non » : 2 gestes par titre, pas de fin |

Ce qui a changé pour eux, en clair :
- **Inès** : le chiffre unique (« 8,9 /10 ») remplace « Sûr à 95 % » à côté de « 73 % ». Une fois ses deux plateformes cochées, la rangée « Valeur sûre » ne contient plus que « Seul sur Mars » (Netflix), aucun titre hors abonnement (capture `ines-11-valeur-sure-abonnements.png`). La bulle s'ouvre en un toucher (`ines-12-bulle.png`). Reconnectée dans un autre navigateur (Safari simulé), elle retrouve ses résultats et ses plateformes (`ines-18-retrouve.png`). Le seul vrai détour reste de trouver ses plateformes tout en bas de Profil.
- **Karim et Léa** : plus de questionnaire en 3 étapes ni de 5 notes obligatoires pour Léa. Karim touche « Ensemble » puis « Inviter » : un code (ici FAC79B) et « Copier le message » (« Viens voir ce qu'on aimerait regarder à deux sur Flair. Mon code : … Adresse : … »). Léa fait 3 coups de cœur, crée son compte, ouvre Ensemble, saisit le code, et voit « TOI ET KARIM » avec « Le chiffre, c'est la note la plus basse des deux ». Karim voit « TOI ET LÉA » après rechargement. Un titre marqué Déjà vu par Léa disparaît de la rangée de Karim (après synchronisation, voir blocage 7).
- **Marc** : plus de bouton « Parfait » ni de « Terminer » grisé ; le bouton rose « Noter 10 titres de plus » est fixé en bas de l'onglet Noter (`marc-03b-noter.png`), toujours visible. Les 10 notes enchaînent (1 / 10 … 10 / 10) sans chercher quoi que ce soit, puis l'écran « Tes goûts ont bougé » (`marc-06-recompense.png`). Pour toi s'affiche tout de suite après, plein (plus d'écran « Aucune recommandation » après « Parfait »). Sur 41 cartes de Pour toi : 0 pourcentage, 0 carte à deux chiffres, plus d'étiquette « Pari ».
- **Sarah** : le bouton œil « Déjà vu » est sur chaque carte et dans Noter (4 boutons : note, Déjà vu, Pas vu, Envie de le voir). Une carte écartée est remplacée tout de suite. Les 16 titres écartés (6 cartes + une série de 10) ne reviennent ni dans Pour toi (vérifié avant et après rechargement), ni dans la série suivante de Noter. Il n'existe toujours aucun « j'ai tout vu » en bloc, et son premier Pour toi contient encore des titres qu'elle a vus (blocage 4).

### Bande-annonce et bandeau d'installation
- **Bande-annonce, titre français, navigateur en français** (Chromium) : le relais est appelé avec `language=fr&include_video_language=fr,en`, le lecteur intégré est `youtube-nocookie.com`, aucune légende de langue (version native). Cas « Seul sur Mars » (titre américain) : la version « Bande-annonce VF » est bien choisie parmi 3 bandes-annonces (`ines-16-trailer.png`). Le chargement de la vidéo elle-même n'a pas pu être vu : mon réseau de test refuse `youtube-nocookie.com` (ce n'est pas un défaut de l'appli). Non rejoué en réel : navigateur en anglais.
- **Dans TikTok**, la vidéo ne s'ouvre pas dans l'appli : « La vidéo ne peut pas s'ouvrir ici. Voir sur YouTube » (lien externe ; c'est voulu par le code, mais Inès quitte Flair).
- **Bandeau d'installation** : absent aux visites 1 et 2 (compteur du navigateur à 1 puis 2, aucune trace dans le texte ni sur la capture `ines-14-visite2.png`). À la 3e visite, il apparaît en bas, adapté à TikTok : « Ouvre Flair dans ton navigateur » avec « Copier le lien » (plus de « dans Safari, touche Partager ») et une croix (`ines-14-visite3.png`).
- **Pub** : aucune requête vers AdSense, Google Ads ou un gestionnaire de consentement sur tout le parcours, écran de récompense compris ; un emplacement vide (`nt-pub`) existe sur cet écran. Ni bannière ni consentement visibles : à contrôler quand la régie sera branchée.

## 2. Tableau des blocages restants

| Moment | Profil | Blocage | Gravité | Capture |
|---|---|---|---|---|
| Récompense après 10 notes | Marc | « Plus la barre est pleine, plus ce goût compte » : aucune barre n'est affichée (ni à 0 s ni à 3 s) ; le texte renvoie à rien. Le goût cité (« Un tueur présent », « Grand spectacle d'action ») est du jargon | gênant | `marc-06-recompense.png`, `aubin-A4-recompense.png` |
| Après « Créer mon compte » | Inès, Marc, Sarah | Pendant 3 à 5 s, Pour toi affiche « Aucune recommandation pour l'instant : tu as tout noté ou écarté », ce qui est faux ; les rangées arrivent ensuite | gênant | `ines-04-apres-creation.png` |
| Voir ses titres sur ses plateformes | Inès | Les plateformes sont toujours tout en bas de Profil (environ 5 écrans de défilement). Le lien « choisis-les dans ton profil » (message du filtre) ouvre Profil **en haut**, pas sur les plateformes | gênant | `ines-07-lien-profil.png`, `ines-08-plateformes.png` |
| Ouvrir la bulle Valeur sûre | Inès | La bulle dit « Flair est très confiant pour ce titre. On te donnera un chiffre quand on aura assez de titres vérifiés » : pas le « tu les as aimés X fois sur 10 » promis par le brief (repli prévu par le plan quand moins de 30 titres sont vérifiés, mais l'effet voulu n'est pas vu) | gênant | `ines-12-bulle.png`, `aubin-A2-bulle-valeur-sure.png` |
| Premier Pour toi | Sarah | Encore des titres déjà vus (Cruella, Imitation Game, Mademoiselle, Murder, Maid, Evil…) ; pas de « j'ai tout vu » en bloc ; les mêmes titres reviennent dans plusieurs rangées (54 cartes pour 19 titres distincts) | gênant | `sarah-01-pourtoi.png` |
| Inviter | Karim, Léa | Toujours pas de lien qui contient le code : le message copié donne l'adresse du site et un code de 6 signes. Léa doit d'abord passer par démo et compte (11 gestes) avant de pouvoir saisir le code | gênant | `karim-04-copie.png`, `lea-03-ensemble.png` |
| Profil | Inès, Sarah | Le mur de jargon est resté : « Ton ADN », « intervalle à 95 % », « Par trait » | gênant | `ines-07-lien-profil.png` |
| Recherche d'un titre connu | Sarah | « Severance » : 0 résultat puis bouton « Chercher sur TMDB » (jargon). Les titres marqués Déjà vu sont introuvables (« 0 résultat pour Cruella »), ce qui peut dérouter quelqu'un qui veut le noter | gênant | `sarah-08-severance.png`, `sarah-07-recherche-cruella.png` |
| Récompense | Marc | « Fiabilité de ton profil : 8 fois sur 10 » après seulement 13 notes : chiffre qui paraît trop beau | mineur | `marc-06-recompense.png` |
| Fiche d'un titre | Inès (TikTok) | La bande-annonce ne se lit pas dans le navigateur de TikTok : lien externe vers YouTube | mineur | `ines-16-trailer.png` |
| Ensemble | Karim, Léa | Le même titre n'a pas la même note chez les deux (« Seul sur Mars » 8,6 chez Léa, 8,7 chez Karim) alors que le chiffre annoncé est « la note la plus basse des deux » | mineur | `lea-04-lie.png`, `karim-05-ensemble-lie.png` |
| Ensemble | Karim | Un titre « Déjà vu » par Léa reste visible chez Karim jusqu'à une synchronisation (visible encore à la 1re vérification, disparu après rechargement 8 s plus tard) | mineur | `lea-05-deja-vu-ensemble.png` |
| Pour toi, au chargement | Inès | Bandeau d'état en jargon : « Je cherche de nouveaux titres pour toi sur TMDB… 34 / 37 » avec un « Annuler » de 5 s | mineur | `ines-05-pourtoi.png` (texte) |
| Série de Noter | Sarah | Le 4e « titre » lu par mon script était « Aucun autre choix » : à confirmer à l'œil (carte vide ou message ?) | mineur, à confirmer | non capturé |

Aucun blocage grave (bloquant) n'est resté sur les 4 missions.

## 3. Statut des blocages de départ (les 10 plus graves de `parcours-depart.md`)

| # | Blocage de départ | Statut | Détail |
|---|---|---|---|
| 1 | Sarah : titres déjà vus, pas de « j'ai tout vu » | **En partie** | Déjà vu = 1 geste, ne revient plus (Pour toi, Noter, recherche, après rechargement). Mais le premier Pour toi en contient encore et rien ne les écarte en bloc |
| 2 | Léa : tout le parcours (27 gestes) avant de se lier | **En partie levé** | 14 gestes, plus de questionnaire ni de 5 notes obligatoires ; il reste démo, compte, onglet Ensemble, code |
| 3 | Mot de passe oublié : « Demande à Aubin » | **Non retesté** | Hors du périmètre du lot 1 |
| 4 | Invitation : code tout en bas de Profil | **En partie levé** | Onglet Ensemble, bouton « Inviter », « Copier le message » ; toujours pas de lien |
| 5 | « Sûr à 95 % » à côté de « 73 % » | **Levé** | 41 cartes contrôlées : un seul chiffre, aucun pourcentage |
| 6 | Plateformes cachées en bas de Profil | **En partie** | La rangée Valeur sûre respecte les abonnements ; mais les plateformes sont toujours aussi loin et le lien du filtre n'y mène pas |
| 7 | Aucune phrase sur ce que fait Flair, note ronde inexpliquée | **Levé** | Accueil : « Flair te dit aussitôt ce que tu vas aimer, et pourquoi. Sans compte. » ; Pour toi : « Le chiffre sous chaque titre, c'est la note que Flair te voit lui mettre, sur 10 » ; « /10 » à côté de chaque note |
| 8 | Questionnaire en 3 étapes, « Terminer » grisé, « Affiner en 1 minute » | **Levé** | Accueil à 3 coups de cœur ; « Affiner ton profil : 10 titres » ouvre une série de 10 dans Noter ; plus de bouton grisé |
| 9 | Bandeau « Installer » faux dans TikTok, pris pour une pub | **Levé** | Absent aux visites 1 et 2 ; à la 3e, texte propre à TikTok |
| 10 | Recherche : « Chercher sur TMDB » | **Toujours là** | Même bouton, même jargon |

Autres blocages du tableau de départ : étiquette « Pari » levée ; « Parfait » et Pour toi vide après les 10 notes levés ; liste de 44 titres à noter levée ; doublons de titres entre rangées toujours là ; jargon du Profil toujours là ; touche Échap sur la fiche et perte des coups de cœur si on quitte vite : non retestés.

Blocages connus du brief (section 8) : « titres déjà vus dans le premier Pour toi » en partie ; « bandeau Installer pris pour une pub » levé ; « partenaire obligé de refaire tout le parcours » en partie levé ; « carte sponsorisée confondue » sans objet (aucune carte sponsorisée) ; « méfiance envers l'abonnement » hors lot 1 ; les autres restent sans objet comme au départ.

## 4. Critères d'acceptation du lot 1

| Critère | Résultat | Preuve |
|---|---|---|
| Une carte n'affiche qu'un chiffre | **Oui** | Pour toi de Marc : 41 cartes, 0 « % », 0 carte avec deux notes ; plus de « Pari » dans la page ; Ensemble : un seul chiffre par carte (`lea-04-lie.png`) |
| Valeur sûre : badge renommé, bulle au toucher | **En partie** | Badge « Valeur sûre » et bulle OK (`ines-12-bulle.png`) ; phrase « X fois sur 10 » absente, remplacée par le repli sans chiffre |
| Aucun titre hors abonnement dans Valeur sûre quand la personne a des abonnements | **Oui** | Inès avec Netflix et Prime : la rangée ne contient que « Seul sur Mars » (Netflix · Disney+) (`ines-11-valeur-sure-abonnements.png`). Sans abonnements, elle peut contenir des titres « Hors abonnement », ce qui est normal |
| Un utilisateur note 10 titres sans chercher le bouton | **Oui** | Marc : bouton rose fixe en bas de Noter, 1 toucher, puis 10 notes (`marc-03b-noter.png`, `marc-04-serie.png`) |
| Noter : compteur, fiabilité, quatre boutons, écran de récompense | **Oui, avec réserve** | « 3 notes », « Fiabilité de ton profil : 8 fois sur 10 », Adoré/Bien/Bof/Rejeté + Déjà vu/Pas vu/Envie de le voir ; récompense sans confettis mais barre absente (blocage 1) |
| Un titre marqué Déjà vu ne réapparaît nulle part | **Oui** | 16 titres écartés par Sarah : absents de Pour toi (avant et après rechargement), de la série suivante de Noter et de la recherche ; absent d'Ensemble côté partenaire après synchronisation. Ma liste non vérifiée |
| La bande-annonce d'un titre français s'ouvre en français | **Oui (demande et choix), lecture non vue** | Demande `language=fr`, lecteur `youtube-nocookie.com` pour un titre français ; version VF choisie pour un titre américain. Lecture bloquée par mon réseau, pas par l'appli |
| Ensemble : nouvel onglet, couple en premier | **Oui** | Barre à 5 onglets : Pour toi, Noter, Ensemble, Ma liste, Profil (`karim-02-ensemble.png`) |
| Bandeau d'installation retiré du premier écran, proposé à la 3e visite | **Oui** | Visites 1 et 2 sans bandeau, 3e avec (`ines-14-visite3.png`) |
| Aucune pub ne se charge avant le consentement | **Oui (rien ne se charge)** | Aucune requête de régie ni de consentement sur tout le parcours |

## 5. Comptes créés et supprimés

Tous créés par l'interface (mot de passe tiré au hasard), supprimés par Profil, « Supprimer définitivement mon compte », « SUPPRIMER ». Chaque suppression a été vérifiée ensuite : une connexion avec l'adresse répond « Aucun compte avec cette adresse ».

| Compte | Supprimé |
|---|---|
| ines.lot1.1797011655493@example.com | oui |
| karim.lot1.1797011854668@example.com | oui |
| lea.lot1.1797011886254@example.com | oui |
| marc.lot1.1797011970132@example.com | oui |
| sarah.lot1.1797012050563@example.com | oui |
| aubin.lot1.1797012189826@example.com (captures en double résolution) | oui |
| lea.lot1.1797012449776@example.com (test de la bande-annonce en Chromium) | oui |

Aucun compte d'Aubin touché, aucun autre fichier du dépôt modifié, aucun commit.
