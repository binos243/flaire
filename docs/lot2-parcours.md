# Lot 2 : parcours du premier contact

Agent `ux-parcours`, 11 décembre 2026. Sources : brief (lot 2, sections 3 et 8), `parcours-lot1.md`, `parcours-depart.md`, `etude-taste.md`, `lot1-parcours.md`, `contrat-admin.md`. Textes exacts : `marketing`. But : de l'arrivée à 3 recommandations en moins de 2 minutes, sans compte demandé. Événements : existants en clair, ★ réservés, ✚ à ajouter (nom ou propriété).

**Règles communes.** Le compte anonyme Supabase est créé au **premier toucher** (premier coup de cœur), en tâche de fond ; s'il échoue, tout est gardé sur l'appareil et renvoyé dès qu'il réussit. Chaque réponse est enregistrée **au toucher** (appareil + serveur) : quitter, recharger ou revenir ne fait jamais repartir à zéro. Aucun écran ne dit « TMDB ». ✚ **Mesure** : la population du contrat exclut les comptes anonymes ; les indicateurs du premier contact doivent compter par `appareil` (✚ fonction `population_premier_contact()`, mêmes exclusions sinon).

## Décisions du directeur (11 décembre 2026, choix de goût délégués par Aubin ; réversibles)

1. **Duels** : deux ambiances en mots, chacune avec un titre en petit (on n'a pas besoin de connaître les titres) ; « Je ne connais pas » est distinct d'« Aucun des deux ».
2. **Grille** : deux états par affiche, « J'adore » puis « Vu, sans plus » au deuxième toucher (un troisième annule) ; « Vu, sans plus » devient Déjà vu, ce qui retire d'emblée les titres déjà vus du premier Pour toi.
3. **Ordre des boutons de compte** : Apple en premier sur iPhone, Google en premier ailleurs, e-mail en troisième ; dans un navigateur intégré, pas de Google.
4. **« Plus tard »** est visible sur la carte de compte, sans défiler : le compte n'est jamais imposé.
5. **Visite guidée** : 3 bulles (Pour toi, Noter, Valeur sûre) ; Ensemble est présenté par le bandeau de vérification de l'e-mail.
6. **Mesure du premier contact** : `population_premier_contact()` par appareil et les nouveaux événements proposés sont retenus ; le code de reprise de 30 minutes est retenu sous réserve de la revue `securite` ; les interrupteurs `connexion_google` et `connexion_apple` cachent les boutons tant que les comptes d'Aubin ne sont pas prêts.

## 1. Les écrans

### A. Arrivée : « Qu'est-ce que c'est, et c'est pour moi ? »
- **Trois entrées, un seul écran** (l'accueil B) : directe ; **lien de vidéo** `?src=tt-v12&titre=tv-1396` (`titre` = type + identifiant TMDB, pas un texte) ; **Google** (pages du lot 5, même format, `src=google`). Une phrase de promesse et le bloc des coups de cœur sont visibles sans défiler.
- **Lien de vidéo** : le titre est déjà en coup de cœur, en tête de grille, marqué (« Tu viens pour lui ») ; jauge déjà entamée.
- **Échecs** : `titre` inconnu ou faux → ignoré en silence, accueil normal, source gardée ; `src` mal formé → `ref` déduit du référent ; personne déjà connue sur l'appareil → Pour toi directement, et le titre du lien est proposé en coup de cœur par une carte (jamais de questionnaire refait).
- **Critère** : titre du lien visible et compté en moins de 2 s sur 4G simulée ; 100 % des visites venues d'un lien ont leur source. **Mesure** : `visite` (`ref`, ✚ `titre_lien`, ✚ `integre`: tiktok|instagram|facebook|autre|non).

### B. Accueil questionnaire, une page : « Quels sont mes goûts ? »
Une seule page qui se déplie dans l'ordre ; en haut, collée, la **jauge « Justesse de ton profil »** ; en bas, collé, le bouton « Voir mes recommandations », actif dès 3 coups de cœur (avant : « Encore 2 coups de cœur »).
1. **Coups de cœur** : grille de titres connus et récents (toutes plateformes), **titre français sous chaque affiche**, toucher = cœur, sans limite. **Recherche visible** au-dessus de la grille, résultats en direct (aucun bouton « Chercher sur… »).
2. **Dès 3 cœurs**, apparaissent dessous : époque (Récent, Depuis 2010, Depuis 2000, Tout), format (Films, Séries, Les deux), **plateformes** (logos, plusieurs choix, « Aucune »). Les plateformes sont réglées ici : plus besoin du bas de Profil.
3. **3 à 5 « ceci ou cela »** choisis par le moteur selon ce qui manque (principe de `queue`) : deux propositions, puis **« Les deux »** et **« Aucun des deux »**, même taille. Chaque réponse fait monter la jauge.
4. **« Qu'est-ce qui t'a déçu récemment ? »** : un champ de recherche, facultatif, « Passer ».
- **Échecs** : recherche sans résultat → orthographe tolérée, puis « Pas trouvé ? Essaie le titre original » ; affiches lentes → titres en texte d'abord ; le bouton est touché avant les blocs 2 à 4 → on passe à la révélation (ils sont facultatifs, la jauge le dit) ; départ et retour → même page, mêmes réponses, défilée là où on en était (fin du « questionnaire qui revient à l'étape 1 ») ; compte anonyme refusé (limite, réseau) → aucun message, renvoi plus tard.
- **Critère** : médiane de l'arrivée à la révélation < 90 s (Playwright < 2 min avec pauses humaines) ; ≥ 70 % de `demo_debut` suivis de `demo_resultats` ; 0 retour à une page vide après rechargement (test). **Mesure** : `demo_debut`, ✚ `compte_anonyme`, ✚ `coup_de_coeur` (`origine`, ✚ `lien` bool), ✚ `recherche` (`origine: questionnaire`, ✚ `n_resultats`), ✚ `reponse_accueil` (✚ `bloc`: epoque|format|plateformes|duel|decu, ✚ `choix`: a|b|deux|aucun|passe).

### C. La révélation : « Flair m'a-t-il compris ? »
- **Hiérarchie** : la phrase de profil (une ligne, sans jargon) ; 3 grandes cartes : affiche, titre français, « Tu lui mettrais 8,5 sur 10 », raison en une ligne, logo de plateforme ; sous chacune, **Déjà vu** (remplacée aussitôt par une autre) et Envie. Puis la carte « Garde tes résultats » (D) ; puis « Voir toutes mes recommandations ».
- **Calcul sur l'appareil** (le moteur tourne côté client) : la révélation ne dépend pas du serveur, donc jamais d'écran « Aucune recommandation ».
- **Échecs** : moins de 3 titres sur ses plateformes → on complète hors abonnement, marqué ; coups de cœur, déçus et Déjà vu exclus d'office ; beaucoup de cœurs (≥ 15, Sarah) → le moteur favorise des titres moins connus (✚ à mesurer par `moteur`, aucun calcul changé sans validation croisée) ; Pour toi ensuite : cartes grises à la bonne taille tant que le serveur charge, **jamais** « tu as tout noté » avant une réponse vraiment vide (fin du faux « Aucune recommandation »).
- **Critère** : < 1 Déjà vu par révélation en moyenne (Sarah comprise : < 1,5) ; révélation affichée < 1 s après le bouton. **Mesure** : `demo_resultats` (`n_coups`, ✚ `duree_s`), `deja_vu`★ (`origine: demo`), `envie` (`origine: demo`), `questionnaire_fini`.

### D. Garde tes résultats : « Comment ne pas perdre tout ça ? »
- **Hiérarchie** : une carte sous les 3 titres, pas une fenêtre qui bloque : **Apple**, **Google**, **e-mail** (adresse seule, sans mot de passe). L'e-mail contient un lien **et** un code à 6 chiffres. « Plus tard » en petit : on continue en anonyme, la carte revient discrètement dans Profil.
- **Navigateur intégré** (TikTok, Instagram, Facebook, détectés par l'agent utilisateur) : **pas de Google** ; en tête, « Ouvrir dans ton navigateur » (Android : ouvre Chrome ; iPhone : « Copier le lien » + « touche ··· puis Ouvrir dans le navigateur »), puis e-mail, puis Apple. Le lien ouvert ailleurs porte un code de reprise (✚ réponses seules, sans identité, usage unique, 30 min) : l'autre navigateur retrouve la révélation sans rien refaire.
- **Lien d'e-mail ouvert dans un autre navigateur** : toutes les réponses sont envoyées au serveur **avant** l'envoi de l'e-mail ; le lien confirme le compte et ouvre la même personne là où il est ouvert ; le premier navigateur le voit au retour au premier plan. Code saisi dans le même navigateur = même résultat.
- **Échecs** : e-mail déjà connu → « On t'a envoyé un lien de connexion » (aucune fuite d'existence), les réponses anonymes se fusionnent au compte ; e-mail non reçu → « Renvoyer » après 30 s, « Changer d'adresse » ; Google ou Apple annulé → retour sur la carte, rien perdu ; Google/Apple pas encore prêts → bouton absent (interrupteurs ✚ `connexion_google`, `connexion_apple`).
- **Critère** : ≥ 40 % des révélations suivies d'un compte gardé ; 0 réponse perdue entre accueil, e-mail ouvert ailleurs et compte (test Playwright à deux navigateurs) ; 0 bouton Google dans un navigateur intégré simulé. **Mesure** : `inscription_ouverte`, `inscription` (`methode`: apple|google|email), ✚ `ouvrir_navigateur`, ✚ `reprise`, ✚ `email_verifie` (✚ `meme_navigateur` bool).

### E. Bandeau « Vérifie ton e-mail » : « Pourquoi Ensemble m'est fermé ? »
- **Où** : en haut d'Ensemble (et une fois dans Pour toi), seulement pour un e-mail non confirmé. Google et Apple comptent comme vérifiés. Actions : « Renvoyer », « Changer d'adresse ».
- **Échecs** : partenaire qui tente de lier un compte non vérifié → refus côté serveur, message clair des deux côtés ; lien expiré → « Renvoyer un lien ».
- **Critère** : test serveur : lier un partenaire ou ajouter un ami sans vérification est refusé ; ≥ 60 % de vérification sous 24 h. **Mesure** : ✚ `bandeau_verification` (✚ `action`: vu|renvoyer), ✚ `email_verifie`.

### F. Visite guidée : « Que puis-je faire ici ? »
- **4 bulles au plus**, à la première entrée dans Pour toi : 1. le chiffre (« la note que tu lui mettrais ») ; 2. Déjà vu ; 3. **Noter** : pointe l'onglet et **reste ouverte jusqu'au premier titre noté** (sans bloquer le reste de l'écran) ; 4. Ensemble. **Passer** visible sur chaque bulle ; « Revoir la visite » dans Profil.
- **Échecs** : écran trop petit ou clavier ouvert → bulle repositionnée, jamais sur le bouton visé ; rechargement → reprend à la bulle en cours, jamais de recommencement après Passer.
- **Critère** : ≥ 50 % de premier `note` dans la première visite ; < 30 % de Passer à la bulle 1. **Mesure** : ✚ `visite_guidee` (✚ `etape` 1-4, ✚ `action`: vue|passee|finie|relancee), `note` (`origine: noter`).

## 2. Les 4 profils

| Profil | Parcours | Ce qui reste dur |
|---|---|---|
| **Inès** (TikTok, iPhone) | Lien de la vidéo → le titre est déjà en cœur → 2 cœurs → Netflix, Prime → 3 duels → révélation (~70 s) → pas de Google : « Ouvrir dans ton navigateur » (Safari reprend tout) ou e-mail, lien ouvert dans Mail/Safari sans perte. | Copier le lien sous iPhone reste 2 gestes de plus ; bande-annonce hors TikTok (lot 1). |
| **Karim et Léa** | Léa : accueil complet (plus de démo séparée), compte e-mail ; bandeau « Vérifie ton e-mail » dans Ensemble → lien → code de Karim. | Lien d'invitation qui saute l'accueil : lot 4. |
| **Marc** (Canal+) | Promesse en haut, affiches avec titre français, gros bouton collé ; Canal+ coché ; révélation ; Apple ou e-mail ; bulle Noter jusqu'à sa 1ʳᵉ note. | Comprendre les duels abstraits : à vérifier en famille. |
| **Sarah** (a tout vu) | 20 cœurs avec la recherche ; duels « Aucun des deux » ; révélation de titres moins connus, Déjà vu en 1 geste remplacé aussitôt. | Écarter en bloc : import du lot 4. |

## 3. Décisions de goût à trancher (une question)
1. **Duels** : deux titres-exemples, ou deux ambiances en mots avec un titre en petit (mieux pour qui ne connaît pas les titres) ? Faut-il un « Je ne connais pas » distinct d'« Aucun des deux » ?
2. **Grille** : un seul état (cœur) ou deux (cœur / « vu, sans plus ») pour réduire les déjà-vus de Sarah ?
3. **Ordre des boutons de compte** hors navigateur intégré : Apple, Google, e-mail (proposé) ou e-mail d'abord ?
4. **« Plus tard »** visible sur la carte de compte (proposé) ou seulement après défilement ?
5. **Visite guidée** : 4 bulles ou 3 (sans Ensemble) ?

## Décisions du directeur à l'intégration (11 décembre, visite guidée et bandeau)

- Sur l'écran Noter, la bulle de la visite se place en haut : en bas, elle cachait le bouton « Noter 10 titres de plus ».
- « Suivant » sur la bulle Noter ouvre l'écran Noter ; la bulle ne se ferme qu'à la première note.
- La bulle Valeur sûre attend qu'un badge « Valeur sûre » soit affiché ; sinon elle reste cachée.
- Refus de liaison sans le prénom du partenaire : « Cette personne doit d'abord vérifier son e-mail. » ou « Vérifie ton e-mail pour rejoindre ton ou ta partenaire. » Le prénom viendra avec les amis (lot 4).
- Dans Ensemble, le bandeau et la phrase d'aide suffisent ; le bloc d'invitation n'est pas grisé. La carte grisée « Choisir à deux » passe au lot 4.
- Dans Pour toi, un seul bandeau, sous le titre.

## 4. Ce qu'Aubin crée lui-même, et quand

**Livrable sans aucun compte** : accueil complet, compte anonyme, révélation, détection des navigateurs intégrés et reprise, e-mail sans mot de passe **en test** (le SMTP par défaut de Supabase n'envoie qu'à l'équipe, quelques messages par heure), bandeau, visite guidée, refus serveur sans vérification. Google et Apple restent cachés par leurs interrupteurs.

| Ordre | Quoi | Pourquoi, quand |
|---|---|---|
| 1 | **Activer la connexion anonyme** dans Supabase (Auth) ; idéalement un **captcha Cloudflare Turnstile** (compte Cloudflare) | Avant le code de l'accueil (début du lot) ; le captcha limite les faux comptes |
| 2 | **Nom de domaine** (déjà prévu, section 10) | Avant 3 et 6 : expéditeur des e-mails, domaines Apple et Apple Pay |
| 3 | **Service d'e-mail** (Resend ou Brevo), domaine vérifié (SPF, DKIM), réglé dans Supabase (SMTP) | Avant d'ouvrir l'e-mail aux vrais visiteurs |
| 4 | **Google Cloud** : projet, écran de consentement (nom, logo, page de confidentialité), identifiant client Web avec l'adresse de retour Supabase ; il colle le secret dans Supabase lui-même | Avant d'allumer `connexion_google` ; passer l'écran « en production » |
| 5 | **Apple Developer** (99 $/an, vérification d'identité de quelques jours) : Services ID, clé de connexion ; secret à renouveler **tous les 6 mois** | À lancer dès le début du lot (délai) ; avant `connexion_apple` |
| 6 | **Stripe** en mode test (Checkout, Apple Pay sur le domaine, webhook) | Pour « Paiement prêt » du lot 2 ; activation réelle (identité, IBAN) seulement avant la vente au lot 3 |
