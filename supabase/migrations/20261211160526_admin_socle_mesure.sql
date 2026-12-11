-- Lot 0, socle de l'espace administrateur et de la mesure (contrat : docs/contrat-admin.md).
-- Additif uniquement : aucune table ni fonction existante n'est modifiée.

-- Population des statistiques : vraies personnes (ni @example.com, ni admin, ni anonyme).
create or replace function public.population_reelle() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u
  where coalesce(u.is_anonymous, false) = false
    and lower(coalesce(u.email, '')) not like '%@example.com'
    and not exists (select 1 from public.admins a where a.user_id = u.id)
$$;
revoke all on function public.population_reelle() from public, anon, authenticated;

-- Garde des RPC admin : admin_requis si l'appelant n'est pas admin, mfa_requise si son jeton n'est pas aal2.
create or replace function public.exiger_admin_fort() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    raise exception 'admin_requis' using errcode = '42501';
  end if;
  if coalesce(auth.jwt()->>'aal', '') <> 'aal2' then
    raise exception 'mfa_requise' using errcode = '42501';
  end if;
end $$;
revoke all on function public.exiger_admin_fort() from public, anon, authenticated;

-- Format commun des indicateurs { v, n, unite, fiable }.
create or replace function public.flair_part(a numeric, b numeric) returns numeric
language sql immutable set search_path = '' as $$ select case when b > 0 then round(a / b, 4) end $$;
create or replace function public.flair_ind(v numeric, n bigint, unite text, seuil int) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('v', v, 'n', coalesce(n, 0), 'unite', unite, 'fiable', v is not null and coalesce(n, 0) >= seuil)
$$;
create or replace function public.flair_indispo(unite text, raison text) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('v', null, 'n', 0, 'unite', unite, 'fiable', false, 'indispo', raison)
$$;
revoke all on function public.flair_part(numeric, numeric) from public, anon, authenticated;
revoke all on function public.flair_ind(numeric, bigint, text, int) from public, anon, authenticated;
revoke all on function public.flair_indispo(text, text) from public, anon, authenticated;

-- Mesure d'audience : on n'y écrit que par la RPC evenement, on n'y lit que par les RPC admin.
create table public.evenements (
  id bigserial primary key,
  user_id uuid references auth.users(id) on delete cascade,
  appareil text,
  nom text not null,
  props jsonb not null default '{}'::jsonb,
  source text,
  cree timestamptz not null default now()
);
alter table public.evenements enable row level security;
revoke all on public.evenements from anon, authenticated;
revoke all on sequence public.evenements_id_seq from anon, authenticated;
create index evenements_cree_idx on public.evenements (cree);
create index evenements_nom_cree_idx on public.evenements (nom, cree);
create index evenements_user_cree_idx on public.evenements (user_id, cree);
create index evenements_appareil_cree_idx on public.evenements (appareil, cree);

create or replace function public.evenement(p_nom text, p_props jsonb default '{}'::jsonb, p_source text default null, p_appareil text default null)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  moi uuid := auth.uid();
  props jsonb := coalesce(p_props, '{}'::jsonb);
begin
  -- Liste blanche (contrat, section Mesure), réservés compris. Tout autre nom est ignoré sans erreur.
  if p_nom is null or not (p_nom = any (array[
      'visite', 'demo_debut', 'demo_resultats', 'inscription_ouverte', 'inscription', 'connexion', 'questionnaire_fini',
      'note', 'fiche_ouverte', 'envie', 'partenaire_lie', 'avis_envoye', 'installation',
      'deja_vu', 'bande_annonce', 'je_regarde', 'carte_partagee', 'invitation_envoyee', 'ami_ajoute', 'pub_consentement',
      'pub_affichee', 'flairplus_page', 'flairplus_essai', 'achat', 'desabonnement', 'import_historique', 'serie_notee'])) then
    return;
  end if;
  -- Tailles : propriétés (objet JSON) de 2 000 octets au plus, source et appareil de 64 caractères au plus.
  if jsonb_typeof(props) <> 'object' or octet_length(props::text) > 2000
     or char_length(coalesce(p_source, '')) > 64 or char_length(coalesce(p_appareil, '')) > 64 then
    return;
  end if;
  -- Débit : 600 événements par heure et par appareil, et par personne connectée. Au-delà, ignorés.
  if p_appareil is not null and (select count(*) from (select 1 from public.evenements e
        where e.appareil = p_appareil and e.cree > now() - interval '1 hour' limit 600) x) >= 600 then
    return;
  end if;
  if moi is not null and (select count(*) from (select 1 from public.evenements e
        where e.user_id = moi and e.cree > now() - interval '1 hour' limit 600) x) >= 600 then
    return;
  end if;
  if moi is null and p_appareil is null and (select count(*) from (select 1 from public.evenements e
        where e.user_id is null and e.appareil is null and e.cree > now() - interval '1 hour' limit 600) x) >= 600 then
    return;
  end if;
  insert into public.evenements (user_id, appareil, nom, props, source)
  values (moi, nullif(p_appareil, ''), p_nom, props, nullif(p_source, ''));
end $$;
revoke all on function public.evenement(text, jsonb, text, text) from public;
grant execute on function public.evenement(text, jsonb, text, text) to anon, authenticated;

-- Interrupteurs : lisibles par tous, jamais écrits directement (seulement par admin_set_reglage).
create table public.reglages_app (
  cle text primary key,
  valeur boolean not null,
  maj timestamptz not null default now(),
  maj_par uuid references auth.users(id) on delete set null
);
alter table public.reglages_app enable row level security;
revoke all on public.reglages_app from anon, authenticated;
grant select on public.reglages_app to anon, authenticated;
create policy "réglages lisibles par tous" on public.reglages_app for select to anon, authenticated using (true);
insert into public.reglages_app (cle, valeur) values
  ('pub_active', false), ('flairplus_actif', false), ('affiliation_active', false), ('offre_100_premiers', true)
on conflict (cle) do nothing;

-- Journal des actions admin : écrit par admin_set_reglage et la fonction edge compte, lu par admin_reglages.
create table public.journal_admin (
  id bigserial primary key,
  admin uuid references auth.users(id) on delete set null,
  action text not null,
  cible text,
  details jsonb not null default '{}'::jsonb,
  cree timestamptz not null default now()
);
alter table public.journal_admin enable row level security;
revoke all on public.journal_admin from anon, authenticated;
revoke all on sequence public.journal_admin_id_seq from anon, authenticated;
create index journal_admin_cree_idx on public.journal_admin (cree desc);
create index journal_admin_admin_idx on public.journal_admin (admin);
create index reglages_app_maj_par_idx on public.reglages_app (maj_par);

create or replace function public.admin_set_reglage(p_cle text, p_valeur boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare avant boolean; r public.reglages_app;
begin
  perform public.exiger_admin_fort();
  if p_valeur is null then raise exception 'valeur_requise'; end if;
  select valeur into avant from public.reglages_app where cle = p_cle for update;
  if not found then raise exception 'reglage_inconnu'; end if;
  update public.reglages_app set valeur = p_valeur, maj = now(), maj_par = auth.uid() where cle = p_cle returning * into r;
  insert into public.journal_admin (admin, action, cible, details)
  values (auth.uid(), 'reglage', p_cle, jsonb_build_object('avant', avant, 'apres', p_valeur));
  return jsonb_build_object('cle', r.cle, 'valeur', r.valeur, 'maj', r.maj);
end $$;
revoke all on function public.admin_set_reglage(text, boolean) from public, anon;
grant execute on function public.admin_set_reglage(text, boolean) to authenticated;

-- Titres dont l'ADN (13 traits) a été étiqueté à la main du catalogue : origine 'claude' (js/catalog.js) ou 'main' (js/seed.js, js/library.js).
create table public.adn_etiquete (
  id text primary key,
  origine text not null check (origine in ('claude', 'main'))
);
alter table public.adn_etiquete enable row level security;
revoke all on public.adn_etiquete from anon, authenticated;
