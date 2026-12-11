-- Lot 1 (M1) :
-- 1. Mesure : nouvel événement `explication_ouverte` (bulle Valeur sûre) et propriétés `ecran`, `choix`, `langue`, `n`,
--    `source_chiffre` (docs/lot1-parcours.md). Mêmes garde-fous que la migration 20261211183000.
-- 2. `valeur_sure_collectif()` : « les titres Valeur sûre, les testeurs les ont aimés X fois sur 10 », chiffre agrégé
--    seulement (aucune donnée par personne), sur les vraies personnes (sans comptes de test ni admin), mêmes définitions
--    que l'onglet Moteur. Affiché quand la personne a moins de 10 prédictions vérifiées.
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
      'pub_affichee', 'flairplus_page', 'flairplus_essai', 'achat', 'desabonnement', 'import_historique', 'serie_notee',
      'explication_ouverte'])) then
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
                       'ecran', 'choix', 'langue', 'n', 'source_chiffre'])
    and (jsonb_typeof(v) in ('number', 'boolean') or (jsonb_typeof(v) = 'string' and char_length(v #>> '{}') <= 40));

  if moi is null then
    -- Visiteur sans compte : événements d'avant inscription seulement, appareil obligatoire, plafonds.
    if app is null or not (p_nom = any (array['visite', 'demo_debut', 'demo_resultats', 'inscription_ouverte', 'installation',
        'fiche_ouverte', 'bande_annonce', 'pub_consentement', 'pub_affichee', 'flairplus_page', 'explication_ouverte'])) then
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
  if app is not null and (select count(*) from (select 1 from public.evenements e
        where e.appareil = app and e.cree > now() - interval '1 hour' limit 600) x) >= 600 then
    return;
  end if;
  insert into public.evenements (user_id, appareil, nom, props, source) values (moi, app, p_nom, props, src);
end $$;
revoke all on function prive.evenement(text, jsonb, text, text) from public;
grant execute on function prive.evenement(text, jsonb, text, text) to anon, authenticated;

create or replace function prive.valeur_sure_collectif() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'v', public.flair_part(count(*) filter (where f.aime), count(*)),
    'n', count(*),
    'personnes', count(distinct f.user_id))
  from public.flair_titres() f
  where f.recommande and f.sure and f.user_id in (select public.population_reelle())
$$;
revoke all on function prive.valeur_sure_collectif() from public, anon;
grant execute on function prive.valeur_sure_collectif() to authenticated;
create or replace function public.valeur_sure_collectif() returns jsonb
language sql stable security invoker set search_path = '' as $$ select prive.valeur_sure_collectif() $$;
revoke all on function public.valeur_sure_collectif() from public, anon;
grant execute on function public.valeur_sure_collectif() to authenticated;
