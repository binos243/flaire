-- Lot 0, correction après lecture des vrais chiffres :
-- 1. « fiable » exige au moins 20 personnes en plus de la taille d'échantillon (brief, section 7) ; chaque indicateur
--    fondé sur des titres affiche aussi « personnes ».
-- 2. Les feux « Justesse » et « Valeur sûre » reprennent les définitions de l'onglet Moteur (flair_titres) :
--    une seule justesse dans tout l'espace admin.
-- 3. Feu « Satisfaction » : orange entre 3,5 et 4 sur 5 (le seuil orange était erroné).
create or replace function public.flair_ind(v numeric, n bigint, unite text, seuil int, personnes bigint) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('v', v, 'n', coalesce(n, 0), 'unite', unite, 'personnes', coalesce(personnes, 0),
    'fiable', v is not null and coalesce(n, 0) >= seuil and coalesce(personnes, 0) >= 20)
$$;
revoke all on function public.flair_ind(numeric, bigint, text, int, bigint) from public, anon, authenticated;

create or replace function public.flair_feux() returns jsonb
language sql stable security definer set search_path = '' as $$
  with pop as (select public.population_reelle() as id),
  u as (select au.id, (au.created_at at time zone 'Europe/Paris')::date as d0 from auth.users au where au.id in (select id from pop)),
  auj as (select (now() at time zone 'Europe/Paris')::date as j),
  ft as (select f.* from public.flair_titres() f where f.user_id in (select id from pop)),
  -- Mêmes définitions que l'onglet Moteur (docs/indicateurs.md) : une seule justesse dans tout l'espace admin.
  reco as (select * from ft where ft.recommande),
  sur as (select * from ft where ft.recommande and ft.sure),
  nb_notes as (select ft.user_id, count(*) filter (where ft.note) as n from ft group by ft.user_id),
  actives as (
    select u.id from u join public.profils p on p.user_id = u.id left join nb_notes nn on nn.user_id = u.id
    where p.questionnaire is not null and (coalesce((p.reglages->>'seed')::boolean, false) or coalesce(nn.n, 0) >= 10)
  ),
  ja as (select a.user_id, a.jour from public.flair_jours_actifs() a where a.user_id in (select id from pop)),
  s2 as (select u.id, exists (select 1 from ja where ja.user_id = u.id and ja.jour between u.d0 + 7 and u.d0 + 13) as revenu
         from u, auj where u.d0 + 13 < auj.j),
  s4 as (select u.id, exists (select 1 from ja where ja.user_id = u.id and ja.jour between u.d0 + 21 and u.d0 + 27) as revenu
         from u, auj where u.d0 + 27 < auj.j),
  avis as (select r.* from public.retours r where r.user_id in (select id from pop)),
  m as (select
    (select count(*) from reco) as reco_n, (select count(*) from reco where aime) as reco_a, (select count(distinct user_id) from reco) as reco_p,
    (select count(*) from sur) as sur_n, (select count(*) from sur where aime) as sur_a, (select count(distinct user_id) from sur) as sur_p,
    (select count(*) from u) as ins, (select count(*) from actives) as act,
    (select count(*) from s2) as s2_n, (select count(*) from s2 where revenu) as s2_r,
    (select count(*) from s4) as s4_n, (select count(*) from s4 where revenu) as s4_r,
    (select count(*) from avis where note is not null) as sat_n, (select avg(note) from avis where note is not null) as sat_moy,
    (select count(*) from avis where recommande is not null) as nps_n,
    (select count(*) from avis where recommande >= 9) as promo, (select count(*) from avis where recommande <= 6) as detr),
  v as (select m.*,
    case when reco_n > 0 then round(reco_a * 100.0 / reco_n, 1) end as i1,
    case when sur_n > 0 then round(sur_a * 100.0 / sur_n, 1) end as i2,
    case when ins > 0 then round(act * 100.0 / ins, 1) end as i3,
    case when s2_n > 0 then round(s2_r * 100.0 / s2_n, 1) end as r2,
    case when s4_n > 0 then round(s4_r * 100.0 / s4_n, 1) end as r4,
    round(sat_moy, 2) as moy,
    case when nps_n > 0 then round((promo - detr) * 100.0 / nps_n, 1) end as nps
    from m),
  -- État comme l'ancien écran : gris sous l'effectif minimal, vert au seuil, orange à moins de 10 points, rouge sinon.
  e as (select v.*,
    case when i1 is null or reco_n < 20 then 'gris' when i1 >= 75 then 'vert' when i1 >= 65 then 'orange' else 'rouge' end as e1,
    case when i2 is null or sur_n < 20 then 'gris' when i2 >= 90 then 'vert' when i2 >= 80 then 'orange' else 'rouge' end as e2,
    case when i3 is null or ins < 5 then 'gris' when i3 >= 70 then 'vert' when i3 >= 60 then 'orange' else 'rouge' end as e3,
    case when r2 is null or s2_n < 5 then 'gris' when r2 >= 40 then 'vert' when r2 >= 30 then 'orange' else 'rouge' end as er2,
    case when r4 is null or s4_n < 5 then 'gris' when r4 >= 25 then 'vert' when r4 >= 15 then 'orange' else 'rouge' end as er4,
    case when moy is null or sat_n < 5 then 'gris' when moy >= 4 then 'vert' when moy >= 3.5 then 'orange' else 'rouge' end as esa,
    case when nps is null or nps_n < 5 then 'gris' when nps >= 30 then 'vert' when nps >= 20 then 'orange' else 'rouge' end as enp
    from v)
  select jsonb_build_array(
    jsonb_build_object('cle', 'reco', 'libelle', 'Justesse des recommandations', 'v', i1, 'unite', 'titres recommandés notés',
      'seuil', 75, 'seuil_texte', '75 % ou plus', 'etat', e1, 'n', reco_n, 'personnes', reco_p, 'fiable', e1 <> 'gris' and reco_n >= 30 and reco_p >= 20),
    jsonb_build_object('cle', 'sur', 'libelle', 'Fiabilité de Valeur sûre', 'v', i2, 'unite', 'titres « sûrs » notés',
      'seuil', 90, 'seuil_texte', '90 % ou plus', 'etat', e2, 'n', sur_n, 'personnes', sur_p, 'fiable', e2 <> 'gris' and sur_n >= 30 and sur_p >= 20),
    jsonb_build_object('cle', 'activation', 'libelle', 'Activation', 'v', i3, 'unite', 'personnes inscrites',
      'seuil', 70, 'seuil_texte', '70 % ou plus', 'etat', e3, 'n', ins, 'fiable', e3 <> 'gris' and ins >= 20),
    jsonb_build_object('cle', 'retention', 'libelle', 'Rétention', 'v', r2, 'v4', r4, 'unite', 'personnes inscrites depuis 14 jours',
      'n4', s4_n, 'seuil', 40, 'seuil_texte', '40 % à 2 semaines, 25 % à 4 semaines',
      'etat', case when er2 = 'gris' then 'gris' when er4 = 'gris' then er2
                   when array_position(array['vert', 'orange', 'rouge'], er2) >= array_position(array['vert', 'orange', 'rouge'], er4) then er2 else er4 end,
      'n', s2_n, 'fiable', er2 <> 'gris' and s2_n >= 20),
    jsonb_build_object('cle', 'satisfaction', 'libelle', 'Satisfaction', 'v', moy, 'nps', nps, 'unite', 'avis',
      'seuil', 4, 'seuil_texte', 'note 4/5 ou plus, NPS +30 ou plus',
      'etat', case when esa = 'gris' then 'gris' when enp = 'gris' then esa
                   when array_position(array['vert', 'orange', 'rouge'], esa) >= array_position(array['vert', 'orange', 'rouge'], enp) then esa else enp end,
      'n', sat_n, 'fiable', esa <> 'gris' and sat_n >= 20))
  from e
$$;
revoke all on function public.flair_feux() from public, anon, authenticated;

create or replace function prive.admin_moteur() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb;
begin
  perform public.exiger_admin_fort();
  with pop as (select public.population_reelle() as id),
  t as (select f.* from public.flair_titres() f where f.user_id in (select id from pop)),
  r as (select * from t where t.recommande),
  pp as (select r.user_id, count(*) as n, public.flair_part(count(*) filter (where r.aime), count(*)) as justesse from r group by r.user_id)
  select jsonb_build_object(
    'justesse', (select public.flair_ind(public.flair_part(count(*) filter (where aime), count(*)), count(*), 'titres recommandés notés', 30, count(distinct user_id)) from r),
    'valeur_sure', (select public.flair_ind(public.flair_part(count(*) filter (where aime), count(*)), count(*), 'titres « sûrs » notés', 30, count(distinct user_id)) from r where r.sure),
    'deception', (select public.flair_ind(public.flair_part(count(*) filter (where decu), count(*)), count(*), 'titres recommandés notés', 30, count(distinct user_id)) from r),
    'decouvertes', (select public.flair_ind(public.flair_part(count(*) filter (where notoriete <= 1), count(*)), count(*), 'titres recommandés notés', 30, count(distinct user_id)) from r),
    'adn_claude', (select public.flair_ind(public.flair_part(count(*) filter (where exists (select 1 from public.adn_etiquete a where a.id = t.id)), count(*)),
                     count(*), 'titres avec prévision figée', 30, count(distinct user_id)) from t where t.fige),
    'par_personne', coalesce((select jsonb_agg(jsonb_build_object('prenom', pr.prenom, 'n', pp.n, 'justesse', pp.justesse) order by pp.n desc, pr.prenom)
                              from pp left join public.profils pr on pr.user_id = pp.user_id), '[]'::jsonb)
  ) into res;
  return res;
end $$;

create or replace function prive.admin_sante() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb;
begin
  perform public.exiger_admin_fort();
  with pop as (select public.population_reelle() as id),
  t as (select f.*, date_trunc('week', f.quand at time zone 'Europe/Paris')::date as sem
        from public.flair_titres() f where f.user_id in (select id from pop) and f.recommande),
  s0 as (select date_trunc('week', now() at time zone 'Europe/Paris')::date as s),
  semaines as (select (s0.s - 7 * k) as semaine from s0, generate_series(7, 0, -1) k),
  ctrl as (select j.v as x from jsonb_array_elements(public.flair_controle()) as j(v))
  select jsonb_build_object(
    'phare', (select public.flair_ind(count(*) filter (where t.aime)::numeric, count(*), 'titres recommandés notés', 30, count(distinct t.user_id))
              from t, s0 where t.sem = s0.s),
    'serie', (select jsonb_agg(jsonb_build_object('semaine', s.semaine,
                'v', (select count(*) from t where t.sem = s.semaine and t.aime),
                'n', (select count(*) from t where t.sem = s.semaine)) order by s.semaine) from semaines s),
    'feux', public.flair_feux(),
    'revenus', jsonb_build_object(
      'jour', public.flair_indispo('euros', 'Pas encore de paiement ni de régie pub branchés.'),
      'mois', public.flair_indispo('euros', 'Pas encore de paiement ni de régie pub branchés.')),
    'alertes', coalesce((select jsonb_agg(jsonb_build_object('code', x->>'code', 'libelle', x->>'libelle', 'nombre', (x->>'nombre')::int))
                         from ctrl where coalesce((x->>'nombre')::int, 0) > 0), '[]'::jsonb),
    'population', (select count(*) from pop),
    'depuis', (select min(e.cree) from public.evenements e)
  ) into res;
  return res;
end $$;
