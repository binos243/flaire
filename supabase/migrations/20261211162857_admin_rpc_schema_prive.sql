-- Conseiller sécurité (lints 0028 et 0029) : le code « security definer » des RPC du lot 0 passe dans le schéma
-- « prive », non exposé par l'API. Les fonctions publiques gardent les mêmes noms, signatures et droits d'appel,
-- et deviennent de simples relais « security invoker ». La garde exiger_admin_fort() reste dans chaque fonction privée.
create schema if not exists prive;
revoke all on schema prive from public;
grant usage on schema prive to anon, authenticated;

alter function public.evenement(text, jsonb, text, text) set schema prive;
alter function public.admin_set_reglage(text, boolean) set schema prive;
alter function public.admin_sante() set schema prive;
alter function public.admin_acquisition(int) set schema prive;
alter function public.admin_retention() set schema prive;
alter function public.admin_moteur() set schema prive;
alter function public.admin_usage() set schema prive;
alter function public.admin_revenus() set schema prive;
alter function public.admin_utilisateurs() set schema prive;
alter function public.admin_fiche(uuid) set schema prive;
alter function public.admin_avis() set schema prive;
alter function public.admin_controle() set schema prive;
alter function public.admin_reglages() set schema prive;

revoke all on all functions in schema prive from public, anon, authenticated;
grant execute on function prive.evenement(text, jsonb, text, text) to anon, authenticated;
grant execute on function prive.admin_set_reglage(text, boolean), prive.admin_sante(), prive.admin_acquisition(int),
  prive.admin_retention(), prive.admin_moteur(), prive.admin_usage(), prive.admin_revenus(), prive.admin_utilisateurs(),
  prive.admin_fiche(uuid), prive.admin_avis(), prive.admin_controle(), prive.admin_reglages() to authenticated;

create function public.evenement(p_nom text, p_props jsonb default '{}'::jsonb, p_source text default null, p_appareil text default null)
returns void language sql volatile security invoker set search_path = '' as $$ select prive.evenement(p_nom, p_props, p_source, p_appareil) $$;
create function public.admin_set_reglage(p_cle text, p_valeur boolean) returns jsonb
language sql volatile security invoker set search_path = '' as $$ select prive.admin_set_reglage(p_cle, p_valeur) $$;
create function public.admin_sante() returns jsonb language sql stable security invoker set search_path = '' as $$ select prive.admin_sante() $$;
create function public.admin_acquisition(p_jours int default 30) returns jsonb
language sql stable security invoker set search_path = '' as $$ select prive.admin_acquisition(p_jours) $$;
create function public.admin_retention() returns jsonb language sql stable security invoker set search_path = '' as $$ select prive.admin_retention() $$;
create function public.admin_moteur() returns jsonb language sql stable security invoker set search_path = '' as $$ select prive.admin_moteur() $$;
create function public.admin_usage() returns jsonb language sql stable security invoker set search_path = '' as $$ select prive.admin_usage() $$;
create function public.admin_revenus() returns jsonb language sql stable security invoker set search_path = '' as $$ select prive.admin_revenus() $$;
create function public.admin_utilisateurs() returns jsonb language sql stable security invoker set search_path = '' as $$ select prive.admin_utilisateurs() $$;
create function public.admin_fiche(p_user uuid) returns jsonb language sql stable security invoker set search_path = '' as $$ select prive.admin_fiche(p_user) $$;
create function public.admin_avis() returns jsonb language sql stable security invoker set search_path = '' as $$ select prive.admin_avis() $$;
create function public.admin_controle() returns jsonb language sql stable security invoker set search_path = '' as $$ select prive.admin_controle() $$;
create function public.admin_reglages() returns jsonb language sql stable security invoker set search_path = '' as $$ select prive.admin_reglages() $$;

revoke all on function public.evenement(text, jsonb, text, text) from public;
grant execute on function public.evenement(text, jsonb, text, text) to anon, authenticated;
revoke all on function public.admin_set_reglage(text, boolean), public.admin_sante(), public.admin_acquisition(int),
  public.admin_retention(), public.admin_moteur(), public.admin_usage(), public.admin_revenus(), public.admin_utilisateurs(),
  public.admin_fiche(uuid), public.admin_avis(), public.admin_controle(), public.admin_reglages() from public, anon;
grant execute on function public.admin_set_reglage(text, boolean), public.admin_sante(), public.admin_acquisition(int),
  public.admin_retention(), public.admin_moteur(), public.admin_usage(), public.admin_revenus(), public.admin_utilisateurs(),
  public.admin_fiche(uuid), public.admin_avis(), public.admin_controle(), public.admin_reglages() to authenticated;
