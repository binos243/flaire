# Lot 4 : contrat des RPC du social

Migration : `supabase/migrations/20261215090000_lot4_social.sql`. Tests : `supabase/tests/lot4_social.sql`.
Appel : `supabase.rpc(nom, args)` avec les arguments nommés ci-dessous. Toutes les RPC exigent une session, sauf `invitation_info` (anon accepté).
Une erreur arrive dans `error.message` (texte stable). `email_non_verifie` et `social_reserve` ont le code SQLSTATE `42501`.

Droits : « vérifié » = e-mail confirmé ou Google/Apple (pas anonyme). « droit social » = vérifié ET (Flair+ actif OU un des 100 premiers). Les comptes de test et admin ont le droit sans occuper de place.

| RPC | Arguments | Retour | Droit | Erreurs stables |
|---|---|---|---|---|
| `mon_social()` | | `{verifie, droit, raison: 'premier_100'\|'flairplus'\|'test'\|null, places_restantes}` (attribue une place des 100 si possible) | connecté | |
| `mon_code_ami()` | | code d'ami, 6 signes (créé au premier appel) | connecté | `profil_absent` |
| `ajouter_ami(p_code)` | texte | `{ami, prenom, deja}` ; **`null` si code inconnu** (20 faux par heure) | social | `email_non_verifie`, `social_reserve`, `trop_de_demandes`, `trop_d_amis` |
| `retirer_ami(p_ami)` | uuid | rien (réciproque) | vérifié | `email_non_verifie` |
| `mes_amis()` | | `[{ami, prenom, archetype, depuis}]` | vérifié | `email_non_verifie` |
| `publier_partage(p_partage)` | `{adn:{≤13 nombres}, archetype, phrase, avatar}`, 4 Ko max ; clés inconnues jetées | rien | vérifié | `partage_invalide` |
| `ami_fiche(p_ami)` | uuid | `{prenom, partage, adores:[≤12 {id,titre,annee,type}], communs, accord_pct}` ; `accord_pct` nul sous 5 titres communs | vérifié, ami | `pas_ami` |
| `gouts_communs(p_autre)` | uuid (ami ou partenaire) | `{pct, n}` ; `pct` nul sous 5 titres communs | vérifié | `pas_ami` |
| `envoyer_titre(p_ami, p_titre, p_mot)` | uuid, `{id,titre,annee?,type?,poster?,tmdb?}`, texte ≤ 140 | id de l'envoi | social, ami | `pas_ami`, `mot_trop_long`, `titre_invalide`, `trop_d_envois` (20 / 24 h) |
| `mes_envois()` | | `[{id,de,de_prenom,a,a_prenom,titre,mot,cree,lu}]` (100 derniers) | vérifié | |
| `envoi_lu(p_id)` | bigint | rien (destinataire seul) | vérifié | `introuvable` |
| `groupe_creer(p_nom)` | texte 1 à 40 | `{id, code}` (code de 8 signes) | social | `nom_invalide`, `trop_de_groupes` (5) |
| `groupe_rejoindre(p_code)` | texte | `{id, nom}` ; **`null` si code inconnu** (20 faux par heure) ; déjà membre : rend le groupe | social | `trop_de_groupes`, `groupe_plein` (8), `trop_de_demandes` |
| `groupe_quitter(p_id)` | uuid | rien ; le créateur qui part passe le rôle au plus ancien ; le dernier supprime le groupe | vérifié | `pas_membre` |
| `groupe_retirer_membre(p_id, p_user)` | uuid, uuid | rien (créateur seul) | vérifié | `pas_createur`, `pas_membre` |
| `groupe_ajouter_titre(p_id, p_titre)` | uuid, titre comme ci-dessus | rien (200 max) | social, membre | `pas_membre`, `titre_invalide`, `trop_de_titres` |
| `groupe_retirer_titre(p_id, p_titre_id)` | uuid, texte | rien (auteur ou créateur) | vérifié | `pas_membre`, `interdit` |
| `mes_groupes()` | | `[{id,nom,code,cree_par,membres:[{user,prenom,role}],titres:[{titre_id,titre,ajoute_par,cree}]}]` | vérifié | |
| `groupe_contraintes(p_id)` | uuid | `{membres:[{user,prenom}], a_eviter:[ids], deja_vus:[ids]}` ; ids triés, jamais « qui » ; un titre apparaît par son id et par sa clé TMDB (`movie:123`) | vérifié, membre | `pas_membre` |
| `invitation_info(p_code)` | code de partage ou code d'ami | `{prenom}` ou `null` ; **ouverte à anon** ; 300 appels / 10 min pour tous | aucun | `trop_de_demandes` |
| `couple_matchs()` | | `[{titre_id, titre}]` : oui des deux partenaires seulement ; `[]` sans partenaire | connecté | |

Erreurs communes : `non connecté` (pas de session), `email_non_verifie`, `social_reserve` (le client montre l'offre Flair+).

Lecture directe (RLS, lecture seule sauf `couple_balayage`) : `amis`, `envois` (expéditeur ou destinataire), `groupes`, `groupe_membres`, `groupe_titres` (membres). `couple_balayage` (`titre_id`, `oui`, `titre` objet de 4 Ko max) : lecture, ajout, modification et suppression par son propriétaire seul (`user_id` vaut `auth.uid()` par défaut).

Le lien de couple reste `lier_partenaire(code)` / `delier_partenaire()` (gratuit, vérification obligatoire). Délier vide `couple_matchs` des deux côtés.
