-- Administrateurs (invisibles côté client : aucune politique d'accès).
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;

create or replace function public.est_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid())
$$;
revoke all on function public.est_admin() from public, anon;
grant execute on function public.est_admin() to authenticated;

-- Avis des testeurs.
create table public.retours (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  texte text not null check (char_length(texte) between 1 and 2000),
  note smallint check (note between 1 and 5),
  page text,
  appareil text,
  cree timestamptz not null default now()
);
alter table public.retours enable row level security;
create policy "avis envoyé par soi" on public.retours for insert to authenticated with check (user_id = (select auth.uid()));
create policy "avis lus par leur auteur ou un admin" on public.retours for select to authenticated
  using (user_id = (select auth.uid()) or (select public.est_admin()));
create index retours_user_idx on public.retours (user_id);

-- Tableau de bord : un rang par testeur. La justesse ne compte que les titres notés APRÈS une prévision (champ prev), le seul vrai test.
create or replace function public.stats_testeurs()
returns table (user_id uuid, prenom text, email text, inscrit timestamptz, derniere_activite timestamptz,
               titres int, notes int, predictions int, justes int, erreur_moyenne numeric, partenaire text, avis int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins a where a.user_id = auth.uid()) then raise exception 'réservé à l''administrateur'; end if;
  return query
  with n as (
    select t.user_id, t.maj, t.doc,
      case when (t.doc->>'note') ~ '^[0-9]+(\.[0-9]+)?$' then (t.doc->>'note')::numeric
           else case t.doc->>'etoiles' when '4' then 9 when '3' then 6.5 when '2' then 4.5 when '1' then 2 end end as y,
      case when (t.doc->'prev'->>'m') ~ '^-?[0-9]+(\.[0-9]+)?$' then (t.doc->'prev'->>'m')::numeric end as m
    from public.titres t
  )
  select u.id, p.prenom, u.email::text, u.created_at,
    greatest(u.last_sign_in_at, max(n.maj)),
    count(n.doc)::int,
    count(*) filter (where n.doc->>'statut' in ('vu', 'abandon') and n.y is not null)::int,
    count(*) filter (where n.doc->>'statut' in ('vu', 'abandon') and n.y is not null and n.m is not null)::int,
    count(*) filter (where n.doc->>'statut' in ('vu', 'abandon') and n.y is not null and n.m is not null and ((n.m >= 5.5) = (n.y >= 5.5)))::int,
    round(avg(abs(n.m - n.y)) filter (where n.doc->>'statut' in ('vu', 'abandon') and n.y is not null and n.m is not null), 2),
    (select q.prenom from public.profils q where q.user_id = p.partenaire),
    (select count(*) from public.retours r where r.user_id = u.id)::int
  from auth.users u
  left join public.profils p on p.user_id = u.id
  left join n on n.user_id = u.id
  group by u.id, p.prenom, p.partenaire, u.email, u.created_at, u.last_sign_in_at
  order by u.created_at;
end $$;
revoke all on function public.stats_testeurs() from public, anon;
grant execute on function public.stats_testeurs() to authenticated;

-- Existence d'un compte (pour l'écran « Continuer ») : serveur uniquement.
create or replace function public.compte_existe(adresse text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users where lower(email) = lower(trim(adresse)))
$$;
revoke all on function public.compte_existe(text) from public, anon, authenticated;
grant execute on function public.compte_existe(text) to service_role;
