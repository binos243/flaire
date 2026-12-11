-- Lot 0 : RPC de lecture de l'espace administrateur. Définitions : docs/indicateurs.md.
-- Toutes passent par exiger_admin_fort() (admin + aal2) et ne comptent que population_reelle().

-- Titres de tout le monde, mis à plat avec les définitions communes (interne, jamais exposé).
create or replace function public.flair_titres()
returns table (user_id uuid, id text, titre text, statut text, source text, quand timestamptz,
  note10 numeric, etoiles int, y numeric, note boolean, fige boolean, prev_m numeric, sure boolean,
  recommande boolean, aime boolean, decu boolean, notoriete int, hors_echelle boolean,
  tmdb_cle text, sans_adn boolean, adn_devine boolean)
language sql stable security definer set search_path = '' as $$
  with b as (
    select t.user_id, t.id, t.doc, t.maj,
      case when jsonb_typeof(t.doc->'note') in ('number', 'string') and (t.doc->>'note') ~ '^[0-9]+(\.[0-9]+)?$'
                and (t.doc->>'note')::numeric between 1 and 10 then (t.doc->>'note')::numeric end as note10,
      case when t.doc->>'etoiles' in ('1', '2', '3', '4') then (t.doc->>'etoiles')::int end as etoiles,
      coalesce(jsonb_typeof(t.doc->'prev') = 'object', false) as fige,
      case when (t.doc->'prev'->>'m') ~ '^-?[0-9]+(\.[0-9]+)?$' then (t.doc->'prev'->>'m')::numeric end as prev_m,
      coalesce(t.doc->>'aNoter', 'false') = 'true' as a_noter
    from public.titres t
  ), c as (
    select b.*, (b.doc->>'statut' in ('vu', 'abandon') and (b.note10 is not null or b.etoiles is not null)) as note_ok from b
  )
  select c.user_id, c.id, c.doc->>'titre', c.doc->>'statut', c.doc->>'source',
    case when (c.doc->>'maj') ~ '^[0-9]+(\.[0-9]+)?$' then to_timestamp((c.doc->>'maj')::numeric / 1000.0) else c.maj end,
    c.note10, c.etoiles,
    coalesce(c.note10, case c.etoiles when 4 then 9 when 3 then 6.5 when 2 then 4.5 when 1 then 2 end),
    c.note_ok, c.fige, c.prev_m,
    coalesce(c.doc->'prev'->>'sure', 'false') = 'true',
    -- Recommandé : noté, prévision figée, et proposé par Flair (origine écrite à la note depuis le 11/12/2026 ;
    -- repli pour les anciens titres : source tmdb hors file Noter). Jamais seed, questionnaire, demo ni import.
    c.note_ok and c.fige and coalesce(c.doc->>'source', '') not in ('seed', 'questionnaire', 'demo', 'import')
      and (c.doc->>'origine' in ('pour_toi', 'ensemble', 'ma_liste')
           or (coalesce(jsonb_typeof(c.doc->'origine'), 'null') = 'null' and c.doc->>'source' = 'tmdb' and not c.a_noter)),
    case when not c.note_ok then null when c.note10 is not null then c.note10 >= 7 else c.etoiles >= 3 end,
    case when not c.note_ok then null when c.note10 is not null then c.note10 <= 5 else c.etoiles <= 2 end,
    case when c.doc->>'notoriete' in ('0', '1', '2', '3') then (c.doc->>'notoriete')::int end,
    (coalesce(jsonb_typeof(c.doc->'note'), 'null') <> 'null' and c.note10 is null)
      or (coalesce(jsonb_typeof(c.doc->'etoiles'), 'null') <> 'null' and c.etoiles is null),
    case when c.doc->'tmdb'->>'id' is not null then coalesce(c.doc->'tmdb'->>'media', '?') || ':' || (c.doc->'tmdb'->>'id') end,
    coalesce(jsonb_typeof(c.doc->'t'), 'null') <> 'object' or c.doc->'t' = '{}'::jsonb,
    coalesce(c.doc->>'tInf', 'false') = 'true'
  from c
$$;
revoke all on function public.flair_titres() from public, anon, authenticated;

-- Jours d'activité (heure de Paris) : table visites et événements « visite » des personnes connectées.
create or replace function public.flair_jours_actifs() returns table (user_id uuid, jour date)
language sql stable security definer set search_path = '' as $$
  select v.user_id, v.jour from public.visites v
  union
  select e.user_id, (e.cree at time zone 'Europe/Paris')::date from public.evenements e where e.nom = 'visite' and e.user_id is not null
$$;
revoke all on function public.flair_jours_actifs() from public, anon, authenticated;

-- Contrôle des données : une ligne par anomalie (interne, partagé par admin_controle et admin_sante).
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
  lignes as (
    select 1 as ordre, 'pred_sans_valeur' as code, 'Prédictions figées sans valeur' as libelle, t.user_id, t.id as titre_id, 'prev sans m numérique' as detail
      from t where t.fige and t.prev_m is null
    union all select 2, 'sans_adn', 'Titres sans ADN', t.user_id, t.id, coalesce(t.titre, '') from t where t.sans_adn
    union all select 3, 'adn_devine', 'Titres à l''ADN deviné (mots-clés)', t.user_id, t.id, coalesce(t.titre, '') from t where t.adn_devine
    union all select 4, 'doublons', 'Titres en double (même titre TMDB)', d.user_id, d.id1, d.tmdb_cle || ' × ' || d.k from dbl d
    union all select 5, 'hors_echelle', 'Notes hors échelle', t.user_id, t.id, 'note ou étoiles invalides' from t where t.hors_echelle
    union all select 6, 'vu_sans_note', 'Titres « vu » sans note', t.user_id, t.id, coalesce(t.titre, '') from t where t.statut = 'vu' and not t.note
    union all select 8, 'pub_sans_consentement', 'Pubs servies sans consentement', p.user_id, null, coalesce(p.appareil, '') from pub p
  ),
  codes(ordre, code, libelle) as (values
    (1, 'pred_sans_valeur', 'Prédictions figées sans valeur'), (2, 'sans_adn', 'Titres sans ADN'),
    (3, 'adn_devine', 'Titres à l''ADN deviné (mots-clés)'), (4, 'doublons', 'Titres en double (même titre TMDB)'),
    (5, 'hors_echelle', 'Notes hors échelle'), (6, 'vu_sans_note', 'Titres « vu » sans note'),
    (7, 'ecart_abonnements', 'Écarts entre Stripe ou Apple et les abonnements'), (8, 'pub_sans_consentement', 'Pubs servies sans consentement'))
  select jsonb_agg(
    case when c.code = 'ecart_abonnements' then
      jsonb_build_object('code', c.code, 'libelle', c.libelle, 'nombre', null, 'exemples', '[]'::jsonb,
                         'indispo', 'Pas encore de table abonnements ni de paiement.')
    else jsonb_build_object('code', c.code, 'libelle', c.libelle,
      'nombre', (select count(*) from lignes l where l.code = c.code),
      'exemples', coalesce((select jsonb_agg(jsonb_build_object('prenom', x.prenom, 'titre_id', x.titre_id, 'detail', x.detail))
          from (select pr.prenom, l.titre_id, l.detail from lignes l left join pr on pr.user_id = l.user_id
                where l.code = c.code order by l.user_id, l.titre_id limit 20) x), '[]'::jsonb))
    end order by c.ordre)
  from codes c
$$;
revoke all on function public.flair_controle() from public, anon, authenticated;

-- Les 5 feux App Store : logique de metriques_appstore() reprise sur population_reelle() (jours à l'heure de Paris).
create or replace function public.flair_feux() returns jsonb
language sql stable security definer set search_path = '' as $$
  with pop as (select public.population_reelle() as id),
  u as (select au.id, (au.created_at at time zone 'Europe/Paris')::date as d0 from auth.users au where au.id in (select id from pop)),
  auj as (select (now() at time zone 'Europe/Paris')::date as j),
  notes as (
    select t.user_id, t.id, t.doc,
      case when (t.doc->>'note') ~ '^[0-9]+(\.[0-9]+)?$' then (t.doc->>'note')::numeric
           else case t.doc->>'etoiles' when '4' then 9 when '3' then 6.5 when '2' then 4.5 when '1' then 2 end end as y,
      case when (t.doc->'prev'->>'m') ~ '^-?[0-9]+(\.[0-9]+)?$' then (t.doc->'prev'->>'m')::numeric end as m,
      case when (t.doc->'prev'->>'sd') ~ '^[0-9]+(\.[0-9]+)?$' then (t.doc->'prev'->>'sd')::numeric end as sd,
      t.doc->'prev'->>'sure' as sure_flag
    from public.titres t
    where t.doc->>'statut' in ('vu', 'abandon') and t.user_id in (select id from pop)
  ),
  verif as (select * from notes where y is not null and m is not null),
  reco as (select * from verif where m >= 7.5 and coalesce(doc->>'aNoter', 'false') <> 'true'
           and coalesce(doc->>'source', '') not in ('questionnaire', 'seed', 'bibliotheque', 'import')),
  sur as (select * from verif where case when sure_flag is not null then sure_flag = 'true'
                                         else sd is not null and sd > 0 and (m - 5.5) / sd >= 1.645 end),
  nb_notes as (select user_id, count(*) filter (where y is not null) as n from notes group by user_id),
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
    (select count(*) from reco) as reco_n, (select count(*) from reco where y >= 5.5) as reco_a,
    (select count(*) from sur) as sur_n, (select count(*) from sur where y >= 5.5) as sur_a,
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
    case when moy is null or sat_n < 5 then 'gris' when moy >= 4 then 'vert' when moy >= -6 then 'orange' else 'rouge' end as esa,
    case when nps is null or nps_n < 5 then 'gris' when nps >= 30 then 'vert' when nps >= 20 then 'orange' else 'rouge' end as enp
    from v)
  select jsonb_build_array(
    jsonb_build_object('cle', 'reco', 'libelle', 'Justesse des recommandations', 'v', i1, 'unite', 'titres recommandés notés',
      'seuil', 75, 'seuil_texte', '75 % ou plus', 'etat', e1, 'n', reco_n, 'fiable', e1 <> 'gris'),
    jsonb_build_object('cle', 'sur', 'libelle', 'Fiabilité de Valeur sûre', 'v', i2, 'unite', 'titres « sûrs » notés',
      'seuil', 90, 'seuil_texte', '90 % ou plus', 'etat', e2, 'n', sur_n, 'fiable', e2 <> 'gris'),
    jsonb_build_object('cle', 'activation', 'libelle', 'Activation', 'v', i3, 'unite', 'personnes inscrites',
      'seuil', 70, 'seuil_texte', '70 % ou plus', 'etat', e3, 'n', ins, 'fiable', e3 <> 'gris'),
    jsonb_build_object('cle', 'retention', 'libelle', 'Rétention', 'v', r2, 'v4', r4, 'unite', 'personnes inscrites depuis 14 jours',
      'n4', s4_n, 'seuil', 40, 'seuil_texte', '40 % à 2 semaines, 25 % à 4 semaines',
      'etat', case when er2 = 'gris' then 'gris' when er4 = 'gris' then er2
                   when array_position(array['vert', 'orange', 'rouge'], er2) >= array_position(array['vert', 'orange', 'rouge'], er4) then er2 else er4 end,
      'n', s2_n, 'fiable', er2 <> 'gris'),
    jsonb_build_object('cle', 'satisfaction', 'libelle', 'Satisfaction', 'v', moy, 'nps', nps, 'unite', 'avis',
      'seuil', 4, 'seuil_texte', 'note 4/5 ou plus, NPS +30 ou plus',
      'etat', case when esa = 'gris' then 'gris' when enp = 'gris' then esa
                   when array_position(array['vert', 'orange', 'rouge'], esa) >= array_position(array['vert', 'orange', 'rouge'], enp) then esa else enp end,
      'n', sat_n, 'fiable', esa <> 'gris'))
  from e
$$;
revoke all on function public.flair_feux() from public, anon, authenticated;

-- ===================== RPC admin =====================

create or replace function public.admin_sante() returns jsonb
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
    'phare', (select public.flair_ind(count(*) filter (where t.aime)::numeric, count(*), 'titres recommandés notés', 30)
                     || jsonb_build_object('personnes', count(distinct t.user_id))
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

create or replace function public.admin_acquisition(p_jours int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb; debut timestamptz;
begin
  perform public.exiger_admin_fort();
  debut := (((now() at time zone 'Europe/Paris')::date - (greatest(coalesce(p_jours, 30), 1) - 1))::timestamp) at time zone 'Europe/Paris';
  with pop as (select public.population_reelle() as id),
  -- Appareils ayant servi à un compte exclu (test ou admin) : leurs événements sont exclus aussi.
  app_exclus as (select distinct e.appareil from public.evenements e
                 where e.appareil is not null and e.user_id is not null and e.user_id not in (select id from pop)),
  ev as (select e.*, coalesce(e.appareil, e.user_id::text) as qui, coalesce(e.source, 'inconnu') as src
         from public.evenements e
         where e.cree >= debut and (e.user_id is null or e.user_id in (select id from pop))
           and (e.appareil is null or e.appareil not in (select appareil from app_exclus))),
  ins as (select au.id from auth.users au where au.id in (select id from pop) and au.created_at >= debut),
  nb as (select f.user_id, count(*) as n from public.flair_titres() f where f.note and f.user_id in (select id from ins) group by f.user_id),
  src as (select ev.src as source,
            count(distinct ev.qui) filter (where ev.nom = 'visite') as visiteurs,
            count(distinct coalesce(ev.user_id::text, ev.qui)) filter (where ev.nom = 'inscription') as inscrits
          from ev group by ev.src),
  etapes(ordre, etape, libelle) as (values
    (1, 'visite', 'Visite'), (2, 'demo_debut', 'Démo commencée'), (3, 'demo_resultats', 'Résultats de la démo'),
    (4, 'inscription_ouverte', 'Écran d''inscription'), (5, 'inscription', 'Compte créé'),
    (6, 'questionnaire_fini', 'Questionnaire fini'), (7, 'premiere_note', 'Première note'), (8, 'dix_notes', '10 notes'))
  select jsonb_build_object(
    'sources', coalesce((select jsonb_agg(jsonb_build_object('source', s.source, 'visiteurs', s.visiteurs, 'inscrits', s.inscrits)
                          order by s.visiteurs desc, s.source) from src s), '[]'::jsonb),
    'entonnoir', (select jsonb_agg(jsonb_build_object('etape', et.etape, 'libelle', et.libelle, 'n',
        case et.etape
          when 'premiere_note' then (select count(*) from nb where nb.n >= 1)
          when 'dix_notes' then (select count(*) from nb where nb.n >= 10)
          else (select count(distinct ev.qui) from ev where ev.nom = et.etape) end) order by et.ordre) from etapes et),
    'liens', coalesce((select jsonb_agg(jsonb_build_object('source', s.source, 'visiteurs', s.visiteurs, 'inscrits', s.inscrits)
                        order by s.visiteurs desc, s.source) from src s
                       where s.source not in ('direct', 'interne', 'google', 'bing', 'tiktok', 'instagram', 'facebook', 'youtube', 'ia', 'autre', 'inconnu')), '[]'::jsonb),
    'jours', greatest(coalesce(p_jours, 30), 1),
    'depuis', (select min(e.cree) from public.evenements e)
  ) into res;
  return res;
end $$;

create or replace function public.admin_retention() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb;
begin
  perform public.exiger_admin_fort();
  with pop as (select public.population_reelle() as id),
  auj as (select (now() at time zone 'Europe/Paris')::date as j),
  u as (select au.id, (au.created_at at time zone 'Europe/Paris')::date as d0 from auth.users au where au.id in (select id from pop)),
  ja as (select a.user_id, a.jour from public.flair_jours_actifs() a where a.user_id in (select id from pop)),
  p as (select u.id, u.d0, date_trunc('week', u.d0)::date as semaine,
      -- Une personne compte pour une fenêtre seulement quand celle-ci est entièrement passée.
      case when u.d0 + 1 < auj.j then exists (select 1 from ja where ja.user_id = u.id and ja.jour = u.d0 + 1) end as j1,
      case when u.d0 + 8 < auj.j then exists (select 1 from ja where ja.user_id = u.id and ja.jour between u.d0 + 6 and u.d0 + 8) end as j7,
      case when u.d0 + 13 < auj.j then exists (select 1 from ja where ja.user_id = u.id and ja.jour between u.d0 + 7 and u.d0 + 13) end as s2,
      case when u.d0 + 27 < auj.j then exists (select 1 from ja where ja.user_id = u.id and ja.jour between u.d0 + 21 and u.d0 + 27) end as s4
    from u, auj),
  c as (select semaine, count(*) as inscrits,
      public.flair_part(count(*) filter (where j1), count(j1)) as j1, count(j1) as n_j1,
      public.flair_part(count(*) filter (where j7), count(j7)) as j7, count(j7) as n_j7,
      public.flair_part(count(*) filter (where s2), count(s2)) as s2, count(s2) as n_s2,
      public.flair_part(count(*) filter (where s4), count(s4)) as s4, count(s4) as n_s4
    from p group by semaine),
  act as (select
      count(distinct ja.user_id) filter (where ja.jour > auj.j - 7 and ja.jour <= auj.j) as a7,
      count(distinct ja.user_id) filter (where ja.jour > auj.j - 30 and ja.jour <= auj.j) as a30
    from ja, auj)
  select jsonb_build_object(
    'cohortes', coalesce((select jsonb_agg(to_jsonb(c) order by c.semaine desc) from c), '[]'::jsonb),
    'collant', (select public.flair_ind(public.flair_part(a7, a30), a30, 'personnes actives sur 30 jours', 20) from act)
  ) into res;
  return res;
end $$;

create or replace function public.admin_moteur() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb;
begin
  perform public.exiger_admin_fort();
  with pop as (select public.population_reelle() as id),
  t as (select f.* from public.flair_titres() f where f.user_id in (select id from pop)),
  r as (select * from t where t.recommande),
  pp as (select r.user_id, count(*) as n, public.flair_part(count(*) filter (where r.aime), count(*)) as justesse from r group by r.user_id)
  select jsonb_build_object(
    'justesse', (select public.flair_ind(public.flair_part(count(*) filter (where aime), count(*)), count(*), 'titres recommandés notés', 30) from r),
    'valeur_sure', (select public.flair_ind(public.flair_part(count(*) filter (where aime), count(*)), count(*), 'titres « sûrs » notés', 30) from r where r.sure),
    'deception', (select public.flair_ind(public.flair_part(count(*) filter (where decu), count(*)), count(*), 'titres recommandés notés', 30) from r),
    'decouvertes', (select public.flair_ind(public.flair_part(count(*) filter (where notoriete <= 1), count(*)), count(*), 'titres recommandés notés', 30) from r),
    'adn_claude', (select public.flair_ind(public.flair_part(count(*) filter (where exists (select 1 from public.adn_etiquete a where a.id = t.id)), count(*)),
                     count(*), 'titres avec prévision figée', 30) from t where t.fige),
    'par_personne', coalesce((select jsonb_agg(jsonb_build_object('prenom', pr.prenom, 'n', pp.n, 'justesse', pp.justesse) order by pp.n desc, pr.prenom)
                              from pp left join public.profils pr on pr.user_id = pp.user_id), '[]'::jsonb)
  ) into res;
  return res;
end $$;

create or replace function public.admin_usage() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb;
begin
  perform public.exiger_admin_fort();
  with pop as (select public.population_reelle() as id),
  t as (select f.user_id, date_trunc('week', f.quand at time zone 'Europe/Paris')::date as sem
        from public.flair_titres() f where f.note and f.user_id in (select id from pop)),
  s0 as (select date_trunc('week', now() at time zone 'Europe/Paris')::date as s),
  semaines as (select (s0.s - 7 * k) as semaine from s0, generate_series(7, 0, -1) k),
  ev as (select e.* from public.evenements e where e.user_id in (select id from pop)),
  couples as (select count(*) as k from public.profils p where p.user_id in (select id from pop) and p.partenaire is not null)
  select jsonb_build_object(
    'notes_semaine', (select jsonb_agg(jsonb_build_object('semaine', s.semaine,
        'notes', (select count(*) from t where t.sem = s.semaine),
        'personnes', (select count(distinct t.user_id) from t where t.sem = s.semaine)) order by s.semaine) from semaines s),
    'deja_vu', case when exists (select 1 from ev where nom = 'deja_vu')
      then (select public.flair_ind(count(*)::numeric, count(distinct user_id), 'personnes', 20) from ev where nom = 'deja_vu')
      else public.flair_indispo('personnes', 'Déjà vu n''envoie pas encore d''événement (lot suivant).') end,
    'couples', (select public.flair_ind(floor(k / 2.0), (select count(*) from pop), 'personnes', 20) from couples),
    'invitations', case when exists (select 1 from ev where nom = 'invitation_envoyee')
      then (select public.flair_ind(count(*)::numeric, count(distinct user_id), 'personnes', 20) from ev where nom = 'invitation_envoyee')
      else public.flair_indispo('personnes', 'Les invitations n''existent pas encore (lot suivant).') end,
    'inscrits_invitation', case when exists (select 1 from ev where nom = 'inscription' and source like 'invit%')
      then (select public.flair_ind(count(distinct user_id)::numeric, count(distinct user_id), 'personnes', 20) from ev where nom = 'inscription' and source like 'invit%')
      else public.flair_indispo('personnes', 'Les invitations n''existent pas encore (lot suivant).') end,
    'cartes', case when exists (select 1 from ev where nom = 'carte_partagee')
      then (select public.flair_ind(count(*)::numeric, count(distinct user_id), 'personnes', 20) from ev where nom = 'carte_partagee')
      else public.flair_indispo('personnes', 'Les cartes partagées n''existent pas encore (lot suivant).') end
  ) into res;
  return res;
end $$;

create or replace function public.admin_revenus() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exiger_admin_fort();
  return jsonb_build_object(
    'pub_jour', public.flair_indispo('pages vues', 'Pas encore de régie pub branchée.'),
    'pub_rpm', public.flair_indispo('pages vues', 'Pas encore de régie pub branchée.'),
    'conversion', public.flair_indispo('personnes', 'Flair+ n''est pas encore en vente.'),
    'essais_payants', public.flair_indispo('essais', 'Flair+ n''est pas encore en vente.'),
    'desabonnements', public.flair_indispo('abonnés', 'Flair+ n''est pas encore en vente.'),
    'mrr', public.flair_indispo('abonnés', 'Flair+ n''est pas encore en vente.'),
    'arpu', public.flair_indispo('personnes actives', 'Pas encore de revenu mesuré.'),
    'reglages', (select coalesce(jsonb_agg(jsonb_build_object('cle', r.cle, 'valeur', r.valeur, 'maj', r.maj) order by r.cle), '[]'::jsonb)
                 from public.reglages_app r));
end $$;

-- Lignes utilisateurs (interne) : vraies personnes d'abord, comptes exclus ensuite.
create or replace function public.flair_lignes_utilisateurs(p_user uuid default null) returns setof jsonb
language sql stable security definer set search_path = '' as $$
  with pop as (select public.population_reelle() as id),
  t as (select f.* from public.flair_titres() f where p_user is null or f.user_id = p_user),
  st as (select t.user_id, count(*) filter (where t.note) as notes, count(*) filter (where t.note and t.fige) as verifiees,
           public.flair_part(count(*) filter (where t.recommande and t.aime), count(*) filter (where t.recommande)) as justesse
         from t group by t.user_id),
  u as (select au.*,
      case when au.id in (select id from pop) then null
           when exists (select 1 from public.admins a where a.user_id = au.id) then 'admin' else 'test' end as exclu
    from auth.users au where p_user is null or au.id = p_user)
  select jsonb_build_object('user_id', u.id, 'prenom', p.prenom, 'email', u.email, 'inscrit', u.created_at,
    'derniere_activite', greatest(u.last_sign_in_at,
        (select max(x.maj) from public.titres x where x.user_id = u.id),
        (select max(v.jour)::timestamptz from public.visites v where v.user_id = u.id),
        (select max(e.cree) from public.evenements e where e.user_id = u.id)),
    'notes', coalesce(st.notes, 0), 'verifiees', coalesce(st.verifiees, 0), 'justesse', st.justesse,
    'partenaire', (select q.prenom from public.profils q where q.user_id = p.partenaire),
    'avis', (select count(*) from public.retours r where r.user_id = u.id),
    'abonnement', null, 'exclu', u.exclu)
  from u left join public.profils p on p.user_id = u.id left join st on st.user_id = u.id
  order by u.exclu nulls first, u.created_at
$$;
revoke all on function public.flair_lignes_utilisateurs(uuid) from public, anon, authenticated;

create or replace function public.admin_utilisateurs() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exiger_admin_fort();
  return coalesce((select jsonb_agg(l.v order by l.i) from public.flair_lignes_utilisateurs(null) with ordinality as l(v, i)), '[]'::jsonb);
end $$;

create or replace function public.admin_fiche(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ligne jsonb;
begin
  perform public.exiger_admin_fort();
  select l.v into ligne from public.flair_lignes_utilisateurs(p_user) as l(v) limit 1;
  if ligne is null then raise exception 'utilisateur_inconnu'; end if;
  return ligne || jsonb_build_object(
    'predictions', coalesce((select jsonb_agg(jsonb_build_object('titre', x.titre, 'prevu', x.prev_m, 'reel', x.y,
                       'etoiles', x.etoiles, 'sur', x.sure, 'quand', x.quand) order by x.quand desc)
                     from (select f.* from public.flair_titres() f where f.user_id = p_user and f.note and f.fige
                           order by f.quand desc limit 10) x), '[]'::jsonb),
    'avis', coalesce((select jsonb_agg(jsonb_build_object('note', r.note, 'recommande', r.recommande, 'texte', r.texte,
                       'page', r.page, 'cree', r.cree) order by r.cree desc) from public.retours r where r.user_id = p_user), '[]'::jsonb));
end $$;

create or replace function public.admin_avis() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exiger_admin_fort();
  return coalesce((select jsonb_agg(jsonb_build_object('prenom', p.prenom, 'note', r.note, 'recommande', r.recommande,
             'texte', r.texte, 'page', r.page, 'cree', r.cree,
             'exclu', case when r.user_id in (select public.population_reelle()) then null
                           when exists (select 1 from public.admins a where a.user_id = r.user_id) then 'admin' else 'test' end)
           order by r.cree desc)
         from public.retours r left join public.profils p on p.user_id = r.user_id), '[]'::jsonb);
end $$;

create or replace function public.admin_controle() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exiger_admin_fort();
  return public.flair_controle();
end $$;

create or replace function public.admin_reglages() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exiger_admin_fort();
  return jsonb_build_object(
    'reglages', (select coalesce(jsonb_agg(jsonb_build_object('cle', r.cle, 'valeur', r.valeur, 'maj', r.maj) order by r.cle), '[]'::jsonb)
                 from public.reglages_app r),
    'journal', (select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'admin', p.prenom, 'action', j.action, 'cible', j.cible,
                   'details', j.details, 'cree', j.cree) order by j.cree desc, j.id desc), '[]'::jsonb)
                from (select * from public.journal_admin order by cree desc, id desc limit 50) j
                left join public.profils p on p.user_id = j.admin),
    'offre_100', jsonb_build_object('verifies', (select count(*) from auth.users au
                   where au.id in (select public.population_reelle()) and au.email_confirmed_at is not null), 'limite', 100));
end $$;

revoke all on function public.admin_sante() from public, anon;
revoke all on function public.admin_acquisition(int) from public, anon;
revoke all on function public.admin_retention() from public, anon;
revoke all on function public.admin_moteur() from public, anon;
revoke all on function public.admin_usage() from public, anon;
revoke all on function public.admin_revenus() from public, anon;
revoke all on function public.admin_utilisateurs() from public, anon;
revoke all on function public.admin_fiche(uuid) from public, anon;
revoke all on function public.admin_avis() from public, anon;
revoke all on function public.admin_controle() from public, anon;
revoke all on function public.admin_reglages() from public, anon;
grant execute on function public.admin_sante() to authenticated;
grant execute on function public.admin_acquisition(int) to authenticated;
grant execute on function public.admin_retention() to authenticated;
grant execute on function public.admin_moteur() to authenticated;
grant execute on function public.admin_usage() to authenticated;
grant execute on function public.admin_revenus() to authenticated;
grant execute on function public.admin_utilisateurs() to authenticated;
grant execute on function public.admin_fiche(uuid) to authenticated;
grant execute on function public.admin_avis() to authenticated;
grant execute on function public.admin_controle() to authenticated;
grant execute on function public.admin_reglages() to authenticated;
