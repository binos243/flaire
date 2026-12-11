-- Lot 2 (B1) : comptes anonymes, social vérifié, code de reprise, mesure du premier contact, purge des anonymes.
-- Plan : docs/lot2-plan.md (sections 2 et 4). Additif : seules lier_partenaire, prive.evenement et
-- prive.admin_acquisition sont redéfinies (mêmes noms, signatures et droits d'appel). Tests : supabase/tests/lot2.sql.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Compte vérifié : non anonyme ET (e-mail confirmé OU identité Google ou Apple).
--    Appelée par tout ce qui ouvre le social (lier_partenaire aujourd'hui, RPC d'amis du lot 4 demain).
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.verifie(p_uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    where u.id = p_uid
      and coalesce(u.is_anonymous, false) = false
      and (u.email_confirmed_at is not null
           or exists (select 1 from auth.identities i where i.user_id = u.id and i.provider in ('google', 'apple'))))
$$;
revoke all on function prive.verifie(uuid) from public, anon, authenticated;

-- Liaison de deux comptes : les deux doivent être vérifiés (erreur stable « email_non_verifie »).
-- Le code « security definer » passe dans « prive » ; public.lier_partenaire devient un relais « security invoker ».
create or replace function prive.lier_partenaire(code text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare autre uuid; moi uuid := auth.uid(); nom text;
begin
  if moi is null then raise exception 'non connecté'; end if;
  if not prive.verifie(moi) then raise exception 'email_non_verifie' using errcode = '42501'; end if;
  select user_id, prenom into autre, nom from public.profils where code_partage = upper(trim(code));
  if autre is null or autre = moi then raise exception 'code inconnu'; end if;
  if not prive.verifie(autre) then raise exception 'email_non_verifie' using errcode = '42501'; end if;
  update public.profils set partenaire = autre, maj = now() where user_id = moi;
  update public.profils set partenaire = moi, maj = now() where user_id = autre;
  return nom;
end $$;
revoke all on function prive.lier_partenaire(text) from public, anon;
grant execute on function prive.lier_partenaire(text) to authenticated;

create or replace function public.lier_partenaire(code text) returns text
language sql volatile security invoker set search_path = '' as $$ select prive.lier_partenaire($1) $$;
revoke all on function public.lier_partenaire(text) from public, anon;
grant execute on function public.lier_partenaire(text) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. profils : le client n'écrit plus que ses colonnes à lui (ni partenaire, ni code_partage).
--    Colonnes écrites par l'appli : js/cloud.js et app/src/legacy/cloud.js (majProfil : prenom, reglages,
--    questionnaire, maj), js/data.js et app/src/legacy/data.js (modele). Aucun insert client (profil créé par
--    le déclencheur creer_profil, qui reste « security definer »).
-- ---------------------------------------------------------------------------------------------------------------
revoke update on public.profils from anon, authenticated;
grant update (prenom, reglages, questionnaire, modele, maj) on public.profils to authenticated;
revoke insert on public.profils from anon, authenticated;
grant insert (user_id, prenom, reglages, questionnaire, modele, maj) on public.profils to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Code de reprise : réponses de l'accueil passées d'un navigateur à l'autre (30 min, usage unique).
--    Seul le haché SHA-256 du code est gardé. RLS sans politique : aucun accès direct, seulement les RPC.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists prive.reprises (
  code_hash text primary key,
  reponses jsonb not null check (jsonb_typeof(reponses) = 'object' and octet_length(reponses::text) <= 4096),
  cree_par uuid references auth.users(id) on delete set null,
  cree timestamptz not null default now(),
  expire timestamptz not null default now() + interval '30 minutes',
  prise timestamptz
);
alter table prive.reprises enable row level security;
revoke all on prive.reprises from public, anon, authenticated;
create index if not exists reprises_cree_par_idx on prive.reprises (cree_par, cree);
create index if not exists reprises_expire_idx on prive.reprises (expire);

-- Échecs de lecture (code faux, expiré ou déjà pris) : au-delà de 100 en 10 minutes, toute lecture est refusée.
create table if not exists prive.reprise_echecs (
  id bigserial primary key,
  cree timestamptz not null default now()
);
alter table prive.reprise_echecs enable row level security;
revoke all on prive.reprise_echecs from public, anon, authenticated;
revoke all on sequence prive.reprise_echecs_id_seq from public, anon, authenticated;
create index if not exists reprise_echecs_cree_idx on prive.reprise_echecs (cree);

-- Crée un code de 10 signes (alphabet de 32 : A-Z sans I ni O, 2-9). Clés gardées : titres, epoque, format,
-- plateformes, duels, src, titre_lien ; rien d'autre. 4 Ko au plus. Débit : 10 par heure par compte (anonyme
-- compris) ; sans session, 300 par heure pour l'ensemble. Nettoie au passage ce qui a expiré.
create or replace function prive.reprise_creer(p_reponses jsonb) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  moi uuid := auth.uid();
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  octets constant int[] := array[0, 1, 2, 3, 4, 5, 7, 9, 10, 11]; -- octets 6 et 8 de l'UUID v4 : bits fixes, écartés
  rep jsonb;
  b bytea;
  code text;
  essai int := 0;
  ok boolean := false;
begin
  if p_reponses is null or jsonb_typeof(p_reponses) <> 'object' or octet_length(p_reponses::text) > 4096 then
    raise exception 'reponses_invalides';
  end if;
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into rep
  from jsonb_each(p_reponses) as x(k, v)
  where k = any (array['titres', 'epoque', 'format', 'plateformes', 'duels', 'src', 'titre_lien']);

  if moi is not null then
    if (select count(*) from (select 1 from prive.reprises r
          where r.cree_par = moi and r.cree > now() - interval '1 hour' limit 10) x) >= 10 then
      raise exception 'trop_de_demandes';
    end if;
  elsif (select count(*) from (select 1 from prive.reprises r
          where r.cree_par is null and r.cree > now() - interval '1 hour' limit 300) x) >= 300 then
    raise exception 'trop_de_demandes';
  end if;

  delete from prive.reprises where expire < now() - interval '1 day';
  delete from prive.reprise_echecs where cree < now() - interval '1 hour';

  while not ok and essai < 5 loop
    essai := essai + 1;
    b := pg_catalog.uuid_send(pg_catalog.gen_random_uuid()); -- aléa cryptographique (pg_strong_random)
    code := '';
    for i in 1 .. 10 loop
      code := code || substr(alphabet, (get_byte(b, octets[i]) % 32) + 1, 1);
    end loop;
    insert into prive.reprises (code_hash, reponses, cree_par)
    values (encode(sha256(convert_to(code, 'UTF8')), 'hex'), rep, moi)
    on conflict (code_hash) do nothing;
    ok := found;
  end loop;
  if not ok then raise exception 'reprise_indisponible'; end if;
  return code;
end $$;
revoke all on function prive.reprise_creer(jsonb) from public;
grant execute on function prive.reprise_creer(jsonb) to anon, authenticated;

-- Lit un code une seule fois. null si le code est inconnu, expiré, déjà pris, ou si plus de 100 échecs ont eu
-- lieu en 10 minutes (alors tout est refusé, même un bon code).
create or replace function prive.reprise_lire(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare c text; rep jsonb;
begin
  if (select count(*) from (select 1 from prive.reprise_echecs e
        where e.cree > now() - interval '10 minutes' limit 100) x) >= 100 then
    return null;
  end if;
  c := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if char_length(c) = 10 then
    update prive.reprises r set prise = now()
    where r.code_hash = encode(sha256(convert_to(c, 'UTF8')), 'hex') and r.prise is null and r.expire > now()
    returning r.reponses into rep;
  end if;
  if rep is null then
    insert into prive.reprise_echecs default values;
  end if;
  return rep;
end $$;
revoke all on function prive.reprise_lire(text) from public;
grant execute on function prive.reprise_lire(text) to anon, authenticated;

create or replace function public.reprise_creer(p_reponses jsonb) returns text
language sql volatile security invoker set search_path = '' as $$ select prive.reprise_creer(p_reponses) $$;
create or replace function public.reprise_lire(p_code text) returns jsonb
language sql volatile security invoker set search_path = '' as $$ select prive.reprise_lire(p_code) $$;
revoke all on function public.reprise_creer(jsonb) from public;
revoke all on function public.reprise_lire(text) from public;
grant execute on function public.reprise_creer(jsonb) to anon, authenticated;
grant execute on function public.reprise_lire(text) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Mesure (plan §4). Reprise de prive.evenement (migration 20261211200000), avec seulement :
--    - noms ajoutés : compte_anonyme, coup_de_coeur, recherche, reponse_accueil, ouvrir_navigateur, reprise,
--      email_verifie, bandeau_verification, visite_guidee ;
--    - propriétés ajoutées : titre_lien, integre, lien, n_resultats, bloc, duree_s, meme_navigateur, etape, action ;
--    - acceptés SANS compte (appareil obligatoire) : coup_de_coeur, recherche, reponse_accueil, ouvrir_navigateur,
--      reprise ; les quatre autres exigent une session (anonyme comprise) ;
--    - garde ajoutée : « inscription » et « email_verifie » sont ignorés si le compte est encore anonyme
--      (sinon un compte anonyme forgerait des inscrits par source).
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
      'pub_affichee', 'flairplus_page', 'flairplus_essai', 'achat', 'desabonnement', 'import_historique', 'serie_notee',
      'explication_ouverte',
      'compte_anonyme', 'coup_de_coeur', 'recherche', 'reponse_accueil', 'ouvrir_navigateur', 'reprise',
      'email_verifie', 'bandeau_verification', 'visite_guidee'])) then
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
                       'titre_lien', 'integre', 'lien', 'n_resultats', 'bloc', 'duree_s', 'meme_navigateur', 'etape', 'action'])
    and (jsonb_typeof(v) in ('number', 'boolean') or (jsonb_typeof(v) = 'string' and char_length(v #>> '{}') <= 40));

  if moi is null then
    -- Visiteur sans compte : événements d'avant inscription seulement, appareil obligatoire, plafonds.
    if app is null or not (p_nom = any (array['visite', 'demo_debut', 'demo_resultats', 'inscription_ouverte', 'installation',
        'fiche_ouverte', 'bande_annonce', 'pub_consentement', 'pub_affichee', 'flairplus_page', 'explication_ouverte',
        'coup_de_coeur', 'recherche', 'reponse_accueil', 'ouvrir_navigateur', 'reprise'])) then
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

-- Population du premier contact : population_reelle() + comptes anonymes (mêmes exclusions : ni @example.com,
-- ni admin). Sert à l'acquisition, comptée par appareil (coalesce(appareil, user_id)). Interne, jamais exposée.
create or replace function public.population_premier_contact() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u
  where lower(coalesce(u.email, '')) not like '%@example.com'
    and not exists (select 1 from public.admins a where a.user_id = u.id)
$$;
revoke all on function public.population_premier_contact() from public, anon, authenticated;

-- Acquisition (reprise de la migration 20261211181500). Seuls changements : « ev » et « app_exclus » utilisent
-- population_premier_contact(), pour qu'un appareil passé par un compte anonyme ne soit plus exclu (seuls les
-- appareils des comptes test et admin le restent). Inscrits, notes, entonnoir et libellés : inchangés.
create or replace function prive.admin_acquisition(p_jours int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb; debut timestamptz; debut_ins timestamptz;
begin
  perform public.exiger_admin_fort();
  debut := (((now() at time zone 'Europe/Paris')::date - (greatest(coalesce(p_jours, 30), 1) - 1))::timestamp) at time zone 'Europe/Paris';
  -- Les inscrits de l'entonnoir sont comptés depuis le début de la mesure, pour que toutes les étapes couvrent la même période.
  debut_ins := greatest(debut, coalesce((select min(e.cree) from public.evenements e), debut));
  with pop as (select public.population_reelle() as id),
  pc as (select public.population_premier_contact() as id),
  -- Appareils ayant servi à un compte exclu (test ou admin) : leurs événements sont exclus aussi. Un compte anonyme n'exclut pas.
  app_exclus as (select distinct e.appareil from public.evenements e
                 where e.appareil is not null and e.user_id is not null and e.user_id not in (select id from pc)),
  ev as (select e.*, coalesce(e.appareil, e.user_id::text) as qui, coalesce(e.source, 'inconnu') as src
         from public.evenements e
         where e.cree >= debut and coalesce(e.source, '') <> 'test' -- visites des tests automatiques (appli servie en local)
           and (e.user_id is null or e.user_id in (select id from pc))
           and (e.appareil is null or e.appareil not in (select appareil from app_exclus))),
  ins as (select au.id from auth.users au where au.id in (select id from pop) and au.created_at >= debut_ins),
  nb as (select f.user_id, count(*) as n from public.flair_titres() f where f.note and f.user_id in (select id from ins) group by f.user_id),
  src as (select ev.src as source,
            count(distinct ev.qui) filter (where ev.nom = 'visite') as visiteurs,
            count(distinct coalesce(ev.user_id::text, ev.qui)) filter (where ev.nom = 'inscription') as inscrits
          from ev group by ev.src),
  etapes(ordre, etape, libelle) as (values
    (1, 'visite', 'Visite'), (2, 'demo_debut', 'Démo commencée'), (3, 'demo_resultats', 'Résultats de la démo'),
    (4, 'inscription_ouverte', 'Écran d''inscription'), (5, 'inscription', 'Compte créé'),
    (6, 'questionnaire_fini', 'Questionnaire fini'), (7, 'premiere_note', 'Première note'), (8, 'dix_notes', '10 notes'))
  select jsonb_build_object(
    'sources', coalesce((select jsonb_agg(jsonb_build_object('source', s.source, 'visiteurs', s.visiteurs, 'inscrits', s.inscrits)
                          order by s.visiteurs desc, s.source) from src s), '[]'::jsonb),
    'entonnoir', (select jsonb_agg(jsonb_build_object('etape', et.etape, 'libelle', et.libelle, 'n',
        case et.etape
          when 'premiere_note' then (select count(*) from nb where nb.n >= 1)
          when 'dix_notes' then (select count(*) from nb where nb.n >= 10)
          else (select count(distinct ev.qui) from ev where ev.nom = et.etape) end) order by et.ordre) from etapes et),
    'liens', coalesce((select jsonb_agg(jsonb_build_object('source', s.source, 'visiteurs', s.visiteurs, 'inscrits', s.inscrits)
                        order by s.visiteurs desc, s.source) from src s
                       where s.source not in ('direct', 'interne', 'google', 'bing', 'tiktok', 'instagram', 'facebook', 'youtube', 'ia', 'autre', 'inconnu')), '[]'::jsonb),
    'jours', greatest(coalesce(p_jours, 30), 1),
    'depuis', (select min(e.cree) from public.evenements e)
  ) into res;
  return res;
end $$;
revoke all on function prive.admin_acquisition(int) from public, anon;
grant execute on function prive.admin_acquisition(int) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Action admin manuelle : purger les comptes anonymes sans activité depuis 90 jours (aucune tâche planifiée).
--    Activité = dernière connexion, session rafraîchie, visite, événement ou titre écrit. Par défaut, simple
--    décompte ; p_confirmer = true supprime et écrit au journal. Les événements sont gardés, détachés du compte
--    (user_id nul), pour ne pas changer l'historique d'acquisition.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.admin_purger_anonymes(p_confirmer boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare ids uuid[]; n int;
begin
  perform public.exiger_admin_fort();
  select coalesce(array_agg(u.id), '{}'::uuid[]) into ids
  from auth.users u
  where coalesce(u.is_anonymous, false)
    and not exists (select 1 from public.admins a where a.user_id = u.id)
    and greatest(u.created_at,
                 coalesce(u.last_sign_in_at, u.created_at),
                 coalesce((select max(s.updated_at)::timestamptz from auth.sessions s where s.user_id = u.id), u.created_at),
                 coalesce((select max(v.jour)::timestamptz from public.visites v where v.user_id = u.id), u.created_at),
                 coalesce((select max(e.cree) from public.evenements e where e.user_id = u.id), u.created_at),
                 coalesce((select max(t.maj) from public.titres t where t.user_id = u.id), u.created_at))
        < now() - interval '90 days';
  n := coalesce(cardinality(ids), 0);
  if not coalesce(p_confirmer, false) or n = 0 then
    return jsonb_build_object('candidats', n, 'supprimes', 0);
  end if;
  update public.evenements set user_id = null where user_id = any (ids);
  delete from auth.users where id = any (ids);
  insert into public.journal_admin (admin, action, cible, details)
  values (auth.uid(), 'purger_anonymes', null, jsonb_build_object('supprimes', n, 'jours_sans_activite', 90));
  return jsonb_build_object('candidats', n, 'supprimes', n);
end $$;
revoke all on function prive.admin_purger_anonymes(boolean) from public, anon;
grant execute on function prive.admin_purger_anonymes(boolean) to authenticated;
create or replace function public.admin_purger_anonymes(p_confirmer boolean default false) returns jsonb
language sql volatile security invoker set search_path = '' as $$ select prive.admin_purger_anonymes(p_confirmer) $$;
revoke all on function public.admin_purger_anonymes(boolean) from public, anon;
grant execute on function public.admin_purger_anonymes(boolean) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 6. Interrupteurs des boutons Google et Apple (éteints ; Aubin les allume après avoir configuré les fournisseurs).
-- ---------------------------------------------------------------------------------------------------------------
insert into public.reglages_app (cle, valeur) values ('connexion_google', false), ('connexion_apple', false)
on conflict (cle) do nothing;
