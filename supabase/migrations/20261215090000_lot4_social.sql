-- Lot 4 (mission B) : serveur du social (amis, envoi de titres, groupes, mode couple, invitation, premiers 100).
-- Plan : docs/lot4-plan.md §1 à §5 ; contrat des RPC : docs/lot4-serveur.md ; tests : supabase/tests/lot4_social.sql.
-- Additif : aucune donnée existante n'est touchée (deux colonnes NULLables ajoutées à profils, sans valeur par défaut
-- ni remplissage), aucun réglage de reglages_app, prive.evenement INCHANGÉE (liste blanche : migration à part).
-- Schéma : code « security definer » dans prive (search_path vide), relais public en « security invoker », erreurs
-- stables, aucun accès direct client en écriture aux tables sociales (tout par RPC), sauf couple_balayage (propriétaire).
-- Idempotente : peut être rejouée sans effet.
--
-- 1. Droit au social (prive.verifie existe depuis le lot 2) : premiers 100, social_raison, mon_social.
-- 2. Outils internes : codes aléatoires, débit des échecs, étoiles d'un titre, accord de goûts, titre « net ».
-- 3. Amis : amis, profils.code_ami et partage, RPC.
-- 4. Envois de titres.
-- 5. Groupes.
-- 6. Invitation par lien et mode couple.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Droit au social. Vérifié ET (Flair+ actif OU « premier 100 »). Les comptes @example.com et admin (comptes de
--    test) ont le droit sans occuper de place. Une fois dans prive.premiers_100, un compte y reste.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists prive.premiers_100 (
  user_id uuid primary key references auth.users(id) on delete cascade,
  depuis timestamptz not null default now()
);
alter table prive.premiers_100 enable row level security;
revoke all on prive.premiers_100 from public, anon, authenticated;

-- Nombre de places de l'offre (lisible, pour les tests et pour l'admin).
create or replace function prive.premiers_100_limite() returns int
language sql immutable set search_path = '' as $$ select 100 $$;
revoke all on function prive.premiers_100_limite() from public, anon, authenticated;

-- Raison du droit : 'premier_100', 'flairplus', 'test' (compte @example.com ou admin) ou null (pas de droit).
-- Ordre : non vérifié, déjà premier 100, compte de test, Flair+ actif (ne consomme pas de place), puis attribution
-- d'une place si l'offre est ouverte et qu'il en reste (verrou consultatif : pas de course sur la 100e).
create or replace function prive.social_raison(p_uid uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_mail text; v_offre boolean; v_n int;
begin
  if p_uid is null or not prive.verifie(p_uid) then return null; end if;
  if exists (select 1 from prive.premiers_100 p where p.user_id = p_uid) then return 'premier_100'; end if;
  select lower(coalesce(u.email, '')) into v_mail from auth.users u where u.id = p_uid;
  if v_mail like '%@example.com' or exists (select 1 from public.admins a where a.user_id = p_uid) then return 'test'; end if;
  if prive.flairplus_actif(p_uid) then return 'flairplus'; end if;
  v_offre := coalesce((select r.valeur from public.reglages_app r where r.cle = 'offre_100_premiers'), false);
  if v_offre then
    perform pg_advisory_xact_lock(hashtext('flair_premiers_100'));
    select count(*) into v_n from prive.premiers_100;
    if v_n < prive.premiers_100_limite() then
      insert into prive.premiers_100 (user_id) values (p_uid) on conflict (user_id) do nothing;
      return 'premier_100';
    end if;
  end if;
  -- Tant que Flair+ n'est pas en vente (interrupteur éteint), rien à acheter : le social reste ouvert à tout compte vérifié.
  if not coalesce((select r.valeur from public.reglages_app r where r.cle = 'flairplus_actif'), false) then return 'ouvert'; end if;
  return null;
end $$;
revoke all on function prive.social_raison(uuid) from public, anon, authenticated;

create or replace function prive.social_droit(p_uid uuid) returns boolean
language sql volatile security definer set search_path = '' as $$ select prive.social_raison(p_uid) is not null $$;
revoke all on function prive.social_droit(uuid) from public, anon, authenticated;

-- Gardes : email_non_verifie puis social_reserve (code SQLSTATE 42501 comme lier_partenaire).
create or replace function prive.exiger_verifie(p_uid uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_uid is null then raise exception 'non connecté'; end if;
  if not prive.verifie(p_uid) then raise exception 'email_non_verifie' using errcode = '42501'; end if;
end $$;
revoke all on function prive.exiger_verifie(uuid) from public, anon, authenticated;

create or replace function prive.exiger_social(p_uid uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform prive.exiger_verifie(p_uid);
  if prive.social_raison(p_uid) is null then raise exception 'social_reserve' using errcode = '42501'; end if;
end $$;
revoke all on function prive.exiger_social(uuid) from public, anon, authenticated;

-- { verifie, droit, raison: 'premier_100' | 'flairplus' | 'test' | null, places_restantes }
create or replace function prive.mon_social() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_raison text; v_n int; v_offre boolean;
begin
  if moi is null then raise exception 'non connecté'; end if;
  v_raison := prive.social_raison(moi);
  v_offre := coalesce((select r.valeur from public.reglages_app r where r.cle = 'offre_100_premiers'), false);
  select count(*) into v_n from prive.premiers_100;
  return jsonb_build_object('verifie', prive.verifie(moi), 'droit', v_raison is not null, 'raison', v_raison,
    'places_restantes', case when v_offre then greatest(prive.premiers_100_limite() - v_n, 0) else 0 end);
end $$;
revoke all on function prive.mon_social() from public, anon;
grant execute on function prive.mon_social() to authenticated;
create or replace function public.mon_social() returns jsonb
language sql volatile security invoker set search_path = '' as $$ select prive.mon_social() $$;
revoke all on function public.mon_social() from public, anon;
grant execute on function public.mon_social() to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Outils internes (aucun droit client).
-- ---------------------------------------------------------------------------------------------------------------
-- Code de p_n signes (10 au plus), alphabet de 32 : A-Z sans I ni O, 2-9. Aléa cryptographique.
create or replace function prive.code_alea(p_n int) returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  octets constant int[] := array[0, 1, 2, 3, 4, 5, 7, 9, 10, 11]; -- octets 6 et 8 de l'UUID v4 : bits fixes, écartés
  b bytea := pg_catalog.uuid_send(pg_catalog.gen_random_uuid());
  v_code text := '';
begin
  for i in 1 .. least(greatest(p_n, 1), 10) loop
    v_code := v_code || substr(alphabet, (get_byte(b, octets[i]) % 32) + 1, 1);
  end loop;
  return v_code;
end $$;
revoke all on function prive.code_alea(int) from public, anon, authenticated;

-- Échecs de saisie de code et appels à invitation_info : au plus N par fenêtre, sinon trop_de_demandes.
-- RLS sans politique, aucun droit client. (On ne lève jamais après avoir inscrit un échec : l'erreur annulerait
-- l'inscription ; un code inconnu rend donc null, pas une erreur.)
create table if not exists prive.social_limites (
  id bigserial primary key,
  qui uuid,
  genre text not null,
  cree timestamptz not null default now()
);
alter table prive.social_limites enable row level security;
revoke all on prive.social_limites from public, anon, authenticated;
revoke all on sequence prive.social_limites_id_seq from public, anon, authenticated;
create index if not exists social_limites_idx on prive.social_limites (genre, qui, cree);

create or replace function prive.limite_verifier(p_qui uuid, p_genre text, p_max int, p_fenetre interval) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if (select count(*) from (select 1 from prive.social_limites l
        where l.genre = p_genre and l.qui is not distinct from p_qui and l.cree > now() - p_fenetre limit p_max) x) >= p_max then
    raise exception 'trop_de_demandes';
  end if;
end $$;
revoke all on function prive.limite_verifier(uuid, text, int, interval) from public, anon, authenticated;

create or replace function prive.limite_noter(p_qui uuid, p_genre text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from prive.social_limites l where l.cree < now() - interval '1 day';
  insert into prive.social_limites (qui, genre) values (p_qui, p_genre);
end $$;
revoke all on function prive.limite_noter(uuid, text) from public, anon, authenticated;

-- Étoiles (1 à 4) d'un document de titre : étoiles directes, sinon note sur 10 convertie ; null si non noté.
create or replace function prive.etoiles_de(p_doc jsonb) returns int
language sql immutable set search_path = '' as $$
  select case
    when coalesce(p_doc->>'statut', '') not in ('vu', 'abandon') then null
    when p_doc->>'etoiles' in ('1', '2', '3', '4') then (p_doc->>'etoiles')::int
    when jsonb_typeof(p_doc->'note') in ('number', 'string') and (p_doc->>'note') ~ '^[0-9]+(\.[0-9]+)?$'
         and (p_doc->>'note')::numeric between 1 and 10 then
      case when (p_doc->>'note')::numeric >= 7.75 then 4 when (p_doc->>'note')::numeric >= 5.5 then 3
           when (p_doc->>'note')::numeric >= 3.25 then 2 else 1 end
  end
$$;
revoke all on function prive.etoiles_de(jsonb) from public, anon, authenticated;

-- Clé d'un titre commune à deux personnes : « media:id » TMDB, sinon l'identifiant du document.
create or replace function prive.cle_titre(p_id text, p_doc jsonb) returns text
language sql immutable set search_path = '' as $$
  select coalesce((p_doc->'tmdb'->>'media') || ':' || (p_doc->'tmdb'->>'id'), p_id)
$$;
revoke all on function prive.cle_titre(text, jsonb) from public, anon, authenticated;

-- Accord de goûts entre deux personnes : n = titres notés par les deux ; pct = 100 × (1 − écart moyen d'étoiles / 3).
-- Ne lit que les étoiles agrégées, jamais ne les rend titre par titre.
create or replace function prive.accord(p_a uuid, p_b uuid) returns table (n int, pct int)
language sql stable security definer set search_path = '' as $$
  with ra as (select distinct on (prive.cle_titre(t.id, t.doc)) prive.cle_titre(t.id, t.doc) as k, prive.etoiles_de(t.doc) as s
              from public.titres t where t.user_id = p_a order by prive.cle_titre(t.id, t.doc), t.maj desc),
       rb as (select distinct on (prive.cle_titre(t.id, t.doc)) prive.cle_titre(t.id, t.doc) as k, prive.etoiles_de(t.doc) as s
              from public.titres t where t.user_id = p_b order by prive.cle_titre(t.id, t.doc), t.maj desc),
       j as (select abs(ra.s - rb.s) as d from ra join rb on rb.k = ra.k where ra.s is not null and rb.s is not null)
  select count(*)::int, case when count(*) = 0 then null else round(100 * (1 - avg(j.d) / 3.0))::int end from j
$$;
revoke all on function prive.accord(uuid, uuid) from public, anon, authenticated;

-- Titre « net » : seuls id, titre, annee, type, poster (chemin TMDB) et tmdb sont gardés ; 8 Ko au plus à l'entrée.
create or replace function prive.titre_net(p_titre jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare v_id text; v_nom text;
begin
  if p_titre is null or jsonb_typeof(p_titre) <> 'object' or octet_length(p_titre::text) > 8192 then
    raise exception 'titre_invalide';
  end if;
  if coalesce(jsonb_typeof(p_titre->'id'), '') <> 'string' or coalesce(jsonb_typeof(p_titre->'titre'), '') <> 'string' then
    raise exception 'titre_invalide';
  end if;
  v_id := p_titre->>'id';
  v_nom := p_titre->>'titre';
  if char_length(v_id) not between 1 and 80 or char_length(btrim(v_nom)) not between 1 and 200 then
    raise exception 'titre_invalide';
  end if;
  return jsonb_strip_nulls(jsonb_build_object(
    'id', v_id,
    'titre', btrim(v_nom),
    'annee', case when (p_titre->>'annee') ~ '^[0-9]{4}$' then (p_titre->>'annee')::int end,
    'type', case when p_titre->>'type' in ('film', 'serie', 'movie', 'tv') then p_titre->>'type' end,
    'poster', case when coalesce(jsonb_typeof(p_titre->'poster'), '') = 'string'
                    and (p_titre->>'poster') ~ '^(/[A-Za-z0-9._/-]{1,100}|https://image\.tmdb\.org/[A-Za-z0-9._/-]{1,150})$'
                   then p_titre->>'poster' end,
    'tmdb', case when coalesce(jsonb_typeof(p_titre->'tmdb'), '') = 'object'
                  and (p_titre->'tmdb'->>'id') ~ '^[0-9]{1,9}$' and (p_titre->'tmdb'->>'media') in ('movie', 'tv')
                 then jsonb_build_object('id', (p_titre->'tmdb'->>'id')::int, 'media', p_titre->'tmdb'->>'media') end));
end $$;
revoke all on function prive.titre_net(jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Amis. Table amis (a < b), lisible par a ou b, jamais écrite par un client.
--    profils.code_ami et profils.partage : colonnes NULLables, SANS valeur par défaut ni remplissage (aucune ligne
--    existante n'est modifiée). Le code est créé à la demande par mon_code_ami() ; le client n'a aucun droit
--    d'écriture sur ces colonnes (les droits de profils sont par colonnes depuis le lot 2).
-- ---------------------------------------------------------------------------------------------------------------
alter table public.profils add column if not exists code_ami text;
alter table public.profils add column if not exists partage jsonb;
create unique index if not exists profils_code_ami_key on public.profils (code_ami) where code_ami is not null;

create table if not exists public.amis (
  a uuid not null references auth.users(id) on delete cascade,
  b uuid not null references auth.users(id) on delete cascade,
  cree timestamptz not null default now(),
  primary key (a, b),
  constraint amis_ordre check (a < b)
);
alter table public.amis enable row level security;
revoke all on public.amis from public, anon, authenticated;
grant select on public.amis to authenticated;
drop policy if exists "amitié lisible par ses deux personnes" on public.amis;
create policy "amitié lisible par ses deux personnes" on public.amis for select to authenticated
  using (a = (select auth.uid()) or b = (select auth.uid()));
create index if not exists amis_b_idx on public.amis (b);

-- Mon code d'ami (6 signes, distinct de code_partage), créé au premier appel.
create or replace function prive.mon_code_ami() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_code text; v_essai int := 0;
begin
  if moi is null then raise exception 'non connecté'; end if;
  select p.code_ami into v_code from public.profils p where p.user_id = moi;
  if not found then raise exception 'profil_absent'; end if;
  while v_code is null and v_essai < 8 loop
    v_essai := v_essai + 1;
    begin
      update public.profils p set code_ami = prive.code_alea(6) where p.user_id = moi and p.code_ami is null
      returning p.code_ami into v_code;
      if v_code is null then select p.code_ami into v_code from public.profils p where p.user_id = moi; end if;
    exception when unique_violation then v_code := null;
    end;
  end loop;
  if v_code is null then raise exception 'code_indisponible'; end if;
  return v_code;
end $$;
revoke all on function prive.mon_code_ami() from public, anon;
grant execute on function prive.mon_code_ami() to authenticated;
create or replace function public.mon_code_ami() returns text
language sql volatile security invoker set search_path = '' as $$ select prive.mon_code_ami() $$;
revoke all on function public.mon_code_ami() from public, anon;
grant execute on function public.mon_code_ami() to authenticated;

-- Ajouter un ami par son code : réciproque et immédiat (le code vaut consentement), 200 amis au plus.
-- Rend { ami, prenom, deja } ou null si le code est inconnu. 20 codes faux par heure au plus (trop_de_demandes).
create or replace function prive.ajouter_ami(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_autre uuid; v_nom text; v_ajout int;
begin
  perform prive.exiger_social(moi);
  perform prive.limite_verifier(moi, 'code_ami', 20, interval '1 hour');
  select p.user_id, p.prenom into v_autre, v_nom from public.profils p
  where p.code_ami = upper(btrim(coalesce(p_code, ''))) and p.code_ami is not null;
  if v_autre is null or v_autre = moi then
    perform prive.limite_noter(moi, 'code_ami');
    return null;
  end if;
  if not prive.verifie(v_autre) then raise exception 'email_non_verifie' using errcode = '42501'; end if;
  if exists (select 1 from public.amis x where x.a = least(moi, v_autre) and x.b = greatest(moi, v_autre)) then
    return jsonb_build_object('ami', v_autre, 'prenom', v_nom, 'deja', true);
  end if;
  if (select count(*) from public.amis x where x.a = moi or x.b = moi) >= 200
     or (select count(*) from public.amis x where x.a = v_autre or x.b = v_autre) >= 200 then
    raise exception 'trop_d_amis';
  end if;
  insert into public.amis (a, b) values (least(moi, v_autre), greatest(moi, v_autre)) on conflict do nothing;
  get diagnostics v_ajout = row_count;
  return jsonb_build_object('ami', v_autre, 'prenom', v_nom, 'deja', v_ajout = 0);
end $$;
revoke all on function prive.ajouter_ami(text) from public, anon;
grant execute on function prive.ajouter_ami(text) to authenticated;
create or replace function public.ajouter_ami(p_code text) returns jsonb
language sql volatile security invoker set search_path = '' as $$ select prive.ajouter_ami(p_code) $$;
revoke all on function public.ajouter_ami(text) from public, anon;
grant execute on function public.ajouter_ami(text) to authenticated;

create or replace function prive.retirer_ami(p_ami uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
  perform prive.exiger_verifie(moi);
  delete from public.amis x where x.a = least(moi, p_ami) and x.b = greatest(moi, p_ami);
end $$;
revoke all on function prive.retirer_ami(uuid) from public, anon;
grant execute on function prive.retirer_ami(uuid) to authenticated;
create or replace function public.retirer_ami(p_ami uuid) returns void
language sql volatile security invoker set search_path = '' as $$ select prive.retirer_ami(p_ami) $$;
revoke all on function public.retirer_ami(uuid) from public, anon;
grant execute on function public.retirer_ami(uuid) to authenticated;

-- [{ ami, prenom, archetype, depuis }]
create or replace function prive.mes_amis() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
  perform prive.exiger_verifie(moi);
  return coalesce((
    select jsonb_agg(jsonb_build_object('ami', f.ami, 'prenom', p.prenom, 'archetype', p.partage->>'archetype', 'depuis', f.cree)
                     order by lower(p.prenom), f.ami)
    from (select case when x.a = moi then x.b else x.a end as ami, x.cree
          from public.amis x where x.a = moi or x.b = moi) f
    join public.profils p on p.user_id = f.ami), '[]'::jsonb);
end $$;
revoke all on function prive.mes_amis() from public, anon;
grant execute on function prive.mes_amis() to authenticated;
create or replace function public.mes_amis() returns jsonb
language sql stable security invoker set search_path = '' as $$ select prive.mes_amis() $$;
revoke all on function public.mes_amis() from public, anon;
grant execute on function public.mes_amis() to authenticated;

-- Ce que je publie à mes amis : adn (13 traits numériques au plus), archetype, phrase, avatar. 4 Ko au plus, le
-- reste est jeté. Jamais mes notes.
create or replace function prive.publier_partage(p_partage jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_net jsonb;
begin
  perform prive.exiger_verifie(moi);
  if p_partage is null or jsonb_typeof(p_partage) <> 'object' or octet_length(p_partage::text) > 4096 then
    raise exception 'partage_invalide';
  end if;
  if p_partage->'adn' is not null then
    if jsonb_typeof(p_partage->'adn') <> 'object' then raise exception 'partage_invalide'; end if;
    if (select count(*) from jsonb_each(p_partage->'adn')) > 13
       or exists (select 1 from jsonb_each(p_partage->'adn') e where jsonb_typeof(e.value) <> 'number') then
      raise exception 'partage_invalide';
    end if;
  end if;
  if (p_partage->'archetype' is not null and (jsonb_typeof(p_partage->'archetype') <> 'string' or char_length(p_partage->>'archetype') > 60))
     or (p_partage->'phrase' is not null and (jsonb_typeof(p_partage->'phrase') <> 'string' or char_length(p_partage->>'phrase') > 280))
     or (p_partage->'avatar' is not null and jsonb_typeof(p_partage->'avatar') not in ('string', 'object')) then
    raise exception 'partage_invalide';
  end if;
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into v_net
  from jsonb_each(p_partage) e where e.key in ('adn', 'archetype', 'phrase', 'avatar');
  update public.profils p set partage = v_net where p.user_id = moi;
end $$;
revoke all on function prive.publier_partage(jsonb) from public, anon;
grant execute on function prive.publier_partage(jsonb) to authenticated;
create or replace function public.publier_partage(p_partage jsonb) returns void
language sql volatile security invoker set search_path = '' as $$ select prive.publier_partage(p_partage) $$;
revoke all on function public.publier_partage(jsonb) from public, anon;
grant execute on function public.publier_partage(jsonb) to authenticated;

-- Fiche d'un ami : { prenom, partage, adores: [≤12 { id, titre, annee, type }], communs, accord_pct }.
-- adores = ses titres à 4 étoiles (le plus récent d'abord). communs = titres notés par nous deux ; accord_pct est
-- null sous 5 titres communs. Jamais le document complet ni une note fine. Erreur pas_ami si pas ami.
create or replace function prive.ami_fiche(p_ami uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_nom text; v_partage jsonb; v_n int; v_pct int;
begin
  perform prive.exiger_verifie(moi);
  if not exists (select 1 from public.amis x where x.a = least(moi, p_ami) and x.b = greatest(moi, p_ami)) then
    raise exception 'pas_ami';
  end if;
  select p.prenom, p.partage into v_nom, v_partage from public.profils p where p.user_id = p_ami;
  select a.n, a.pct into v_n, v_pct from prive.accord(moi, p_ami) a;
  return jsonb_build_object(
    'prenom', v_nom, 'partage', v_partage,
    'adores', coalesce((
      select jsonb_agg(jsonb_build_object('id', z.id, 'titre', z.titre, 'annee', z.annee, 'type', z.type))
      from (select t.id, t.doc->>'titre' as titre,
                   case when (t.doc->>'annee') ~ '^[0-9]{4}$' then (t.doc->>'annee')::int end as annee,
                   coalesce(t.doc->>'type', t.doc->'tmdb'->>'media') as type
            from public.titres t
            where t.user_id = p_ami and prive.etoiles_de(t.doc) = 4 and t.doc->>'titre' is not null
            order by t.maj desc, t.id limit 12) z), '[]'::jsonb),
    'communs', coalesce(v_n, 0),
    'accord_pct', case when coalesce(v_n, 0) >= 5 then v_pct end);
end $$;
revoke all on function prive.ami_fiche(uuid) from public, anon;
grant execute on function prive.ami_fiche(uuid) to authenticated;
create or replace function public.ami_fiche(p_ami uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$ select prive.ami_fiche(p_ami) $$;
revoke all on function public.ami_fiche(uuid) from public, anon;
grant execute on function public.ami_fiche(uuid) to authenticated;

-- « X % de goûts communs » avec un ami ou avec mon partenaire : { pct, n } ; pct est null sous 5 titres communs.
create or replace function prive.gouts_communs(p_autre uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_n int; v_pct int;
begin
  perform prive.exiger_verifie(moi);
  if not (exists (select 1 from public.amis x where x.a = least(moi, p_autre) and x.b = greatest(moi, p_autre))
          or exists (select 1 from public.profils p where p.user_id = moi and p.partenaire = p_autre)) then
    raise exception 'pas_ami';
  end if;
  select a.n, a.pct into v_n, v_pct from prive.accord(moi, p_autre) a;
  return jsonb_build_object('pct', case when coalesce(v_n, 0) >= 5 then v_pct end, 'n', coalesce(v_n, 0));
end $$;
revoke all on function prive.gouts_communs(uuid) from public, anon;
grant execute on function prive.gouts_communs(uuid) to authenticated;
create or replace function public.gouts_communs(p_autre uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$ select prive.gouts_communs(p_autre) $$;
revoke all on function public.gouts_communs(uuid) from public, anon;
grant execute on function public.gouts_communs(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Envoyer un titre à un ami. Lisible par l'expéditeur et le destinataire, écrit par RPC seulement.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.envois (
  id bigint generated always as identity primary key,
  de uuid not null references auth.users(id) on delete cascade,
  a uuid not null references auth.users(id) on delete cascade,
  titre_id text not null check (char_length(titre_id) between 1 and 80),
  titre jsonb not null check (jsonb_typeof(titre) = 'object' and octet_length(titre::text) <= 4096),
  mot text not null default '' check (char_length(mot) <= 140),
  cree timestamptz not null default now(),
  lu boolean not null default false
);
alter table public.envois enable row level security;
revoke all on public.envois from public, anon, authenticated;
revoke all on sequence public.envois_id_seq from public, anon, authenticated;
grant select on public.envois to authenticated;
drop policy if exists "envoi lisible par l'expéditeur et le destinataire" on public.envois;
create policy "envoi lisible par l'expéditeur et le destinataire" on public.envois for select to authenticated
  using (de = (select auth.uid()) or a = (select auth.uid()));
create index if not exists envois_de_idx on public.envois (de, cree desc);
create index if not exists envois_a_idx on public.envois (a, cree desc);

-- Envoi à un ami : droit social, amis seulement, mot de 140 signes au plus (mot_trop_long), 20 envois par 24 h
-- (trop_d_envois). Le mot est du texte brut : jamais interprété en HTML (l'interface l'affiche comme texte).
create or replace function prive.envoyer_titre(p_ami uuid, p_titre jsonb, p_mot text default '') returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_titre jsonb; v_mot text := btrim(coalesce(p_mot, '')); v_id bigint;
begin
  perform prive.exiger_social(moi);
  if not exists (select 1 from public.amis x where x.a = least(moi, p_ami) and x.b = greatest(moi, p_ami)) then
    raise exception 'pas_ami';
  end if;
  if char_length(v_mot) > 140 then raise exception 'mot_trop_long'; end if;
  v_titre := prive.titre_net(p_titre);
  if (select count(*) from public.envois e where e.de = moi and e.cree > now() - interval '24 hours') >= 20 then
    raise exception 'trop_d_envois';
  end if;
  insert into public.envois (de, a, titre_id, titre, mot) values (moi, p_ami, v_titre->>'id', v_titre, v_mot)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function prive.envoyer_titre(uuid, jsonb, text) from public, anon;
grant execute on function prive.envoyer_titre(uuid, jsonb, text) to authenticated;
create or replace function public.envoyer_titre(p_ami uuid, p_titre jsonb, p_mot text default '') returns bigint
language sql volatile security invoker set search_path = '' as $$ select prive.envoyer_titre(p_ami, p_titre, p_mot) $$;
revoke all on function public.envoyer_titre(uuid, jsonb, text) from public, anon;
grant execute on function public.envoyer_titre(uuid, jsonb, text) to authenticated;

-- [{ id, de, de_prenom, a, a_prenom, titre, mot, cree, lu }], les 100 derniers, du plus récent au plus ancien.
create or replace function prive.mes_envois() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
  perform prive.exiger_verifie(moi);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', z.id, 'de', z.de, 'de_prenom', z.de_prenom, 'a', z.a, 'a_prenom', z.a_prenom,
                                        'titre', z.titre, 'mot', z.mot, 'cree', z.cree, 'lu', z.lu) order by z.cree desc, z.id desc)
    from (select e.*, pd.prenom as de_prenom, pa.prenom as a_prenom
          from public.envois e
          left join public.profils pd on pd.user_id = e.de
          left join public.profils pa on pa.user_id = e.a
          where e.de = moi or e.a = moi order by e.cree desc, e.id desc limit 100) z), '[]'::jsonb);
end $$;
revoke all on function prive.mes_envois() from public, anon;
grant execute on function prive.mes_envois() to authenticated;
create or replace function public.mes_envois() returns jsonb
language sql stable security invoker set search_path = '' as $$ select prive.mes_envois() $$;
revoke all on function public.mes_envois() from public, anon;
grant execute on function public.mes_envois() to authenticated;

-- Marquer un envoi reçu comme lu (le destinataire seul ; introuvable sinon).
create or replace function prive.envoi_lu(p_id bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
  perform prive.exiger_verifie(moi);
  update public.envois e set lu = true where e.id = p_id and e.a = moi;
  if not found then raise exception 'introuvable'; end if;
end $$;
revoke all on function prive.envoi_lu(bigint) from public, anon;
grant execute on function prive.envoi_lu(bigint) to authenticated;
create or replace function public.envoi_lu(p_id bigint) returns void
language sql volatile security invoker set search_path = '' as $$ select prive.envoi_lu(p_id) $$;
revoke all on function public.envoi_lu(bigint) from public, anon;
grant execute on function public.envoi_lu(bigint) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Groupes (2 à 8 membres, 5 groupes au plus par personne). Lisibles par les membres, écrits par RPC seulement.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.groupes (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (char_length(nom) between 1 and 40),
  code text not null unique,
  cree_par uuid references auth.users(id) on delete set null,
  cree timestamptz not null default now()
);
create table if not exists public.groupe_membres (
  groupe uuid not null references public.groupes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'membre' check (role in ('createur', 'membre')),
  depuis timestamptz not null default now(),
  primary key (groupe, user_id)
);
create table if not exists public.groupe_titres (
  groupe uuid not null references public.groupes(id) on delete cascade,
  titre_id text not null check (char_length(titre_id) between 1 and 80),
  titre jsonb not null check (jsonb_typeof(titre) = 'object' and octet_length(titre::text) <= 4096),
  ajoute_par uuid references auth.users(id) on delete set null,
  cree timestamptz not null default now(),
  primary key (groupe, titre_id)
);
create index if not exists groupe_membres_user_idx on public.groupe_membres (user_id);
create index if not exists groupes_cree_par_idx on public.groupes (cree_par);
create index if not exists groupe_titres_ajoute_par_idx on public.groupe_titres (ajoute_par);

-- Appartenance de la personne connectée à un groupe (évite la récursion des politiques sur groupe_membres).
create or replace function prive.est_membre(p_groupe uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.groupe_membres m where m.groupe = p_groupe and m.user_id = (select auth.uid()))
$$;
revoke all on function prive.est_membre(uuid) from public, anon;
grant execute on function prive.est_membre(uuid) to authenticated;

alter table public.groupes enable row level security;
alter table public.groupe_membres enable row level security;
alter table public.groupe_titres enable row level security;
revoke all on public.groupes, public.groupe_membres, public.groupe_titres from public, anon, authenticated;
grant select on public.groupes, public.groupe_membres, public.groupe_titres to authenticated;
drop policy if exists "groupe lisible par ses membres" on public.groupes;
create policy "groupe lisible par ses membres" on public.groupes for select to authenticated
  using (prive.est_membre(id));
drop policy if exists "membres lisibles par les membres du groupe" on public.groupe_membres;
create policy "membres lisibles par les membres du groupe" on public.groupe_membres for select to authenticated
  using (prive.est_membre(groupe));
drop policy if exists "titres du groupe lisibles par ses membres" on public.groupe_titres;
create policy "titres du groupe lisibles par ses membres" on public.groupe_titres for select to authenticated
  using (prive.est_membre(groupe));

-- Création : droit social, nom de 1 à 40 signes (nom_invalide), 5 groupes au plus (trop_de_groupes).
-- Rend { id, code }.
create or replace function prive.groupe_creer(p_nom text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_nom text := btrim(coalesce(p_nom, '')); v_id uuid; v_code text; v_essai int := 0;
begin
  perform prive.exiger_social(moi);
  if char_length(v_nom) not between 1 and 40 then raise exception 'nom_invalide'; end if;
  perform pg_advisory_xact_lock(hashtext('flair_groupes_' || moi::text));
  if (select count(*) from public.groupe_membres m where m.user_id = moi) >= 5 then raise exception 'trop_de_groupes'; end if;
  while v_id is null and v_essai < 8 loop
    v_essai := v_essai + 1;
    v_code := prive.code_alea(8);
    insert into public.groupes (nom, code, cree_par) values (v_nom, v_code, moi)
    on conflict (code) do nothing returning id into v_id;
  end loop;
  if v_id is null then raise exception 'code_indisponible'; end if;
  insert into public.groupe_membres (groupe, user_id, role) values (v_id, moi, 'createur');
  return jsonb_build_object('id', v_id, 'code', v_code);
end $$;
revoke all on function prive.groupe_creer(text) from public, anon;
grant execute on function prive.groupe_creer(text) to authenticated;
create or replace function public.groupe_creer(p_nom text) returns jsonb
language sql volatile security invoker set search_path = '' as $$ select prive.groupe_creer(p_nom) $$;
revoke all on function public.groupe_creer(text) from public, anon;
grant execute on function public.groupe_creer(text) to authenticated;

-- Adhésion par code : droit social ; null si le code est inconnu (20 codes faux par heure au plus) ; groupe_plein
-- à 8 membres ; trop_de_groupes à 5 groupes. Rend { id, nom } (déjà membre : rend le groupe sans rien changer).
create or replace function prive.groupe_rejoindre(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_id uuid; v_nom text;
begin
  perform prive.exiger_social(moi);
  perform prive.limite_verifier(moi, 'code_groupe', 20, interval '1 hour');
  select g.id, g.nom into v_id, v_nom from public.groupes g where g.code = upper(btrim(coalesce(p_code, '')));
  if v_id is null then
    perform prive.limite_noter(moi, 'code_groupe');
    return null;
  end if;
  perform pg_advisory_xact_lock(hashtext('flair_groupe_' || v_id::text));
  if exists (select 1 from public.groupe_membres m where m.groupe = v_id and m.user_id = moi) then
    return jsonb_build_object('id', v_id, 'nom', v_nom);
  end if;
  perform pg_advisory_xact_lock(hashtext('flair_groupes_' || moi::text));
  if (select count(*) from public.groupe_membres m where m.user_id = moi) >= 5 then raise exception 'trop_de_groupes'; end if;
  if (select count(*) from public.groupe_membres m where m.groupe = v_id) >= 8 then raise exception 'groupe_plein'; end if;
  insert into public.groupe_membres (groupe, user_id, role) values (v_id, moi, 'membre');
  return jsonb_build_object('id', v_id, 'nom', v_nom);
end $$;
revoke all on function prive.groupe_rejoindre(text) from public, anon;
grant execute on function prive.groupe_rejoindre(text) to authenticated;
create or replace function public.groupe_rejoindre(p_code text) returns jsonb
language sql volatile security invoker set search_path = '' as $$ select prive.groupe_rejoindre(p_code) $$;
revoke all on function public.groupe_rejoindre(text) from public, anon;
grant execute on function public.groupe_rejoindre(text) to authenticated;

-- Départ : le dernier qui part supprime le groupe ; si le créateur part, le plus ancien membre devient créateur.
create or replace function prive.groupe_quitter(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_role text; v_suivant uuid;
begin
  perform prive.exiger_verifie(moi);
  perform pg_advisory_xact_lock(hashtext('flair_groupe_' || p_id::text));
  select m.role into v_role from public.groupe_membres m where m.groupe = p_id and m.user_id = moi;
  if not found then raise exception 'pas_membre'; end if;
  delete from public.groupe_membres m where m.groupe = p_id and m.user_id = moi;
  select m.user_id into v_suivant from public.groupe_membres m where m.groupe = p_id order by m.depuis, m.user_id limit 1;
  if v_suivant is null then
    delete from public.groupes g where g.id = p_id;
  elsif v_role = 'createur' then
    update public.groupe_membres m set role = 'createur' where m.groupe = p_id and m.user_id = v_suivant;
    update public.groupes g set cree_par = v_suivant where g.id = p_id;
  end if;
end $$;
revoke all on function prive.groupe_quitter(uuid) from public, anon;
grant execute on function prive.groupe_quitter(uuid) to authenticated;
create or replace function public.groupe_quitter(p_id uuid) returns void
language sql volatile security invoker set search_path = '' as $$ select prive.groupe_quitter(p_id) $$;
revoke all on function public.groupe_quitter(uuid) from public, anon;
grant execute on function public.groupe_quitter(uuid) to authenticated;

-- Retrait d'un membre par le créateur (pas_createur sinon ; pas_membre si la cible n'est pas du groupe).
create or replace function prive.groupe_retirer_membre(p_id uuid, p_user uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
  perform prive.exiger_verifie(moi);
  if not exists (select 1 from public.groupe_membres m where m.groupe = p_id and m.user_id = moi and m.role = 'createur') then
    raise exception 'pas_createur';
  end if;
  if p_user = moi then raise exception 'pas_createur'; end if;
  delete from public.groupe_membres m where m.groupe = p_id and m.user_id = p_user;
  if not found then raise exception 'pas_membre'; end if;
end $$;
revoke all on function prive.groupe_retirer_membre(uuid, uuid) from public, anon;
grant execute on function prive.groupe_retirer_membre(uuid, uuid) to authenticated;
create or replace function public.groupe_retirer_membre(p_id uuid, p_user uuid) returns void
language sql volatile security invoker set search_path = '' as $$ select prive.groupe_retirer_membre(p_id, p_user) $$;
revoke all on function public.groupe_retirer_membre(uuid, uuid) from public, anon;
grant execute on function public.groupe_retirer_membre(uuid, uuid) to authenticated;

-- Ajouter un titre à la liste du groupe (droit social, membre) : 200 titres au plus (trop_de_titres).
create or replace function prive.groupe_ajouter_titre(p_id uuid, p_titre jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_titre jsonb;
begin
  perform prive.exiger_social(moi);
  if not exists (select 1 from public.groupe_membres m where m.groupe = p_id and m.user_id = moi) then raise exception 'pas_membre'; end if;
  v_titre := prive.titre_net(p_titre);
  if (select count(*) from public.groupe_titres t where t.groupe = p_id) >= 200 then raise exception 'trop_de_titres'; end if;
  insert into public.groupe_titres (groupe, titre_id, titre, ajoute_par) values (p_id, v_titre->>'id', v_titre, moi)
  on conflict (groupe, titre_id) do nothing;
end $$;
revoke all on function prive.groupe_ajouter_titre(uuid, jsonb) from public, anon;
grant execute on function prive.groupe_ajouter_titre(uuid, jsonb) to authenticated;
create or replace function public.groupe_ajouter_titre(p_id uuid, p_titre jsonb) returns void
language sql volatile security invoker set search_path = '' as $$ select prive.groupe_ajouter_titre(p_id, p_titre) $$;
revoke all on function public.groupe_ajouter_titre(uuid, jsonb) from public, anon;
grant execute on function public.groupe_ajouter_titre(uuid, jsonb) to authenticated;

-- Retirer un titre de la liste : par qui l'a ajouté ou par le créateur (interdit sinon).
create or replace function prive.groupe_retirer_titre(p_id uuid, p_titre_id text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_par uuid; v_createur boolean;
begin
  perform prive.exiger_verifie(moi);
  select (m.role = 'createur') into v_createur from public.groupe_membres m where m.groupe = p_id and m.user_id = moi;
  if not found then raise exception 'pas_membre'; end if;
  select t.ajoute_par into v_par from public.groupe_titres t where t.groupe = p_id and t.titre_id = p_titre_id;
  if not found then return; end if;
  if not v_createur and v_par is distinct from moi then raise exception 'interdit'; end if;
  delete from public.groupe_titres t where t.groupe = p_id and t.titre_id = p_titre_id;
end $$;
revoke all on function prive.groupe_retirer_titre(uuid, text) from public, anon;
grant execute on function prive.groupe_retirer_titre(uuid, text) to authenticated;
create or replace function public.groupe_retirer_titre(p_id uuid, p_titre_id text) returns void
language sql volatile security invoker set search_path = '' as $$ select prive.groupe_retirer_titre(p_id, p_titre_id) $$;
revoke all on function public.groupe_retirer_titre(uuid, text) from public, anon;
grant execute on function public.groupe_retirer_titre(uuid, text) to authenticated;

-- Mes groupes : [{ id, nom, code, cree_par, membres: [{ user, prenom, role }], titres: [{ titre_id, titre, ajoute_par, cree }] }].
create or replace function prive.mes_groupes() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
  perform prive.exiger_verifie(moi);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', g.id, 'nom', g.nom, 'code', g.code, 'cree_par', g.cree_par,
      'membres', (select coalesce(jsonb_agg(jsonb_build_object('user', m.user_id, 'prenom', p.prenom, 'role', m.role)
                                            order by m.depuis, m.user_id), '[]'::jsonb)
                  from public.groupe_membres m left join public.profils p on p.user_id = m.user_id where m.groupe = g.id),
      'titres', (select coalesce(jsonb_agg(jsonb_build_object('titre_id', t.titre_id, 'titre', t.titre, 'ajoute_par', t.ajoute_par,
                                                              'cree', t.cree) order by t.cree desc, t.titre_id), '[]'::jsonb)
                 from public.groupe_titres t where t.groupe = g.id)) order by g.cree, g.id)
    from public.groupes g
    where exists (select 1 from public.groupe_membres m where m.groupe = g.id and m.user_id = moi)), '[]'::jsonb);
end $$;
revoke all on function prive.mes_groupes() from public, anon;
grant execute on function prive.mes_groupes() to authenticated;
create or replace function public.mes_groupes() returns jsonb
language sql stable security invoker set search_path = '' as $$ select prive.mes_groupes() $$;
revoke all on function public.mes_groupes() from public, anon;
grant execute on function public.mes_groupes() to authenticated;

-- Contraintes du groupe : { membres: [{ user, prenom }], a_eviter: [ids], deja_vus: [ids] }.
-- a_eviter : titres qu'au moins un membre détesterait (1 étoile ou « refuse ») ; deja_vus : titres déjà vus par au
-- moins un membre. Chaque liste est triée et dédoublonnée, sans lien avec une personne : on ne sait jamais qui.
-- Les listes contiennent l'identifiant du titre et sa clé TMDB (« movie:123 ») quand elle existe.
create or replace function prive.groupe_contraintes(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
  perform prive.exiger_verifie(moi);
  if not exists (select 1 from public.groupe_membres m where m.groupe = p_id and m.user_id = moi) then raise exception 'pas_membre'; end if;
  return jsonb_build_object(
    'membres', coalesce((select jsonb_agg(jsonb_build_object('user', m.user_id, 'prenom', p.prenom) order by m.depuis, m.user_id)
                         from public.groupe_membres m left join public.profils p on p.user_id = m.user_id where m.groupe = p_id), '[]'::jsonb),
    'a_eviter', coalesce((
      select jsonb_agg(z.k order by z.k) from (
        select distinct k from (
          select t.id as k from public.titres t join public.groupe_membres m on m.user_id = t.user_id
            where m.groupe = p_id and (t.doc->>'statut' = 'refuse' or prive.etoiles_de(t.doc) = 1)
          union all
          select (t.doc->'tmdb'->>'media') || ':' || (t.doc->'tmdb'->>'id') from public.titres t join public.groupe_membres m on m.user_id = t.user_id
            where m.groupe = p_id and (t.doc->>'statut' = 'refuse' or prive.etoiles_de(t.doc) = 1)) y
        where k is not null) z), '[]'::jsonb),
    'deja_vus', coalesce((
      select jsonb_agg(z.k order by z.k) from (
        select distinct k from (
          select t.id as k from public.titres t join public.groupe_membres m on m.user_id = t.user_id
            where m.groupe = p_id and t.doc->>'statut' in ('vu', 'deja_vu', 'abandon')
          union all
          select (t.doc->'tmdb'->>'media') || ':' || (t.doc->'tmdb'->>'id') from public.titres t join public.groupe_membres m on m.user_id = t.user_id
            where m.groupe = p_id and t.doc->>'statut' in ('vu', 'deja_vu', 'abandon')) y
        where k is not null) z), '[]'::jsonb));
end $$;
revoke all on function prive.groupe_contraintes(uuid) from public, anon;
grant execute on function prive.groupe_contraintes(uuid) to authenticated;
create or replace function public.groupe_contraintes(p_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$ select prive.groupe_contraintes(p_id) $$;
revoke all on function public.groupe_contraintes(uuid) from public, anon;
grant execute on function public.groupe_contraintes(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 6. Invitation par lien et mode couple.
-- ---------------------------------------------------------------------------------------------------------------
-- Écran d'arrivée par lien : le prénom de la personne qui invite, rien d'autre. Le code est un code de partage
-- (partenaire) ou un code d'ami. null si inconnu. Ouverte à anon ; débit global : 300 appels par 10 minutes.
create or replace function prive.invitation_info(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_code text := upper(btrim(coalesce(p_code, ''))); v_nom text;
begin
  perform prive.limite_verifier(null, 'invitation', 300, interval '10 minutes');
  perform prive.limite_noter(null, 'invitation');
  if char_length(v_code) not between 4 and 16 then return null; end if;
  select p.prenom into v_nom from public.profils p where p.code_partage = v_code or p.code_ami = v_code limit 1;
  if not found then return null; end if;
  return jsonb_build_object('prenom', v_nom);
end $$;
revoke all on function prive.invitation_info(text) from public;
grant execute on function prive.invitation_info(text) to anon, authenticated;
create or replace function public.invitation_info(p_code text) returns jsonb
language sql volatile security invoker set search_path = '' as $$ select prive.invitation_info(p_code) $$;
revoke all on function public.invitation_info(text) from public;
grant execute on function public.invitation_info(text) to anon, authenticated;

-- Balayage du mode couple : un oui ou un non par titre, lisible et modifiable par son propriétaire seul.
create table if not exists public.couple_balayage (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titre_id text not null check (char_length(titre_id) between 1 and 80),
  oui boolean not null,
  titre jsonb not null check (jsonb_typeof(titre) = 'object' and octet_length(titre::text) <= 4096),
  maj timestamptz not null default now(),
  primary key (user_id, titre_id)
);
alter table public.couple_balayage enable row level security;
revoke all on public.couple_balayage from public, anon, authenticated;
grant select, insert, update, delete on public.couple_balayage to authenticated;
drop policy if exists "balayage lisible par son propriétaire" on public.couple_balayage;
create policy "balayage lisible par son propriétaire" on public.couple_balayage for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "balayage créé par son propriétaire" on public.couple_balayage;
create policy "balayage créé par son propriétaire" on public.couple_balayage for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists "balayage modifié par son propriétaire" on public.couple_balayage;
create policy "balayage modifié par son propriétaire" on public.couple_balayage for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "balayage supprimé par son propriétaire" on public.couple_balayage;
create policy "balayage supprimé par son propriétaire" on public.couple_balayage for delete to authenticated
  using (user_id = (select auth.uid()));

-- Matchs : titres où LES DEUX partenaires ont dit oui, et rien d'autre (jamais le refus de l'autre, jamais un oui
-- seul). [{ titre_id, titre }]. Vide sans partenaire (et donc vide dès que le lien est défait).
create or replace function prive.couple_matchs() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_autre uuid;
begin
  if moi is null then raise exception 'non connecté'; end if;
  select p.partenaire into v_autre from public.profils p where p.user_id = moi;
  if v_autre is null
     or not exists (select 1 from public.profils q where q.user_id = v_autre and q.partenaire = moi) then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('titre_id', x.titre_id, 'titre', x.titre) order by x.maj desc, x.titre_id)
    from (select m.titre_id, m.titre, greatest(m.maj, o.maj) as maj
          from public.couple_balayage m
          join public.couple_balayage o on o.titre_id = m.titre_id and o.user_id = v_autre and o.oui
          where m.user_id = moi and m.oui) x), '[]'::jsonb);
end $$;
revoke all on function prive.couple_matchs() from public, anon;
grant execute on function prive.couple_matchs() to authenticated;
create or replace function public.couple_matchs() returns jsonb
language sql stable security invoker set search_path = '' as $$ select prive.couple_matchs() $$;
revoke all on function public.couple_matchs() from public, anon;
grant execute on function public.couple_matchs() to authenticated;
