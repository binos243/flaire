-- Poids appris par le modèle de chaque personne (écrits par elle-même), pour construire le point de départ des nouveaux.
alter table public.profils add column modele jsonb;

-- Notes de tous, sous une forme commune : une clé par titre (TMDB si possible), une valeur sur 10.
create or replace view public.notes_communes with (security_invoker = true) as
select t.user_id,
  coalesce((t.doc->'tmdb'->>'media') || ':' || (t.doc->'tmdb'->>'id'), t.id) as cle,
  case when (t.doc->>'note') ~ '^[0-9]+(\.[0-9]+)?$' then (t.doc->>'note')::numeric
       else case t.doc->>'etoiles' when '4' then 9 when '3' then 6.5 when '2' then 4.5 when '1' then 2 end end as y
from public.titres t
where t.doc->>'statut' in ('vu', 'abandon');
revoke all on public.notes_communes from anon, authenticated;

-- Signal collectif pour la personne connectée, sans jamais exposer les notes d'une autre :
-- pour chaque titre noté par d'autres, combien l'ont noté, l'écart moyen à leur propre moyenne (le titre plaît-il en général ?)
-- et la prévision des « jumeaux de goût » (corrélation sur les titres notés en commun, au moins 3, rétrécie selon leur nombre).
-- Ses propres notes sont exclues : la mesure de justesse reste honnête.
create or replace function public.signal_collectif() returns table (cle text, n int, ecart numeric, cf numeric, poids numeric)
language sql stable security definer set search_path = '' as $$
  with r as (select user_id, cle, avg(y) as y from public.notes_communes where y is not null group by user_id, cle),
  moy as (select user_id, avg(y) as m, count(*) as k from r group by user_id),
  moi as (select r.cle, r.y - mo.m as d from r join moy mo on mo.user_id = r.user_id where r.user_id = auth.uid()),
  autres as (select r.user_id, r.cle, r.y - mo.m as d from r join moy mo on mo.user_id = r.user_id where r.user_id <> auth.uid() and mo.k >= 5),
  sim as (
    select a.user_id,
      sum(a.d * moi.d) / nullif(sqrt(sum(a.d * a.d) * sum(moi.d * moi.d)), 0) * count(*)::numeric / (count(*) + 5) as s
    from autres a join moi on moi.cle = a.cle
    group by a.user_id having count(*) >= 3
  )
  select a.cle, count(*)::int as n, round(avg(a.d), 3) as ecart,
    round(sum(case when s.s > 0 then s.s * a.d end) / nullif(sum(case when s.s > 0 then s.s end), 0), 3) as cf,
    round(coalesce(sum(case when s.s > 0 then s.s end), 0), 3) as poids
  from autres a left join sim s on s.user_id = a.user_id
  where not exists (select 1 from moi where moi.cle = a.cle)
  group by a.cle
$$;
revoke all on function public.signal_collectif() from public, anon;
grant execute on function public.signal_collectif() to authenticated;

-- Point de départ commun : moyenne et dispersion des poids appris par les autres (au moins 10 notes chacun).
create or replace function public.prior_population() returns jsonb
language sql stable security definer set search_path = '' as $$
  with m as (
    select p.modele from public.profils p
    where p.user_id <> auth.uid() and p.modele is not null and coalesce((p.modele->>'n')::int, 0) >= 10
  ),
  k as (select key, value::numeric as v from m, jsonb_each_text(m.modele->'mu') where value ~ '^-?[0-9]+(\.[0-9]+)?$')
  select jsonb_build_object('n', (select count(*) from m),
    'mu', coalesce((select jsonb_object_agg(key, round(avg_v, 3)) from (select key, avg(v) as avg_v from k group by key) a), '{}'::jsonb),
    'sd', coalesce((select jsonb_object_agg(key, round(coalesce(sd_v, 1), 3)) from (select key, stddev_samp(v) as sd_v from k group by key) b), '{}'::jsonb))
$$;
revoke all on function public.prior_population() from public, anon;
grant execute on function public.prior_population() to authenticated;
