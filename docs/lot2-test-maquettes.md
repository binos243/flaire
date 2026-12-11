# Lot 2 : test des maquettes du premier contact

## Corrections (agent `ui-designer`, 11 décembre 2026)

Captures (390 × 844, échelle 2, toutes regardées, aucun texte coupé ni recouvert, aucun bouton < 44 px) : `/tmp/claude-0/s/564602802141/scratchpad/lot2-maquettes/`. Maquettes dans `docs/maquettes/lot2/`.

| Blocage | Ce qui a changé | Maquette (capture) |
|---|---|---|
| G-1 | Deux variantes : Android (bouton rouge « Ouvre dans ton navigateur ») et iPhone (bouton rouge « Copier le lien », puis état « Lien copié » avec « Touche ··· puis « Ouvrir dans le navigateur » » et « Si le lien ne s'ouvre pas : colle-le dans ton navigateur »). Phrase grise retirée. E-mail passé en bouton plein (G-15). | `compte.html` : `compte-3` (Android), `compte-4` (iPhone), `compte-5` (après copie) |
| G-2 | Écrans « Ton adresse e-mail » avec clavier ouvert (bouton « Envoyer le lien » visible au-dessus) et état d'erreur « Cette adresse n'a pas l'air bonne. ». | `compte-6`, `compte-7` |
| G-3 | Écran « Te revoilà » (3 titres avec notes, « Voir mes résultats ») et écran « Ton compte est confirmé. » sur le premier navigateur. | `compte-8`, `compte-9` |
| G-4 | Encadré « code de reprise » retiré de l'écran du navigateur intégré ; il devient l'écran « Te revoilà » (lien d'e-mail ou code de reprise). | `compte-8` |
| G-5 | Carte « Garde tes résultats » placée dans la révélation, entre la phrase de profil et les 3 titres ; « Plus tard » à environ 470 px, visible sans défiler. | `revelation-1` |
| G-6 | Révélation, Pour toi et bandeau n'utilisent plus de titres de la grille (Les Veilleurs, Fausse Piste, Quartier Nord, Sel Amer, Dernière Vague, Les Invités) ; raison « Comme Nuit Blanche, que tu as aimé. ». | `revelation-1`, `visite-1` à `3`, `bandeau-verif-1` |
| G-7 | Phrase « Tu lui mettrais 8,5 sur 10 » sous chaque note. | `revelation-1` |
| G-8 | Cartes à contour net, consigne « Touche celui qui te ressemble », écran avec une carte touchée (rouge, coche), « Je ne connais pas » en vrai bouton à contour. | `duels-1`, `duels-2` |
| G-9 | Aide « Vu sans plus ? Touche encore : on l'écarte. » ; icône d'œil barré sur l'état « Vu, sans plus ». | `grille-2`, `grille-3` |
| G-11 | Plus de voile sur la bulle 2 : seul l'onglet Noter est cerné, la liste reste lisible. Voile gardé sur les bulles 1 et 3. | `visite-2` |
| G-12 | Bandeau neutre (bordure grise, icône e-mail), adresse rappelée « On a écrit à lea@example.com », « Renvoyer le lien ». G-13 aussi : carte « Choisir à deux » grisée sous le bandeau dans Ensemble. | `bandeau-verif-1`, `bandeau-verif-2` |

Textes nouveaux, à valider par `marketing` (ajoutés à `lot2-textes.md`) : « Touche celui qui te ressemble », « Vu sans plus ? Touche encore : on l'écarte. », « Renvoyer le lien », « On a écrit à {adresse} », « Lien copié » (bouton), « Invite quelqu'un, vous trouvez le même film. », et le bouton « Retour » de l'écran de saisie. Non traités : G-10, G-14, G-16 (mineurs).

Agent `testeur-parcours`, 11 décembre 2026. Sources : `CLAUDE.md`, `brief-refonte.md` (section 8), `lot2-parcours.md` (avec « Décisions du directeur »), `lot2-textes.md`. Maquettes : `docs/maquettes/lot2/` (8 fichiers, 20 écrans), ouvertes avec Playwright (Chromium, 390 × 844, échelle 1). Captures : `/tmp/claude-0/s/564602802141/scratchpad/lot2-test-maquettes/` (`arrivee-1/2`, `grille-1` à `4`, `reglages-accueil-1`, `duels-1/2`, `revelation-1`, `compte-1` à `4`, `bandeau-verif-1/2`, `visite-1` à `3`), toutes regardées une à une.

Les maquettes sont statiques : le chrono est une estimation par comptage de gestes et de lecture, pas une mesure. Gravité : **bloquant** = le profil n'atteint pas sa mission ; **gênant** = il hésite ou se trompe ; **mineur** = détail.

## Contrôles automatiques

| Contrôle | Résultat |
|---|---|
| Boutons et zones tactiles < 44 px | Aucun (mini 44 × 44 : Renvoyer, Passer, Plus tard, Je ne connais pas, Déjà vu, Envie, Retirer) |
| Textes coupés, débordements | Aucun sur 390 px ; la révélation fait 974 px de haut (défile, voulu) |
| Contraste (< 4,5:1) | Seulement les lettres des logos de plateformes (« P » 3,0:1, « G » 3,6:1), décoratifs ; tout le reste passe |
| Mots interdits (« soir », « % », score, modèle, TMDB, ADN, « ! ») | Aucun dans le texte visible |
| « Plus tard » visible sans défiler | Oui sur les 3 écrans de la carte de compte (y = 392 à 470 sur 844) ; mais voir G-5 : dans la vraie révélation la carte serait sous le pli |
| Écarts aux textes définitifs | Voir G-7, G-8, G-9 (le reste est identique mot pour mot) |

## Chrono prévu (estimation)

| Parcours | Estimation | Critère < 2 min |
|---|---|---|
| Inès : lien vidéo, 2 cœurs, 2 plateformes, 3 duels, Passer, révélation | 75 à 95 s | Tenu |
| Inès : jusqu'au compte gardé (copie du lien, Safari, ou e-mail et retour) | + 60 à 90 s, soit 2 min 30 à 3 min | Hors critère : la consigne vise 3 recommandations en moins de 2 min, c'est tenu |
| Marc : lecture plus lente, Canal+ | 110 à 140 s | À la limite, à vérifier en famille |
| Sarah : 20 cœurs et « Vu, sans plus » | 120 à 170 s | Dépassé, sans conséquence si le bouton reste actif dès 3 cœurs |

## Tableau des blocages

| Id | Moment | Profil | Blocage | Gravité | Maquette | Correction proposée |
|---|---|---|---|---|---|---|
| G-1 | Garde tes résultats, navigateur intégré | Inès (iPhone) | Le grand bouton rouge « Ouvre dans ton navigateur » est la variante Android. Sur iPhone il ne peut pas ouvrir Safari. La variante iPhone (bouton « Copier le lien », puis « Lien copié. Touche ··· puis « Ouvrir dans le navigateur » ») n'existe que comme petite phrase grise sous la carte. C'est le cœur de la mission d'Inès. | **Bloquant** | `compte-3` | Faire deux maquettes : Android (bouton « Ouvre dans ton navigateur ») et iPhone (bouton rouge « Copier le lien », puis état « Lien copié… », puis « Colle-le dans ton navigateur. »). Retirer la phrase grise iPhone de la variante Android. |
| G-2 | E-mail : saisie de l'adresse | Inès, Léa | L'écran « Ton adresse e-mail » (champ, « Pas de mot de passe. On t'envoie un lien. », « Envoyer le lien », adresse mal écrite) n'existe pas. On passe de la carte directement à l'écran du code. C'est l'étape que doivent franchir Inès et Léa. | **Bloquant** | `compte` (manque) | Ajouter l'écran de saisie, avec clavier ouvert (le bouton ne doit pas être caché) et l'état d'erreur « Cette adresse n'a pas l'air bonne. ». |
| G-3 | Lien d'e-mail ouvert dans un autre navigateur | Inès | L'écran « Te revoilà / Tes résultats sont là. Rien à refaire. / Voir mes résultats » n'existe pas, ni « Ton compte est confirmé. » sur le premier navigateur. C'est la promesse « garder ses résultats sans Google ». | **Bloquant** (promesse non vérifiable sur maquette) | `compte` (manque) | Ajouter les deux écrans. Le second affiche les 3 titres avec leurs notes, pour que l'utilisateur reconnaisse ses résultats avant de toucher. |
| G-4 | Navigateur intégré : encadré « Dans l'autre navigateur, ton code de reprise » | Inès | L'encadré en bas de `compte-3` montre un écran qui n'apparaît que dans l'autre navigateur. Sur ce même écran, Inès croit que ces résultats « sont là » déjà et que le code est à saisir. | Gênant | `compte-3` | Le retirer (il devient l'écran de G-3). |
| G-5 | Révélation vers carte de compte | Inès, Marc, Léa | Le parcours place la carte D sous les 3 titres, avant « Voir toutes mes recommandations ». La maquette de révélation (974 px) n'a pas de carte et finit par le lien ; la carte est sur un écran séparé, sans lien visible entre les deux. Si on l'assemble comme prévu, « Plus tard » sera à plus de 1 000 px, sous le pli. | Gênant | `revelation-1`, `compte-1` à `3` | Trancher : soit la carte est sous les 3 titres (alors montrer cet assemblage, et « Plus tard » est visible en défilant d'un écran, ce qui contredit la décision 4), soit elle monte en feuille basse repliée après 3 s. Recommandation : carte compacte juste sous le titre de l'écran, au-dessus des 3 cartes, avec « Plus tard » visible. |
| G-6 | Révélation : cohérence des données d'exemple | Sarah, Inès | Les recommandations reprennent des titres déjà touchés : « Nuit Blanche » est le titre de la vidéo (coup de cœur), « Le Dernier Port » est en cœur, et la raison dit « Comme Sous Verre, que tu as aimé » alors que Sous Verre est « Vu, sans plus » dans la grille. Cela contredit la règle « coups de cœur et Déjà vu exclus d'office » et mine la démonstration pour Sarah. | Gênant | `revelation-1`, `visite-1` à `3`, `bandeau-verif-1` | Prendre dans la révélation et dans Pour toi des titres différents de ceux de la grille (Rivages, Mauvaise Foi, Les Heures Creuses sont libres). Raison : « Comme Nuit Blanche, que tu as aimé ». |
| G-7 | Révélation : la note | Marc | La note est « 8,5 /10 » sans la phrase « Tu lui mettrais 8,5 sur 10 » prévue dans les textes. Marc ne sait pas que ce chiffre est la note qu'il donnerait. La bulle 1 de la visite l'explique, mais après. | Gênant | `revelation-1` | Ajouter la phrase en petit sous le chiffre, comme dans `lot2-textes.md` (« Tu lui mettrais 8,5 sur 10 », 30 caractères). |
| G-8 | Duels : comment répondre | Marc | Les deux cartes A et B ne montrent aucun signe qu'on peut les toucher (pas de bordure active, pas de consigne « Touche celui qui te parle »). « Je ne connais pas » est un texte gris sans forme de bouton, il ressemble à un titre. Les boutons « Les deux » et « Aucun des deux » sont sous les cartes, Marc risque de les prendre pour la seule réponse. | Gênant | `duels-1` | Ajouter un contour clair aux cartes A et B et la consigne en petit « Touche celui qui te ressemble ». Donner à « Je ne connais pas » un contour fin ou un soulignement. Garder « Je ne connais pas » sous les deux autres, plus discret : conforme à la décision 1. |
| G-9 | Grille : « Vu, sans plus » | Sarah | L'état « Vu, sans plus » n'apparaît qu'au deuxième toucher, et l'aide dit « Un titre vu et pas aimé ? Touche encore. » : « pas aimé » n'est pas « sans plus » (écart au texte, qui est cohérent avec le libellé de la touche), et rien ne dit que cela écarte le titre de ses recommandations. Sarah (« a tout vu ») ne fait pas le lien et tapera cœur ou rien. | Gênant | `grille-1` à `3` | Aide : « Vu sans grand effet ? Touche encore : on l'écarte. » (47 caractères). À tester avec Sarah en famille. Montrer sur la touche 2 une icône « œil barré » en plus du texte. |
| G-10 | Grille et arrivée : titre du lien | Inès | Dans la variante vidéo, l'aide « Un titre vu… » et la recherche manquent (elles sont sur la grille seule). Inès qui a vu le titre de la vidéo ne sait pas qu'elle peut le marquer « Vu, sans plus ». | Mineur | `arrivee-2` | Garder les deux états sur l'affiche marquée « Tu viens pour lui » ; ne pas la verrouiller en cœur. |
| G-11 | Visite guidée : fond assombri | Marc | Un voile sombre couvre tout l'écran sur les 3 bulles. La bulle 2 doit rester ouverte jusqu'à la première note « sans bloquer le reste » : un voile le contredit, et Marc ne peut pas lire sa liste pendant que la bulle attend. | Gênant | `visite-2` | Pas de voile sur la bulle 2 : seulement le contour blanc de l'onglet Noter. Voile conservé pour les bulles 1 et 3. |
| G-12 | Bandeau « Vérifie ton e-mail » | Léa | Le bandeau rouge ressemble à une erreur, « Renvoyer » n'a pas d'objet (quoi ?) et l'adresse n'est pas rappelée. Léa ne sait pas que c'est dans sa boîte qu'elle doit aller. | Gênant | `bandeau-verif-1`, `-2` | Passer à un bandeau neutre (bordure grise, point d'avertissement). Ajouter l'adresse : « On a écrit à lea@example.com » sous le titre. « Renvoyer » devient « Renvoyer le lien » (16 caractères) si le texte est validé par `marketing`. |
| G-13 | Bandeau dans Ensemble | Karim | L'écran Ensemble n'a rien d'autre que le bandeau et une ligne d'aide ; le contenu d'Ensemble (« inviter Karim ») manque. Léa ne voit pas ce qu'elle débloque. | Mineur | `bandeau-verif-2` | Montrer en grisé la carte « Choisir à deux » sous le bandeau. |
| G-14 | Carte de compte : Apple dans un navigateur intégré | Inès | Apple est proposé dans le navigateur de TikTok alors que l'ouverture de la fenêtre Apple y échoue souvent. Rien ne l'indique. | Mineur (à vérifier avec le code) | `compte-3` | Si le test technique le confirme, cacher Apple dans le navigateur intégré comme Google. Sinon ne rien changer. |
| G-15 | Écarts aux textes | Tous | Accroche de l'arrivée en 24 px (texte : 20 px) ; boutons des 3 écrans de compte pleins en blanc pour Apple et Google et gris pour e-mail : l'e-mail (le seul qui marche chez Inès) est le moins visible. Le palier de la jauge sur l'écran de duels (« Ça se précise ») est cohérent. | Mineur | `arrivee-1`, `compte-1` à `3` | Valider 24 px avec `ui-designer` ou revenir à 20 px. Dans la variante navigateur intégré, mettre l'e-mail en bouton plein. |
| G-16 | Chargements et erreurs | Tous | Ni l'écran « On cherche ce qui te plaira. », ni « Remplacé. Annuler », ni la bannière hors connexion, ni la grille en échec ne sont maquettés. | Mineur | manque | À ajouter avant le code, ou à décrire dans le plan technique. |

## Passage par profil

| Profil | Verdict | Détail |
|---|---|---|
| **Inès** (TikTok, iPhone, 2 min) | Révélation atteinte en 75 à 95 s, **résultats gardés non démontrés** | Le titre de la vidéo est déjà en cœur et la grille est lisible sans défiler. Netflix et Prime sont dans les réglages, les 3 duels passent. Elle voit 3 titres avec note et logo de plateforme. Mais sur iPhone, la carte de compte ne lui donne pas un geste réalisable (G-1), l'écran d'e-mail manque (G-2) et le retour dans l'autre navigateur n'est pas dessiné (G-3). |
| **Karim et Léa** | Léa comprend quoi faire, **pas tout à fait pourquoi vérifier** | Accueil complet, code à 6 chiffres lisible, bandeau en clair. Elle hésite sur « Renvoyer » et sur le ton d'erreur du bandeau (G-12) ; la partie invitation est du lot 4. |
| **Marc** (52 ans, Canal+) | Passe, avec 3 hésitations | Grille : il comprend, les titres français sous les affiches l'aident. Duels : il ne sait pas qu'il faut toucher les cartes et prend « Je ne connais pas » pour un titre (G-8). Révélation : il lit « 8,5 » sans savoir que c'est sa note (G-7). Canal+ est dans les réglages, la révélation en montre un logo. |
| **Sarah** (« a tout vu ») | Passe, mais **ne perçoit pas** que « Vu, sans plus » écarte les titres | Le deuxième toucher existe et est clair visuellement. L'aide parle de « pas aimé » (G-9). Les données d'exemple lui montrent des titres déjà touchés (G-6). « Aucun des deux » et « Je ne connais pas » sont distincts, bien. |

## Verdict

**Retour aux maquettes**, ciblé : 3 blocages sur `compte.html` (G-1, G-2, G-3), à refaire par `ui-designer` ; 6 points gênants (G-4 à G-9, G-11, G-12) à corriger dans les mêmes fichiers (`revelation`, `duels`, `grille`, `visite`, `bandeau-verif`). Les textes et les autres écrans sont conformes, aucune touche < 44 px, aucun texte coupé, aucun mot interdit. Dès les écrans corrigés, relancer ce test sur `compte`, `revelation`, `duels` seulement ; si G-1 à G-3 sont réglés et qu'aucun nouveau blocage grave n'apparaît, on peut coder.

## Second passage

Agent `testeur-parcours`, 11 décembre 2026. Maquettes corrigées ouvertes avec Playwright (Chromium, 390 × 844, échelle 1), chaque écran capturé et regardé. Captures : `/tmp/claude-0/s/564602802141/scratchpad/lot2-retest/` (`<fichier>-<n>.png`, n = rang de l'écran dans le fichier). Contrôles automatiques sur les 20 écrans : aucun bouton ou zone tactile < 44 px, aucun texte coupé ou débordant, aucun mot interdit (« soir », « % », score, modèle, TMDB, ADN, « ! »), aucun jargon technique nouveau.

| Blocage | Levé | Preuve (capture) | Nouveau blocage éventuel |
|---|---|---|---|
| G-1 Inès, iPhone et Android, navigateur intégré | Oui | `compte-3` (Android : bouton rouge « Ouvre dans ton navigateur »), `compte-4` (iPhone : « Copier le lien »), `compte-5` (« Lien copié », « Touche ··· puis « Ouvrir dans le navigateur » », repli « colle-le dans ton navigateur ») | Aucun. Détail : dans `revelation-1` la carte montre Apple et Google (navigateur normal) ; la variante navigateur intégré est séparée, à brancher au code par détection. |
| G-2 Inès, Léa, saisie de l'e-mail | Oui | `compte-6` (clavier ouvert, « Envoyer le lien » à y = 240), `compte-7` (« Cette adresse n'a pas l'air bonne. ») | Aucun |
| G-3 Inès, retour dans l'autre navigateur | Oui | `compte-8` (« Te revoilà », 3 titres avec notes, « Voir mes résultats »), `compte-9` (« Ton compte est confirmé. ») | Aucun |
| G-4 encadré « code de reprise » | Oui | `compte-3` (encadré absent) ; le code est dans `compte-8` et `compte-10` | Aucun |
| G-5 Inès, Marc, Léa, carte dans la révélation | Oui | `revelation-1` : « Plus tard » à y = 490 à 534 (44 px de haut) sur 844, visible sans défiler | Aucun |
| G-6 Sarah, titres déjà touchés | Oui | `revelation-1`, `visite-1` à `3`, `bandeau-verif-1` : Les Veilleurs, Fausse Piste, Quartier Nord, Sel Amer absents de la grille (`grille-1` à `3`) ; raison « Comme Nuit Blanche, que tu as aimé. » | Aucun |
| G-7 Marc, la note | Oui | `revelation-1` : « Tu lui mettrais 8,5 sur 10 » (puis 8,1 et 7,9) sous chaque note | Aucun |
| G-8 Marc, duels | Oui | `duels-1` (cartes à contour, « Touche celui qui te ressemble »), `duels-2` (carte touchée en rouge avec coche, « Je ne connais pas » en bouton à contour) | Aucun |
| G-9 Sarah, « Vu, sans plus » | Oui | `grille-2` et `grille-3` : « Vu sans plus ? Touche encore : on l'écarte. », œil barré et « Vu, sans plus » sur Sous Verre | Aucun |
| G-11 Marc, visite, bulle 2 | Oui | `visite-2` : pas de voile, liste lisible, seul l'onglet Noter est cerné | Aucun |
| G-12 Léa, bandeau | Oui | `bandeau-verif-1`, `bandeau-verif-2` : bandeau neutre, icône e-mail, « On a écrit à lea@example.com », « Renvoyer le lien », « Changer d'adresse » | Aucun |

Remarques mineures, non bloquantes : G-10, G-14, G-16 restent non traités (annoncés mineurs) ; l'accroche « L'IA qui prédit ta note… » de `arrivee-1` vient des textes validés, pas des maquettes ; la visite montre trois « 8,5 » identiques, c'est une donnée d'exemple.

**Verdict : on peut coder.** Les 11 blocages traités sont levés, aucun nouveau blocage. G-10, G-14, G-16 à suivre dans le plan technique.
