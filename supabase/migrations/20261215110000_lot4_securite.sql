-- Lot 4 : correctifs de la revue de sécurité (D1, D2, D3, D4, D6, D7, D8, D10). Idempotent (remplacements gardés).
-- D1 groupe_contraintes : sous 3 membres, listes vides (sinon on déduit « qui » par différence avec ses propres titres).
-- D2 ami_fiche / gouts_communs : « communs » arrondi à 5, pourcentage à 5 %, 60 appels par heure.
-- D3 nouveau_code_ami() : changer son code d'ami (coupe les liens de carte publiés).
-- D4 invitation_info : plafond par adresse (30 par 10 min) et plafond global relevé à 3000.
-- D6 couple_balayage : compte vérifié, 3000 lignes au plus par personne.
-- D7 publier_partage : avatar sans lien ni adresse. D8 propriétés d'événements du lot 4 : codes courts seulement.
-- D10 groupes : un départ ou une suppression de compte promeut un créateur ou supprime le groupe vide.

do $$ declare d text; begin
  -- D1
  d := pg_get_functiondef('prive.groupe_contraintes(uuid)'::regprocedure);
  if position('membres_min' in d) = 0 then
    d := replace(d, E'  return jsonb_build_object(\n    ''membres''',
      E'  if (select count(*) from public.groupe_membres m where m.groupe = p_id) < 3 then -- membres_min\n    return jsonb_build_object(''membres'', coalesce((select jsonb_agg(jsonb_build_object(''user'', m.user_id, ''prenom'', p.prenom) order by m.depuis, m.user_id) from public.groupe_membres m left join public.profils p on p.user_id = m.user_id where m.groupe = p_id), ''[]''::jsonb), ''a_eviter'', ''[]''::jsonb, ''deja_vus'', ''[]''::jsonb);\n  end if;\n  return jsonb_build_object(\n    ''membres''');
    execute d;
  end if;
  -- D2 ami_fiche
  d := pg_get_functiondef('prive.ami_fiche(uuid)'::regprocedure);
  if position('limite_noter' in d) = 0 then
    d := replace(d, 'language plpgsql stable', 'language plpgsql volatile');
    d := replace(d, E'  perform prive.exiger_verifie(moi);\n', E'  perform prive.exiger_verifie(moi);\n  perform prive.limite_verifier(moi, ''fiche'', 60, interval ''1 hour'');\n  perform prive.limite_noter(moi, ''fiche'');\n');
    d := replace(d, '''communs'', coalesce(v_n, 0),', '''communs'', (coalesce(v_n, 0) / 5) * 5,');
    d := replace(d, 'then v_pct end);', 'then (round(v_pct / 5.0) * 5)::int end);');
    execute d;
  end if;
  -- D2 gouts_communs
  d := pg_get_functiondef('prive.gouts_communs(uuid)'::regprocedure);
  if position('limite_noter' in d) = 0 then
    d := replace(d, 'language plpgsql stable', 'language plpgsql volatile');
    d := replace(d, E'  perform prive.exiger_verifie(moi);\n', E'  perform prive.exiger_verifie(moi);\n  perform prive.limite_verifier(moi, ''fiche'', 60, interval ''1 hour'');\n  perform prive.limite_noter(moi, ''fiche'');\n');
    d := replace(d, 'case when coalesce(v_n, 0) >= 5 then v_pct end, ''n'', coalesce(v_n, 0))', 'case when coalesce(v_n, 0) >= 5 then (round(v_pct / 5.0) * 5)::int end, ''n'', (coalesce(v_n, 0) / 5) * 5)');
    execute d;
  end if;
  -- D4
  d := pg_get_functiondef('prive.invitation_info(text)'::regprocedure);
  if position('invitation_ip' in d) = 0 then
    d := replace(d, E'  perform prive.limite_verifier(null, ''invitation'', 300, interval ''10 minutes'');\n  perform prive.limite_noter(null, ''invitation'');',
      E'  v_ip := md5(coalesce(split_part(coalesce(nullif(current_setting(''request.headers'', true), ''''), ''{}'')::json->>''x-forwarded-for'', '','', 1), ''''))::uuid;\n  perform prive.limite_verifier(v_ip, ''invitation_ip'', 30, interval ''10 minutes'');\n  perform prive.limite_verifier(null, ''invitation'', 3000, interval ''10 minutes'');\n  perform prive.limite_noter(v_ip, ''invitation_ip'');\n  perform prive.limite_noter(null, ''invitation'');');
    d := replace(d, 'declare v_code text', 'declare v_ip uuid; v_code text');
    execute d;
  end if;
  -- D7
  d := pg_get_functiondef('prive.publier_partage(jsonb)'::regprocedure);
  if position('avatar_sain' in d) = 0 then
    d := replace(d, E'  select coalesce(jsonb_object_agg', E'  if (p_partage->''avatar'')::text ~* ''(https?:|//|@)'' then raise exception ''partage_invalide''; end if; -- avatar_sain\n  select coalesce(jsonb_object_agg');
    execute d;
  end if;
end $$;

-- Les relais public de ces deux fonctions écrivent maintenant (limite) : volatils.
create or replace function public.ami_fiche(p_ami uuid) returns jsonb
language sql volatile security invoker set search_path = '' as $$ select prive.ami_fiche(p_ami) $$;
create or replace function public.gouts_communs(p_autre uuid) returns jsonb
language sql volatile security invoker set search_path = '' as $$ select prive.gouts_communs(p_autre) $$;

-- D3 : nouveau code d'ami (l'ancien cesse de fonctionner).
create or replace function prive.nouveau_code_ami() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
  perform prive.exiger_verifie(moi);
  update public.profils p set code_ami = null where p.user_id = moi;
  return prive.mon_code_ami();
end $$;
revoke all on function prive.nouveau_code_ami() from public, anon;
grant execute on function prive.nouveau_code_ami() to authenticated;
create or replace function public.nouveau_code_ami() returns text
language sql volatile security invoker set search_path = '' as $$ select prive.nouveau_code_ami() $$;
revoke all on function public.nouveau_code_ami() from public, anon;
grant execute on function public.nouveau_code_ami() to authenticated;

-- D6 : balayage réservé aux comptes vérifiés, 3000 lignes au plus.
create or replace function prive.balayage_garde() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not prive.verifie(new.user_id) then raise exception 'email_non_verifie' using errcode = '42501'; end if;
  if tg_op = 'INSERT' and (select count(*) from public.couple_balayage b where b.user_id = new.user_id) >= 3000 then
    raise exception 'trop_de_lignes';
  end if;
  return new;
end $$;
revoke all on function prive.balayage_garde() from public, anon, authenticated;
drop trigger if exists balayage_garde on public.couple_balayage;
create trigger balayage_garde before insert or update on public.couple_balayage
  for each row execute function prive.balayage_garde();

-- D10 : départ ou suppression de compte dans un groupe.
create or replace function prive.groupe_apres_depart() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare v_suivant uuid;
begin
  if not exists (select 1 from public.groupes g where g.id = old.groupe) then return old; end if;
  select m.user_id into v_suivant from public.groupe_membres m where m.groupe = old.groupe order by m.depuis, m.user_id limit 1;
  if v_suivant is null then
    delete from public.groupes g where g.id = old.groupe;
  elsif old.role = 'createur' and not exists (select 1 from public.groupe_membres m where m.groupe = old.groupe and m.role = 'createur') then
    update public.groupe_membres m set role = 'createur' where m.groupe = old.groupe and m.user_id = v_suivant;
    update public.groupes g set cree_par = v_suivant where g.id = old.groupe;
  end if;
  return old;
end $$;
revoke all on function prive.groupe_apres_depart() from public, anon, authenticated;
drop trigger if exists groupe_apres_depart on public.groupe_membres;
create trigger groupe_apres_depart after delete on public.groupe_membres
  for each row execute function prive.groupe_apres_depart();

-- D8 : les propriétés texte du lot 4 sont des codes courts (jamais une adresse ou une phrase).
do $$ declare d text; begin
  d := pg_get_functiondef('prive.evenement(text,jsonb,text,text)'::regprocedure);
  if position('codes_courts' in d) = 0 then
    d := replace(d, E'(jsonb_typeof(v) = ''string'' and char_length(v #>> ''{}'') <= 40));',
      E'(jsonb_typeof(v) = ''string'' and char_length(v #>> ''{}'') <= 40\n         and (k <> all (array[''raison'', ''canal'', ''modele'', ''format'', ''source'', ''via'']) or (v #>> ''{}'') ~ ''^[a-z0-9_:.-]{1,40}$'')) -- codes_courts\n    );');
    execute d;
  end if;
end $$;
