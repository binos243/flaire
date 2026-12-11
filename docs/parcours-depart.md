# Parcours de départ (lot 0) : l'appli actuelle, en ligne

Test du 11 décembre 2026 sur https://binos243.github.io/flaire/, mobile 390 × 844, Playwright (Chromium). Captures dans `/tmp/claude-0/s/564602802141/scratchpad/lot0-depart/` (noms cités ci-dessous, sans le dossier).

Méthode : je suis la mission comme le profil le ferait, sans lire le code pour décider des gestes. Un « geste » = un toucher, ou une saisie de texte. Les temps sont ceux d'un script qui enchaîne les gestes avec de courtes pauses : un vrai humain met environ 2 à 3 fois plus (lecture, hésitation). Ce sont donc des **minimums**.

## 1. Résultat par profil

| Profil | Mission réussie ? | Temps mesuré (script) | Gestes | En clair |
|---|---|---|---|---|
| Inès (TikTok, iPhone, Netflix + Prime) | **Oui, avec réserve** | 50 s jusqu'au compte, +30 s pour régler ses plateformes et voir un titre sûr | 14 pour avoir un compte et des résultats gardés ; 19 pour voir un titre sûr sur ses abonnements | Elle trouve « Seul sur Mars » (Netflix, « Sûr à 95 % ») et ses résultats sont gardés. Mais il lui faut deviner qu'elle doit régler ses plateformes tout en bas de Profil. Le bandeau « Installer » lui parle de Safari alors qu'elle est dans TikTok. |
| Karim et Léa | **Oui, mais lourd** | Karim 24 gestes jusqu'à son code ; Léa 27 gestes jusqu'au lien | Karim 24, Léa 27 | Le lien marche, la rangée « À regarder ensemble » apparaît des deux côtés. Mais Léa doit refaire tout le parcours (démo, compte, questionnaire en 3 étapes) avant de pouvoir saisir un code de 6 signes, que Karim doit lui envoyer à la main. |
| Marc (Canal+) | **Oui, mais il aurait pu partir** | 11 s jusqu'à 10 notes (script) | 14 pour le compte, puis 14 pour les 10 notes | Il note 10 titres dans le questionnaire. Mais rien ne lui dit à quoi sert Flair en une phrase, le bouton final s'appelle « Parfait », et les notes prévues (8,9) et « Sûr à 95 % » le déroutent. |
| Sarah (ex-Taste.io) | **Non** | 22 s pour avoir un compte ; pas de fin | 14 pour le compte ; 2 gestes (ouvrir la fiche + noter) pour écarter chaque titre déjà vu | Son premier Pour toi contient des titres qu'elle a très probablement vus (Imitation Game, Mademoiselle, 13 Reasons Why, Murder, The Patient…). Rien ne lui permet de dire « j'ai tout vu » d'un coup. Chercher « Severance » ne donne rien tant qu'elle n'a pas touché « Chercher sur TMDB ». |

### Réseau lent (3G simulée : 400 kbit/s, 400 ms de délai), parcours d'Inès
- Tuiles de la démo visibles : 7 s. Six affiches chargées : 14 s.
- Trois coups de cœur et résultats de démo : 17 s. Compte créé : 22 s.
- Affiches du premier Pour toi toutes chargées : 46 s.
- Verdict : utilisable, mais les 7 premières secondes sont un écran presque vide. Inès a deux minutes de patience : elle y arrive, de justesse, en 3G.

### Navigateur intégré de TikTok
Agent utilisateur iPhone « musical_ly / BytedanceWebview » simulé. L'appli charge et tourne normalement. Un seul défaut propre à ce cas : le bandeau « Installer Flair : dans Safari, touche Partager… » est faux dans TikTok (pas de menu Partager de Safari). Les 2 autres cas de TikTok sont sans objet aujourd'hui (voir section 3). Non vérifiable ici : le vidage éventuel du stockage local par TikTok.

## 2. Tableau des blocages

| Moment | Profil | Blocage | Gravité | Capture |
|---|---|---|---|---|
| Après le compte, ouvrir Pour toi | Sarah | Premier Pour toi plein de titres populaires qu'elle a déjà vus ; aucun moyen de dire « j'ai tout vu » ou de masquer en bloc | bloquant | sarah-01-pourtoi.png |
| Rejoindre son conjoint | Léa | Doit refaire tout le parcours (démo, compte, questionnaire 3 étapes, 5 notes obligatoires) avant de pouvoir saisir le code ; pas d'onglets avant la fin | bloquant | lea-01-arrivee.png |
| Inviter | Karim | Aucun lien ni bouton « inviter » : un code de 6 signes dans Profil, tout en bas, à envoyer soi-même. « Copier » copie le code seul | gênant | karim-05-code-partage.png |
| Mot de passe oublié | Inès, tous | Il n'y a pas de réinitialisation : « Demande à Aubin » s'affiche. Une inconnue qui change de navigateur sans son mot de passe est perdue | bloquant | ines-11-mdp-oublie.png |
| Voir ses titres sur ses plateformes | Inès, Marc | Le filtre « Sur mes abonnements » ne marche pas tant qu'on n'a pas réglé ses plateformes tout en bas de Profil ; message « choisis-les dans ton profil » | gênant | ines-04-sur-mes-abonnements.png |
| Lire le premier Pour toi | Inès, Marc | « Sûr à 95 % » à côté de « 73 % de chances d'adorer » : deux chiffres qui se contredisent | gênant | ines-03-pourtoi-haut.png |
| Premier écran de Pour toi | Inès (TikTok) | Bandeau « Installer… dans Safari, touche Partager » faux dans TikTok, placé avant les résultats, ressemble à une pub | gênant | ines-03-pourtoi-haut.png |
| Fin du questionnaire | Marc | Bouton « Terminer » grisé jusqu'à 5 notes, sans explication ; il devient « Parfait » à 10 notes | gênant | marc-05-10-notes.png |
| Après « Parfait » | Marc | Pour toi s'affiche vide (« Aucune recommandation ») avec une jauge « 18 / 44 » quelques secondes | gênant | marc-06-apres.png |
| Première visite | Marc | Rien ne dit en une phrase « Flair prédit la note que tu donnerais ». La note ronde (8,9) n'est pas expliquée dans Pour toi | gênant | ines-01-accueil.png |
| Questionnaire, étape 3 | Marc, Karim | « Note ce que tu as déjà vu » : liste de 44 titres, 5 boutons chacun, rien ne dit qu'on peut s'arrêter à 5 | gênant | karim-03-questionnaire-3.png |
| « Affiner ton profil en 1 minute » | Sarah | Rouvre le même questionnaire d'accueil en 3 étapes, pas 1 minute | gênant | sarah-06-affiner.png |
| Recherche d'un titre connu | Sarah | « Severance » : 0 résultat, puis un bouton « Chercher sur TMDB » (jargon, 2e geste et 3 s d'attente) | gênant | sarah-08-recherche-Severance.png |
| Profil | Inès, Sarah | Mur de jargon : « Ton ADN », « intervalle à 95 % », « Grille stricte », « traits » | gênant | ines-05-profil.png |
| Questionnaire, étape 1 | Marc, Sarah | « Films / Séries / Les deux » : pas de « aucun » ; l'étape 2 ne propose que des curseurs à 5 niveaux | mineur | karim-01-questionnaire-1.png |
| Pour toi | Sarah | Le même titre revient dans plusieurs rangées (Intimidation, Complicités, The Girlfriend jusqu'à 4 fois) | mineur | sarah-01-pourtoi-full.png |
| Cartes de Pour toi | Marc, Sarah | Étiquette « Pari » non expliquée : peut passer pour du sponsorisé | mineur | sarah-01-pourtoi.png |
| Juste après la création du compte | Karim, Marc, Sarah (script) | Si on quitte en moins de ~10 s, les coups de cœur de la démo ne sont pas gardés et le questionnaire de bienvenue réapparaît (à confirmer en usage humain) | mineur | marc-02-arrivee-apres-compte.png |
| Fiche d'un titre | Sarah | La touche Échap ne ferme pas la fiche (à confirmer au clavier) | mineur | sarah-03-apres-note.png |

## 3. Statut des blocages déjà identifiés (brief, section 8)

| Blocage connu | Statut | Détail |
|---|---|---|
| Google refusé dans le navigateur de TikTok | **Sans objet aujourd'hui** | Aucun bouton Google : connexion par e-mail et mot de passe seulement. Le problème naîtra si on ajoute Google. |
| Réponses perdues quand le lien d'e-mail s'ouvre dans un autre navigateur | **Sans objet aujourd'hui** | Aucun lien d'e-mail dans le parcours (compte créé tout de suite, pas de confirmation). Test voisin : connexion depuis un autre navigateur avec l'e-mail et le mot de passe, les résultats d'Inès sont bien retrouvés. À revoir si on ajoute un lien magique. |
| Refus de la pub | **Sans objet aujourd'hui** | Aucune pub dans l'appli. |
| Affiches non reconnues sans titre français | **Non reproduit** | Pas de reconnaissance d'affiche dans l'appli actuelle. Les résultats TMDB sont en texte, sans affiche. |
| Questions « ceci ou cela » sans « les deux » ni « aucun » | **Confirmé en partie** | « Les deux » existe pour films/séries ; pas de « aucun » ; l'étape 2 est faite de curseurs à 5 niveaux (« Égal » sert de « sans avis »). |
| Titres déjà vus dans le premier Pour toi | **Confirmé** (bloquant pour Sarah) | Voir tableau. Ce qu'on note disparaît bien de Pour toi, mais un titre à la fois. |
| Bandeau « Installer » pris pour une pub | **Confirmé** | Bandeau en tête de Pour toi, avec croix ; faux dans TikTok. |
| Partenaire obligé de refaire tout le parcours | **Confirmé** (bloquant) | 27 gestes pour Léa avant le lien. |
| Notification du lendemain impossible sur iPhone sans installation | **Non testé, plausible** | Pas de notification dans l'appli actuelle ; l'installation sur l'écran d'accueil n'est pas mise en avant (bandeau seulement). |
| Carte sponsorisée confondue avec une recommandation | **Sans objet aujourd'hui** | Aucune carte sponsorisée ; seule l'étiquette « Pari » peut prêter à confusion. |
| Méfiance envers l'abonnement | **Sans objet aujourd'hui** | Ni prix ni abonnement Flair+ dans l'appli. À tester sur la maquette du lot concerné. |

## 4. Les 10 blocages les plus graves

1. Sarah : Pour toi propose des titres déjà vus, sans moyen de dire « j'ai tout vu » en une fois.
2. Léa : doit refaire tout le parcours (27 gestes) avant de se lier à Karim.
3. Mot de passe oublié : « Demande à Aubin », pas de réinitialisation.
4. Invitation sans lien : code de 6 signes tout en bas de Profil, à envoyer à la main.
5. « Sûr à 95 % » à côté de « 73 % de chances » : deux chiffres contradictoires.
6. Plateformes cachées en bas de Profil : « Sur mes abonnements » reste inutilisable pour qui ne les trouve pas.
7. Aucune phrase claire sur ce que fait Flair, note ronde non expliquée (Marc).
8. Questionnaire en 3 étapes avec liste de 44 titres, « Terminer » grisé sans raison, « Affiner en 1 minute » qui relance tout.
9. Bandeau « Installer » faux dans TikTok, pris pour une pub.
10. Recherche d'un titre connu qui exige un second bouton « Chercher sur TMDB » (jargon).

## 5. Comptes créés et supprimés

Tous créés par l'interface, supprimés par Profil, « Supprimer mon compte », « SUPPRIMER ». Chaque suppression a été vérifiée : une connexion avec l'adresse répond ensuite « Aucun compte avec cette adresse ».

| Compte | Supprimé |
|---|---|
| ines.lot0.1797004893392@example.com | oui |
| ines.lot0.1797004997275@example.com (test 3G) | oui |
| karim.lot0.1797005072678@example.com | oui |
| lea.lot0.1797005079836@example.com (Léa, accent retiré) | oui |
| marc.lot0.1797005423629@example.com | oui |
| sarah.lot0.1797005543715@example.com | oui |

Aucun autre compte, aucune donnée du compte d'Aubin, aucun fichier du dépôt modifié hors ce rapport.
