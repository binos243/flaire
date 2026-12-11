-- Tests du lot 2 (A1, transaction annulée) : admin_premier_contact() et libellés de l'entonnoir d'acquisition.
-- À exécuter d'un bloc, en tant que postgres, APRÈS la migration 20261212110000_lot2_premier_contact.sql (et les
-- migrations 20261212090000 et suivantes). Résultat attendu : reussis = total, echecs = null.
-- Les événements existants sont retirés DANS la transaction (annulée à la fin) pour que les valeurs attendues,
-- calculées à la main plus bas, ne dépendent pas des données réelles. Faux comptes : @exemple-test.invalid (comptés,
-- car pas @example.com), un anonyme, un compte @example.com (exclu) ; rien n'est écrit pour de bon.
begin;
create temp table res (nom text, attendu text, obtenu text) on commit drop;
grant all on res to authenticated, anon;
delete from public.evenements;

-- ---------- 1. Faux comptes ----------
-- 301 à 304 : inscrits (e-mail, e-mail, e-mail, Google) ; 305 : anonyme ; 306 : compte test (exclu) ;
-- 3c1 : admin ; 3a1 : non admin.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data, is_anonymous)
values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000301', 'authenticated', 'authenticated', 'p1-lot2pc@exemple-test.invalid', '', now(), now(), now(), '{}', '{"prenom":"TestP1"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000302', 'authenticated', 'authenticated', 'p2-lot2pc@exemple-test.invalid', '', now(), now(), now(), '{}', '{"prenom":"TestP2"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000303', 'authenticated', 'authenticated', 'p3-lot2pc@exemple-test.invalid', '', now(), now(), now(), '{}', '{"prenom":"TestP3"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000304', 'authenticated', 'authenticated', 'p4-lot2pc@exemple-test.invalid', '', now(), now(), now(), '{}', '{"prenom":"TestP4"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000305', 'authenticated', 'authenticated', null, '', null, now(), now(), '{}', '{}', true),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000306', 'authenticated', 'authenticated', 'x-lot2pc@example.com', '', now(), now(), now(), '{}', '{"prenom":"TestX"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000003c1', 'authenticated', 'authenticated', 'ad-lot2pc@example.com', '', now(), now(), now(), '{}', '{"prenom":"TestAdminPC"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000003a1', 'authenticated', 'authenticated', 'na-lot2pc@example.com', '', now(), now(), now(), '{}', '{"prenom":"TestNonAdmin"}', false);
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000003c1');

-- ---------- 2. Événements (appareils d1 à d9 = a4a4a4a4-0000-4000-8000-0000000000dN) ----------
create function pg_temp.e(p_nom text, p_user text, p_app int, p_props jsonb, p_cree timestamptz, p_source text default null) returns void
language sql as $$
  insert into public.evenements (user_id, appareil, nom, props, source, cree)
  values (case when p_user is null then null else ('00000000-0000-4000-8000-000000000' || p_user)::uuid end,
          'a4a4a4a4-0000-4000-8000-0000000000d' || p_app, p_nom, p_props, p_source, p_cree) $$;
create temp table base as select now() - interval '2 days' as b;

-- d1 : navigateur intégré TikTok, ouvre dans le navigateur, révélation en 120 s, compte e-mail vérifié sous 24 h, visite finie.
select pg_temp.e('visite', null, 1, '{"ref":"tiktok","integre":"tiktok"}', b) from base;
select pg_temp.e('demo_debut', null, 1, '{}', b + interval '1 minute') from base;
select pg_temp.e('ouvrir_navigateur', null, 1, '{"integre":"tiktok"}', b + interval '2 minutes') from base;
select pg_temp.e('demo_resultats', null, 1, '{"n_coups":3,"duree_s":120}', b + interval '3 minutes') from base;
select pg_temp.e('questionnaire_fini', null, 1, '{}', b + interval '3 minutes') from base;
select pg_temp.e('inscription', '301', 1, '{"methode":"email"}', b + interval '5 minutes') from base;
select pg_temp.e('email_verifie', '301', 1, '{"meme_navigateur":true}', b + interval '2 hours') from base;
select pg_temp.e('visite_guidee', '301', 1, '{"etape":1,"action":"vue"}', b + interval '10 minutes') from base;
select pg_temp.e('visite_guidee', '301', 1, '{"etape":3,"action":"finie"}', b + interval '12 minutes') from base;
-- d2 : navigateur normal, révélation en 60 s, pas de compte gardé ; compte anonyme : visite passée.
select pg_temp.e('visite', null, 2, '{"ref":"direct","integre":"non"}', b) from base;
select pg_temp.e('demo_debut', null, 2, '{}', b) from base;
select pg_temp.e('demo_resultats', null, 2, '{"n_coups":3,"duree_s":60}', b + interval '1 minute') from base;
select pg_temp.e('ouvrir_navigateur', null, 2, '{"integre":"non"}', b + interval '2 minutes') from base;
select pg_temp.e('visite_guidee', '305', 2, '{"etape":1,"action":"vue"}', b + interval '1 hour') from base;
select pg_temp.e('visite_guidee', '305', 2, '{"etape":1,"action":"passee"}', b + interval '1 hour') from base;
-- d3 : navigateur intégré Instagram, accueil commencé et abandonné, n'ouvre pas le navigateur.
select pg_temp.e('visite', null, 3, '{"ref":"instagram","integre":"instagram"}', b) from base;
select pg_temp.e('demo_debut', null, 3, '{}', b + interval '1 minute') from base;
-- d4 : ancienne visite sans « integre », révélation sans duree_s (300 s d'écart), compte vérifié après 30 h, visite ouverte.
select pg_temp.e('visite', null, 4, '{"ref":"direct"}', b) from base;
select pg_temp.e('demo_debut', null, 4, '{}', b) from base;
select pg_temp.e('demo_resultats', null, 4, '{"n_coups":3}', b + interval '300 seconds') from base;
select pg_temp.e('inscription', '302', 4, '{"methode":"email"}', b + interval '10 minutes') from base;
select pg_temp.e('email_verifie', '302', 4, '{"meme_navigateur":false}', b + interval '30 hours') from base;
select pg_temp.e('visite_guidee', '302', 4, '{"etape":1,"action":"vue"}', b + interval '11 minutes') from base;
-- d5 : révélation en 200 s, compte créé il y a 3 h (trop récent pour la vérification), visite passée.
select pg_temp.e('visite', null, 5, '{"ref":"direct"}', b) from base;
select pg_temp.e('demo_debut', null, 5, '{}', b) from base;
select pg_temp.e('demo_resultats', null, 5, '{"n_coups":3,"duree_s":200}', b + interval '200 seconds') from base;
select pg_temp.e('inscription', '303', 5, '{"methode":"email"}', now() - interval '3 hours');
select pg_temp.e('visite_guidee', '303', 5, '{"etape":1,"action":"vue"}', now() - interval '170 minutes');
select pg_temp.e('visite_guidee', '303', 5, '{"etape":1,"action":"passee"}', now() - interval '169 minutes');
-- d6 : compte Google (hors vérification par e-mail), navigateur normal, sans accueil.
select pg_temp.e('visite', null, 6, '{"ref":"direct","integre":"non"}', b) from base;
select pg_temp.e('inscription', '304', 6, '{"methode":"google"}', b + interval '5 minutes') from base;
-- Exclus : d7 (appareil d'un compte test), d8 (source test), d9 (hors période de 30 jours).
select pg_temp.e('demo_debut', '306', 7, '{}', b) from base;
select pg_temp.e('demo_resultats', '306', 7, '{"n_coups":3,"duree_s":9999}', b + interval '1 minute') from base;
select pg_temp.e('demo_debut', null, 7, '{}', b) from base;
select pg_temp.e('demo_resultats', null, 7, '{"n_coups":3,"duree_s":9998}', b + interval '1 minute') from base;
select pg_temp.e('demo_debut', null, 8, '{}', b, 'test') from base;
select pg_temp.e('demo_resultats', null, 8, '{"n_coups":3,"duree_s":5000}', b + interval '1 minute', 'test') from base;
select pg_temp.e('demo_debut', null, 9, '{}', now() - interval '40 days');
select pg_temp.e('demo_resultats', null, 9, '{"n_coups":3,"duree_s":7777}', now() - interval '40 days' + interval '1 minute');

-- ---------- 3. Valeurs attendues (calculées à la main) ----------
-- Durées d'accueil : d1 120, d2 60, d4 300 (écart des dates), d5 200 -> médiane (120 + 200) / 2 = 160, n = 4.
-- Accueils commencés : d1 à d5 = 5 ; suivis d'une révélation : d1, d2, d4, d5 = 4 -> 0,8.
-- Révélations : d1, d2, d4, d5 = 4 ; avec compte : d1, d4, d5 = 3 -> 0,75.
-- Inscrits par e-mail depuis plus de 24 h : 301, 302 (303 trop récent, 304 Google) = 2 ; vérifiés sous 24 h : 301 = 1 -> 0,5.
-- Visites guidées ouvertes : d1 (finie), d2 (passée), d4 (vue seulement), d5 (passée) = 4 -> finie 0,25 ; passée 0,5.
-- Visites avec « integre » : d1 tiktok, d2 non, d3 instagram, d6 non = 4 ; intégrées : d1, d3 -> 0,5.
-- Parmi les 2 intégrées : d1 a ouvert le navigateur (d2 aussi, mais n'est pas intégrée) -> 0,5.
create temp table pc (j jsonb) on commit drop;
grant all on pc to authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000003c1","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
insert into pc select public.admin_premier_contact(30);
reset role;

create function pg_temp.verif(cle text, v numeric, n int) returns text language sql as $$
  select case when (j->cle->>'v')::numeric = v and (j->cle->>'n')::int = n then 'oui' else 'non : ' || (j->cle)::text end from pc $$;
insert into res select 'durée médiane de l''accueil', 'oui', pg_temp.verif('duree_mediane', 160, 4);
insert into res select 'part des accueils suivis d''une révélation', 'oui', pg_temp.verif('taux_revelation', 0.8, 5);
insert into res select 'comptes gardés sur révélations', 'oui', pg_temp.verif('comptes_gardes', 0.75, 4);
insert into res select 'vérifiés sous 24 h', 'oui', pg_temp.verif('verifies_24h', 0.5, 2);
insert into res select 'visite guidée finie', 'oui', pg_temp.verif('visite_finie', 0.25, 4);
insert into res select 'visite guidée passée', 'oui', pg_temp.verif('visite_passee', 0.5, 4);
insert into res select 'arrivées en navigateur intégré', 'oui', pg_temp.verif('integres', 0.5, 4);
insert into res select 'ouvrir dans le navigateur', 'oui', pg_temp.verif('ouvrir_navigateur', 0.5, 2);
insert into res select 'sous 30 : pas encore fiable', 'false',
  (select (j->'taux_revelation'->>'fiable') from pc);
insert into res select 'format flair_ind (unite, personnes)', 'accueils commencés/5',
  (select (j->'taux_revelation'->>'unite') || '/' || (j->'taux_revelation'->>'personnes') from pc);
insert into res select 'jours', '30', (select j->>'jours' from pc);

-- ---------- 4. Seuil : 30 accueils commencés suffisent pour la taille, mais pas sans 20 personnes ----------
-- (flair_ind exige les deux ; ici n = personnes, donc 30 appareils rendent l'indicateur fiable.)
insert into res select 'flair_ind fiable à 30', 'true', (public.flair_ind(0.5, 30, 'x', 30, 30)->>'fiable');
insert into res select 'flair_ind pas fiable à 29', 'false', (public.flair_ind(0.5, 29, 'x', 30, 29)->>'fiable');

-- ---------- 5. Entonnoir d'acquisition : libellés, ordre, comptes par appareil ----------
create temp table acq (j jsonb) on commit drop;
grant all on acq to authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000003c1","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
insert into acq select public.admin_acquisition(30);
reset role;
insert into res select 'entonnoir : libellés et ordre',
  'Visite,Accueil commencé,Révélation,Questionnaire fini,Écran d''inscription,Compte gardé,Première note,10 notes',
  (select string_agg(x->>'libelle', ',' order by o) from acq, jsonb_array_elements(j->'entonnoir') with ordinality as t(x, o));
insert into res select 'entonnoir : visite, accueil, révélation, questionnaire, compte gardé (par appareil)', '6,5,4,1,4',
  (select string_agg(x->>'n', ',' order by o) from acq, jsonb_array_elements(j->'entonnoir') with ordinality as t(x, o)
   where x->>'etape' in ('visite', 'demo_debut', 'demo_resultats', 'questionnaire_fini', 'inscription'));

-- ---------- 6. Refus ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000003a1","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
do $$ begin perform public.admin_premier_contact(30); insert into res values ('non-admin refusé', 'admin_requis', 'accepté');
exception when others then insert into res values ('non-admin refusé', 'admin_requis', sqlerrm); end $$;
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000003c1","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
do $$ begin perform public.admin_premier_contact(30); insert into res values ('admin sans double authentification refusé', 'mfa_requise', 'accepté');
exception when others then insert into res values ('admin sans double authentification refusé', 'mfa_requise', sqlerrm); end $$;
reset role;
set local role anon;
do $$ begin perform public.admin_premier_contact(30); insert into res values ('anonyme (rôle anon) refusé', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('anonyme (rôle anon) refusé', 'refusé', 'refusé');
  when others then insert into res values ('anonyme (rôle anon) refusé', 'refusé', sqlerrm); end $$;
reset role;

select count(*) filter (where attendu = obtenu) as reussis, count(*) as total,
       jsonb_agg(jsonb_build_object('nom', nom, 'attendu', attendu, 'obtenu', obtenu)) filter (where attendu <> obtenu) as echecs
from res;
rollback;
