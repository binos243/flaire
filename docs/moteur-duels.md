# Moteur : duels de l'accueil (lot 2, M1)

**Décision : option `priors` de `demo()` non branchée.** Les duels sont choisis et traduits (`app/src/engine/duels.ts`), mais la révélation garde le point de départ neutre. Sur les vraies notes, les duels font un peu mieux sur « aimé », et moins bien sur « adoré » et sur la note moyenne des 3 titres. Ce n'est pas un gain sans dégradation. Les réponses restent enregistrées dans `profil.questionnaire.reponses` et servent au modèle du compte, qui les lit déjà.

## Ce qui est codé
- `choisirDuels(model, pool, deja, opts)` : chaque ambiance (les 12 goûts du questionnaire d'origine) est illustrée par un titre court du catalogue (le plus net sur ce goût, connu, sans animation). Les ambiances sont classées par `infoGain(modèle de l'accueil, titre)`, comme pour la file Noter. On apparie la 1ʳᵉ avec la 2ᵉ, la 3ᵉ avec la 4ᵉ, et ainsi de suite. Une ambiance déjà montrée sort du classement. Il y a 3 à 5 duels : la moitié des ambiances encore incertaines (en pratique 5 avec quelques coups de cœur).
- `reponsesDuels` / `priorsDuels` : réponse a = +1/−1, réponse b = −1/+1, « Les deux » = +1/+1, « Aucun des deux » = −1/−1, bornés à ±2. « Je ne connais pas » (`passe`) ne change rien. Le résultat passe tel quel dans `priorsFromQuestionnaire` : aucun calcul nouveau.
- `demo(picks, pool, { priors })` : sans l'option, le calcul est identique à l'octet près (fichier golden inchangé, `git diff --exit-code` vide).

## Protocole
- **A, vraies notes** (81 titres de `js/seed.js`), 500 tirages. On tire au hasard la moitié des titres. Cette moitié fournit 3 coups de cœur (des titres adorés) et les réponses aux duels : préférence pour un goût = moyenne des titres de ce goût (niveau 2 ou plus) moins la moyenne. Si moins de 2 titres ont ce goût, la réponse est « je ne connais pas ». La révélation est faite sur l'autre moitié, avec ou sans priors, sur les mêmes tirages.
- **A2** : même chose, mais les réponses viennent de la grille de goûts d'Aubin.
- **B, profils simulés** sur les 429 titres du catalogue et de la bibliothèque (300 profils). Le goût de chaque profil est un poids aléatoire sur chacun des 13 traits, sur les genres et sur le format, plus une part propre à chaque titre. B est favorable par construction : le goût simulé est bâti sur les mêmes traits que le modèle.
- Les réponses sont simulées sans bruit, puis avec des erreurs humaines : bruit de 0,5 point et 15 % de « je ne connais pas », puis bruit de 1 point et 25 %.
- Réglage réel de la révélation : titres depuis 2010.

## Résultats : sur les 3 titres révélés, combien la personne aime (note ≥ 5,5) ou adore (≥ 7,75), en « X fois sur 10 », sans duels → avec duels

| Cas | Aimé | Adoré | Note moyenne | Tirages meilleurs / pires (adoré) |
|---|---|---|---|---|
| A, sans bruit | 9,3 → 9,5 | 8,6 → 8,2 | 8,74 → 8,68 | 93 / 137 |
| A, bruit 0,5 | 9,3 → 9,4 | 8,6 → 7,9 | 8,74 → 8,57 | 86 / 169 |
| A, bruit 1 | 9,3 → 9,2 | 8,6 → 7,8 | 8,74 → 8,50 | 70 / 174 |
| A2 (sa grille), sans bruit | 9,3 → 9,5 | 8,6 → 8,4 | 8,74 → 8,59 | 98 / 130 |
| A2 (sa grille), bruit 0,5 | 9,3 → 9,3 | 8,6 → 8,5 | 8,74 → 8,67 | 93 / 116 |
| B simulés, sans bruit | 8,8 → 9,9 | 4,8 → 7,9 | 7,55 → 8,74 | 202 / 16 |
| B simulés, bruit 1 | 8,8 → 9,7 | 4,8 → 6,8 | 7,55 → 8,33 | 161 / 35 |

Au hasard, on tomberait juste 8,0 fois sur 10 dans A et 7,0 fois sur 10 dans B. Contrôle, toutes époques : dans A, « aimé » ne bouge pas (9,7 → 9,7) et « adoré » baisse (7,4 → 7,2). Seule la grille d'Aubin avec bruit le fait monter (7,4 → 7,8). Le résultat est donc instable.

**Lecture.** Sur une vraie personne, un goût déclaré en ±1 tire la régression plus fort que 3 coups de cœur. Il remonte des titres « sans risque » au détriment des coups de cœur probables. Le gain de B ne vaut que pour un goût fait exactement comme le modèle. À remesurer quand de vrais duels et de vraies notes de nouveaux comptes existeront (lot 2 en famille). Pour brancher, il suffira de passer `priors: priorsDuels(reponses)` à `demo()`.

Code : `app/src/engine/duels.ts`, option `priors` de `demo()` dans `engine.ts`. Tests : `app/tests/engine-duels.test.ts`.
