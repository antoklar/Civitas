-- Civitas: Structured Civil Discourse (V7).
--
-- Members post structured arguments for or against a bill: a one-line
-- claim, the reasoning, an optional source, and (required) the strongest
-- point on the other side. Others mark arguments "helpful" (a vote on the
-- quality of the argument, not agreement). Three flags from different
-- members hide an argument until a moderator reviews it.
--
-- bill_key format: "<congress>-<type>-<number>", e.g. "119-hr-1234".
--
-- Run once in the Supabase SQL Editor before merging the Civil Discourse PR.
-- Safe to re-run.

create table if not exists public.discourse_arguments (
  id uuid primary key default gen_random_uuid(),
  bill_key text not null check (bill_key ~ '^[0-9]{2,3}-[a-z]{1,7}-[0-9]{1,5}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  side text not null check (side in ('support', 'oppose')),
  claim text not null check (char_length(claim) between 10 and 160),
  reasoning text not null check (char_length(reasoning) between 40 and 1500),
  steelman text not null check (char_length(steelman) between 20 and 400),
  source_url text check (source_url is null or (source_url ~ '^https://' and char_length(source_url) <= 500)),
  helpful_count int not null default 0,
  flag_count int not null default 0,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

-- One argument per side, per bill, per member: make your best case once.
create unique index if not exists discourse_one_per_side
  on public.discourse_arguments (bill_key, user_id, side);
create index if not exists discourse_bill_idx
  on public.discourse_arguments (bill_key, side, helpful_count desc);

create table if not exists public.discourse_helpful (
  argument_id uuid not null references public.discourse_arguments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (argument_id, user_id)
);

create table if not exists public.discourse_flags (
  argument_id uuid not null references public.discourse_arguments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('incivility', 'misinformation', 'spam', 'off_topic', 'personal_info')),
  created_at timestamptz not null default now(),
  primary key (argument_id, user_id)
);

-- ── Counters and rules (security definer: touch rows the caller can't) ────
create or replace function public.discourse_helpful_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if exists (select 1 from public.discourse_arguments where id = new.argument_id and user_id = new.user_id) then
      raise exception 'You cannot mark your own argument helpful';
    end if;
    update public.discourse_arguments set helpful_count = helpful_count + 1 where id = new.argument_id;
    return new;
  else
    update public.discourse_arguments set helpful_count = greatest(helpful_count - 1, 0) where id = old.argument_id;
    return old;
  end if;
end $$;

drop trigger if exists discourse_helpful_ins on public.discourse_helpful;
create trigger discourse_helpful_ins before insert on public.discourse_helpful
  for each row execute function public.discourse_helpful_count();
drop trigger if exists discourse_helpful_del on public.discourse_helpful;
create trigger discourse_helpful_del after delete on public.discourse_helpful
  for each row execute function public.discourse_helpful_count();

create or replace function public.discourse_flag_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.discourse_arguments
    set flag_count = flag_count + 1,
        hidden = hidden or (flag_count + 1 >= 3)
    where id = new.argument_id;
  return new;
end $$;

drop trigger if exists discourse_flag_ins on public.discourse_flags;
create trigger discourse_flag_ins after insert on public.discourse_flags
  for each row execute function public.discourse_flag_count();

-- ── Grants (checked before RLS; see 0001) ─────────────────────────────────
grant select on public.discourse_arguments, public.discourse_helpful to anon, authenticated;
grant insert, delete on public.discourse_arguments to authenticated;
grant insert, delete on public.discourse_helpful to authenticated;
grant insert on public.discourse_flags to authenticated;
grant select on public.discourse_flags to authenticated;
grant all on public.discourse_arguments, public.discourse_helpful, public.discourse_flags to service_role;

-- ── RLS ───────────────────────────────────────────────────────────────────
alter table public.discourse_arguments enable row level security;
alter table public.discourse_helpful enable row level security;
alter table public.discourse_flags enable row level security;

drop policy if exists "Visible arguments are public" on public.discourse_arguments;
create policy "Visible arguments are public"
  on public.discourse_arguments for select
  using (not hidden or auth.uid() = user_id);

drop policy if exists "Members post as themselves" on public.discourse_arguments;
create policy "Members post as themselves"
  on public.discourse_arguments for insert
  with check (auth.uid() = user_id and helpful_count = 0 and flag_count = 0 and not hidden);

drop policy if exists "Members delete their own arguments" on public.discourse_arguments;
create policy "Members delete their own arguments"
  on public.discourse_arguments for delete
  using (auth.uid() = user_id);

drop policy if exists "Helpful marks are public" on public.discourse_helpful;
create policy "Helpful marks are public"
  on public.discourse_helpful for select using (true);

drop policy if exists "Members mark helpful as themselves" on public.discourse_helpful;
create policy "Members mark helpful as themselves"
  on public.discourse_helpful for insert with check (auth.uid() = user_id);

drop policy if exists "Members unmark their own" on public.discourse_helpful;
create policy "Members unmark their own"
  on public.discourse_helpful for delete using (auth.uid() = user_id);

drop policy if exists "Members flag as themselves" on public.discourse_flags;
create policy "Members flag as themselves"
  on public.discourse_flags for insert with check (auth.uid() = user_id);

drop policy if exists "Members see their own flags" on public.discourse_flags;
create policy "Members see their own flags"
  on public.discourse_flags for select using (auth.uid() = user_id);
