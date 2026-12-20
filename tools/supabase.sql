-- BasmaRise CRM on Supabase (project formerly "Adam OS").
-- 1) WIPES every table, view and function in the public schema (old Adam OS data). This cannot be undone.
-- 2) Creates the BasmaRise CRM tables.
-- Run once in Supabase → SQL Editor → New query → paste → Run.

drop schema if exists public cascade;
create schema public;
grant usage on schema public to postgres, anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to postgres, service_role;
alter default privileges in schema public grant all on sequences to postgres, service_role;
alter default privileges in schema public grant all on functions to postgres, service_role;

-- One table per CRM collection. Each row is one record; its fields live in `data` (same shape the CRM already uses).
do $$
declare t text;
begin
  foreach t in array array['leads','clients','freelancers','tasks','payments','patients','outreach','settings'] loop
    execute format('create table public.%I (
      id text primary key,
      data jsonb not null default %L::jsonb,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    )', t, '{}');
    execute format('alter table public.%I enable row level security', t); -- no policies: only the server key can read/write
    execute format('create index %I on public.%I (updated_at desc)', t || '_updated_idx', t);
  end loop;
end $$;

-- Fast lookups the CRM and n8n need
create index leads_market_idx on public.leads ((data->>'market'));
create index leads_stage_idx on public.leads ((data->>'stage'));
create index leads_phone_idx on public.leads ((data->>'phone'));
create index leads_instagram_idx on public.leads (lower(data->>'instagram'));
