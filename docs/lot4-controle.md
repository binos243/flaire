# Lot 4 : contrôle final (12 décembre 2026, branche lot4)

Contrôleur : vérificateur, testeur de parcours et analyste réunis. Aucun accès Supabase ; aucun fichier de code modifié.

## 1. Preuves

| # | Point | Résultat | Preuve |
|---|---|---|---|
| 1 | `npm run check` (app/) | VERT : secrets (462 fichiers) rien trouvé ; legacy-drift : 11 fichiers js/ identiques ; vitest 17 fichiers, **259 passés, 1 ignoré (260)** | sortie de commande |
| 2 | e2e `npx playwright test --trace off` | **47 passés, 0 échec, 0 relance** (4,0 min). Par fichier : admin 8, lot1-cartes 1, lot1-ilots 3, lot1-noter 1, lot1-pub 4, lot2-accueil 13, lot2-session 1, lot2-visite 1, lot3-contrat 1, lot3-flairplus 3, lot3-interrupteurs 1, lot3-lendemain 1, lot3-pourtoi 2, lot3-profil 2, **lot4-amis 1, lot4-groupes-couple 1, lot4-import 1**, smoke 2 | journal scratchpad `e2e.log` |
| 3a | Amis et groupes côté serveur | cité : testé par SQL (supabase/tests/lot4_social.sql), non rejoué ici | |
| 3b | Import de 500 lignes sans doublon | `tests/import-lot4.test.ts` : 15 passés | vitest |
| 3c | Offre des 100 premiers | cité : SQL | |
| 3d | Compte non vérifié sans action sociale | OK : Amis (`Amis.tsx:230`) et Groupes (`Groupes.tsx:344`) rendent « Vérifie ton e-mail » si `!soc.verifie` ; la fiche et les listes ne se chargent pas (`if (!soc?.verifie) return`) ; l'arrivée par lien reste en attente (`Lien.tsx:78,143`). Réserve : le bouton Envoyer d'un titre (`Envoyer.tsx`) n'a pas de garde côté écran, seul le serveur refuse (`email_non_verifie`, message géré dans `commun.tsx:67`). | lecture du code |
| 5 | Événements émis vs liste blanche | **Tous les noms émis (36 littéraux + 3 par `Lien.tsx` + 2 par `uneFois`) sont dans `20261215100000_lot4_evenements.sql`**. Propriétés utilisées (`via`, `action`, `modele`, `format`, `canal`, `source`, `raison`, `lus`, `reconnus`, `ajoutes`) toutes dans la liste des clés, valeurs courtes (`raison` : vide/gros/zip/inconnu) | grep + comparaison de listes |
| 5b | Événements du §8 jamais émis | `invitation_partenaire_envoyee`, `invitation_questionnaire_termine`, `invitation_resultat_vu`, `invitation_garder_touche`. Émis seulement par `Lien.tsx` / `uneFois` : `ami_lien_ouvert`, `compare_lien_ouvert`, `invitation_ouverte`, `offre_100_vue`, `social_ferme_vu` (non vus en e2e, code présent). | |
| 6 | Secrets, e-mails perso | rien dans les fichiers ajoutés ou modifiés (motifs clés, @gmail, etc.) ; `npm run check` vert | |
| 6b | engine.ts et js/ | `git diff main --stat -- app/src/engine js` : vide, intacts | |

Effet de bord : le build e2e a modifié des PNG suivis (`docs/captures/lot3/*.png`, `docs/captures/lot4/groupe-invite.png`) ; à ne pas valider sans y regarder. Un fichier non suivi `supabase/migrations/20261215110000_lot4_securite.sql` existe (hors de ma mission).

## 2. Parcours des 4 profils (390 x 844)

Captures : `docs/captures/lot4-parcours/` (22 images). Contrôles automatiques sur chaque écran : défilement horizontal, zones tactiles < 44 px, « ! », jargon, texte coupé. Résultat sur les écrans neufs : **aucun défilement horizontal, aucune zone < 44 px, aucun « ! », aucun texte coupé**.

| Moment | Profil | Blocage | Gravité | Capture |
|---|---|---|---|---|
| Après « Commencer » sur le lien d'invitation | Inès, Léa | Le questionnaire promis (2 étapes, puis résultat « X % de goûts communs », puis « Garder mes résultats ») n'existe pas : on tombe sur l'accueil complet (titre « L'IA qui prédit ta note », bouton « Je commence » en double, « Pas de compte à créer », 5 étapes). Le nom de l'ami n'apparaît plus. Fin : un Pour toi ordinaire, aucun pourcentage commun, aucune invitation à garder les résultats. Les événements `invitation_questionnaire_termine`, `invitation_resultat_vu`, `invitation_garder_touche` ne sont jamais émis. | **Grave** (promesse centrale du §9 non tenue ; l'invité ne voit jamais le résultat) | ines-2, ines-5-resultat, lea-2, lea-5-resultat |
| Après la liaison | Karim | Pas de carte « Invitation envoyée / Renvoyer le lien » visible après avoir touché Inviter (partage simulé) ; il ne sait pas si Léa a reçu | Gênant (à confirmer avec un vrai partage) | karim-4 |
| Écran Couple | Karim | « Ton code » du lien de couple fait 10 signes avec I et E (« 2EIFF3B98E ») : contredit « sans signes ambigus » | Mineur | karim-4 |
| Arrivée TikTok | Inès | Aucun bouton Google (OK). Pas de mention « Ouvrir dans le navigateur » sur l'écran d'invitation ni sur le questionnaire | Mineur (e-mail et Apple restent possibles) | ines-1, ines-2 |
| Réseau lent (3 s par requête) | Inès | L'écran d'arrivée s'affiche (fond sombre vide pendant la requête du prénom), pas de plantage | Mineur | ines-5-reseau-lent-1s |
| Lien de couple invalide | Léa | Écran d'erreur lisible avec « Fermer » | OK | lea-4-lien-invalide |
| Ensemble, Amis, Groupes | Karim | Choix à trois, textes clairs, aucun onglet ajouté, boutons >= 44 px | OK | karim-1 à 3 |
| Choix de la source, guide, mauvais fichier (PDF) | Marc | Écrans clairs, sortie « Pas de fichier ? » présente. Le jargon « ADN », « API » repéré par l'audit vient du Profil sous l'écran, pas de l'import | OK / Mineur | marc-2 à 4 |
| Import de 60 lignes + 1 inconnue (relais simulé) | Sarah | Compteur puis « 60 titres marqués déjà vu », « Les vérifier », « Voir mon Pour toi ». Texte « 1 titres non reconnus » : accord au pluriel faux | Mineur | sarah-1, sarah-2 |
| Refus de la pub | tous | non rejoué ici ; couvert par lot1-pub (4 e2e verts) | | |

Non testé : écrans nécessitant deux comptes vérifiés avec ajout mutuel et balayage ; couverts par les e2e lot4-amis et lot4-groupes-couple (verts) et les captures de dev dans `docs/captures/lot4/`.

## 3. Comptes @example.com créés

Création par e2e (e-mail `…${Date.now()}@example.com`, l'horodatage n'est pas journalisé ; supprimés par les tests eux-mêmes, aucun test interrompu) :
- `lot4a.<ts>@example.com`, `lot4b.<ts>@example.com` (lot4-amis)
- `lot4g.<ts>@example.com`, `lot4h.<ts>@example.com` (lot4-groupes-couple)
- `lot4i.<ts>@example.com` (lot4-import)
- plus les comptes des autres e2e existants (lot1 à lot3, admin), même mécanique.

Création par mes parcours (mot de passe aléatoire, non conservé pour les deux premiers) :
- Essai 1, interrompu par la limite de temps, **non supprimés** : `ctrl4k.1797103868547@example.com`, `ctrl4m.1797104097022@example.com`
- Essai 2 : `ctrl4k.1797104475688@example.com`, `ctrl4m.1797104539487@example.com` ; la suppression par l'interface a échoué pour l'un des deux (délai sur `#del-t`) : **à vérifier et nettoyer**.

Ordre de nettoyage : titres, profil, puis `auth.users`.
