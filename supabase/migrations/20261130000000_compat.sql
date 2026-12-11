-- Compatibility shim: lets the same migrations run on Supabase and on plain PostgreSQL (local dev / CI).
-- On Supabase every object below already exists, so each statement is a no-op there.

create extension if not exists pgcrypto;
create extension if not exists btree_gist;
create extension if not exists citext;

-- Supabase's API roles. Managed PostgreSQL hosts without CREATEROLE (e.g. some PaaS databases) cannot create
-- them; there is no public data API on such hosts, so the API-role grants and policies are skipped there
-- (see the `-- @if-roles` sections, evaluated by scripts/migrate-lib.ts).
do $$
declare
  r text;
begin
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    if not exists (select 1 from pg_roles where rolname = r) then
      begin
        execute format('create role %I nologin noinherit', r);
      exception when insufficient_privilege then
        raise notice 'cannot create role % (no CREATEROLE); API-role grants and policies will be skipped', r;
      end;
    end if;
  end loop;
  -- Supabase's service_role bypasses RLS; mirror that where permitted (the app itself never uses this role).
  begin
    if exists (select 1 from pg_roles where rolname = 'service_role' and not rolbypassrls) then
      execute 'alter role service_role bypassrls';
    end if;
  exception when insufficient_privilege then
    raise notice 'cannot grant BYPASSRLS to service_role';
  end;
end
$$;

do $$
begin
  if not exists (select 1 from pg_namespace where nspname = 'auth') then
    execute 'create schema auth';
  end if;
end
$$;

do $$
begin
  -- Supabase provides auth.uid(); plain Postgres gets an equivalent that reads the JWT claim setting.
  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'auth' and p.proname = 'uid'
  ) then
    execute $fn$
      create function auth.uid() returns uuid
      language sql stable
      as $body$
        select nullif(
          coalesce(
            current_setting('request.jwt.claim.sub', true),
            (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
          ),
          ''
        )::uuid
      $body$
    $fn$;
  end if;
end
$$;

-- Mirror Supabase's default privileges so Row Level Security behaves identically on plain Postgres:
-- API roles can reach tables, and RLS policies decide which rows (if any) they see.
-- @if-roles anon authenticated service_role
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
alter default privileges in schema public grant usage, select on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
-- @end-if-roles
