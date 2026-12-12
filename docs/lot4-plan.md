# Lot 4 : plan technique (directeur)

Principe : même schéma que le lot 3. Code `security definer` dans `prive`, relais `public` en `security invoker`, erreurs stables, aucun accès direct client aux tables sensibles. Interrupteurs de production intouchés. `engine.ts` ne change pas (le golden doit rester identique à l'octet).

## 1. Droit au social
- `prive.verifie(uid)` existe (e-mail confirmé, Google/Apple compris). Un compte non vérifié ne peut ni lier un partenaire (déjà fait), ni ajouter un ami, ni créer ou rejoindre un groupe, ni envoyer un titre : erreur `email_non_verifie`.
- `prive.social_droit(uid)` = vérifié ET (Flair+ actif OU « premier 100 »). Erreur stable `social_reserve` sinon (le client montre l'offre Flair+).
- **Premiers 100** : table `prive.premiers_100(user_id pk, depuis)`. Quand un compte vérifié (population réelle : ni `@example.com`, ni admin, ni anonyme) appelle `social_droit`, s'il n'est pas dans la table, que `reglages_app.offre_100_premiers` est vrai et que la table compte moins de 100 lignes, on l'y ajoute (verrou consultatif pour éviter la course). Une fois dedans, il y reste. Le 101ᵉ est refusé. Les comptes `@example.com` de test ont le droit (test) sans occuper une place ; prévoir un moyen de tester la limite en transaction annulée.
- Le partenaire (lien de couple de base) reste gratuit, vérification obligatoire.
- `public.mon_social()` : `{droit, raison: 'premier_100'|'flairplus'|null, places_restantes}` pour l'interface.

## 2. Amis
- Table `public.amis(a uuid, b uuid, cree)`, clé (a,b) avec a < b, RLS : lisible par a ou b, écriture seulement par RPC.
- `profils.code_ami` (6 signes, unique, distinct de `code_partage`) ; `ajouter_ami(code)` (réciproque immédiate, le code vaut consentement, maximum 200 amis), `retirer_ami(ami)`, `mes_amis()` → `[{ami, prenom, archetype, depuis}]`.
- `profils.partage jsonb` : ce que la personne publie à ses amis (13 traits de l'ADN, archétype, phrase, avatar), écrit par `publier_partage(jsonb)` (forme et taille validées, 4 Ko au plus), jamais ses notes.
- `ami_fiche(ami)` → `{prenom, partage, adores: [≤12 {id,titre,annee,type}] (4 étoiles), communs, accord_pct (null sous 5 titres communs notés)}` : lit `titres` du côté serveur, ne rend que des étoiles agrégées, jamais le document complet ni les notes fines.
- `gouts_communs(ami_ou_partenaire)` → `{pct, n}` pour « X % de goûts communs ».

## 3. Envoyer un titre
- Table `public.envois(id, de, a, titre_id, titre jsonb, mot text, cree, lu)`, RLS : lisible par `de` ou `a`. RPC `envoyer_titre(ami, titre jsonb, mot)` : amis seulement, mot de 140 signes au plus, 20 envois par jour, texte jamais interprété en HTML ; `mes_envois()` ; `envoi_lu(id)`.

## 4. Groupes
- `public.groupes(id, nom, code, cree_par, cree)`, `public.groupe_membres(groupe, user_id, role, depuis)`, `public.groupe_titres(groupe, titre_id, titre jsonb, ajoute_par, cree)`. RLS : lisible par les membres. 2 à 8 membres ; 5 groupes au plus par personne ; création, adhésion par code, départ, retrait par le créateur.
- `groupe_creer(nom)`, `groupe_rejoindre(code)`, `groupe_quitter(id)`, `groupe_ajouter_titre(id, titre)`, `groupe_retirer_titre(id, titre_id)`.
- `groupe_contraintes(id)` → `{membres:[{user,prenom}], a_eviter:[ids], deja_vus:[ids]}` : ids que **au moins un membre détesterait** (1 étoile, `refuse`) ou a déjà vus. Ne dit jamais *qui* a détesté quoi. Le calcul de « Pour le groupe » (note prédite la plus basse parmi les membres) se fait côté appareil, avec le moteur actuel.
- Flair+ : « groupes illimités » ; sans Flair+ (mais avec le droit social), 1 groupe de 4 membres au plus. L'offre des 100 premiers ouvre tout.

## 5. Partenaire par invitation et mode couple
- `invitation_info(code)` (ouverte à `anon`) → `{prenom}` seulement, limitée en débit ; sert à l'écran d'arrivée par lien. Le lien porte le code de partage ; le client le garde (`invitation_en_attente`) et appelle `lier_partenaire` dès que le compte est vérifié (déjà exigé par le serveur).
- Table `public.couple_balayage(user_id, titre_id, oui boolean, titre jsonb, maj)`, RLS : lisible et modifiable par son propriétaire seul. `couple_matchs()` → titres où **les deux** partenaires ont dit oui ; rien d'autre (jamais le refus de l'autre). Rendu vide si pas de partenaire.
- Un lien de couple défait par l'un (`delier_partenaire`) vide `couple_matchs`.

## 6. Mesure
Liste blanche d'événements (`prive.evenement`) à compléter avec les noms et propriétés de `docs/lot4-parcours.md` (propriétés en constantes, jamais de saisie libre). `docs/indicateurs.md` : invitations envoyées, inscrits par invitation, amis ajoutés, groupes, titres envoyés, cartes partagées, imports (par source, lignes reconnues). `admin_*` : compteur « premiers 100 » et rang de saturation.

## 7. Import (côté appareil, sans serveur)
- Modules purs `app/src/import/` : `netflix.ts` (ViewingActivity.csv : « Titre : Saison X : Épisode » → un titre de série ; films ; dédoublonnage par titre, ignore les bandes-annonces, comptes enfants), `letterboxd.ts` (ratings.csv / watched.csv, note sur 5 → étoiles), `trakt.ts` (JSON historique et notes), `rapprocher.ts` (rapprochement avec le catalogue local puis TMDB via le relais `tmdb`, **limité à 150 appels par minute** avec file d'attente et reprise ; un titre déjà connu n'est pas rappelé).
- Résultat : titres reconnus marqués `vu` (Déjà vu) sans note, ou avec étoiles pour Letterboxd/Trakt ; aucun doublon d'id ; liste des non reconnus montrée à la personne. Aucune ligne n'est envoyée au serveur en dehors des titres retenus (par le chemin de sauvegarde habituel).
- Critère : 500 lignes → titres reconnus en Déjà vu, sans doublon (vitest + e2e avec relais TMDB simulé).

## 8. Cartes à partager
Canvas côté appareil : ADN 9:16 et carré, duo de couple (deux archétypes + « X % de goûts communs »), « Compare-toi à moi » (lien `#/compare/CODE_AMI` qui ouvre l'accueil avec l'invitation). Partage par la feuille système (`navigator.share` avec fichier) sinon téléchargement. Aucune donnée personnelle hors prénom et ADN.

## 9. Missions
| # | Agent | Fichiers | Fini quand |
|---|---|---|---|
| B | dev-back (Sonnet, moyen) | `supabase/migrations/20261215090000_lot4_social.sql`, `supabase/tests/lot4_social.sql`, `docs/lot4-serveur.md`, `app/src/import/*.ts` (modules purs §7) + vitest | Tests SQL écrits (RLS amis, groupes, envois, balayage, 100 premiers, non vérifié refusé) ; parseurs testés sur 500 lignes |
| F | dev-front (Sonnet, moyen) | `app/src/ilots/social/**`, `ilots/partage/**`, `ilots/import/**`, routes, `e2e/lot4-*.spec.ts` | Écrans conformes aux maquettes, événements émis, `npm run check` vert |
| C | contrôle final (Sonnet, bas) | rapport `docs/lot4-controle.md` | 4 profils, mesures, captures |
| S | securite (Opus, haute) | fichiers serveur changés | feu vert |
