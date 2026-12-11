-- Profils : un par compte. Le partenaire peut lire le profil qui le désigne.
create table public.profils (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  prenom text not null default '',
  reglages jsonb not null default '{}'::jsonb,
  questionnaire jsonb,
  code_partage text unique not null default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)),
  partenaire uuid references auth.users(id) on delete set null,
  maj timestamptz not null default now()
);
alter table public.profils enable row level security;
create policy "profil lisible par soi ou son partenaire" on public.profils for select to authenticated
  using (user_id = (select auth.uid()) or partenaire = (select auth.uid()));
create policy "profil créé par soi" on public.profils for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "profil modifié par soi" on public.profils for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Titres : notes et états de chaque personne (un document JSON par titre).
create table public.titres (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  doc jsonb not null,
  maj timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.titres enable row level security;
create policy "titres gérés par leur propriétaire" on public.titres for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "titres lisibles par le partenaire" on public.titres for select to authenticated
  using (exists (select 1 from public.profils p where p.user_id = titres.user_id and p.partenaire = (select auth.uid())));
create index titres_user_idx on public.titres (user_id);
create index profils_partenaire_idx on public.profils (partenaire);

-- Profil créé automatiquement à l'inscription, avec le prénom donné.
create or replace function public.creer_profil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profils (user_id, prenom) values (new.id, coalesce(new.raw_user_meta_data->>'prenom', ''))
  on conflict (user_id) do nothing;
  return new;
end $$;
create trigger apres_inscription after insert on auth.users for each row execute function public.creer_profil();

-- Lier deux comptes avec le code de partage de l'autre (le code vaut consentement).
create or replace function public.lier_partenaire(code text) returns text
language plpgsql security definer set search_path = '' as $$
declare autre uuid; moi uuid := auth.uid(); nom text;
begin
  if moi is null then raise exception 'non connecté'; end if;
  select user_id, prenom into autre, nom from public.profils where code_partage = upper(trim(code));
  if autre is null or autre = moi then raise exception 'code inconnu'; end if;
  update public.profils set partenaire = autre, maj = now() where user_id = moi;
  update public.profils set partenaire = moi, maj = now() where user_id = autre;
  return nom;
end $$;
create or replace function public.delier_partenaire() returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); autre uuid;
begin
  if moi is null then raise exception 'non connecté'; end if;
  select partenaire into autre from public.profils where user_id = moi;
  update public.profils set partenaire = null, maj = now() where user_id = moi;
  if autre is not null then update public.profils set partenaire = null, maj = now() where user_id = autre and partenaire = moi; end if;
end $$;
revoke all on function public.lier_partenaire(text) from public, anon;
revoke all on function public.delier_partenaire() from public, anon;
grant execute on function public.lier_partenaire(text) to authenticated;
grant execute on function public.delier_partenaire() to authenticated;
revoke all on function public.creer_profil() from public, anon, authenticated;

-- Lecture des secrets du coffre, réservée au serveur (fonctions Edge).
create or replace function public.flair_secret(nom text) returns text
language sql security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = nom limit 1
$$;
revoke all on function public.flair_secret(text) from public, anon, authenticated;
grant execute on function public.flair_secret(text) to service_role;
