-- Lot 4 : liste blanche des événements du social, du couple, des cartes et de l'import (docs/lot4-parcours.md §8).
-- Redéfinit prive.evenement à l'identique du lot 3, plus les noms et propriétés (nombres, booléens ou constantes de 40 signes).
-- Visiteur sans compte : seulement invitation_ouverte, ami_lien_ouvert et compare_lien_ouvert en plus.
create or replace function prive.evenement(p_nom text, p_props jsonb default '{}'::jsonb, p_source text default null, p_appareil text default null)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  moi uuid := auth.uid();
  app text := nullif(btrim(coalesce(p_appareil, '')), '');
  src text := nullif(btrim(coalesce(p_source, '')), '');
  props jsonb;
begin
  if p_nom is null or not (p_nom = any (array[
      'visite', 'demo_debut', 'demo_resultats', 'inscription_ouverte', 'inscription', 'connexion', 'questionnaire_fini',
      'note', 'fiche_ouverte', 'envie', 'partenaire_lie', 'avis_envoye', 'installation',
      'deja_vu', 'bande_annonce', 'je_regarde', 'carte_partagee', 'invitation_envoyee', 'ami_ajoute', 'pub_consentement',
      'pub_affichee', 'flairplus_page', 'import_historique', 'serie_notee',
      'explication_ouverte',
      'compte_anonyme', 'coup_de_coeur', 'recherche', 'reponse_accueil', 'ouvrir_navigateur', 'reprise',
      'email_verifie', 'bandeau_verification', 'visite_guidee',
      'carrousel', 'pas_pour_moi', 'filtre', 'voir_plus', 'tri_choix', 'question_lendemain', 'profil_vu',
      'achat_ouvert', 'gerer_abonnement', 'pub_recompense', 'sponsorise',
      'amis_vu', 'ami_lien_copie', 'ami_code_saisi', 'ami_lien_ouvert', 'ami_refuse', 'ami_retire', 'ami_fiche_vue', 'titre_envoye', 'titre_recu_ouvert', 'titre_recu_action', 'offre_100_vue', 'social_verrou_vu', 'social_ferme_vu', 'offre_100_prise', 'groupes_vu', 'groupe_cree', 'groupe_rejoint', 'groupe_pour_le_groupe_vu', 'groupe_titre_ajoute', 'groupe_partant', 'groupe_quitte', 'invitation_partenaire_envoyee', 'invitation_ouverte', 'invitation_questionnaire_commence', 'invitation_questionnaire_termine', 'invitation_resultat_vu', 'invitation_garder_touche', 'couple_lie', 'couple_balayage_commence', 'couple_balayage_carte', 'couple_balayage_termine', 'couple_match_vu', 'couple_match_regarde', 'carte_creee', 'carte_lien_copie', 'compare_lien_ouvert', 'import_commence', 'import_fichier_choisi', 'import_fichier_refuse', 'import_progression', 'import_termine', 'import_a_verifier_ouvert', 'import_annule'])) then
    return;
  end if;
  if app is not null and app !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return;
  end if;
  if src is not null and src !~ '^[a-z0-9_-]{1,40}$' then
    return;
  end if;
  if p_props is null or jsonb_typeof(p_props) <> 'object' or octet_length(p_props::text) > 512 then
    return;
  end if;
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into props
  from jsonb_each(p_props) as x(k, v)
  where k = any (array['ref', 'installee', 'n_coups', 'methode', 'origine', 'etoiles', 'recommande', 'sur', 'note',
                       'ecran', 'choix', 'langue', 'n', 'source_chiffre', 'notes', 'deja_vu', 'pas_vu', 'envie',
                       'titre_lien', 'integre', 'lien', 'n_resultats', 'bloc', 'duree_s', 'meme_navigateur', 'etape', 'action',
                       'zone', 'rang', 'a_deux', 'vues', 'vus', 'quoi', 'etat', 'depuis', 'fonction', 'formule', 'campagne', 'm',
                       'raison', 'canal', 'modele', 'format', 'source', 'lus', 'reconnus', 'ajoutes', 'via', 'duree'])
    and (jsonb_typeof(v) in ('number', 'boolean') or (jsonb_typeof(v) = 'string' and char_length(v #>> '{}') <= 40));

  if moi is null then
    -- Visiteur sans compte : événements d'avant inscription seulement, appareil obligatoire, plafonds.
    if app is null or not (p_nom = any (array['visite', 'demo_debut', 'demo_resultats', 'inscription_ouverte', 'installation',
        'fiche_ouverte', 'bande_annonce', 'pub_consentement', 'pub_affichee', 'flairplus_page', 'explication_ouverte',
        'coup_de_coeur', 'recherche', 'reponse_accueil', 'ouvrir_navigateur', 'reprise',
        'invitation_ouverte', 'ami_lien_ouvert', 'compare_lien_ouvert'])) then
      return;
    end if;
    if (select count(*) from (select 1 from public.evenements e
          where e.user_id is null and e.cree > now() - interval '1 hour' limit 5000) x) >= 5000 then
      return;
    end if;
  elsif (select count(*) from (select 1 from public.evenements e
           where e.user_id = moi and e.cree > now() - interval '1 hour' limit 600) x) >= 600 then
    return;
  end if;
  -- Compte encore anonyme : il ne peut pas se déclarer inscrit ni vérifié.
  if moi is not null and p_nom in ('inscription', 'email_verifie')
     and exists (select 1 from auth.users u where u.id = moi and coalesce(u.is_anonymous, false)) then
    return;
  end if;
  if app is not null and (select count(*) from (select 1 from public.evenements e
        where e.appareil = app and e.cree > now() - interval '1 hour' limit 600) x) >= 600 then
    return;
  end if;
  insert into public.evenements (user_id, appareil, nom, props, source) values (moi, app, p_nom, props, src);
end $$;
revoke all on function prive.evenement(text, jsonb, text, text) from public;
grant execute on function prive.evenement(text, jsonb, text, text) to anon, authenticated;
