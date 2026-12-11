-- Tests du lot 1 (transaction annulée) : seuils serveur de valeur_sure_collectif, droits, mesure.
-- Résultat attendu : reussis = total, echecs = null.
begin;
select set_config('t.avant', (public.valeur_sure_collectif())::text, true);
-- 5 « vraies » personnes de test (domaine .invalid), 6 titres Valeur sûre recommandés notés chacune (30 en tout, 24 aimés).
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_anonymous)
select '00000000-0000-0000-0000-000000000000', ('00000000-0000-4000-8000-00000000010' || i)::uuid, 'authenticated', 'authenticated',
       'vs' || i || '@exemple-test.invalid', '', now(), now(), now(), '{}', '{}', false
from generate_series(1, 5) i;
insert into public.titres (user_id, id, doc)
select ('00000000-0000-4000-8000-00000000010' || i)::uuid, 'vs-' || i || '-' || j,
       jsonb_build_object('statut', 'vu', 'etoiles', case when j <= 1 + (i % 2) then 2 else 4 end, 'source', 'tmdb', 'origine', 'pour_toi',
                          'prev', jsonb_build_object('m', 8, 'sure', true), 'maj', (extract(epoch from now()) * 1000)::bigint, 't', jsonb_build_object('eni', 1))
from generate_series(1, 5) i, generate_series(1, 6) j;
create temp table res (nom text, attendu text, obtenu text) on commit drop;
grant all on res to authenticated, anon;
-- Lecture par un compte connecté quelconque
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000101","role":"authenticated"}', true);
set local role authenticated;
insert into res select 'collectif : v présent à 30 titres et 5 personnes', 'oui',
  case when (public.valeur_sure_collectif()->>'v') is not null and (public.valeur_sure_collectif()->>'personnes')::int >= 5 then 'oui' else 'non' end;
-- Un compte ne lit pas les titres d'un autre (RLS existante)
insert into res select 'RLS : 101 ne lit pas les titres de 102', '0', (select count(*)::text from public.titres where user_id = '00000000-0000-4000-8000-000000000102');
reset role;
-- Sous le seuil : on retire deux personnes de test (3 restent) ; attendu calculé avec les données réelles déjà présentes.
delete from public.titres where user_id in ('00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-000000000105');
set local role authenticated;
insert into res select 'collectif : v nul sous 5 personnes ou 30 titres',
  case when (current_setting('t.avant')::jsonb->>'personnes')::int + 3 < 5 or (current_setting('t.avant')::jsonb->>'n')::int + 18 < 30 then 'nul' else 'non nul' end,
  case when (public.valeur_sure_collectif()->>'v') is null then 'nul' else 'non nul' end;
reset role;
-- Anonyme refusé
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
do $$ begin perform public.valeur_sure_collectif(); insert into res values ('anon refusé', 'refusé', 'accepté');
exception when others then insert into res values ('anon refusé', 'refusé', 'refusé'); end $$;
-- Mesure : propriétés de serie_notee gardées (compte connecté requis)
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000101","role":"authenticated"}', true);
set local role authenticated;
select public.evenement('serie_notee', '{"n":10,"notes":7,"deja_vu":2,"pas_vu":1,"envie":0,"x":1}', 'direct', '12121212-2222-4333-8444-555555555555');
reset role;
insert into res select 'serie_notee : clés gardées, inconnue jetée', 'deja_vu,envie,n,notes,pas_vu',
  (select string_agg(k, ',' order by k) from public.evenements e, jsonb_object_keys(e.props) k where e.appareil = '12121212-2222-4333-8444-555555555555');
select count(*) filter (where attendu = obtenu) as reussis, count(*) as total,
       jsonb_agg(jsonb_build_object('nom', nom, 'attendu', attendu, 'obtenu', obtenu)) filter (where attendu <> obtenu) as echecs
from res;
rollback;
