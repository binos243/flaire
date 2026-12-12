-- Tests du lot 3 (B3, transaction annulée) : grâce de 7 jours de l'impayé, mon_flairplus limité à l'appelant,
-- essai_possible (vérifié, jamais abonné, 30 notes), paiement_droit étendu, interrupteur sponsorise_actif.
-- À exécuter d'un bloc, en tant que postgres, APRÈS la migration 20261213090000_lot3_flairplus.sql.
-- Résultat attendu : reussis = total, echecs = null (les booléens réunis par concat_ws s'écrivent t et f).
-- Faux comptes *@example.com et un anonyme de test ; l'interrupteur flairplus_actif n'est allumé que dans la
-- transaction. Tout est annulé par le rollback final.
begin;
create temp table res (nom text, attendu text, obtenu text) on commit drop;
grant all on res to authenticated, anon;

-- ---------- 0. Structure et droits ----------
insert into res select 'interrupteur sponsorise_actif présent et éteint', 'false',
  (select valeur::text from public.reglages_app where cle = 'sponsorise_actif');
insert into res select 'interrupteur flairplus_actif toujours éteint', 'false',
  (select valeur::text from public.reglages_app where cle = 'flairplus_actif');
insert into res select 'colonne impaye_depuis présente, sans droit d''écriture client', 't,f,f',
  concat_ws(',', exists (select 1 from information_schema.columns
                         where table_schema = 'public' and table_name = 'abonnements' and column_name = 'impaye_depuis'),
                 has_column_privilege('authenticated', 'public.abonnements', 'impaye_depuis', 'update'),
                 has_column_privilege('authenticated', 'public.abonnements', 'impaye_depuis', 'insert'));
insert into res select 'public.mon_flairplus : authenticated oui, anon non', 't,f',
  concat_ws(',', has_function_privilege('authenticated', 'public.mon_flairplus()', 'execute'),
                 has_function_privilege('anon', 'public.mon_flairplus()', 'execute'));
insert into res select 'prive.mon_flairplus : authenticated oui (relais), anon non', 't,f',
  concat_ws(',', has_function_privilege('authenticated', 'prive.mon_flairplus()', 'execute'),
                 has_function_privilege('anon', 'prive.mon_flairplus()', 'execute'));
insert into res select 'prive.essai_possible et prive.flairplus_actif : ni anon ni authenticated', 'f,f,f,f',
  concat_ws(',', has_function_privilege('anon', 'prive.essai_possible(uuid)', 'execute'),
                 has_function_privilege('authenticated', 'prive.essai_possible(uuid)', 'execute'),
                 has_function_privilege('anon', 'prive.flairplus_actif(uuid)', 'execute'),
                 has_function_privilege('authenticated', 'prive.flairplus_actif(uuid)', 'execute'));
insert into res select 'paiement_droit et abonnement_appliquer : service oui, authenticated non', 't,f,t,f',
  concat_ws(',', has_function_privilege('service_role', 'public.paiement_droit(uuid)', 'execute'),
                 has_function_privilege('authenticated', 'public.paiement_droit(uuid)', 'execute'),
                 has_function_privilege('service_role', 'public.abonnement_appliquer(text, uuid, text, text, text, timestamptz, timestamptz)', 'execute'),
                 has_function_privilege('authenticated', 'public.abonnement_appliquer(text, uuid, text, text, text, timestamptz, timestamptz)', 'execute'));

-- ---------- 1. Faux comptes ----------
-- 401 à 405 et 408 : vérifiés ; 406 : e-mail non confirmé ; 407 : anonyme.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data, is_anonymous)
values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000401', 'authenticated', 'authenticated', 'fp1-lot3@example.com', '', now(), now(), now(), '{}', '{"prenom":"TestFp1"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000402', 'authenticated', 'authenticated', 'fp2-lot3@example.com', '', now(), now(), now(), '{}', '{"prenom":"TestFp2"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000403', 'authenticated', 'authenticated', 'fp3-lot3@example.com', '', now(), now(), now(), '{}', '{"prenom":"TestFp3"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000404', 'authenticated', 'authenticated', 'fp4-lot3@example.com', '', now(), now(), now(), '{}', '{"prenom":"TestFp4"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000405', 'authenticated', 'authenticated', 'fp5-lot3@example.com', '', now(), now(), now(), '{}', '{"prenom":"TestFp5"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000406', 'authenticated', 'authenticated', 'fp6-lot3@example.com', '', null, now(), now(), '{}', '{"prenom":"TestFp6"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000407', 'authenticated', 'authenticated', null, '', null, now(), now(), '{}', '{}', true),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000408', 'authenticated', 'authenticated', 'fp8-lot3@example.com', '', now(), now(), now(), '{}', '{"prenom":"TestFp8"}', false);

-- ---------- 2. Grâce de 7 jours ----------
-- 401 : actif, fin de période à venir.
insert into res select '401 actif écrit', 'ok',
  public.abonnement_appliquer('evt_testfp401a', '00000000-0000-4000-8000-000000000401', 'actif', 'cus_testfp401', 'sub_testfp401',
                              now() + interval '30 days', now() - interval '1 hour');
-- 402 : actif il y a 3 jours, impayé depuis 2 jours.
insert into res select '402 actif puis impayé depuis 2 jours', 'ok,ok',
  concat_ws(',', public.abonnement_appliquer('evt_testfp402a', '00000000-0000-4000-8000-000000000402', 'actif', 'cus_testfp402', 'sub_testfp402',
                                             now() + interval '27 days', now() - interval '3 days'),
                 public.abonnement_appliquer('evt_testfp402b', '00000000-0000-4000-8000-000000000402', 'impaye', 'cus_testfp402', 'sub_testfp402',
                                             now() + interval '27 days', now() - interval '2 days'));
-- 403 : impayé depuis 8 jours.
insert into res select '403 actif puis impayé depuis 8 jours', 'ok,ok',
  concat_ws(',', public.abonnement_appliquer('evt_testfp403a', '00000000-0000-4000-8000-000000000403', 'actif', 'cus_testfp403', 'sub_testfp403',
                                             now() + interval '20 days', now() - interval '10 days'),
                 public.abonnement_appliquer('evt_testfp403b', '00000000-0000-4000-8000-000000000403', 'impaye', 'cus_testfp403', 'sub_testfp403',
                                             now() + interval '20 days', now() - interval '8 days'));
insert into res select 'grâce : actif, impayé depuis 2 jours, impayé depuis 8 jours, sans abonnement', 't,t,f,f',
  concat_ws(',', prive.flairplus_actif('00000000-0000-4000-8000-000000000401'), prive.flairplus_actif('00000000-0000-4000-8000-000000000402'),
                 prive.flairplus_actif('00000000-0000-4000-8000-000000000403'), prive.flairplus_actif('00000000-0000-4000-8000-000000000405'));
insert into res select 'impaye_depuis = date de l''événement du passage en impayé ; null pour un actif', 't,t',
  concat_ws(',', (select impaye_depuis = maj from public.abonnements where user_id = '00000000-0000-4000-8000-000000000402'),
                 (select impaye_depuis is null from public.abonnements where user_id = '00000000-0000-4000-8000-000000000401'));
-- 404 : impayé depuis 9 jours, puis un nouvel événement « impayé » d'hier (past_due puis unpaid) : la grâce n'est pas prolongée.
insert into res select '404 actif, impayé il y a 9 jours, impayé encore hier', 'ok,ok,ok',
  concat_ws(',', public.abonnement_appliquer('evt_testfp404a', '00000000-0000-4000-8000-000000000404', 'actif', 'cus_testfp404', 'sub_testfp404',
                                             now() + interval '18 days', now() - interval '12 days'),
                 public.abonnement_appliquer('evt_testfp404b', '00000000-0000-4000-8000-000000000404', 'impaye', 'cus_testfp404', 'sub_testfp404',
                                             now() + interval '18 days', now() - interval '9 days'),
                 public.abonnement_appliquer('evt_testfp404c', '00000000-0000-4000-8000-000000000404', 'impaye', 'cus_testfp404', 'sub_testfp404',
                                             now() + interval '18 days', now() - interval '1 day'));
insert into res select 'un 2e événement impayé ne prolonge pas la grâce (inactif, passage gardé à 9 jours)', 'f,t',
  concat_ws(',', prive.flairplus_actif('00000000-0000-4000-8000-000000000404'),
                 (select impaye_depuis < now() - interval '8 days' and maj > now() - interval '2 days'
                  from public.abonnements where user_id = '00000000-0000-4000-8000-000000000404'));
-- 404 paie enfin : actif, passage en impayé effacé.
insert into res select '404 payé', 'ok',
  public.abonnement_appliquer('evt_testfp404d', '00000000-0000-4000-8000-000000000404', 'actif', 'cus_testfp404', 'sub_testfp404',
                              now() + interval '30 days', now() - interval '1 hour');
insert into res select '404 payé : actif, impaye_depuis effacé', 't,t',
  concat_ws(',', prive.flairplus_actif('00000000-0000-4000-8000-000000000404'),
                 (select impaye_depuis is null from public.abonnements where user_id = '00000000-0000-4000-8000-000000000404'));
-- Non-régression de abonnement_appliquer (lot 2) : rejeu et événement plus ancien toujours refusés.
insert into res select 'rejeu et événement ancien toujours refusés', 'rejeu,ancien',
  concat_ws(',', public.abonnement_appliquer('evt_testfp402b', '00000000-0000-4000-8000-000000000402', 'actif', 'cus_testfp402', 'sub_testfp402',
                                             now() + interval '27 days', now()),
                 public.abonnement_appliquer('evt_testfp402z', '00000000-0000-4000-8000-000000000402', 'annule', 'cus_testfp402', 'sub_testfp402',
                                             null, now() - interval '5 days'));
insert into res select 'après rejeu et ancien : 402 toujours impayé et dans sa grâce', 'impaye,t',
  concat_ws(',', (select statut from public.abonnements where user_id = '00000000-0000-4000-8000-000000000402'),
                 prive.flairplus_actif('00000000-0000-4000-8000-000000000402'));

-- ---------- 3. Essai possible : vérifié, jamais abonné, au moins 30 notes ----------
-- 30 notes valides (notes sur 10 en nombre ou en texte, étoiles ; vu ou abandon) pour 401, 405, 406 et 407.
insert into public.titres (user_id, id, doc)
select u.id::uuid, 'test-fp-' || g,
       case g % 3 when 0 then jsonb_build_object('statut', 'vu', 'note', 8)
                  when 1 then jsonb_build_object('statut', 'abandon', 'note', '4.5')
                  else jsonb_build_object('statut', 'vu', 'etoiles', 3) end
from (values ('00000000-0000-4000-8000-000000000401'), ('00000000-0000-4000-8000-000000000405'),
             ('00000000-0000-4000-8000-000000000406'), ('00000000-0000-4000-8000-000000000407')) u(id),
     generate_series(1, 30) g;
-- 408 : 29 notes valides et 7 qui ne comptent pas.
insert into public.titres (user_id, id, doc)
select '00000000-0000-4000-8000-000000000408', 'test-fp-' || g, jsonb_build_object('statut', 'vu', 'note', 7)
from generate_series(1, 29) g;
insert into public.titres (user_id, id, doc) values
  ('00000000-0000-4000-8000-000000000408', 'test-fp-x1', '{"statut":"a_voir","note":9}'),
  ('00000000-0000-4000-8000-000000000408', 'test-fp-x2', '{"statut":"vu","note":"abc"}'),
  ('00000000-0000-4000-8000-000000000408', 'test-fp-x3', '{"statut":"vu","note":11}'),
  ('00000000-0000-4000-8000-000000000408', 'test-fp-x4', '{"statut":"vu","note":0}'),
  ('00000000-0000-4000-8000-000000000408', 'test-fp-x5', '{"statut":"vu","etoiles":5}'),
  ('00000000-0000-4000-8000-000000000408', 'test-fp-x6', '{"statut":"vu","note":{"m":8}}'),
  ('00000000-0000-4000-8000-000000000408', 'test-fp-x7', '{"statut":"candidat","etoiles":4}');
insert into res select 'essai possible : 30 notes sans abonnement oui ; non vérifié, anonyme, déjà abonné, 29 notes non', 't,f,f,f,f',
  concat_ws(',', prive.essai_possible('00000000-0000-4000-8000-000000000405'), prive.essai_possible('00000000-0000-4000-8000-000000000406'),
                 prive.essai_possible('00000000-0000-4000-8000-000000000407'), prive.essai_possible('00000000-0000-4000-8000-000000000401'),
                 prive.essai_possible('00000000-0000-4000-8000-000000000408'));
insert into res select 'même compte que flair_titres() : 408 a 29 notes', '29',
  (select count(*)::text from public.flair_titres() f where f.user_id = '00000000-0000-4000-8000-000000000408' and f.note);
insert into public.titres (user_id, id, doc) values ('00000000-0000-4000-8000-000000000408', 'test-fp-30', '{"statut":"vu","etoiles":4}');
insert into res select '408 à sa 30e note : essai possible', 'true', prive.essai_possible('00000000-0000-4000-8000-000000000408')::text;
-- Un ancien abonné (même annulé) n'a plus droit à l'essai, même avec 30 notes.
insert into public.titres (user_id, id, doc)
select '00000000-0000-4000-8000-000000000403', 'test-fp-' || g, '{"statut":"vu","note":6}'::jsonb from generate_series(1, 30) g;
insert into res select '403 annulé', 'ok',
  public.abonnement_appliquer('evt_testfp403c', '00000000-0000-4000-8000-000000000403', 'annule', 'cus_testfp403', 'sub_testfp403',
                              null, now() - interval '1 hour');
insert into res select '403 (30 notes, annulé) : essai impossible', 'false', prive.essai_possible('00000000-0000-4000-8000-000000000403')::text;

-- ---------- 4. paiement_droit étendu (interrupteur allumé dans la transaction seulement) ----------
update public.reglages_app set valeur = true where cle = 'flairplus_actif';
insert into res select 'paiement_droit : 405 accepté avec essai, 408 accepté avec essai', 'null,true,null,true',
  concat_ws(',', coalesce(public.paiement_droit('00000000-0000-4000-8000-000000000405')->>'refus', 'null'),
                 public.paiement_droit('00000000-0000-4000-8000-000000000405')->>'essai_possible',
                 coalesce(public.paiement_droit('00000000-0000-4000-8000-000000000408')->>'refus', 'null'),
                 public.paiement_droit('00000000-0000-4000-8000-000000000408')->>'essai_possible');
insert into res select 'paiement_droit : impayé dans sa grâce = deja_abonne, sans essai', 'deja_abonne,false',
  concat_ws(',', public.paiement_droit('00000000-0000-4000-8000-000000000402')->>'refus',
                 public.paiement_droit('00000000-0000-4000-8000-000000000402')->>'essai_possible');
insert into res select 'paiement_droit : ancien abonné accepté sans essai, même client Stripe', 'null,false,cus_testfp403',
  concat_ws(',', coalesce(public.paiement_droit('00000000-0000-4000-8000-000000000403')->>'refus', 'null'),
                 public.paiement_droit('00000000-0000-4000-8000-000000000403')->>'essai_possible',
                 public.paiement_droit('00000000-0000-4000-8000-000000000403')->>'client_ext');
insert into res select 'paiement_droit : non vérifié et anonyme refusés', 'non_verifie,non_verifie',
  concat_ws(',', public.paiement_droit('00000000-0000-4000-8000-000000000406')->>'refus',
                 public.paiement_droit('00000000-0000-4000-8000-000000000407')->>'refus');

-- ---------- 5. mon_flairplus : l'état de l'appelant, et de lui seul ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000401","role":"authenticated"}', true);
set local role authenticated;
insert into res select 'mon_flairplus : 5 clés exactement (debloque_jusqua, lot 3 B1)', 'actif,debloque_jusqua,essai_possible,fin_periode,statut',
  (select string_agg(k, ',' order by k) from jsonb_object_keys(public.mon_flairplus()) k);
insert into res select '401 : actif, statut actif, fin de période rendue, pas d''essai', 'true,actif,t,false',
  concat_ws(',', public.mon_flairplus()->>'actif', public.mon_flairplus()->>'statut',
                 (public.mon_flairplus()->>'fin_periode')::timestamptz > now(), public.mon_flairplus()->>'essai_possible');
do $$ begin perform prive.essai_possible('00000000-0000-4000-8000-000000000405');
  insert into res values ('401 : essai_possible d''un autre refusé', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('401 : essai_possible d''un autre refusé', 'refusé', 'refusé');
  when others then insert into res values ('401 : essai_possible d''un autre refusé', 'refusé', sqlerrm); end $$;
do $$ begin perform prive.flairplus_actif('00000000-0000-4000-8000-000000000402');
  insert into res values ('401 : flairplus_actif d''un autre refusé', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('401 : flairplus_actif d''un autre refusé', 'refusé', 'refusé');
  when others then insert into res values ('401 : flairplus_actif d''un autre refusé', 'refusé', sqlerrm); end $$;
do $$ begin perform public.paiement_droit('00000000-0000-4000-8000-000000000405');
  insert into res values ('401 : paiement_droit refusé', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('401 : paiement_droit refusé', 'refusé', 'refusé');
  when others then insert into res values ('401 : paiement_droit refusé', 'refusé', sqlerrm); end $$;
do $$ begin update public.abonnements set impaye_depuis = now() where user_id = '00000000-0000-4000-8000-000000000401';
  insert into res values ('401 : écriture de impaye_depuis refusée', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('401 : écriture de impaye_depuis refusée', 'refusé', 'refusé');
  when others then insert into res values ('401 : écriture de impaye_depuis refusée', 'refusé', sqlerrm); end $$;
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000402","role":"authenticated"}', true);
set local role authenticated;
insert into res select '402 (impayé depuis 2 jours) : actif, statut impaye', 'true,impaye',
  concat_ws(',', public.mon_flairplus()->>'actif', public.mon_flairplus()->>'statut');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000404","role":"authenticated"}', true);
set local role authenticated;
insert into res select '404 (repayé) : actif, statut actif', 'true,actif',
  concat_ws(',', public.mon_flairplus()->>'actif', public.mon_flairplus()->>'statut');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000403","role":"authenticated"}', true);
set local role authenticated;
insert into res select '403 (annulé) : inactif, statut annule, pas d''essai', 'false,annule,false',
  concat_ws(',', public.mon_flairplus()->>'actif', public.mon_flairplus()->>'statut', public.mon_flairplus()->>'essai_possible');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000405","role":"authenticated"}', true);
set local role authenticated;
insert into res select '405 (sans abonnement, 30 notes) : inactif, statut et fin nuls, essai possible', 'false,null,null,true',
  concat_ws(',', public.mon_flairplus()->>'actif', coalesce(public.mon_flairplus()->>'statut', 'null'),
                 coalesce(public.mon_flairplus()->>'fin_periode', 'null'), public.mon_flairplus()->>'essai_possible');
insert into res select '405 ne voit que sa ligne d''abonnement (aucune)', '0', (select count(*)::text from public.abonnements);
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000407","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
insert into res select '407 (anonyme, 30 notes) : inactif, pas d''essai', 'false,false',
  concat_ws(',', public.mon_flairplus()->>'actif', public.mon_flairplus()->>'essai_possible');
reset role;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
do $$ begin perform public.mon_flairplus();
  insert into res values ('authenticated sans sub : non_connecte', 'non_connecte', 'accepté');
exception when others then insert into res values ('authenticated sans sub : non_connecte', 'non_connecte', sqlerrm); end $$;
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
do $$ begin perform public.mon_flairplus();
  insert into res values ('anon : mon_flairplus refusé', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('anon : mon_flairplus refusé', 'refusé', 'refusé');
  when others then insert into res values ('anon : mon_flairplus refusé', 'refusé', sqlerrm); end $$;
reset role;

select count(*) filter (where attendu = obtenu) as reussis, count(*) as total,
       jsonb_agg(jsonb_build_object('nom', nom, 'attendu', attendu, 'obtenu', obtenu)) filter (where attendu <> obtenu) as echecs
from res;
rollback;
