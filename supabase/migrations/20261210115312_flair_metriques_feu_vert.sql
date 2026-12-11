-- Jours de visite (rétention). Une ligne par personne et par jour, insérée à l'ouverture de l'appli.
create table public.visites (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  jour date not null,
  primary key (user_id, jour)
);
alter table public.visites enable row level security;
create policy "visite notée par soi" on public.visites for insert to authenticated with check (user_id = (select auth.uid()));
create policy "visites lues par soi" on public.visites for select to authenticated using (user_id = (select auth.uid()));

-- « Recommanderais-tu Flair à un ami ? » de 0 à 10.
alter table public.retours add column recommande smallint check (recommande between 0 and 10);

-- Les 5 indicateurs du feu vert App Store, avec leurs effectifs et leurs séries, pour l'administrateur.
create or replace function public.metriques_appstore() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb;
begin
  if not exists (select 1 from public.admins a where a.user_id = auth.uid()) then raise exception 'réservé à l''administrateur'; end if;
  with u as (select id, created_at from auth.users),
  notes as (
    select t.user_id, t.doc,
      case when (t.doc->>'note') ~ '^[0-9]+(\.[0-9]+)?$' then (t.doc->>'note')::numeric
           else case t.doc->>'etoiles' when '4' then 9 when '3' then 6.5 when '2' then 4.5 when '1' then 2 end end as y,
      case when (t.doc->'prev'->>'m') ~ '^-?[0-9]+(\.[0-9]+)?$' then (t.doc->'prev'->>'m')::numeric end as m,
      case when (t.doc->'prev'->>'sd') ~ '^[0-9]+(\.[0-9]+)?$' then (t.doc->'prev'->>'sd')::numeric end as sd,
      t.doc->'prev'->>'sure' as sure_flag,
      case when (t.doc->'prev'->>'at') ~ '^[0-9]+$' then to_timestamp((t.doc->'prev'->>'at')::bigint / 1000.0) end as prev_at
    from public.titres t
    where t.doc->>'statut' in ('vu', 'abandon')
  ),
  verif as (select * from notes where y is not null and m is not null),
  -- Recommandé = proposé par Flair (découverte, pas la file « Noter » ni le questionnaire) avec une note prévue d'au moins 7,5.
  reco as (select * from verif where m >= 7.5 and coalesce(doc->>'aNoter', 'false') <> 'true'
           and coalesce(doc->>'source', '') not in ('questionnaire', 'seed', 'bibliotheque', 'import')),
  sur as (select * from verif where case when sure_flag is not null then sure_flag = 'true'
                                         else sd is not null and sd > 0 and (m - 5.5) / sd >= 1.645 end),
  nb_notes as (select user_id, count(*) filter (where y is not null) as n from notes group by user_id),
  actives as (
    select u.id from u join public.profils p on p.user_id = u.id
    left join nb_notes nn on nn.user_id = u.id
    where p.questionnaire is not null and (coalesce((p.reglages->>'seed')::boolean, false) or coalesce(nn.n, 0) >= 10)
  ),
  quest as (select u.id from u join public.profils p on p.user_id = u.id where p.questionnaire is not null),
  s2 as (select u.id, exists (select 1 from public.visites v where v.user_id = u.id and v.jour between u.created_at::date + 7 and u.created_at::date + 13) as revenu
         from u where u.created_at <= now() - interval '14 days'),
  s4 as (select u.id, exists (select 1 from public.visites v where v.user_id = u.id and v.jour between u.created_at::date + 21 and u.created_at::date + 27) as revenu
         from u where u.created_at <= now() - interval '28 days'),
  jours as (select d::date as jour from generate_series((now() - interval '29 days')::date, now()::date, interval '1 day') d)
  select jsonb_build_object(
    'genere', now(),
    'inscrits', (select count(*) from u),
    'actifs_7j', (select count(distinct v.user_id) from public.visites v where v.jour > now()::date - 7),
    'reco', jsonb_build_object('n', (select count(*) from reco), 'aimes', (select count(*) from reco where y >= 5.5), 'adores', (select count(*) from reco where y >= 7.75)),
    'sur', jsonb_build_object('n', (select count(*) from sur), 'aimes', (select count(*) from sur where y >= 5.5)),
    'toutes', jsonb_build_object('n', (select count(*) from verif), 'justes', (select count(*) from verif where (m >= 5.5) = (y >= 5.5))),
    'activation', jsonb_build_object('inscrits', (select count(*) from u), 'questionnaire', (select count(*) from quest), 'actives', (select count(*) from actives)),
    'retention', jsonb_build_object(
      's2', jsonb_build_object('eligibles', (select count(*) from s2), 'revenus', (select count(*) from s2 where revenu)),
      's4', jsonb_build_object('eligibles', (select count(*) from s4), 'revenus', (select count(*) from s4 where revenu))),
    'satisfaction', jsonb_build_object(
      'n', (select count(*) from public.retours where note is not null),
      'moyenne', (select round(avg(note), 2) from public.retours where note is not null),
      'nps_n', (select count(*) from public.retours where recommande is not null),
      'promoteurs', (select count(*) from public.retours where recommande >= 9),
      'detracteurs', (select count(*) from public.retours where recommande <= 6)),
    'jours', (select jsonb_agg(jsonb_build_object(
        'jour', j.jour,
        'inscrits', (select count(*) from u where u.created_at::date <= j.jour),
        'actifs', (select count(distinct v.user_id) from public.visites v where v.jour = j.jour)) order by j.jour) from jours j),
    'semaines', (select coalesce(jsonb_agg(x order by x->>'semaine'), '[]'::jsonb) from (
        select jsonb_build_object('semaine', date_trunc('week', prev_at)::date, 'n', count(*), 'aimes', count(*) filter (where y >= 5.5)) as x
        from reco where prev_at is not null group by date_trunc('week', prev_at)) s)
  ) into res;
  return res;
end $$;
revoke all on function public.metriques_appstore() from public, anon;
grant execute on function public.metriques_appstore() to authenticated;
