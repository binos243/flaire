-- Textes et parcours (13/12/2026), section 7 de docs/ux-textes-parcours.md : la justesse se mesure sur chaque note.
-- Une prévision vérifiée = un titre noté dont la prévision était figée avant la note (ni graine, ni questionnaire,
-- ni démo, ni import, ni accueil). Vu juste = écart d'au plus 1,5 point entre la prévision et la note sur 10.
-- Le feu « reco » de Santé et le nouvel indicateur `predictions` de l'onglet Moteur suivent cette définition ;
-- `justesse` (aimés sur recommandés) reste dans l'onglet Moteur.

create or replace function public.flair_feux() returns jsonb
language sql stable security definer set search_path = '' as $$
  with pop as (select public.population_reelle() as id),
  u as (select au.id, (au.created_at at time zone 'Europe/Paris')::date as d0 from auth.users au where au.id in (select id from pop)),
  auj as (select (now() at time zone 'Europe/Paris')::date as j),
  ft as (select f.* from public.flair_titres() f where f.user_id in (select id from pop)),
  -- Mêmes définitions que l'onglet Moteur (docs/indicateurs.md) : une seule justesse dans tout l'espace admin.
  -- Justesse = prévisions vérifiées par les notes (13/12/2026) : chaque note d'un titre dont la prévision était figée avant.
  pv as (select * from ft where ft.note and ft.prev_m is not null
                   and coalesce(ft.source, '') not in ('seed', 'questionnaire', 'demo', 'import', 'accueil')),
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
    (select count(*) from pv) as reco_n, (select count(*) from pv where abs(prev_m - y) <= 1.5) as reco_a, (select count(distinct user_id) from pv) as reco_p,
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
    jsonb_build_object('cle', 'reco', 'libelle', 'Justesse des prévisions', 'v', i1, 'unite', 'notes avec prévision',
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

create or replace function prive.admin_moteur() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb;
begin
  perform public.exiger_admin_fort();
  with pop as (select public.population_reelle() as id),
  t as (select f.* from public.flair_titres() f where f.user_id in (select id from pop)),
  pv as (select * from t where t.note and t.prev_m is not null
                   and coalesce(t.source, '') not in ('seed', 'questionnaire', 'demo', 'import', 'accueil')),
  r as (select * from t where t.recommande),
  pp as (select r.user_id, count(*) as n, public.flair_part(count(*) filter (where r.aime), count(*)) as justesse from r group by r.user_id)
  select jsonb_build_object(
    'predictions', (select public.flair_ind(public.flair_part(count(*) filter (where abs(prev_m - y) <= 1.5), count(*)), count(*), 'notes avec prévision', 30, count(distinct user_id)) from pv),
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
