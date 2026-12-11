-- Lot 2 (A1) : indicateurs du premier contact (accueil sans compte, révélation, compte gardé, vérification,
-- visite guidée, navigateur intégré) et libellés de l'entonnoir d'acquisition. Plan : docs/lot2-plan.md (§4).
-- Additif : prive.admin_premier_contact et son relais public sont nouveaux ; prive.admin_acquisition est reprise de
-- la migration 20261212090000 à l'identique, sauf les libellés et l'ordre de l'entonnoir (« Accueil commencé »,
-- « Révélation », « questionnaire_fini » juste après, « Compte gardé »). Définitions : docs/indicateurs.md.
-- Tests : supabase/tests/lot2_premier_contact.sql.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Entonnoir d'acquisition : nouveaux libellés.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.admin_acquisition(p_jours int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb; debut timestamptz; debut_ins timestamptz;
begin
  perform public.exiger_admin_fort();
  debut := (((now() at time zone 'Europe/Paris')::date - (greatest(coalesce(p_jours, 30), 1) - 1))::timestamp) at time zone 'Europe/Paris';
  -- Les inscrits de l'entonnoir sont comptés depuis le début de la mesure, pour que toutes les étapes couvrent la même période.
  debut_ins := greatest(debut, coalesce((select min(e.cree) from public.evenements e), debut));
  with pop as (select public.population_reelle() as id),
  pc as (select public.population_premier_contact() as id),
  -- Appareils ayant servi à un compte exclu (test ou admin) : leurs événements sont exclus aussi. Un compte anonyme n'exclut pas.
  app_exclus as (select distinct e.appareil from public.evenements e
                 where e.appareil is not null and e.user_id is not null and e.user_id not in (select id from pc)),
  ev as (select e.*, coalesce(e.appareil, e.user_id::text) as qui, coalesce(e.source, 'inconnu') as src
         from public.evenements e
         where e.cree >= debut and coalesce(e.source, '') <> 'test' -- visites des tests automatiques (appli servie en local)
           and (e.user_id is null or e.user_id in (select id from pc))
           and (e.appareil is null or e.appareil not in (select appareil from app_exclus))),
  ins as (select au.id from auth.users au where au.id in (select id from pop) and au.created_at >= debut_ins),
  nb as (select f.user_id, count(*) as n from public.flair_titres() f where f.note and f.user_id in (select id from ins) group by f.user_id),
  src as (select ev.src as source,
            count(distinct ev.qui) filter (where ev.nom = 'visite') as visiteurs,
            count(distinct coalesce(ev.user_id::text, ev.qui)) filter (where ev.nom = 'inscription') as inscrits
          from ev group by ev.src),
  etapes(ordre, etape, libelle) as (values
    (1, 'visite', 'Visite'), (2, 'demo_debut', 'Accueil commencé'), (3, 'demo_resultats', 'Révélation'),
    (4, 'questionnaire_fini', 'Questionnaire fini'), (5, 'inscription_ouverte', 'Écran d''inscription'),
    (6, 'inscription', 'Compte gardé'), (7, 'premiere_note', 'Première note'), (8, 'dix_notes', '10 notes'))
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
revoke all on function prive.admin_acquisition(int) from public, anon;
grant execute on function prive.admin_acquisition(int) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Premier contact. Mêmes règles que l'acquisition : population_premier_contact() (vraies personnes et comptes
--    anonymes ; ni @example.com ni admin), événements de source « test » exclus, appareils des comptes exclus
--    exclus, jours à l'heure de Paris. On compte par « qui » = coalesce(appareil, user_id). Seuil : 30 par
--    indicateur, et au moins 20 personnes (flair_ind) ; ici « personnes » = n, chaque n étant déjà un nombre
--    d'appareils ou de comptes distincts.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.admin_premier_contact(p_jours int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb; debut timestamptz;
begin
  perform public.exiger_admin_fort();
  debut := (((now() at time zone 'Europe/Paris')::date - (greatest(coalesce(p_jours, 30), 1) - 1))::timestamp) at time zone 'Europe/Paris';
  with pc as (select public.population_premier_contact() as id),
  app_exclus as (select distinct e.appareil from public.evenements e
                 where e.appareil is not null and e.user_id is not null and e.user_id not in (select id from pc)),
  ev as (select e.*, coalesce(e.appareil, e.user_id::text) as qui
         from public.evenements e
         where e.cree >= debut and coalesce(e.source, '') <> 'test'
           and (e.user_id is null or e.user_id in (select id from pc))
           and (e.appareil is null or e.appareil not in (select appareil from app_exclus))),
  -- Accueil : premier demo_debut de chaque appareil, puis première révélation à partir de ce moment.
  deb as (select ev.qui, min(ev.cree) as t from ev where ev.nom = 'demo_debut' group by ev.qui),
  rev as (select d.qui, d.t as td, r.cree as tr, r.props
          from deb d
          join lateral (select e.cree, e.props from ev e
                        where e.qui = d.qui and e.nom = 'demo_resultats' and e.cree >= d.t
                        order by e.cree limit 1) r on true),
  duree as (select rev.qui,
              case when rev.props->>'duree_s' ~ '^[0-9]+(\.[0-9]+)?$' and (rev.props->>'duree_s')::numeric > 0
                   then (rev.props->>'duree_s')::numeric
                   else extract(epoch from (rev.tr - rev.td))::numeric end as s
            from rev),
  -- Comptes gardés : appareils ayant vu la révélation, puis créé un compte.
  revelations as (select distinct ev.qui from ev where ev.nom = 'demo_resultats'),
  gardes as (select r.qui from revelations r
             where exists (select 1 from ev i where i.qui = r.qui and i.nom = 'inscription')),
  -- Vérification sous 24 h : comptes créés par e-mail il y a plus de 24 h (fenêtre entièrement passée).
  ins as (select ev.user_id, min(ev.cree) as t from ev
          where ev.nom = 'inscription' and ev.user_id is not null and coalesce(ev.props->>'methode', 'email') = 'email'
          group by ev.user_id having min(ev.cree) <= now() - interval '24 hours'),
  verifies as (select i.user_id from ins i
               where exists (select 1 from ev v where v.user_id = i.user_id and v.nom = 'email_verifie'
                             and v.cree >= i.t and v.cree <= i.t + interval '24 hours')),
  -- Visite guidée : appareils ayant ouvert la visite ; finie, ou passée sans être finie.
  vg as (select ev.qui,
           bool_or(ev.props->>'action' = 'finie') as finie,
           bool_or(ev.props->>'action' = 'passee') as passee
         from ev where ev.nom = 'visite_guidee' group by ev.qui),
  -- Navigateur intégré : appareils dont une visite porte la propriété « integre » (absente des anciennes visites).
  vis as (select ev.qui, coalesce(bool_or(ev.props->>'integre' <> 'non'), false) as integre
          from ev where ev.nom = 'visite' and ev.props->>'integre' is not null group by ev.qui),
  ouv as (select v.qui from vis v
          where v.integre and exists (select 1 from ev o where o.qui = v.qui and o.nom = 'ouvrir_navigateur'))
  select jsonb_build_object(
    'duree_mediane', (select public.flair_ind((select percentile_cont(0.5) within group (order by s) from duree)::numeric,
                        count(*), 'accueils terminés (secondes)', 30, count(*)) from duree),
    'taux_revelation', (select public.flair_ind(public.flair_part((select count(*) from rev), count(*)),
                        count(*), 'accueils commencés', 30, count(*)) from deb),
    'comptes_gardes', (select public.flair_ind(public.flair_part((select count(*) from gardes), count(*)),
                        count(*), 'révélations vues', 30, count(*)) from revelations),
    'verifies_24h', (select public.flair_ind(public.flair_part((select count(*) from verifies), count(*)),
                        count(*), 'inscrits par e-mail depuis plus de 24 h', 30, count(*)) from ins),
    'visite_finie', (select public.flair_ind(public.flair_part(count(*) filter (where finie), count(*)),
                        count(*), 'visites guidées ouvertes', 30, count(*)) from vg),
    'visite_passee', (select public.flair_ind(public.flair_part(count(*) filter (where passee and not finie), count(*)),
                        count(*), 'visites guidées ouvertes', 30, count(*)) from vg),
    'integres', (select public.flair_ind(public.flair_part(count(*) filter (where integre), count(*)),
                        count(*), 'appareils venus', 30, count(*)) from vis),
    'ouvrir_navigateur', (select public.flair_ind(public.flair_part((select count(*) from ouv), count(*)),
                        count(*), 'appareils en navigateur intégré', 30, count(*)) from vis where integre),
    'jours', greatest(coalesce(p_jours, 30), 1),
    'depuis', (select min(e.cree) from public.evenements e)
  ) into res;
  return res;
end $$;
revoke all on function prive.admin_premier_contact(int) from public, anon;
grant execute on function prive.admin_premier_contact(int) to authenticated;

create or replace function public.admin_premier_contact(p_jours int default 30) returns jsonb
language sql stable security invoker set search_path = '' as $$ select prive.admin_premier_contact(p_jours) $$;
revoke all on function public.admin_premier_contact(int) from public, anon;
grant execute on function public.admin_premier_contact(int) to authenticated;
