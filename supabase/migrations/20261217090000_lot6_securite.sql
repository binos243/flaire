-- Lot 6 : dettes de sécurité avant la bascule.
-- D3 : bloquer une personne (plus d'ami, plus d'ajout par code, plus d'envoi, ses envois masqués pour qui bloque).
-- D9 : plafonds sans verrou : un verrou consultatif par personne et par genre, tenu jusqu'à la fin de la transaction,
--      pour que deux appels simultanés ne dépassent plus 20 envois, 200 amis, 200 titres de groupe, 3000 lignes, etc.
-- E : les événements email_semaine_* ne sont plus appelables par un client (le serveur les écrit directement).
-- Note : la lecture de profils.semaine / email_semaine par le partenaire lié est laissée telle quelle (voir passation) :
--        il lit déjà tous les titres de la personne (politique « titres lisibles par le partenaire »).

-- ---------------------------------------------------------------------------------------------------------------
-- D9, verrou dans le contrôle de plafond (limite_verifier est toujours suivi de limite_noter dans la transaction).
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.limite_verifier(p_qui uuid, p_genre text, p_max int, p_fenetre interval) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_qui is not null then
    perform pg_advisory_xact_lock(hashtext('flair_lim_' || p_genre || '_' || p_qui::text));
  end if;
  if (select count(*) from (select 1 from prive.social_limites l
        where l.genre = p_genre and l.qui is not distinct from p_qui and l.cree > now() - p_fenetre limit p_max) x) >= p_max then
    raise exception 'trop_de_demandes';
  end if;
end $$;
revoke all on function prive.limite_verifier(uuid, text, int, interval) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- D3, table des blocages (aucun droit client : tout passe par les fonctions).
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists prive.blocages (
  bloqueur uuid not null references auth.users(id) on delete cascade,
  bloque uuid not null references auth.users(id) on delete cascade,
  cree timestamptz not null default now(),
  primary key (bloqueur, bloque),
  constraint blocages_pas_soi check (bloqueur <> bloque)
);
alter table prive.blocages enable row level security;
revoke all on prive.blocages from public, anon, authenticated;
create index if not exists blocages_bloque_idx on prive.blocages (bloque);

create or replace function prive.est_bloque(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from prive.blocages b
                 where (b.bloqueur = p_a and b.bloque = p_b) or (b.bloqueur = p_b and b.bloque = p_a))
$$;
revoke all on function prive.est_bloque(uuid, uuid) from public, anon, authenticated;

-- Bloquer : rompt l'amitié et le lien de couple éventuel, 200 blocages au plus (trop_de_blocages). Silencieux pour l'autre.
create or replace function prive.bloquer(p_user uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
  perform prive.exiger_verifie(moi);
  if p_user is null or p_user = moi then raise exception 'blocage_invalide'; end if;
  if not exists (select 1 from public.profils p where p.user_id = p_user) then raise exception 'blocage_invalide'; end if;
  perform pg_advisory_xact_lock(hashtext('flair_blocages_' || moi::text));
  if not exists (select 1 from prive.blocages b where b.bloqueur = moi and b.bloque = p_user) then
    if (select count(*) from prive.blocages b where b.bloqueur = moi) >= 200 then raise exception 'trop_de_blocages'; end if;
    insert into prive.blocages (bloqueur, bloque) values (moi, p_user);
  end if;
  delete from public.amis x where x.a = least(moi, p_user) and x.b = greatest(moi, p_user);
  update public.profils p set partenaire = null, maj = now()
  where (p.user_id = moi and p.partenaire = p_user) or (p.user_id = p_user and p.partenaire = moi);
end $$;
revoke all on function prive.bloquer(uuid) from public, anon;
grant execute on function prive.bloquer(uuid) to authenticated;
create or replace function public.bloquer(p_user uuid) returns void
language sql volatile security invoker set search_path = '' as $$ select prive.bloquer(p_user) $$;
revoke all on function public.bloquer(uuid) from public, anon;
grant execute on function public.bloquer(uuid) to authenticated;

create or replace function prive.debloquer(p_user uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
  perform prive.exiger_verifie(moi);
  delete from prive.blocages b where b.bloqueur = moi and b.bloque = p_user;
end $$;
revoke all on function prive.debloquer(uuid) from public, anon;
grant execute on function prive.debloquer(uuid) to authenticated;
create or replace function public.debloquer(p_user uuid) returns void
language sql volatile security invoker set search_path = '' as $$ select prive.debloquer(p_user) $$;
revoke all on function public.debloquer(uuid) from public, anon;
grant execute on function public.debloquer(uuid) to authenticated;

-- [{ user, prenom, depuis }] : seulement les personnes que j'ai bloquées.
create or replace function prive.mes_blocages() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
  perform prive.exiger_verifie(moi);
  return coalesce((select jsonb_agg(jsonb_build_object('user', b.bloque, 'prenom', p.prenom, 'depuis', b.cree)
                                    order by lower(p.prenom), b.bloque)
                   from prive.blocages b left join public.profils p on p.user_id = b.bloque
                   where b.bloqueur = moi), '[]'::jsonb);
end $$;
revoke all on function prive.mes_blocages() from public, anon;
grant execute on function prive.mes_blocages() to authenticated;
create or replace function public.mes_blocages() returns jsonb
language sql stable security invoker set search_path = '' as $$ select prive.mes_blocages() $$;
revoke all on function public.mes_blocages() from public, anon;
grant execute on function public.mes_blocages() to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Ajouter un ami : un code d'une personne bloquée (dans un sens ou dans l'autre) répond comme un code inconnu (null).
-- D9 : verrou sur les deux personnes (ordre fixe) avant de compter les 200 amis.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.ajouter_ami(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_autre uuid; v_nom text; v_ajout int;
begin
  perform prive.exiger_social(moi);
  perform prive.limite_verifier(moi, 'code_ami', 20, interval '1 hour');
  select p.user_id, p.prenom into v_autre, v_nom from public.profils p
  where p.code_ami = upper(btrim(coalesce(p_code, ''))) and p.code_ami is not null;
  if v_autre is null or v_autre = moi or prive.est_bloque(moi, v_autre) then
    perform prive.limite_noter(moi, 'code_ami');
    return null;
  end if;
  if not prive.verifie(v_autre) then raise exception 'email_non_verifie' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('flair_amis_' || least(moi, v_autre)::text));
  perform pg_advisory_xact_lock(hashtext('flair_amis_' || greatest(moi, v_autre)::text));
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

-- Envoi : refusé (pas_ami) vers une personne bloquée ; D9 : verrou par expéditeur avant de compter les 20 envois.
create or replace function prive.envoyer_titre(p_ami uuid, p_titre jsonb, p_mot text default '') returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_titre jsonb; v_mot text := btrim(coalesce(p_mot, '')); v_id bigint;
begin
  perform prive.exiger_social(moi);
  if prive.est_bloque(moi, p_ami)
     or not exists (select 1 from public.amis x where x.a = least(moi, p_ami) and x.b = greatest(moi, p_ami)) then
    raise exception 'pas_ami';
  end if;
  if char_length(v_mot) > 140 then raise exception 'mot_trop_long'; end if;
  v_titre := prive.titre_net(p_titre);
  perform pg_advisory_xact_lock(hashtext('flair_envois_' || moi::text));
  if (select count(*) from public.envois e where e.de = moi and e.cree > now() - interval '24 hours') >= 20 then
    raise exception 'trop_d_envois';
  end if;
  insert into public.envois (de, a, titre_id, titre, mot) values (moi, p_ami, v_titre->>'id', v_titre, v_mot)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function prive.envoyer_titre(uuid, jsonb, text) from public, anon;
grant execute on function prive.envoyer_titre(uuid, jsonb, text) to authenticated;

-- Mes envois : ceux d'une personne que j'ai bloquée n'apparaissent plus chez moi.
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
          where (e.de = moi or e.a = moi)
            and not exists (select 1 from prive.blocages b
                            where b.bloqueur = moi and b.bloque = case when e.de = moi then e.a else e.de end)
          order by e.cree desc, e.id desc limit 100) z), '[]'::jsonb);
end $$;
revoke all on function prive.mes_envois() from public, anon;
grant execute on function prive.mes_envois() to authenticated;

-- D9 : titres d'un groupe, verrou par groupe avant de compter les 200.
create or replace function prive.groupe_ajouter_titre(p_id uuid, p_titre jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_titre jsonb;
begin
  perform prive.exiger_social(moi);
  if not exists (select 1 from public.groupe_membres m where m.groupe = p_id and m.user_id = moi) then raise exception 'pas_membre'; end if;
  v_titre := prive.titre_net(p_titre);
  perform pg_advisory_xact_lock(hashtext('flair_groupe_titres_' || p_id::text));
  if (select count(*) from public.groupe_titres t where t.groupe = p_id) >= 200 then raise exception 'trop_de_titres'; end if;
  insert into public.groupe_titres (groupe, titre_id, titre, ajoute_par) values (p_id, v_titre->>'id', v_titre, moi)
  on conflict (groupe, titre_id) do nothing;
end $$;
revoke all on function prive.groupe_ajouter_titre(uuid, jsonb) from public, anon;
grant execute on function prive.groupe_ajouter_titre(uuid, jsonb) to authenticated;

-- D9 : balayage du couple, verrou par personne avant de compter les 3000 lignes.
create or replace function prive.balayage_garde() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not prive.verifie(new.user_id) then raise exception 'email_non_verifie' using errcode = '42501'; end if;
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('flair_balayage_' || new.user_id::text));
    if (select count(*) from public.couple_balayage b where b.user_id = new.user_id) >= 3000 then
      raise exception 'trop_de_lignes';
    end if;
  end if;
  return new;
end $$;
revoke all on function prive.balayage_garde() from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Liste blanche des événements : sans email_semaine_* (écrits côté serveur seulement).
-- ---------------------------------------------------------------------------------------------------------------
do $$ declare d text; begin
  d := pg_get_functiondef('prive.evenement(text,jsonb,text,text)'::regprocedure);
  if position('email_semaine_active' in d) > 0 then
    d := replace(d, E'\n      ''email_semaine_active'', ''email_semaine_desabo'', ''email_semaine_reabo''', '');
    d := regexp_replace(d, ',\s*\]\)\)', ']))', 'g');
    if position('email_semaine_active' in d) > 0 then raise exception 'liste blanche non corrigée'; end if;
    execute d;
  end if;
end $$;
