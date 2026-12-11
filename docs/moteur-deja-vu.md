# Moteur : signal « Déjà vu » (lot 1, M2)

**Décision : w = 0.** Un titre Déjà vu n'apprend rien au modèle. Il n'est jamais compté comme une note (ni compteur, ni justesse, ni Valeur sûre, ni « ce que le modèle avait prévu »). Il reste exclu de Pour toi, de Noter et des rangées. Aucun des poids testés n'améliore la prédiction des autres titres. Tous la dégradent, et d'autant plus que le poids et le nombre de Déjà vu augmentent.

## Protocole
- Données : les 81 titres notés de `js/seed.js` (62 aimés).
- Un tirage : une part f des titres notés (20 %, 40 % ou 60 %) perd sa note et passe en `deja_vu`. Les autres titres notés sont prédits un par un par `evaluate()`, avec un modèle entraîné sans le titre prédit. Chaque Déjà vu entre dans la régression avec une pseudo-note égale à la moyenne de la personne (calculée sans le titre prédit) + 0,5, et un poids w. Il ne sert jamais de voisin et n'entre pas dans la moyenne.
- 500 tirages par part. Les quatre poids w ∈ {0 ; 0,1 ; 0,2 ; 0,3} sont comparés sur les mêmes tirages (comparaison appariée).
- Deux départs : la grille d'Aubin avec la régression seule (son réglage réel), et un départ neutre, comme pour un nouveau compte (questionnaire vide, mélange choisi parmi 1 ; 0,7 ; 0,5).
- Mesures : part de « aimé ou pas » juste (seuil 5,5), en « X fois sur 10 », et erreur moyenne en points sur 10.
- Contrôle : on a aussi essayé un bonus de 0 puis de 1 point à la place de 0,5 (200 tirages). Les conclusions ne changent pas.

## Résultats (grille d'Aubin ; « pire / mieux » = nombre de tirages où w fait moins bien ou mieux que w = 0)

| Part en Déjà vu | w = 0 | w = 0,1 | w = 0,2 | w = 0,3 |
|---|---|---|---|---|
| 20 % | 8,19 sur 10 ; 1,625 | 8,18 ; 1,625 (pire 99 / mieux 83) | 8,16 ; 1,627 (152 / 108) | 8,14 ; 1,630 (183 / 116) |
| 40 % | 8,12 sur 10 ; 1,630 | 8,08 ; 1,631 (172 / 93) | 8,02 ; 1,638 (246 / 104) | 7,98 ; 1,647 (278 / 96) |
| 60 % | 8,12 sur 10 ; 1,635 | 8,02 ; 1,638 (211 / 105) | 7,90 ; 1,657 (267 / 95) | 7,82 ; 1,676 (289 / 87) |

Départ neutre, avec 20 / 40 / 60 % de Déjà vu : à w = 0, le modèle a juste 8,29 / 8,22 / 8,09 fois sur 10. À w = 0,3, il tombe à 8,26 / 8,11 / 7,90. L'erreur moyenne augmente elle aussi à chaque palier de poids.

**Lecture.** Dans les titres d'une personne, tout a déjà été choisi et regardé. « Je l'ai regardé » ne dit donc rien sur « je l'ai aimé ». La pseudo-note tire le modèle vers la moyenne et efface les écarts que les vraies notes lui apprennent. Le code garde le mécanisme : la constante `DEJA_VU_POIDS` et l'option `dejaVuPoids` de `train()` et `evaluate()`, réservée à la mesure. Une nouvelle mesure pourra le réactiver, par exemple avec de vrais Déjà vu une fois l'import Netflix arrivé (lot 4).

Code : `app/src/engine/engine.ts` (`target`, `isRated`, `rowsOf`, `evaluate`). Tests : `app/tests/engine-deja-vu.test.ts`. Le fichier golden n'a pas changé.
