-- Lot 0, correction de l'acquisition :
-- 1. Les événements de source « test » (appli servie en local par les tests automatiques, voir js/mesure.js) sont exclus.
-- 2. Les étapes « Première note » et « 10 notes » ne comptent que les inscrits depuis le début de la mesure :
--    toutes les étapes de l'entonnoir couvrent la même période.
create or replace function prive.admin_acquisition(p_jours int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb; debut timestamptz; debut_ins timestamptz;
begin
  perform public.exiger_admin_fort();
  debut := (((now() at time zone 'Europe/Paris')::date - (greatest(coalesce(p_jours, 30), 1) - 1))::timestamp) at time zone 'Europe/Paris';
  -- Les inscrits de l'entonnoir sont comptés depuis le début de la mesure, pour que toutes les étapes couvrent la même période.
  debut_ins := greatest(debut, coalesce((select min(e.cree) from public.evenements e), debut));
  with pop as (select public.population_reelle() as id),
  -- Appareils ayant servi à un compte exclu (test ou admin) : leurs événements sont exclus aussi.
  app_exclus as (select distinct e.appareil from public.evenements e
                 where e.appareil is not null and e.user_id is not null and e.user_id not in (select id from pop)),
  ev as (select e.*, coalesce(e.appareil, e.user_id::text) as qui, coalesce(e.source, 'inconnu') as src
         from public.evenements e
         where e.cree >= debut and coalesce(e.source, '') <> 'test' -- visites des tests automatiques (appli servie en local)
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

