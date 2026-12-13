-- Fumée des correctifs de la revue de sécurité (migration 20261215110000_lot4_securite.sql), transaction annulée.
-- Résultat attendu : {"contr":"[]","fiche":"5,95","invit":"NULL","groupe2":<uuid>,"avatar_ok":"true","avatar_url":"ERR:partage_invalide","nouveau_code":"true"}
-- NB : dans lot4_social.sql, quatre attendus sont périmés par ces correctifs (communs/accord arrondis à 5, groupe de moins
-- de 3 membres sans listes, plafond d'invitation_info par adresse) ; ils sont à réécrire au lot 5.
begin;
update public.reglages_app set valeur = true where cle = 'flairplus_actif';
create temp table r (k text, v text) on commit drop; grant all on r to authenticated, anon;
create function pg_temp.u(n text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-000000000' || n)::uuid $$;
create function pg_temp.qa(n text, q text) returns text language plpgsql as $$
declare x text; begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.u(n), 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin execute q into x; x := coalesce(x,'NULL'); exception when others then x := 'ERR:'||sqlerrm; end;
  reset role; return x; end $$;
create function pg_temp.qn(q text) returns text language plpgsql as $$
declare x text; begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin execute q into x; x := coalesce(x,'NULL'); exception when others then x := 'ERR:'||sqlerrm; end;
  reset role; return x; end $$;
insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,raw_app_meta_data,raw_user_meta_data,is_anonymous)
select '00000000-0000-0000-0000-000000000000'::uuid, pg_temp.u(n),'authenticated','authenticated','l4s-'||n||'@example.com','',now(),now(),now(),'{}','{}'::jsonb||jsonb_build_object('prenom','P'||n),false from unnest(array['901','902']) n;
select pg_temp.qa('901', $$select public.mon_code_ami()$$);
insert into public.amis(a,b) values (least(pg_temp.u('901'),pg_temp.u('902')), greatest(pg_temp.u('901'),pg_temp.u('902')));
insert into public.titres(user_id,id,doc) select pg_temp.u('901'),'t'||g, jsonb_build_object('id','t'||g,'titre','T','statut','vu','etoiles',4) from generate_series(1,7) g;
insert into public.titres(user_id,id,doc) select pg_temp.u('902'),'t'||g, jsonb_build_object('id','t'||g,'titre','T','statut','vu','etoiles',case when g=1 then 3 else 4 end) from generate_series(1,7) g;
insert into r select 'fiche', pg_temp.qa('901', format($$select (public.ami_fiche(%L))->>'communs' || ',' || ((public.ami_fiche(%L))->>'accord_pct')$$, pg_temp.u('902'), pg_temp.u('902')));
insert into r select 'groupe2', pg_temp.qa('901', $$select (public.groupe_creer('X'))->>'id'$$);
insert into r select 'contr', pg_temp.qa('901', format($$select (public.groupe_contraintes(%L))->>'deja_vus'$$, (select v from r where k='groupe2')));
insert into r select 'invit', pg_temp.qn($$select public.invitation_info('ABCDEFGH')::text$$);
insert into r select 'nouveau_code', (pg_temp.qa('901', $$select public.nouveau_code_ami()$$) !~ '^ERR')::text;
insert into r select 'avatar_url', pg_temp.qa('901', $$select public.publier_partage('{"avatar":{"u":"https://x.y/z"}}')::text$$);
insert into r select 'avatar_ok', (pg_temp.qa('901', $$select public.publier_partage('{"avatar":{"c":"a3"}}')::text$$) !~ '^ERR')::text;
select jsonb_object_agg(k,v) from r;
rollback;
