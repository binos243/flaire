# Contrat de l'espace administrateur et de la mesure (lot 0)

Ce contrat lie le serveur (agent `dev-back`) et l'interface (agent `dev-front`). Toute évolution passe par le directeur. Les définitions détaillées de chaque indicateur sont dans `docs/indicateurs.md` (écrit par `dev-back`, relu par `analyste-donnees`).

## Règles communes

- **Population** : toutes les statistiques portent sur les « vraies personnes » : comptes dont l'e-mail ne finit pas par `@example.com`, qui ne sont pas dans `admins`, et qui ne sont pas anonymes. Une fonction SQL unique `public.population_reelle()` (setof uuid) sert partout.
- **Jours** : à l'heure de Paris (`at time zone 'Europe/Paris'`), de minuit à minuit. Semaines ISO, du lundi au dimanche.
- **Fiabilité** : chaque indicateur rend `{ v, n, unite, fiable }`. `v` est la valeur (ou `null`), `n` la taille d'échantillon, `unite` en clair (« personnes », « titres notés », « visites »…), `fiable` vaut `false` sous le seuil : moins de 20 personnes, ou moins de 30 événements ou titres selon l'indicateur.
- **Pas encore de source** : un indicateur dont la source n'existe pas encore (paiement, pub, invitations, cartes partagées) rend `{ v: null, n: 0, unite, fiable: false, indispo: "phrase courte : ce qui manque" }`.
- **Accès** : toutes les RPC `admin_*` sont `security definer`, `search_path` fixé, exécutables par `authenticated` seulement, et commencent par `perform public.exiger_admin_fort();` qui lève une erreur `admin_requis` si l'appelant n'est pas dans `admins`, et `mfa_requise` si son jeton n'est pas au niveau `aal2` (double authentification TOTP validée).
- `est_admin()` existe déjà (sans exigence de double authentification) : l'interface s'en sert seulement pour afficher l'entrée de l'espace admin.

## Mesure

Table `evenements` : `id bigserial`, `user_id uuid null` (références `auth.users`, suppression en cascade), `appareil text`, `nom text`, `props jsonb`, `source text`, `cree timestamptz default now()`. RLS active, **aucune politique** : on n'y écrit que par la RPC, on n'y lit que par les RPC admin.

RPC `evenement(p_nom text, p_props jsonb default '{}', p_source text default null, p_appareil text default null) returns void`, exécutable par `anon` et `authenticated` :
- `user_id = auth.uid()` (null si pas connecté) ;
- `p_nom` dans la liste blanche ci-dessous, sinon ignoré sans erreur ;
- `p_props` : objet de 512 octets au plus, clés en liste blanche, valeurs simples ; `p_source` en `[a-z0-9_-]`, 40 caractères ; `p_appareil` au format UUID ;
- sans compte : seuls les événements d'avant inscription, appareil obligatoire, plafond global de 5 000 par heure ;
- limite : 600 événements par heure et par appareil (ou par personne), au-delà ignorés.

Liste blanche (le client actuel `js/mesure.js` envoie déjà `visite`) :

| Nom | Quand | Propriétés |
|---|---|---|
| `visite` | Chaque ouverture de l'appli | `ref` (direct, google, tiktok…), `installee` |
| `demo_debut` | Premier coup de cœur dans la démo sans compte | |
| `demo_resultats` | Recommandations de la démo affichées | `n_coups` |
| `inscription_ouverte` | Écran de création de compte affiché | |
| `inscription` | Compte créé | `methode` |
| `connexion` | Connexion réussie à un compte existant | |
| `questionnaire_fini` | Fin du questionnaire de première connexion | |
| `note` | Un titre reçoit une note | `origine`, `etoiles`, `recommande` (bool : prédiction figée hors file Noter), `sur` (bool : Valeur sûre) |
| `fiche_ouverte` | Ouverture d'une fiche | `origine` |
| `envie` | Ajout à Ma liste | `origine` |
| `partenaire_lie` | Couple lié | |
| `avis_envoye` | Avis envoyé | `note`, `recommande` |
| `installation` | Appli installée sur l'écran d'accueil | |
| Réservés (lots suivants) | `deja_vu`, `bande_annonce`, `je_regarde`, `carte_partagee`, `invitation_envoyee`, `ami_ajoute`, `pub_consentement`, `pub_affichee`, `flairplus_page`, `flairplus_essai`, `achat`, `desabonnement`, `import_historique`, `serie_notee` | |

`origine` vaut l'une de : `pour_toi`, `noter`, `chercher`, `ma_liste`, `ensemble`, `profil`, `demo`, `questionnaire`, `fiche`.

## Réglages et journal

- Table `reglages_app` : `cle text primary key`, `valeur boolean not null`, `maj timestamptz`, `maj_par uuid`. Lisible par `anon` et `authenticated` (politique `select` ouverte), jamais écrite directement. Lignes initiales : `pub_active` false, `flairplus_actif` false, `affiliation_active` false, `offre_100_premiers` true.
- Table `journal_admin` : `id bigserial`, `admin uuid`, `action text`, `cible text`, `details jsonb`, `cree timestamptz default now()`. RLS active, aucune politique.
- RPC `admin_set_reglage(p_cle text, p_valeur boolean) returns jsonb` : met à jour et écrit au journal.

## RPC de lecture (toutes rendent `jsonb`)

| RPC | Contenu |
|---|---|
| `admin_sante()` | `phare` : visionnages réussis cette semaine `{v,n,unite,fiable}` et `serie` des 8 dernières semaines `[{semaine:'2026-12-07', v}]` ; `feux` : les 5 feux App Store `[{cle, libelle, v, unite, seuil, etat: 'vert'|'orange'|'rouge'|'gris', n, fiable}]` ; `revenus` : `{jour, mois}` (indisponibles pour l'instant) ; `alertes` : `[{code, libelle, nombre}]` (anomalies non nulles du contrôle des données) ; `population` : nombre de vraies personnes ; `depuis` : date du premier événement mesuré |
| `admin_acquisition(p_jours int default 30)` | `sources` : `[{source, visiteurs, inscrits}]` (visiteurs = appareils distincts) ; `entonnoir` : `[{etape, libelle, n}]` dans l'ordre visite, demo_debut, demo_resultats, inscription_ouverte, inscription, questionnaire_fini, première note, 10 notes ; `liens` : `[{source, visiteurs, inscrits}]` pour les sources venues d'un `?src=` ; `depuis` |
| `admin_retention()` | `cohortes` : `[{semaine, inscrits, j1, j7, s2, s4}]` en parts de 0 à 1, `null` si la cohorte est trop récente ; `collant` : actifs des 7 derniers jours parmi les actifs des 30 derniers jours `{v,n,…}` |
| `admin_moteur()` | `justesse`, `valeur_sure`, `deception`, `adn_claude`, `decouvertes` au format indicateur ; `par_personne` : `[{prenom, n, justesse}]` |
| `admin_usage()` | `notes_semaine` : `[{semaine, notes, personnes}]` sur 8 semaines ; `deja_vu`, `couples`, `invitations`, `inscrits_invitation`, `cartes` au format indicateur |
| `admin_revenus()` | `pub_jour`, `pub_rpm`, `conversion`, `essais_payants`, `desabonnements`, `mrr`, `arpu` au format indicateur (indisponibles pour l'instant), et `reglages` |
| `admin_utilisateurs()` | `[{user_id, prenom, email, inscrit, derniere_activite, notes, verifiees, justesse, partenaire, avis, abonnement}]`, vraies personnes d'abord, comptes exclus ensuite avec `exclu: 'test'|'admin'` |
| `admin_fiche(p_user uuid)` | La ligne ci-dessus plus `predictions` : 10 dernières `[{titre, prevu, reel, sur, quand}]` et `avis` |
| `admin_avis()` | `[{prenom, note, recommande, texte, page, cree}]`, du plus récent au plus ancien |
| `admin_controle()` | `[{code, libelle, nombre, exemples: [{prenom, titre_id, detail}]}]` (20 exemples au plus) pour : `pred_sans_valeur`, `sans_adn`, `adn_devine`, `doublons`, `hors_echelle`, `vu_sans_note`, `ecart_abonnements` (indisponible), `pub_sans_consentement` (doit rester à 0) |
| `admin_reglages()` | `reglages` : `[{cle, valeur, maj}]` ; `journal` : 50 dernières actions ; `offre_100` : `{verifies, limite: 100}` |

## Actions (fonction edge `compte`)

- `reinitialiser` (existe) et nouvelle action `supprimer_utilisateur` (`user_id`) : réservées à l'admin **au niveau aal2**, jamais sur un compte admin, écrites dans `journal_admin`.
- `supprimer` (la personne supprime son propre compte) : inchangée.

## Interface

- Nouvelle appli `app/`, page séparée `app/admin.html` (en prévisualisation : `/flaire/preview/admin.html`), en Preact, qui ne charge pas l'ancienne appli. Elle a sa propre session, gardée dans l'onglet seulement (`sessionStorage`, clé `flair-admin`) : connexion e-mail et mot de passe, puis double authentification. Si l'appelant n'est pas admin : message et lien vers l'appli. S'il est admin sans double authentification : écran d'activation (QR code TOTP de Supabase `auth.mfa.enroll`, puis code à 6 chiffres), ou écran de saisie du code s'il a déjà un facteur.
- Onglets : Santé (par défaut), Acquisition, Rétention, Moteur, Usage, Revenus, Utilisateurs, Contrôle, Réglages. Mobile d'abord (390 × 844).
- Chaque chiffre affiche sa taille d'échantillon (« sur 8 personnes ») et, si `fiable` est faux, le voyant « pas encore fiable ». Un indicateur indisponible affiche sa phrase `indispo`.
