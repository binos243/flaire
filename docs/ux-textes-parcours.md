# Textes et parcours : la refonte du 13 décembre 2026

Commande d'Aubin du 13 décembre, après avoir testé la préversion : les textes sont mal choisis, le parcours n'est pas intuitif, les écrans vides ne donnent pas envie, et il faut obtenir l'e-mail des gens. Ce document fait foi pour les textes : il remplace, là où ils diffèrent, `docs/lot2-textes.md` et `docs/lot3-textes.md`.

## 1. La charte des mots (toute l'interface)

**Le message, partout le même** : on note ce qu'on a vu, et les recommandations deviennent plus justes à chaque note. Elles sont faites pour une seule personne, sur toutes les plateformes, loin des suggestions génériques. Ça ne doit pas faire « techno ».

**La voix** : l'appli dit « on » (« on te recommande », « on avait prévu ») et tutoie. Phrases courtes. « Flair » seulement comme nom, jamais comme sujet qui « devine ».

**Mots interdits dans l'interface** (mentions légales exceptées) : deviner, devine, IA, algorithme, modèle, ADN, données, probabilité, « % », signal, plafond, catalogue, TMDB, twist, « Touche » (dire « Choisis », « Appuie »), « Flair a vu juste » (dire « On a vu juste »).

**Un seul mot par action**, partout (cartes, fiche, Ma liste, accueil) :

| Action | Bouton | Statut |
|---|---|---|
| Garder pour plus tard | À voir | `a_voir` |
| Commencer à regarder | Je regarde | `je_regarde` |
| L'avoir déjà vu | Déjà vu (ouvre la note, voir 4) | note, ou `deja_vu` sans note |
| Refuser | Pas pour moi | `pas_pour_moi` |
| Les 4 notes | Adoré, Bien, Bof, Pas aimé | 4, 3, 2, 1 étoiles |

La note prévue se dit « Tu lui mettrais 8,4 sur 10 » sur les grandes cartes, « 8,4 » seul sur les petites.

## 2. L'accueil

| Endroit | Avant | Après |
|---|---|---|
| Titre | Flair prédit ta note avant que tu regardes. | **Note ce que tu as vu. Découvre ce que tu vas aimer.** |
| Sous-titre | Choisis quelques titres que tu aimes. Flair devine la suite. | Chaque note rend tes recommandations plus justes. Films et séries, sur toutes tes plateformes. |
| Sous le bouton | Pas de compte à créer. | Gratuit, sans inscription. |
| Grille, titre | Touche ce que tu adores | **Quels titres as-tu aimés ?** |
| Grille, aide | Vu sans plus ? Touche encore : on l'écarte. | Choisis-en au moins 3. Vu mais pas aimé ? Appuie une deuxième fois. |
| Grille, après ajout | Ajoute-en quelques autres. Flair devine la suite. | Plus tu en choisis, plus tes recommandations sont justes. |
| Bouton collé | Encore 3 coups de cœur | Encore 3 titres à choisir |
| Jauge | Justesse de ton profil | Précision de tes recommandations |
| Époque | Tu regardes plutôt quoi comme époque ? | Quelle époque préfères-tu ? |
| Format | Des films, des séries ? | Films ou séries ? |
| Plateformes | Tu as quoi comme abonnements ? / Plusieurs choix possibles. Tu pourras changer. | **Où regardes-tu ?** / Choisis tes plateformes. Tu pourras changer. |
| Duels | Plutôt l'un ou l'autre ? / Pas besoin de connaître les titres. / Touche celui qui te ressemble | **Lequel te ressemble le plus ?** / Pas besoin d'avoir vu les titres. |
| Duels, 3ᵉ choix | Je ne connais pas / On ne s'en sert pas pour te cerner. | Je ne sais pas (sans phrase dessous) |
| Déçu | Qu'est-ce qui t'a déçu récemment ? / Un film ou une série. On évitera ce genre de titres. | Un titre qui t'a déçu récemment ? / On évitera ce qui lui ressemble. |
| Révélation, titre | Voilà ce qu'on a pour toi | **Tes premières recommandations** |

**Plateformes** : vrais logos (composant `app/src/ilots/LogoPlateforme.tsx`). Premier choix : **« Toutes les plateformes »** (sélectionne tout, aucune restriction), puis Netflix, Prime Video, Disney+, Canal+, Apple TV+, HBO Max, Paramount+. La pastille « Aucun » disparaît (« Toutes » la remplace).

**Duels** : « à twist » devient « à rebondissements ». Exemples récents seulement (2010 et après, ou l'époque choisie) : plus de Mystic River (2003).

**Profil de la révélation** : jamais « Tu regardes surtout des films et séries » ; dire « Films et séries, depuis 2010. » ou « Surtout des séries, depuis 2010. ».

**Révélation sans doublon** : un seul appel à l'action. Ordre : titre, phrase de profil, les 3 titres, puis un seul bloc :

> **Débloque toutes tes recommandations**
> Ajoute ton e-mail : tu gardes tes notes et tu les retrouves sur tous tes appareils.
> [Continuer avec mon e-mail] (Google et Apple si leurs interrupteurs sont allumés)
> Continuer sans e-mail (lien discret, entre dans l'appli avec les limites de la section 5)

Le bloc « Garde tes résultats » du haut et le bouton « Voir toutes mes recommandations » disparaissent.

**Aucun titre du questionnaire dans les recommandations** : tous les titres montrés pendant l'accueil (grille, « Plus de titres », exemples des duels, titre déçu) sont gardés dans `localStorage['flair2-questionnaire-vus']` (tableau d'identifiants) et exclus de la révélation et de Pour toi. Ils restent proposables dans Noter (ce sont des titres connus, parfaits à noter).

## 3. Dans l'appli

- **Pour toi** : « Tes meilleurs choix » devient **« Nos recommandations pour toi »**. Vrais logos partout. La carte « Importe ton historique » quitte Pour toi (elle reste dans le Profil). À sa place, carte d'incitation : « **Plus tu notes, plus c'est juste** » / « Tu as noté N titres. Note-en 10 de plus pour des recommandations encore plus justes. » / [Noter maintenant].
- **Raisons** : supprimer « Enquête réaliste : plafond à 8 » des explications (règle personnelle d'Aubin, jargon pour les autres). Changement de texte seulement : aucun calcul ne bouge.
- **Chercher** : « Cherche un film ou une série : on te dit la note que tu lui mettrais. » La phrase « Flair regarde d'abord les titres déjà connus, puis peut chercher sur TMDB. » disparaît.
- **Ma liste** : onglets « À voir », « Je regarde », « Notés », « Vus, à noter » (Déjà vu sans note), « Pas pour moi ». Message vide : « Rien ici pour l'instant. Appuie sur « À voir » sur une recommandation pour la garder. »
- **Profil** : « Note 10 titres pour voir ton ADN. » devient « Note 10 titres pour voir ce qui fait monter ou baisser ta note. » Réglages : « Grille stricte » devient « Écarter ce que je n'aime jamais » ; « Tout le catalogue m'est accessible » devient « Je regarde sur toutes les plateformes » ; « Exporter / Importer » devient « Sauvegarder mes notes ».
- **Ensemble, jamais vide** : chaque onglet (Couple, Amis, Groupes) montre ce qu'on y trouve avant même d'avoir quelqu'un, avec un exemple fictif marqué « Exemple » (deux avatars, « Vos goûts se ressemblent » (jamais de chiffre : mesure du lot 6), 3 affiches à regarder ensemble) et un seul bouton. Sans e-mail : « Ajoute ton e-mail pour inviter quelqu'un » ; avec e-mail : le bouton d'invitation existant.

## 4. « Déjà vu » ouvre la note (une mine d'or, pas une poubelle)

Un titre déjà vu n'est plus écarté sans rien dire : c'est l'occasion de le noter et de vérifier la prévision.

- Partout, « Déjà vu » ouvre une feuille : affiche, titre, « **Tu l'as vu ? Quelle note lui donnes-tu ?** », les 4 notes, puis « Je ne sais plus » (garde `deja_vu` sans note) et « Annuler ».
- Après la note, la feuille montre 2 secondes la prévision figée avant la note : « On avait prévu 8,4 : vu juste. » ou « On avait prévu 6,1 : c'est noté, on corrige. » puis se ferme.
- Les `deja_vu` sans note passent en tête de Noter : « Tu l'as vu : quelle note ? ».
- Un titre noté ou déjà vu ne revient jamais dans les recommandations.
- Point d'entrée unique : `window.Flair.actions.vuNoter(id, origine)` (renvoie une promesse : `'note'`, `'vu'` ou `'annule'`).

## 5. Noter, et l'e-mail

- À l'arrivée, **10 titres à noter tout de suite** (plus de bouton intermédiaire). Titre : « Noter » ; sous-titre : « Note les films et séries que tu as vus. Chaque note rend tes recommandations plus justes. » ; compteur « N titres notés ».
- Chaque ligne : affiche, titre, année, logo, les 4 notes ; en petit : « Pas vu », « À voir », « Vu, je ne sais plus ». Après la note, la ligne garde la réponse et la prévision : « Adoré · On avait prévu 8,4 : vu juste ».
- **Sans e-mail** (compte anonyme) : les 5 premiers titres sont ouverts, les 5 suivants floutés sous un seul bloc : « **5 titres de plus à noter** » / « Ajoute ton e-mail pour les débloquer et garder tes notes. » / [Ajouter mon e-mail]. Pas d'autre série sans e-mail.
- **Pour toi sans e-mail** : les 5 grandes cartes et la première rangée sont ouvertes ; le reste est flouté sous « **Tes autres recommandations t'attendent** » / « Ajoute ton e-mail pour toutes les voir. » / [Ajouter mon e-mail].
- **Ensemble sans e-mail** : voir section 3.
- Point d'entrée unique de l'e-mail : `window.Flair.actions.garder(raison)` ouvre le formulaire « Garde tes résultats » (feuille) ; dès que le compte a son e-mail, tout se débloque sans recharger.

## 6. La visite guidée : un écran, une bulle

Les bulles ne changent jamais d'écran et ne bloquent jamais. Si une ancre n'est pas visible, la bulle suivante. Compteur « 1 sur 6 », boutons « Passer » et « Suivant » ; la dernière : « Noter mes premiers titres » (mène à Noter).

1. Sur la note de la première grande carte : « 9,2, c'est la note qu'on pense que tu lui donneras, d'après tes goûts. » (le chiffre réel de la carte)
2. Onglet Pour toi : « **Pour toi** : nos recommandations, faites pour toi, sur toutes les plateformes. »
3. Onglet Noter : « **Noter** : note ce que tu as déjà vu. Chaque note rend tes recommandations plus justes. »
4. Onglet Ensemble : « **Ensemble** : trouve quoi regarder à deux ou entre amis. »
5. Onglet Ma liste : « **Ma liste** : ce que tu veux voir, ce que tu regardes, ce que tu as noté. »
6. Onglet Profil : « **Profil** : ton portrait de spectateur, tes plateformes et tes réglages. »

« Revoir la visite » (Profil) la relance depuis la bulle 1, sur Pour toi.

## 7. La mesure de réussite : les prévisions vérifiées par les notes

On ne mesure plus la justesse seulement sur les titres recommandés, regardés puis notés : les gens notent après coup, ou oublient. **Chaque note est un test** : la prévision est figée juste avant la note (`prev`, déjà fait dans `app.js`), puis comparée.

- **Compte** : titre noté, avec une prévision figée avant la note ; ni coup de cœur de l'accueil, ni titre importé.
- **Vu juste** : écart d'au plus 1,5 point entre la prévision et la note convertie sur 10 (`noteFromStars` du moteur).
- **Profil** : « **On a vu juste X fois sur 10 pour toi** » dès 10 prévisions vérifiées ; avant : « Note des titres que tu as vus : à chaque note, tu vois si on avait vu juste. » ; puis les 5 dernières (« Prévu 8,4 · Adoré · vu juste »).
- **Espace admin** : même définition côté serveur, sur les vraies personnes seulement ; elle devient l'indicateur de justesse du feu App Store (le directeur s'en charge).
