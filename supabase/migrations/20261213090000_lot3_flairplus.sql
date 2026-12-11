-- Lot 3 (B3) : conditions bloquantes de Flair+ levées côté serveur. Mode d'emploi : docs/lot3-serveur.md.
-- 1. Délai de grâce : un impayé garde Flair+ 7 jours à compter du passage en impayé (le temps des nouvelles tentatives
--    de Stripe). La date du passage est gardée dans abonnements.impaye_depuis : maj bouge à chaque événement, et Stripe
--    en envoie d'autres pendant l'impayé (past_due puis unpaid, tous deux « impaye »), ce qui aurait prolongé la grâce.
-- 2. public.mon_flairplus() : l'état Flair+ de l'appelant seulement { actif, statut, fin_periode, essai_possible }.
-- 3. Essai de 7 jours : prive.essai_possible (compte vérifié, jamais abonné, au moins 30 notes), rendu aussi par
--    paiement_droit pour la fonction edge paiement.
-- 4. Interrupteur sponsorise_actif (carte sponsorisée), éteint.
-- Redéfinies (mêmes noms, signatures et droits) : prive.flairplus_actif, prive.abonnement_appliquer, prive.paiement_droit.
-- Tests : supabase/tests/lot3_flairplus.sql.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Date du passage en impayé : posée par abonnement_appliquer au premier événement « impaye » d'un abonnement,
--    gardée tant qu'il reste impayé, effacée dès qu'il change de statut. Lignes déjà impayées : maj (meilleure valeur connue).
-- ---------------------------------------------------------------------------------------------------------------
alter table public.abonnements add column if not exists impaye_depuis timestamptz;
update public.abonnements set impaye_depuis = maj where statut = 'impaye' and impaye_depuis is null;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Flair+ actif : actif ou essai avec une fin de période à venir, ou impayé depuis moins de 7 jours.
--    Toujours interne (aucun droit client) : le client passe par mon_flairplus, limité à lui-même.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.flairplus_actif(p_uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.abonnements a
    where a.user_id = p_uid
      and ((a.statut in ('actif', 'essai') and a.fin_periode > now())
           or (a.statut = 'impaye' and coalesce(a.impaye_depuis, a.maj) > now() - interval '7 days')))
$$;
revoke all on function prive.flairplus_actif(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Écriture par le webhook : inchangée (mêmes réponses rejeu, inconnu, ancien, ok), plus impaye_depuis.
--    Dans le « do update », a.* désigne la ligne avant l'écriture.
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
  insert into public.abonnements as a (user_id, statut, fournisseur, client_ext, abonnement_ext, fin_periode, maj, impaye_depuis)
  values (uid, p_statut, 'stripe', p_client, p_abonnement, p_fin, p_date, case when p_statut = 'impaye' then p_date end)
  on conflict (user_id) do update
    set statut = excluded.statut, fournisseur = excluded.fournisseur,
        client_ext = coalesce(excluded.client_ext, a.client_ext), abonnement_ext = excluded.abonnement_ext,
        fin_periode = excluded.fin_periode, maj = excluded.maj,
        impaye_depuis = case
          when excluded.statut <> 'impaye' then null
          when a.statut = 'impaye' and a.abonnement_ext is not distinct from excluded.abonnement_ext
            then coalesce(a.impaye_depuis, a.maj)
          else excluded.maj
        end
    where a.maj <= excluded.maj
      and not (a.abonnement_ext is distinct from excluded.abonnement_ext
               and a.statut in ('actif', 'essai') and a.fin_periode > now()
               and excluded.statut not in ('actif', 'essai'));
  if not found then return 'ancien'; end if;
  return 'ok';
end $$;
revoke all on function prive.abonnement_appliquer(text, uuid, text, text, text, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function prive.abonnement_appliquer(text, uuid, text, text, text, timestamptz, timestamptz) to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Essai de 7 jours possible : compte vérifié, jamais abonné (aucune ligne d'abonnement, quel qu'en soit le statut
--    ou le fournisseur), au moins 30 notes. Une note : même définition que public.flair_titres().note (statut vu ou
--    abandon, avec une note de 1 à 10 ou 1 à 4 étoiles), écrite ici sur les seuls titres du compte (index titres_user_idx)
--    au lieu de parcourir les titres de tout le monde. Interne : aucun droit client.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.essai_possible(p_uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select prive.verifie(p_uid)
     and not exists (select 1 from public.abonnements a where a.user_id = p_uid)
     and (select count(*) from (
            select 1 from public.titres t
            where t.user_id = p_uid
              and t.doc->>'statut' in ('vu', 'abandon')
              and (t.doc->>'etoiles' in ('1', '2', '3', '4')
                   or case when jsonb_typeof(t.doc->'note') in ('number', 'string') and (t.doc->>'note') ~ '^[0-9]+(\.[0-9]+)?$'
                           then (t.doc->>'note')::numeric between 1 and 10 else false end)
            limit 30) n) >= 30
$$;
revoke all on function prive.essai_possible(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Droit de payer : inchangé, plus essai_possible (la fonction edge paiement n'accorde l'essai que s'il est vrai).
--    Un impayé encore dans sa grâce reçoit « deja_abonne » : il règle son paiement par le portail, pas par un 2e abonnement.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.paiement_droit(p_uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'refus', case
      when not prive.verifie(p_uid) then 'non_verifie'
      when not coalesce((select r.valeur from public.reglages_app r where r.cle = 'flairplus_actif'), false) then 'flairplus_eteint'
      when prive.flairplus_actif(p_uid) then 'deja_abonne'
    end,
    'client_ext', (select a.client_ext from public.abonnements a where a.user_id = p_uid and a.fournisseur = 'stripe'),
    'essai_possible', prive.essai_possible(p_uid))
$$;
revoke all on function prive.paiement_droit(uuid) from public, anon, authenticated;
grant execute on function prive.paiement_droit(uuid) to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 6. État Flair+ de l'appelant (sans paramètre : on ne peut demander que le sien). Rend
--    { actif, statut, fin_periode, essai_possible } ; statut et fin_periode sont null sans abonnement.
--    actif tient compte de la grâce de l'impayé. Sans session : erreur non_connecte. Refusée à anon.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.mon_flairplus() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := auth.uid(); a public.abonnements;
begin
  if moi is null then raise exception 'non_connecte' using errcode = '42501'; end if;
  select * into a from public.abonnements x where x.user_id = moi;
  return jsonb_build_object(
    'actif', prive.flairplus_actif(moi),
    'statut', a.statut,
    'fin_periode', a.fin_periode,
    'essai_possible', prive.essai_possible(moi));
end $$;
revoke all on function prive.mon_flairplus() from public, anon, authenticated;
grant execute on function prive.mon_flairplus() to authenticated;

create or replace function public.mon_flairplus() returns jsonb
language sql stable security invoker set search_path = '' as $$ select prive.mon_flairplus() $$;
revoke all on function public.mon_flairplus() from public, anon, authenticated;
grant execute on function public.mon_flairplus() to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 7. Interrupteur de la carte sponsorisée (lot 3), éteint. Allumé par Aubin dans l'onglet Réglages de l'espace admin.
-- ---------------------------------------------------------------------------------------------------------------
insert into public.reglages_app (cle, valeur) values ('sponsorise_actif', false)
on conflict (cle) do nothing;
