-- Lot 6, correctifs de la revue de sécurité :
-- 1 (grave) lier_partenaire refuse une personne bloquée (dans un sens ou dans l'autre), sinon le lien de couple contourne le blocage.
-- 2 groupe_rejoindre répond comme un code inconnu si un membre du groupe est bloqué avec moi (les groupes déjà communs restent : limite documentée).
-- 4 bloquer prend les mêmes verrous que ajouter_ami, et ajouter_ami revérifie le blocage après ses verrous.
create or replace function prive.lier_partenaire(code text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare autre uuid; moi uuid := auth.uid(); nom text;
begin
  if moi is null then raise exception 'non connecté'; end if;
  if not prive.verifie(moi) then raise exception 'email_non_verifie' using errcode = '42501'; end if;
  select user_id, prenom into autre, nom from public.profils where code_partage = upper(trim(code));
  if autre is null or autre = moi or prive.est_bloque(moi, autre) then raise exception 'code inconnu'; end if;
  if not prive.verifie(autre) then raise exception 'email_non_verifie' using errcode = '42501'; end if;
  update public.profils set partenaire = autre, maj = now() where user_id = moi;
  update public.profils set partenaire = moi, maj = now() where user_id = autre;
  return nom;
end $$;
revoke all on function prive.lier_partenaire(text) from public, anon;
grant execute on function prive.lier_partenaire(text) to authenticated;

create or replace function prive.groupe_rejoindre(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_id uuid; v_nom text;
begin
  perform prive.exiger_social(moi);
  perform prive.limite_verifier(moi, 'code_groupe', 20, interval '1 hour');
  select g.id, g.nom into v_id, v_nom from public.groupes g where g.code = upper(btrim(coalesce(p_code, '')));
  if v_id is null then
    perform prive.limite_noter(moi, 'code_groupe');
    return null;
  end if;
  perform pg_advisory_xact_lock(hashtext('flair_groupe_' || v_id::text));
  if exists (select 1 from public.groupe_membres m where m.groupe = v_id and m.user_id = moi) then
    return jsonb_build_object('id', v_id, 'nom', v_nom);
  end if;
  if exists (select 1 from public.groupe_membres m where m.groupe = v_id and prive.est_bloque(moi, m.user_id)) then
    perform prive.limite_noter(moi, 'code_groupe');
    return null;
  end if;
  perform pg_advisory_xact_lock(hashtext('flair_groupes_' || moi::text));
  if (select count(*) from public.groupe_membres m where m.user_id = moi) >= 5 then raise exception 'trop_de_groupes'; end if;
  if (select count(*) from public.groupe_membres m where m.groupe = v_id) >= 8 then raise exception 'groupe_plein'; end if;
  insert into public.groupe_membres (groupe, user_id, role) values (v_id, moi, 'membre');
  return jsonb_build_object('id', v_id, 'nom', v_nom);
end $$;
revoke all on function prive.groupe_rejoindre(text) from public, anon;
grant execute on function prive.groupe_rejoindre(text) to authenticated;

create or replace function prive.bloquer(p_user uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
  perform prive.exiger_verifie(moi);
  if p_user is null or p_user = moi then raise exception 'blocage_invalide'; end if;
  if not exists (select 1 from public.profils p where p.user_id = p_user) then raise exception 'blocage_invalide'; end if;
  perform pg_advisory_xact_lock(hashtext('flair_amis_' || least(moi, p_user)::text));
  perform pg_advisory_xact_lock(hashtext('flair_amis_' || greatest(moi, p_user)::text));
  perform pg_advisory_xact_lock(hashtext('flair_blocages_' || moi::text));
  if not exists (select 1 from prive.blocages b where b.bloqueur = moi and b.bloque = p_user) then
    if (select count(*) from prive.blocages b where b.bloqueur = moi) >= 200 then raise exception 'trop_de_blocages'; end if;
    insert into prive.blocages (bloqueur, bloque) values (moi, p_user);
  end if;
  delete from public.amis x where x.a = least(moi, p_user) and x.b = greatest(moi, p_user);
  update public.profils p set partenaire = null, maj = now()
  where (p.user_id = moi and p.partenaire = p_user) or (p.user_id = p_user and p.partenaire = moi);
end $$;
revoke all on function prive.bloquer(uuid) from public, anon;
grant execute on function prive.bloquer(uuid) to authenticated;

create or replace function prive.ajouter_ami(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare moi uuid := auth.uid(); v_autre uuid; v_nom text; v_ajout int;
begin
  perform prive.exiger_social(moi);
  perform prive.limite_verifier(moi, 'code_ami', 20, interval '1 hour');
  select p.user_id, p.prenom into v_autre, v_nom from public.profils p
  where p.code_ami = upper(btrim(coalesce(p_code, ''))) and p.code_ami is not null;
  if v_autre is null or v_autre = moi then
    perform prive.limite_noter(moi, 'code_ami');
    return null;
  end if;
  perform pg_advisory_xact_lock(hashtext('flair_amis_' || least(moi, v_autre)::text));
  perform pg_advisory_xact_lock(hashtext('flair_amis_' || greatest(moi, v_autre)::text));
  if prive.est_bloque(moi, v_autre) then
    perform prive.limite_noter(moi, 'code_ami');
    return null;
  end if;
  if not prive.verifie(v_autre) then raise exception 'email_non_verifie' using errcode = '42501'; end if;
  if exists (select 1 from public.amis x where x.a = least(moi, v_autre) and x.b = greatest(moi, v_autre)) then
    return jsonb_build_object('ami', v_autre, 'prenom', v_nom, 'deja', true);
  end if;
  if (select count(*) from public.amis x where x.a = moi or x.b = moi) >= 200
     or (select count(*) from public.amis x where x.a = v_autre or x.b = v_autre) >= 200 then
    raise exception 'trop_d_amis';
  end if;
  insert into public.amis (a, b) values (least(moi, v_autre), greatest(moi, v_autre)) on conflict do nothing;
  get diagnostics v_ajout = row_count;
  return jsonb_build_object('ami', v_autre, 'prenom', v_nom, 'deja', v_ajout = 0);
end $$;
revoke all on function prive.ajouter_ami(text) from public, anon;
grant execute on function prive.ajouter_ami(text) to authenticated;
