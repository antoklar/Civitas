-- Civitas: Values Quiz results (V6).
--
-- One row per user holding their latest result. Only the five axis scores
-- are stored (each -1..1, or null if every statement on that axis was
-- skipped), never the individual answers.
--
-- Run once in the Supabase SQL Editor before merging the quiz-dashboard PR.
-- Safe to re-run.

create table if not exists public.quiz_results (
  user_id uuid primary key references auth.users(id) on delete cascade,
  scores jsonb not null,
  quiz_version int not null default 1,
  updated_at timestamptz not null default now(),
  constraint quiz_scores_shape check (
    jsonb_typeof(scores) = 'object'
    and scores ?& array['economy','social','liberty','world','power']
  )
);

-- Table-level grants are checked before RLS (see 0001).
grant select, insert, update, delete on public.quiz_results to authenticated;

alter table public.quiz_results enable row level security;

drop policy if exists "Users read their own quiz result" on public.quiz_results;
create policy "Users read their own quiz result"
  on public.quiz_results for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert their own quiz result" on public.quiz_results;
create policy "Users insert their own quiz result"
  on public.quiz_results for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update their own quiz result" on public.quiz_results;
create policy "Users update their own quiz result"
  on public.quiz_results for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete their own quiz result" on public.quiz_results;
create policy "Users delete their own quiz result"
  on public.quiz_results for delete
  using (auth.uid() = user_id);
