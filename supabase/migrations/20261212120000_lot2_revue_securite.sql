-- Lot 2 : corrections de la revue de sécurité (points importants 2, 3 et 4).
-- 2. reprise_lire : le verrou global (100 échecs en 10 min) permettait de bloquer toutes les reprises avec
--    10 requêtes par minute. Avec 50 bits d'aléa, 30 minutes de validité et un usage unique, la force brute reste
--    négligeable : plafond global relevé à 5 000 échecs en 10 min, plus 20 échecs par compte.
-- 3. Codes de partenaire : 6 signes hexadécimaux (24 bits) se devinaient. Nouveaux codes de 10 signes (40 bits),
--    tirés de gen_random_uuid (aléa cryptographique). Les codes existants sont renouvelés, SAUF celui du compte
--    admin (règle : aucune écriture dans les données d'Aubin) ; aucun couple n'est lié aujourd'hui.
-- 4. Données collectives : n'entrent que les vrais comptes (ni anonymes ni @example.com ; l'admin reste, car ses
--    notes nourrissent les recommandations de la famille). Un titre n'est rendu que s'il est noté par au moins
--    2 AUTRES personnes (décision du directeur : à 3, il ne resterait que 19 titres sur 156 pour la famille ; à 2,
--    41, et aucune note individuelle ne se déduit), et un compte anonyme reçoit un résultat vide. Le point de
--    départ commun exige au moins 3 modèles.

-- ---------- 2. Code de reprise ----------
alter table prive.reprise_echecs add column if not exists par uuid;
create index if not exists reprise_echecs_par_idx on prive.reprise_echecs (par, cree);

create or replace function prive.reprise_lire(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare c text; rep jsonb; moi uuid := auth.uid();
begin
  if (select count(*) from (select 1 from prive.reprise_echecs e
        where e.cree > now() - interval '10 minutes' limit 5000) x) >= 5000 then
    return null;
  end if;
  if moi is not null and (select count(*) from (select 1 from prive.reprise_echecs e
        where e.par = moi and e.cree > now() - interval '10 minutes' limit 20) x) >= 20 then
    return null;
  end if;
  c := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if char_length(c) = 10 then
    update prive.reprises r set prise = now()
    where r.code_hash = encode(sha256(convert_to(c, 'UTF8')), 'hex') and r.prise is null and r.expire > now()
    returning r.reponses into rep;
  end if;
  if rep is null then
    insert into prive.reprise_echecs (par) values (moi);
  end if;
  return rep;
end $$;
revoke all on function prive.reprise_lire(text) from public;
grant execute on function prive.reprise_lire(text) to anon, authenticated;

-- ---------- 3. Codes de partenaire de 10 signes ----------
alter table public.profils alter column code_partage set default upper(substr(md5(gen_random_uuid()::text), 1, 10));
update public.profils p set code_partage = upper(substr(md5(gen_random_uuid()::text), 1, 10))
where char_length(p.code_partage) < 10
  and p.partenaire is null
  and not exists (select 1 from public.profils q where q.partenaire = p.user_id)
  and not exists (select 1 from public.admins a where a.user_id = p.user_id);

-- ---------- 4. Données collectives ----------
create or replace function prive.contributeur(p_uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users u where u.id = p_uid
                 and not coalesce(u.is_anonymous, false) and lower(coalesce(u.email, '')) not like '%@example.com')
$$;
revoke all on function prive.contributeur(uuid) from public, anon, authenticated;

create or replace function public.signal_collectif()
returns table(cle text, n integer, ecart numeric, cf numeric, poids numeric)
language sql stable security definer set search_path = '' as $$
  with r as (select nc.user_id, nc.cle, avg(nc.y) as y from public.notes_communes nc
             where nc.y is not null and prive.contributeur(nc.user_id) group by nc.user_id, nc.cle),
  moy as (select user_id, avg(y) as m, count(*) as k from r group by user_id),
  moi as (select r.cle, r.y - mo.m as d from r join moy mo on mo.user_id = r.user_id where r.user_id = auth.uid()),
  autres as (select r.user_id, r.cle, r.y - mo.m as d from r join moy mo on mo.user_id = r.user_id where r.user_id <> auth.uid() and mo.k >= 5),
  sim as (
    select a.user_id,
      sum(a.d * moi.d) / nullif(sqrt(sum(a.d * a.d) * sum(moi.d * moi.d)), 0) * count(*)::numeric / (count(*) + 5) as s
    from autres a join moi on moi.cle = a.cle
    group by a.user_id having count(*) >= 3
  )
  select a.cle, count(*)::int as n, round(avg(a.d), 3) as ecart,
    round(sum(case when s.s > 0 then s.s * a.d end) / nullif(sum(case when s.s > 0 then s.s end), 0), 3) as cf,
    round(coalesce(sum(case when s.s > 0 then s.s end), 0), 3) as poids
  from autres a left join sim s on s.user_id = a.user_id
  where not exists (select 1 from moi where moi.cle = a.cle)
    and prive.contributeur(auth.uid())
  group by a.cle
  having count(*) >= 2
$$;

create or replace function public.prior_population() returns jsonb
language sql stable security definer set search_path = '' as $$
  with m as (
    select p.modele from public.profils p
    where p.user_id <> auth.uid() and p.modele is not null and coalesce((p.modele->>'n')::int, 0) >= 10
      and prive.contributeur(p.user_id) and prive.contributeur(auth.uid())
  ),
  k as (select key, value::numeric as v from m, jsonb_each_text(m.modele->'mu') where value ~ '^-?[0-9]+(\.[0-9]+)?$')
  select case when (select count(*) from m) < 3 then jsonb_build_object('n', 0, 'mu', '{}'::jsonb, 'sd', '{}'::jsonb)
  else jsonb_build_object('n', (select count(*) from m),
    'mu', coalesce((select jsonb_object_agg(key, round(avg_v, 3)) from (select key, avg(v) as avg_v from k group by key) a), '{}'::jsonb),
    'sd', coalesce((select jsonb_object_agg(key, round(coalesce(sd_v, 1), 3)) from (select key, stddev_samp(v) as sd_v from k group by key) b), '{}'::jsonb))
  end
$$;
