-- Lot 2 (B2) : paiement Flair+ prêt mais éteint (Stripe, mode test). Plan : docs/lot2-plan.md §6 ; mode d'emploi :
-- docs/lot2-paiement.md. Additif : aucune table ni fonction existante n'est modifiée. Rien ne s'allume : l'interrupteur
-- flairplus_actif (reglages_app, déjà présent, à false) garde la fonction edge paiement fermée.
-- Tests : supabase/tests/lot2_abonnements.sql (SQL) et supabase/functions/stripe-webhook/signature.test.ts (signature).

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Abonnements : une ligne par compte. Écrite seulement par le webhook Stripe (clé de service, RPC
--    abonnement_appliquer). Le client lit sa propre ligne et rien d'autre ; aucun droit d'écriture client
--    (ni insert, ni update, ni delete, et aucune politique d'écriture : refus par défaut de la RLS).
--    maj = date de l'événement fournisseur appliqué (un événement plus ancien, arrivé en retard, est ignoré).
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.abonnements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  statut text not null check (statut in ('actif', 'essai', 'impaye', 'incomplet', 'annule', 'pause')),
  fournisseur text not null default 'stripe' check (fournisseur in ('stripe', 'apple', 'revenuecat')),
  client_ext text check (char_length(client_ext) <= 255),
  abonnement_ext text check (char_length(abonnement_ext) <= 255),
  fin_periode timestamptz,
  maj timestamptz not null default now()
);
alter table public.abonnements enable row level security;
revoke all on public.abonnements from public, anon, authenticated;
grant select on public.abonnements to authenticated;
drop policy if exists "abonnement lisible par son titulaire" on public.abonnements;
create policy "abonnement lisible par son titulaire" on public.abonnements for select to authenticated
  using (user_id = (select auth.uid()));
create index if not exists abonnements_abonnement_ext_idx on public.abonnements (abonnement_ext);

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Événements Stripe déjà traités (anti-rejeu), clé = id de l'événement (evt_…). RLS sans politique : aucun accès
--    client, écrite seulement par abonnement_appliquer, dans la même transaction que l'abonnement.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists prive.paiements_vus (
  id text primary key check (char_length(id) between 1 and 255),
  recu timestamptz not null default now()
);
alter table prive.paiements_vus enable row level security;
revoke all on prive.paiements_vus from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Flair+ actif : statut actif ou essai, et fin de période à venir. Interne : un client ne doit pas pouvoir
--    demander l'état d'un autre compte (il lit sa propre ligne d'abonnements). Appelée par paiement_droit et, aux
--    lots suivants, par les RPC des fonctions payantes. L'interrupteur flairplus_actif n'y entre pas : il ferme la
--    vente, pas les abonnements déjà payés.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.flairplus_actif(p_uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.abonnements a
    where a.user_id = p_uid and a.statut in ('actif', 'essai') and a.fin_periode > now())
$$;
revoke all on function prive.flairplus_actif(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Écriture par le webhook (clé de service seulement). Rend :
--    'rejeu'   : événement déjà vu, rien n'est écrit (le webhook répond 200 « deja_vu », pour que Stripe cesse de le renvoyer) ;
--    'inconnu' : aucun compte (ni user_id valide, ni abonnement_ext connu), rien n'est écrit ;
--    'ancien'  : événement plus ancien que l'état gardé, ou événement d'inactivité d'un AUTRE abonnement alors que
--                l'actuel est actif (double paiement), rien n'est écrit ;
--    'ok'      : ligne créée ou mise à jour.
--    p_user peut être null : le compte est alors retrouvé par abonnement_ext.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.abonnement_appliquer(p_evenement text, p_user uuid, p_statut text, p_client text,
                                                      p_abonnement text, p_fin timestamptz, p_date timestamptz)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := p_user;
begin
  if p_evenement is null or p_evenement !~ '^evt_[A-Za-z0-9]{1,251}$' then raise exception 'evenement_invalide'; end if;
  if p_abonnement is null or p_date is null then raise exception 'abonnement_invalide'; end if;
  insert into prive.paiements_vus (id) values (p_evenement) on conflict (id) do nothing;
  if not found then return 'rejeu'; end if;
  if uid is null then
    select a.user_id into uid from public.abonnements a where a.abonnement_ext = p_abonnement limit 1;
  end if;
  if uid is null or not exists (select 1 from auth.users u where u.id = uid) then return 'inconnu'; end if;
  insert into public.abonnements as a (user_id, statut, fournisseur, client_ext, abonnement_ext, fin_periode, maj)
  values (uid, p_statut, 'stripe', p_client, p_abonnement, p_fin, p_date)
  on conflict (user_id) do update
    set statut = excluded.statut, fournisseur = excluded.fournisseur,
        client_ext = coalesce(excluded.client_ext, a.client_ext), abonnement_ext = excluded.abonnement_ext,
        fin_periode = excluded.fin_periode, maj = excluded.maj
    where a.maj <= excluded.maj
      and not (a.abonnement_ext is distinct from excluded.abonnement_ext
               and a.statut in ('actif', 'essai') and a.fin_periode > now()
               and excluded.statut not in ('actif', 'essai'));
  if not found then return 'ancien'; end if;
  return 'ok';
end $$;
revoke all on function prive.abonnement_appliquer(text, uuid, text, text, text, timestamptz, timestamptz) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Droit de payer (appelé par la fonction edge paiement avec la clé de service) : compte vérifié, interrupteur
--    flairplus_actif allumé, pas déjà abonné. Rend { refus, client_ext } ; refus = null si le paiement peut commencer.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.paiement_droit(p_uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'refus', case
      when not prive.verifie(p_uid) then 'non_verifie'
      when not coalesce((select r.valeur from public.reglages_app r where r.cle = 'flairplus_actif'), false) then 'flairplus_eteint'
      when prive.flairplus_actif(p_uid) then 'deja_abonne'
    end,
    'client_ext', (select a.client_ext from public.abonnements a where a.user_id = p_uid and a.fournisseur = 'stripe'))
$$;
revoke all on function prive.paiement_droit(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 6. Relais publics « security invoker » (le schéma prive n'est pas exposé par l'API), réservés à la clé de service.
-- ---------------------------------------------------------------------------------------------------------------
grant usage on schema prive to service_role;
grant execute on function prive.abonnement_appliquer(text, uuid, text, text, text, timestamptz, timestamptz) to service_role;
grant execute on function prive.paiement_droit(uuid) to service_role;

create or replace function public.abonnement_appliquer(p_evenement text, p_user uuid, p_statut text, p_client text,
                                                       p_abonnement text, p_fin timestamptz, p_date timestamptz)
returns text
language sql volatile security invoker set search_path = '' as $$
  select prive.abonnement_appliquer(p_evenement, p_user, p_statut, p_client, p_abonnement, p_fin, p_date)
$$;
create or replace function public.paiement_droit(p_uid uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$ select prive.paiement_droit(p_uid) $$;
revoke all on function public.abonnement_appliquer(text, uuid, text, text, text, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.paiement_droit(uuid) from public, anon, authenticated;
grant execute on function public.abonnement_appliquer(text, uuid, text, text, text, timestamptz, timestamptz) to service_role;
grant execute on function public.paiement_droit(uuid) to service_role;
