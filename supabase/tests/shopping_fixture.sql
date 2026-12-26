-- Disposable PostgreSQL only: minimal stand-in for the Supabase auth schema.
create role authenticated;
create role anon;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as 'select current_setting(''request.jwt.claim.sub'')::uuid';
grant usage on schema auth to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');
