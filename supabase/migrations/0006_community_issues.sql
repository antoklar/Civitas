-- Civitas: Community Issues (V5).
--
-- Residents report local problems (potholes, broken lights, flooding...) with
-- an optional photo and a map pin; neighbors upvote; reporters earn points.
--
-- Tables
--   issues          one row per report; public to read
--   issue_votes     one upvote per user per issue
--   issue_updates   status history (written by V8 government accounts; read
--                   publicly here so residents can follow progress)
-- Storage
--   issue-photos    public-read bucket; users upload only into their own folder
-- Functions
--   my_points()     the signed-in user's civic points
--
-- Run once in the Supabase SQL Editor before merging the Community Issues PR.
-- Safe to re-run.

-- ── issues ────────────────────────────────────────────────────────────────
create table if not exists public.issues (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 4 and 120),
  description text check (char_length(description) <= 2000),
  category text not null check (category in (
    'roads', 'lighting', 'water', 'trash', 'parks', 'safety', 'traffic', 'accessibility', 'other'
  )),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  place_label text check (char_length(place_label) <= 200),
  photo_path text,
  status text not null default 'open' check (status in ('open', 'acknowledged', 'in_progress', 'resolved', 'closed')),
  upvote_count int not null default 0,
  hidden boolean not null default false,       -- set by moderators (service role / V8)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists issues_geo_idx on public.issues (lat, lng);
create index if not exists issues_created_idx on public.issues (created_at desc);
create index if not exists issues_user_idx on public.issues (user_id);

-- ── issue_votes ───────────────────────────────────────────────────────────
create table if not exists public.issue_votes (
  issue_id uuid not null references public.issues(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (issue_id, user_id)
);

-- Keep issues.upvote_count in sync. security definer so voters can bump a
-- counter on someone else's row without having update rights on it.
create or replace function public.issue_votes_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.issues set upvote_count = upvote_count + 1 where id = new.issue_id;
  elsif tg_op = 'DELETE' then
    update public.issues set upvote_count = greatest(upvote_count - 1, 0) where id = old.issue_id;
  end if;
  return null;
end $$;

drop trigger if exists issue_votes_count_trg on public.issue_votes;
create trigger issue_votes_count_trg
  after insert or delete on public.issue_votes
  for each row execute function public.issue_votes_count();

-- No voting on your own report.
create or replace function public.issue_votes_not_own() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.issues where id = new.issue_id and user_id = new.user_id) then
    raise exception 'You cannot upvote your own report';
  end if;
  return new;
end $$;

drop trigger if exists issue_votes_not_own_trg on public.issue_votes;
create trigger issue_votes_not_own_trg
  before insert on public.issue_votes
  for each row execute function public.issue_votes_not_own();

-- ── issue_updates (status history) ────────────────────────────────────────
create table if not exists public.issue_updates (
  id bigserial primary key,
  issue_id uuid not null references public.issues(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  author_label text not null default 'Civitas',  -- e.g. "City of Round Rock Public Works"
  status text not null check (status in ('open', 'acknowledged', 'in_progress', 'resolved', 'closed')),
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists issue_updates_issue_idx on public.issue_updates (issue_id, created_at);

-- ── Grants (checked before RLS; see 0001) ─────────────────────────────────
grant select on public.issues, public.issue_votes, public.issue_updates to anon, authenticated;
grant insert, delete on public.issues to authenticated;
-- Residents may edit only the text of their own report, never status/counts.
grant update (title, description, category, place_label, updated_at) on public.issues to authenticated;
grant insert, delete on public.issue_votes to authenticated;
grant all on public.issues, public.issue_votes, public.issue_updates to service_role;
grant usage, select on sequence public.issue_updates_id_seq to service_role;

-- ── RLS ───────────────────────────────────────────────────────────────────
alter table public.issues enable row level security;
alter table public.issue_votes enable row level security;
alter table public.issue_updates enable row level security;

drop policy if exists "Visible issues are public" on public.issues;
create policy "Visible issues are public"
  on public.issues for select
  using (not hidden or auth.uid() = user_id);

drop policy if exists "Users report issues as themselves" on public.issues;
create policy "Users report issues as themselves"
  on public.issues for insert
  with check (auth.uid() = user_id and status = 'open' and upvote_count = 0 and not hidden);

drop policy if exists "Users edit their own issues" on public.issues;
create policy "Users edit their own issues"
  on public.issues for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users delete their own issues" on public.issues;
create policy "Users delete their own issues"
  on public.issues for delete
  using (auth.uid() = user_id);

drop policy if exists "Votes are public" on public.issue_votes;
create policy "Votes are public"
  on public.issue_votes for select using (true);

drop policy if exists "Users vote as themselves" on public.issue_votes;
create policy "Users vote as themselves"
  on public.issue_votes for insert with check (auth.uid() = user_id);

drop policy if exists "Users remove their own votes" on public.issue_votes;
create policy "Users remove their own votes"
  on public.issue_votes for delete using (auth.uid() = user_id);

drop policy if exists "Status history is public" on public.issue_updates;
create policy "Status history is public"
  on public.issue_updates for select using (true);
-- Inserts come from V8 government accounts (added in that migration) or the
-- service role.

-- ── Points ────────────────────────────────────────────────────────────────
-- 10 per report, 2 per upvote your reports receive, 25 per report resolved.
-- Reports later hidden by moderators earn nothing.
create or replace function public.my_points() returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum(10 + 2 * upvote_count + case when status = 'resolved' then 25 else 0 end), 0)::int
  from public.issues
  where user_id = auth.uid() and not hidden;
$$;
revoke all on function public.my_points() from public;
grant execute on function public.my_points() to authenticated;

-- ── Photo storage ─────────────────────────────────────────────────────────
-- 5 MB cap; the app resizes to ≤1600px JPEG (which also strips GPS metadata)
-- before upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('issue-photos', 'issue-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "Issue photos are public" on storage.objects;
create policy "Issue photos are public"
  on storage.objects for select
  using (bucket_id = 'issue-photos');

drop policy if exists "Users upload issue photos to their own folder" on storage.objects;
create policy "Users upload issue photos to their own folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'issue-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users delete their own issue photos" on storage.objects;
create policy "Users delete their own issue photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'issue-photos' and (storage.foldername(name))[1] = auth.uid()::text);
