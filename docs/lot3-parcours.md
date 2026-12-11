# Lot 3 : parcours de Pour toi, du Profil et de Flair+

Agent `ux-parcours`, 11 décembre 2026. Sources : le brief (lot 3, §6, §8, annexe A), `etude-taste.md`, `parcours-lot2.md`, `lot1-parcours.md`, `lot2-parcours.md`, `lot2-paiement.md`, `indicateurs.md`, les captures `final-07-pour-toi.png` et `marc-08-pour-toi.png`, et `viewPourToi` et `viewProfil` (`app/src/legacy/app.js`). Les textes exacts sont écrits par `marketing`. Événements : existants en clair, ★ réservés, ✚ à ajouter.

**Règles communes.**
- **Un seul chiffre par carte** (lot 1). Une petite carte montre l'affiche, la note prédite, le logo d'une plateforme (les siennes d'abord) et l'œil Déjà vu. Le badge Valeur sûre n'apparaît que sur les grandes cartes et la fiche. Un titre n'apparaît qu'une fois à l'écran, le carrousel d'abord.
- **Aucun « soir »** (ni « ce soir », ni « soirée », ni « bonsoir ») dans Pour toi, la question du lendemain et les messages. La rangée `soir` du moteur disparaît.
- **Rien sur l'import d'historique** (lot 4) : ni bouton, ni « bientôt ».
- **Interrupteurs** : `flairplus_actif`, `pub_active` et le nouveau `sponsorise_actif`, déjà créé éteint par la migration `20261213090000`. Un interrupteur éteint ne laisse aucune trace : ni cadenas, ni prix, ni emplacement vide.
- **Ce qui est gratuit aujourd'hui le reste**, même déplacé : Envie du moment, Abonnement du mois, le tableau par trait, les prévisions contre réalité, l'export et l'import.

## 1. Les écrans

### A. Pour toi : « Qu'est-ce que je regarde ? »
**Profil** : tous, après la révélation et à chaque retour. **But** : choisir un titre en moins de 30 s. Aujourd'hui, la 1ʳᵉ carte commence à mi-écran, sans ses boutons, et jusqu'à 9 rangées suivent, dont « Ce soir, un film ».

**Hiérarchie**
1. **En-tête** : « Pour toi » et la loupe, sans phrase d'explication. Le bandeau « Vérifie ton e-mail » tient sur une ligne de 44 px.
2. **Carrousel « Tes meilleurs choix »** : 5 grandes cartes ; le bord de la suivante dépasse, et un repère indique « 1 / 5 ».
   - Une carte montre l'affiche avec ▶ (bande-annonce), le titre français, « Tu lui mettrais 8,5 sur 10 », le badge Valeur sûre s'il y a lieu, la raison et le logo de plateforme.
   - Trois boutons : **Je regarde** (plein), **Déjà vu**, **Pas pour moi**.
   - On y met les 5 titres les mieux prédits, en variant genres et formats. Si la personne a déclaré ses plateformes, au moins 3 des 5 y sont, quand il en existe à 7 ou plus.
3. **Pastilles** : Films ou Séries, Moins de 2 h, À deux (couple lié seulement), Mes plateformes (éteinte par défaut ; sans plateforme connue, elle ouvre le choix sur place). Elles filtrent toute la page, carrousel compris, et sont rappelées au-dessus du carrousel, avec « Tout effacer ».
4. **Valeurs sûres** : jamais un titre hors de ses abonnements.
5. **Nouveautés pour toi** : sorties des 5 derniers mois. Moins de 10 titres ? On élargit à 12 mois, puis à 24, puis on cherche plus loin.
6. **Deux rangées ADN** : tirées des 4 traits qui font le plus monter sa note, la paire change chaque jour.
7. **« Voir plus »** se déplie sur place : Paris risqués, À binger, Comédie chaleureuse, Pièges à éviter, Envie du moment, Abonnement du mois. Rien n'est retenu pour la visite suivante.

5 rangées au plus, carrousel compris. Une rangée de moins de 4 titres s'efface. La carte sponsorisée (E) n'est pas une rangée. « À regarder ensemble » et « Affiner ton profil » quittent l'écran pour Ensemble, la pastille À deux et Noter.

**Gestes**
- **Je regarde** : la prédiction est figée sur-le-champ (`doc.prev`, origine `pour_toi`). Le titre prend le statut ✚ `je_regarde` et monte en tête de Ma liste (« En cours »). La carte reste, marquée « Tu regardes », avec où voir le titre et « Annuler » pendant 5 s. Elle part après la question du lendemain (B).
- **Déjà vu** : le 6ᵉ choix prend la même place ; « Annuler » et « Le noter ? » restent 5 s.
- **Pas pour moi** : un toucher, sans question, même remplacement. Statut ✚ `pas_pour_moi` : le titre sort de Pour toi et de Noter, mais reste trouvable par la recherche. Aucun effet sur le moteur avant mesure par `moteur`.
- **Affiche** : ouvre la fiche, où Je regarde devient l'action principale.

**Sarah, qui « a tout vu »**
- Elle a déjà Déjà vu à vie et le remplacement immédiat.
- ✚ **« Trier mes prochains choix »** : après 2 Déjà vu le même jour, ou dès 15 coups de cœur à l'accueil, une carte ouvre la grille des 24 titres qui viendraient ensuite. Un toucher = Déjà vu ; « C'est bon » recalcule la page.
- Les titres moins connus passent ensuite devant, si `moteur` mesure moins de Déjà vu sans perte de justesse.
- Les Nouveautés arrivent en 3ᵉ position.

**Échecs**
- Réseau lent : cartes grises, titre et note en texte d'abord. Le moteur tourne sur l'appareil : jamais d'écran vide.
- Hors ligne : l'action s'applique à l'écran, puis est envoyée.
- Beaucoup de refus : on élargit au lieu de vider.
- Filtres sans résultat : on les retire en un toucher.
- Durée inconnue : le titre n'apparaît pas sous « Moins de 2 h ».

**Critères**
- Playwright, à 390 × 844 : la 1ʳᵉ grande carte et ses 3 boutons sont visibles sans défiler ; 5 rangées au plus ; un seul chiffre par petite carte ; aucun doublon ; aucun « soir ».
- Au moins 50 % des visites ont une action sur le carrousel.
- Moins de 15 % des cartes du carrousel sont marquées Déjà vu ; pour Sarah après le tri, moins d'une sur 5.

**Mesure** : `je_regarde`★, `deja_vu`★, ✚ `pas_pour_moi`, ✚ `carrousel`, ✚ `filtre`, ✚ `voir_plus`, ✚ `tri_choix`.

### B. Question du lendemain : « Alors, il t'a plu ? »
**Profil** : quiconque a touché Je regarde. **Départ** : la 1ʳᵉ ouverture au moins 6 h après, dans n'importe quel navigateur du compte (le statut vit au serveur). **But** : noter en un toucher et savoir si Flair a vu juste.

- **Écran** : une feuille en bas de Pour toi, qui ne bloque rien.
  - Elle montre une petite affiche, « Alors, [titre] ? » et les 4 mots de Noter (Adoré, Bien, Bof, Rejeté).
  - En petit : « Pas encore fini » (la question revient 3 jours après, 3 fois au plus), « Finalement, pas regardé » (le titre redevient un choix), « J'ai arrêté » (statut abandon).
- **Après la note** : pendant 2 s, « Flair avait prévu 8,5. Vu juste. » Le titre quitte le carrousel et un autre entre. La note compte comme recommandée (indicateur phare).
- **Règles** :
  - Une question par visite, la plus ancienne d'abord.
  - Fermée sans réponse, elle revient 2 fois au plus, puis le titre passe dans Ma liste, rubrique « À noter ».
  - On peut aussi noter depuis la carte ou depuis Ma liste.
  - Pas de notification au lot 3.
  - Un titre lancé avec « À deux » interroge les deux personnes.
- **Échecs** : sans réseau, la réponse est gardée. Si la question a déjà reçu une réponse ailleurs, elle ne s'affiche pas, car le statut est relu au serveur.
- **Critère** :
  - Au moins 50 % des Je regarde notés sous 7 jours.
  - Au moins 70 % des questions vues obtiennent une réponse.
  - Contrôle ✚ `je_regarde_sans_prev` = 0.

**Mesure** : ✚ `question_lendemain` (`action`), `note` (✚ `origine: lendemain`).

### C. Profil : « Quel spectateur suis-je, et Flair me connaît-il ? »
**Profil** : tout le monde, surtout après 10 notes. **But** : se reconnaître en 10 s, puis vérifier que Flair tient parole. Replié, l'écran tient sur une page :

1. **Carte d'identité** :
   - un avatar tiré de l'ADN, sans photo ;
   - un archétype parmi une douzaine écrits par `marketing`, choisi d'après les 2 traits dominants, marqué « provisoire » avant 10 notes ; il ne change qu'après une série de 10 ou une question du lendemain, annoncé par l'écran de récompense ;
   - la phrase en trois temps : ce qui t'attire, ce qui te fait décrocher, ce qui fait un 10.
2. **Ton ADN**, replié sur 3 traits forts et sûrs. Chaque trait a son nom, une barre centrée (à gauche, il fait baisser ta note ; à droite, il la fait monter) et un mot : « beaucoup » ou « un peu ». Aucun chiffre ; un trait incertain a une barre pâle. **« Voir tout mon ADN »** déplie les 13 traits ; toucher un trait affiche « Sur tes 12 titres où il pèse : 9 adorés, 1 raté ».
3. **« Flair a vu juste X fois sur 10 pour toi »**, dès 10 prédictions vérifiées (avant : « Encore 4 titres pour le mesurer »). Repliées dessous, les 5 dernières prédictions : note prévue, ta note, ✓ ou ✗.
4. **Déception** : « Ses conseils t'ont déçu 1 fois sur 10 ». La ligne ne s'affiche que si la personne a noté 10 titres recommandés et que l'indicateur de l'admin est fiable. Au-delà de 3 sur 10, elle propose « Affiner ton profil ».
5. **Réglages en bas**, une ligne dépliable chacun : Flair+ (si allumé), Mes plateformes, Époque, Grille stricte, Tout le catalogue, Compte, Avis, Choix publicitaires, Revoir la visite, Refaire le questionnaire, Exporter / Importer, Supprimer mon compte.

- **Échecs** :
  - Moins de 3 traits sûrs : on montre ceux qui le sont, avec « Note 10 titres ».
  - Aucune prédiction vérifiée : le bloc 3 renvoie vers Je regarde.
- **Critère** :
  - Replié, le bloc 3 finit au-dessus de la barre d'onglets, même avec 13 traits (Playwright).
  - Les mots « modèle », « intervalle », « % » et « erreur moyenne » n'apparaissent pas.
  - Au test en famille, 4 personnes sur 5 redisent leur archétype et un trait.

**Mesure** : ✚ `profil_vu`, ✚ `explication_ouverte` (✚ `quoi` : adn, predictions, deception).

### D. Flair+ : « Qu'est-ce que j'y gagne, et puis-je en sortir facilement ? »
**Profil** : compte gardé ; 30 notes pour l'essai. **Départ** : jamais pendant l'accueil, la révélation, la 1ʳᵉ visite ni une série de 10.

**Trois portes**
1. La ligne Flair+ du Profil.
2. L'offre d'essai sur l'écran de récompense de la série qui franchit 30 notes. Ce jour-là, elle **remplace la bannière pub** ; une seule relance, à 60 notes.
3. Toucher une fonction Flair+ (« Plus de filtres » au bout des pastilles, crayon de l'avatar, « Préviens-moi » sur une fiche, « Mes statistiques »). Une feuille la montre et mène à la page.

**La page**
1. « Ce qui reste gratuit pour toujours » : accueil, Pour toi, note prédite et raison, Noter, Déjà vu, Ma liste sans limite, couple de base, Profil.
2. Ce que Flair+ ajoute, s'il marche déjà : alertes « une valeur sûre arrive sur ta plateforme », filtres fins, statistiques et bilan de l'année, avatar et carte personnalisés, aucune pub. Les groupes illimités viendront au lot 4.
3. L'essai, si la personne y a droit.
4. « 19,99 € par an (1,67 € par mois) », marqué « le moins cher », puis « 2,99 € par mois ».
5. « Sans engagement : tu arrêtes en 3 touchers depuis ton Profil. »
6. La pub volontaire, en petit (E).

Ni compte à rebours, ni case cochée d'avance.

**Essai de 7 jours** : sans carte ni prélèvement (décision 17), une fois par compte (`essai_possible`, vérifié au serveur). Le Profil affiche « Essai Flair+, encore 5 jours ». À J-2, un rappel dans Pour toi (et par e-mail quand l'envoi sera prêt). À la fin, on revient au gratuit sans rien perdre.

**Achat**
1. On touche une formule. Sans compte vérifié, on passe d'abord par « Garde tes résultats ».
2. La fonction `paiement` ouvre la page Stripe : carte, Apple Pay, Google Pay.
3. Au retour sur `?flairplus=merci`, l'écran affiche « On active Flair+… » et relit l'abonnement pendant 20 s.
4. Si c'est encore en attente : « Paiement reçu, l'activation arrive » ; l'abonnement est relu à chaque ouverture.

**Annulation**
- Profil → Flair+ → « Gérer mon abonnement » (portail Stripe) → Annuler : 3 touchers au plus, comme le veut la loi française sur la résiliation en trois clics.
- Rien pour culpabiliser ; une seule question, facultative.
- Le Profil affiche « Flair+ jusqu'au 11 janvier, pas renouvelé », avec « Reprendre ».
- Supprimer son compte annule d'abord l'abonnement.

**Abonné** : ni bannière pub, ni carte sponsorisée ; « Plus de filtres » et le crayon actifs ; alertes en notification si l'appareil le permet (sur iPhone, seulement dans l'appli installée) ; « Mes statistiques ».

**Échecs**
- Navigateur intégré, donc sans Apple Pay : « Ouvre dans ton navigateur pour payer avec Apple Pay ». La carte marche partout.
- Appli installée sur iPhone : l'abonnement est relu au retour de Safari.
- `?flairplus=annule` : retour sans reproche.
- Code 409 : « Tu es déjà abonné ».
- Impayé : Flair+ reste 7 jours, avec « Mets à jour ton moyen de paiement ».

**Interrupteur éteint** : un non-abonné ne voit ni ligne, ni offre à 30 notes (la pub reste), ni « Plus de filtres », ni crayon, ni « Préviens-moi », ni prix ; `#flairplus` renvoie vers Pour toi. Un abonné garde tout, « Gérer mon abonnement » compris. Les 4 conditions de `lot2-paiement.md` (§5) restent bloquantes.

**Critères**
- Interrupteur éteint : Playwright ne trouve « Flair+ », « 2,99 », « 19,99 » ni « essai » sur aucun écran.
- Interrupteur allumé : un achat test ouvre Flair+ en moins de 20 s ; l'annulation tient en 3 touchers au plus et ferme Flair+ à la fin de la période.
- Aucune offre d'essai avant 30 notes (test serveur).
- Essais devenus payants : suivis, objectif 30 %.

**Mesure** : `flairplus_page`★ (✚ `depuis`), `flairplus_essai`★, ✚ `achat_ouvert`, `achat`★ et `desabonnement`★ (écrits par le serveur), ✚ `gerer_abonnement`.

### E. Pub volontaire et carte sponsorisée : « Pourquoi cette pub, et qu'est-ce que j'y gagne ? »

**Pub volontaire « Regarde une pub, débloque Flair+ pendant 24 h »**
- **Conditions** : `pub_active` et `flairplus_actif` allumés ; un compte gardé ; ni abonné, ni en essai ; aucun déblocage dans les 24 h (vérifié par le serveur) ; une pub chargée d'avance. Sinon, pas de bouton.
- **Où** : en bas de la page Flair+ et dans la feuille d'une fonction Flair+ seulement. Jamais dans Pour toi ni Noter, jamais proposée d'office.
- **Gestes** :
  1. La CMP s'affiche d'abord si la personne n'a jamais répondu.
  2. La pub passe en plein écran, avec une croix.
  3. La récompense n'est accordée qu'au signal de la régie. Le serveur enregistre la fin à +24 h (✚, hors `abonnements`).
  4. L'écran affiche « Flair+ jusqu'à demain, 21 h 14 ».
- **Échecs** :
  - Pub fermée avant la fin : rien n'est débloqué.
  - Aucune pub disponible : pas de bouton.
  - Consentement refusé : pub non personnalisée si la régie le permet, sinon pas de bouton.
- **Point ouvert** : sur le web, AdSense ne propose la pub récompensée que dans son « Offerwall », qui bloque l'accès à une page. Une pub à la demande passe par Google Ad Manager sur le web, ou AdMob dans l'appli. `architecte` tranchera avec Aubin.

**Carte « Sortie à ne pas rater »** (`sponsorise_actif`)
- **Conditions** :
  - une campagne en cours, saisie dans l'admin (✚ table `sponsorises`) ;
  - une personne non abonnée qui a accepté la pub (par prudence, en attendant l'avis de `securite`) ;
  - un titre ni noté, ni Déjà vu, ni écarté, avec un ADN étiqueté ;
  - une **note prédite d'au moins 7**, sans bonus.
- **Place** : seule, entre Valeurs sûres et Nouveautés. Jamais en 1ʳᵉ position, ni dans le carrousel, ni dans une rangée. Le même titre 3 fois au plus par personne.
- **Aspect** : cadre et fond distincts. En haut à gauche, avant le titre : « Sponsorisé · par [annonceur] ». Puis « Tu lui mettrais 7,8 sur 10 », Je regarde et Pas pour moi. « Pourquoi je vois ça ? » explique : « Un distributeur paie pour la montrer. Flair ne te la montre que s'il prévoit au moins 7 pour toi. Il ne reçoit rien sur toi. » L'annonceur ne reçoit que des totaux, à partir de 20 personnes.
- **Éteint** : aucun trou, et le mot « Sponsorisé » n'apparaît pas dans la page.

**Critères**
- Test unitaire : la carte n'est jamais au rang 1, jamais sous 7, jamais montrée à un abonné.
- Aucune `pub_affichee` sans consentement.
- Au plus 1 déblocage par 24 h et par compte (test serveur).
- Au test en famille, 0 personne sur 5 prend la carte pour une recommandation.

**Mesure** : ✚ `pub_recompense` (`action` : proposee, commencee, accordee, interrompue, indisponible), `pub_consentement`★, `pub_affichee`★ (✚ `ecran`), ✚ `sponsorise` (`action`, ✚ `campagne`).

## 2. Les 4 profils

| Profil | Parcours du lot 3 | Ce qui reste dur |
|---|---|---|
| **Inès** (TikTok, Netflix + Prime) | Carrousel sur un titre Netflix, ▶, Je regarde : 3 gestes, moins de 30 s. Le lendemain dans Safari, compte gardé : « Adoré », vu juste. | Restée anonyme dans TikTok, elle perd la question si le stockage est effacé. |
| **Karim et Léa** | Pastille À deux, avec la note la plus basse des deux ; Je regarde, et la question part aux deux. | Les groupes : lot 4. |
| **Marc** (Canal+) | Une grande carte, trois boutons écrits, Canal+ en priorité ; 4 gros mots le lendemain ; un archétype sans chiffre ; pas de Flair+ avant 30 notes. | Faire glisser le carrousel : à vérifier au test en famille. |
| **Sarah** (a tout vu) | 2 Déjà vu, puis « Trier mes prochains choix » : 15 titres sur 24 écartés, et le carrousel est recalculé. | Écarter tout son historique : import, lot 4. |

## 3. Mesure à prévoir (`analyste-donnees`, `dev-back`)
- **Statuts** ✚ : `je_regarde` et `pas_pour_moi`, exclus des indicateurs de notes. Une note donnée après Je regarde garde l'origine `pour_toi`.
- **Événements** : les réservés ★ `je_regarde`, `flairplus_page`, `flairplus_essai`, `achat` et `desabonnement` sont ouverts.
- **Propriétés** ✚ : `zone`, `rang`, `a_deux`, `vues` (cartes du carrousel affichées), `vus`, `quoi`, `etat`, `depuis`, `fonction`, `formule`, `campagne`, `ecran`.
- **Indicateurs** ✚ :
  - Je regarde notés sous 7 jours ;
  - part de Déjà vu dans le carrousel ;
  - taux de déception ;
  - essais et essais payants ;
  - pubs volontaires vues jusqu'au bout ;
  - refus de la carte sponsorisée.
- **Contrôles** ✚, attendus à 0 : `je_regarde_sans_prev`, `sponsorise_sous_7`, `sponsorise_abonne`.

## 4. Décisions du directeur (choix de goût délégués par Aubin ; réversibles)
1. **Filtres sur toute la page, carrousel compris** : sinon le carrousel contredit le filtre qu'on vient de toucher.
2. **« À deux » seulement pour un couple lié** : on évite l'impasse B2 du lot 2.
3. **« Moins de 2 h »** : films de 2 h au plus et séries aux épisodes de 30 min au plus, pour répondre à « j'ai peu de temps ».
4. **L'œil Déjà vu reste sur les petites cartes** : c'est un geste, pas une information (sans lui, Sarah fait 2 gestes par titre).
5. **Après « Je regarde », la carte reste jusqu'à la question** : on retrouve son choix plus tard.
6. **« Pas pour moi » en un toucher, sans « pourquoi », sans effet sur le moteur avant mesure** : la vitesse d'abord.
7. **Le remplaçant prend la même place, et « Voir plus » s'oublie d'une visite à l'autre** : l'écran reste calme.
8. **« À regarder ensemble » sort de Pour toi**, au profit de la pastille « À deux » : on reste à 5 rangées.
9. **Deux rangées ADN prises parmi 4 traits, renouvelées chaque jour** : on varie sans se perdre.
10. **Sarah : « Trier mes prochains choix » plutôt qu'une annonce de l'import** : on ne promet pas le lot 4.
11. **Question du lendemain en feuille, au moins 6 h après, sans notification** : « prévu contre réel » prouve la promesse.
12. **ADN sans chiffres** : ni jargon, ni « 1,7 contre 2,1 ».
13. **Seuils** : « vu juste » dès 10 prédictions, déception dès 10 recommandés notés et un indicateur fiable, comme Valeur sûre.
14. **Rien du Pour toi ni du Profil actuels ne devient payant** : c'est l'erreur de Taste.
15. **Trois portes vers Flair+, et une offre à 30 notes qui remplace la pub ce jour-là** : un cadeau, pas une relance.
16. **Deux boutons de prix, l'annuel d'abord, rien de coché, pas de compte à rebours** : honnête et en un toucher.
17. **Essai sans carte ni prélèvement automatique** : c'est la réponse à la méfiance. **Contredit `supabase/functions/paiement/session.ts`**, qui demande la carte et prélève au 8ᵉ jour. Proposition : `payment_method_collection=if_required` et `missing_payment_method=cancel`, Stripe restant seul à écrire `abonnements`. Si la carte est gardée : date du premier prélèvement affichée et rappel à J-2.
18. **Pas de groupes illimités avant le lot 4, et pas de carte sponsorisée pour les abonnés** : on ne vend que ce qui marche, et « aucune pub » doit être vrai.
19. **Pub volontaire seulement sur demande, une fois par 24 h** : celui qui la regarde l'a choisie.
20. **Carte sponsorisée seule, ADN étiqueté, 3 vues au plus, avec consentement** : elle ne se confond pas avec une recommandation.
21. **« Mes plateformes » éteint par défaut, mais 3 grands choix sur 5 chez la personne** : utile à Marc, sans restreindre Aubin.
22. **La 1ʳᵉ bulle de la visite guidée montre « Je regarde »** : la grande carte explique déjà le chiffre.

## Sources (consultées le 11 décembre 2026)
- AdSense, Offerwall : https://support.google.com/adsense/answer/13865318
- Pub récompensée sur le web (Ad Manager) : https://developers.google.com/publisher-tag/samples/display-rewarded-ad
- Essai Stripe sans moyen de paiement : https://docs.stripe.com/payments/checkout/free-trials
- Résiliation en trois clics : https://www.service-public.gouv.fr/particuliers/actualites/A16599
- App Store, règle 3.1.1 (rien d'explicite sur une pub qui débloque une fonction) : https://developer.apple.com/app-store/review/guidelines/

## 5. Arbitrages du directeur sur les points incertains (11 décembre)

1. **Essai sans carte** (décision 17 retenue) : `paiement/session.ts` passe à `payment_method_collection=if_required` et `trial_settings.end_behavior.missing_payment_method=cancel`. Sans carte ajoutée, l'essai s'arrête seul au 7ᵉ jour ; aucun prélèvement surprise. Test ajouté (`session.test.ts`, 7 sur 7).
2. **Pub volontaire** : sur le web, elle exige Google Ad Manager (AdSense ne l'offre que dans son « Offerwall », qui bloque une page). L'écran est construit derrière `pub_active` et reste éteint ; il s'allumera avec un compte Ad Manager (web) ou AdMob (appli iPhone).
3. **Consentement pour la carte sponsorisée** : exigé, par prudence, même si le ciblage est calculé sur le téléphone.
4. **« Flair a vu juste X fois sur 10 »** : même définition que l'indicateur `justesse` de `docs/indicateurs.md` (titres recommandés puis notés, « aimé » = note de 7 sur 10 ou plus, ou 3 étoiles ou plus), calculée pour la personne, affichée à partir de 10 prédictions vérifiées. Un seul chiffre circule dans Flair et dans l'espace admin.
