# Lot 5 : le trafic. Parcours, textes et gabarit

Ton : tutoiement, « X fois sur 10 », aucun jargon. Les X ci-dessous existent dans `app/src/legacy/catalog.js` (clés vérifiées par recherche dans le fichier ; la sélection exacte des 8 titres de chaque page est calculée au build, je n'ai pas pu lancer node).

## 1. Parcours

**Profil** : Léa, 29 ans, vient de finir une série et cherche « séries comme Black Mirror » sur Google, ou le demande à une IA qui cite la page.

| Étape | Écran | Action | Critère mesurable |
|---|---|---|---|
| 1 | Résultat Google ou réponse d'IA | Clique sur le lien | Page `/{slug}/` en HTML complet, LCP < 2,5 s en 4G |
| 2 | Page : titre + intro | Lit 2 phrases : elle comprend que la liste est classée par ressemblance | Le H1 est visible sans défiler |
| 3 | Cartes (8 max) | Lit les « pourquoi », voit la plateforme | Défilement jusqu'à la 3e carte pour 50 % des visiteurs |
| 4 | Bouton « Dis-moi ce que tu aimerais voir » | Clique (en haut et après les cartes) | Clic sur le bouton pour 8 % des visiteurs |
| 5 | Accueil de l'appli, `?src=seo-<slug>&titre=<media>-<idTMDB>` | Voit le titre vedette déjà en coup de cœur (déjà coché) | 100 % des arrivées avec `titre` valide montrent le coup de cœur ; `src` enregistré au premier événement |
| 6 | Accueil | Note 2 titres de plus | 40 % passent le questionnaire |

**Échecs et parades**
- Titre inconnu (`titre` absent, mal formé ou hors catalogue) : l'accueil s'ouvre normalement, sans erreur ; événement `seo_titre_inconnu`. Le titre inconnu est cherché sur TMDB, sinon ignoré.
- JavaScript coupé ou robot : la page est du HTML pur (cartes, FAQ, lien) ; le bouton est un simple lien `<a>`. Rien ne dépend d'un script.
- Navigateur intégré (TikTok, Instagram) : le lien est relatif et complet, sans cookie requis ; `src` et `titre` passent dans l'URL.
- Réseau lent : affiches en `loading="lazy"` avec largeur et hauteur fixes (pas de saut de page), texte d'abord.
- Page ouverte depuis l'e-mail dans une autre appli : même lien, aucune connexion demandée pour arriver.
- Titre déjà vu par le visiteur : il l'ajoute à « Déjà vu » dans l'accueil (lot 1) ; le coup de cœur est alors retiré sans message d'erreur.

## 2. Gabarit d'une page (390 px, thème sombre)

Fond #0e0e12, texte #f2f2f5, accent #ff4f5e. Titres Big Shoulders Display (H1 32 px, gras), texte Manrope 16 px.

1. **En-tête** (56 px) : logo Flair à gauche, lien « Comment ça marche » à droite.
2. **H1** + **intro** (2 phrases).
3. **Bouton principal** pleine largeur, 52 px, rouge #ff4f5e : « Dis-moi ce que tu aimerais voir ». Sous-texte : « 2 minutes, sans compte. »
4. **Cartes** (une colonne) : affiche 96 × 144, titre, année, type (série ou film), plateformes, note du public (`vote`), phrase « pourquoi ». Pas de bouton par carte.
5. **Bouton principal** répété.
6. **Bannière pub** : un seul emplacement, après la 4e carte, hauteur fixe 100 px, largeur 100 %, `position: static` (jamais collant), étiquette « Publicité » en 11 px au-dessus, aucun script de régie dans la page tant qu'Aubin n'a pas son compte.
7. **FAQ** : 2 questions, repliables, avec données structurées FAQPage. Les cartes sont décrites en ItemList.
8. **Pied** : « Les affiches et les données viennent de TMDB. Flair n'est ni approuvé ni certifié par TMDB. » + « Comment ça marche » + « Mentions légales ».

Lien du bouton : `/?src=seo-<slug>&titre=<media>-<idTMDB>` (`media` = `tv` ou `movie`).

**Phrase « pourquoi » (calculée, jamais inventée)** : on prend les traits que X et la carte ont tous deux à 2 ou plus parmi `eni, ruse, emp, com, ado, ryt, real` (2 au plus), avec les mêmes mots que l'appli :
- eni : « une énigme au centre » ; ruse : « un personnage qui gagne par la ruse » ; emp : « une emprise qui se resserre » ; com : « une comédie chaleureuse » ; ado : « du surnaturel adolescent » ; ryt : « un retournement par épisode » ; real : « une enquête à retournement » ; à défaut `fin` : « une histoire bouclée ».
- Forme : « Comme {X} : {phrase1} et {phrase2}. Public : {vote}/10, sur {plateforme}. »
- Sans trait commun : « Même univers que {X} ({genre commun}). Public : {vote}/10, sur {plateforme}. »
- Pas de plateforme connue : « Disponibilité à vérifier dans l'appli. »

**Règle de sélection « comme X »** : candidats = catalogue sans X, même type que la page (série ou film) ; score = nombre de traits (parmi les 13) dont l'écart avec X est ≤ 1, + 1 par genre commun ; tri décroissant, puis `vote` décroissant ; garder les 8 premiers, `votes` ≥ 300 ; au plus 5 titres de la même plateforme. Vedette = X (lien du bouton).

## 3. Les 14 pages

Gabarit commun des méta : « < 155 signes ». Pour les pages « comme X », vedette = X.

### Séries comme X (8)

| # | Slug | X (clé) | H1 |
|---|---|---|---|
| 1 | series-comme-black-mirror | Black Mirror (tv:42009) | Séries comme Black Mirror : 8 à voir ensuite |
| 2 | series-comme-mr-robot | Mr. Robot (tv:62560) | Séries comme Mr. Robot : 8 à voir ensuite |
| 3 | series-comme-hannibal | Hannibal (tv:40008) | Séries comme Hannibal : 8 à voir ensuite |
| 4 | series-comme-slow-horses | Slow Horses (tv:95480) | Séries comme Slow Horses : 8 à voir ensuite |
| 5 | series-comme-the-boys | The Boys (tv:76479) | Séries comme The Boys : 8 à voir ensuite |
| 6 | series-comme-the-leftovers | The Leftovers (tv:54344) | Séries comme The Leftovers : 8 à voir ensuite |
| 7 | series-comme-the-night-manager | The Night Manager (tv:61859) | Séries comme The Night Manager : 8 à voir ensuite |
| 8 | series-comme-adolescence | Adolescence (tv:249042) | Séries comme Adolescence : 8 à voir ensuite |

Méta (gabarit) : « Tu as aimé {X} ? Voici 8 séries qui lui ressemblent, avec la raison pour chacune et où les regarder. »
Intro (gabarit) : « Tu as fini {X} et tu veux la même sensation. Chaque série ci-dessous est choisie parce qu'elle lui ressemble vraiment, et on te dit pourquoi. »
FAQ 1 : « Quelle série ressemble le plus à {X} ? » Réponse : « {titre n°1}, car {phrase pourquoi n°1}. »
FAQ 2 : « Où regarder ces séries ? » Réponse : « Chaque carte indique la plateforme. Flair te dit où voir chaque titre, toutes plateformes confondues. »

### Films comme X (3)

| # | Slug | X (clé) | H1 |
|---|---|---|---|
| 9 | films-comme-seven | Seven (movie:807) | Films comme Seven : 8 thrillers à voir ensuite |
| 10 | films-comme-interstellar | Interstellar (movie:157336) | Films comme Interstellar : 8 à voir ensuite |
| 11 | films-comme-dune | Dune (movie:438631) | Films comme Dune : 8 à voir ensuite |

Méta : « Tu as aimé {X} ? Voici 8 films qui lui ressemblent, avec la raison pour chacun et où les voir. »
Intro : « {X} t'a laissé sur ta faim. Voici des films qui jouent dans la même cour, avec la raison de chaque choix. »
FAQ 1 : « Quel film ressemble le plus à {X} ? » → « {titre n°1}, car {pourquoi n°1}. »
FAQ 2 : « Ces films sont-ils récents ? » → « Chaque carte donne l'année. Flair privilégie les titres que tu peux voir maintenant. »

### Pages thématiques (3)

| # | Slug | H1 | Sélection (8 max) | Vedette |
|---|---|---|---|---|
| 12 | quoi-regarder-en-couple | Quoi regarder en couple : 8 idées qui plaisent à deux | Genres 35, 10749, 12, 14 ou 18, sans 27 (horreur) ; `vote` ≥ 7,5 ; `votes` ≥ 1000 ; tri par `vote` ; 4 films et 4 séries au plus | 1re carte |
| 13 | series-courtes-histoire-bouclee | Séries qui se finissent vraiment : 8 histoires bouclées | `fin` ≥ 2 et `lent` = 0 ; type série ; tri par `vote` | 1re carte |
| 14 | quoi-regarder-ce-soir-sans-prise-de-tete | Quoi regarder ce soir sans prise de tête : 8 valeurs sûres | `com` ≥ 1 ou genre 35 ; `lent` = 0 ; `vote` ≥ 7 ; `votes` ≥ 1000 ; tri par `vote` | 1re carte |

**12** : méta « Une soirée à deux sans dispute sur le choix : 8 films et séries bien notés, avec la raison de chaque idée et où les voir. » Intro : « Choisir à deux, c'est long. Voici 8 titres bien notés, sans horreur, qui marchent pour la plupart des couples. » FAQ 1 : « Quel film regarder en couple ce soir ? » → « {titre n°1}, noté {vote}/10 par le public, sur {plateforme}. » FAQ 2 : « Comment choisir quand on n'aime pas les mêmes choses ? » → « Dans Flair, chacun note quelques titres et l'appli propose ce qui plaît aux deux (fonction Ensemble). »

**13** : méta « Des séries qui se terminent vraiment, sans attendre dix saisons : 8 histoires bouclées, avec la raison et la plateforme. » Intro : « Tu veux une fin, pas un cliffhanger. Voici des séries dont l'histoire est bouclée, au rythme sans longueurs. » FAQ 1 : « Quelle série courte regarder en priorité ? » → « {titre n°1}, car {pourquoi} (une histoire bouclée). » FAQ 2 : « Comment savoir si une série a une vraie fin ? » → « Flair le repère dans chaque fiche : le détail « histoire bouclée » est affiché. »

**14** : méta « Pas envie de réfléchir ? 8 valeurs sûres bien notées, qui se regardent facilement, avec la plateforme pour chacune. » Intro : « Ce soir, tu veux être sûr de ton choix. Voici 8 titres légers et bien notés où tu as peu de chances d'être déçu. » FAQ 1 : « Qu'est-ce qu'une valeur sûre ? » → « Un titre où tu as au plus 1 chance sur 10 d'être déçu, d'après tes notes. » FAQ 2 : « Ces valeurs sûres sont-elles faites pour moi ? » → « Ici, elles sont choisies pour tout le monde. Dans Flair, elles sont calculées pour toi après quelques notes. »

## 4. E-mail de la semaine

**Objet, variante A** : « {prenom}, tes 3 valeurs sûres de la semaine »
**Objet, variante B** : « 3 titres où tu risques peu d'être déçu, {prenom} »
Pré-en-tête : « Choisis sans hésiter ce soir. »

**Corps** :
> Salut {prenom},
>
> Voici 3 valeurs sûres pour toi cette semaine. Une valeur sûre, c'est un titre où tu as au plus 1 chance sur 10 d'être déçu.
>
> 1. {titre1} : {pourquoi1}
> 2. {titre2} : {pourquoi2}
> 3. {titre3} : {pourquoi3}
>
> Le plus simple pour commencer : {titre1}, disponible sur {plateforme}.
>
> **Les sorties de la semaine**
> {sorties}
>
> [Voir mes recommandations]  (bouton rouge vers l'accueil, `?src=email-semaine`)
>
> Une chose à faire : note ce que tu as regardé cette semaine, tes prochaines valeurs sûres seront plus justes.

Règles : `{pourquoi}` = phrase calculée comme en §2 ; `{sorties}` = 3 lignes « titre, plateforme, date » ou, s'il n'y en a pas pour toi : « Rien de neuf qui te ressemble cette semaine. » ; aucun chiffre ne figure dans le texte hors « 1 chance sur 10 » ; version texte brut jointe ; envoi seulement aux comptes dont l'e-mail est vérifié.

**Pied** : « Tu reçois ce message parce que tu as activé l'e-mail de la semaine dans Flair. [Me désabonner en un clic] · Flair, {adresse postale de l'éditeur à renseigner par Aubin} ». Le lien est signé, sans connexion, et sert aussi d'en-tête `List-Unsubscribe` (+ `List-Unsubscribe-Post`).

**Page de confirmation de désinscription** :
> **C'est fait, {prenom}.**
> Tu ne recevras plus l'e-mail de la semaine. Ton compte et tes notes ne changent pas.
> [Me réabonner]   [Retour à Flair]

Après « Me réabonner » : « Te revoilà. Tes 3 valeurs sûres arrivent dimanche. » (jour d'envoi à fixer.) Si le lien est invalide : « Ce lien ne marche plus. Tu peux gérer l'e-mail de la semaine dans Profil. »

## 5. Mesures

| Événement | Critère |
|---|---|
| `seo_page_vue` (slug) | 1 par page vue, robots exclus |
| `seo_clic_bouton` (slug, position) | taux ≥ 8 % |
| `accueil_arrivee` (src, titre) | `src` rempli à 100 % |
| `email_envoye / ouvert / clic / desabo` | désabonnement < 1 % par envoi |
| Données structurées | 0 erreur au test des résultats enrichis, pour les 14 pages |
