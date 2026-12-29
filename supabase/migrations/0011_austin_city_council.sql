-- Civitas: council districts and term dates, starting with Austin, TX.
--
-- Austin has a mayor elected citywide and ten council members elected by
-- single-member district. /api/representatives finds an address's district
-- from the City's official boundary layer and shows the mayor plus that
-- district's member.
--
-- New columns
--   district     council district number (null = citywide seat)
--   term_starts  first day in office (null = already serving)
--   (term_ends already exists: first day NO LONGER in office)
-- Rows are shown only while term_starts <= today < term_ends, so the
-- Jan 6, 2027 changes in Districts 1 and 8 happen automatically.
--
-- Sources (read 2026-12-29):
--   Current mayor and council: https://www.austintexas.gov/department/city-council
--   Mayor's term (through Jan 6, 2029): https://www.austintexas.gov/mayor
--   Nov 3, 2026 canvass (Districts 8, 9): https://services.austintexas.gov/edims/document.cfm?id=485624
--   Dec 12, 2026 runoff canvass (Districts 1, 3, 5): https://services.austintexas.gov/edims/document.cfm?id=487801
--
-- Run once in the Supabase SQL Editor BEFORE merging the Austin PR (the
-- updated API sorts by the new district column). Safe to re-run.

alter table public.local_officials add column if not exists district int;
alter table public.local_officials add column if not exists term_starts date;

insert into public.local_officials
  (external_id, name, office, seat, district, jurisdiction, jurisdiction_type, state, url, source_url, verified_on, term_starts, term_ends)
values
  ('tx-austin-mayor',               'Kirk Watson',               'Mayor',        'Mayor',       null, 'Austin', 'city', 'TX', 'https://www.austintexas.gov/mayor',      'https://www.austintexas.gov/department/city-council', '2026-12-29', null,         '2029-01-06'),
  ('tx-austin-d1-harper-madison',   'Natasha Harper-Madison',    'City Council', 'District 1',  1,    'Austin', 'city', 'TX', 'https://www.austintexas.gov/district-1', 'https://www.austintexas.gov/department/city-council', '2026-12-29', null,         '2027-01-06'),
  ('tx-austin-d1-ramos',            'Misael Ramos',              'City Council', 'District 1',  1,    'Austin', 'city', 'TX', 'https://www.austintexas.gov/district-1', 'https://services.austintexas.gov/edims/document.cfm?id=487801', '2026-12-29', '2027-01-06', null),
  ('tx-austin-d2-fuentes',          'Vanessa Fuentes',           'City Council', 'District 2',  2,    'Austin', 'city', 'TX', 'https://www.austintexas.gov/district-2', 'https://www.austintexas.gov/department/city-council', '2026-12-29', null,         null),
  ('tx-austin-d3-velasquez',        'José Velásquez',            'City Council', 'District 3',  3,    'Austin', 'city', 'TX', 'https://www.austintexas.gov/district-3', 'https://www.austintexas.gov/department/city-council', '2026-12-29', null,         null),
  ('tx-austin-d4-vela',             'José "Chito" Vela',         'City Council', 'District 4',  4,    'Austin', 'city', 'TX', 'https://www.austintexas.gov/district-4', 'https://www.austintexas.gov/department/city-council', '2026-12-29', null,         null),
  ('tx-austin-d5-alter',            'Ryan Alter',                'City Council', 'District 5',  5,    'Austin', 'city', 'TX', 'https://www.austintexas.gov/district-5', 'https://www.austintexas.gov/department/city-council', '2026-12-29', null,         null),
  ('tx-austin-d6-laine',            'Krista Laine',              'City Council', 'District 6',  6,    'Austin', 'city', 'TX', 'https://www.austintexas.gov/district-6', 'https://www.austintexas.gov/department/city-council', '2026-12-29', null,         null),
  ('tx-austin-d7-siegel',           'Mike Siegel',               'City Council', 'District 7',  7,    'Austin', 'city', 'TX', 'https://www.austintexas.gov/district-7', 'https://www.austintexas.gov/department/city-council', '2026-12-29', null,         null),
  ('tx-austin-d8-ellis',            'Paige Ellis',               'City Council', 'District 8',  8,    'Austin', 'city', 'TX', 'https://www.austintexas.gov/district-8', 'https://www.austintexas.gov/department/city-council', '2026-12-29', null,         '2027-01-06'),
  ('tx-austin-d8-xie',              'Selena Xie',                'City Council', 'District 8',  8,    'Austin', 'city', 'TX', 'https://www.austintexas.gov/district-8', 'https://services.austintexas.gov/edims/document.cfm?id=485624', '2026-12-29', '2027-01-06', null),
  ('tx-austin-d9-qadri',            'Zohaib "Zo" Qadri',         'City Council', 'District 9',  9,    'Austin', 'city', 'TX', 'https://www.austintexas.gov/district-9', 'https://www.austintexas.gov/department/city-council', '2026-12-29', null,         null),
  ('tx-austin-d10-duchen',          'Marc Duchen',               'City Council', 'District 10', 10,   'Austin', 'city', 'TX', 'https://www.austintexas.gov/district-10', 'https://www.austintexas.gov/department/city-council', '2026-12-29', null,        null)
on conflict (external_id) do update set
  name = excluded.name, office = excluded.office, seat = excluded.seat, district = excluded.district,
  jurisdiction = excluded.jurisdiction, jurisdiction_type = excluded.jurisdiction_type,
  url = excluded.url, source_url = excluded.source_url, verified_on = excluded.verified_on,
  term_starts = excluded.term_starts, term_ends = excluded.term_ends, updated_at = now();

-- Travis County (County Judge, Commissioners Precincts 1-4) is not added yet:
-- the county judge seat was on the Nov 2026 ballot, so the court may change
-- on Jan 1, 2027. Add with Williamson and Montgomery counties after that.
