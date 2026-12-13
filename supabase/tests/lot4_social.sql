-- Tests du lot 4 (mission B, transaction annulée) : droit au social et « premiers 100 », amis, envois, groupes,
-- invitation, mode couple, droits (RLS, anon, écritures directes refusées).
-- À exécuter d'un bloc, en tant que postgres, APRÈS la migration 20261215090000_lot4_social.sql.
-- Résultat attendu : reussis = total, echecs = null (comme les tests du lot 3).
-- Faux comptes : *@example.com (droit « test », sans occuper de place), un non vérifié, un anonyme, et des comptes
-- *@exemple-test.invalid comptés comme vraies personnes (721 à 723 et 100 « remplisseurs ») pour la limite des
-- 100 premiers. Identifiants : 00000000-0000-4000-8000-000000000XXX.
-- L'interrupteur offre_100_premiers ne change que dans la transaction. Aucune donnée existante n'est lue ni écrite
-- (sauf le décompte de prive.premiers_100, complété par des remplisseurs annulés au rollback).
begin;
update public.reglages_app set valeur = true where cle = 'flairplus_actif'; -- annulé au rollback : simule Flair+ en vente
create temp table res (nom text, attendu text, obtenu text) on commit drop;
create temp table kv (k text primary key, v text) on commit drop;
grant all on res, kv to authenticated, anon;

create function pg_temp.u(n text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-000000000' || n)::uuid $$;

-- Exécute une requête (une colonne texte) en tant que la personne n (rôle authenticated). Rend la valeur,
-- 'NULL' si elle est nulle, ou 'ERR:' + le message si la requête échoue.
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
-- Idem sans session (rôle anon).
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

-- ---------- 0. Faux comptes ----------
-- 701 Alice, 702 Bob, 703 Carole, 704 Dave, 705 Eve (tiers) : vérifiés, @example.com.
-- 706 : e-mail non confirmé ; 707 : anonyme ; 709 : vérifié, hors de tout (titre détesté qui ne doit jamais sortir).
-- 721, 722, 723 : vraies personnes de test (723 abonné Flair+). 801 à 806 : comptes des groupes. a00 à a63 : remplisseurs.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data, is_anonymous)
select '00000000-0000-0000-0000-000000000000'::uuid, pg_temp.u(v.n), 'authenticated', 'authenticated', v.e, '', v.c, now(), now(), '{}'::jsonb,
       jsonb_build_object('prenom', v.p), v.a
from (values ('701', 'l4-701@example.com', now()::timestamptz, false, 'Alice'),
             ('702', 'l4-702@example.com', now(), false, 'Bob'),
             ('703', 'l4-703@example.com', now(), false, 'Carole'),
             ('704', 'l4-704@example.com', now(), false, 'Dave'),
             ('705', 'l4-705@example.com', now(), false, 'Eve'),
             ('706', 'l4-706@example.com', null::timestamptz, false, 'Nonverifie'),
             ('707', null::text, null::timestamptz, true, 'Anonyme'),
             ('709', 'l4-709@example.com', now(), false, 'Hors'),
             ('721', 'l4-721@exemple-test.invalid', now(), false, 'Reel1'),
             ('722', 'l4-722@exemple-test.invalid', now(), false, 'Reel2'),
             ('723', 'l4-723@exemple-test.invalid', now(), false, 'Reel3'),
             ('801', 'l4-801@example.com', now(), false, 'G1'), ('802', 'l4-802@example.com', now(), false, 'G2'),
             ('803', 'l4-803@example.com', now(), false, 'G3'), ('804', 'l4-804@example.com', now(), false, 'G4'),
             ('805', 'l4-805@example.com', now(), false, 'G5'), ('806', 'l4-806@example.com', now(), false, 'G6')) v(n, e, c, a, p)
union all
select '00000000-0000-0000-0000-000000000000'::uuid, pg_temp.u('a' || lpad(to_hex(g), 2, '0')), 'authenticated', 'authenticated',
       'l4-a' || g || '@exemple-test.invalid', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb, false
from generate_series(0, 99) g;
-- Le déclencheur creer_profil a créé les profils (prénom lu dans les métadonnées).

-- ---------- 1. Structure et droits ----------
insert into res select 'RLS active sur les 6 tables publiques et les 2 tables prive du lot 4', 't,t,t,t,t,t,t,t',
  concat_ws(',', (select relrowsecurity from pg_class where oid = 'public.amis'::regclass),
                 (select relrowsecurity from pg_class where oid = 'public.envois'::regclass),
                 (select relrowsecurity from pg_class where oid = 'public.groupes'::regclass),
                 (select relrowsecurity from pg_class where oid = 'public.groupe_membres'::regclass),
                 (select relrowsecurity from pg_class where oid = 'public.groupe_titres'::regclass),
                 (select relrowsecurity from pg_class where oid = 'public.couple_balayage'::regclass),
                 (select relrowsecurity from pg_class where oid = 'prive.premiers_100'::regclass),
                 (select relrowsecurity from pg_class where oid = 'prive.social_limites'::regclass));
insert into res select 'anon : aucun droit sur les tables du lot 4', 'false',
  (select bool_or(has_table_privilege('anon', t, p))::text
   from unnest(array['public.amis', 'public.envois', 'public.groupes', 'public.groupe_membres', 'public.groupe_titres',
                     'public.couple_balayage', 'prive.premiers_100', 'prive.social_limites']) t,
        unnest(array['select', 'insert', 'update', 'delete']) p);
insert into res select 'authenticated : lecture seule sur amis, envois, groupes (écriture par RPC)', 'false',
  (select bool_or(has_table_privilege('authenticated', t, p))::text
   from unnest(array['public.amis', 'public.envois', 'public.groupes', 'public.groupe_membres', 'public.groupe_titres']) t,
        unnest(array['insert', 'update', 'delete']) p);
insert into res select 'authenticated : aucun droit sur prive.premiers_100 ni prive.social_limites', 'false',
  (select bool_or(has_table_privilege('authenticated', t, p))::text
   from unnest(array['prive.premiers_100', 'prive.social_limites']) t, unnest(array['select', 'insert', 'update', 'delete']) p);
insert into res select 'anon : seule invitation_info est appelable parmi les RPC du lot 4', 'invitation_info',
  (select string_agg(p.proname, ',' order by p.proname) from pg_proc p
   where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')
     and p.proname in ('mon_social', 'mon_code_ami', 'ajouter_ami', 'retirer_ami', 'mes_amis', 'publier_partage', 'ami_fiche',
                       'gouts_communs', 'envoyer_titre', 'mes_envois', 'envoi_lu', 'groupe_creer', 'groupe_rejoindre',
                       'groupe_quitter', 'groupe_retirer_membre', 'groupe_ajouter_titre', 'groupe_retirer_titre', 'mes_groupes',
                       'groupe_contraintes', 'invitation_info', 'couple_matchs'));
insert into res select 'authenticated : appelle les 20 autres RPC du lot 4', '20',
  (select count(*)::text from pg_proc p
   where p.pronamespace = 'public'::regnamespace and has_function_privilege('authenticated', p.oid, 'execute')
     and p.proname in ('mon_social', 'mon_code_ami', 'ajouter_ami', 'retirer_ami', 'mes_amis', 'publier_partage', 'ami_fiche',
                       'gouts_communs', 'envoyer_titre', 'mes_envois', 'envoi_lu', 'groupe_creer', 'groupe_rejoindre',
                       'groupe_quitter', 'groupe_retirer_membre', 'groupe_ajouter_titre', 'groupe_retirer_titre', 'mes_groupes',
                       'groupe_contraintes', 'couple_matchs'));
insert into res select 'fonctions internes prive : aucun droit client (sauf est_membre pour les politiques)', 'f,t',
  concat_ws(',',
    (select bool_or(has_function_privilege(r, f, 'execute'))
     from unnest(array['anon', 'authenticated']) r,
          unnest(array['prive.social_raison(uuid)', 'prive.social_droit(uuid)', 'prive.exiger_social(uuid)', 'prive.exiger_verifie(uuid)',
                        'prive.code_alea(int)', 'prive.titre_net(jsonb)', 'prive.accord(uuid, uuid)', 'prive.etoiles_de(jsonb)',
                        'prive.limite_verifier(uuid, text, int, interval)', 'prive.limite_noter(uuid, text)',
                        'prive.premiers_100_limite()']) f),
    has_function_privilege('authenticated', 'prive.est_membre(uuid)', 'execute'));

-- ---------- 2. Compte non vérifié : email_non_verifie ----------
insert into res select 'non vérifié : ajouter_ami refusé (email_non_verifie)', 'ERR:email_non_verifie',
  pg_temp.qa('706', $$select public.ajouter_ami('ABCDEF')::text$$);
insert into res select 'non vérifié : groupe_creer refusé (email_non_verifie)', 'ERR:email_non_verifie',
  pg_temp.qa('706', $$select public.groupe_creer('Soirée')::text$$);
insert into res select 'non vérifié : groupe_rejoindre refusé (email_non_verifie)', 'ERR:email_non_verifie',
  pg_temp.qa('706', $$select public.groupe_rejoindre('ABCDEFGH')::text$$);
insert into res select 'non vérifié : envoyer_titre refusé (email_non_verifie)', 'ERR:email_non_verifie',
  pg_temp.qa('706', format($$select public.envoyer_titre(%L, '{"id":"a","titre":"A"}', 'x')::text$$, pg_temp.u('701')));
insert into res select 'anonyme : ajouter_ami et groupe_creer refusés (email_non_verifie)', 'ERR:email_non_verifie,ERR:email_non_verifie',
  concat_ws(',', pg_temp.qa('707', $$select public.ajouter_ami('ABCDEF')::text$$), pg_temp.qa('707', $$select public.groupe_creer('x')::text$$));
insert into res select 'non vérifié : lire ses amis et ses envois refusé aussi', 'ERR:email_non_verifie,ERR:email_non_verifie',
  concat_ws(',', pg_temp.qa('706', $$select public.mes_amis()::text$$), pg_temp.qa('706', $$select public.mes_envois()::text$$));
insert into res select 'non vérifié : mon_social = ni vérifié ni droit', 'false,false,NULL',
  (select concat_ws(',', j->>'verifie', j->>'droit', coalesce(j->>'raison', 'NULL')) from (select pg_temp.qa('706', $$select public.mon_social()::text$$)::jsonb as j) x);
insert into res select 'comptes de test vérifiés : droit « test » sans place', 'true,test',
  (select concat_ws(',', j->>'droit', j->>'raison') from (select pg_temp.qa('701', $$select public.mon_social()::text$$)::jsonb as j) x);

-- ---------- 3. social_reserve et les 100 premiers ----------
update public.reglages_app set valeur = false where cle = 'offre_100_premiers';
insert into res select 'offre éteinte : un vrai compte vérifié sans Flair+ reçoit social_reserve (ami, groupe, envoi)',
  'ERR:social_reserve,ERR:social_reserve,ERR:social_reserve',
  concat_ws(',', pg_temp.qa('721', $$select public.ajouter_ami('ABCDEF')::text$$),
                 pg_temp.qa('721', $$select public.groupe_creer('Soirée')::text$$),
                 pg_temp.qa('721', format($$select public.envoyer_titre(%L, '{"id":"a","titre":"A"}', 'x')::text$$, pg_temp.u('701'))));
insert into res select 'offre éteinte : mon_social = vérifié, sans droit, 0 place', 'true,false,NULL,0',
  (select concat_ws(',', j->>'verifie', j->>'droit', coalesce(j->>'raison', 'NULL'), j->>'places_restantes')
   from (select pg_temp.qa('721', $$select public.mon_social()::text$$)::jsonb as j) x);
insert into res select 'offre éteinte : aucun compte ajouté aux premiers 100', '0',
  (select count(*)::text from prive.premiers_100 where user_id in (pg_temp.u('721'), pg_temp.u('722'), pg_temp.u('701')));

-- Flair+ : le droit passe, sans occuper de place.
insert into public.abonnements (user_id, statut, fin_periode) values (pg_temp.u('723'), 'actif', now() + interval '20 days');
insert into res select 'Flair+ actif : droit « flairplus » même offre éteinte, sans place', 'true,flairplus,0',
  (select concat_ws(',', j->>'droit', j->>'raison', (select count(*)::text from prive.premiers_100 where user_id = pg_temp.u('723')))
   from (select pg_temp.qa('723', $$select public.mon_social()::text$$)::jsonb as j) x);

-- Offre ouverte, il reste une seule place : on complète avec des remplisseurs (annulés au rollback).
update public.reglages_app set valeur = true where cle = 'offre_100_premiers';
insert into prive.premiers_100 (user_id)
select pg_temp.u('a' || lpad(to_hex(g), 2, '0')) from generate_series(0, 99) g
where g < prive.premiers_100_limite() - 1 - (select count(*) from prive.premiers_100);
insert into res select 'premiers 100 : 1 place restante avant le test', '99,1',
  (select count(*)::text || ',' || ((j->>'places_restantes')::int)::text
   from prive.premiers_100, (select pg_temp.qa('701', $$select public.mon_social()::text$$)::jsonb as j) x group by j->>'places_restantes');
insert into res select 'un compte de test n''occupe pas de place', '99',
  (select count(*)::text from prive.premiers_100);
insert into res select 'le 100e vrai compte reçoit la dernière place (premier_100)', 'true,premier_100,0',
  (select concat_ws(',', j->>'droit', j->>'raison', j->>'places_restantes')
   from (select pg_temp.qa('721', $$select public.mon_social()::text$$)::jsonb as j) x);
insert into res select 'le 101e est refusé : social_reserve (ami, groupe)', 'ERR:social_reserve,ERR:social_reserve',
  concat_ws(',', pg_temp.qa('722', $$select public.ajouter_ami('ABCDEF')::text$$), pg_temp.qa('722', $$select public.groupe_creer('Soirée')::text$$));
insert into res select 'le 101e : mon_social = sans droit, 0 place, et n''entre pas dans la table', 'false,0,0',
  (select concat_ws(',', j->>'droit', j->>'places_restantes', (select count(*)::text from prive.premiers_100 where user_id = pg_temp.u('722')))
   from (select pg_temp.qa('722', $$select public.mon_social()::text$$)::jsonb as j) x);
insert into res select 'table pleine : exactement 100 lignes', '100', (select count(*)::text from prive.premiers_100);
insert into res select 'un compte déjà dedans y reste (table pleine, offre éteinte ensuite)', 'true,premier_100,100',
  (select concat_ws(',', j->>'droit', j->>'raison', (select count(*)::text from prive.premiers_100))
   from (select (select pg_temp.qa('721', $$select public.mon_social()::text$$)::jsonb) as j,
                (select count(*) from public.reglages_app where cle = 'offre_100_premiers' and valeur = false or true) as z) x);
update public.reglages_app set valeur = false where cle = 'offre_100_premiers';
insert into res select 'offre éteinte plus tard : le compte déjà dedans garde le droit', 'true,premier_100',
  (select concat_ws(',', j->>'droit', j->>'raison') from (select pg_temp.qa('721', $$select public.mon_social()::text$$)::jsonb as j) x);
update public.reglages_app set valeur = true where cle = 'offre_100_premiers';
insert into res select 'table pleine : un abonné Flair+ garde son droit', 'true,flairplus',
  (select concat_ws(',', j->>'droit', j->>'raison') from (select pg_temp.qa('723', $$select public.mon_social()::text$$)::jsonb as j) x);
insert into res select 'table pleine : un compte de test garde son droit', 'true,test',
  (select concat_ws(',', j->>'droit', j->>'raison') from (select pg_temp.qa('702', $$select public.mon_social()::text$$)::jsonb as j) x);

-- ---------- 4. Amis ----------
-- Titres de test. 701 et 702 ont 3 titres notés en commun (c1 à c3 ; c1 avec deux identifiants et la même clé TMDB).
insert into public.titres (user_id, id, doc, maj) values
  (pg_temp.u('701'), 'c1-x', '{"id":"c1-x","titre":"Commun 1","annee":2021,"statut":"vu","etoiles":4,"tmdb":{"id":101,"media":"movie"},"raisons":["secret-701"]}', now() - interval '1 hour'),
  (pg_temp.u('701'), 'c2', '{"id":"c2","titre":"Commun 2","annee":2022,"statut":"vu","etoiles":4}', now()),
  (pg_temp.u('701'), 'c3', '{"id":"c3","titre":"Commun 3","annee":2023,"statut":"vu","etoiles":4}', now()),
  (pg_temp.u('701'), 'x1', '{"id":"x1","titre":"Refuse 701","statut":"refuse","tmdb":{"id":10,"media":"movie"}}', now()),
  (pg_temp.u('701'), 'v1', '{"id":"v1","titre":"Vu 701","statut":"vu","etoiles":3}', now()),
  (pg_temp.u('702'), 'c1', '{"id":"c1","titre":"Commun 1","annee":2021,"statut":"vu","etoiles":4,"tmdb":{"id":101,"media":"movie"},"raisons":["secret-702"],"note":9.5,"prev":{"m":8.2}}', now() - interval '1 hour'),
  (pg_temp.u('702'), 'c2', '{"id":"c2","titre":"Commun 2","annee":2022,"statut":"vu","etoiles":4}', now()),
  (pg_temp.u('702'), 'c3', '{"id":"c3","titre":"Commun 3","annee":2023,"statut":"vu","note":9}', now()),
  (pg_temp.u('702'), 'y1', '{"id":"y1","titre":"Deteste 702","statut":"vu","etoiles":1}', now()),
  (pg_temp.u('702'), 'z1', '{"id":"z1","titre":"Adore 702","statut":"vu","etoiles":4,"type":"film"}', now()),
  (pg_temp.u('702'), 'r1', '{"id":"r1","titre":"Pas pour moi 702","statut":"refuse","etoiles":4}', now()),
  (pg_temp.u('709'), 'w1', '{"id":"w1","titre":"Hors groupe","statut":"refuse","tmdb":{"id":99,"media":"movie"}}', now());
insert into public.titres (user_id, id, doc, maj)
select pg_temp.u('702'), 'e' || g, jsonb_build_object('id', 'e' || g, 'titre', 'Extra ' || g, 'statut', 'vu', 'etoiles', 4), now() - (g || ' minutes')::interval
from generate_series(1, 14) g;

insert into kv select 'code701', pg_temp.qa('701', $$select public.mon_code_ami()$$);
insert into kv select 'code702', pg_temp.qa('702', $$select public.mon_code_ami()$$);
insert into kv select 'code703', pg_temp.qa('703', $$select public.mon_code_ami()$$);
insert into res select 'mon_code_ami : 6 signes, stable, distinct du code de partage', 't,t,t',
  concat_ws(',', (select char_length(v) = 6 and v ~ '^[A-Z2-9]+$' from kv where k = 'code701'),
                 (select v = pg_temp.qa('701', $$select public.mon_code_ami()$$) from kv where k = 'code701'),
                 (select v is distinct from (select code_partage from public.profils where user_id = pg_temp.u('701')) from kv where k = 'code701'));
insert into res select 'ajouter_ami : code inconnu = null, son propre code = null', 'NULL,NULL',
  concat_ws(',', pg_temp.qa('701', $$select public.ajouter_ami('ZZZZZZ')::text$$),
                 pg_temp.qa('701', format($$select public.ajouter_ami(%L)::text$$, (select v from kv where k = 'code701'))));
insert into res select '701 ajoute 702 par son code : prénom rendu, pas déjà ami', 'Bob,false',
  (select concat_ws(',', j->>'prenom', j->>'deja')
   from (select pg_temp.qa('701', format($$select public.ajouter_ami(%L)::text$$, lower((select v from kv where k = 'code702'))))::jsonb as j) x);
insert into res select 'ajouter_ami rejoué : déjà ami, une seule ligne', 'true,1',
  (select concat_ws(',', j->>'deja', (select count(*)::text from public.amis where a in (pg_temp.u('701'), pg_temp.u('702'))))
   from (select pg_temp.qa('701', format($$select public.ajouter_ami(%L)::text$$, (select v from kv where k = 'code702')))::jsonb as j) x);
insert into res select 'réciprocité : 702 voit 701 dans ses amis, et 701 voit 702', 'Alice,Bob',
  concat_ws(',', (select pg_temp.qa('702', $$select public.mes_amis()$$)::jsonb->0->>'prenom'),
                 (select pg_temp.qa('701', $$select public.mes_amis()$$)::jsonb->0->>'prenom'));
insert into res select 'amis : la paire est rangée a < b', 'true',
  (select (a < b)::text from public.amis limit 1);
insert into res select 'RLS amis : 701 et 702 lisent la ligne, le tiers 705 ne voit rien', '1,1,0',
  concat_ws(',', pg_temp.qa('701', $$select count(*)::text from public.amis$$), pg_temp.qa('702', $$select count(*)::text from public.amis$$),
                 pg_temp.qa('705', $$select count(*)::text from public.amis$$));
insert into res select 'amis : écriture directe refusée (insert, delete)', 'ERR:permission denied,ERR:permission denied',
  concat_ws(',', left(pg_temp.qa('705', format($$insert into public.amis (a, b) values (%L, %L) returning 'x'$$, least(pg_temp.u('705'), pg_temp.u('701')), greatest(pg_temp.u('705'), pg_temp.u('701')))), 21),
                 left(pg_temp.qa('701', $$with d as (delete from public.amis returning 1) select count(*)::text from d$$), 21));
insert into res select 'RLS profils : un ami ne lit pas le profil d''un ami, ni son code ni son partage', '0',
  pg_temp.qa('701', format($$select count(*)::text from public.profils where user_id = %L$$, pg_temp.u('702')));
insert into res select 'profils : le client ne peut pas écrire code_ami ni partage', 'ERR:permission denied,ERR:permission denied',
  concat_ws(',', left(pg_temp.qa('702', $$update public.profils set partage = '{"adn":{}}' returning 'x'$$), 21),
                 left(pg_temp.qa('702', $$update public.profils set code_ami = 'AAAAAA' returning 'x'$$), 21));
insert into res select 'RLS titres : un ami ne lit pas les documents de son ami', '0',
  pg_temp.qa('701', format($$select count(*)::text from public.titres where user_id = %L$$, pg_temp.u('702')));

-- publier_partage : forme et taille validées, clés inconnues jetées.
insert into res select 'publier_partage : adn avec une valeur non numérique refusé', 'ERR:partage_invalide',
  pg_temp.qa('702', $$select public.publier_partage('{"adn":{"a":"x"}}')::text$$);
insert into res select 'publier_partage : plus de 4 Ko refusé', 'ERR:partage_invalide',
  pg_temp.qa('702', format($$select public.publier_partage(%L)::text$$, jsonb_build_object('phrase', repeat('x', 5000))));
insert into res select 'publier_partage : 14 traits refusés', 'ERR:partage_invalide',
  pg_temp.qa('702', format($$select public.publier_partage(%L)::text$$, jsonb_build_object('adn', (select jsonb_object_agg('t' || g, g) from generate_series(1, 14) g))));
select pg_temp.qa('702', format($$select public.publier_partage(%L)::text$$,
  jsonb_build_object('adn', (select jsonb_object_agg('t' || g, g) from generate_series(1, 13) g), 'archetype', 'Le Curieux',
                     'phrase', 'Une phrase.', 'avatar', 'a3', 'notes', '{"c1": 9.5}'::jsonb, 'secret', 'x')));

-- ami_fiche : phase 1 (3 titres communs : pas de pourcentage).
insert into res select 'ami_fiche : clés rendues (prenom, partage, adores, communs, accord_pct)', 'accord_pct,adores,communs,partage,prenom',
  (select string_agg(k, ',' order by k) from jsonb_object_keys(pg_temp.qa('701', format($$select public.ami_fiche(%L)::text$$, pg_temp.u('702')))::jsonb) k);
insert into res select 'ami_fiche : sous 5 titres communs, accord_pct nul et communs arrondi à 5 (3 -> 0)', 'NULL,0',
  concat_ws(',', pg_temp.qa('701', format($$select (public.ami_fiche(%L))->>'accord_pct'$$, pg_temp.u('702'))),
                 pg_temp.qa('701', format($$select (public.ami_fiche(%L))->>'communs'$$, pg_temp.u('702'))));
insert into res select 'ami_fiche : partage publié, sans clé inconnue ni notes', 'adn,archetype,avatar,phrase',
  (select string_agg(k, ',' order by k) from jsonb_object_keys(pg_temp.qa('701', format($$select (public.ami_fiche(%L))->'partage'$$, pg_temp.u('702')))::jsonb) k);
insert into res select 'ami_fiche : 12 adorés au plus, 4 étoiles seulement (ni refuse, ni 1 étoile, ni 3)', '12,t',
  (select concat_ws(',', jsonb_array_length(j->'adores')::text,
     (select bool_and(a->>'id' not in ('r1', 'y1', 'v1', 'x1')) from jsonb_array_elements(j->'adores') a))
   from (select pg_temp.qa('701', format($$select public.ami_fiche(%L)::text$$, pg_temp.u('702')))::jsonb as j) x);
insert into res select 'ami_fiche : un adoré ne porte que id, titre, annee, type', 'annee,id,titre,type',
  (select string_agg(k, ',' order by k) from jsonb_object_keys(pg_temp.qa('701', format($$select (public.ami_fiche(%L))->'adores'->0$$, pg_temp.u('702')))::jsonb) k);
insert into res select 'ami_fiche : ni notes fines, ni raisons, ni prévision, ni document dans la réponse', 'f,f,f,f',
  (select concat_ws(',', t like '%secret-70%', t like '%9.5%', t like '%"prev"%', t like '%"raisons"%')
   from (select pg_temp.qa('701', format($$select public.ami_fiche(%L)::text$$, pg_temp.u('702'))) as t) x);
insert into res select 'ami_fiche refusée à un tiers (pas_ami), et entre deux non-amis', 'ERR:pas_ami,ERR:pas_ami',
  concat_ws(',', pg_temp.qa('705', format($$select public.ami_fiche(%L)::text$$, pg_temp.u('702'))),
                 pg_temp.qa('703', format($$select public.ami_fiche(%L)::text$$, pg_temp.u('702'))));
insert into res select 'gouts_communs refusé hors amis et partenaire (pas_ami)', 'ERR:pas_ami',
  pg_temp.qa('705', format($$select public.gouts_communs(%L)::text$$, pg_temp.u('701')));

-- Phase 2 : 6 titres communs, écarts d'étoiles 0,0,0,0,1,2 : accord = round(100 × (1 − 0,5 / 3)) = 83.
insert into public.titres (user_id, id, doc) values
  (pg_temp.u('701'), 'c4', '{"id":"c4","titre":"Commun 4","statut":"vu","etoiles":4}'),
  (pg_temp.u('701'), 'c5', '{"id":"c5","titre":"Commun 5","statut":"vu","etoiles":4}'),
  (pg_temp.u('701'), 'c6', '{"id":"c6","titre":"Commun 6","statut":"vu","etoiles":4}'),
  (pg_temp.u('702'), 'c4', '{"id":"c4","titre":"Commun 4","statut":"vu","etoiles":4}'),
  (pg_temp.u('702'), 'c5', '{"id":"c5","titre":"Commun 5","statut":"vu","etoiles":3}'),
  (pg_temp.u('702'), 'c6', '{"id":"c6","titre":"Commun 6","statut":"vu","etoiles":2}');
insert into res select 'ami_fiche : 6 communs arrondis à 5, accord arrondi à 5 % (83 -> 85)', '5,85',
  concat_ws(',', pg_temp.qa('701', format($$select (public.ami_fiche(%L))->>'communs'$$, pg_temp.u('702'))),
                 pg_temp.qa('701', format($$select (public.ami_fiche(%L))->>'accord_pct'$$, pg_temp.u('702'))));
insert into res select 'gouts_communs entre amis : n arrondi à 5, pct arrondi à 5 (83 -> 85)', '5,85',
  concat_ws(',', pg_temp.qa('701', format($$select (public.gouts_communs(%L))->>'n'$$, pg_temp.u('702'))),
                 pg_temp.qa('702', format($$select (public.gouts_communs(%L))->>'pct'$$, pg_temp.u('701'))));

-- Limite de codes faux : 20 par heure, le 21e est refusé (trop_de_demandes).
insert into res select 'ajouter_ami : 20 codes faux acceptés (null), le 21e refusé', '20,ERR:trop_de_demandes',
  (select count(*)::text from generate_series(1, 20) g where pg_temp.qa('705', format($$select public.ajouter_ami(%L)::text$$, 'FAUX' || lpad(g::text, 2, '0'))) = 'NULL')
  || ',' || pg_temp.qa('705', $$select public.ajouter_ami('FAUX99')::text$$);

-- ---------- 5. Envoyer un titre ----------
insert into res select 'envoyer_titre : à un non-ami refusé (pas_ami)', 'ERR:pas_ami',
  pg_temp.qa('701', format($$select public.envoyer_titre(%L, '{"id":"a","titre":"A"}', 'x')::text$$, pg_temp.u('703')));
insert into res select 'envoyer_titre : titre sans identifiant refusé (titre_invalide)', 'ERR:titre_invalide',
  pg_temp.qa('701', format($$select public.envoyer_titre(%L, '{"titre":"A"}', 'x')::text$$, pg_temp.u('702')));
insert into res select 'envoyer_titre : mot de 141 signes refusé, 140 accepté', 'ERR:mot_trop_long,true',
  concat_ws(',', pg_temp.qa('701', format($$select public.envoyer_titre(%L, '{"id":"a","titre":"A"}', %L)::text$$, pg_temp.u('702'), repeat('é', 141))),
                 (pg_temp.qa('701', format($$select public.envoyer_titre(%L, '{"id":"b","titre":"B"}', %L)::text$$, pg_temp.u('702'), repeat('é', 140))) !~ '^ERR')::text);
insert into res select 'envoyer_titre : un titre complet est envoyé, texte brut gardé tel quel', 'true',
  (pg_temp.qa('701', format($$select public.envoyer_titre(%L, %L, '<b>salut</b> <script>x</script>')::text$$, pg_temp.u('702'),
     '{"id":"film-a-2024","titre":"Film A","annee":2024,"type":"film","poster":"/abc.jpg","tmdb":{"id":55,"media":"movie"},"raisons":["secret"],"note":9.5}')) !~ '^ERR')::text;
insert into res select 'mes_envois : le titre est réduit (id, titre, annee, type, poster, tmdb), le mot garde son texte', 'annee,id,poster,titre,tmdb,type|<b>salut</b> <script>x</script>',
  (select (select string_agg(k, ',' order by k) from jsonb_object_keys(e->'titre') k) || '|' || (e->>'mot')
   from (select pg_temp.qa('702', $$select public.mes_envois()::text$$)::jsonb as j) x, lateral jsonb_array_elements(x.j) e
   where e->'titre'->>'id' = 'film-a-2024');
insert into res select 'mes_envois : l''expéditeur et le destinataire voient 2 envois, le tiers 705 aucun', '2,2,0,0',
  concat_ws(',', pg_temp.qa('701', $$select jsonb_array_length(public.mes_envois())::text$$), pg_temp.qa('702', $$select jsonb_array_length(public.mes_envois())::text$$),
                 pg_temp.qa('705', $$select jsonb_array_length(public.mes_envois())::text$$), pg_temp.qa('705', $$select count(*)::text from public.envois$$));
insert into res select 'RLS envois : lecture directe 2 lignes pour l''expéditeur, 2 pour le destinataire, 0 pour 703', '2,2,0',
  concat_ws(',', pg_temp.qa('701', $$select count(*)::text from public.envois$$), pg_temp.qa('702', $$select count(*)::text from public.envois$$),
                 pg_temp.qa('703', $$select count(*)::text from public.envois$$));
insert into res select 'envois : écriture directe refusée (insert, update, delete)', 'ERR:permission denied,ERR:permission denied,ERR:permission denied',
  concat_ws(',', left(pg_temp.qa('701', format($$insert into public.envois (de, a, titre_id, titre) values (%L, %L, 'a', '{}') returning 'x'$$, pg_temp.u('701'), pg_temp.u('702'))), 21),
                 left(pg_temp.qa('702', $$update public.envois set lu = true returning 'x'$$), 21),
                 left(pg_temp.qa('701', $$delete from public.envois returning 'x'$$), 21));
insert into kv select 'envoi', (select id::text from public.envois order by id limit 1);
insert into res select 'envoi_lu : l''expéditeur ne peut pas (introuvable), pas encore lu', 'ERR:introuvable,false',
  concat_ws(',', pg_temp.qa('701', format($$select public.envoi_lu(%s)::text$$, (select v from kv where k = 'envoi'))),
                 (select lu::text from public.envois where id = (select v::bigint from kv where k = 'envoi')));
select pg_temp.qa('702', format($$select public.envoi_lu(%s)::text$$, (select v from kv where k = 'envoi')));
insert into res select 'envoi_lu : le destinataire marque l''envoi lu', 'true',
  (select lu::text from public.envois where id = (select v::bigint from kv where k = 'envoi'));
-- 20 par 24 h : on complète jusqu'à 20, le 21e est refusé.
select count(*) from generate_series(1, 20 - (select count(*)::int from public.envois where de = pg_temp.u('701'))) g
where pg_temp.qa('701', format($$select public.envoyer_titre(%L, %L, 'x')::text$$, pg_temp.u('702'), jsonb_build_object('id', 'lot' || g, 'titre', 'Lot ' || g))) !~ '^ERR';
insert into res select 'envoyer_titre : 20 envois en 24 h acceptés, le 21e refusé (trop_d_envois)', '20,ERR:trop_d_envois',
  (select count(*)::text from public.envois where de = pg_temp.u('701'))
  || ',' || pg_temp.qa('701', format($$select public.envoyer_titre(%L, '{"id":"un-de-trop","titre":"Trop"}', 'x')::text$$, pg_temp.u('702')));
update public.envois set cree = now() - interval '25 hours' where de = pg_temp.u('701');
insert into res select 'envoyer_titre : après 24 h le compteur repart', 'true',
  (pg_temp.qa('701', format($$select public.envoyer_titre(%L, '{"id":"demain","titre":"Demain"}', 'x')::text$$, pg_temp.u('702'))) !~ '^ERR')::text;

-- retirer_ami : disparaît des deux côtés (702 retire 701).
select pg_temp.qa('702', format($$select public.retirer_ami(%L)::text$$, pg_temp.u('701')));
insert into res select 'retirer_ami : la paire disparaît des deux côtés', '0,0,ERR:pas_ami',
  concat_ws(',', (select count(*)::text from public.amis where a in (pg_temp.u('701'), pg_temp.u('702'))),
                 pg_temp.qa('701', $$select jsonb_array_length(public.mes_amis())::text$$),
                 pg_temp.qa('701', format($$select public.ami_fiche(%L)::text$$, pg_temp.u('702'))));
-- On les remet amis pour la suite (code de l'autre).
select pg_temp.qa('701', format($$select public.ajouter_ami(%L)::text$$, (select v from kv where k = 'code702')));

-- ---------- 6. Groupes ----------
insert into res select 'groupe_creer : nom vide ou de 41 signes refusé (nom_invalide)', 'ERR:nom_invalide,ERR:nom_invalide',
  concat_ws(',', pg_temp.qa('701', $$select public.groupe_creer('  ')::text$$), pg_temp.qa('701', format($$select public.groupe_creer(%L)::text$$, repeat('x', 41))));
insert into kv select 'g1', pg_temp.qa('701', $$select (public.groupe_creer('Soirée film'))->>'id'$$);
insert into kv select 'g1code', (select code from public.groupes where id = (select v::uuid from kv where k = 'g1'));
insert into res select 'groupe_creer : code de 8 signes, le créateur est membre « createur »', 't,createur',
  (select concat_ws(',', (select char_length(v) = 8 and v ~ '^[A-Z2-9]+$' from kv where k = 'g1code'),
     (select role from public.groupe_membres where groupe = (select v::uuid from kv where k = 'g1') and user_id = pg_temp.u('701'))));
insert into res select 'groupe_rejoindre : code inconnu = null ; par code (minuscules acceptées) : id et nom', 'NULL,Soirée film',
  concat_ws(',', pg_temp.qa('702', $$select public.groupe_rejoindre('AAAAAAAA')::text$$),
                 pg_temp.qa('702', format($$select (public.groupe_rejoindre(%L))->>'nom'$$, lower((select v from kv where k = 'g1code')))));
select pg_temp.qa('702', format($$select public.groupe_rejoindre(%L)::text$$, (select v from kv where k = 'g1code')));
insert into res select 'groupe_rejoindre rejoué : pas de doublon', '2',
  (select count(*)::text from public.groupe_membres where groupe = (select v::uuid from kv where k = 'g1'));
insert into res select 'RLS groupes : un membre voit 1 groupe et 2 membres, un tiers rien', '1,2,0,0,0',
  concat_ws(',', pg_temp.qa('701', $$select count(*)::text from public.groupes$$), pg_temp.qa('701', $$select count(*)::text from public.groupe_membres$$),
                 pg_temp.qa('705', $$select count(*)::text from public.groupes$$), pg_temp.qa('705', $$select count(*)::text from public.groupe_membres$$),
                 pg_temp.qa('705', $$select count(*)::text from public.groupe_titres$$));
insert into res select 'groupes : écriture directe refusée (insert groupe, delete membre, update titre)', 'ERR:permission denied,ERR:permission denied,ERR:permission denied',
  concat_ws(',', left(pg_temp.qa('705', $$insert into public.groupes (nom, code) values ('x', 'PIRATE12') returning 'x'$$), 21),
                 left(pg_temp.qa('701', $$delete from public.groupe_membres returning 'x'$$), 21),
                 left(pg_temp.qa('701', $$update public.groupe_titres set titre = '{}' returning 'x'$$), 21));
-- Sous 3 membres, les listes sont vides (D1 : sinon on déduit « qui » par différence).
insert into res select 'groupe_contraintes : sous 3 membres, a_eviter et deja_vus vides', '[],[]',
  concat_ws(',', pg_temp.qa('701', format($$select (public.groupe_contraintes(%L))->'a_eviter'$$, (select v from kv where k = 'g1'))),
                 pg_temp.qa('701', format($$select (public.groupe_contraintes(%L))->'deja_vus'$$, (select v from kv where k = 'g1'))));
select pg_temp.qa('704', format($$select public.groupe_rejoindre(%L)::text$$, (select v from kv where k = 'g1code')));
-- Contraintes : 701 refuse x1 (movie:10), 702 déteste y1 (1 étoile). Le titre détesté w1 d'un non-membre (709) n'apparaît pas.
insert into res select 'groupe_contraintes : a_eviter exact (refuse ou 1 étoile des membres, dont r1 « refuse »), sans w1', '["movie:10", "r1", "x1", "y1"]',
  pg_temp.qa('701', format($$select (public.groupe_contraintes(%L))->'a_eviter'$$, (select v from kv where k = 'g1')));
insert into res select 'groupe_contraintes : deja_vus contient les titres vus par les membres, pas ceux d''un non-membre', 't,f',
  (select concat_ws(',', (j->'deja_vus') @> '["v1", "y1", "z1", "c1", "c1-x", "movie:101"]'::jsonb, (j->'deja_vus') @> '["w1"]'::jsonb)
   from (select pg_temp.qa('702', format($$select public.groupe_contraintes(%L)::text$$, (select v from kv where k = 'g1')))::jsonb as j) x);
insert into res select 'groupe_contraintes : listes de simples identifiants, jamais « qui » (aucun identifiant de personne)', 't,prenom,user,f',
  (select concat_ws(',',
     (select bool_and(jsonb_typeof(e) = 'string') from jsonb_array_elements(j->'a_eviter') e),
     (select string_agg(k, ',' order by k) from jsonb_object_keys(j->'membres'->0) k),
     (j->>'a_eviter') like '%' || '0000000' || '%' or (j->>'deja_vus') like '%0000000%')
   from (select pg_temp.qa('701', format($$select public.groupe_contraintes(%L)::text$$, (select v from kv where k = 'g1')))::jsonb as j) x);
insert into res select 'groupe_contraintes : refusé à un non-membre (pas_membre)', 'ERR:pas_membre,ERR:pas_membre',
  concat_ws(',', pg_temp.qa('705', format($$select public.groupe_contraintes(%L)::text$$, (select v from kv where k = 'g1'))),
                 pg_temp.qa('703', format($$select public.groupe_contraintes(%L)::text$$, (select v from kv where k = 'g1'))));
-- Titres du groupe.
insert into res select 'groupe_ajouter_titre : un non-membre refusé (pas_membre), un titre invalide refusé', 'ERR:pas_membre,ERR:titre_invalide',
  concat_ws(',', pg_temp.qa('705', format($$select public.groupe_ajouter_titre(%L, '{"id":"a","titre":"A"}')::text$$, (select v from kv where k = 'g1'))),
                 pg_temp.qa('702', format($$select public.groupe_ajouter_titre(%L, '{"id":"a"}')::text$$, (select v from kv where k = 'g1'))));
select pg_temp.qa('702', format($$select public.groupe_ajouter_titre(%L, '{"id":"ga","titre":"Titre de Bob","raisons":["x"]}')::text$$, (select v from kv where k = 'g1')));
select pg_temp.qa('701', format($$select public.groupe_ajouter_titre(%L, '{"id":"gb","titre":"Titre d Alice"}')::text$$, (select v from kv where k = 'g1')));
insert into res select 'mes_groupes : membres, titres (réduits), code', '3,2,Alice,titre-id',
  (select concat_ws(',', jsonb_array_length(g->'membres')::text, jsonb_array_length(g->'titres')::text, g->'membres'->0->>'prenom',
                    case when (g->'titres'->0->'titre') ? 'raisons' then 'raisons' else 'titre-id' end)
   from (select pg_temp.qa('701', $$select public.mes_groupes()::text$$)::jsonb->0 as g) x);
-- 703 rejoint ; il ne peut pas retirer le titre de Bob ; Bob peut retirer le sien ; le créateur peut retirer celui de Bob.
select pg_temp.qa('703', format($$select public.groupe_rejoindre(%L)::text$$, (select v from kv where k = 'g1code')));
insert into res select 'groupe_retirer_titre : un autre membre refusé (interdit), l''auteur oui, le créateur oui', 'ERR:interdit,NULL,NULL',
  concat_ws(',', pg_temp.qa('703', format($$select public.groupe_retirer_titre(%L, 'ga')::text$$, (select v from kv where k = 'g1'))),
                 pg_temp.qa('702', format($$select public.groupe_retirer_titre(%L, 'ga')::text$$, (select v from kv where k = 'g1'))),
                 pg_temp.qa('701', format($$select public.groupe_retirer_titre(%L, 'gb')::text$$, (select v from kv where k = 'g1'))));
insert into res select 'groupe_retirer_titre : la liste du groupe est vide ensuite', '0',
  (select count(*)::text from public.groupe_titres where groupe = (select v::uuid from kv where k = 'g1'));
-- 8 membres au plus : 701, 702, 703 + 704, 705, 801, 802, 803 = 8 ; le 9e est refusé.
select pg_temp.qa(n, format($$select public.groupe_rejoindre(%L)::text$$, (select v from kv where k = 'g1code'))) from unnest(array['704', '705', '801', '802', '803']) n;
insert into res select 'groupe : 8 membres atteints, le 9e est refusé (groupe_plein)', '8,ERR:groupe_plein',
  (select count(*)::text from public.groupe_membres where groupe = (select v::uuid from kv where k = 'g1'))
  || ',' || pg_temp.qa('804', format($$select public.groupe_rejoindre(%L)::text$$, (select v from kv where k = 'g1code')));
-- 5 groupes au plus par personne : 804 en crée 5, le 6e (création ou adhésion) est refusé.
insert into res select 'groupe : 5 groupes créés par 804, la 6e création refusée (trop_de_groupes)', '5,ERR:trop_de_groupes',
  (select count(*)::text from generate_series(1, 5) g where pg_temp.qa('804', format($$select public.groupe_creer(%L)::text$$, 'Groupe ' || g)) !~ '^ERR')
  || ',' || pg_temp.qa('804', $$select public.groupe_creer('Sixième')::text$$);
insert into kv select 'g2code', (select code from public.groupes where cree_par = pg_temp.u('703') limit 1);
insert into kv select 'g3', pg_temp.qa('805', $$select (public.groupe_creer('Solo'))->>'id'$$);
insert into kv select 'g3code', (select code from public.groupes where id = (select v::uuid from kv where k = 'g3'));
insert into res select 'groupe : l''adhésion d''un 6e groupe est refusée (trop_de_groupes)', 'ERR:trop_de_groupes',
  pg_temp.qa('804', format($$select public.groupe_rejoindre(%L)::text$$, (select v from kv where k = 'g3code')));
insert into res select 'groupe_rejoindre : 20 codes faux acceptés (null), le 21e refusé', '20,ERR:trop_de_demandes',
  (select count(*)::text from generate_series(1, 20) g where pg_temp.qa('806', format($$select public.groupe_rejoindre(%L)::text$$, 'FAUX' || lpad(g::text, 4, '0'))) = 'NULL')
  || ',' || pg_temp.qa('806', $$select public.groupe_rejoindre('FAUX9999')::text$$);
-- Départs et retraits.
insert into res select 'groupe_quitter : un non-membre refusé (pas_membre)', 'ERR:pas_membre',
  pg_temp.qa('806', format($$select public.groupe_quitter(%L)::text$$, (select v from kv where k = 'g1')));
insert into res select 'groupe_retirer_membre : un simple membre refusé (pas_createur)', 'ERR:pas_createur',
  pg_temp.qa('704', format($$select public.groupe_retirer_membre(%L, %L)::text$$, (select v from kv where k = 'g1'), pg_temp.u('705')));
insert into res select 'groupe_retirer_membre : le créateur retire 803', 'NULL',
  pg_temp.qa('701', format($$select public.groupe_retirer_membre(%L, %L)::text$$, (select v from kv where k = 'g1'), pg_temp.u('803')));
insert into res select 'groupe_retirer_membre : il reste 7 membres', '7',
  (select count(*)::text from public.groupe_membres where groupe = (select v::uuid from kv where k = 'g1'));
select pg_temp.qa('701', format($$select public.groupe_quitter(%L)::text$$, (select v from kv where k = 'g1')));
insert into res select 'groupe_quitter : le créateur part, le plus ancien membre (702) devient créateur', 'createur,6,t',
  (select concat_ws(',', (select role from public.groupe_membres where groupe = (select v::uuid from kv where k = 'g1') and user_id = pg_temp.u('702')),
                         (select count(*)::text from public.groupe_membres where groupe = (select v::uuid from kv where k = 'g1')),
                         (select cree_par = pg_temp.u('702') from public.groupes where id = (select v::uuid from kv where k = 'g1'))));
select pg_temp.qa('805', format($$select public.groupe_quitter(%L)::text$$, (select v from kv where k = 'g3')));
insert into res select 'groupe_quitter : le dernier qui part supprime le groupe', '0,0',
  (select count(*)::text from public.groupes where id = (select v::uuid from kv where k = 'g3'))
  || ',' || (select count(*)::text from public.groupe_membres where groupe = (select v::uuid from kv where k = 'g3'));
insert into res select 'groupe_quitter : 701 n''est plus membre, ne lit plus le groupe', '0',
  pg_temp.qa('701', format($$select count(*)::text from public.groupes where id = %L$$, (select v from kv where k = 'g1')));

-- ---------- 7. Invitation par lien ----------
insert into kv select 'part701', (select code_partage from public.profils where user_id = pg_temp.u('701'));
insert into res select 'invitation_info (anon) : le prénom seulement, avec un code de partage', 'prenom,Alice',
  (select string_agg(k, ',' order by k) from jsonb_object_keys(pg_temp.qn(format($$select public.invitation_info(%L)::text$$, (select v from kv where k = 'part701')))::jsonb) k)
  || ',' || (pg_temp.qn(format($$select public.invitation_info(%L)::text$$, lower((select v from kv where k = 'part701'))))::jsonb->>'prenom');
insert into res select 'invitation_info (anon) : accepte aussi un code d''ami ; inconnu = null', 'Bob,NULL,NULL',
  concat_ws(',', pg_temp.qn(format($$select (public.invitation_info(%L))->>'prenom'$$, (select v from kv where k = 'code702'))),
                 pg_temp.qn($$select public.invitation_info('INCONNU99')::text$$), pg_temp.qn($$select public.invitation_info('')::text$$));
insert into res select 'anon : ne lit aucune ligne de profils (RLS) ni les RPC d''amis, ne voit aucune table', '0,ERR:permission denied,ERR:permission denied',
  concat_ws(',', left(pg_temp.qn($$select count(*)::text from public.profils$$), 21), left(pg_temp.qn($$select public.mes_amis()::text$$), 21),
                 left(pg_temp.qn($$select count(*)::text from public.amis$$), 21));
delete from prive.social_limites where genre in ('invitation', 'invitation_ip');
insert into res select 'invitation_info : 30 appels par 10 min et par adresse acceptés (null), le 31e refusé (trop_de_demandes)', '30,ERR:trop_de_demandes',
  (select count(*)::text from (select pg_temp.qn($$select public.invitation_info('ABCDEFGH')::text$$) as r from generate_series(1, 30) offset 0) z where r = 'NULL')
  || ',' || pg_temp.qn($$select public.invitation_info('ABCDEFGH')::text$$);
delete from prive.social_limites where genre in ('invitation', 'invitation_ip');

-- ---------- 8. Mode couple ----------
update public.profils set partenaire = pg_temp.u('702') where user_id = pg_temp.u('701');
update public.profils set partenaire = pg_temp.u('701') where user_id = pg_temp.u('702');
insert into res select 'couple_matchs : vide sans balayage, vide sans partenaire', '[],[]',
  concat_ws(',', pg_temp.qa('701', $$select public.couple_matchs()::text$$), pg_temp.qa('705', $$select public.couple_matchs()::text$$));
-- 701 : m1 oui, m2 oui, m3 non, m4 oui. 702 : m1 oui, m2 non, m3 oui, m5 oui. Seul m1 est un match.
select pg_temp.qa('701', format($$insert into public.couple_balayage (titre_id, oui, titre) values %s returning 'x'$$,
  (select string_agg(format('(%L, %L, %L)', t.id, t.oui, jsonb_build_object('id', t.id, 'titre', 'Titre ' || t.id)::text), ',')
   from (values ('m1', true), ('m2', true), ('m3', false), ('m4', true)) t(id, oui))));
select pg_temp.qa('702', format($$insert into public.couple_balayage (titre_id, oui, titre) values %s returning 'x'$$,
  (select string_agg(format('(%L, %L, %L)', t.id, t.oui, jsonb_build_object('id', t.id, 'titre', 'Titre ' || t.id)::text), ',')
   from (values ('m1', true), ('m2', false), ('m3', true), ('m5', true)) t(id, oui))));
insert into res select 'couple_balayage : 4 lignes enregistrées pour chacun (user_id = auth.uid() par défaut)', '4,4',
  (select count(*) filter (where user_id = pg_temp.u('701'))::text || ',' || count(*) filter (where user_id = pg_temp.u('702'))::text from public.couple_balayage);
insert into res select 'couple_matchs : seulement les oui des deux (m1), jamais le refus de l''autre ni un oui seul', '["m1"],["m1"]',
  concat_ws(',', (select jsonb_agg(e->>'titre_id')::text from jsonb_array_elements(pg_temp.qa('701', $$select public.couple_matchs()::text$$)::jsonb) e),
                 (select jsonb_agg(e->>'titre_id')::text from jsonb_array_elements(pg_temp.qa('702', $$select public.couple_matchs()::text$$)::jsonb) e));
insert into res select 'couple_matchs : chaque match ne rend que titre_id et titre', 'titre,titre_id',
  (select string_agg(k, ',' order by k) from jsonb_object_keys(pg_temp.qa('701', $$select public.couple_matchs()::text$$)::jsonb->0) k);
insert into res select 'RLS couple_balayage : chacun lit ses 4 lignes, jamais celles du partenaire ni d''un tiers', '4,0,0,0',
  concat_ws(',', pg_temp.qa('701', $$select count(*)::text from public.couple_balayage$$),
                 pg_temp.qa('702', format($$select count(*)::text from public.couple_balayage where user_id = %L$$, pg_temp.u('701'))),
                 pg_temp.qa('705', $$select count(*)::text from public.couple_balayage$$),
                 pg_temp.qa('703', format($$select count(*)::text from public.couple_balayage where user_id = %L$$, pg_temp.u('702'))));
insert into res select 'couple_balayage : on n''écrit ni ne modifie ni ne supprime pour un autre', 'ERR:new row,0,0',
  concat_ws(',', left(pg_temp.qa('705', format($$insert into public.couple_balayage (user_id, titre_id, oui, titre) values (%L, 'zz', true, '{}') returning 'x'$$, pg_temp.u('701'))), 11),
                 pg_temp.qa('705', format($$with d as (update public.couple_balayage set oui = false where user_id = %L returning 1) select count(*)::text from d$$, pg_temp.u('701'))),
                 pg_temp.qa('705', format($$with d as (delete from public.couple_balayage where user_id = %L returning 1) select count(*)::text from d$$, pg_temp.u('701'))));
insert into res select 'couple_balayage : les lignes de 701 sont intactes', '4,3',
  (select count(*)::text || ',' || count(*) filter (where oui)::text from public.couple_balayage where user_id = pg_temp.u('701'));
insert into res select 'couple_balayage : anon ne lit rien', 'ERR:permission denied',
  left(pg_temp.qn($$select count(*)::text from public.couple_balayage$$), 21);
insert into res select 'couple_balayage : un titre qui n''est pas un objet est refusé', 'ERR:new row',
  left(pg_temp.qa('701', $$insert into public.couple_balayage (titre_id, oui, titre) values ('zz', true, '[]') returning 'x'$$), 11);
-- Lien défait par l'un : couple_matchs se vide des deux côtés.
select pg_temp.qa('701', $$select public.delier_partenaire()::text$$);
insert into res select 'delier_partenaire : couple_matchs vide des deux côtés', '[],[]',
  concat_ws(',', pg_temp.qa('701', $$select public.couple_matchs()::text$$), pg_temp.qa('702', $$select public.couple_matchs()::text$$));

-- ---------- 9. Rien d'autre n'a bougé ----------
insert into res select 'le test n''a pas rendu un seul compte vrai « premier 100 » à un compte de test', '0',
  (select count(*)::text from prive.premiers_100 p join auth.users u on u.id = p.user_id where u.email like '%@example.com');

select count(*) filter (where attendu = obtenu) as reussis, count(*) as total,
       jsonb_agg(jsonb_build_object('nom', nom, 'attendu', attendu, 'obtenu', obtenu)) filter (where attendu is distinct from obtenu) as echecs
from res;
rollback;
