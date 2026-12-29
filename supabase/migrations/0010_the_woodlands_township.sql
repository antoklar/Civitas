-- Civitas: townships as local governments, starting with The Woodlands, TX.
--
-- The Woodlands is not a city. It is governed by The Woodlands Township's
-- seven-member Board of Directors, elected at large. The Census lists it as
-- a Census Designated Place, which /api/representatives now matches against
-- jurisdiction_type = 'township'.
--
-- Rows below were read from the Township's official page on 2026-12-29:
--   https://www.thewoodlandstownship-tx.gov/government/board-of-directors
-- Officer titles are for 2027 (chosen by the board after the Nov 2026
-- election). The page shows no seat numbers or email addresses for most
-- directors, so those are left blank rather than guessed.
--
-- Run once in the Supabase SQL Editor. Safe to re-run (upserts on external_id).

alter table public.local_officials drop constraint if exists local_officials_jurisdiction_type_check;
alter table public.local_officials add constraint local_officials_jurisdiction_type_check
  check (jurisdiction_type in ('city', 'county', 'township'));

insert into public.local_officials
  (external_id, name, office, seat, jurisdiction, jurisdiction_type, state, url, source_url, verified_on)
values
  ('tx-the-woodlands-township-eissler',      'Craig Eissler',             'Board of Directors', 'Chairman',       'The Woodlands', 'township', 'TX', 'https://www.thewoodlandstownship-tx.gov/government/board-of-directors', 'https://www.thewoodlandstownship-tx.gov/government/board-of-directors', '2026-12-29'),
  ('tx-the-woodlands-township-wilson',       'Lee Wilson',                'Board of Directors', 'Vice Chairman',  'The Woodlands', 'township', 'TX', 'https://www.thewoodlandstownship-tx.gov/government/board-of-directors', 'https://www.thewoodlandstownship-tx.gov/government/board-of-directors', '2026-12-29'),
  ('tx-the-woodlands-township-nelson',       'Linda Nelson',              'Board of Directors', 'Secretary',      'The Woodlands', 'township', 'TX', 'https://www.thewoodlandstownship-tx.gov/government/board-of-directors', 'https://www.thewoodlandstownship-tx.gov/government/board-of-directors', '2026-12-29'),
  ('tx-the-woodlands-township-heiser',       'Cindy Heiser',              'Board of Directors', 'Treasurer',      'The Woodlands', 'township', 'TX', 'https://www.thewoodlandstownship-tx.gov/government/board-of-directors', 'https://www.thewoodlandstownship-tx.gov/government/board-of-directors', '2026-12-29'),
  ('tx-the-woodlands-township-gilmore',      'Lisa Gilmore',              'Board of Directors', 'Director',       'The Woodlands', 'township', 'TX', 'https://www.thewoodlandstownship-tx.gov/government/board-of-directors', 'https://www.thewoodlandstownship-tx.gov/government/board-of-directors', '2026-12-29'),
  ('tx-the-woodlands-township-sekula-gibbs', 'Dr. Shelley Sekula-Gibbs',  'Board of Directors', 'Director',       'The Woodlands', 'township', 'TX', 'https://www.thewoodlandstownship-tx.gov/government/board-of-directors', 'https://www.thewoodlandstownship-tx.gov/government/board-of-directors', '2026-12-29'),
  ('tx-the-woodlands-township-lamb',         'Adam Lamb',                 'Board of Directors', 'Director',       'The Woodlands', 'township', 'TX', 'https://www.thewoodlandstownship-tx.gov/government/board-of-directors', 'https://www.thewoodlandstownship-tx.gov/government/board-of-directors', '2026-12-29')
on conflict (external_id) do update set
  name = excluded.name, office = excluded.office, seat = excluded.seat,
  jurisdiction = excluded.jurisdiction, jurisdiction_type = excluded.jurisdiction_type,
  url = excluded.url, source_url = excluded.source_url, verified_on = excluded.verified_on,
  updated_at = now();

-- Montgomery County (County Judge, Commissioners Precincts 1-4) is not added
-- yet: mctx.org refuses automated reads, and the county judge seat was on the
-- Nov 2026 ballot, so the court may change on Jan 1, 2027. Add it after that
-- from https://www.mctx.org (Commissioners Court page).
