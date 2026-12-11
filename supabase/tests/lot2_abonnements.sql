-- Tests du lot 2 (B2, transaction annulée) : abonnements lisibles seulement par leur titulaire, aucune écriture
-- client, écriture par la clé de service avec anti-rejeu, flairplus_actif, droit de payer. À exécuter d'un bloc, en
-- tant que postgres, APRÈS la migration 20261212100000_lot2_abonnements.sql (et 20261212090000_lot2_comptes.sql).
-- Résultat attendu : reussis = total, echecs = null (les booléens réunis par concat_ws s'écrivent t et f).
-- Faux comptes *@example.com et un anonyme de test ; l'interrupteur flairplus_actif n'est allumé que dans la
-- transaction. Tout est annulé par le rollback final.
begin;
create temp table res (nom text, attendu text, obtenu text) on commit drop;
grant all on res to authenticated, anon;

-- ---------- 0. Lecture seule, avant tout ajout ----------
insert into res select 'interrupteur flairplus_actif présent et éteint', 'false',
  (select valeur::text from public.reglages_app where cle = 'flairplus_actif');
insert into res select 'RLS active sur abonnements et paiements_vus', '2',
  (select count(*)::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where ((n.nspname = 'public' and c.relname = 'abonnements') or (n.nspname = 'prive' and c.relname = 'paiements_vus'))
     and c.relrowsecurity);
insert into res select 'abonnements : une seule politique, en lecture', 'SELECT',
  (select string_agg(cmd, ',') from pg_policies where schemaname = 'public' and tablename = 'abonnements');
-- Droits : écriture et RPC réservées à la clé de service ; aucun droit d'écriture client.
insert into res select 'authenticated : aucun droit insert, update, delete sur abonnements', 'f,f,f',
  concat_ws(',', has_table_privilege('authenticated', 'public.abonnements', 'insert'),
                 has_table_privilege('authenticated', 'public.abonnements', 'update'),
                 has_table_privilege('authenticated', 'public.abonnements', 'delete'));
insert into res select 'anon : aucun droit sur abonnements', 'false',
  has_table_privilege('anon', 'public.abonnements', 'select,insert,update,delete')::text;
insert into res select 'RPC abonnement_appliquer : service oui, authenticated non, anon non', 't,f,f',
  concat_ws(',', has_function_privilege('service_role', 'public.abonnement_appliquer(text, uuid, text, text, text, timestamptz, timestamptz)', 'execute'),
                 has_function_privilege('authenticated', 'public.abonnement_appliquer(text, uuid, text, text, text, timestamptz, timestamptz)', 'execute'),
                 has_function_privilege('anon', 'public.abonnement_appliquer(text, uuid, text, text, text, timestamptz, timestamptz)', 'execute'));
insert into res select 'RPC paiement_droit : service oui, authenticated non, anon non', 't,f,f',
  concat_ws(',', has_function_privilege('service_role', 'public.paiement_droit(uuid)', 'execute'),
                 has_function_privilege('authenticated', 'public.paiement_droit(uuid)', 'execute'),
                 has_function_privilege('anon', 'public.paiement_droit(uuid)', 'execute'));
insert into res select 'service : accès au schéma prive et aux deux fonctions privées', 't,t,t',
  concat_ws(',', has_schema_privilege('service_role', 'prive', 'usage'),
                 has_function_privilege('service_role', 'prive.abonnement_appliquer(text, uuid, text, text, text, timestamptz, timestamptz)', 'execute'),
                 has_function_privilege('service_role', 'prive.paiement_droit(uuid)', 'execute'));
insert into res select 'prive.flairplus_actif : ni anon ni authenticated', 'f,f',
  concat_ws(',', has_function_privilege('anon', 'prive.flairplus_actif(uuid)', 'execute'),
                 has_function_privilege('authenticated', 'prive.flairplus_actif(uuid)', 'execute'));

-- ---------- 1. Faux comptes ----------
-- 301, 302, 305 : vérifiés ; 303 : anonyme ; 304 : e-mail non confirmé.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data, is_anonymous)
values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000301', 'authenticated', 'authenticated', 'ab1-lot2@example.com', '', now(), now(), now(), '{}', '{"prenom":"TestAb1"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000302', 'authenticated', 'authenticated', 'ab2-lot2@example.com', '', now(), now(), now(), '{}', '{"prenom":"TestAb2"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000303', 'authenticated', 'authenticated', null, '', null, now(), now(), '{}', '{}', true),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000304', 'authenticated', 'authenticated', 'ab4-lot2@example.com', '', null, now(), now(), '{}', '{"prenom":"TestAb4"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000305', 'authenticated', 'authenticated', 'ab5-lot2@example.com', '', now(), now(), now(), '{}', '{"prenom":"TestAb5"}', false);

-- ---------- 2. Écriture par la RPC du webhook (appelée ici en postgres ; droits vérifiés au §0) ----------
insert into res select 'écriture 301 (essai)', 'ok',
  public.abonnement_appliquer('evt_testab301a', '00000000-0000-4000-8000-000000000301', 'essai', 'cus_testab301', 'sub_testab301',
                              now() + interval '7 days', now() - interval '10 minutes');
insert into res select 'écriture 302 (actif)', 'ok',
  public.abonnement_appliquer('evt_testab302a', '00000000-0000-4000-8000-000000000302', 'actif', 'cus_testab302', 'sub_testab302',
                              now() + interval '30 days', now() - interval '10 minutes');
insert into res select 'rejeu du même événement refusé', 'rejeu',
  public.abonnement_appliquer('evt_testab302a', '00000000-0000-4000-8000-000000000302', 'annule', 'cus_testab302', 'sub_testab302',
                              null, now());
insert into res select 'rejeu : rien n''a été écrit (302 toujours actif)', 'actif',
  (select statut from public.abonnements where user_id = '00000000-0000-4000-8000-000000000302');
insert into res select 'rejeu stocké : 2 événements vus', '2',
  (select count(*)::text from prive.paiements_vus where id in ('evt_testab301a', 'evt_testab302a'));
insert into res select 'événement plus ancien que l''état gardé ignoré', 'ancien',
  public.abonnement_appliquer('evt_testab302b', '00000000-0000-4000-8000-000000000302', 'annule', 'cus_testab302', 'sub_testab302',
                              null, now() - interval '1 hour');
insert into res select 'annulation d''un AUTRE abonnement ignorée tant que l''actuel est actif', 'ancien',
  public.abonnement_appliquer('evt_testab302c', '00000000-0000-4000-8000-000000000302', 'annule', 'cus_testab302', 'sub_testab302autre',
                              null, now());
insert into res select 'compte inexistant ignoré', 'inconnu',
  public.abonnement_appliquer('evt_testab399', '00000000-0000-4000-8000-000000000399', 'actif', 'cus_testab399', 'sub_testab399',
                              now() + interval '30 days', now());
insert into res select 'sans user_id ni abonnement connu, ignoré', 'inconnu',
  public.abonnement_appliquer('evt_testab398', null, 'actif', null, 'sub_testab398', now() + interval '30 days', now());
insert into res select 'aucune ligne écrite pour les ignorés', '0',
  (select count(*)::text from public.abonnements
   where user_id = '00000000-0000-4000-8000-000000000399' or abonnement_ext in ('sub_testab398', 'sub_testab302autre'));
do $$ begin perform public.abonnement_appliquer('pas-un-evt', '00000000-0000-4000-8000-000000000301', 'actif', null, 'sub_testab301', null, now());
  insert into res values ('id d''événement invalide refusé', 'evenement_invalide', 'accepté');
exception when others then insert into res values ('id d''événement invalide refusé', 'evenement_invalide', sqlerrm); end $$;
do $$ begin perform public.abonnement_appliquer('evt_testab301z', '00000000-0000-4000-8000-000000000301', 'gratuit', null, 'sub_testab301', null, now());
  insert into res values ('statut hors liste refusé', 'refusé', 'accepté');
exception when check_violation then insert into res values ('statut hors liste refusé', 'refusé', 'refusé');
  when others then insert into res values ('statut hors liste refusé', 'refusé', sqlerrm); end $$;
insert into res select 'statut refusé : événement non marqué vu (transaction annulée)', '0',
  (select count(*)::text from prive.paiements_vus where id = 'evt_testab301z');

-- ---------- 3. flairplus_actif ----------
insert into res select 'flairplus_actif : essai en cours, actif, sans abonnement', 't,t,f',
  concat_ws(',', prive.flairplus_actif('00000000-0000-4000-8000-000000000301'), prive.flairplus_actif('00000000-0000-4000-8000-000000000302'),
                 prive.flairplus_actif('00000000-0000-4000-8000-000000000305'));
-- Compte retrouvé par abonnement_ext (événement sans metadata) : 301 passe à annulé.
insert into res select 'compte retrouvé par abonnement_ext', 'ok',
  public.abonnement_appliquer('evt_testab301b', null, 'annule', null, 'sub_testab301', now() + interval '7 days', now() - interval '5 minutes');
insert into res select 'annulé (même avec une fin de période à venir) : inactif, client_ext gardé', 'f,cus_testab301',
  concat_ws(',', prive.flairplus_actif('00000000-0000-4000-8000-000000000301'),
                 (select client_ext from public.abonnements where user_id = '00000000-0000-4000-8000-000000000301'));
-- 302 : période échue.
insert into res select 'période échue', 'ok',
  public.abonnement_appliquer('evt_testab302d', '00000000-0000-4000-8000-000000000302', 'actif', 'cus_testab302', 'sub_testab302',
                              now() - interval '1 day', now() - interval '5 minutes');
insert into res select 'actif mais période échue : inactif', 'false', prive.flairplus_actif('00000000-0000-4000-8000-000000000302')::text;
insert into res select 'impayé', 'ok',
  public.abonnement_appliquer('evt_testab302e', '00000000-0000-4000-8000-000000000302', 'impaye', 'cus_testab302', 'sub_testab302',
                              now() + interval '30 days', now() - interval '4 minutes');
-- Depuis le lot 3 (20261213090000_lot3_flairplus.sql) : un impayé garde Flair+ 7 jours (avant : 'false').
insert into res select 'impayé récent (fin de période à venir) : actif pendant la grâce de 7 jours', 'true', prive.flairplus_actif('00000000-0000-4000-8000-000000000302')::text;
-- 302 redevient actif pour la suite.
insert into res select '302 réactivé', 'ok',
  public.abonnement_appliquer('evt_testab302f', '00000000-0000-4000-8000-000000000302', 'actif', 'cus_testab302', 'sub_testab302',
                              now() + interval '30 days', now() - interval '3 minutes');

-- ---------- 4. Droits du client : il ne lit que sa ligne et ne peut rien écrire ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000301","role":"authenticated"}', true);
set local role authenticated;
insert into res select '301 lit sa ligne', '1', (select count(*)::text from public.abonnements where user_id = '00000000-0000-4000-8000-000000000301');
insert into res select '301 ne lit pas la ligne de 302', '0', (select count(*)::text from public.abonnements where user_id = '00000000-0000-4000-8000-000000000302');
insert into res select '301 ne voit que sa ligne en tout', '1', (select count(*)::text from public.abonnements);
do $$ begin update public.abonnements set statut = 'actif', fin_periode = now() + interval '10 years' where user_id = '00000000-0000-4000-8000-000000000301';
  insert into res values ('301 : update de sa ligne refusé', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('301 : update de sa ligne refusé', 'refusé', 'refusé');
  when others then insert into res values ('301 : update de sa ligne refusé', 'refusé', sqlerrm); end $$;
do $$ begin insert into public.abonnements (user_id, statut, fin_periode) values ('00000000-0000-4000-8000-000000000305', 'actif', now() + interval '1 year');
  insert into res values ('301 : insert refusé', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('301 : insert refusé', 'refusé', 'refusé');
  when others then insert into res values ('301 : insert refusé', 'refusé', sqlerrm); end $$;
do $$ begin delete from public.abonnements where user_id = '00000000-0000-4000-8000-000000000301';
  insert into res values ('301 : delete refusé', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('301 : delete refusé', 'refusé', 'refusé');
  when others then insert into res values ('301 : delete refusé', 'refusé', sqlerrm); end $$;
do $$ begin perform public.abonnement_appliquer('evt_testab301x', '00000000-0000-4000-8000-000000000301', 'actif', null, 'sub_testab301', now() + interval '1 year', now());
  insert into res values ('301 : RPC du webhook refusée', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('301 : RPC du webhook refusée', 'refusé', 'refusé');
  when others then insert into res values ('301 : RPC du webhook refusée', 'refusé', sqlerrm); end $$;
do $$ begin perform prive.abonnement_appliquer('evt_testab301y', '00000000-0000-4000-8000-000000000301', 'actif', null, 'sub_testab301', now() + interval '1 year', now());
  insert into res values ('301 : fonction privée du webhook refusée', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('301 : fonction privée du webhook refusée', 'refusé', 'refusé');
  when others then insert into res values ('301 : fonction privée du webhook refusée', 'refusé', sqlerrm); end $$;
do $$ begin perform prive.flairplus_actif('00000000-0000-4000-8000-000000000302');
  insert into res values ('301 : flairplus_actif d''un autre refusé', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('301 : flairplus_actif d''un autre refusé', 'refusé', 'refusé');
  when others then insert into res values ('301 : flairplus_actif d''un autre refusé', 'refusé', sqlerrm); end $$;
do $$ begin perform public.paiement_droit('00000000-0000-4000-8000-000000000302');
  insert into res values ('301 : paiement_droit refusé', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('301 : paiement_droit refusé', 'refusé', 'refusé');
  when others then insert into res values ('301 : paiement_droit refusé', 'refusé', sqlerrm); end $$;
do $$ begin perform count(*) from prive.paiements_vus;
  insert into res values ('301 : table anti-rejeu illisible', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('301 : table anti-rejeu illisible', 'refusé', 'refusé');
  when others then insert into res values ('301 : table anti-rejeu illisible', 'refusé', sqlerrm); end $$;
reset role;
insert into res select 'après les essais du client : 301 toujours annulé, 305 sans ligne', 'annule,0',
  concat_ws(',', (select statut from public.abonnements where user_id = '00000000-0000-4000-8000-000000000301'),
                 (select count(*)::text from public.abonnements where user_id = '00000000-0000-4000-8000-000000000305'));
-- Un anonyme ne lit rien d'autre que sa (absente) ligne ; anon n'a aucun accès.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000303","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
insert into res select 'compte anonyme : 0 ligne visible', '0', (select count(*)::text from public.abonnements);
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
do $$ begin perform count(*) from public.abonnements;
  insert into res values ('anon : abonnements illisibles', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('anon : abonnements illisibles', 'refusé', 'refusé');
  when others then insert into res values ('anon : abonnements illisibles', 'refusé', sqlerrm); end $$;
reset role;

-- ---------- 5. Droit de payer (fonction edge paiement) ----------
insert into res select 'interrupteur éteint : vérifié refusé (flairplus_eteint)', 'flairplus_eteint',
  coalesce(public.paiement_droit('00000000-0000-4000-8000-000000000305')->>'refus', 'null');
insert into res select 'anonyme refusé (non_verifie)', 'non_verifie',
  coalesce(public.paiement_droit('00000000-0000-4000-8000-000000000303')->>'refus', 'null');
insert into res select 'e-mail non confirmé refusé (non_verifie)', 'non_verifie',
  coalesce(public.paiement_droit('00000000-0000-4000-8000-000000000304')->>'refus', 'null');
update public.reglages_app set valeur = true where cle = 'flairplus_actif'; -- dans la transaction seulement
insert into res select 'interrupteur allumé : vérifié sans abonnement accepté', 'null',
  coalesce(public.paiement_droit('00000000-0000-4000-8000-000000000305')->>'refus', 'null');
insert into res select 'interrupteur allumé : anonyme toujours refusé', 'non_verifie',
  coalesce(public.paiement_droit('00000000-0000-4000-8000-000000000303')->>'refus', 'null');
insert into res select 'déjà abonné refusé, client Stripe rendu', 'deja_abonne,cus_testab302',
  concat_ws(',', public.paiement_droit('00000000-0000-4000-8000-000000000302')->>'refus',
                 public.paiement_droit('00000000-0000-4000-8000-000000000302')->>'client_ext');
insert into res select 'ancien abonné (annulé) accepté, même client Stripe', 'null,cus_testab301',
  concat_ws(',', coalesce(public.paiement_droit('00000000-0000-4000-8000-000000000301')->>'refus', 'null'),
                 public.paiement_droit('00000000-0000-4000-8000-000000000301')->>'client_ext');

-- ---------- 6. Suppression du compte : l'abonnement part en cascade ----------
delete from auth.users where id = '00000000-0000-4000-8000-000000000302';
insert into res select 'compte supprimé : ligne d''abonnement supprimée', '0',
  (select count(*)::text from public.abonnements where user_id = '00000000-0000-4000-8000-000000000302');

select count(*) filter (where attendu = obtenu) as reussis, count(*) as total,
       jsonb_agg(jsonb_build_object('nom', nom, 'attendu', attendu, 'obtenu', obtenu)) filter (where attendu <> obtenu) as echecs
from res;
rollback;
