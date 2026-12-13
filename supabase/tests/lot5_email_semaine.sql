-- Lot 5 : e-mail de la semaine (migration 20261216090000_lot5_email_semaine.sql). Transaction annulée, comptes fictifs @example.com.
-- Passer avec execute_sql. Résultat attendu : {"echecs":"0","total":"<n>","liste":[]}.
-- Le secret du Vault « email_desabo_cle » est remplacé par une valeur factice DANS la transaction (annulée à la fin).
begin;
create temp table r (k text, ok boolean, detail text) on commit drop; grant all on r to authenticated, anon;
create function pg_temp.u(n text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-000000000' || n)::uuid $$;
create function pg_temp.qa(n text, q text) returns text language plpgsql as $$
declare x text; begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.u(n), 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin execute q into x; x := coalesce(x,'NULL'); exception when others then x := 'ERR:'||sqlerrm; end;
  reset role; return x; end $$;
create function pg_temp.qn(q text) returns text language plpgsql as $$
declare x text; begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin execute q into x; x := coalesce(x,'NULL'); exception when others then x := 'ERR:'||sqlerrm; end;
  reset role; return x; end $$;
create function pg_temp.qs(q text) returns text language plpgsql as $$
declare x text; begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  set local role service_role;
  begin execute q into x; x := coalesce(x,'NULL'); exception when others then x := 'ERR:'||sqlerrm; end;
  reset role; return x; end $$;
create function pg_temp.chk(k text, ok boolean, d text default '') returns void language sql as $$ insert into r values (k, coalesce(ok, false), d) $$;

-- Comptes : 951 vérifié, 952 vérifié (sera désabonné), 953 non vérifié, 954 anonyme, 955 admin vérifié.
insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,raw_app_meta_data,raw_user_meta_data,is_anonymous)
select '00000000-0000-0000-0000-000000000000'::uuid, pg_temp.u(n),'authenticated','authenticated',
  case when n = '954' then null else 'l5e-'||n||'@example.com' end,'',
  case when n in ('953','954') then null else now() end, now(), now(), '{}', jsonb_build_object('prenom','P'||n), n = '954'
from unnest(array['951','952','953','954','955']) n;
insert into public.profils (user_id, prenom) select pg_temp.u(n), 'P'||n from unnest(array['951','952','953','954','955']) n on conflict (user_id) do nothing;
insert into public.admins (user_id) values (pg_temp.u('955'));

-- 1. Consentement faux par défaut
select pg_temp.chk('defaut_faux', (select not email_semaine and email_semaine_consenti is null and semaine = '[]'::jsonb from public.profils where user_id = pg_temp.u('951')));

-- 2. Clé absente : échec propre (le secret factice est posé après)
delete from vault.secrets where name = 'email_desabo_cle';
select pg_temp.chk('cle_absente_candidats', pg_temp.qs($$select count(*) from public.email_semaine_candidats()$$) = 'ERR:cle_absente');
select vault.create_secret('cle-factice-pour-les-tests-0123456789', 'email_desabo_cle');

-- 3. Anonyme (non connecté), compte anonyme, non vérifié : refusés
select pg_temp.chk('reglage_visiteur_refuse', pg_temp.qn($$select public.email_semaine_reglage(true)::text$$) like 'ERR:%');
select pg_temp.chk('poser_visiteur_refuse', pg_temp.qn($$select public.email_semaine_poser('[]'::jsonb)::text$$) like 'ERR:%');
select pg_temp.chk('reglage_compte_anonyme_refuse', pg_temp.qa('954', $$select public.email_semaine_reglage(true)::text$$) like 'ERR:%email_non_verifie%');
select pg_temp.chk('reglage_non_verifie_refuse', pg_temp.qa('953', $$select public.email_semaine_reglage(true)::text$$) like 'ERR:%email_non_verifie%');
select pg_temp.chk('poser_non_verifie_refuse', pg_temp.qa('953', $$select public.email_semaine_poser('[]'::jsonb)::text$$) like 'ERR:%email_non_verifie%');
select pg_temp.chk('non_verifie_reste_faux', (select not email_semaine from public.profils where user_id = pg_temp.u('953')));

-- 4. Écriture directe du client sur les colonnes : ignorée
select pg_temp.qa('951', $$update public.profils set email_semaine = true, semaine = '[{"titre":"x"}]'::jsonb where user_id = auth.uid() returning 'ok'$$);
select pg_temp.chk('ecriture_directe_ignoree', (select not email_semaine and semaine = '[]'::jsonb and email_semaine_consenti is null from public.profils where user_id = pg_temp.u('951')));

select pg_temp.chk('etat_faux_par_defaut', pg_temp.qa('951', $$select public.email_semaine_etat()::text$$) = 'false');
select pg_temp.chk('etat_visiteur_refuse', pg_temp.qn($$select public.email_semaine_etat()::text$$) like 'ERR:%');
-- 5. Poser sans consentement : refusé ; puis consentement
select pg_temp.chk('poser_sans_consentement', pg_temp.qa('951', $$select public.email_semaine_poser('[]'::jsonb)::text$$) like 'ERR:%inactif%');
select pg_temp.chk('reglage_on', pg_temp.qa('951', $$select public.email_semaine_reglage(true)::text$$) = 'true');
select pg_temp.chk('etat_vrai_apres', pg_temp.qa('951', $$select public.email_semaine_etat()::text$$) = 'true');
select pg_temp.chk('reglage_on_ecrit', (select email_semaine and email_semaine_consenti is not null from public.profils where user_id = pg_temp.u('951')));
select pg_temp.chk('evenement_active', exists (select 1 from public.evenements where user_id = pg_temp.u('951') and nom = 'email_semaine_active'));

-- 6. Picks invalides refusés (chacun doit échouer avec picks_invalides)
select pg_temp.chk('picks_' || n, pg_temp.qa('951', format($q$select public.email_semaine_poser(%L::jsonb)::text$q$, j)) like 'ERR:%picks_invalides%', j)
from (values
  ('quatre', '[{"titre":"a","tmdb_id":1,"media":"tv","pourquoi":"p"},{"titre":"b","tmdb_id":2,"media":"tv","pourquoi":"p"},{"titre":"c","tmdb_id":3,"media":"tv","pourquoi":"p"},{"titre":"d","tmdb_id":4,"media":"tv","pourquoi":"p"}]'),
  ('pas_tableau', '{"titre":"a"}'),
  ('media_inconnu', '[{"titre":"a","tmdb_id":1,"media":"jeu","pourquoi":"p"}]'),
  ('id_texte', '[{"titre":"a","tmdb_id":"1","media":"tv","pourquoi":"p"}]'),
  ('id_negatif', '[{"titre":"a","tmdb_id":-3,"media":"tv","pourquoi":"p"}]'),
  ('id_decimal', '[{"titre":"a","tmdb_id":1.5,"media":"tv","pourquoi":"p"}]'),
  ('titre_vide', '[{"titre":"  ","tmdb_id":1,"media":"tv","pourquoi":"p"}]'),
  ('cle_en_trop', '[{"titre":"a","tmdb_id":1,"media":"tv","pourquoi":"p","url":"http://x"}]'),
  ('pourquoi_manquant', '[{"titre":"a","tmdb_id":1,"media":"tv"}]'),
  ('element_texte', '["a"]')
) v(n, j);
select pg_temp.chk('picks_titre_201', pg_temp.qa('951', format($q$select public.email_semaine_poser(%L::jsonb)::text$q$,
  json_build_array(json_build_object('titre', repeat('a', 201), 'tmdb_id', 1, 'media', 'tv', 'pourquoi', 'p'))::text)) like 'ERR:%picks_invalides%');
select pg_temp.chk('picks_pourquoi_201', pg_temp.qa('951', format($q$select public.email_semaine_poser(%L::jsonb)::text$q$,
  json_build_array(json_build_object('titre', 'a', 'tmdb_id', 1, 'media', 'tv', 'pourquoi', repeat('p', 201)))::text)) like 'ERR:%picks_invalides%');
select pg_temp.chk('picks_rien_ecrit', (select semaine = '[]'::jsonb from public.profils where user_id = pg_temp.u('951')));

-- 7. Picks valides (200 signes acceptés, titre avec balise gardé tel quel : l'échappement est fait au rendu)
select pg_temp.chk('picks_valides', pg_temp.qa('951', format($q$select public.email_semaine_poser(%L::jsonb)::text$q$,
  json_build_array(
    json_build_object('titre', 'Série <b>un</b>', 'tmdb_id', 11, 'media', 'tv', 'pourquoi', repeat('p', 200), 'plateforme', 'Netflix'),
    json_build_object('titre', 'Deux', 'tmdb_id', 12, 'media', 'movie', 'pourquoi', 'Une phrase.'))::text)) = '2');
select pg_temp.chk('picks_ecrits', (select jsonb_array_length(semaine) = 2 and semaine_maj is not null from public.profils where user_id = pg_temp.u('951')));
select pg_temp.chk('picks_plafond_10min', pg_temp.qa('951', $$select public.email_semaine_poser('[]'::jsonb)::text$$) like 'ERR:%trop_de_demandes%');

-- 8. Le compte 952 consent et pose ; 955 (admin) consent et pose ; 953 reste inactif
select pg_temp.qa('952', $$select public.email_semaine_reglage(true)::text$$);
select pg_temp.qa('952', $$select public.email_semaine_poser('[{"titre":"A","tmdb_id":1,"media":"tv","pourquoi":"p"}]'::jsonb)::text$$);
select pg_temp.qa('955', $$select public.email_semaine_reglage(true)::text$$);
select pg_temp.qa('955', $$select public.email_semaine_poser('[{"titre":"A","tmdb_id":1,"media":"tv","pourquoi":"p"}]'::jsonb)::text$$);

-- 9. Signature : fausse ne désinscrit pas, bonne oui
create temp table s as select pg_temp.u('952') uid, prive.email_desabo_signature(pg_temp.u('952')) sig;
select pg_temp.chk('signature_hex64', (select sig ~ '^[0-9a-f]{64}$' from s));
select pg_temp.chk('desabo_fausse_ko', pg_temp.qs(format($$select (public.email_desabo(%L, %L))->>'ok'$$, pg_temp.u('952'), repeat('0', 64))) = 'false');
select pg_temp.chk('desabo_forme_invalide_ko', pg_temp.qs(format($$select (public.email_desabo(%L, 'abc'))->>'ok'$$, pg_temp.u('952'))) = 'false');
select pg_temp.chk('desabo_sig_autre_compte_ko', pg_temp.qs(format($$select (public.email_desabo(%L, %L))->>'ok'$$, pg_temp.u('951'), (select sig from s))) = 'false');
select pg_temp.chk('desabo_fausse_ne_change_rien', (select email_semaine from public.profils where user_id = pg_temp.u('952')) and (select email_semaine from public.profils where user_id = pg_temp.u('951')));
select pg_temp.chk('candidats_exclut_example_com', pg_temp.qs($$select count(*)::text from public.email_semaine_candidats() where user_id in ('00000000-0000-4000-8000-000000000951','00000000-0000-4000-8000-000000000952')$$) = '0',
  'les @example.com sont exclus même avec consentement et valeurs sûres');
select pg_temp.chk('desabo_bonne_ok', pg_temp.qs(format($$select (public.email_desabo(%L, %L))->>'ok'$$, pg_temp.u('952'), (select sig from s))) = 'true');
select pg_temp.chk('desabo_effet', (select not email_semaine and semaine = '[]'::jsonb from public.profils where user_id = pg_temp.u('952')));
select pg_temp.chk('desabo_evenement', exists (select 1 from public.evenements where user_id = pg_temp.u('952') and nom = 'email_semaine_desabo'));
select pg_temp.chk('desabo_idempotent', pg_temp.qs(format($$select (public.email_desabo(%L, %L))->>'ok'$$, pg_temp.u('952'), (select sig from s))) = 'true');
select pg_temp.chk('reabo_fausse_ko', pg_temp.qs(format($$select (public.email_reabo(%L, %L))->>'ok'$$, pg_temp.u('952'), repeat('1', 64))) = 'false'
  and (select not email_semaine from public.profils where user_id = pg_temp.u('952')));
create temp table reabo_ok as select pg_temp.qs(format($$select (public.email_reabo(%L, %L))->>'ok'$$, pg_temp.u('952'), (select sig from s))) v;
select pg_temp.chk('reabo_bonne_ok', (select v from reabo_ok) = 'true' and (select email_semaine from public.profils where user_id = pg_temp.u('952')));
select pg_temp.chk('reabo_non_verifie_sans_effet', pg_temp.qs(format($$select (public.email_reabo(%L, %L))->>'ok'$$, pg_temp.u('953'), prive.email_desabo_signature(pg_temp.u('953')))) = 'true'
  and (select not email_semaine from public.profils where user_id = pg_temp.u('953')));
-- Compte inexistant avec signature valable : même forme de réponse, aucune erreur
select pg_temp.chk('desabo_inconnu_meme_reponse', pg_temp.qs(format($$select (public.email_desabo(%L, %L))->>'ok'$$,
  '00000000-0000-4000-8000-000000000999', prive.email_desabo_signature('00000000-0000-4000-8000-000000000999'::uuid))) = 'true');

-- 10. Candidats : les comptes @example.com et l'admin sont exclus ; un compte réel fictif (hors example.com) y figure, un désabonné non
insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,raw_app_meta_data,raw_user_meta_data,is_anonymous)
select '00000000-0000-0000-0000-000000000000'::uuid, pg_temp.u(n),'authenticated','authenticated','l5e-'||n||'@example.org','',now(),now(),now(),'{}',jsonb_build_object('prenom','R'||n),false
from unnest(array['961','962','963']) n;
insert into public.profils (user_id, prenom) select pg_temp.u(n), 'R'||n from unnest(array['961','962','963']) n on conflict (user_id) do nothing;
select pg_temp.qa('961', $$select public.email_semaine_reglage(true)::text$$);
select pg_temp.qa('961', $$select public.email_semaine_poser('[{"titre":"A","tmdb_id":1,"media":"tv","pourquoi":"p"}]'::jsonb)::text$$);
select pg_temp.qa('962', $$select public.email_semaine_reglage(true)::text$$);
select pg_temp.qa('962', $$select public.email_semaine_poser('[{"titre":"A","tmdb_id":1,"media":"tv","pourquoi":"p"}]'::jsonb)::text$$);
select pg_temp.qa('963', $$select public.email_semaine_reglage(true)::text$$); -- consent mais sans picks
select pg_temp.qs(format($$select (public.email_desabo(%L, %L))->>'ok'$$, pg_temp.u('962'), prive.email_desabo_signature(pg_temp.u('962'))));
select pg_temp.chk('candidats_contenu', pg_temp.qs($$select string_agg(right(user_id::text, 3), ',' order by user_id) from public.email_semaine_candidats() where user_id::text like '00000000-0000-4000-8000-000000000%'$$) = '961',
  'attendu : 961 seulement (962 désabonné, 963 sans picks, @example.com et admin exclus)');
select pg_temp.chk('candidats_signature_valable', pg_temp.qs(format($$select (public.email_desabo(%L, c.sig))->>'ok' from public.email_semaine_candidats() c where c.user_id = %L$$, pg_temp.u('961'), pg_temp.u('961'))) = 'true');

-- 11. Droits d'appel : anon et authenticated ne touchent pas aux fonctions de service ni au schéma prive
select pg_temp.chk('anon_candidats_refuse', pg_temp.qn($$select count(*)::text from public.email_semaine_candidats()$$) like 'ERR:%');
select pg_temp.chk('auth_candidats_refuse', pg_temp.qa('951', $$select count(*)::text from public.email_semaine_candidats()$$) like 'ERR:%');
select pg_temp.chk('anon_prive_candidats_refuse', pg_temp.qn($$select count(*)::text from prive.email_semaine_candidats()$$) like 'ERR:%');
select pg_temp.chk('auth_prive_candidats_refuse', pg_temp.qa('951', $$select count(*)::text from prive.email_semaine_candidats()$$) like 'ERR:%');
select pg_temp.chk('anon_desabo_refuse', pg_temp.qn(format($$select public.email_desabo(%L, %L)::text$$, pg_temp.u('961'), repeat('0', 64))) like 'ERR:%');
select pg_temp.chk('auth_desabo_refuse', pg_temp.qa('951', format($$select public.email_desabo(%L, %L)::text$$, pg_temp.u('961'), repeat('0', 64))) like 'ERR:%');
select pg_temp.chk('anon_prive_desabo_refuse', pg_temp.qn(format($$select prive.email_desabo(%L, %L)::text$$, pg_temp.u('961'), repeat('0', 64))) like 'ERR:%');
select pg_temp.chk('auth_prive_desabo_refuse', pg_temp.qa('951', format($$select prive.email_desabo(%L, %L)::text$$, pg_temp.u('961'), repeat('0', 64))) like 'ERR:%');
select pg_temp.chk('auth_reabo_refuse', pg_temp.qa('951', format($$select public.email_reabo(%L, %L)::text$$, pg_temp.u('961'), repeat('0', 64))) like 'ERR:%');
select pg_temp.chk('auth_signature_refuse', pg_temp.qa('951', format($$select prive.email_desabo_signature(%L)$$, pg_temp.u('961'))) like 'ERR:%');
select pg_temp.chk('anon_reglage_refuse_droit', pg_temp.qn($$select public.email_semaine_reglage(true)::text$$) like 'ERR:%');

-- 12. Droits d'écriture entre comptes : 951 ne lit ni n'écrit la ligne de 961
select pg_temp.chk('lecture_autre_profil_vide', pg_temp.qa('951', format($$select count(*)::text from public.profils where user_id = %L$$, pg_temp.u('961'))) = '0');
create temp table ecr as select pg_temp.qa('951', format($$with m as (update public.profils set email_semaine = false where user_id = %L returning 1) select count(*)::text from m$$, pg_temp.u('961'))) v;
select pg_temp.chk('ecriture_autre_profil_nulle', ((select v from ecr) = '0' or (select v from ecr) like 'ERR:%')
  and (select email_semaine from public.profils where user_id = pg_temp.u('961')));

select jsonb_build_object('echecs', count(*) filter (where not ok)::text, 'total', count(*)::text,
  'liste', coalesce(jsonb_agg(k order by k) filter (where not ok), '[]'::jsonb)) from r;
rollback;
