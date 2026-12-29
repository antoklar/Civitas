-- Civitas: Government Dashboard (V8).
--
-- Verified government staff can post status updates on community issues
-- inside their jurisdiction, and moderate (hide/unhide) reports there.
-- Civitas admins can do this everywhere and also review flagged Civil
-- Discourse arguments.
--
-- Accounts are granted by hand, by Anthony, in the SQL editor after
-- verifying the person works for that government (official email domain,
-- phone call to the office, etc.). Example (a staff member must sign up on
-- civitasus.com first):
--
--   insert into public.gov_accounts (user_id, role, display_label, jurisdiction,
--                                    min_lat, max_lat, min_lng, max_lng)
--   select id, 'staff', 'City of Round Rock Public Works', 'Round Rock, TX',
--          30.45, 30.58, -97.78, -97.58
--   from auth.users where email = 'someone@roundrocktexas.gov';
--
--   -- Civitas admin (global, can moderate discourse):
--   insert into public.gov_accounts (user_id, role, display_label, jurisdiction)
--   select id, 'admin', 'Civitas', 'All' from auth.users where email = 'you@example.com';
--
-- Run once in the Supabase SQL Editor before merging the Government
-- Dashboard PR. Requires 0006 and 0007. Safe to re-run.

create table if not exists public.gov_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('staff', 'admin')),
  display_label text not null check (char_length(display_label) between 3 and 120),
  jurisdiction text not null,
  min_lat double precision, max_lat double precision,
  min_lng double precision, max_lng double precision,
  created_at timestamptz not null default now(),
  constraint gov_bbox_for_staff check (
    role = 'admin' or (min_lat is not null and max_lat is not null and min_lng is not null and max_lng is not null
                       and min_lat < max_lat and min_lng < max_lng)
  )
);

grant select on public.gov_accounts to authenticated;
grant all on public.gov_accounts to service_role;
alter table public.gov_accounts enable row level security;
drop policy if exists "Staff see their own account" on public.gov_accounts;
create policy "Staff see their own account"
  on public.gov_accounts for select using (auth.uid() = user_id);
-- No insert/update/delete policies: only the SQL editor / service role grants access.

-- ── Helpers ───────────────────────────────────────────────────────────────
create or replace function public.gov_can_manage(p_lat double precision, p_lng double precision) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.gov_accounts g
    where g.user_id = auth.uid()
      and (g.role = 'admin' or (p_lat between g.min_lat and g.max_lat and p_lng between g.min_lng and g.max_lng))
  );
$$;
grant execute on function public.gov_can_manage(double precision, double precision) to authenticated;

create or replace function public.is_civitas_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.gov_accounts where user_id = auth.uid() and role = 'admin');
$$;
grant execute on function public.is_civitas_admin() to authenticated;

-- ── Status updates ────────────────────────────────────────────────────────
grant insert on public.issue_updates to authenticated;
grant usage, select on sequence public.issue_updates_id_seq to authenticated;

drop policy if exists "Staff post updates in their jurisdiction" on public.issue_updates;
create policy "Staff post updates in their jurisdiction"
  on public.issue_updates for insert
  with check (
    author_id = auth.uid()
    and exists (select 1 from public.issues i where i.id = issue_id and public.gov_can_manage(i.lat, i.lng))
  );

-- Stamp the author's official label (so staff can't post as another office)
-- and move the issue to the new status.
create or replace function public.issue_updates_apply() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and tg_when = 'BEFORE' then
    select g.display_label into new.author_label from public.gov_accounts g where g.user_id = new.author_id;
    if new.author_label is null then new.author_label := 'Civitas'; end if;
    return new;
  end if;
  update public.issues set status = new.status, updated_at = now() where id = new.issue_id;
  return null;
end $$;

drop trigger if exists issue_updates_label on public.issue_updates;
create trigger issue_updates_label before insert on public.issue_updates
  for each row execute function public.issue_updates_apply();
drop trigger if exists issue_updates_status on public.issue_updates;
create trigger issue_updates_status after insert on public.issue_updates
  for each row execute function public.issue_updates_apply();

-- Staff can see hidden reports in their area (to review them).
drop policy if exists "Staff see all issues in their jurisdiction" on public.issues;
create policy "Staff see all issues in their jurisdiction"
  on public.issues for select using (public.gov_can_manage(lat, lng));

-- ── Moderation ────────────────────────────────────────────────────────────
create or replace function public.moderate_issue(p_issue uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_lat double precision; v_lng double precision;
begin
  select lat, lng into v_lat, v_lng from public.issues where id = p_issue;
  if v_lat is null then raise exception 'Issue not found'; end if;
  if not public.gov_can_manage(v_lat, v_lng) then raise exception 'Not authorized for this location'; end if;
  update public.issues set hidden = p_hidden, updated_at = now() where id = p_issue;
end $$;
revoke all on function public.moderate_issue(uuid, boolean) from public;
grant execute on function public.moderate_issue(uuid, boolean) to authenticated;

drop policy if exists "Admins see all arguments" on public.discourse_arguments;
create policy "Admins see all arguments"
  on public.discourse_arguments for select using (public.is_civitas_admin());

drop policy if exists "Admins see all flags" on public.discourse_flags;
create policy "Admins see all flags"
  on public.discourse_flags for select using (public.is_civitas_admin());

create or replace function public.moderate_argument(p_argument uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_civitas_admin() then raise exception 'Not authorized'; end if;
  update public.discourse_arguments
    set hidden = p_hidden,
        flag_count = case when p_hidden then flag_count else 0 end
    where id = p_argument;
  if not p_hidden then delete from public.discourse_flags where argument_id = p_argument; end if;
end $$;
revoke all on function public.moderate_argument(uuid, boolean) from public;
grant execute on function public.moderate_argument(uuid, boolean) to authenticated;
