-- Tests du lot 3 (B1, transaction annulée) : mesure du lot 3, événements écrits par abonnement_appliquer, pub
-- volontaire (pub_debloquer, debloque_jusqua hors de flairplus_actif), carte sponsorisée (sponsorises_en_cours, admin),
-- deception_fiable, 4 contrôles et indicateurs (admin_pourtoi, admin_revenus.essais_payants), droits.
-- À exécuter d'un bloc, en tant que postgres, APRÈS la migration 20261214090000_lot3_pourtoi.sql.
-- Résultat attendu : reussis = total, echecs = null (les booléens réunis par concat_ws s'écrivent t et f).
-- Faux comptes : *@example.com (exclus des statistiques), un anonyme, et, comme aux lots 0 et 2, des comptes
-- *@exemple-test.invalid comptés comme vraies personnes (601 à 634) pour vérifier contrôles et indicateurs.
-- Les chiffres globaux sont comparés AVANT/APRÈS (écarts exacts) : les données réelles ne changent pas le résultat.
-- Les interrupteurs ne changent que dans la transaction. Tout est annulé par le rollback final.
begin;
create temp table res (nom text, attendu text, obtenu text) on commit drop;
create temp table snap (k text primary key, v jsonb) on commit drop;
create temp table deb (k text primary key, r jsonb) on commit drop;
create temp table camp (k text primary key, id bigint) on commit drop;
grant all on res, snap, deb, camp to authenticated, anon;

create function pg_temp.u(n text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-000000000' || n)::uuid $$;
create function pg_temp.ms(t timestamptz) returns bigint language sql immutable as $$ select (extract(epoch from t) * 1000)::bigint $$;
create function pg_temp.ctrl(j jsonb, c text) returns int language sql immutable as $$
  select (x->>'nombre')::int from jsonb_array_elements(j) x where x->>'code' = c $$;
create function pg_temp.k(i jsonb) returns numeric language sql immutable as $$
  select coalesce(round((i->>'v')::numeric * (i->>'n')::numeric), 0) $$;
create function pg_temp.ev(p_nom text, p_user text, p_props jsonb) returns void language sql as $$
  insert into public.evenements (user_id, nom, props) values (pg_temp.u(p_user), p_nom, p_props) $$;

-- ---------- 0. Structure et droits ----------
insert into res select 'interrupteurs pub_active, flairplus_actif, sponsorise_actif éteints', 'false,false,false',
  concat_ws(',', (select valeur::text from public.reglages_app where cle = 'pub_active'),
                 (select valeur::text from public.reglages_app where cle = 'flairplus_actif'),
                 (select valeur::text from public.reglages_app where cle = 'sponsorise_actif'));
insert into res select 'RLS active sur prive.sponsorises et prive.deblocages', 't,t',
  concat_ws(',', (select relrowsecurity from pg_class where oid = 'prive.sponsorises'::regclass),
                 (select relrowsecurity from pg_class where oid = 'prive.deblocages'::regclass));
insert into res select 'aucun droit client (lecture ou écriture) sur prive.sponsorises et prive.deblocages', 'false',
  (select bool_or(has_table_privilege(r, t, p))::text
   from unnest(array['anon', 'authenticated']) r, unnest(array['prive.sponsorises', 'prive.deblocages']) t,
        unnest(array['select', 'insert', 'update', 'delete']) p);
insert into res select 'RPC client pub_debloquer, sponsorises_en_cours, deception_fiable : authenticated oui, anon non', 't,f,t,f,t,f',
  concat_ws(',', has_function_privilege('authenticated', 'public.pub_debloquer()', 'execute'),
                 has_function_privilege('anon', 'public.pub_debloquer()', 'execute'),
                 has_function_privilege('authenticated', 'public.sponsorises_en_cours()', 'execute'),
                 has_function_privilege('anon', 'public.sponsorises_en_cours()', 'execute'),
                 has_function_privilege('authenticated', 'public.deception_fiable()', 'execute'),
                 has_function_privilege('anon', 'public.deception_fiable()', 'execute'));
insert into res select 'RPC admin (pourtoi, sponsorises, sponsorise_ecrire) : anon non', 'f,f,f',
  concat_ws(',', has_function_privilege('anon', 'public.admin_pourtoi()', 'execute'),
                 has_function_privilege('anon', 'public.admin_sponsorises()', 'execute'),
                 has_function_privilege('anon', 'public.admin_sponsorise_ecrire(bigint, text, text, text, integer, date, date, boolean)', 'execute'));
insert into res select 'prive.flair_essais : ni anon ni authenticated', 'f,f',
  concat_ws(',', has_function_privilege('anon', 'prive.flair_essais()', 'execute'),
                 has_function_privilege('authenticated', 'prive.flair_essais()', 'execute'));
insert into res select 'abonnement_appliquer : service oui, authenticated non (inchangé)', 't,f',
  concat_ws(',', has_function_privilege('service_role', 'public.abonnement_appliquer(text, uuid, text, text, text, timestamptz, timestamptz)', 'execute'),
                 has_function_privilege('authenticated', 'public.abonnement_appliquer(text, uuid, text, text, text, timestamptz, timestamptz)', 'execute'));

-- ---------- 1. Faux comptes ----------
-- 501 : vérifié, sans abonnement (pub volontaire, mesure) ; 502 : essai puis achat puis annulation ; 503 : abonné
-- actif ; 504 : anonyme ; 505 : en essai ; 506 : essai, 1er prélèvement refusé, puis payé ; 508 : vérifié sans rien ;
-- 5c1 : admin. Tous @example.com (exclus).
-- 601 à 620 : la « foule » ; 621 à 634 : scénarios des contrôles et indicateurs (vraies personnes de test).
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data, is_anonymous)
select '00000000-0000-0000-0000-000000000000'::uuid, pg_temp.u(v.n), 'authenticated', 'authenticated', v.e, '', v.c, now(), now(), '{}'::jsonb,
       jsonb_build_object('prenom', 'Test' || v.n), v.a
from (values ('501', 'pt501-lot3@example.com', now()::timestamptz, false), ('502', 'pt502-lot3@example.com', now(), false),
             ('503', 'pt503-lot3@example.com', now(), false), ('504', null::text, null::timestamptz, true),
             ('505', 'pt505-lot3@example.com', now(), false), ('506', 'pt506-lot3@example.com', now(), false),
             ('508', 'pt508-lot3@example.com', now(), false),
             ('5c1', 'pt5c1-lot3@example.com', now(), false)) v(n, e, c, a)
union all
select '00000000-0000-0000-0000-000000000000'::uuid, pg_temp.u(g::text), 'authenticated', 'authenticated', 'pt' || g || '-lot3@exemple-test.invalid',
       '', now(), now(), now(), '{}'::jsonb, jsonb_build_object('prenom', 'Test' || g), false
from generate_series(601, 634) g;
insert into public.admins (user_id) values (pg_temp.u('5c1'));

-- ---------- 2. Chiffres AVANT (admin de test en aal2) ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000005c1","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
insert into snap values ('ctrl_avant', public.admin_controle()), ('pt_avant', public.admin_pourtoi()),
  ('deception_avant', jsonb_build_object('moteur', (public.admin_moteur()->'deception'->>'fiable')::boolean, 'rpc', public.deception_fiable()));
reset role;
insert into res select 'deception_fiable = admin_moteur().deception.fiable (avant)', 'true',
  ((select v->'moteur' = v->'rpc' from snap where k = 'deception_avant'))::text;

-- ---------- 3. Mesure : noms et propriétés du lot 3 ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000501","role":"authenticated"}', true);
set local role authenticated;
select public.evenement(n, '{}', null, 'b5b5b5b5-0000-4000-8000-000000000501')
from unnest(array['carrousel', 'pas_pour_moi', 'filtre', 'voir_plus', 'tri_choix', 'question_lendemain', 'profil_vu',
                  'achat_ouvert', 'gerer_abonnement', 'pub_recompense', 'sponsorise',
                  'flairplus_essai', 'achat', 'desabonnement']) n;
select public.evenement('je_regarde', '{"zone":"carrousel","rang":2,"a_deux":true,"x":1}', null, 'b5b5b5b5-0000-4000-8000-000000000502');
select public.evenement('sponsorise', '{"action":"vue","campagne":12,"m":7.8}', null, 'b5b5b5b5-0000-4000-8000-000000000502');
select public.evenement('flairplus_page', '{"depuis":"profil","fonction":"filtres","formule":"annuel"}', null, 'b5b5b5b5-0000-4000-8000-000000000502');
select public.evenement('filtre', '{"quoi":"moins_2h","etat":true}', null, 'b5b5b5b5-0000-4000-8000-000000000502');
select public.evenement('carrousel', '{"vues":5}', null, 'b5b5b5b5-0000-4000-8000-000000000502');
select public.evenement('tri_choix', '{"vus":15}', null, 'b5b5b5b5-0000-4000-8000-000000000502');
select public.evenement('pub_affichee', '{"ecran":"noter"}', null, 'b5b5b5b5-0000-4000-8000-000000000502');
reset role;
insert into res select 'les 11 nouveaux noms acceptés avec une session', 'achat_ouvert,carrousel,filtre,gerer_abonnement,pas_pour_moi,profil_vu,pub_recompense,question_lendemain,sponsorise,tri_choix,voir_plus',
  (select string_agg(nom, ',' order by nom) from public.evenements
   where appareil = 'b5b5b5b5-0000-4000-8000-000000000501' and nom not in ('flairplus_essai', 'achat', 'desabonnement'));
insert into res select 'flairplus_essai, achat, desabonnement refusés venant d''un client', '0',
  (select count(*)::text from public.evenements where user_id = pg_temp.u('501') and nom in ('flairplus_essai', 'achat', 'desabonnement'));
insert into res select 'nouvelles propriétés gardées, inconnue jetée', 'a_deux,action,campagne,depuis,ecran,etat,fonction,formule,m,quoi,rang,vues,vus,zone',
  (select string_agg(distinct k, ',' order by k) from public.evenements e, jsonb_object_keys(e.props) k
   where e.appareil = 'b5b5b5b5-0000-4000-8000-000000000502');
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select public.evenement('sponsorise', '{"action":"vue"}', null, 'b5b5b5b5-0000-4000-8000-000000000503');
select public.evenement('carrousel', '{"vues":5}', null, 'b5b5b5b5-0000-4000-8000-000000000503');
reset role;
insert into res select 'sans session : événements du lot 3 ignorés', '0',
  (select count(*)::text from public.evenements where appareil = 'b5b5b5b5-0000-4000-8000-000000000503');

-- ---------- 4. abonnement_appliquer écrit flairplus_essai, achat, desabonnement ----------
insert into res select '502 : essai, essai, actif, impayé, actif, annulé, rejeu, ancien', 'ok,ok,ok,ok,ok,ok,rejeu,ancien',
  concat_ws(',',
    public.abonnement_appliquer('evt_testpt502a', pg_temp.u('502'), 'essai', 'cus_testpt502', 'sub_testpt502', now() - interval '3 days', now() - interval '10 days'),
    public.abonnement_appliquer('evt_testpt502b', pg_temp.u('502'), 'essai', 'cus_testpt502', 'sub_testpt502', now() - interval '3 days', now() - interval '9 days'),
    public.abonnement_appliquer('evt_testpt502c', pg_temp.u('502'), 'actif', 'cus_testpt502', 'sub_testpt502', now() + interval '20 days', now() - interval '3 days'),
    public.abonnement_appliquer('evt_testpt502d', pg_temp.u('502'), 'impaye', 'cus_testpt502', 'sub_testpt502', now() + interval '20 days', now() - interval '2 days'),
    public.abonnement_appliquer('evt_testpt502e', pg_temp.u('502'), 'actif', 'cus_testpt502', 'sub_testpt502', now() + interval '20 days', now() - interval '1 day'),
    public.abonnement_appliquer('evt_testpt502f', pg_temp.u('502'), 'annule', 'cus_testpt502', 'sub_testpt502', null, now() - interval '1 hour'),
    public.abonnement_appliquer('evt_testpt502f', pg_temp.u('502'), 'annule', 'cus_testpt502', 'sub_testpt502', null, now()),
    public.abonnement_appliquer('evt_testpt502g', pg_temp.u('502'), 'actif', 'cus_testpt502', 'sub_testpt502', now() + interval '20 days', now() - interval '20 days'));
insert into res select '502 : un événement par passage (essai, essai payé, fin), ni reprise ni rejeu ni ancien',
  'flairplus_essai:null:false,achat:essai:true,desabonnement:actif:false',
  (select string_agg(nom || ':' || coalesce(props->>'avant', 'null') || ':' || (props->>'apres_essai'), ',' order by cree)
   from public.evenements where user_id = pg_temp.u('502') and nom in ('flairplus_essai', 'achat', 'desabonnement'));
insert into res select '502 : événements datés de Stripe, sans source ni appareil', 'true',
  (select bool_and(source is null and appareil is null) and min(cree) = now() - interval '10 days'
   from public.evenements where user_id = pg_temp.u('502'))::text;
insert into res select '506 : essai, impayé (1er prélèvement refusé), payé', 'ok,ok,ok',
  concat_ws(',',
    public.abonnement_appliquer('evt_testpt506a', pg_temp.u('506'), 'essai', 'cus_testpt506', 'sub_testpt506', now() - interval '3 days', now() - interval '10 days'),
    public.abonnement_appliquer('evt_testpt506b', pg_temp.u('506'), 'impaye', 'cus_testpt506', 'sub_testpt506', now() + interval '27 days', now() - interval '3 days'),
    public.abonnement_appliquer('evt_testpt506c', pg_temp.u('506'), 'actif', 'cus_testpt506', 'sub_testpt506', now() + interval '27 days', now() - interval '1 day'));
insert into res select '506 : le paiement après l''impayé compte comme achat d''un essai', 'flairplus_essai:null:false,achat:impaye:true',
  (select string_agg(nom || ':' || coalesce(props->>'avant', 'null') || ':' || (props->>'apres_essai'), ',' order by cree)
   from public.evenements where user_id = pg_temp.u('506'));
insert into res select '503 abonné actif, 505 en essai', 'ok,ok',
  concat_ws(',',
    public.abonnement_appliquer('evt_testpt503a', pg_temp.u('503'), 'actif', 'cus_testpt503', 'sub_testpt503', now() + interval '30 days', now() - interval '1 hour'),
    public.abonnement_appliquer('evt_testpt505a', pg_temp.u('505'), 'essai', 'cus_testpt505', 'sub_testpt505', now() + interval '6 days', now() - interval '1 hour'));
insert into res select '503 : achat direct (avant nul) ; 505 : essai', 'achat:null|flairplus_essai:null',
  concat_ws('|', (select string_agg(nom || ':' || coalesce(props->>'avant', 'null'), ',') from public.evenements where user_id = pg_temp.u('503')),
                 (select string_agg(nom || ':' || coalesce(props->>'avant', 'null'), ',') from public.evenements where user_id = pg_temp.u('505')));

-- ---------- 5. Pub volontaire : un déblocage par 24 h, refusé à un abonné ou à un essai ----------
update public.reglages_app set valeur = false where cle in ('pub_active', 'flairplus_actif');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000501","role":"authenticated"}', true);
set local role authenticated;
insert into deb values ('501_eteint', public.pub_debloquer());
reset role;
update public.reglages_app set valeur = true where cle in ('pub_active', 'flairplus_actif');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000501","role":"authenticated"}', true);
set local role authenticated;
insert into deb values ('501_1', public.pub_debloquer());
insert into deb values ('501_2', public.pub_debloquer());
insert into deb values ('501_mon', public.mon_flairplus());
reset role;
insert into res select 'interrupteurs éteints : pub_eteinte', 'pub_eteinte', (select r->>'refus' from deb where k = '501_eteint');
insert into res select '1er déblocage accordé pour 24 h', 'null,t',
  concat_ws(',', coalesce((select r->>'refus' from deb where k = '501_1'), 'null'),
                 (select (r->>'debloque_jusqua')::timestamptz = now() + interval '24 hours' from deb where k = '501_1'));
insert into res select '2e déblocage dans les 24 h : deja_debloque, fin rendue', 'deja_debloque,t',
  concat_ws(',', (select r->>'refus' from deb where k = '501_2'),
                 (select (r->>'debloque_jusqua')::timestamptz = now() + interval '24 hours' from deb where k = '501_2'));
insert into res select 'un seul déblocage enregistré', '1', (select count(*)::text from prive.deblocages where user_id = pg_temp.u('501'));
insert into res select 'mon_flairplus : 5 clés, actif faux, debloque_jusqua rendu', 'actif,debloque_jusqua,essai_possible,fin_periode,statut|false|t',
  concat_ws('|', (select string_agg(cle, ',' order by cle) from deb, jsonb_object_keys(deb.r) cle where deb.k = '501_mon'),
                 (select r->>'actif' from deb where k = '501_mon'),
                 (select (r->>'debloque_jusqua')::timestamptz = now() + interval '24 hours' from deb where k = '501_mon'));
insert into res select 'débloqué : flairplus_actif faux, paiement_droit sans refus (l''achat reste possible)', 'false,null',
  concat_ws(',', prive.flairplus_actif(pg_temp.u('501'))::text,
                 coalesce(public.paiement_droit(pg_temp.u('501'))->>'refus', 'null'));
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000503","role":"authenticated"}', true);
set local role authenticated;
insert into deb values ('503', public.pub_debloquer());
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000505","role":"authenticated"}', true);
set local role authenticated;
insert into deb values ('505', public.pub_debloquer());
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000504","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
insert into deb values ('504', public.pub_debloquer());
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000508","role":"authenticated"}', true);
set local role authenticated;
insert into deb values ('508_mon', public.mon_flairplus());
reset role;
insert into res select 'abonné, en essai, anonyme : refusés', 'deja_abonne,deja_abonne,compte_requis',
  concat_ws(',', (select r->>'refus' from deb where k = '503'), (select r->>'refus' from deb where k = '505'),
                 (select r->>'refus' from deb where k = '504'));
insert into res select 'aucun déblocage écrit pour un refus', '0',
  (select count(*)::text from prive.deblocages where user_id in (pg_temp.u('503'), pg_temp.u('505'), pg_temp.u('504')));
insert into res select '508 : debloque_jusqua nul (il ne voit pas celui de 501)', 'null',
  coalesce((select r->>'debloque_jusqua' from deb where k = '508_mon'), 'null');
-- 25 h plus tard : un nouveau déblocage est permis.
update prive.deblocages set debut = debut - interval '25 hours', fin = fin - interval '25 hours' where user_id = pg_temp.u('501');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000501","role":"authenticated"}', true);
set local role authenticated;
insert into deb values ('501_3', public.pub_debloquer());
reset role;
insert into res select 'après 24 h : nouveau déblocage accordé (2 au total)', 'null,2',
  concat_ws(',', coalesce((select r->>'refus' from deb where k = '501_3'), 'null'),
                 (select count(*)::text from prive.deblocages where user_id = pg_temp.u('501')));
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
do $$ begin perform public.pub_debloquer(); insert into res values ('sans sub : non_connecte', 'non_connecte', 'accepté');
exception when others then insert into res values ('sans sub : non_connecte', 'non_connecte', sqlerrm); end $$;
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
do $$ begin perform public.pub_debloquer(); insert into res values ('anon : pub_debloquer refusé', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('anon : pub_debloquer refusé', 'refusé', 'refusé');
  when others then insert into res values ('anon : pub_debloquer refusé', 'refusé', sqlerrm); end $$;
reset role;

-- ---------- 6. Carte sponsorisée : saisie admin, sponsorises_en_cours ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000005c1","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
insert into camp select 'c1', (public.admin_sponsorise_ecrire(null, ' Distributeur test ', 'Film test', 'movie', 603,
  (now() at time zone 'Europe/Paris')::date - 1, (now() at time zone 'Europe/Paris')::date + 5)->>'id')::bigint;
insert into camp select 'c2', (public.admin_sponsorise_ecrire(null, 'Distributeur passé', 'Série passée', 'tv', 1399,
  (now() at time zone 'Europe/Paris')::date - 20, (now() at time zone 'Europe/Paris')::date - 2)->>'id')::bigint;
insert into camp select 'c3', (public.admin_sponsorise_ecrire(null, 'Distributeur arrêté', 'Film arrêté', 'movie', 27205,
  (now() at time zone 'Europe/Paris')::date - 1, (now() at time zone 'Europe/Paris')::date + 5, false)->>'id')::bigint;
insert into camp select 'c3_modif', (public.admin_sponsorise_ecrire((select id from camp where k = 'c3'), 'Distributeur arrêté', 'Film arrêté', 'movie', 27205,
  (now() at time zone 'Europe/Paris')::date - 1, (now() at time zone 'Europe/Paris')::date + 9, false)->>'id')::bigint;
do $$ begin perform public.admin_sponsorise_ecrire(null, 'X', 'Y', 'livre', 1, current_date, current_date + 1);
  insert into res values ('média invalide refusé', 'sponsorise_invalide', 'accepté');
exception when others then insert into res values ('média invalide refusé', 'sponsorise_invalide', sqlerrm); end $$;
do $$ begin perform public.admin_sponsorise_ecrire(null, 'X', 'Y', 'movie', 1, current_date, current_date - 1);
  insert into res values ('fin avant le début refusée', 'sponsorise_invalide', 'accepté');
exception when others then insert into res values ('fin avant le début refusée', 'sponsorise_invalide', sqlerrm); end $$;
do $$ begin perform public.admin_sponsorise_ecrire(-1, 'X', 'Y', 'movie', 1, current_date, current_date + 1);
  insert into res values ('campagne inconnue refusée', 'sponsorise_inconnu', 'accepté');
exception when others then insert into res values ('campagne inconnue refusée', 'sponsorise_inconnu', sqlerrm); end $$;
reset role;
insert into res select 'saisie : annonceur nettoyé, modification sur la même ligne, 4 lignes au journal', 'Distributeur test,t,4',
  concat_ws(',', (select annonceur from prive.sponsorises where id = (select id from camp where k = 'c1')),
                 (select (select id from camp where k = 'c3') = (select id from camp where k = 'c3_modif')),
                 (select count(*)::text from public.journal_admin where admin = pg_temp.u('5c1') and action = 'sponsorise'));
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000508","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
do $$ begin perform public.admin_sponsorise_ecrire(null, 'X', 'Y', 'movie', 1, current_date, current_date + 1);
  insert into res values ('non-admin : saisie refusée', 'admin_requis', 'accepté');
exception when others then insert into res values ('non-admin : saisie refusée', 'admin_requis', sqlerrm); end $$;
do $$ begin perform public.admin_sponsorises(); insert into res values ('non-admin : liste refusée', 'admin_requis', 'accepté');
exception when others then insert into res values ('non-admin : liste refusée', 'admin_requis', sqlerrm); end $$;
do $$ begin perform public.admin_pourtoi(); insert into res values ('non-admin : indicateurs refusés', 'admin_requis', 'accepté');
exception when others then insert into res values ('non-admin : indicateurs refusés', 'admin_requis', sqlerrm); end $$;
do $$ begin perform count(*) from prive.sponsorises; insert into res values ('client : lecture de prive.sponsorises refusée', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('client : lecture de prive.sponsorises refusée', 'refusé', 'refusé');
  when others then insert into res values ('client : lecture de prive.sponsorises refusée', 'refusé', sqlerrm); end $$;
do $$ begin perform count(*) from prive.deblocages; insert into res values ('client : lecture de prive.deblocages refusée', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('client : lecture de prive.deblocages refusée', 'refusé', 'refusé');
  when others then insert into res values ('client : lecture de prive.deblocages refusée', 'refusé', sqlerrm); end $$;
do $$ begin insert into prive.deblocages (user_id, fin) values ('00000000-0000-4000-8000-000000000508', now() + interval '1 year');
  insert into res values ('client : écriture d''un déblocage refusée', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('client : écriture d''un déblocage refusée', 'refusé', 'refusé');
  when others then insert into res values ('client : écriture d''un déblocage refusée', 'refusé', sqlerrm); end $$;
do $$ begin perform prive.flair_essais(); insert into res values ('client : prive.flair_essais refusée', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('client : prive.flair_essais refusée', 'refusé', 'refusé');
  when others then insert into res values ('client : prive.flair_essais refusée', 'refusé', sqlerrm); end $$;
-- Interrupteur éteint : vide.
insert into deb values ('508_eteint', public.sponsorises_en_cours());
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000005c1","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
do $$ begin perform public.admin_sponsorises(); insert into res values ('admin sans MFA : liste refusée', 'mfa_requise', 'accepté');
exception when others then insert into res values ('admin sans MFA : liste refusée', 'mfa_requise', sqlerrm); end $$;
reset role;
update public.reglages_app set valeur = true where cle = 'sponsorise_actif';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000508","role":"authenticated"}', true);
set local role authenticated;
insert into deb values ('508_allume', public.sponsorises_en_cours());
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000503","role":"authenticated"}', true);
set local role authenticated;
insert into deb values ('503_allume', public.sponsorises_en_cours());
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000501","role":"authenticated"}', true);
set local role authenticated;
insert into deb values ('501_allume', public.sponsorises_en_cours());
reset role;
insert into res select 'sponsorises_en_cours vide quand l''interrupteur est éteint', '[]', (select r::text from deb where k = '508_eteint');
insert into res select 'allumé : la seule campagne du jour, active', '1,t',
  concat_ws(',', (select jsonb_array_length(r)::text from deb where k = '508_allume'),
                 (select (r->0->>'campagne')::bigint = (select id from camp where k = 'c1') from deb where k = '508_allume'));
insert into res select 'allumé : clés rendues', 'annonceur,campagne,fin,media,titre,tmdb_id',
  (select string_agg(x, ',' order by x) from deb, jsonb_object_keys(deb.r->0) x where deb.k = '508_allume');
insert into res select 'allumé : vide pour un abonné et pour un compte débloqué', '[],[]',
  concat_ws(',', (select r::text from deb where k = '503_allume'), (select r::text from deb where k = '501_allume'));
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
do $$ begin perform public.sponsorises_en_cours(); insert into res values ('anon : sponsorises_en_cours refusé', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('anon : sponsorises_en_cours refusé', 'refusé', 'refusé');
  when others then insert into res values ('anon : sponsorises_en_cours refusé', 'refusé', sqlerrm); end $$;
reset role;

-- ---------- 7. Données des vraies personnes de test (601 à 634) ----------
-- Foule : 20 vues de c1 (m 7,5), 5 refus et 1 Je regarde ; 19 vues de c2 ; 2 titres recommandés notés chacun.
select pg_temp.ev('sponsorise', g::text, jsonb_build_object('action', 'vue', 'campagne', (select id from camp where k = 'c1'), 'm', 7.5)) from generate_series(601, 620) g;
select pg_temp.ev('sponsorise', g::text, jsonb_build_object('action', 'pas_pour_moi', 'campagne', (select id from camp where k = 'c1'))) from generate_series(601, 605) g;
select pg_temp.ev('sponsorise', '601', jsonb_build_object('action', 'je_regarde', 'campagne', (select id from camp where k = 'c1'), 'm', 7.5));
select pg_temp.ev('sponsorise', g::text, jsonb_build_object('action', 'vue', 'campagne', (select id from camp where k = 'c2'), 'm', 7.5)) from generate_series(601, 619) g;
select pg_temp.ev('sponsorise', '508', jsonb_build_object('action', 'vue', 'campagne', (select id from camp where k = 'c1'), 'm', 5)); -- exclu (@example.com)
insert into public.titres (user_id, id, doc)
select pg_temp.u(g::text), 'test-pt-r' || i,
       jsonb_build_object('statut', 'vu', 'note', case when i = 1 then 8 else 4 end, 'source', 'tmdb', 'origine', 'pour_toi',
                          'prev', jsonb_build_object('m', 8), 't', jsonb_build_object('eni', 1))
from generate_series(601, 620) g, generate_series(1, 2) i;
-- 621 : Je regarde. A noté 2 jours après, B noté 15 jours après, C sans note depuis 9 jours, D d'hier (fenêtre pas
-- passée), S sans prévision figée (contrôle). 508 : Je regarde sans prévision, exclu.
insert into public.titres (user_id, id, doc) values
  (pg_temp.u('621'), 'test-pt-jA', jsonb_build_object('statut', 'vu', 'note', 8, 'source', 'tmdb', 'origine', 'pour_toi', 'prev', jsonb_build_object('m', 8), 't', jsonb_build_object('eni', 1),
                                                      'jeRegardeLe', pg_temp.ms(now() - interval '10 days'), 'maj', pg_temp.ms(now() - interval '8 days'))),
  (pg_temp.u('621'), 'test-pt-jB', jsonb_build_object('statut', 'vu', 'note', 6, 'source', 'tmdb', 'origine', 'pour_toi', 'prev', jsonb_build_object('m', 8), 't', jsonb_build_object('eni', 1),
                                                      'jeRegardeLe', pg_temp.ms(now() - interval '20 days'), 'maj', pg_temp.ms(now() - interval '5 days'))),
  (pg_temp.u('621'), 'test-pt-jC', jsonb_build_object('statut', 'je_regarde', 'source', 'tmdb', 'origine', 'pour_toi', 'prev', jsonb_build_object('m', 7.5), 't', jsonb_build_object('eni', 1),
                                                      'jeRegardeLe', pg_temp.ms(now() - interval '9 days'))),
  (pg_temp.u('621'), 'test-pt-jD', jsonb_build_object('statut', 'je_regarde', 'source', 'tmdb', 'origine', 'pour_toi', 'prev', jsonb_build_object('m', 7.5), 't', jsonb_build_object('eni', 1),
                                                      'jeRegardeLe', pg_temp.ms(now() - interval '1 day'))),
  (pg_temp.u('621'), 'test-pt-jS', jsonb_build_object('statut', 'je_regarde', 'source', 'tmdb', 'origine', 'pour_toi', 't', jsonb_build_object('eni', 1),
                                                      'jeRegardeLe', pg_temp.ms(now() - interval '1 hour'))),
  (pg_temp.u('508'), 'test-pt-jX', jsonb_build_object('statut', 'je_regarde', 'source', 'tmdb', 'origine', 'pour_toi', 't', jsonb_build_object('eni', 1),
                                                      'jeRegardeLe', pg_temp.ms(now() - interval '9 days')));
-- 622 : 10 cartes du carrousel vues, 2 Déjà vu dans le carrousel, 1 ailleurs.
select pg_temp.ev('carrousel', '622', '{"vues":5}'), pg_temp.ev('carrousel', '622', '{"vues":5}'),
       pg_temp.ev('deja_vu', '622', '{"zone":"carrousel"}'), pg_temp.ev('deja_vu', '622', '{"zone":"carrousel"}'),
       pg_temp.ev('deja_vu', '622', '{"origine":"noter"}');
-- 623 : 3 pubs commencées, 2 accordées, 1 interrompue.
select pg_temp.ev('pub_recompense', '623', ('{"action":"' || a || '"}')::jsonb)
from unnest(array['proposee', 'commencee', 'commencee', 'commencee', 'accordee', 'accordee', 'interrompue']) a;
-- 624 : carte vue à 6,5 ; 625 : vue sans m, puis Je regarde sans m (seule la vue compte).
select pg_temp.ev('sponsorise', '624', jsonb_build_object('action', 'vue', 'campagne', (select id from camp where k = 'c1'), 'm', 6.5));
select pg_temp.ev('sponsorise', '625', jsonb_build_object('action', 'vue', 'campagne', (select id from camp where k = 'c1')));
select pg_temp.ev('sponsorise', '625', jsonb_build_object('action', 'je_regarde', 'campagne', (select id from camp where k = 'c1')));
-- 626 : abonné depuis 2 jours ; 627 : déblocage en cours ; 628 : abonné il y a 5 jours, annulé il y a 3 jours.
-- Tous trois voient ensuite une carte à 8 : seuls 626 et 627 sont des anomalies.
insert into res select 'scénarios abonnements 626 à 634 écrits', 'ok,ok,ok,ok,ok,ok,ok,ok,ok,ok,ok,ok',
  concat_ws(',',
    public.abonnement_appliquer('evt_testpt626a', pg_temp.u('626'), 'actif', 'cus_testpt626', 'sub_testpt626', now() + interval '28 days', now() - interval '2 days'),
    public.abonnement_appliquer('evt_testpt628a', pg_temp.u('628'), 'actif', 'cus_testpt628', 'sub_testpt628', now() + interval '25 days', now() - interval '5 days'),
    public.abonnement_appliquer('evt_testpt628b', pg_temp.u('628'), 'annule', 'cus_testpt628', 'sub_testpt628', null, now() - interval '3 days'),
    -- 629 : actif dont la fin de période est passée depuis 3 jours (écart).
    public.abonnement_appliquer('evt_testpt629a', pg_temp.u('629'), 'actif', 'cus_testpt629', 'sub_testpt629', now() - interval '3 days', now() - interval '33 days'),
    -- 630 : impayé depuis 9 jours, jamais annulé (écart).
    public.abonnement_appliquer('evt_testpt630a', pg_temp.u('630'), 'actif', 'cus_testpt630', 'sub_testpt630', now() + interval '18 days', now() - interval '12 days'),
    public.abonnement_appliquer('evt_testpt630b', pg_temp.u('630'), 'impaye', 'cus_testpt630', 'sub_testpt630', now() + interval '18 days', now() - interval '9 days'),
    -- 631 : essai il y a 10 jours, payé il y a 3 jours ; 632 : essai il y a 10 jours, arrêté sans carte il y a 3 jours.
    public.abonnement_appliquer('evt_testpt631a', pg_temp.u('631'), 'essai', 'cus_testpt631', 'sub_testpt631', now() - interval '3 days', now() - interval '10 days'),
    public.abonnement_appliquer('evt_testpt631b', pg_temp.u('631'), 'actif', 'cus_testpt631', 'sub_testpt631', now() + interval '27 days', now() - interval '3 days'),
    public.abonnement_appliquer('evt_testpt632a', pg_temp.u('632'), 'essai', 'cus_testpt632', 'sub_testpt632', now() - interval '3 days', now() - interval '10 days'),
    public.abonnement_appliquer('evt_testpt632b', pg_temp.u('632'), 'annule', 'cus_testpt632', 'sub_testpt632', null, now() - interval '3 days'),
    -- 633 : essai commencé il y a 2 jours ; 634 : essai de 14 jours (écart).
    public.abonnement_appliquer('evt_testpt633a', pg_temp.u('633'), 'essai', 'cus_testpt633', 'sub_testpt633', now() + interval '5 days', now() - interval '2 days'),
    public.abonnement_appliquer('evt_testpt634a', pg_temp.u('634'), 'essai', 'cus_testpt634', 'sub_testpt634', now() + interval '14 days', now()));
insert into prive.deblocages (user_id, debut, fin) values (pg_temp.u('627'), now() - interval '1 hour', now() + interval '23 hours');
select pg_temp.ev('sponsorise', n, jsonb_build_object('action', 'vue', 'campagne', (select id from camp where k = 'c1'), 'm', 8))
from unnest(array['626', '627', '628']) n;
-- 503 (abonné, @example.com) voit une carte : exclu des contrôles.
select pg_temp.ev('sponsorise', '503', jsonb_build_object('action', 'vue', 'campagne', (select id from camp where k = 'c1'), 'm', 8));

-- ---------- 8. Chiffres APRÈS ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000005c1","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
insert into snap values ('ctrl_apres', public.admin_controle()), ('pt_apres', public.admin_pourtoi()),
  ('revenus', public.admin_revenus()), ('sponsorises', public.admin_sponsorises()),
  ('deception_apres', jsonb_build_object('moteur', (public.admin_moteur()->'deception'->>'fiable')::boolean, 'rpc', public.deception_fiable()));
reset role;
create temp table d as select
  (select v from snap where k = 'ctrl_avant') as ca, (select v from snap where k = 'ctrl_apres') as cp,
  (select v from snap where k = 'pt_avant') as pa, (select v from snap where k = 'pt_apres') as pp;

-- Contrôles : écarts exacts.
insert into res select 'contrôle je_regarde_sans_prev +1 (621 ; 508 exclu)', '1',
  (select pg_temp.ctrl(cp, 'je_regarde_sans_prev') - pg_temp.ctrl(ca, 'je_regarde_sans_prev') from d)::text;
insert into res select 'contrôle sponsorise_sous_7 +2 (6,5 et vue sans m ; 508 exclu)', '2',
  (select pg_temp.ctrl(cp, 'sponsorise_sous_7') - pg_temp.ctrl(ca, 'sponsorise_sous_7') from d)::text;
insert into res select 'contrôle sponsorise_abonne +2 (abonné, débloqué ; ancien abonné et 503 exclus)', '2',
  (select pg_temp.ctrl(cp, 'sponsorise_abonne') - pg_temp.ctrl(ca, 'sponsorise_abonne') from d)::text;
insert into res select 'contrôle ecart_abonnements +3 (fin passée, impayé de 9 jours, essai de 14 jours)', '3',
  (select pg_temp.ctrl(cp, 'ecart_abonnements') - pg_temp.ctrl(ca, 'ecart_abonnements') from d)::text;
insert into res select 'contrôles : 11 codes, aucun indisponible', '11,0',
  concat_ws(',', (select jsonb_array_length(cp)::text from d),
                 (select count(*)::text from d, jsonb_array_elements(d.cp) x where x ? 'indispo'));

-- Indicateurs : écarts exacts de n et du numérateur.
insert into res select 'je_regarde_notes_7j : +3 titres, +1 noté sous 7 jours', '3,1',
  (select concat_ws(',', (pp->'je_regarde_notes_7j'->>'n')::int - (pa->'je_regarde_notes_7j'->>'n')::int,
                         pg_temp.k(pp->'je_regarde_notes_7j') - pg_temp.k(pa->'je_regarde_notes_7j')) from d);
insert into res select 'deja_vu_carrousel : +10 cartes vues, +2 Déjà vu dans le carrousel', '10,2',
  (select concat_ws(',', (pp->'deja_vu_carrousel'->>'n')::int - (pa->'deja_vu_carrousel'->>'n')::int,
                         pg_temp.k(pp->'deja_vu_carrousel') - pg_temp.k(pa->'deja_vu_carrousel')) from d);
insert into res select 'pubs_au_bout : +3 commencées, +2 accordées', '3,2',
  (select concat_ws(',', (pp->'pubs_au_bout'->>'n')::int - (pa->'pubs_au_bout'->>'n')::int,
                         pg_temp.k(pp->'pubs_au_bout') - pg_temp.k(pa->'pubs_au_bout')) from d);
insert into res select 'deblocages : +1 (627 ; 501 exclu)', '1',
  (select ((pp->'deblocages'->>'v')::int - (pa->'deblocages'->>'v')::int)::text from d);
insert into res select 'refus_sponsorise : +44 cartes vues, +5 refus', '44,5',
  (select concat_ws(',', (pp->'refus_sponsorise'->>'n')::int - (pa->'refus_sponsorise'->>'n')::int,
                         pg_temp.k(pp->'refus_sponsorise') - pg_temp.k(pa->'refus_sponsorise')) from d);
insert into res select 'essais : +4 personnes (631 à 634 ; 502 et 505 exclus)', '4',
  (select ((pp->'essais'->>'v')::int - (pa->'essais'->>'v')::int)::text from d);
insert into res select 'essais_payants : +2 essais terminés, +1 payé', '2,1',
  (select concat_ws(',', (pp->'essais_payants'->>'n')::int - (pa->'essais_payants'->>'n')::int,
                         pg_temp.k(pp->'essais_payants') - pg_temp.k(pa->'essais_payants')) from d);
insert into res select 'admin_revenus.essais_payants = admin_pourtoi.essais_payants', 'true',
  ((select v->'essais_payants' from snap where k = 'revenus') = (select pp->'essais_payants' from d))::text;

-- Totaux de l'annonceur : à partir de 20 personnes seulement ; 508 exclu.
insert into res select 'admin_sponsorises : c1 (25 personnes, 508 et 503 exclus) totaux rendus, c2 (19) masqués', '25,25,2,5|null',
  concat_ws('|',
    (select concat_ws(',', x->'totaux'->>'personnes', x->'totaux'->>'vues', x->'totaux'->>'je_regarde', x->'totaux'->>'refus')
     from snap, jsonb_array_elements(snap.v->'campagnes') x where snap.k = 'sponsorises' and (x->>'id')::bigint = (select id from camp where k = 'c1')),
    (select coalesce(x->>'totaux', 'null')
     from snap, jsonb_array_elements(snap.v->'campagnes') x where snap.k = 'sponsorises' and (x->>'id')::bigint = (select id from camp where k = 'c2')));
insert into res select 'admin_sponsorises : en cours (c1 oui, c2 non, c3 arrêtée non), interrupteur lu', 'true,false,false,true',
  concat_ws(',',
    (select x->>'en_cours' from snap, jsonb_array_elements(snap.v->'campagnes') x where snap.k = 'sponsorises' and (x->>'id')::bigint = (select id from camp where k = 'c1')),
    (select x->>'en_cours' from snap, jsonb_array_elements(snap.v->'campagnes') x where snap.k = 'sponsorises' and (x->>'id')::bigint = (select id from camp where k = 'c2')),
    (select x->>'en_cours' from snap, jsonb_array_elements(snap.v->'campagnes') x where snap.k = 'sponsorises' and (x->>'id')::bigint = (select id from camp where k = 'c3')),
    (select v->>'interrupteur' from snap where k = 'sponsorises'));

-- deception_fiable : 20 vraies personnes et 40 titres recommandés notés de plus suffisent ; même règle que l'admin.
insert into res select 'deception_fiable vrai avec 20 personnes et 40 recommandés de plus, = admin_moteur', 'true,true',
  (select concat_ws(',', v->>'rpc', (v->'rpc' = v->'moteur')::text) from snap where k = 'deception_apres');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000501","role":"authenticated"}', true);
set local role authenticated;
insert into res select 'deception_fiable : un booléen, lisible par un compte ordinaire', 'boolean,true',
  concat_ws(',', pg_typeof(public.deception_fiable())::text, public.deception_fiable()::text);
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
do $$ begin perform public.deception_fiable(); insert into res values ('anon : deception_fiable refusé', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('anon : deception_fiable refusé', 'refusé', 'refusé');
  when others then insert into res values ('anon : deception_fiable refusé', 'refusé', sqlerrm); end $$;
reset role;

select count(*) filter (where attendu = obtenu) as reussis, count(*) as total,
       jsonb_agg(jsonb_build_object('nom', nom, 'attendu', attendu, 'obtenu', obtenu)) filter (where attendu is distinct from obtenu) as echecs
from res;
rollback;
