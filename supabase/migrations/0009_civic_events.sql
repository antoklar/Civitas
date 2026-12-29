-- Civitas: Civic Meetings Calendar (V8.6).
--
-- Public meetings, hearings, town halls and election dates. Posted by
-- verified government staff for their own jurisdiction, or by Civitas
-- admins anywhere (see gov_accounts in 0008). Every event links to an
-- official source page.
--
-- `jurisdiction` is the place name as residents know it ("Round Rock",
-- "Williamson County"), matching local_officials.jurisdiction so the
-- dashboard can show a resident the meetings for the places they live.
--
-- Run once in the Supabase SQL Editor before merging the Meetings Calendar
-- PR. Requires 0008. Safe to re-run.

create table if not exists public.civic_events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 4 and 160),
  body_name text not null check (char_length(body_name) between 2 and 120),   -- e.g. "Round Rock City Council"
  kind text not null check (kind in ('meeting', 'hearing', 'town_hall', 'election', 'other')),
  jurisdiction text not null check (char_length(jurisdiction) between 2 and 80),
  state text not null default 'TX' check (state ~ '^[A-Z]{2}$'),
  starts_at timestamptz not null,
  ends_at timestamptz check (ends_at is null or ends_at > starts_at),
  location text check (char_length(location) <= 200),
  description text check (char_length(description) <= 1500),
  agenda_url text check (agenda_url is null or agenda_url ~ '^https://'),
  stream_url text check (stream_url is null or stream_url ~ '^https://'),
  source_url text not null check (source_url ~ '^https://'),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists civic_events_upcoming_idx on public.civic_events (starts_at);
create index if not exists civic_events_juris_idx on public.civic_events (state, jurisdiction, starts_at);

-- Staff may post only for their own jurisdiction; admins anywhere.
-- gov_accounts.jurisdiction is "Round Rock, TX"-style; compare on the place
-- name before the comma.
create or replace function public.gov_can_post_event(p_jurisdiction text, p_state text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.gov_accounts g
    where g.user_id = auth.uid()
      and (g.role = 'admin'
           or (lower(trim(split_part(g.jurisdiction, ',', 1))) = lower(trim(p_jurisdiction))
               and upper(coalesce(nullif(trim(split_part(g.jurisdiction, ',', 2)), ''), p_state)) = upper(p_state)))
  );
$$;
grant execute on function public.gov_can_post_event(text, text) to authenticated;

grant select on public.civic_events to anon, authenticated;
grant insert, update, delete on public.civic_events to authenticated;
grant all on public.civic_events to service_role;

alter table public.civic_events enable row level security;

drop policy if exists "Civic events are public" on public.civic_events;
create policy "Civic events are public"
  on public.civic_events for select using (true);

drop policy if exists "Staff post events for their jurisdiction" on public.civic_events;
create policy "Staff post events for their jurisdiction"
  on public.civic_events for insert
  with check (created_by = auth.uid() and public.gov_can_post_event(jurisdiction, state));

drop policy if exists "Staff edit events for their jurisdiction" on public.civic_events;
create policy "Staff edit events for their jurisdiction"
  on public.civic_events for update
  using (public.gov_can_post_event(jurisdiction, state))
  with check (public.gov_can_post_event(jurisdiction, state));

drop policy if exists "Staff delete events for their jurisdiction" on public.civic_events;
create policy "Staff delete events for their jurisdiction"
  on public.civic_events for delete
  using (public.gov_can_post_event(jurisdiction, state));
