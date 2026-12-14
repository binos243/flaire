# Lot « audit » du 14 décembre 2026 (commande d'Aubin)

Une conversation par vague, modèles économes (demande d'Aubin du 14 décembre). Chaque conversation ne fait QUE sa vague, puis s'arrête.

Lot « audit », branche audit (une sous-branche par vague), mode économe. Lis d'abord CLAUDE.md et docs/passation.md.
Contexte : 3 audits du 14/12 ont testé seriiz.pages.dev. Fais les 4 vagues dans l'ordre. Une tâche = un commit. Vérifie chaque correction en ligne avant de passer à la suivante. ARRÊTE-TOI à la fin de chaque vague : envoie-moi un rapport court avec des captures mobiles 390 × 844 dans docs/captures/audit-vN/, et attends mon accord avant la vague suivante.

## VAGUE 1 : DÉBLOQUER
1.1 Carrousel Pour toi, page Couple, « Choisir à deux » et « Pour le groupe » : seulement des titres d'au moins 1 000 votes TMDB, sortis depuis au moins 6 mois. Les sorties récentes vont dans « Nouveautés pour toi ». Les titres à moins de 30 votes ne doivent plus échapper à la pénalité de note publique (engine.ts, vers la ligne 731). Ajoute un test e2e : 3 profils opposés (romance sur Netflix, polar, cinéma d'auteur) ne partagent pas plus d'1 titre sur 5 dans le carrousel. Le golden du moteur va changer : l'agent moteur mesure avant et après, en validation croisée.
1.2 Le carrousel respecte Films ou Séries et les plateformes choisies à l'accueil. S'il n'y a rien, afficher « On élargit à toutes les plateformes ».
1.3 Chaque titre montré sur « Tes premières recommandations » est ajouté à la base de la personne. La recherche interroge TMDB d'office (plus de « Dans ta base » ni de « Chercher plus loin »), affiche l'année sur chaque résultat et tolère une faute de frappe. Cas de test : Locke & Key, Maid, Le Jeu de la dame, « titannic ».
1.4 SÉCURITÉ : « Déjà un compte ? Me connecter » avec un mot de passe (fonction edge inscription) crée un compte confirmé sans vérifier l'e-mail. Exige la vérification ou retire ce chemin. Revue de sécurité sur ce point.
1.5 Messages d'erreur d'e-mail selon la cause : 429 over_email_send_rate_limit → « Trop d'essais, réessaie dans 1 minute » ; adresse refusée → « Cette adresse est refusée » ; pendant l'attente → « Envoi en cours… ».
1.6 Pour toi : un squelette de cartes pendant le chargement, jamais « Pas encore de choix pour toi » avant la fin du chargement.
1.7 Pages publiques : retirer l'emplacement « Publicité » tant que la pub est éteinte, retirer les titres « Disponibilité à vérifier dans l'appli », une seule décimale pour les notes (6,7 et non 6,71). Mentions légales : hébergeur = Cloudflare Pages (et non GitHub Pages) ; donne-moi la liste des champs à remplir. Ajoute une page Confidentialité (e-mail, durée de conservation, suppression).
1.8 og:title, og:description et og:image (1200 × 630) sur l'accueil et les pages publiques.

## VAGUE 2 : UNE PROMESSE CRÉDIBLE (moteur, intensité haute, validation croisée obligatoire)
2.0 En premier : le moteur est réglé sur le goût d'Aubin. Priors neutres (0) pour tout nouveau venu ; les priors actuels (act −2, sat −2,2, ryt +1…) ne servent plus qu'au compte d'Aubin. Ajoute 4 traits tirés des genres et mots-clés TMDB : Romance, Émotion, Frisson ou horreur, Feel-good.
2.1 Moyenne bayésienne par titre : la prévision mélange les traits de la personne et la note publique lissée par le nombre de votes, avec un poids qui monte avec le nombre de notes (environ 0,3 à 5 notes, 0,8 à 50 notes).
2.2 « Comme X » seulement si X est noté Bien ou Adoré et partage au moins 2 traits forts ; sinon, citer le trait seul. Plus jamais « Titanic, comédie chaleureuse ».
2.3 Calculer les traits à la volée pour tout titre aimé qui n'est pas dans la bibliothèque (les films d'auteur doivent compter).
2.4 Le profil vient des titres aimés (une fan de Bridgerton doit lire « romance »). Si la personne répond « Aucun des deux » partout, aucune affirmation sur ses goûts.
2.5 Une seule source pour l'archétype et les traits : profil, carte et fiche d'ami doivent dire la même chose.
2.6 Sous 15 notes, une fourchette (« entre 7 et 9 ») ; ensuite, la note précise. « Valeur sûre » seulement si la fourchette est étroite. Quand la prévision est loin de la note : « On avait prévu 5,6. Tu as mis Bien : on ajuste. »
2.7 « Vu, sans plus » compte comme une note moyenne et ne devient jamais le « titre parfait ».
2.8 Expliquer tout changement de note prévue de plus de 0,5 point.
2.9 Identifiant unique pour les titres sans lettres latines (aujourd'hui « -2021 » pour Drive My Car) : utiliser l'identifiant TMDB.

## VAGUE 3 : LA VIRALITÉ (Ensemble et partage)
3.1 On peut inviter dès le compte anonyme ; l'e-mail est demandé après la liaison (« Vous êtes liés ! Garde ce compte »).
3.2 Écran d'arrivée de l'invité : le prénom, l'archétype et 3 affiches adorées de qui invite, puis « 5 duels pour découvrir votre compatibilité ».
3.3 Page Couple, de haut en bas : « Ce soir, à deux » (un titre héros avec la note de chacun, la plateforme commune et la durée) ; « Pourquoi vous allez bien ensemble » (un rang, par exemple « Plus proches que 8 couples sur 10 », une phrase-raison et 3 affiches aimées par les deux) ; « Ce qui vous sépare » (une ligne drôle) ; « Vos prochains choix » (5 titres) ; puis les boutons « Chacun balaie » (10 cartes), « Envoyer un titre » et « Partager notre carte ».
3.4 Fiche d'ami : reconnaître les titres notés par les deux (Friends adoré par les deux n'était pas vu). Afficher la vraie note au lieu de « Toi : 8,9 » avec « Déjà vu ».
3.5 Lien de groupe : rejoindre le groupe au chargement quand on est connecté, et afficher un message si ça échoue (aujourd'hui l'échec est silencieux, alors que le code tapé à la main marche).
3.6 Fin de « Choisir à deux » : cacher « Il manque Sam » quand les deux ont fini. Les titres communs ont une affiche, une plateforme et une raison.
3.7 Envoyer un titre : depuis n'importe quelle fiche, y compris un titre non noté. Le lien est toujours affiché à l'écran, avec « Copier ».
3.8 Carte story 1080 × 1920 : prénom et archétype en très grand, une couleur par archétype, « 1 personne sur N a ce profil », 3 affiches, 3 jauges cohérentes avec le profil, « Compare-toi à moi » avec un QR code. Aucun texte sous 28 px. « Nous deux » seulement quand le couple est lié.
3.9 Archétypes, avec des noms valables pour tout le monde : Œil de lynx, Cerveau de l'ombre, Accro au suspense, Rayon de soleil, Esprit étrange, Team grand écran, Langue de vipère, Une enquête par soir, Zéro temps mort, Team twist, La fin ou rien, Touche-à-tout, et 2 nouveaux : Romantique assumée, Cœur sur la main.
3.10 Exemple d'Ensemble avec de vrais titres connus, un exemple par onglet. Écran « Bloquer une personne » (le serveur est prêt).

## VAGUE 4 : FINITIONS
4.1 Accueil en étapes, un écran par étape ; « Je commence » lance vraiment le questionnaire ; une seule phrase d'accroche.
4.2 Pied de page (Comment ça marche, Mentions légales, Confidentialité) ; « Un avis sur Seriiz ? » ouvre vraiment le formulaire.
4.3 « Pas pour moi » avec un filtre actif retire un seul titre ; « Annuler » restaure tout.
4.4 Fiches : masquer les saisons et les votes d'un titre pas encore sorti ; traduire ou masquer les mots-clés anglais ; une affiche de repli.
4.5 Bandeau d'installation après la 3e visite, jamais par-dessus un bouton, avec l'icône Seriiz (et non le « F »). La visite guidée ne revient pas sur chaque page. Les dialogues se ferment quand on change de page.
4.6 « TES GOÛTS ONT BOUGÉ » : un seul clic suffit, un seul toast. « Abonnement du mois » : un titre compte sur une seule plateforme.
4.7 Textes : « prendre son temps » → « prendre ton temps » ; « AvecLeonardo » → « Avec Leonardo » ; « 1 personnes » → « 1 personne » ; le double point sur la carte ; « Ce qui t'attire : Tu aimes » → « Ce qui t'attire : les… » ; « Gratuit, sans inscription. » → « Gratuit. Sans compte pour commencer. » ; « Ce que tu fuis » → « Ce que tu évites » partout ; « Il se précisera avec tes notes. » → « Ton portrait se précise à chaque note. » ; « Tu as déjà vu beaucoup de titres. » seulement à partir de 50 notes ; une seule invite de recherche (« Cherche un film ou une série ») ; « Où se trouve la plus grande valeur pour toi. » → « La plateforme qui a le plus de titres pour toi ce mois-ci. »
4.8 Accessibilité : libellés des interrupteurs, état réel des tuiles annoncé au lecteur d'écran, textes de 12 à 13 px agrandis, logos des plateformes d'au moins 20 px.

Fini quand : chaque vague est vérifiée en ligne, avec ses captures, et la section « État » de passation.md est mise à jour.
