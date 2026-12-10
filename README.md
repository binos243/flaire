# Flair web

Flair recommande des films et des séries à partir de tes propres notes, dans l'esprit de Taste.io. Les données viennent de TMDB : vraies affiches, résumés en français, disponibilités en France fournies par JustWatch.

L'appli s'ouvre dans Chrome et s'installe sur l'écran d'accueil (menu ⋮ puis « Ajouter à l'écran d'accueil »).

**Comptes.** Chacun crée son compte avec le code d'invitation qu'Aubin lui donne. Un questionnaire de deux minutes à la première connexion construit son profil : format préféré, abonnements, ce qui lui fait aimer un titre, et une quarantaine de titres connus à noter. Les notes sont synchronisées entre appareils. Deux comptes peuvent se lier (Profil, puis Couple) pour une rangée « À regarder ensemble ». La clé TMDB reste sur le serveur (Supabase) : personne n'a de jeton à coller.

**Ce que vaut le modèle.** Il a été testé en validation croisée stricte : chaque titre est prédit sans connaître sa note, et l'ADN des titres a été étiqueté par Claude à l'aveugle, sans voir tes notes.

| Mesure | Flair | Sans modèle |
|---|---|---|
| **Quand Flair est sûr à 95 %** (48 % des titres) | **97 % de bonnes réponses** | – |
| Aimé ou pas, sur tous les titres | 83 % | 77 % |
| Erreur moyenne sur la note /10 | 1,6 | 2,0 |
| Adorés parmi les 10 titres classés en tête | 8 sur 10 | 5,7 sur 10 |

Pistes testées puis écartées, avec leurs chiffres :
- l'ADN déduit des seuls mots-clés TMDB (80 %) ;
- Claude qui devine directement ta note (80 %) ;
- la note publique TMDB (77 %, elle ne prédit rien chez toi) ;
- la similarité par mots-clés (78 %).

Pour les titres proposés, l'ADN vient d'un **catalogue de 495 titres étiquetés par Claude**, tirés des recommandations TMDB autour de tes favoris. Hors catalogue, l'ADN est déduit des mots-clés et Flair ne se dit jamais « sûr ». Il ne se dit pas « sûr » non plus hors de son domaine de validité : animation, titre moins bien reçu que tout ce que tu as vu, titre trop peu connu.

*Ce produit utilise l'API TMDB mais n'est ni approuvé ni certifié par TMDB. Disponibilités : JustWatch.*

---

# Flair : recommandations de films et séries, entraînées sur tes notes

Flair est une appli personnelle dans l'esprit de Taste.io : des affiches, une note prévue sur chaque titre, une file pour noter. Elle va plus loin que Taste.io sur trois points :

- elle apprend ce qui te fait aimer un titre, et pas seulement ce que des inconnus aux goûts proches ont aimé ;
- elle dit pourquoi elle recommande un titre et à quel point elle en est sûre ;
- elle fait le lien entre les plateformes au lieu de pousser celle qui l'héberge.

## Ce qui ne va pas avec les recommandations d'aujourd'hui

Netflix, Prime Video et les autres optimisent le temps passé sur leur catalogue, pas ta satisfaction sur l'ensemble des plateformes. Quatre défauts reviennent, documentés dans la littérature :

1. **Biais de popularité.** Le Top 10 et les « tendances » écrasent la longue traîne.
2. **Le genre comme proxy.** « Thriller » mélange Dark (10) et Fast Five (1). Ton profil montre que le genre ne prédit rien chez toi ; seule la mécanique compte.
3. **Les signaux négatifs sont mal utilisés.** Un « pas pour moi » ou un abandon pèse moins qu'un clic.
4. **Le cloisonnement par plateforme.** Aucune ne recommande ce qui est chez la concurrente.

## Comment Flair fonctionne

Le schéma suit celui des grands systèmes (génération de candidats puis classement, Covington et al., YouTube 2016), adapté à un seul utilisateur et une centaine de notes.

1. **Candidats.** Claude propose des titres réels à partir de ton profil, selon un dosage fixé :
   - 60 % de titres sur tes moteurs ;
   - 20 % de comédie chaleureuse ;
   - 20 % de paris ;
   - au moins un tiers de titres peu connus.

   Chaque titre reçoit un **ADN de 13 traits** notés de 0 à 3 (énigme, ruse, emprise, comédie chaleureuse, surnaturel adolescent, action, satire, procédural, lenteur, énigme dévoilée tôt, rythme, enquête réaliste, fin bouclée). Claude étalonne ce marquage sur 8 de tes titres.
2. **Modèle personnel.** Le modèle principal est une régression bayésienne :
   - son prior reprend la grille de ton rapport du 9 décembre (action et satire très négatives, rythme et emprise positifs) ;
   - elle est mise à jour par chacune de tes notes ;
   - elle s'accompagne d'un modèle « voisins proches » sur l'ADN.

   Le mélange des deux est choisi automatiquement par validation leave-one-out sur tes notes.
3. **Règles de ta grille.**
   - Plafond à 8 pour les enquêtes réalistes à retournement.
   - Mise à l'écart des pièges (action, satire, procédural, lenteur, énigme dévoilée), sauf si le modèle est très confiant.
   - La note des critiques n'entre jamais en compte.
4. **Re-classement.**
   - Diversité MMR (Carbonell et Goldstein, 1998) : pas cinq clones de Dark d'affilée.
   - Rangées thématiques à la Netflix.
   - Un titre sur cinq est un **pari** choisi par échantillonnage de Thompson : un titre incertain mais prometteur, pour que le modèle apprenne au lieu de t'enfermer.
5. **Apprentissage actif.** La file « Noter » montre d'abord les titres connus dont ta note apprendrait le plus au modèle, ceux où son incertitude est la plus grande. Taste.io montre simplement des titres populaires.
6. **Raisons.** Quand tu notes, des pastilles comme « trop long », « génial retournement » ou « fin ratée » corrigent l'ADN du titre. Le modèle apprend de ce que tu dis, pas seulement du chiffre.

## Ce que le modèle vaut aujourd'hui

Validation honnête sur tes 81 notes : chaque titre est prédit par un modèle entraîné sans lui.

| | Flair | Sans modèle (toujours « aimé ») |
|---|---|---|
| Aimé ou pas (bien ou mieux) | **91 %** | 77 % |
| Erreur moyenne sur la note /10 | **0,97** | 2,02 |
| Écart moyen de classe (rejeté, bof, bien, adoré) | **0,27** | 0,85 |

Ces chiffres sont optimistes : l'ADN des 81 titres a été étiqueté en connaissant tes notes, comme dans le rapport.

Le vrai test, c'est l'écran « Prévisions contre réalité ». Pour chaque titre que tu notes, Flair a figé sa prévision avant ta note, et il compare les deux.

## Le lien entre plateformes

- Tu coches tes abonnements.
- Le filtre « Sur mes plateformes » garde seulement ce que tu peux regarder ce soir.
- **Abonnement du mois** te dit quelle plateforme prendre ce mois-ci pour le plus de titres faits pour toi, avec les heures de visionnage. C'est utile quand on fait tourner les abonnements.
- Chaque fiche donne un lien JustWatch France pour vérifier la disponibilité du jour.

## Limites connues

- Une page d'appli Claude ne peut pas appeler d'API externe, ni afficher d'image venue d'ailleurs. TMDB (affiches, disponibilité en direct) n'est donc pas branché. Les affiches sont générées à partir de l'ADN du titre. Les plateformes viennent de la connaissance de Claude et sont marquées « à vérifier », sauf les productions originales.
- La connaissance de Claude s'arrête vers mi-2026 : les sorties des derniers mois peuvent manquer.
- Pas de données sur la fantasy, l'animation ou le documentaire. Le modèle le dira par une confiance faible.

## Évolution possible : TMDB en direct

Avec une clé TMDB gratuite, une tâche planifiée Claude Code pourrait enrichir la base chaque semaine : disponibilités JustWatch par pays, mots-clés, nouveautés. Le schéma existe déjà dans Bobine pour les plateformes.

## Sources

- Netflix Tech Blog : *Foundation Model for Personalized Recommendation* (2025), *Artwork Personalization at Netflix*, *Learning a Personalized Homepage*.
- Steck, *Calibrated Recommendations*, RecSys 2018.
- Covington, Adams, Sargin, *Deep Neural Networks for YouTube Recommendations*, RecSys 2016.
- Linden, Smith, York, *Amazon.com Recommendations: Item-to-Item Collaborative Filtering*, 2003.
- Carbonell, Goldstein, *The Use of MMR, Diversity-Based Reranking*, SIGIR 1998.
- Projets open source comparés : Watcharr, Yamtrack, Ryot, MediaTracker, Movary, Reiverr, SuggestArr. Aucun ne modélise le goût d'une seule personne avec explication et incertitude.
