-- Tests du lot 6 (transaction annulée) : blocage d'une personne (D3), verrous des plafonds (D9), liste blanche des
-- événements sans email_semaine_*. À exécuter d'un bloc APRÈS la migration 20261217090000_lot6_securite.sql.
-- Résultat attendu : reussis = total, echecs = null. Comptes : 00000000-0000-4000-8000-000000000XXX (@example.com).
begin;
create temp table res (nom text, attendu text, obtenu text) on commit drop;
create temp table kv (k text primary key, v text) on commit drop;
grant all on res, kv to authenticated, anon;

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
create function pg_temp.qn(q text) returns text language plpgsql as $$
declare r text;
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin execute q into r; r := coalesce(r, 'NULL');
  exception when others then r := 'ERR:' || sqlerrm; end;
  reset role;
  return r;
end $$;

-- 901 Ana, 902 Ben, 903 Cleo : vérifiés ; 906 : non vérifié.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data, is_anonymous)
select '00000000-0000-0000-0000-000000000000'::uuid, pg_temp.u(v.n), 'authenticated', 'authenticated', v.e, '', v.c, now(), now(), '{}'::jsonb,
       jsonb_build_object('prenom', v.p), false
from (values ('901', 'l6-901@example.com', now()::timestamptz, 'Ana'), ('902', 'l6-902@example.com', now(), 'Ben'),
             ('903', 'l6-903@example.com', now(), 'Cleo'), ('906', 'l6-906@example.com', null::timestamptz, 'Nonverifie')) v(n, e, c, p);

insert into kv select 'c901', pg_temp.qa('901', $$select public.mon_code_ami()$$);
insert into kv select 'c902', pg_temp.qa('902', $$select public.mon_code_ami()$$);
select pg_temp.qa('902', format($$select public.ajouter_ami(%L)::text$$, (select v from kv where k = 'c901')));
insert into res select 'avant blocage : 901 et 902 sont amis', '1', (select count(*)::text from public.amis where a in (pg_temp.u('901'), pg_temp.u('902')) and b in (pg_temp.u('901'), pg_temp.u('902')));
select pg_temp.qa('902', format($$select public.envoyer_titre(%L, '{"id":"t1","titre":"Un titre"}', 'regarde')::text$$, pg_temp.u('901')));
insert into res select 'avant blocage : 901 voit l''envoi de 902', '1', pg_temp.qa('901', $$select jsonb_array_length(public.mes_envois())::text$$);

-- Droits.
insert into res select 'bloquer : anon refusé', 'ERR:permission denied', left(pg_temp.qn(format($$select public.bloquer(%L)::text$$, pg_temp.u('902'))), 21);
insert into res select 'bloquer : compte non vérifié refusé', 'ERR:email_non_verifie', pg_temp.qa('906', format($$select public.bloquer(%L)::text$$, pg_temp.u('902')));
insert into res select 'bloquer : soi-même ou inconnu refusé', 'ERR:blocage_invalide,ERR:blocage_invalide',
  concat_ws(',', pg_temp.qa('901', format($$select public.bloquer(%L)::text$$, pg_temp.u('901'))),
                 pg_temp.qa('901', $$select public.bloquer('00000000-0000-4000-8000-000000000999')::text$$));
insert into res select 'la table des blocages n''est pas lisible par un client', 'ERR:permission denied',
  left(pg_temp.qa('901', $$select count(*)::text from prive.blocages$$), 21);

-- Lien de couple entre 901 et 903, rompu par le blocage.
update public.profils set partenaire = pg_temp.u('903') where user_id = pg_temp.u('901');
update public.profils set partenaire = pg_temp.u('901') where user_id = pg_temp.u('903');

-- Blocage de 902 par 901.
select pg_temp.qa('901', format($$select public.bloquer(%L)::text$$, pg_temp.u('902')));
select pg_temp.qa('901', format($$select public.bloquer(%L)::text$$, pg_temp.u('902'))); -- rejoué : sans effet
insert into res select 'bloquer : plus d''amitié, un seul blocage même rejoué', '0,1',
  concat_ws(',', (select count(*)::text from public.amis where a in (pg_temp.u('901'), pg_temp.u('902')) and b in (pg_temp.u('901'), pg_temp.u('902'))),
                 (select count(*)::text from prive.blocages where bloqueur = pg_temp.u('901')));
insert into res select 'mes_blocages : 901 voit Ben, 902 ne voit rien', 'Ben,[]',
  concat_ws(',', pg_temp.qa('901', $$select (public.mes_blocages())->0->>'prenom'$$), pg_temp.qa('902', $$select public.mes_blocages()::text$$));
insert into res select 'mes_envois : masqué chez qui bloque, visible chez l''autre', '0,1',
  concat_ws(',', pg_temp.qa('901', $$select jsonb_array_length(public.mes_envois())::text$$), pg_temp.qa('902', $$select jsonb_array_length(public.mes_envois())::text$$));
insert into res select 'ajouter_ami par code : refusé comme un code inconnu dans les deux sens', 'NULL,NULL',
  concat_ws(',', pg_temp.qa('902', format($$select public.ajouter_ami(%L)::text$$, (select v from kv where k = 'c901'))),
                 pg_temp.qa('901', format($$select public.ajouter_ami(%L)::text$$, (select v from kv where k = 'c902'))));
insert into res select 'envoyer_titre : refusé vers et depuis une personne bloquée (pas_ami)', 'ERR:pas_ami,ERR:pas_ami',
  concat_ws(',', pg_temp.qa('902', format($$select public.envoyer_titre(%L, '{"id":"t2","titre":"Autre"}')::text$$, pg_temp.u('901'))),
                 pg_temp.qa('901', format($$select public.envoyer_titre(%L, '{"id":"t2","titre":"Autre"}')::text$$, pg_temp.u('902'))));
-- Couple : bloquer 903 rompt le lien des deux côtés.
select pg_temp.qa('901', format($$select public.bloquer(%L)::text$$, pg_temp.u('903')));
insert into res select 'bloquer : le lien de couple est rompu des deux côtés', 'NULL,NULL',
  (select coalesce((select partenaire::text from public.profils where user_id = pg_temp.u('901')), 'NULL') || ',' ||
          coalesce((select partenaire::text from public.profils where user_id = pg_temp.u('903')), 'NULL'));
-- Débloquer rend la possibilité de se re-ajouter.
select pg_temp.qa('901', format($$select public.debloquer(%L)::text$$, pg_temp.u('902')));
insert into res select 'débloquer : on peut se rajouter par code', 'true',
  (pg_temp.qa('902', format($$select (public.ajouter_ami(%L))->>'ami'$$, (select v from kv where k = 'c901'))) = pg_temp.u('901')::text)::text;
insert into res select 'débloquer : la liste de blocages garde seulement Cleo', 'Cleo',
  pg_temp.qa('901', $$select (public.mes_blocages())->0->>'prenom'$$);

-- D9 : les verrous sont bien dans le code (le test de simultanéité n'est pas possible dans une seule transaction).
insert into res select 'D9 : verrou consultatif dans limite_verifier, ajouter_ami, envoyer_titre, groupe_ajouter_titre, balayage_garde', 't,t,t,t,t',
  concat_ws(',',
    (select prosrc like '%pg_advisory_xact_lock%' from pg_proc where oid = 'prive.limite_verifier(uuid,text,int,interval)'::regprocedure),
    (select prosrc like '%pg_advisory_xact_lock%' from pg_proc where oid = 'prive.ajouter_ami(text)'::regprocedure),
    (select prosrc like '%pg_advisory_xact_lock%' from pg_proc where oid = 'prive.envoyer_titre(uuid,jsonb,text)'::regprocedure),
    (select prosrc like '%pg_advisory_xact_lock%' from pg_proc where oid = 'prive.groupe_ajouter_titre(uuid,jsonb)'::regprocedure),
    (select prosrc like '%pg_advisory_xact_lock%' from pg_proc where oid = 'prive.balayage_garde()'::regprocedure));
-- Le plafond de 20 envois tient toujours (21e refusé).
select pg_temp.qa('901', format($$select public.envoyer_titre(%L, jsonb_build_object('id', 'p' || %s, 'titre', 'Titre'))::text$$, pg_temp.u('902'), g)) from generate_series(1, 20) g;
insert into res select 'envois : 20 par jour, le 21e refusé (trop_d_envois)', 'ERR:trop_d_envois',
  pg_temp.qa('901', format($$select public.envoyer_titre(%L, '{"id":"p21","titre":"Titre"}')::text$$, pg_temp.u('902')));

-- Liste blanche : plus de email_semaine_* appelable par un client.
insert into res select 'evenement : la liste blanche ne contient plus email_semaine_*', 'false,true',
  concat_ws(',', (pg_get_functiondef('prive.evenement(text,jsonb,text,text)'::regprocedure) like '%email_semaine_active%')::text,
                 (pg_get_functiondef('prive.evenement(text,jsonb,text,text)'::regprocedure) like '%''profil_vu''%')::text);
select pg_temp.qa('901', $$select public.evenement('email_semaine_active', '{"etat":"on"}'::jsonb)::text$$);
insert into res select 'evenement email_semaine_active envoyé par un client : rien n''est écrit', '0',
  (select count(*)::text from public.evenements where user_id = pg_temp.u('901') and nom = 'email_semaine_active');

select count(*) filter (where attendu = obtenu) as reussis, count(*) as total,
       jsonb_agg(jsonb_build_object('nom', nom, 'attendu', attendu, 'obtenu', obtenu)) filter (where attendu is distinct from obtenu) as echecs
from res;
rollback;
