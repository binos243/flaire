# Moteur : le « X % de goûts communs » est-il fiable ?

Agent `moteur`, 13 décembre 2026, branche `lot6`. Indicateur étudié : `prive.accord()` (migration `20261215090000_lot4_social.sql`), `pct = round(100 × (1 − écart moyen d'étoiles / 3))` sur les titres notés par les deux, arrondi à 5, montré dès 5 titres communs (`ami_fiche`, `gouts_communs`). Aucun calcul du moteur ni de `js/` n'a changé.

## Décision

**Rester discret.** Le pourcentage ne doit pas être mis en avant sur « Compare-toi à moi » ni « Nous deux ».
- Deux inconnus sans aucun lien de goût s'affichent déjà à **74 %** en moyenne ; deux quasi-jumeaux de goût à **83 %**. Toute l'échelle utile tient en 10 points, alors que le hasard des titres communs déplace le chiffre de 25 points.
- Avec 5 titres communs (seuil actuel), le chiffre change de 10 points ou plus **7 fois sur 10** si on prend 5 autres titres communs de la même paire.
- Entre un ami très proche et un ami sans lien de goût, l'appli affiche le proche plus haut **6 fois sur 10** à 5 communs, **7 fois sur 10** à 20, et n'atteint jamais 8 fois sur 10 (7,8 à 80 communs).
- Un ami aux goûts identiques mais plus sévère d'environ 0,7 étoile s'affiche à **73 %**, plus bas qu'un inconnu (76 %), alors que ses coups de cœur plaisent à l'autre **10 fois sur 10**.

### Seuil et formulation conseillés (pour `marketing` et `dev-back`)
- **Sous 20 titres communs** : aucun jugement. Montrer le fait : « 12 titres en commun ».
- **À partir de 20 titres communs et pct ≥ 85** : une phrase sans chiffre, « Vos goûts se ressemblent ». À 20 communs, ce palier regroupe des paires nettement plus proches que la moyenne (proximité vraie moyenne 0,49 à 0,58, contre 0,09 à 0,27 sous 80 %). Mais il laisse encore passer au moins 1 inconnu sur 10.
- **Ailleurs** : pas de phrase de proximité, et **jamais** de « peu de goûts communs » (un ami jumeau mais sévère tomberait dedans).
- **Pas de « X fois sur 10 »** pour ce lien : « quand il adore, tu aimes aussi 9 fois sur 10 » est vrai même pour un inconnu (8,6 fois sur 10), parce qu'on aime la plupart de ce qu'on choisit de regarder. Ce serait une promesse creuse.
- Suggestion non mesurée : remplacer le chiffre par du concret, comme les titres adorés par les deux.

Côté serveur, il suffit de changer le seuil (`>= 5` → `>= 20`) et ce que l'écran fait de `pct`. Un meilleur calcul (la corrélation des notes, voir §3) ne vaut la peine qu'avec de vraies paires pour le mesurer.

## Méthode

Script : `app/scripts/gouts-communs.mjs`. Lancement : `node app/scripts/gouts-communs.mjs` (environ 1 minute, graine fixe, résultat reproductible ; `biome check` vert).

- **Aucune donnée de compte.** Il n'existe hors ligne aucune paire réelle de personnes. Les paires sont donc simulées sur les 495 titres du catalogue de test (`js/catalog.js` : 13 traits et note TMDB).
- **Calage en lecture seule sur la base de départ** (`js/seed.js`, 81 notes) : la répartition des étoiles (1/2/3/4 = 5/19/20/57 % ; simulation 4/16/19/61 %) et la part de la note que les traits prédisent (corrélation 0,44 en validation un titre à la fois).
- **Note latente** = goût par les traits (part 0,26) + attrait commun du titre, porté en partie par la note TMDB (0,30) + goût personnel hors traits (0,20) + bruit de notation (0,24). Le goût de B ressemble à celui de A à hauteur de `rho` (0 : sans lien, 1 : identique). Paliers d'étoiles communs à tous, décalés par l'indulgence de chacun (écart-type des moyennes d'étoiles : 0,31).
- **Sélection** : chacun voit 200 titres, choisis parmi ceux qu'il pense aimer et ceux qui sont connus. Une paire a en médiane 103 titres communs.
- **Justesse croisée** : on calcule l'indicateur sur n titres communs, puis on juge les notes de B sur les **autres** titres communs. Cœur = quand B met 4, A met 3 ou 4. Gain = cœur moins la part de titres que A aime de toute façon.
- **Variantes** : attrait commun à 0,15 et 0,45. Les conclusions tiennent dans les deux cas.

## Résultats (scénario principal)

### 1. Stabilité selon le nombre de titres communs

| proximité vraie | n | % moyen | 8 paires sur 10 entre | 2 tirages de la même paire : écart ≥ 10 points |
|---|---|---|---|---|
| 0 (inconnus) | 5 | 74 % | 55 à 95 % | 6,7 fois sur 10 |
| 0 | 20 | 74 % | 60 à 85 % | 3,7 fois sur 10 |
| 0 | 40 | 74 % | 65 à 85 % | 2,5 fois sur 10 |
| 0,5 | 5 / 20 / 40 | 79 % | 60-95 / 65-90 / 70-90 % | 6,3 / 3,8 / 1,9 fois sur 10 |
| 0,9 (jumeaux) | 5 / 20 / 40 | 83 % | 65-100 / 70-95 / 75-90 % | 6,0 / 3,0 / 1,6 fois sur 10 |

### 2. Classer un ami proche (0,8) au-dessus d'un ami sans lien (0)

| n | 5 | 10 | 20 | 40 | 80 |
|---|---|---|---|---|---|
| plus haut | 6,1 | 6,3 | 7,2 | 7,4 | 7,8 fois sur 10 |
| à égalité | 1,5 | 1,4 | 1,3 | 1,4 | 1,3 |

Variantes : à 20 communs, 7,5 (attrait 0,15) et 6,0 (attrait 0,45) fois sur 10.

### 3. Lien avec la vraie proximité et la justesse croisée (Spearman, paires de proximité −0,3 à 1)

| n | % → proximité | corrélation des notes → proximité | % → cœur | % → gain | corrélation → gain | % sans indulgence → gain |
|---|---|---|---|---|---|---|
| 5 | 0,29 | 0,16 | 0,32 | 0,00 | 0,15 | 0,00 |
| 10 | 0,33 | 0,23 | 0,37 | −0,03 | 0,17 | −0,02 |
| 20 | 0,38 | 0,41 | 0,41 | −0,06 | 0,23 | −0,02 |
| 40 | 0,42 | 0,54 | 0,42 | −0,08 | 0,30 | −0,05 |

Le pourcentage suit le cœur, mais **pas le gain**. Il dit surtout « vous êtes deux à aimer presque tout ce que vous regardez », pas « l'avis de l'autre t'apprend quelque chose ». La corrélation des notes s'en sort mieux à partir de 20 communs, sans être forte. Retirer l'écart d'indulgence (« % centré ») ne règle rien.

À 20 communs, la valeur de chaque palier affiché :

| % affiché | proximité vraie moyenne | même avis (aimé / pas aimé) | cœur de B qui plaît à A | gain |
|---|---|---|---|---|
| < 65 | 0,09 | 5,9 fois sur 10 | 7,6 fois sur 10 | 5 points |
| 70-74 | 0,22 | 6,9 | 8,2 | 5 |
| 80-84 | 0,38 | 7,8 | 9,0 | 5 |
| 85-89 | 0,49 | 8,2 | 9,1 | 5 |
| 90-100 | 0,58 | 8,7 | 9,4 | 4 |

### 4. Un indulgent face à un sévère (goûts identiques, 20 communs)

| B par rapport à A | −1,2 étoile | −0,7 | −0,3 | 0 | +0,2 | +0,3 |
|---|---|---|---|---|---|---|
| % affiché | 60 % | 73 % | 83 % | 88 % | 89 % | 87 % |
| cœur de B qui plaît à A | 10 fois sur 10 | 9,9 | 9,8 | 9,6 | 9,4 | 9,1 |

Repère : inconnus de même indulgence, 76 %. L'effet est asymétrique. Un ami plus généreux n'est presque pas pénalisé, car les 4 étoiles sont déjà majoritaires. Un ami plus sévère s'effondre sous le niveau d'un inconnu.

## Limites
- Paires simulées : la forme du goût (traits, attrait commun, sélection) est une hypothèse. Le calage ne repose que sur une personne. La conclusion tient pour les trois parts d'attrait testées.
- À refaire sur de vraies paires quand il y aura au moins 30 paires d'amis ou de couples avec 20 titres communs ou plus (hors comptes `@example.com` et admin). Il faudra alors juger le même script sur des notes réelles.
- Le premier essai du script comparait les deux amis à deux « A » différents (erreur corrigée) : les chiffres ci-dessus viennent du second essai.
