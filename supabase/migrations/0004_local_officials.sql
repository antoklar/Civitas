-- Civitas: local (city/county) officials table.
--
-- Read-only for the public: the app reads it with the anon and authenticated
-- keys. Writes happen server-side with the service_role key, which bypasses
-- RLS, so no insert/update/delete policies are defined here.
--
-- Not yet run. Apply in the Supabase SQL Editor for the project
-- (https://mhcupdxtgvhmxnddshhd.supabase.co) once reviewed.

create table if not exists public.local_officials (
  id serial primary key,
  external_id text unique,
  name text not null,
  office text not null,
  party text,
  jurisdiction text,
  jurisdiction_type text not null check (jurisdiction_type in ('city', 'county')),
  state text not null default 'TX',
  seat text,
  term_ends date,
  phone text,
  email text,
  url text,
  photo_url text,
  source_url text not null,
  verified_on date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.local_officials enable row level security;

drop policy if exists "Anyone can view local officials" on public.local_officials;
create policy "Anyone can view local officials"
  on public.local_officials for select
  using (true);

-- RLS does not grant table access by itself. Postgres checks GRANTs first,
-- and tables created via SQL are not auto-granted to the API roles.
grant select on public.local_officials to anon, authenticated;
grant all on public.local_officials to service_role;
grant usage, select on sequence public.local_officials_id_seq to service_role;
