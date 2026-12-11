# Lot 1 : test des maquettes par les 4 profils

Agent `testeur-parcours`, 11 décembre 2026. Les 8 maquettes de `docs/maquettes/lot1/` (16 états) ouvertes avec Playwright en 390 × 844 ; captures dans `/tmp/claude-0/s/564602802141/scratchpad/lot1-test-maquettes/`. Mesures : tailles des zones tactiles, contrastes, textes coupés, mots interdits (recherche de « soir », « 95 % », « Pari » : aucun). Contrastes : tous les textes mesurés dépassent 4,5:1 (gris `#a1a1aa` sur `#0e0e11`, environ 7:1) ; seul le texte « PUB 320 × 100 » (emplacement factice) est faible, sans importance. Aucun texte coupé visible sur les captures (les chiffres en police d'affichage dépassent de quelques pixels leur ligne dans la mesure, mais restent entiers à l'écran).

## Réponses aux questions de la mission

| Question | Réponse |
|---|---|
| Le chiffre se comprend-il ? | Oui, « 8,5 /10 » : Inès et Karim oui, Marc probable (dans la fiche, « Tu lui mettrais 8,5 sur 10 » lève le doute). Sur la carte seule, rien ne dit « ta note prédite » : à vérifier au test en famille. |
| Noter, Déjà vu, Valeur sûre en moins de 5 s ? | Noter : oui (onglet + gros bouton fixe). Déjà vu : oui (œil, mais 40 px). Valeur sûre : visible, mais ne se devine pas cliquable. |
| La bulle Valeur sûre se comprend-elle ? | Oui, phrase claire dans les 3 variantes. Seul accroc : on ne sait pas qu'on peut la toucher. |
| L'écran de récompense : que faire ? pub prise pour une reco ? | Deux boutons clairs, le principal est évident. La pub est étiquetée, grise, séparée, sans rapport visuel avec la carte « Nouveau pour toi » : pas de confusion. Le mot « ADN » est du jargon. |
| Karim et Léa se lient-ils ? | Oui : Karim touche Inviter (2 gestes), Léa voit « J'ai un code » sur le même écran. |
| Sarah écarte-t-elle vite ? | Oui : œil sur chaque carte, un geste. |
| Marc comprend-il l'écran de série ? | Presque : 4 mots de note clairs, mais « Déjà vu » et « Pas vu » se ressemblent. |

## Blocages

| Moment | Profil | Blocage | Gravité | Maquette | Correction proposée |
|---|---|---|---|---|---|
| Ouvre Pour toi, repère les titres | Inès | Les cartes n'indiquent pas la plateforme : impossible de voir d'un coup d'œil ce qui est sur Netflix ou Prime avant d'ouvrir la fiche. Elle avait 2 minutes. | gênant | pour-toi | Petit logo ou mot de la plateforme sur l'affiche (sans second chiffre ni badge, ce qui respecte la règle du lot) ; sinon l'assumer au lot 2 et le noter dans le brief. |
| Touche le badge « Valeur sûre » | Inès | Le badge ressemble à une étiquette, rien n'indique qu'on peut le toucher pour avoir l'explication ; 24 px de haut, donc zone tactile minuscule. | gênant | pour-toi, bulle-valeur-sure | Ajouter un petit « i » ou « ? » dans le badge ; agrandir la zone tactile à 44 px sans agrandir le dessin (marge invisible). |
| Lit les chiffres des cartes | Inès, Marc | Sur la carte, « 8,5 /10 » ne dit pas qui note : « ma note » ou « celle du public » ? Le « Tu lui mettrais » n'existe que sur la fiche. | gênant | pour-toi | Titre de rangée explicite (« Ta note prédite » sous « Tes meilleurs choix ») ou 1ʳᵉ carte avec libellé ; à confirmer au test en famille. |
| Touche l'œil « Déjà vu » | Sarah | Bouton de 40 × 40 px (sous 44 px), sur 3 cartes et sur Ensemble. | gênant | pour-toi, ensemble, bandeau-install | Passer à 44 × 44 (ou zone tactile de 44 px autour de l'icône de 40). |
| Touche l'œil dans Ensemble | Karim et Léa | « Déjà vu » sur une carte du couple : on ne sait pas si cela masque pour soi seul ou pour les deux (décision 4 : masqué si l'un des deux l'a vu). | mineur | ensemble | Message du toast d'annulation : « Masqué pour vous deux » ; ou ne pas mettre l'œil dans Ensemble. |
| Lit « Le chiffre, c'est la note la plus basse des deux » | Karim et Léa | Phrase juste mais en petit gris, sous le défilé ; on peut ne pas la voir. | mineur | ensemble | La mettre sous le titre de rangée, en plus clair. |
| Arrive sur Ensemble sans partenaire | Karim, Léa | Léa ne sait pas où trouver le code de Karim (pas de lien avec « Inviter » : où le code apparaît-il pour Karim ?). | gênant | ensemble | Après Inviter, montrer le code en grand avec « Copier » ; ajouter sous le champ « Il est dans le message de Karim ». |
| Tape son code | Léa | Champ « J'ai un code » et bouton « Lier nos comptes » : clairs, mais l'état d'erreur (code faux) n'est pas maquetté. | mineur | ensemble | Ajouter l'état d'erreur et l'état « partage natif absent » (Copier le message) à la maquette avant de coder. |
| Écran Noter, accueil | Marc | « 42 notes » + « fiable 6 fois sur 10 » : compris ; gros bouton en bas, trouvé en moins de 5 s. Rien de bloquant. | (aucun) | noter-accueil | Rien. |
| Série de 10, ligne Déjà vu / Pas vu / Envie | Marc | « Déjà vu » et « Pas vu » se confondent ; le sous-titre (« Vu, sans avis à donner ») est en 13 px gris, lu seulement après coup ; la rangée est en gris, moins visible que la note. | gênant | noter-serie | Passer les sous-titres à 14 px plus clairs ; ou renommer « Vu, sans avis » et « Pas vu » ; garder la rangée discrète mais avec texte blanc. |
| Série de 10, bandeau du bas | Marc | « Noté : Adoré. » apparaît alors que le titre affiché est le 3ᵉ : on ne sait pas si cela concerne ce titre ou le précédent. | mineur | noter-serie | « Nuit Blanche : Adoré » avec le titre précédent nommé, ou « Annuler la dernière note ». |
| Série de 10, absence de note prédite | Sarah | Aucun défaut : pas de chiffre, Déjà vu direct. | (aucun) | noter-serie | Rien. |
| Récompense : « Ton ADN a bougé » | Marc | « ADN » est du jargon ; la barre rouge/grise n'a pas d'échelle ni de légende ; « Tu aimes plus : les thrillers sombres » sans « qu'avant ». | gênant | recompense | « Tes goûts ont bougé » ; « Tu aimes un peu plus les thrillers sombres qu'avant ». |
| Récompense : choisir la suite | Marc | Deux boutons clairs, le principal est en couleur. | (aucun) | recompense | Rien. |
| Récompense : pub vs recommandation | Inès, Marc | Pas de confusion : « Publicité » étiqueté, bloc gris sans titre ni note, séparé de la carte « Nouveau pour toi ». | (aucun) | recompense | Rien. À re-vérifier avec une vraie pub colorée au lot de code. |
| Fenêtre de consentement | Marc | « Plus d'infos » est un lien de 77 × 19 px ; « Accepter » et « Refuser » sont à égalité (correct). | mineur | recompense | Zone tactile de 44 px sur « Plus d'infos ». |
| Fiche : trouver Envie / Déjà vu | Inès, Sarah | Deux boutons en bas, visibles, 52 px. Le « Déjà vu » ouvre-t-il la rangée de 4 mots ? Non maquetté. | mineur | fiche | Maquetter l'état « Et tu l'as… » après Déjà vu. |
| Fiche : bande-annonce | Inès | Bouton Lecture clair, la langue est dite en VO sous-titrée. Le lien « Voir sur YouTube » (lecteur bloqué dans TikTok) n'est pas maquetté, or c'est son cas. | gênant | fiche | Maquetter l'état « lecteur bloqué » avec le lien, puisque Inès est dans le navigateur de TikTok. |
| Fiche : « Où le voir » | Inès | Netflix et Prime en rouge et bleu : on les confond avec des boutons ; on ne voit pas si ses abonnements sont ceux listés. | mineur | fiche | Libellé « Disponible sur » et style d'étiquette, pas de bouton ; marquer « dans tes abonnements ». |
| Bandeau d'installation dans TikTok | Inès | Visite 3 seulement (donc pas à son arrivée) ; le texte « Ici, l'installation ne marche pas » est clair. Il ressemble à une carte de contenu, mais porte l'icône Flair et une croix : pas pris pour une pub. | mineur | bandeau-install | Rien d'obligatoire ; titre « Ouvre Flair dans ton navigateur » un peu long (2 lignes), correct. |
| Bandeau d'installation sur Android | Marc | « Installer » : clair, le bandeau est après la 1ʳᵉ rangée. | (aucun) | bandeau-install | Rien. |
| Garder ses résultats | Inès | Aucun écran du lot 1 ne le permet (prévu au lot 2). | hors lot | (aucune) | Déjà connu : lot 2. |

## Verdict

**On peut coder.** Aucun blocage bloquant : chaque profil termine sa mission sur les 8 maquettes. Les 8 points gênants (plateforme sur la carte, badge Valeur sûre qui ne se devine pas cliquable, libellé du chiffre, œil à 40 px, code du partenaire, Déjà vu / Pas vu, jargon « ADN », lecteur bloqué dans TikTok non maquetté) sont à corriger dans le code (textes et tailles) ; seul le dernier demande une maquette en plus, sans conséquence sur l'architecture. À vérifier au test en famille : le sens du chiffre sur une carte seule.
