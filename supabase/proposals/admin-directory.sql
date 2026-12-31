-- Review and rehearse on an isolated restore only. Requires existing admin_users and audit_logs.
begin;
alter table public.admin_users drop constraint admin_users_role_check,
  add constraint admin_users_role_check check(role in
    ('super_admin','cs_admin','cdft_admin','viscom_admin','marketing_admin','accounts_admin')),
  add column view_only boolean not null default false,
  add column suspended boolean not null default false,
  add column access_version uuid not null default gen_random_uuid(),
  add constraint admin_state check(not (is_active and suspended) and not (role='super_admin' and view_only));
-- All administration goes through Express. Remove direct browser writes, including inherited grants.
revoke insert,update,delete,truncate on public.admin_users,public.audit_logs from public,anon,authenticated;
create function public.manage_admin_access(actor uuid,target uuid,operation text,expected uuid,profile jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r text := profile->>'role';
  state text := profile->>'status';
  limited boolean := (profile->>'view_only')::boolean;
begin
  lock table public.admin_users in share row exclusive mode;
  if not exists(select 1 from public.admin_users where id=actor and role='super_admin' and is_active and not view_only)
    or (actor=target and operation<>'REVOKED') then raise exception 'Unauthorized'; end if;
  if operation='CREATED' then
    if not exists(select 1 from auth.users where id=target and lower(email)=lower(profile->>'email'))
      then raise exception 'Identity mismatch'; end if;
    insert into public.admin_users(id,full_name,email,role,department,view_only)
      values(target,profile->>'full_name',profile->>'email',r,profile->>'department',limited);
  elsif operation='UPDATED' and state in ('active','suspended','inactive') then
    update public.admin_users set role=r,department=profile->>'department',view_only=limited,
      is_active=state='active',suspended=state='suspended',access_version=gen_random_uuid(),updated_at=now()
      where id=target and access_version=expected;
    if not found then raise exception 'Stale account'; end if;
  elsif operation in ('REVOKED','RECOVERY') then
    update public.admin_users set access_version=gen_random_uuid(),updated_at=now()
      where id=target and access_version=expected;
    if not found then raise exception 'Stale account'; end if;
  else raise exception 'Invalid operation'; end if;
  if not exists(select 1 from public.admin_users where role='super_admin' and is_active)
    then raise exception 'Last administrator'; end if;
  insert into public.audit_logs(admin_id,action,entity_type,entity_id,metadata)
    values(actor,'ADMIN_'||operation,'admin_user',target::text,
      jsonb_build_object('role',r,'status',state,'viewOnly',limited));
end $$;
revoke all on function public.manage_admin_access(uuid,uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.manage_admin_access(uuid,uuid,text,uuid,jsonb) to service_role;
commit;
