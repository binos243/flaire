-- Tests des correctifs de la revue de sécurité du lot 6 (transaction annulée), après 20261217100000_lot6_securite_2.sql.
-- Attendu : reussis = total (5), echecs = null.
begin;
create temp table res (nom text, attendu text, obtenu text) on commit drop;
create function pg_temp.u(n text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-000000000' || n)::uuid $$;
create function pg_temp.qa(n text, q text) returns text language plpgsql as $$
declare r text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.u(n), 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin execute q into r; r := coalesce(r, 'NULL');
  exception when others then r := 'ERR:' || sqlerrm; end;
  reset role;
  return r;
end $$;
grant all on res to authenticated;
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_anonymous)
select '00000000-0000-0000-0000-000000000000'::uuid, pg_temp.u(v.n), 'authenticated', 'authenticated', v.e, '', now(), now(), now(), '{}'::jsonb, jsonb_build_object('prenom', v.p), false
from (values ('911','l6b-911@example.com','Ana'),('912','l6b-912@example.com','Ben')) v(n,e,p);
select pg_temp.qa('911', format($$select public.bloquer(%L)::text$$, pg_temp.u('912')));
insert into res select 'lier_partenaire refusé après blocage (dans les deux sens)', 'ERR:code inconnu,ERR:code inconnu',
  concat_ws(',',
    pg_temp.qa('912', format($$select public.lier_partenaire(%L)$$, (select code_partage from public.profils where user_id = pg_temp.u('911')))),
    pg_temp.qa('911', format($$select public.lier_partenaire(%L)$$, (select code_partage from public.profils where user_id = pg_temp.u('912')))));
insert into res select 'pas de lien de couple créé', 'NULL,NULL',
  coalesce((select partenaire::text from public.profils where user_id = pg_temp.u('911')),'NULL') || ',' || coalesce((select partenaire::text from public.profils where user_id = pg_temp.u('912')),'NULL');
insert into res select 'groupe_rejoindre : null si aucun groupe', 'NULL',
  (select pg_temp.qa('912', format($$select public.groupe_rejoindre(%L)::text$$, (select code from public.groupes where cree_par = pg_temp.u('911') limit 1))));
select pg_temp.qa('911', $$select public.groupe_creer('Test blocage')::text$$);
insert into res select 'groupe_rejoindre : null pour la personne bloquée', 'NULL',
  pg_temp.qa('912', format($$select public.groupe_rejoindre(%L)::text$$, (select code from public.groupes where cree_par = pg_temp.u('911') limit 1)));
select pg_temp.qa('911', format($$select public.debloquer(%L)::text$$, pg_temp.u('912')));
insert into res select 'après déblocage : lien de couple et groupe possibles', 'Ana,true',
  concat_ws(',', pg_temp.qa('912', format($$select public.lier_partenaire(%L)$$, (select code_partage from public.profils where user_id = pg_temp.u('911')))),
    (pg_temp.qa('912', format($$select public.groupe_rejoindre(%L)::text$$, (select code from public.groupes where cree_par = pg_temp.u('911') limit 1))) !~ '^(ERR|NULL)')::text);
select count(*) filter (where attendu = obtenu) as reussis, count(*) as total,
  jsonb_agg(jsonb_build_object('nom', nom, 'attendu', attendu, 'obtenu', obtenu)) filter (where attendu is distinct from obtenu) as echecs from res;
rollback;
