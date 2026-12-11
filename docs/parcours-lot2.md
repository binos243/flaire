# Parcours lot 2 sur la vraie version

Agent `testeur-parcours`, 11 décembre 2026. Version : `npm run build` + `vite preview` (port 4173), vrai serveur. Mobile 390 × 844, Chromium. Un geste = un toucher ou une saisie ; temps de script avec courtes pauses (un humain met 2 à 3 fois plus). Captures : `docs/captures/lot2/`. Aucun fichier de code modifié.

## 1. Résultat par profil

| Profil | Mission réussie ? | Temps (script) | Gestes | Lot 1 |
|---|---|---|---|---|
| Inès (TikTok iPhone simulé, lien `?titre=tv-66732&src=tiktok-test`, Netflix + Prime) | **Oui** : 3 titres avec note prédite, résultats gardés dans Safari par le code de reprise (mêmes 3 titres) | 10 s jusqu'à la révélation ; 21 s avec la reprise et l'e-mail | **12** jusqu'à la révélation, 13 avec « Copier le lien » (reprise ailleurs), 16 avec l'e-mail | 11 (compte gardé), 15 (titre sûr) |
| Karim et Léa | **Oui** (deux comptes confirmés) : « TOI ET KARIM » / « TOI ET LEA » des deux côtés ; **Non pour un compte anonyme** (voir B2) | Karim 16 s, Léa 18 s | Karim **15**, Léa **16** (dont 8 pour créer le compte par l'ancien formulaire) | 14 et 14 |
| Marc (Canal+) | **En partie** : première note donnée, mais ses 3 titres sont « Hors abonnement » (B4) | 19 s | **18** (12 jusqu'à la révélation) | 24 |
| Sarah (« a tout vu ») | **En partie** : 18 cœurs, 5 « Aucun des deux » ; révélation faite, mais 3 « Déjà vu » d'affilée sur 3 titres (B6) | 13 s | **31** (28 jusqu'à la révélation) | 22 après le compte |

Détail : Inès arrive avec « Tu viens pour Stranger Things ? On part de là. », le titre déjà en cœur, sans carte Google, avec « Ouvre dans ton navigateur ». Le lien copié (`?src=test&reprise=…`) ouvert dans un contexte Safari neuf affiche « Te revoilà » et les mêmes 3 titres. Karim : Inviter donne un code, Léa le saisit, la liaison marche. Compte anonyme : refus clair côté serveur, mais mal dit (B2). Marc : la visite guidée mène à Noter et la bulle disparaît à la première note (conforme).

## 2. Blocages

| # | Moment | Profil | Blocage | Gravité | Capture |
|---|---|---|---|---|---|
| B1 | Révélation, carte « Garde tes résultats » | Karim, Léa | Une personne déjà connectée par e-mail (compte créé par l'ancien formulaire) revoit « Garde tes résultats / Continuer par e-mail ». Il faut aussi passer par « Voir toutes » pour atteindre la barre d'onglets (pas de barre sur la révélation) | gênant | `lea-03-revelation.png`, `lea-04-ensemble.png` |
| B2 | Ensemble, « Lier nos comptes » avec un compte anonyme | Léa (sans compte) | Refus bien appliqué par le serveur, mais le message est « Cette personne doit d'abord vérifier son e-mail. » (sans code valide aussi : bon ou faux code, même phrase), alors que c'est elle qui n'a pas de compte. Aucun bandeau ni bouton pour créer son compte depuis cet écran (le bandeau ne couvre que l'e-mail non confirmé) : impasse | **bloquant** pour ce cas | `lea-anonyme-02-refus.png`, `lea-anonyme-03-refus-vrai-code.png` |
| B3 | Envoi du lien par e-mail | Inès | Écran « Ça n’a pas marché. Réessaie. » (cause connue : serveur d'e-mail) ; on n'atteint pas « Regarde tes e-mails ». Le message ne dit pas quoi faire d'autre | gênant (limite connue, à revoir à la mise en ligne) | `ines-13-verifie-boite.png` |
| B4 | Révélation après avoir coché Canal+ | Marc | Les 3 titres sont « Hors abonnement » (Netflix) ; la phrase de profil dit encore « Dis-nous tes abonnements pour affiner » alors qu'il vient de le faire (même phrase pour Inès avec Netflix + Prime) | gênant (grave pour Marc : sa mission est de trouver sur son abonnement) | `marc-06-revelation.png`, `ines-08-revelation.png` |
| B5 | Phrase de profil | Inès | « Tu fuis la comédie » mais « Young Sheldon » (comédie) arrive en 2ᵉ position | gênant | `ines-08-revelation.png` |
| B6 | Révélation | Sarah | Les 3 premiers titres sont déjà vus ou sans intérêt après 18 cœurs : 3 « Déjà vu » consécutifs, tout est remplacé (Mon petit renne, Projet Dernière Chance…). Moyenne non mesurée (un seul passage) | gênant | `sarah-05-revelation.png`, `sarah-06-apres-deja-vu.png` |
| B7 | Lien de reprise | Inès | La source du lien d'origine (`tiktok-test`) devient `src=test` dans le lien copié | mineur | `ines-10-lien-copie.png` |
| B8 | Recherche dans la grille | Sarah | Le titre « Touche ce que tu adores » passe sous la jauge collée quand la recherche est active ; 20 cœurs impossibles sans recherche (18 affiches seulement) | mineur | `sarah-03-recherche.png` |
| B9 | Création du compte | Karim, Léa | 8 gestes avec l'ancien formulaire (mot de passe + confirmation) alors que le nouveau parcours est « e-mail seul » | mineur (lot 1) | `karim-02b-inscription.png` |

## 3. Les 4 critères du lot 2

- [x] **Parcours complet en moins de 2 minutes** : 10 à 13 s de script jusqu'à la révélation, 21 s avec la reprise (même en multipliant par 3).
- [x] **Aucune donnée perdue entre navigateurs via le code de reprise** : Safari neuf retrouve les 3 mêmes titres, `reprise=` retiré de l'adresse. Non testé : lien d'e-mail réel (e-mail non reçu).
- [x] **Pas de Google dans un navigateur intégré** : 0 occurrence de « Google » dans TikTok iPhone simulé ; « Ouvre dans ton navigateur » en tête. Apple et Google sont cachés exprès partout.
- [~] **Compte non vérifié refusé à la liaison** : refus constaté pour un compte anonyme, mais message trompeur et sans issue (B2). Non vérifié sur un e-mail non confirmé réel.

## 4. Comptes créés et supprimés

Tous `@example.com` ou anonymes, supprimés (`supprimerCompte` et fonction `compte`), sauf :

- **NON SUPPRIMÉ** : `lea.lot2.1797017563654@example.com` (compte confirmé d'office, créé par mon premier essai de script qui a échoué avant la suppression ; mot de passe aléatoire perdu, identifiant `auth.users` non lu). À supprimer côté serveur par le directeur.

Serveur local arrêté.
