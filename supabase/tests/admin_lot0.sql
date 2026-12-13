-- Tests du lot 0 (espace admin et mesure). À exécuter d'un bloc : tout se passe dans une transaction annulée.
-- Faux comptes : *@exemple-test.invalid = « vraies personnes », *@example.com = comptes exclus (test, admin).
-- Les données réelles existent : les chiffres globaux sont comparés AVANT/APRÈS l'ajout des faux titres (écarts exacts),
-- la rétention utilise une cohorte de 2020 où il n'y a que les faux comptes.
begin;

-- ---------- 1. Faux comptes ----------
select set_config('t.pop_avant', (select count(*) from public.population_reelle())::text, true);
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data, is_anonymous)
values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000a1', 'authenticated', 'authenticated', 'r1@exemple-test.invalid', '', now(), '2020-01-06 10:00+01', now(), '{}', '{"prenom":"TestR1"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000a2', 'authenticated', 'authenticated', 'r2@exemple-test.invalid', '', now(), '2020-01-07 10:00+01', now(), '{}', '{"prenom":"TestR2"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000a3', 'authenticated', 'authenticated', 'r3@exemple-test.invalid', '', now(), '2020-01-08 10:00+01', now(), '{}', '{"prenom":"TestR3"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000b1', 'authenticated', 'authenticated', 'x1@example.com', '', now(), '2020-01-06 10:00+01', now(), '{}', '{"prenom":"TestX1"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000c1', 'authenticated', 'authenticated', 'ad@example.com', '', now(), now(), now(), '{}', '{"prenom":"TestAdmin"}', false);
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000000c1');

-- ---------- 2. Chiffres AVANT (lus par l'admin de test en aal2) ----------
create temp table avant (moteur jsonb, sante jsonb, controle jsonb) on commit drop;
grant all on avant to authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
insert into avant select public.admin_moteur(), public.admin_sante(), public.admin_controle();
reset role;

-- ---------- 3. Faux titres, visites, événements ----------
insert into public.titres (user_id, id, doc)
select v.u::uuid, v.i,
  (case when v.d ? 'sans_t' then v.d - 'sans_t' else '{"t":{"eni":1}}'::jsonb || v.d end)
  || jsonb_build_object('maj', (extract(epoch from now()) * 1000)::bigint, 'titre', v.i)
from (values
  -- R1 : une branche de « recommandé » par titre
  ('00000000-0000-4000-8000-0000000000a1', 'test-t1',  '{"statut":"vu","note":8,"prev":{"m":7.8,"sure":true},"origine":"pour_toi","source":"tmdb","notoriete":1}'::jsonb), -- reco, aimé, sûr
  ('00000000-0000-4000-8000-0000000000a1', 'test-t2',  '{"statut":"vu","etoiles":2,"prev":{"m":7},"origine":"ensemble","source":"tmdb","notoriete":3}'),            -- reco, déçu
  ('00000000-0000-4000-8000-0000000000a1', 'test-t3',  '{"statut":"vu","note":6,"prev":{"m":6,"sure":true},"origine":"ma_liste","source":"tmdb","notoriete":0}'),   -- reco, ni aimé ni déçu, sûr
  ('00000000-0000-4000-8000-0000000000a1', 'test-t4',  '{"statut":"vu","etoiles":4,"prev":{"m":8},"source":"tmdb","aNoter":false,"notoriete":2}'),                  -- reco (repli anciens titres), aimé
  ('00000000-0000-4000-8000-0000000000a1', 'test-t5',  '{"statut":"vu","note":9,"prev":{"m":8},"source":"tmdb","aNoter":true}'),                                    -- non : repli, file Noter
  ('00000000-0000-4000-8000-0000000000a1', 'test-t6',  '{"statut":"vu","note":9,"prev":{"m":8},"origine":"noter","source":"tmdb"}'),                                -- non : origine noter
  ('00000000-0000-4000-8000-0000000000a1', 'test-t7',  '{"statut":"vu","note":9,"prev":{"m":8},"origine":"pour_toi","source":"seed"}'),                             -- non : source seed
  ('00000000-0000-4000-8000-0000000000a1', 'test-t8',  '{"statut":"vu","note":9,"prev":{"m":8},"origine":"chercher","source":"tmdb"}'),                             -- non : origine chercher
  ('00000000-0000-4000-8000-0000000000a1', 'test-t9',  '{"statut":"vu","note":9,"origine":"pour_toi","source":"tmdb"}'),                                            -- non : pas de prévision figée
  ('00000000-0000-4000-8000-0000000000a1', 'test-t10', '{"statut":"vu","note":9,"prev":{"m":8},"source":"questionnaire"}'),                                         -- non : questionnaire
  -- R2
  ('00000000-0000-4000-8000-0000000000a2', 'test-t11', '{"statut":"vu","note":7,"prev":{"m":"abc","sure":false},"origine":"pour_toi","source":"tmdb","notoriete":1}'), -- reco, aimé ; prédiction sans valeur
  ('00000000-0000-4000-8000-0000000000a2', 'test-t12', '{"statut":"abandon","note":3,"prev":{"m":5},"origine":"pour_toi","source":"tmdb"}'),                         -- reco, déçu
  -- R3 : anomalies du contrôle
  ('00000000-0000-4000-8000-0000000000a3', 'test-c1', '{"statut":"vu"}'),                                                  -- vu sans note
  ('00000000-0000-4000-8000-0000000000a3', 'test-c2', '{"statut":"vu","note":15,"etoiles":3}'),                            -- hors échelle
  ('00000000-0000-4000-8000-0000000000a3', 'test-c3', '{"statut":"a_voir","sans_t":true}'),                                -- sans ADN
  ('00000000-0000-4000-8000-0000000000a3', 'test-c4', '{"statut":"a_voir","tInf":true}'),                                  -- ADN deviné
  ('00000000-0000-4000-8000-0000000000a3', 'test-c5', '{"statut":"a_voir","tmdb":{"media":"movie","id":999999991}}'),      -- doublon (1 groupe)
  ('00000000-0000-4000-8000-0000000000a3', 'test-c6', '{"statut":"a_voir","tmdb":{"media":"movie","id":999999991}}'),
  -- X1 (exclu) : de quoi fausser chaque chiffre s'il était compté
  ('00000000-0000-4000-8000-0000000000b1', 'test-x1', '{"statut":"vu","note":9,"prev":{"m":8,"sure":true},"origine":"pour_toi","source":"tmdb","notoriete":0}'),
  ('00000000-0000-4000-8000-0000000000b1', 'test-x2', '{"statut":"vu","sans_t":true,"tInf":true,"note":42}'),
  ('00000000-0000-4000-8000-0000000000b1', 'test-x3', '{"statut":"vu","prev":{"m":null}}')
) v(u, i, d);

insert into public.visites (user_id, jour) values
  ('00000000-0000-4000-8000-0000000000a1', '2020-01-07'),  -- R1 : J1 oui
  ('00000000-0000-4000-8000-0000000000a1', '2020-01-13'),  -- R1 : J7 et S2 oui
  ('00000000-0000-4000-8000-0000000000a2', '2020-01-09'),  -- R2 : J1 non (lendemain = 08/01)
  ('00000000-0000-4000-8000-0000000000b1', '2020-01-07');  -- X1 exclu
insert into public.evenements (user_id, appareil, nom, props, source, cree) values
  ('00000000-0000-4000-8000-0000000000a3', 'app-test-r3', 'visite', '{}', 'direct', '2020-01-09 10:00+01'),  -- R3 : J1 oui, par un événement
  ('00000000-0000-4000-8000-0000000000a3', 'app-test-r3', 'pub_affichee', '{}', 'direct', now()),            -- pub sans consentement
  ('00000000-0000-4000-8000-0000000000a2', 'app-test-r2', 'pub_consentement', '{}', 'direct', now() - interval '1 hour'),
  ('00000000-0000-4000-8000-0000000000a2', 'app-test-r2', 'pub_affichee', '{}', 'direct', now()),            -- pub avec consentement
  ('00000000-0000-4000-8000-0000000000b1', 'app-test-x1', 'pub_affichee', '{}', 'direct', now());            -- exclu

-- ---------- 4. Accès ----------
-- anon
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
do $$ begin perform public.admin_sante(); perform set_config('t.anon_admin', 'accepté', true);
exception when others then perform set_config('t.anon_admin', sqlerrm, true); end $$;
do $$ begin perform public.exiger_admin_fort(); perform set_config('t.anon_garde', 'accepté', true);
exception when others then perform set_config('t.anon_garde', sqlerrm, true); end $$;
do $$ begin perform prive.admin_sante(); perform set_config('t.anon_prive', 'accepté', true);
exception when others then perform set_config('t.anon_prive', sqlerrm, true); end $$;
do $$ begin perform count(*) from public.evenements; perform set_config('t.anon_lit_ev', 'accepté', true);
exception when others then perform set_config('t.anon_lit_ev', sqlerrm, true); end $$;
do $$ begin perform set_config('t.anon_reglages', (select count(*) from public.reglages_app)::text, true); end $$;
-- Liste blanche et tailles (anon)
select public.evenement('pirate', '{}', 'direct', 'b0b0b0b0-0000-4000-8000-0000000000e1');
select public.evenement('visite', jsonb_build_object('x', repeat('a', 2100)), 'direct', 'b0b0b0b0-0000-4000-8000-0000000000e1');
select public.evenement('visite', '{}', repeat('s', 65), 'b0b0b0b0-0000-4000-8000-0000000000e1');
select public.evenement('visite', '[1,2]', 'direct', 'b0b0b0b0-0000-4000-8000-0000000000e1');
select public.evenement('visite', '{"ref":"direct","installee":false}', 'direct', 'b0b0b0b0-0000-4000-8000-0000000000e1');
select public.evenement('reserve_inconnu', '{}', 'direct', 'b0b0b0b0-0000-4000-8000-0000000000e1');
-- Limite de débit : 605 appels sur un même appareil
do $$ begin for i in 1..605 loop perform public.evenement('visite', '{}', 'direct', 'b0b0b0b0-0000-4000-8000-0000000000e2'); end loop; end $$;
reset role;

-- non-admin (R1) en aal2
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
do $$ begin perform public.admin_sante(); perform set_config('t.user_admin', 'accepté', true);
exception when others then perform set_config('t.user_admin', sqlerrm, true); end $$;
do $$ begin perform public.admin_set_reglage('pub_active', true); perform set_config('t.user_set', 'accepté', true);
exception when others then perform set_config('t.user_set', sqlerrm, true); end $$;
do $$ begin perform count(*) from public.evenements; perform set_config('t.user_lit_ev', 'accepté', true);
exception when others then perform set_config('t.user_lit_ev', sqlerrm, true); end $$;
do $$ begin perform count(*) from public.journal_admin; perform set_config('t.user_lit_journal', 'accepté', true);
exception when others then perform set_config('t.user_lit_journal', sqlerrm, true); end $$;
do $$ begin update public.reglages_app set valeur = true where cle = 'pub_active'; perform set_config('t.user_ecrit_reglage', 'accepté', true);
exception when others then perform set_config('t.user_ecrit_reglage', sqlerrm, true); end $$;
do $$ begin insert into public.reglages_app (cle, valeur) values ('pirate', true); perform set_config('t.user_insere_reglage', 'accepté', true);
exception when others then perform set_config('t.user_insere_reglage', sqlerrm, true); end $$;
select public.evenement('note', '{"origine":"pour_toi","etoiles":3}', 'direct', 'b0b0b0b0-0000-4000-8000-0000000000e3');
reset role;

-- admin en aal1
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
do $$ begin perform public.admin_sante(); perform set_config('t.admin_aal1', 'accepté', true);
exception when others then perform set_config('t.admin_aal1', sqlerrm, true); end $$;
reset role;

-- admin en aal2 : lecture des chiffres APRÈS
create temp table apres (moteur jsonb, sante jsonb, controle jsonb, retention jsonb, utilisateurs jsonb, reglage jsonb, reglages jsonb, autres int) on commit drop;
grant all on apres to authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
insert into apres
select public.admin_moteur(), public.admin_sante(), public.admin_controle(), public.admin_retention(), public.admin_utilisateurs(),
       public.admin_set_reglage('pub_active', true), null,
       (select count(*) from (select public.admin_acquisition(30), public.admin_usage(), public.admin_revenus(), public.admin_avis(),
                                     public.admin_fiche('00000000-0000-4000-8000-0000000000a1')) x)::int;
update apres set reglages = public.admin_reglages();  -- après admin_set_reglage, pour voir le journal
reset role;

-- ---------- 5. Assertions ----------
create temp table res (nom text, attendu text, obtenu text) on commit drop;
-- Écart exact sur un compteur : avant/après d'un indicateur {v, n} exprimé en proportion (v × n = nombre de « oui »).
create function pg_temp.oui(i jsonb) returns int language sql as $$ select coalesce(round((i->>'v')::numeric * (i->>'n')::numeric), 0)::int $$;
create function pg_temp.ctrl(c jsonb, code text) returns int language sql as $$ select (x->>'nombre')::int from jsonb_array_elements(c) x where x->>'code' = code $$;

insert into res
select 'anon refusé sur admin_sante', 'permission denied', current_setting('t.anon_admin')
union all select 'anon refusé sur exiger_admin_fort', 'permission denied', current_setting('t.anon_garde')
union all select 'anon refusé sur prive.admin_sante', 'permission denied', current_setting('t.anon_prive')
union all select 'anon ne lit pas evenements', 'permission denied', current_setting('t.anon_lit_ev')
union all select 'anon lit reglages_app (toutes les lignes)', (select count(*)::text from public.reglages_app), current_setting('t.anon_reglages')
union all select 'non-admin refusé (admin_requis)', 'admin_requis', current_setting('t.user_admin')
union all select 'non-admin : admin_set_reglage refusé', 'admin_requis', current_setting('t.user_set')
union all select 'utilisateur ne lit pas evenements', 'permission denied', current_setting('t.user_lit_ev')
union all select 'utilisateur ne lit pas journal_admin', 'permission denied', current_setting('t.user_lit_journal')
union all select 'utilisateur n''écrit pas reglages_app (update)', 'permission denied', current_setting('t.user_ecrit_reglage')
union all select 'utilisateur n''écrit pas reglages_app (insert)', 'permission denied', current_setting('t.user_insere_reglage')
union all select 'admin aal1 refusé (mfa_requise)', 'mfa_requise', current_setting('t.admin_aal1')
union all select 'admin aal2 accepté (les 5 autres RPC répondent)', '1', (select autres::text from apres)
-- Mesure
union all select 'liste blanche, tailles : 1 seul événement gardé sur 6', '1', (select count(*)::text from public.evenements where appareil = 'b0b0b0b0-0000-4000-8000-0000000000e1')
union all select 'événement gardé = visite anonyme', 'visite/anonyme', (select nom || '/' || coalesce(user_id::text, 'anonyme') from public.evenements where appareil = 'b0b0b0b0-0000-4000-8000-0000000000e1')
union all select 'limite de débit : 600 gardés sur 605', '600', (select count(*)::text from public.evenements where appareil = 'b0b0b0b0-0000-4000-8000-0000000000e2')
union all select 'événement connecté : user_id = auth.uid()', '00000000-0000-4000-8000-0000000000a1', (select user_id::text from public.evenements where appareil = 'b0b0b0b0-0000-4000-8000-0000000000e3')
-- Réglages et journal
union all select 'admin_set_reglage renvoie la nouvelle valeur', 'true', (select reglage->>'valeur' from apres)
union all select 'journal_admin : action écrite', 'reglage/pub_active', (select action || '/' || cible from public.journal_admin where admin = '00000000-0000-4000-8000-0000000000c1')
union all select 'admin_reglages : journal en tête', 'pub_active', (select reglages->'journal'->0->>'cible' from apres)
-- Recommandé : une ligne par branche
union all select 'recommandé : titres retenus', 'test-t1,test-t11,test-t12,test-t2,test-t3,test-t4',
  (select string_agg(id, ',' order by id) from public.flair_titres() where recommande and id like 'test-t%')
-- Population
union all select 'population : +3 vraies personnes, exclus absents', '3', ((select count(*) from public.population_reelle()) - current_setting('t.pop_avant')::int)::text
-- Phare (cette semaine) : +3 réussis sur +6 recommandés notés
union all select 'phare v : +3 visionnages réussis', '3', ((select (sante->'phare'->>'v')::int from apres) - (select (sante->'phare'->>'v')::int from avant))::text
union all select 'phare n : +6 recommandés notés', '6', ((select (sante->'phare'->>'n')::int from apres) - (select (sante->'phare'->>'n')::int from avant))::text
union all select 'phare personnes : +2', '2', ((select (sante->'phare'->>'personnes')::int from apres) - (select (sante->'phare'->>'personnes')::int from avant))::text
union all select 'feu « Justesse » = prévisions de l''onglet Moteur', 'oui', (select case when round((a.moteur->'predictions'->>'v')::numeric * 100, 1) = (select (f->>'v')::numeric from jsonb_array_elements(a.sante->'feux') f where f->>'cle' = 'reco') then 'oui' else 'non' end from apres a)
-- Moteur : écarts exacts (aimés 3/6, sûrs 1/2, déçus 2/6, découvertes 3/6)
union all select 'justesse : +3 aimés / +6 recommandés', '3/6',
  (select (pg_temp.oui(a.moteur->'justesse') - pg_temp.oui(b.moteur->'justesse')) || '/' || ((a.moteur->'justesse'->>'n')::int - (b.moteur->'justesse'->>'n')::int) from apres a, avant b)
union all select 'valeur_sure : +1 aimé / +2 sûrs', '1/2',
  (select (pg_temp.oui(a.moteur->'valeur_sure') - pg_temp.oui(b.moteur->'valeur_sure')) || '/' || ((a.moteur->'valeur_sure'->>'n')::int - (b.moteur->'valeur_sure'->>'n')::int) from apres a, avant b)
union all select 'deception : +2 déçus / +6 recommandés', '2/6',
  (select (pg_temp.oui(a.moteur->'deception') - pg_temp.oui(b.moteur->'deception')) || '/' || ((a.moteur->'deception'->>'n')::int - (b.moteur->'deception'->>'n')::int) from apres a, avant b)
union all select 'decouvertes : +3 peu connus / +6 recommandés', '3/6',
  (select (pg_temp.oui(a.moteur->'decouvertes') - pg_temp.oui(b.moteur->'decouvertes')) || '/' || ((a.moteur->'decouvertes'->>'n')::int - (b.moteur->'decouvertes'->>'n')::int) from apres a, avant b)
-- Rétention, cohorte du 6 janvier 2020 (que des faux comptes) : 3 inscrits, J1 2/3, J7 1/3, S2 1/3, S4 0
union all select 'cohorte 2020-01-06 : inscrits (exclu absent)', '3', (select c->>'inscrits' from apres, jsonb_array_elements(retention->'cohortes') c where c->>'semaine' = '2020-01-06')
union all select 'cohorte 2020-01-06 : J1', '0.6667', (select c->>'j1' from apres, jsonb_array_elements(retention->'cohortes') c where c->>'semaine' = '2020-01-06')
union all select 'cohorte 2020-01-06 : J7', '0.3333', (select c->>'j7' from apres, jsonb_array_elements(retention->'cohortes') c where c->>'semaine' = '2020-01-06')
union all select 'cohorte 2020-01-06 : S2', '0.3333', (select c->>'s2' from apres, jsonb_array_elements(retention->'cohortes') c where c->>'semaine' = '2020-01-06')
union all select 'cohorte 2020-01-06 : S4', '0.0000', (select c->>'s4' from apres, jsonb_array_elements(retention->'cohortes') c where c->>'semaine' = '2020-01-06')
-- Contrôle des données : +1 par anomalie, rien venant de l'exclu
union all select 'controle pred_sans_valeur +1', '1', (select pg_temp.ctrl(a.controle, 'pred_sans_valeur') - pg_temp.ctrl(b.controle, 'pred_sans_valeur') from apres a, avant b)::text
union all select 'controle sans_adn +1', '1', (select pg_temp.ctrl(a.controle, 'sans_adn') - pg_temp.ctrl(b.controle, 'sans_adn') from apres a, avant b)::text
union all select 'controle adn_devine +1', '1', (select pg_temp.ctrl(a.controle, 'adn_devine') - pg_temp.ctrl(b.controle, 'adn_devine') from apres a, avant b)::text
union all select 'controle doublons +1', '1', (select pg_temp.ctrl(a.controle, 'doublons') - pg_temp.ctrl(b.controle, 'doublons') from apres a, avant b)::text
union all select 'controle hors_echelle +1', '1', (select pg_temp.ctrl(a.controle, 'hors_echelle') - pg_temp.ctrl(b.controle, 'hors_echelle') from apres a, avant b)::text
union all select 'controle vu_sans_note +1', '1', (select pg_temp.ctrl(a.controle, 'vu_sans_note') - pg_temp.ctrl(b.controle, 'vu_sans_note') from apres a, avant b)::text
union all select 'controle pub_sans_consentement +1', '1', (select pg_temp.ctrl(a.controle, 'pub_sans_consentement') - pg_temp.ctrl(b.controle, 'pub_sans_consentement') from apres a, avant b)::text
union all select 'controle ecart_abonnements calculé depuis le lot 3 : +0', '0', (select pg_temp.ctrl(a.controle, 'ecart_abonnements') - pg_temp.ctrl(b.controle, 'ecart_abonnements') from apres a, avant b)::text
-- Utilisateurs : exclus marqués et listés après les vraies personnes
union all select 'admin_utilisateurs : X1 exclu test', 'test', (select u->>'exclu' from apres, jsonb_array_elements(utilisateurs) u where u->>'email' = 'x1@example.com')
union all select 'admin_utilisateurs : admin exclu admin', 'admin', (select u->>'exclu' from apres, jsonb_array_elements(utilisateurs) u where u->>'email' = 'ad@example.com')
union all select 'admin_utilisateurs : R1 vraie personne, justesse 2/4', 'null/0.5000', (select coalesce(u->>'exclu', 'null') || '/' || (u->>'justesse') from apres, jsonb_array_elements(utilisateurs) u where u->>'email' = 'r1@exemple-test.invalid');

select (attendu = obtenu or (attendu = 'permission denied' and obtenu like 'permission denied%')) as ok, nom, attendu, obtenu from res;
rollback;
