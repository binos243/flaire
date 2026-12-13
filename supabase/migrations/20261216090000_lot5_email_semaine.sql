-- Lot 5 : e-mail de la semaine (docs/lot5-parcours-textes.md, section 4).
-- Consentement explicite (décoché par défaut), 3 valeurs sûres écrites par l'appli, désinscription signée en un clic.
-- Code sensible dans le schéma prive (security definer), relais public en security invoker (comme le lot 4).
-- Secret attendu dans le Vault : « email_desabo_cle » (créé par le directeur, jamais dans le dépôt). S'il manque : erreur stable « cle_absente ».
-- Aucune tâche planifiée : l'envoi est lancé à la main (fonction edge email-semaine, clé de service).

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Colonnes de profils
-- ---------------------------------------------------------------------------------------------------------------
alter table public.profils
  add column if not exists email_semaine boolean not null default false,
  add column if not exists email_semaine_consenti timestamptz,
  add column if not exists semaine jsonb not null default '[]'::jsonb,
  add column if not exists semaine_maj timestamptz;
alter table public.profils drop constraint if exists profils_semaine_forme;
alter table public.profils add constraint profils_semaine_forme
  check (jsonb_typeof(semaine) = 'array' and jsonb_array_length(semaine) <= 3);

-- La politique « profil modifié par soi » laisse un client écrire toute la ligne : ces 4 colonnes ne bougent que par les
-- RPC ci-dessous (qui s'exécutent avec les droits du propriétaire). Un client qui tente d'y toucher garde les anciennes valeurs.
create or replace function prive.profils_garde_email() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.email_semaine := false;
      new.email_semaine_consenti := null;
      new.semaine := '[]'::jsonb;
      new.semaine_maj := null;
    else
      new.email_semaine := old.email_semaine;
      new.email_semaine_consenti := old.email_semaine_consenti;
      new.semaine := old.semaine;
      new.semaine_maj := old.semaine_maj;
    end if;
  end if;
  return new;
end $$;
revoke all on function prive.profils_garde_email() from public, anon, authenticated;
drop trigger if exists profils_garde_email on public.profils;
create trigger profils_garde_email before insert or update on public.profils
  for each row execute function prive.profils_garde_email();

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Signature de désinscription (HMAC-SHA256 en hexadécimal, clé lue dans le Vault)
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.email_desabo_signature(p_uid uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare cle text;
begin
  select decrypted_secret into cle from vault.decrypted_secrets where name = 'email_desabo_cle' limit 1;
  if cle is null or length(cle) < 16 then raise exception 'cle_absente'; end if;
  return encode(extensions.hmac(convert_to('desabo:' || p_uid::text, 'utf8'), convert_to(cle, 'utf8'), 'sha256'), 'hex');
end $$;
revoke all on function prive.email_desabo_signature(uuid) from public, anon, authenticated;

-- Comparaison sans fuite de durée : on compare les empreintes des deux textes.
create or replace function prive.email_signature_ok(p_uid uuid, p_sig text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare attendu text;
begin
  if p_uid is null or p_sig is null or p_sig !~ '^[0-9a-f]{64}$' then return false; end if;
  attendu := prive.email_desabo_signature(p_uid);
  return extensions.digest(convert_to(attendu, 'utf8'), 'sha256') = extensions.digest(convert_to(p_sig, 'utf8'), 'sha256');
end $$;
revoke all on function prive.email_signature_ok(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Réglage du consentement (compte vérifié, non anonyme, 20 changements par heure au plus)
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.email_semaine_reglage(p_actif boolean) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); avant boolean;
begin
  if moi is null then raise exception 'non connecté' using errcode = '42501'; end if;
  perform prive.exiger_verifie(moi);
  if p_actif is null then raise exception 'reglage_invalide'; end if;
  if (select count(*) from public.evenements e
        where e.user_id = moi and e.cree > now() - interval '1 hour'
          and e.nom in ('email_semaine_active', 'email_semaine_desabo', 'email_semaine_reabo')) >= 20 then
    raise exception 'trop_de_demandes';
  end if;
  select email_semaine into avant from public.profils where user_id = moi for update;
  if not found then raise exception 'profil_absent'; end if;
  if avant is distinct from p_actif then
    update public.profils
       set email_semaine = p_actif,
           email_semaine_consenti = case when p_actif then now() else email_semaine_consenti end,
           semaine = case when p_actif then semaine else '[]'::jsonb end,
           maj = now()
     where user_id = moi;
    insert into public.evenements (user_id, nom, props) values (moi, 'email_semaine_active', jsonb_build_object('etat', case when p_actif then 'on' else 'off' end));
  end if;
  return p_actif;
end $$;
revoke all on function prive.email_semaine_reglage(boolean) from public, anon;
grant execute on function prive.email_semaine_reglage(boolean) to authenticated;
create or replace function public.email_semaine_reglage(p_actif boolean) returns boolean
language sql volatile security invoker set search_path = '' as $$ select prive.email_semaine_reglage(p_actif) $$;
revoke all on function public.email_semaine_reglage(boolean) from public, anon;
grant execute on function public.email_semaine_reglage(boolean) to authenticated;

-- Lecture de son propre réglage (false si pas de profil ou compte non vérifié).
create or replace function prive.email_semaine_etat() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.email_semaine from public.profils p where p.user_id = auth.uid() and prive.verifie(p.user_id)), false)
$$;
revoke all on function prive.email_semaine_etat() from public, anon;
grant execute on function prive.email_semaine_etat() to authenticated;
create or replace function public.email_semaine_etat() returns boolean
language sql stable security invoker set search_path = '' as $$ select prive.email_semaine_etat() $$;
revoke all on function public.email_semaine_etat() from public, anon;
grant execute on function public.email_semaine_etat() to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Les 3 valeurs sûres du moment, écrites par l'appli
--    [{ titre, tmdb_id, media: 'tv'|'movie', pourquoi, plateforme? }], 3 éléments au plus, textes de 200 signes au plus.
--    Une écriture par 10 minutes au plus ; seulement si la case est cochée (sinon « inactif »).
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.email_semaine_poser(p_picks jsonb) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  moi uuid := auth.uid();
  el jsonb; propre jsonb := '[]'::jsonb; cle text; titre text; pourquoi text; plat text; id_t numeric; med text;
  actif boolean; derniere timestamptz;
begin
  if moi is null then raise exception 'non connecté' using errcode = '42501'; end if;
  perform prive.exiger_verifie(moi);
  if p_picks is null or jsonb_typeof(p_picks) <> 'array' or jsonb_array_length(p_picks) > 3
     or octet_length(p_picks::text) > 4000 then
    raise exception 'picks_invalides';
  end if;
  for el in select value from jsonb_array_elements(p_picks) loop
    if jsonb_typeof(el) <> 'object' then raise exception 'picks_invalides'; end if;
    for cle in select k from jsonb_object_keys(el) k loop
      if cle <> all (array['titre', 'tmdb_id', 'media', 'pourquoi', 'plateforme']) then raise exception 'picks_invalides'; end if;
    end loop;
    if jsonb_typeof(el -> 'titre') is distinct from 'string' or jsonb_typeof(el -> 'pourquoi') is distinct from 'string'
       or jsonb_typeof(el -> 'tmdb_id') is distinct from 'number' or jsonb_typeof(el -> 'media') is distinct from 'string'
       or (el ? 'plateforme' and jsonb_typeof(el -> 'plateforme') not in ('string', 'null')) then
      raise exception 'picks_invalides';
    end if;
    titre := btrim(el ->> 'titre'); pourquoi := btrim(el ->> 'pourquoi'); plat := nullif(btrim(coalesce(el ->> 'plateforme', '')), '');
    id_t := (el ->> 'tmdb_id')::numeric; med := el ->> 'media';
    if char_length(titre) not between 1 and 200 or char_length(pourquoi) not between 1 and 200
       or (plat is not null and char_length(plat) > 200)
       or id_t <> trunc(id_t) or id_t < 1 or id_t > 99999999 or med not in ('tv', 'movie')
       or titre ~ '[[:cntrl:]]' or pourquoi ~ '[[:cntrl:]]' or coalesce(plat, '') ~ '[[:cntrl:]]' then
      raise exception 'picks_invalides';
    end if;
    propre := propre || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'titre', titre, 'tmdb_id', id_t::bigint, 'media', med, 'pourquoi', pourquoi, 'plateforme', plat)));
  end loop;
  select email_semaine, semaine_maj into actif, derniere from public.profils where user_id = moi for update;
  if not found then raise exception 'profil_absent'; end if;
  if not actif then raise exception 'inactif'; end if;
  if derniere is not null and derniere > now() - interval '10 minutes' then raise exception 'trop_de_demandes'; end if;
  update public.profils set semaine = propre, semaine_maj = now() where user_id = moi;
  return jsonb_array_length(propre);
end $$;
revoke all on function prive.email_semaine_poser(jsonb) from public, anon;
grant execute on function prive.email_semaine_poser(jsonb) to authenticated;
create or replace function public.email_semaine_poser(p_picks jsonb) returns integer
language sql volatile security invoker set search_path = '' as $$ select prive.email_semaine_poser(p_picks) $$;
revoke all on function public.email_semaine_poser(jsonb) from public, anon;
grant execute on function public.email_semaine_poser(jsonb) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Destinataires (service seulement) : consentement, compte vérifié, hors @example.com et admin, valeurs sûres de moins de 10 jours.
--    Rend aussi la signature du lien de désinscription : la clé ne quitte jamais la base. Clé absente : « cle_absente ».
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.email_semaine_candidats() returns table (user_id uuid, email text, prenom text, picks jsonb, sig text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform prive.email_desabo_signature('00000000-0000-0000-0000-000000000000'::uuid); -- échoue tôt si la clé manque
  return query
    select p.user_id, u.email::text, p.prenom, p.semaine, prive.email_desabo_signature(p.user_id)
      from public.profils p
      join auth.users u on u.id = p.user_id
     where p.email_semaine
       and jsonb_array_length(p.semaine) > 0
       and p.semaine_maj > now() - interval '10 days'
       and u.email is not null
       and lower(u.email) not like '%@example.com'
       and not exists (select 1 from public.admins a where a.user_id = p.user_id)
       and prive.verifie(p.user_id)
     order by p.user_id;
end $$;
revoke all on function prive.email_semaine_candidats() from public, anon, authenticated;
grant usage on schema prive to service_role;
grant execute on function prive.email_semaine_candidats() to service_role;
create or replace function public.email_semaine_candidats() returns table (user_id uuid, email text, prenom text, picks jsonb, sig text)
language sql stable security invoker set search_path = '' as $$ select * from prive.email_semaine_candidats() $$;
revoke all on function public.email_semaine_candidats() from public, anon, authenticated;
grant execute on function public.email_semaine_candidats() to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 6. Désinscription et réabonnement par lien signé (service seulement, appelés par la fonction edge « desabo »).
--    Rendent { ok, prenom } : ok = la signature est bonne. Aucune façon de savoir si un compte existe sans signature valable.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.email_desabo(p_uid uuid, p_sig text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare pn text;
begin
  if not prive.email_signature_ok(p_uid, p_sig) then return jsonb_build_object('ok', false, 'prenom', ''); end if;
  update public.profils set email_semaine = false, semaine = '[]'::jsonb, maj = now()
   where user_id = p_uid and email_semaine returning prenom into pn;
  if found then
    insert into public.evenements (user_id, nom, props) values (p_uid, 'email_semaine_desabo', jsonb_build_object('canal', 'lien'));
  else
    select prenom into pn from public.profils where user_id = p_uid;
  end if;
  return jsonb_build_object('ok', true, 'prenom', coalesce(pn, ''));
end $$;
revoke all on function prive.email_desabo(uuid, text) from public, anon, authenticated;
grant execute on function prive.email_desabo(uuid, text) to service_role;

create or replace function prive.email_reabo(p_uid uuid, p_sig text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare pn text;
begin
  if not prive.email_signature_ok(p_uid, p_sig) then return jsonb_build_object('ok', false, 'prenom', ''); end if;
  if prive.verifie(p_uid) then
    update public.profils set email_semaine = true, email_semaine_consenti = now(), maj = now()
     where user_id = p_uid and not email_semaine returning prenom into pn;
    if found then
      insert into public.evenements (user_id, nom, props) values (p_uid, 'email_semaine_reabo', jsonb_build_object('canal', 'lien'));
    else
      select prenom into pn from public.profils where user_id = p_uid;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'prenom', coalesce(pn, ''));
end $$;
revoke all on function prive.email_reabo(uuid, text) from public, anon, authenticated;
grant execute on function prive.email_reabo(uuid, text) to service_role;

create or replace function public.email_desabo(p_uid uuid, p_sig text) returns jsonb
language sql volatile security invoker set search_path = '' as $$ select prive.email_desabo(p_uid, p_sig) $$;
revoke all on function public.email_desabo(uuid, text) from public, anon, authenticated;
grant execute on function public.email_desabo(uuid, text) to service_role;
create or replace function public.email_reabo(p_uid uuid, p_sig text) returns jsonb
language sql volatile security invoker set search_path = '' as $$ select prive.email_reabo(p_uid, p_sig) $$;
revoke all on function public.email_reabo(uuid, text) from public, anon, authenticated;
grant execute on function public.email_reabo(uuid, text) to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 7. Liste blanche des événements : celle du lot 4, à l'identique, plus email_semaine_active, email_semaine_desabo, email_semaine_reabo.
-- ---------------------------------------------------------------------------------------------------------------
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
      'amis_vu', 'ami_lien_copie', 'ami_code_saisi', 'ami_lien_ouvert', 'ami_refuse', 'ami_retire', 'ami_fiche_vue', 'titre_envoye', 'titre_recu_ouvert', 'titre_recu_action', 'offre_100_vue', 'social_verrou_vu', 'social_ferme_vu', 'offre_100_prise', 'groupes_vu', 'groupe_cree', 'groupe_rejoint', 'groupe_pour_le_groupe_vu', 'groupe_titre_ajoute', 'groupe_partant', 'groupe_quitte', 'invitation_partenaire_envoyee', 'invitation_ouverte', 'invitation_questionnaire_commence', 'invitation_questionnaire_termine', 'invitation_resultat_vu', 'invitation_garder_touche', 'couple_lie', 'couple_balayage_commence', 'couple_balayage_carte', 'couple_balayage_termine', 'couple_match_vu', 'couple_match_regarde', 'carte_creee', 'carte_lien_copie', 'compare_lien_ouvert', 'import_commence', 'import_fichier_choisi', 'import_fichier_refuse', 'import_progression', 'import_termine', 'import_a_verifier_ouvert', 'import_annule',
      'email_semaine_active', 'email_semaine_desabo', 'email_semaine_reabo'])) then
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
