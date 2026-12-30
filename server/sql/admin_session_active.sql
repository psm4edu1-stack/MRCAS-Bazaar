-- D2 review only. Required before enabling Supabase admin access.
begin;
create function public.admin_session_active(session_uuid uuid, user_uuid uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from auth.sessions s
    where s.id = session_uuid and s.user_id = user_uuid
      and (s.not_after is null or s.not_after > now()));
$$;
revoke all on function public.admin_session_active(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_session_active(uuid, uuid) to service_role;
commit;
