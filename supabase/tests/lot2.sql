-- Tests du lot 2 (B1, transaction annulée) : social vérifié, colonnes de profils, code de reprise, mesure,
-- acquisition inchangée, purge des anonymes. À exécuter d'un bloc, en tant que postgres, APRÈS la migration
-- 20261212090000_lot2_comptes.sql. Résultat attendu : reussis = total, echecs = null.
-- NB : les 3 tests « admin_acquisition identique » ne valent qu'AVANT la migration 20261212110000 (libellés et ordre
-- de l'entonnoir changés exprès) ; après elle, ils échouent normalement. Passé à 43 sur 43 le 11 décembre.
-- Faux comptes : *@example.com (exclus des statistiques) et comptes anonymes de test. Aucune donnée réelle n'est
-- écrite : tout est annulé par le rollback final.
begin;
create temp table res (nom text, attendu text, obtenu text) on commit drop;
grant all on res to authenticated, anon;

-- ---------- 0. Lecture seule, avant tout ajout ----------
insert into res select 'comptes existants non anonymes sans e-mail confirmé', '0',
  (select count(*)::text from auth.users where email_confirmed_at is null and coalesce(is_anonymous, false) = false);
insert into res select 'interrupteurs Google et Apple présents et éteints', 'connexion_apple=false,connexion_google=false',
  (select string_agg(cle || '=' || valeur, ',' order by cle) from public.reglages_app where cle in ('connexion_google', 'connexion_apple'));

-- ---------- 1. admin_acquisition identique avant/après sur les données existantes ----------
-- Ancienne version (migration 20261211181500), sans la garde admin, recopiée dans pg_temp pour comparaison.
create function pg_temp.acq_ancienne(p_jours int) returns jsonb
language plpgsql stable set search_path = '' as $$
declare res jsonb; debut timestamptz; debut_ins timestamptz;
begin
  debut := (((now() at time zone 'Europe/Paris')::date - (greatest(coalesce(p_jours, 30), 1) - 1))::timestamp) at time zone 'Europe/Paris';
  debut_ins := greatest(debut, coalesce((select min(e.cree) from public.evenements e), debut));
  with pop as (select public.population_reelle() as id),
  app_exclus as (select distinct e.appareil from public.evenements e
                 where e.appareil is not null and e.user_id is not null and e.user_id not in (select id from pop)),
  ev as (select e.*, coalesce(e.appareil, e.user_id::text) as qui, coalesce(e.source, 'inconnu') as src
         from public.evenements e
         where e.cree >= debut and coalesce(e.source, '') <> 'test'
           and (e.user_id is null or e.user_id in (select id from pop))
           and (e.appareil is null or e.appareil not in (select appareil from app_exclus))),
  ins as (select au.id from auth.users au where au.id in (select id from pop) and au.created_at >= debut_ins),
  nb as (select f.user_id, count(*) as n from public.flair_titres() f where f.note and f.user_id in (select id from ins) group by f.user_id),
  src as (select ev.src as source,
            count(distinct ev.qui) filter (where ev.nom = 'visite') as visiteurs,
            count(distinct coalesce(ev.user_id::text, ev.qui)) filter (where ev.nom = 'inscription') as inscrits
          from ev group by ev.src),
  etapes(ordre, etape, libelle) as (values
    (1, 'visite', 'Visite'), (2, 'demo_debut', 'Démo commencée'), (3, 'demo_resultats', 'Résultats de la démo'),
    (4, 'inscription_ouverte', 'Écran d''inscription'), (5, 'inscription', 'Compte créé'),
    (6, 'questionnaire_fini', 'Questionnaire fini'), (7, 'premiere_note', 'Première note'), (8, 'dix_notes', '10 notes'))
  select jsonb_build_object(
    'sources', coalesce((select jsonb_agg(jsonb_build_object('source', s.source, 'visiteurs', s.visiteurs, 'inscrits', s.inscrits)
                          order by s.visiteurs desc, s.source) from src s), '[]'::jsonb),
    'entonnoir', (select jsonb_agg(jsonb_build_object('etape', et.etape, 'libelle', et.libelle, 'n',
        case et.etape
          when 'premiere_note' then (select count(*) from nb where nb.n >= 1)
          when 'dix_notes' then (select count(*) from nb where nb.n >= 10)
          else (select count(distinct ev.qui) from ev where ev.nom = et.etape) end) order by et.ordre) from etapes et),
    'liens', coalesce((select jsonb_agg(jsonb_build_object('source', s.source, 'visiteurs', s.visiteurs, 'inscrits', s.inscrits)
                        order by s.visiteurs desc, s.source) from src s
                       where s.source not in ('direct', 'interne', 'google', 'bing', 'tiktok', 'instagram', 'facebook', 'youtube', 'ia', 'autre', 'inconnu')), '[]'::jsonb),
    'jours', greatest(coalesce(p_jours, 30), 1),
    'depuis', (select min(e.cree) from public.evenements e)
  ) into res;
  return res;
end $$;
create function pg_temp.visites(j jsonb) returns int language sql immutable as $$
  select (x->>'n')::int from jsonb_array_elements(j->'entonnoir') x where x->>'etape' = 'visite' $$;

-- Admin de test (aucun appareil ni événement : ne change aucun chiffre).
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data, is_anonymous)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000002c1', 'authenticated', 'authenticated',
        'ad-lot2@example.com', '', now(), now(), now(), '{}', '{"prenom":"TestAdmin2"}', false);
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000002c1');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000002c1","role":"authenticated","aal":"aal2"}', true);
insert into res select 'admin_acquisition identique (30 jours)', 'oui', case when public.admin_acquisition(30) = pg_temp.acq_ancienne(30) then 'oui' else 'non' end;
insert into res select 'admin_acquisition identique (1 jour)', 'oui', case when public.admin_acquisition(1) = pg_temp.acq_ancienne(1) then 'oui' else 'non' end;
insert into res select 'admin_acquisition identique (365 jours)', 'oui', case when public.admin_acquisition(365) = pg_temp.acq_ancienne(365) then 'oui' else 'non' end;

-- ---------- 2. Faux comptes ----------
-- 201, 202 : vérifiés ; 203 : e-mail non confirmé ; 204 : anonyme (nouvel e-mail demandé, non confirmé) ;
-- 205 : identité Google, e-mail non confirmé ; 206 : anonyme inactif depuis 2020.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
                        last_sign_in_at, raw_app_meta_data, raw_user_meta_data, is_anonymous)
values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000201', 'authenticated', 'authenticated', 'v1-lot2@example.com', '', now(), now(), now(), now(), '{}', '{"prenom":"TestV1"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000202', 'authenticated', 'authenticated', 'v2-lot2@example.com', '', now(), now(), now(), now(), '{}', '{"prenom":"TestV2"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000203', 'authenticated', 'authenticated', 'n1-lot2@example.com', '', null, now(), now(), now(), '{}', '{"prenom":"TestN1"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000204', 'authenticated', 'authenticated', null, '', null, now(), now(), now(), '{}', '{}', true),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000205', 'authenticated', 'authenticated', 'g1-lot2@example.com', '', null, now(), now(), now(), '{}', '{"prenom":"TestG1"}', false),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000206', 'authenticated', 'authenticated', null, '', null, '2020-01-01 10:00+01', '2020-01-01 10:00+01', '2020-01-01 10:00+01', '{}', '{}', true);
update auth.users set email_change = 'a1-lot2@example.com' where id = '00000000-0000-4000-8000-000000000204';
insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
values ('test-lot2-google-205', '00000000-0000-4000-8000-000000000205', '{"sub":"test-lot2-google-205"}', 'google', now(), now());
update public.profils set code_partage = 'ZZTSV1' where user_id = '00000000-0000-4000-8000-000000000201';
update public.profils set code_partage = 'ZZTSV2' where user_id = '00000000-0000-4000-8000-000000000202';
update public.profils set code_partage = 'ZZTSN1' where user_id = '00000000-0000-4000-8000-000000000203';

insert into res select 'population_premier_contact contient l''anonyme', 'oui',
  case when '00000000-0000-4000-8000-000000000204'::uuid in (select public.population_premier_contact()) then 'oui' else 'non' end;
insert into res select 'population_reelle ne contient pas l''anonyme', 'non',
  case when '00000000-0000-4000-8000-000000000204'::uuid in (select public.population_reelle()) then 'oui' else 'non' end;
insert into res select 'population_premier_contact exclut @example.com et admin', '0',
  (select count(*)::text from public.population_premier_contact() p(id)
   where p.id in ('00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-0000000002c1'));

-- ---------- 3. Liaison : comptes non vérifiés refusés, identité Google acceptée ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000204","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
do $$ begin perform public.lier_partenaire('ZZTSV1'); insert into res values ('anonyme (nouvel e-mail non confirmé) refusé à la liaison', 'email_non_verifie', 'accepté');
exception when others then insert into res values ('anonyme (nouvel e-mail non confirmé) refusé à la liaison', 'email_non_verifie', sqlerrm); end $$;
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000203","role":"authenticated"}', true);
set local role authenticated;
do $$ begin perform public.lier_partenaire('ZZTSV1'); insert into res values ('e-mail non confirmé refusé à la liaison', 'email_non_verifie', 'accepté');
exception when others then insert into res values ('e-mail non confirmé refusé à la liaison', 'email_non_verifie', sqlerrm); end $$;
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000202","role":"authenticated"}', true);
set local role authenticated;
do $$ begin perform public.lier_partenaire('ZZTSN1'); insert into res values ('vérifié refusé avec le code d''un non vérifié', 'email_non_verifie', 'accepté');
exception when others then insert into res values ('vérifié refusé avec le code d''un non vérifié', 'email_non_verifie', sqlerrm); end $$;
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000205","role":"authenticated"}', true);
set local role authenticated;
do $$ declare r text; begin r := public.lier_partenaire('ZZTSV1'); insert into res values ('identité Google acceptée à la liaison', 'TestV1', r);
exception when others then insert into res values ('identité Google acceptée à la liaison', 'TestV1', sqlerrm); end $$;
reset role;
insert into res select 'liaison Google : partenaire écrit des deux côtés', '2',
  (select count(*)::text from public.profils
   where (user_id = '00000000-0000-4000-8000-000000000201' and partenaire = '00000000-0000-4000-8000-000000000205')
      or (user_id = '00000000-0000-4000-8000-000000000205' and partenaire = '00000000-0000-4000-8000-000000000201'));
insert into res select 'non vérifiés : aucun partenaire écrit', '0',
  (select count(*)::text from public.profils
   where user_id in ('00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000203', '00000000-0000-4000-8000-000000000204')
     and partenaire is not null);

-- ---------- 4. profils : partenaire et code_partage non modifiables, l'appli écrit toujours ses colonnes ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000202","role":"authenticated"}', true);
set local role authenticated;
do $$ begin update public.profils set partenaire = '00000000-0000-4000-8000-000000000201' where user_id = '00000000-0000-4000-8000-000000000202';
  insert into res values ('update partenaire refusé', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('update partenaire refusé', 'refusé', 'refusé');
  when others then insert into res values ('update partenaire refusé', 'refusé', sqlerrm); end $$;
do $$ begin update public.profils set code_partage = 'ZZTSXX' where user_id = '00000000-0000-4000-8000-000000000202';
  insert into res values ('update code_partage refusé', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('update code_partage refusé', 'refusé', 'refusé');
  when others then insert into res values ('update code_partage refusé', 'refusé', sqlerrm); end $$;
do $$ begin insert into public.profils (user_id, partenaire) values ('00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000201');
  insert into res values ('insert avec partenaire refusé', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('insert avec partenaire refusé', 'refusé', 'refusé');
  when others then insert into res values ('insert avec partenaire refusé', 'refusé', sqlerrm); end $$;
do $$ begin
  update public.profils set prenom = 'TestV2b', reglages = '{"x":1}', questionnaire = '{"type":"accueil"}', modele = '{"n":0}', maj = now()
  where user_id = '00000000-0000-4000-8000-000000000202';
  insert into res select 'update prenom, reglages, questionnaire, modele, maj permis', 'TestV2b',
    (select prenom from public.profils where user_id = '00000000-0000-4000-8000-000000000202');
exception when others then insert into res values ('update prenom, reglages, questionnaire, modele, maj permis', 'TestV2b', sqlerrm); end $$;
reset role;

-- ---------- 5. Code de reprise ----------
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select set_config('t.code1', public.reprise_creer('{"titres":[{"id":"movie-1","statut":"vu"}],"epoque":2000,"intrus":"x"}'), true);
select set_config('t.code2', public.reprise_creer('{"format":"films"}'), true);
insert into res select 'reprise : code de 10 signes (alphabet de 32)', 'oui',
  case when current_setting('t.code1') ~ '^[A-HJ-NP-Z2-9]{10}$' then 'oui' else 'non' end;
insert into res select 'reprise : première lecture = réponses filtrées', 'oui',
  case when public.reprise_lire(current_setting('t.code1')) = '{"titres":[{"id":"movie-1","statut":"vu"}],"epoque":2000}'::jsonb then 'oui' else 'non' end;
insert into res select 'reprise : deuxième lecture nulle (usage unique)', 'null',
  coalesce(public.reprise_lire(current_setting('t.code1'))::text, 'null');
insert into res select 'reprise : code inconnu nul', 'null', coalesce(public.reprise_lire('AAAAAAAAAA')::text, 'null');
do $$ begin perform public.reprise_creer(jsonb_build_object('titres', repeat('a', 5000)));
  insert into res values ('reprise : réponses de plus de 4 Ko refusées', 'reponses_invalides', 'accepté');
exception when others then insert into res values ('reprise : réponses de plus de 4 Ko refusées', 'reponses_invalides', sqlerrm); end $$;
do $$ begin perform count(*) from prive.reprises;
  insert into res values ('reprise : table illisible par anon', 'refusé', 'accepté');
exception when insufficient_privilege then insert into res values ('reprise : table illisible par anon', 'refusé', 'refusé');
  when others then insert into res values ('reprise : table illisible par anon', 'refusé', sqlerrm); end $$;
reset role;
-- Expiration : on vieillit le code 2 (31 minutes).
update prive.reprises set cree = now() - interval '31 minutes', expire = now() - interval '1 minute'
where code_hash = encode(sha256(convert_to(current_setting('t.code2'), 'UTF8')), 'hex');
set local role anon;
insert into res select 'reprise : code expiré nul', 'null', coalesce(public.reprise_lire(current_setting('t.code2'))::text, 'null');
reset role;
-- Seul le haché est gardé.
insert into res select 'reprise : code en clair absent de la table', '0',
  (select count(*)::text from prive.reprises where code_hash in (current_setting('t.code1'), current_setting('t.code2')));
-- Débit : 10 codes par heure par compte.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000204","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
do $$ declare i int; begin
  for i in 1 .. 10 loop perform public.reprise_creer('{}'); end loop;
  begin perform public.reprise_creer('{}'); insert into res values ('reprise : 11e code de l''heure refusé', 'trop_de_demandes', 'accepté');
  exception when others then insert into res values ('reprise : 11e code de l''heure refusé', 'trop_de_demandes', sqlerrm); end;
exception when others then insert into res values ('reprise : 11e code de l''heure refusé', 'trop_de_demandes', 'erreur avant : ' || sqlerrm); end $$;
reset role;
-- Force brute : au-delà de 100 échecs en 10 minutes, même un bon code est refusé.
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select set_config('t.code3', public.reprise_creer('{"epoque":1990}'), true);
reset role;
insert into prive.reprise_echecs (cree) select now() from generate_series(1, 100);
set local role anon;
insert into res select 'reprise : bon code refusé après 100 échecs', 'null', coalesce(public.reprise_lire(current_setting('t.code3'))::text, 'null');
reset role;

-- ---------- 6. Mesure : nouveaux événements acceptés, inconnus ignorés ----------
-- Sans compte (appareil a1) : les cinq permis sans compte ; les autres nouveaux et un nom inconnu sont ignorés.
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select public.evenement('coup_de_coeur', '{"titre_lien":"movie-603","integre":"tiktok","zz":1}', 'tiktok', 'a2a2a2a2-0000-4000-8000-0000000000a1');
select public.evenement('recherche', '{"n_resultats":3}', null, 'a2a2a2a2-0000-4000-8000-0000000000a1');
select public.evenement('reponse_accueil', '{"bloc":"duel","duree_s":4}', null, 'a2a2a2a2-0000-4000-8000-0000000000a1');
select public.evenement('ouvrir_navigateur', '{"integre":"instagram","lien":"intent"}', null, 'a2a2a2a2-0000-4000-8000-0000000000a1');
select public.evenement('reprise', '{}', null, 'a2a2a2a2-0000-4000-8000-0000000000a1');
select public.evenement('compte_anonyme', '{}', null, 'a2a2a2a2-0000-4000-8000-0000000000a1');
select public.evenement('email_verifie', '{}', null, 'a2a2a2a2-0000-4000-8000-0000000000a1');
select public.evenement('visite_guidee', '{}', null, 'a2a2a2a2-0000-4000-8000-0000000000a1');
select public.evenement('inconnu_lot2', '{}', null, 'a2a2a2a2-0000-4000-8000-0000000000a1');
reset role;
insert into res select 'sans compte : les 5 permis acceptés, le reste ignoré', 'coup_de_coeur,ouvrir_navigateur,recherche,reponse_accueil,reprise',
  (select string_agg(nom, ',' order by nom) from public.evenements where appareil = 'a2a2a2a2-0000-4000-8000-0000000000a1');
insert into res select 'nouvelles propriétés gardées, inconnue jetée', 'integre,titre_lien',
  (select string_agg(k, ',' order by k) from public.evenements e, jsonb_object_keys(e.props) k
   where e.appareil = 'a2a2a2a2-0000-4000-8000-0000000000a1' and e.nom = 'coup_de_coeur');
insert into res select 'propriétés bloc, duree_s, n_resultats, lien gardées', 'bloc,duree_s,integre,lien,n_resultats,titre_lien',
  (select string_agg(distinct k, ',' order by k) from public.evenements e, jsonb_object_keys(e.props) k
   where e.appareil = 'a2a2a2a2-0000-4000-8000-0000000000a1');
-- Compte anonyme (appareil a2) : événements de compte acceptés, sauf inscription et email_verifie.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000204","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
select public.evenement('visite', '{"titre_lien":"tv-1399","integre":"non"}', null, 'a2a2a2a2-0000-4000-8000-0000000000a2');
select public.evenement('compte_anonyme', '{}', null, 'a2a2a2a2-0000-4000-8000-0000000000a2');
select public.evenement('visite_guidee', '{"etape":1,"action":"passer"}', null, 'a2a2a2a2-0000-4000-8000-0000000000a2');
select public.evenement('bandeau_verification', '{"action":"renvoyer"}', null, 'a2a2a2a2-0000-4000-8000-0000000000a2');
select public.evenement('inscription', '{"methode":"email"}', 'tiktok', 'a2a2a2a2-0000-4000-8000-0000000000a2');
select public.evenement('email_verifie', '{"meme_navigateur":true}', null, 'a2a2a2a2-0000-4000-8000-0000000000a2');
select public.evenement('inconnu_lot2', '{}', null, 'a2a2a2a2-0000-4000-8000-0000000000a2');
reset role;
insert into res select 'compte anonyme : événements de compte acceptés, inscription et email_verifie ignorés',
  'bandeau_verification,compte_anonyme,visite,visite_guidee',
  (select string_agg(nom, ',' order by nom) from public.evenements where appareil = 'a2a2a2a2-0000-4000-8000-0000000000a2');
insert into res select 'propriétés etape et action gardées', 'action,etape',
  (select string_agg(k, ',' order by k) from public.evenements e, jsonb_object_keys(e.props) k
   where e.appareil = 'a2a2a2a2-0000-4000-8000-0000000000a2' and e.nom = 'visite_guidee');
-- Compte vérifié (appareil a3) : inscription et email_verifie acceptés.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000201","role":"authenticated"}', true);
set local role authenticated;
select public.evenement('inscription', '{"methode":"email"}', null, 'a2a2a2a2-0000-4000-8000-0000000000a3');
select public.evenement('email_verifie', '{"meme_navigateur":true}', null, 'a2a2a2a2-0000-4000-8000-0000000000a3');
reset role;
insert into res select 'compte vérifié : inscription et email_verifie acceptés', 'email_verifie,inscription',
  (select string_agg(nom, ',' order by nom) from public.evenements where appareil = 'a2a2a2a2-0000-4000-8000-0000000000a3');

-- ---------- 7. Acquisition : l'appareil d'un compte anonyme compte désormais ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000002c1","role":"authenticated","aal":"aal2"}', true);
insert into res select 'acquisition : visite de l''appareil anonyme comptée (+1 par rapport à l''ancienne)', '1',
  (pg_temp.visites(public.admin_acquisition(30)) - pg_temp.visites(pg_temp.acq_ancienne(30)))::text;

-- ---------- 8. Purge des anonymes ----------
insert into public.evenements (user_id, appareil, nom, props, source, cree)
values ('00000000-0000-4000-8000-000000000206', 'a2a2a2a2-0000-4000-8000-0000000000a6', 'visite', '{}', 'direct', '2020-01-01 10:00+01');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000201","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
do $$ begin perform public.admin_purger_anonymes(true); insert into res values ('purge : non-admin refusé', 'admin_requis', 'accepté');
exception when others then insert into res values ('purge : non-admin refusé', 'admin_requis', sqlerrm); end $$;
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000002c1","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
do $$ begin perform public.admin_purger_anonymes(true); insert into res values ('purge : admin sans double authentification refusé', 'mfa_requise', 'accepté');
exception when others then insert into res values ('purge : admin sans double authentification refusé', 'mfa_requise', sqlerrm); end $$;
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000002c1","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
do $$ declare r jsonb; begin
  r := public.admin_purger_anonymes(false);
  insert into res values ('purge : décompte sans suppression', 'oui',
    case when (r->>'candidats')::int >= 1 and (r->>'supprimes')::int = 0 then 'oui' else 'non : ' || r::text end);
  r := public.admin_purger_anonymes(true);
  insert into res values ('purge : suppression confirmée', 'oui',
    case when (r->>'supprimes')::int >= 1 and (r->>'supprimes')::int = (r->>'candidats')::int then 'oui' else 'non : ' || r::text end);
exception when others then insert into res values ('purge : exécution par l''admin aal2', 'sans erreur', sqlerrm); end $$;
reset role;
insert into res select 'purge : anonyme inactif depuis 2020 supprimé', '0',
  (select count(*)::text from auth.users where id = '00000000-0000-4000-8000-000000000206');
insert into res select 'purge : anonyme récent gardé', '1',
  (select count(*)::text from auth.users where id = '00000000-0000-4000-8000-000000000204');
insert into res select 'purge : ses événements gardés, détachés du compte', '1',
  (select count(*)::text from public.evenements where appareil = 'a2a2a2a2-0000-4000-8000-0000000000a6' and user_id is null);
insert into res select 'purge : écrite au journal', '1',
  (select count(*)::text from public.journal_admin where action = 'purger_anonymes' and admin = '00000000-0000-4000-8000-0000000002c1');

select count(*) filter (where attendu = obtenu) as reussis, count(*) as total,
       jsonb_agg(jsonb_build_object('nom', nom, 'attendu', attendu, 'obtenu', obtenu)) filter (where attendu <> obtenu) as echecs
from res;
rollback;
