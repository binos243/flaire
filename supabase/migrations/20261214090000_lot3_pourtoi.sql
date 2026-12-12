-- Lot 3 (B1) : serveur de Pour toi, du Profil, de la pub volontaire et de la carte sponsorisée.
-- Plan : docs/lot3-plan.md §1 et §3 ; parcours : docs/lot3-parcours.md (B, C, D, E et §3). Tests :
-- supabase/tests/lot3_pourtoi.sql et lot3_recommandes.sql ; Node : supabase/functions/stripe-webhook/simuler.test.ts.
-- 1. Mesure : prive.evenement reprise de la migration 20261212090000, avec les noms et propriétés du lot 3.
--    flairplus_essai, achat et desabonnement ne sont plus acceptés d'un client : seul le serveur les écrit (2).
-- 2. prive.abonnement_appliquer (reprise de 20261213090000) écrit flairplus_essai, achat et desabonnement.
-- 3. Carte sponsorisée : table prive.sponsorises (aucun accès client), public.sponsorises_en_cours() (vide si
--    l'interrupteur sponsorise_actif est éteint, et pour un abonné ou un compte débloqué), saisie et totaux dans l'admin.
-- 4. Pub volontaire : table prive.deblocages et public.pub_debloquer() (24 h, une fois par 24 h, refusé à un abonné ou
--    à un compte en essai). La fin est rendue par mon_flairplus().debloque_jusqua, HORS de prive.flairplus_actif :
--    paiement_droit ne voit pas le déblocage et laisse acheter.
-- 5. public.deception_fiable() : un booléen, l'indicateur « deception » de admin_moteur est-il fiable ?
-- 6. Contrôles (public.flair_controle) : je_regarde_sans_prev, sponsorise_sous_7, sponsorise_abonne, et
--    ecart_abonnements calculé (il était indisponible).
-- 7. Indicateurs : public.admin_pourtoi() (nouvelle) ; admin_revenus().essais_payants calculé.
-- Redéfinies (mêmes noms, signatures et droits) : prive.evenement, prive.abonnement_appliquer, prive.mon_flairplus,
-- public.flair_controle, prive.admin_revenus. Le reste est nouveau.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Mesure. Seuls changements par rapport à la migration 20261212090000 :
--    - noms ajoutés : carrousel, pas_pour_moi, filtre, voir_plus, tri_choix, question_lendemain, profil_vu,
--      achat_ouvert, gerer_abonnement, pub_recompense, sponsorise (tous exigent une session, anonyme comprise) ;
--    - noms retirés : flairplus_essai, achat, desabonnement (écrits par abonnement_appliquer, jamais par un client,
--      sinon un client forgerait des essais ou des ventes) ;
--    - propriétés ajoutées : zone, rang, a_deux, vues, vus, quoi, etat, depuis, fonction, formule, campagne, m.
--    Vocabulaire attendu des clients (indicateurs et contrôles plus bas) :
--      deja_vu.zone = 'carrousel' pour un Déjà vu donné dans le carrousel ; carrousel.vues = cartes affichées ;
--      pub_recompense.action in (proposee, commencee, accordee, interrompue, indisponible) ;
--      sponsorise.action in (vue, je_regarde, pas_pour_moi, pourquoi), avec campagne (id) et m (note prévue).
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.evenement(p_nom text, p_props jsonb default '{}'::jsonb, p_source text default null, p_appareil text default null)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  moi uuid := auth.uid();
  app text := nullif(btrim(coalesce(p_appareil, '')), '');
  src text := nullif(btrim(coalesce(p_source, '')), '');
  props jsonb;
begin
  if p_nom is null or not (p_nom = any (array[
      'visite', 'demo_debut', 'demo_resultats', 'inscription_ouverte', 'inscription', 'connexion', 'questionnaire_fini',
      'note', 'fiche_ouverte', 'envie', 'partenaire_lie', 'avis_envoye', 'installation',
      'deja_vu', 'bande_annonce', 'je_regarde', 'carte_partagee', 'invitation_envoyee', 'ami_ajoute', 'pub_consentement',
      'pub_affichee', 'flairplus_page', 'import_historique', 'serie_notee',
      'explication_ouverte',
      'compte_anonyme', 'coup_de_coeur', 'recherche', 'reponse_accueil', 'ouvrir_navigateur', 'reprise',
      'email_verifie', 'bandeau_verification', 'visite_guidee',
      'carrousel', 'pas_pour_moi', 'filtre', 'voir_plus', 'tri_choix', 'question_lendemain', 'profil_vu',
      'achat_ouvert', 'gerer_abonnement', 'pub_recompense', 'sponsorise'])) then
    return;
  end if;
  if app is not null and app !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return;
  end if;
  if src is not null and src !~ '^[a-z0-9_-]{1,40}$' then
    return;
  end if;
  if p_props is null or jsonb_typeof(p_props) <> 'object' or octet_length(p_props::text) > 512 then
    return;
  end if;
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into props
  from jsonb_each(p_props) as x(k, v)
  where k = any (array['ref', 'installee', 'n_coups', 'methode', 'origine', 'etoiles', 'recommande', 'sur', 'note',
                       'ecran', 'choix', 'langue', 'n', 'source_chiffre', 'notes', 'deja_vu', 'pas_vu', 'envie',
                       'titre_lien', 'integre', 'lien', 'n_resultats', 'bloc', 'duree_s', 'meme_navigateur', 'etape', 'action',
                       'zone', 'rang', 'a_deux', 'vues', 'vus', 'quoi', 'etat', 'depuis', 'fonction', 'formule', 'campagne', 'm'])
    and (jsonb_typeof(v) in ('number', 'boolean') or (jsonb_typeof(v) = 'string' and char_length(v #>> '{}') <= 40));

  if moi is null then
    -- Visiteur sans compte : événements d'avant inscription seulement, appareil obligatoire, plafonds.
    if app is null or not (p_nom = any (array['visite', 'demo_debut', 'demo_resultats', 'inscription_ouverte', 'installation',
        'fiche_ouverte', 'bande_annonce', 'pub_consentement', 'pub_affichee', 'flairplus_page', 'explication_ouverte',
        'coup_de_coeur', 'recherche', 'reponse_accueil', 'ouvrir_navigateur', 'reprise'])) then
      return;
    end if;
    if (select count(*) from (select 1 from public.evenements e
          where e.user_id is null and e.cree > now() - interval '1 hour' limit 5000) x) >= 5000 then
      return;
    end if;
  elsif (select count(*) from (select 1 from public.evenements e
           where e.user_id = moi and e.cree > now() - interval '1 hour' limit 600) x) >= 600 then
    return;
  end if;
  -- Compte encore anonyme : il ne peut pas se déclarer inscrit ni vérifié.
  if moi is not null and p_nom in ('inscription', 'email_verifie')
     and exists (select 1 from auth.users u where u.id = moi and coalesce(u.is_anonymous, false)) then
    return;
  end if;
  if app is not null and (select count(*) from (select 1 from public.evenements e
        where e.appareil = app and e.cree > now() - interval '1 hour' limit 600) x) >= 600 then
    return;
  end if;
  insert into public.evenements (user_id, appareil, nom, props, source) values (moi, app, p_nom, props, src);
end $$;
revoke all on function prive.evenement(text, jsonb, text, text) from public;
grant execute on function prive.evenement(text, jsonb, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Écriture par le webhook : inchangée (rejeu, inconnu, ancien, ok ; impaye_depuis), plus un événement de mesure
--    quand l'écriture réussit ('ok'), daté de l'événement Stripe, props { avant, apres_essai } : avant = statut
--    précédent (null sans ligne) ; apres_essai = le dernier événement serveur du compte est flairplus_essai (essai
--    ni payé ni terminé) :
--      flairplus_essai : passage à « essai » (premier abonnement, autre statut ou autre abonnement avant) ;
--      achat           : passage à « actif » depuis rien, essai, incomplet ou annulé, ou sur un autre abonnement ;
--                        depuis impayé ou pause seulement après un essai (essai, 1er prélèvement refusé, puis payé) :
--                        sinon c'est une reprise, pas un achat. apres_essai vrai = essai devenu payant ;
--      desabonnement   : passage à « annule » depuis actif, essai, impayé ou pause (fin effective : l'annonce
--                        cancel_at_period_end garde le statut actif, et l'écriture ne la reçoit pas).
--                        apres_essai vrai = essai terminé sans paiement.
--    Rien n'est écrit pour un rejeu, un compte inconnu ou un événement ancien.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.abonnement_appliquer(p_evenement text, p_user uuid, p_statut text, p_client text,
                                                      p_abonnement text, p_fin timestamptz, p_date timestamptz)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := p_user; avant text; avant_abo text; premier boolean; apres_essai boolean; nom text;
begin
  if p_evenement is null or p_evenement !~ '^evt_[A-Za-z0-9]{1,251}$' then raise exception 'evenement_invalide'; end if;
  if p_abonnement is null or p_date is null then raise exception 'abonnement_invalide'; end if;
  insert into prive.paiements_vus (id) values (p_evenement) on conflict (id) do nothing;
  if not found then return 'rejeu'; end if;
  if uid is null then
    select a.user_id into uid from public.abonnements a where a.abonnement_ext = p_abonnement limit 1;
  end if;
  if uid is null or not exists (select 1 from auth.users u where u.id = uid) then return 'inconnu'; end if;
  select a.statut, a.abonnement_ext into avant, avant_abo from public.abonnements a where a.user_id = uid for update;
  premier := not found;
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
  select x.nom = 'flairplus_essai' into apres_essai from public.evenements x
  where x.user_id = uid and x.nom in ('flairplus_essai', 'achat', 'desabonnement')
  order by x.cree desc, x.id desc limit 1;
  apres_essai := coalesce(apres_essai, false);
  nom := case
    when p_statut = 'essai' and (premier or avant <> 'essai' or avant_abo is distinct from p_abonnement) then 'flairplus_essai'
    when p_statut = 'actif' and (premier or avant_abo is distinct from p_abonnement or avant in ('essai', 'incomplet', 'annule')
                                 or (avant in ('impaye', 'pause') and apres_essai)) then 'achat'
    when p_statut = 'annule' and not premier and avant in ('actif', 'essai', 'impaye', 'pause') then 'desabonnement'
  end;
  if nom is not null then
    insert into public.evenements (user_id, nom, props, cree)
    values (uid, nom, jsonb_build_object('avant', avant, 'apres_essai', apres_essai), p_date);
  end if;
  return 'ok';
end $$;
revoke all on function prive.abonnement_appliquer(text, uuid, text, text, text, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function prive.abonnement_appliquer(text, uuid, text, text, text, timestamptz, timestamptz) to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Carte sponsorisée. Une campagne = un titre TMDB, un annonceur, des dates (jours de Paris, bornes comprises).
--    Aucun accès client à la table (RLS sans politique, aucun droit) : le client lit sponsorises_en_cours(),
--    l'admin écrit par admin_sponsorise_ecrire() et lit par admin_sponsorises().
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists prive.sponsorises (
  id bigint generated always as identity primary key,
  annonceur text not null check (char_length(btrim(annonceur)) between 1 and 60),
  titre text not null check (char_length(btrim(titre)) between 1 and 120),
  media text not null check (media in ('movie', 'tv')),
  tmdb_id integer not null check (tmdb_id > 0),
  debut date not null,
  fin date not null,
  active boolean not null default true,
  cree timestamptz not null default now(),
  maj timestamptz not null default now(),
  maj_par uuid references auth.users(id) on delete set null,
  constraint sponsorises_dates check (fin >= debut and fin <= debut + 366)
);
alter table prive.sponsorises enable row level security;
revoke all on prive.sponsorises from public, anon, authenticated;
revoke all on sequence prive.sponsorises_id_seq from public, anon, authenticated;
create index if not exists sponsorises_dates_idx on prive.sponsorises (debut, fin);
create index if not exists sponsorises_maj_par_idx on prive.sponsorises (maj_par);

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Pub volontaire : un déblocage = 24 h de Flair+, enregistré au signal de récompense de la régie. Aucun accès
--    client à la table. Lu par mon_flairplus (debloque_jusqua), sponsorises_en_cours et les contrôles.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists prive.deblocages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  debut timestamptz not null default now(),
  fin timestamptz not null,
  constraint deblocages_duree check (fin > debut)
);
alter table prive.deblocages enable row level security;
revoke all on prive.deblocages from public, anon, authenticated;
revoke all on sequence prive.deblocages_id_seq from public, anon, authenticated;
create index if not exists deblocages_user_debut_idx on prive.deblocages (user_id, debut desc);

-- Rend { refus, debloque_jusqua }. refus = null si le déblocage est accordé ; sinon :
--   compte_requis (compte anonyme), pub_eteinte (pub_active ou flairplus_actif éteint), deja_abonne (abonné, essai,
--   impayé dans sa grâce), deja_debloque (un déblocage a commencé il y a moins de 24 h ; debloque_jusqua = sa fin si
--   elle est à venir). Un verrou par compte empêche deux déblocages simultanés. Sans session : erreur non_connecte.
create or replace function prive.pub_debloquer() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); dernier prive.deblocages; f timestamptz;
begin
  if moi is null then raise exception 'non_connecte' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('flair.deblocage.' || moi::text, 0));
  if not exists (select 1 from auth.users u where u.id = moi and not coalesce(u.is_anonymous, false)) then
    return jsonb_build_object('refus', 'compte_requis', 'debloque_jusqua', null);
  end if;
  if not coalesce((select r.valeur from public.reglages_app r where r.cle = 'pub_active'), false)
     or not coalesce((select r.valeur from public.reglages_app r where r.cle = 'flairplus_actif'), false) then
    return jsonb_build_object('refus', 'pub_eteinte', 'debloque_jusqua', null);
  end if;
  if prive.flairplus_actif(moi) then
    return jsonb_build_object('refus', 'deja_abonne', 'debloque_jusqua', null);
  end if;
  select * into dernier from prive.deblocages d where d.user_id = moi order by d.debut desc limit 1;
  if found and dernier.debut > now() - interval '24 hours' then
    return jsonb_build_object('refus', 'deja_debloque',
                              'debloque_jusqua', case when dernier.fin > now() then dernier.fin end);
  end if;
  insert into prive.deblocages (user_id, debut, fin) values (moi, now(), now() + interval '24 hours') returning fin into f;
  return jsonb_build_object('refus', null, 'debloque_jusqua', f);
end $$;
revoke all on function prive.pub_debloquer() from public, anon, authenticated;
grant execute on function prive.pub_debloquer() to authenticated;
create or replace function public.pub_debloquer() returns jsonb
language sql volatile security invoker set search_path = '' as $$ select prive.pub_debloquer() $$;
revoke all on function public.pub_debloquer() from public, anon, authenticated;
grant execute on function public.pub_debloquer() to authenticated;

-- État Flair+ de l'appelant : inchangé (actif, statut, fin_periode, essai_possible), plus debloque_jusqua = fin du
-- déblocage en cours (null sinon). actif reste prive.flairplus_actif : un déblocage ne le rend pas vrai.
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
    'essai_possible', prive.essai_possible(moi),
    'debloque_jusqua', (select max(d.fin) from prive.deblocages d where d.user_id = moi and d.fin > now()));
end $$;
revoke all on function prive.mon_flairplus() from public, anon, authenticated;
grant execute on function prive.mon_flairplus() to authenticated;
revoke all on function public.mon_flairplus() from public, anon, authenticated;
grant execute on function public.mon_flairplus() to authenticated;

-- Campagnes du jour (heure de Paris) pour l'appelant : [{ campagne, annonceur, titre, media, tmdb_id, fin }], 20 au plus.
-- Vide si sponsorise_actif est éteint, si l'appelant a Flair+ (abonné, essai, impayé dans sa grâce) ou un déblocage
-- en cours. Le reste des conditions (note prévue de 7 ou plus, consentement, ADN étiqueté, 3 vues au plus, jamais au
-- rang 1) se vérifie sur l'appareil (sponsoriseEligible). Sans session : erreur non_connecte ; refusée à anon.
create or replace function prive.sponsorises_en_cours() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := auth.uid(); jour date := (now() at time zone 'Europe/Paris')::date;
begin
  if moi is null then raise exception 'non_connecte' using errcode = '42501'; end if;
  if not coalesce((select r.valeur from public.reglages_app r where r.cle = 'sponsorise_actif'), false)
     or prive.flairplus_actif(moi)
     or exists (select 1 from prive.deblocages d where d.user_id = moi and d.fin > now()) then
    return '[]'::jsonb;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('campagne', s.id, 'annonceur', s.annonceur, 'titre', s.titre,
                                                       'media', s.media, 'tmdb_id', s.tmdb_id, 'fin', s.fin) order by s.id)
                   from (select * from prive.sponsorises x where x.active and jour between x.debut and x.fin
                         order by x.id limit 20) s), '[]'::jsonb);
end $$;
revoke all on function prive.sponsorises_en_cours() from public, anon, authenticated;
grant execute on function prive.sponsorises_en_cours() to authenticated;
create or replace function public.sponsorises_en_cours() returns jsonb
language sql stable security invoker set search_path = '' as $$ select prive.sponsorises_en_cours() $$;
revoke all on function public.sponsorises_en_cours() from public, anon, authenticated;
grant execute on function public.sponsorises_en_cours() to authenticated;

-- Admin : créer (p_id null) ou modifier une campagne ; p_active = false l'arrête. Écrit au journal. Erreurs :
-- sponsorise_invalide (champ manquant ou hors bornes), sponsorise_inconnu (p_id introuvable).
create or replace function prive.admin_sponsorise_ecrire(p_id bigint, p_annonceur text, p_titre text, p_media text,
                                                         p_tmdb_id integer, p_debut date, p_fin date,
                                                         p_active boolean default true) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s prive.sponsorises;
begin
  perform public.exiger_admin_fort();
  if char_length(btrim(coalesce(p_annonceur, ''))) not between 1 and 60
     or char_length(btrim(coalesce(p_titre, ''))) not between 1 and 120
     or coalesce(p_media, '') not in ('movie', 'tv') or coalesce(p_tmdb_id, 0) <= 0
     or p_debut is null or p_fin is null or p_fin < p_debut or p_fin > p_debut + 366 or p_active is null then
    raise exception 'sponsorise_invalide';
  end if;
  if p_id is null then
    insert into prive.sponsorises (annonceur, titre, media, tmdb_id, debut, fin, active, maj_par)
    values (btrim(p_annonceur), btrim(p_titre), p_media, p_tmdb_id, p_debut, p_fin, p_active, auth.uid())
    returning * into s;
  else
    update prive.sponsorises x
    set annonceur = btrim(p_annonceur), titre = btrim(p_titre), media = p_media, tmdb_id = p_tmdb_id,
        debut = p_debut, fin = p_fin, active = p_active, maj = now(), maj_par = auth.uid()
    where x.id = p_id
    returning * into s;
    if not found then raise exception 'sponsorise_inconnu'; end if;
  end if;
  insert into public.journal_admin (admin, action, cible, details)
  values (auth.uid(), 'sponsorise', s.id::text,
          jsonb_build_object('annonceur', s.annonceur, 'titre', s.titre, 'debut', s.debut, 'fin', s.fin, 'active', s.active));
  return jsonb_build_object('id', s.id, 'annonceur', s.annonceur, 'titre', s.titre, 'media', s.media, 'tmdb_id', s.tmdb_id,
                            'debut', s.debut, 'fin', s.fin, 'active', s.active);
end $$;
revoke all on function prive.admin_sponsorise_ecrire(bigint, text, text, text, integer, date, date, boolean) from public, anon, authenticated;
grant execute on function prive.admin_sponsorise_ecrire(bigint, text, text, text, integer, date, date, boolean) to authenticated;
create or replace function public.admin_sponsorise_ecrire(p_id bigint, p_annonceur text, p_titre text, p_media text,
                                                          p_tmdb_id integer, p_debut date, p_fin date,
                                                          p_active boolean default true) returns jsonb
language sql volatile security invoker set search_path = '' as $$
  select prive.admin_sponsorise_ecrire(p_id, p_annonceur, p_titre, p_media, p_tmdb_id, p_debut, p_fin, p_active)
$$;
revoke all on function public.admin_sponsorise_ecrire(bigint, text, text, text, integer, date, date, boolean) from public, anon, authenticated;
grant execute on function public.admin_sponsorise_ecrire(bigint, text, text, text, integer, date, date, boolean) to authenticated;

-- Admin : campagnes, de la plus récente à la plus ancienne, avec leurs totaux (événements « sponsorise » des vraies
-- personnes, source test exclue) : { personnes, vues, je_regarde, refus }, null tant que moins de 20 personnes
-- l'ont vue (ce qu'on pourra montrer à l'annonceur).
create or replace function prive.admin_sponsorises() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb; jour date := (now() at time zone 'Europe/Paris')::date;
begin
  perform public.exiger_admin_fort();
  with pop as (select public.population_reelle() as id),
  ev as (select e.props->>'campagne' as campagne, e.props->>'action' as action, e.user_id
         from public.evenements e
         where e.nom = 'sponsorise' and e.user_id in (select id from pop) and coalesce(e.source, '') <> 'test'),
  tot as (select ev.campagne, count(distinct ev.user_id) as personnes,
            count(*) filter (where ev.action = 'vue') as vues,
            count(*) filter (where ev.action = 'je_regarde') as je_regarde,
            count(*) filter (where ev.action = 'pas_pour_moi') as refus
          from ev group by ev.campagne)
  select jsonb_build_object(
    'campagnes', coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'annonceur', s.annonceur, 'titre', s.titre, 'media', s.media, 'tmdb_id', s.tmdb_id,
        'debut', s.debut, 'fin', s.fin, 'active', s.active, 'en_cours', s.active and jour between s.debut and s.fin,
        'totaux', case when coalesce(t.personnes, 0) >= 20 then
                    jsonb_build_object('personnes', t.personnes, 'vues', t.vues, 'je_regarde', t.je_regarde, 'refus', t.refus) end)
      order by s.debut desc, s.id desc) filter (where s.id is not null), '[]'::jsonb),
    'seuil_personnes', 20,
    'interrupteur', coalesce((select r.valeur from public.reglages_app r where r.cle = 'sponsorise_actif'), false))
  into res
  from prive.sponsorises s left join tot t on t.campagne = s.id::text;
  return res;
end $$;
revoke all on function prive.admin_sponsorises() from public, anon, authenticated;
grant execute on function prive.admin_sponsorises() to authenticated;
create or replace function public.admin_sponsorises() returns jsonb
language sql stable security invoker set search_path = '' as $$ select prive.admin_sponsorises() $$;
revoke all on function public.admin_sponsorises() from public, anon, authenticated;
grant execute on function public.admin_sponsorises() to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Déception fiable : même règle que admin_moteur().deception.fiable (au moins 30 titres recommandés notés et
--    20 vraies personnes). Ne rend qu'un booléen ; le Profil n'affiche la déception de la personne que s'il est vrai.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.deception_fiable() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) >= 30 and count(distinct f.user_id) >= 20
  from public.flair_titres() f
  where f.recommande and f.user_id in (select public.population_reelle())
$$;
revoke all on function prive.deception_fiable() from public, anon, authenticated;
grant execute on function prive.deception_fiable() to authenticated;
create or replace function public.deception_fiable() returns boolean
language sql stable security invoker set search_path = '' as $$ select prive.deception_fiable() $$;
revoke all on function public.deception_fiable() from public, anon, authenticated;
grant execute on function public.deception_fiable() to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 6. Contrôle des données : reprise de la migration 20261211161325, avec :
--    7  ecart_abonnements : calculé (vu depuis la base, sans appel à Stripe) : actif ou essai dont la fin de période
--       est passée depuis 2 jours (événement manqué), impayé depuis plus de 8 jours jamais annulé, essai de plus de
--       7 jours, identifiants Stripe manquants, même abonnement Stripe sur plusieurs comptes ;
--    9  je_regarde_sans_prev : titre au statut je_regarde sans prévision figée ;
--    10 sponsorise_sous_7 : événement sponsorise dont la note prévue m est sous 7 (ou absente pour une « vue ») ;
--    11 sponsorise_abonne : événement sponsorise d'un compte qui avait Flair+ à ce moment-là (ligne d'abonnement
--       actif ou essai déjà en place, dernier événement serveur flairplus_essai ou achat, ou déblocage en cours).
--    Tous attendus à 0. Vraies personnes seulement, 20 exemples au plus.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.flair_controle() returns jsonb
language sql stable security definer set search_path = '' as $$
  with pop as (select public.population_reelle() as id),
  t as (select f.* from public.flair_titres() f where f.user_id in (select id from pop)),
  pr as (select p.user_id, p.prenom from public.profils p),
  dbl as (
    select t.user_id, t.tmdb_cle, count(*) as k, min(t.id) as id1 from t where t.tmdb_cle is not null
    group by t.user_id, t.tmdb_cle having count(*) > 1
  ),
  ev as (select e.* from public.evenements e where e.user_id is null or e.user_id in (select id from pop)),
  pub as (
    select e.* from ev e where e.nom = 'pub_affichee' and not exists (
      select 1 from ev c where c.nom = 'pub_consentement' and c.cree <= e.cree
        and ((e.user_id is not null and c.user_id = e.user_id) or (e.appareil is not null and c.appareil = e.appareil)))
  ),
  sp as (
    select e.user_id, e.cree, 'campagne ' || coalesce(e.props->>'campagne', '?') as campagne, coalesce(e.props->>'action', 'vue') as action,
      case when (e.props->>'m') ~ '^-?[0-9]+(\.[0-9]+)?$' then (e.props->>'m')::numeric end as m
    from ev e where e.nom = 'sponsorise' and e.user_id is not null
  ),
  sp_abonne as (
    select sp.* from sp
    where exists (select 1 from prive.deblocages d where d.user_id = sp.user_id and d.debut <= sp.cree and d.fin > sp.cree)
       or exists (select 1 from public.abonnements a where a.user_id = sp.user_id and a.statut in ('actif', 'essai')
                  and a.maj <= sp.cree and a.fin_periode > sp.cree)
       or (select x.nom from public.evenements x
           where x.user_id = sp.user_id and x.nom in ('flairplus_essai', 'achat', 'desabonnement') and x.cree <= sp.cree
           order by x.cree desc, x.id desc limit 1) in ('flairplus_essai', 'achat')
  ),
  ab as (select a.* from public.abonnements a where a.user_id in (select id from pop)),
  ecarts as (
    select ab.user_id, 'actif ou en essai, fin de période passée' as detail from ab
      where ab.statut in ('actif', 'essai') and (ab.fin_periode is null or ab.fin_periode < now() - interval '2 days')
    union all select ab.user_id, 'impayé depuis plus de 8 jours, jamais annulé' from ab
      where ab.statut = 'impaye' and coalesce(ab.impaye_depuis, ab.maj) < now() - interval '8 days'
    union all select ab.user_id, 'essai de plus de 7 jours' from ab
      where ab.statut = 'essai' and ab.fin_periode > ab.maj + interval '8 days'
    union all select ab.user_id, 'identifiants Stripe manquants' from ab
      where ab.fournisseur = 'stripe' and (ab.client_ext is null or ab.abonnement_ext is null)
    union all select ab.user_id, 'même abonnement Stripe sur plusieurs comptes' from ab
      where ab.abonnement_ext is not null
        and exists (select 1 from public.abonnements b where b.abonnement_ext = ab.abonnement_ext and b.user_id <> ab.user_id)
  ),
  lignes as (
    select 1 as ordre, 'pred_sans_valeur' as code, t.user_id, t.id as titre_id, 'prev sans m numérique' as detail
      from t where t.fige and t.prev_m is null
    union all select 2, 'sans_adn', t.user_id, t.id, coalesce(t.titre, '') from t where t.sans_adn
    union all select 3, 'adn_devine', t.user_id, t.id, coalesce(t.titre, '') from t where t.adn_devine
    union all select 4, 'doublons', d.user_id, d.id1, d.tmdb_cle || ' × ' || d.k from dbl d
    union all select 5, 'hors_echelle', t.user_id, t.id, 'note ou étoiles invalides' from t where t.hors_echelle
    union all select 6, 'vu_sans_note', t.user_id, t.id, coalesce(t.titre, '') from t where t.statut = 'vu' and not t.note
    union all select 7, 'ecart_abonnements', x.user_id, null, x.detail from ecarts x
    union all select 8, 'pub_sans_consentement', p.user_id, null, coalesce(p.appareil, '') from pub p
    union all select 9, 'je_regarde_sans_prev', t.user_id, t.id, coalesce(t.titre, '') from t where t.statut = 'je_regarde' and not t.fige
    union all select 10, 'sponsorise_sous_7', sp.user_id, null, sp.campagne || ' · prévu ' || coalesce(sp.m::text, 'absent') from sp
      where case when sp.m is not null then sp.m < 7 else sp.action = 'vue' end
    union all select 11, 'sponsorise_abonne', s.user_id, null, s.campagne || ' · ' || s.action from sp_abonne s
  ),
  codes(ordre, code, libelle) as (values
    (1, 'pred_sans_valeur', 'Prédictions figées sans valeur'), (2, 'sans_adn', 'Titres sans ADN'),
    (3, 'adn_devine', 'Titres à l''ADN deviné (mots-clés)'), (4, 'doublons', 'Titres en double (même titre TMDB)'),
    (5, 'hors_echelle', 'Notes hors échelle'), (6, 'vu_sans_note', 'Titres « vu » sans note'),
    (7, 'ecart_abonnements', 'Écarts dans les abonnements (vus depuis la base)'), (8, 'pub_sans_consentement', 'Pubs servies sans consentement'),
    (9, 'je_regarde_sans_prev', '« Je regarde » sans prévision figée'), (10, 'sponsorise_sous_7', 'Cartes sponsorisées sous 7 sur 10'),
    (11, 'sponsorise_abonne', 'Cartes sponsorisées montrées à un abonné'))
  select jsonb_agg(jsonb_build_object('code', c.code, 'libelle', c.libelle,
      'nombre', (select count(*) from lignes l where l.code = c.code),
      'exemples', coalesce((select jsonb_agg(jsonb_build_object('prenom', x.prenom, 'titre_id', x.titre_id, 'detail', x.detail))
          from (select pr.prenom, l.titre_id, l.detail from lignes l left join pr on pr.user_id = l.user_id
                where l.code = c.code order by l.user_id, l.titre_id limit 20) x), '[]'::jsonb))
    order by c.ordre)
  from codes c
$$;
revoke all on function public.flair_controle() from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 7. Indicateurs (format flair_ind { v, n, unite, personnes, fiable } ; fiable dès 30 et 20 personnes ; vraies
--    personnes seulement ; événements de source test exclus).
--    essais         : personnes ayant commencé un essai (événement serveur flairplus_essai) ;
--    essais_payants : essais terminés (commencés il y a plus de 8 jours, ou suivis d'un achat ou d'une fin marqués
--                     apres_essai) suivis d'un achat apres_essai / essais terminés.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function prive.flair_essais() returns jsonb
language sql stable security definer set search_path = '' as $$
  with pop as (select public.population_reelle() as id),
  ev as (select e.user_id, e.nom, e.cree, coalesce(e.props->>'apres_essai', 'false') = 'true' as apres_essai from public.evenements e
         where e.nom in ('flairplus_essai', 'achat', 'desabonnement') and e.user_id in (select id from pop)),
  essais as (select ev.user_id, min(ev.cree) as debut from ev where ev.nom = 'flairplus_essai' group by ev.user_id),
  fins as (select s.user_id,
             exists (select 1 from ev a where a.user_id = s.user_id and a.nom = 'achat' and a.apres_essai and a.cree >= s.debut) as payant,
             s.debut < now() - interval '8 days'
               or exists (select 1 from ev a where a.user_id = s.user_id and a.nom in ('achat', 'desabonnement')
                          and a.apres_essai and a.cree >= s.debut) as termine
           from essais s)
  select jsonb_build_object(
    'essais', (select public.flair_ind(count(*)::numeric, count(*), 'personnes', 20, count(*)) from essais),
    'essais_payants', (select public.flair_ind(public.flair_part(count(*) filter (where payant), count(*)), count(*),
                                               'essais terminés', 30, count(*)) from fins where termine))
$$;
revoke all on function prive.flair_essais() from public, anon, authenticated;

-- Pour toi, pub volontaire et carte sponsorisée :
--   je_regarde_notes_7j : titres passés par Je regarde (doc.jeRegardeLe, en millisecondes : date du dernier Je regarde
--                         ou report) notés au plus 7 jours après / ceux notés ou dont les 7 jours sont passés ;
--   deja_vu_carrousel   : Déjà vu donnés dans le carrousel (deja_vu.zone = 'carrousel') / cartes du carrousel
--                         affichées (somme de carrousel.vues) ;
--   pubs_au_bout        : pub_recompense « accordee » / « commencee » ; deblocages : déblocages enregistrés ;
--   refus_sponsorise    : sponsorise « pas_pour_moi » / « vue » ;
--   essais, essais_payants : prive.flair_essais().
create or replace function prive.admin_pourtoi() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb;
begin
  perform public.exiger_admin_fort();
  with pop as (select public.population_reelle() as id),
  ev as (select e.user_id, e.nom, e.props from public.evenements e
         where e.user_id in (select id from pop) and coalesce(e.source, '') <> 'test'
           and e.nom in ('carrousel', 'deja_vu', 'pub_recompense', 'sponsorise')),
  jr as (select t.user_id, t.id, to_timestamp((t.doc->>'jeRegardeLe')::numeric / 1000.0) as le
         from public.titres t
         where t.user_id in (select id from pop) and (t.doc->>'jeRegardeLe') ~ '^[0-9]{10,15}$'),
  jrn as (select jr.user_id, f.note, f.note and f.quand <= jr.le + interval '7 days' as sous_7j, jr.le < now() - interval '7 days' as passe
          from jr join public.flair_titres() f on f.user_id = jr.user_id and f.id = jr.id),
  car as (select
            coalesce(sum(case when (ev.props->>'vues') ~ '^[0-9]{1,3}$' then (ev.props->>'vues')::int end) filter (where ev.nom = 'carrousel'), 0) as vues,
            count(*) filter (where ev.nom = 'deja_vu' and ev.props->>'zone' = 'carrousel') as dv,
            count(distinct ev.user_id) filter (where ev.nom = 'carrousel') as personnes
          from ev),
  pubs as (select count(*) filter (where ev.props->>'action' = 'commencee') as commencees,
                  count(*) filter (where ev.props->>'action' = 'accordee') as accordees,
                  count(distinct ev.user_id) filter (where ev.props->>'action' = 'commencee') as personnes
           from ev where ev.nom = 'pub_recompense'),
  spo as (select count(*) filter (where ev.props->>'action' = 'vue') as vues,
                 count(*) filter (where ev.props->>'action' = 'pas_pour_moi') as refus,
                 count(distinct ev.user_id) filter (where ev.props->>'action' = 'vue') as personnes
          from ev where ev.nom = 'sponsorise'),
  ess as (select prive.flair_essais() as j)
  select jsonb_build_object(
    'je_regarde_notes_7j', (select public.flair_ind(public.flair_part(count(*) filter (where sous_7j), count(*)), count(*),
                              'titres passés par Je regarde', 30, count(distinct user_id)) from jrn where note or passe),
    'deja_vu_carrousel', (select public.flair_ind(public.flair_part(car.dv, car.vues), car.vues, 'cartes du carrousel vues', 30, car.personnes) from car),
    'pubs_au_bout', (select public.flair_ind(public.flair_part(pubs.accordees, pubs.commencees), pubs.commencees,
                       'pubs volontaires commencées', 30, pubs.personnes) from pubs),
    'deblocages', (select public.flair_ind(count(*)::numeric, count(*), 'déblocages', 30, count(distinct d.user_id))
                   from prive.deblocages d where d.user_id in (select id from pop)),
    'refus_sponsorise', (select public.flair_ind(public.flair_part(spo.refus, spo.vues), spo.vues, 'cartes sponsorisées vues', 30, spo.personnes) from spo),
    'essais', (select ess.j->'essais' from ess),
    'essais_payants', (select ess.j->'essais_payants' from ess)
  ) into res;
  return res;
end $$;
revoke all on function prive.admin_pourtoi() from public, anon, authenticated;
grant execute on function prive.admin_pourtoi() to authenticated;
create or replace function public.admin_pourtoi() returns jsonb
language sql stable security invoker set search_path = '' as $$ select prive.admin_pourtoi() $$;
revoke all on function public.admin_pourtoi() from public, anon, authenticated;
grant execute on function public.admin_pourtoi() to authenticated;

-- Revenus : reprise de la migration 20261211161325 ; seul essais_payants est calculé (même chiffre que admin_pourtoi).
create or replace function prive.admin_revenus() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exiger_admin_fort();
  return jsonb_build_object(
    'pub_jour', public.flair_indispo('pages vues', 'Pas encore de régie pub branchée.'),
    'pub_rpm', public.flair_indispo('pages vues', 'Pas encore de régie pub branchée.'),
    'conversion', public.flair_indispo('personnes', 'Flair+ n''est pas encore en vente.'),
    'essais_payants', prive.flair_essais()->'essais_payants',
    'desabonnements', public.flair_indispo('abonnés', 'Flair+ n''est pas encore en vente.'),
    'mrr', public.flair_indispo('abonnés', 'Flair+ n''est pas encore en vente.'),
    'arpu', public.flair_indispo('personnes actives', 'Pas encore de revenu mesuré.'),
    'reglages', (select coalesce(jsonb_agg(jsonb_build_object('cle', r.cle, 'valeur', r.valeur, 'maj', r.maj) order by r.cle), '[]'::jsonb)
                 from public.reglages_app r));
end $$;
revoke all on function prive.admin_revenus() from public, anon;
grant execute on function prive.admin_revenus() to authenticated;
