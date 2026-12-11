-- Garde-fous de la RPC publique evenement (migration 20261211183000). Transaction annulée.
-- Attendu : gardes = [{nom: visite, props: {ref: google, installee: false}, source: tiktok}] ; apres_plafond_global = 0.
begin;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select public.evenement('visite', '{}', 'direct', '');                                       -- appareil vide : ignoré
select public.evenement('visite', '{}', 'direct', 'pas-un-uuid');                            -- appareil hors format : ignoré
select public.evenement('inscription', '{}', 'tiktok', '11111111-2222-4333-8444-555555555555'); -- exige un compte : ignoré
select public.evenement('note', '{}', 'direct', '11111111-2222-4333-8444-555555555555');        -- exige un compte : ignoré
select public.evenement('visite', '{"ref":"google","pirate":"x","installee":false,"obj":{"a":1}}', 'Direct!', '11111111-2222-4333-8444-555555555555'); -- source invalide : ignoré
select public.evenement('visite', '{"ref":"google","installee":false,"obj":{"a":1}}', 'tiktok', '11111111-2222-4333-8444-555555555555'); -- gardé, clés filtrées
reset role;
create temp table r1 as select nom, props, source from public.evenements where appareil = '11111111-2222-4333-8444-555555555555';
insert into public.evenements (user_id, appareil, nom, props, source, cree) select null, null, 'visite', '{}', 'direct', now() from generate_series(1, 5000);
set local role anon;
select public.evenement('visite', '{}', 'direct', '99999999-2222-4333-8444-555555555555');  -- plafond global atteint : ignoré
reset role;
select (select jsonb_agg(to_jsonb(r1)) from r1) as gardes,
       (select count(*) from public.evenements where appareil = '99999999-2222-4333-8444-555555555555') as apres_plafond_global;
rollback;
