#!/usr/bin/env node
// Seeds public.local_officials with city and county officials. Only rows that
// were read from the official government pages are listed here. Nothing is
// filled in from memory. Seats that could not be confirmed are left out and
// should be added once their pages can be read.
//
// Idempotent: upserts on external_id, so re-running updates existing rows
// instead of inserting duplicates.
//
// Requires SUPABASE_SERVICE_ROLE_KEY (Project Settings > API in the
// Supabase dashboard) in the environment. Never commit this key.
//
//   SUPABASE_SERVICE_ROLE_KEY=... node scripts/seed-local-officials.js

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://mhcupdxtgvhmxnddshhd.supabase.co';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const VERIFIED_ON = '2026-10-10';
const ROUND_ROCK_COUNCIL_URL = 'https://www.roundrocktexas.gov/city-about-round-rock/city-council/city-council-members/';

if (!SERVICE_KEY) {
  console.error('SUPABASE_SERVICE_ROLE_KEY is required (not the anon key).');
  process.exit(1);
}

const base = {
  jurisdiction: 'Round Rock',
  jurisdiction_type: 'city',
  state: 'TX',
  source_url: ROUND_ROCK_COUNCIL_URL,
  verified_on: VERIFIED_ON,
  party: null,
  phone: null,
  url: null,
  term_ends: null,
};

// The Woodlands Township (TX) rows live in supabase/migrations/0010_the_woodlands_township.sql.
//
// Williamson County (County Judge, Commissioners Precincts 1-4) is not seeded
// yet. Status as of 2026-12-04:
//
// - wilcotx.gov and the county's agenda host (public.destinyhosted.com) still
//   refuse automated fetches, so no seat can be confirmed from an official
//   page per this script's rule.
// - The Nov 3, 2026 election changes the court on Jan 1, 2027 (Texas county
//   officers take office Jan 1 after a November election). News reports
//   (KUT, Community Impact; unofficial results, pre-canvass):
//     County Judge:     Heather Jefts (D) defeated incumbent Steve Snell (R)
//     Precinct 4:       Harmon Rhea (D) defeated incumbent Russ Boles (R)
//     Precinct 2:       David McDonald (R) was the only nominee on the
//                       county's sample ballot (open seat)
//     Precincts 1 & 3:  not on the 2026 ballot; current holders unconfirmed
//
// To finish: after Jan 1, 2027, open the Commissioners Court page in a
// browser (https://www.wilcotx.gov/1053/Commissioners-Court), confirm all
// five seats, and add rows to COUNTY_ROWS below with
// source_url = that page. Seeding before Jan 1 would show outgoing officials
// that change within weeks, so it is held until then.
const WILCO_COURT_URL = 'https://www.wilcotx.gov/1053/Commissioners-Court';
const countyBase = {
  jurisdiction: 'Williamson County',   // must match Census "<BASENAME> County"
  jurisdiction_type: 'county',
  state: 'TX',
  source_url: WILCO_COURT_URL,
  party: null,
  phone: null,
  url: null,
  term_ends: null,
  photo_url: null,
};
// Example row shape (fill in after confirming on the official page):
// { ...countyBase, verified_on: 'YYYY-MM-DD', external_id: 'tx-williamson-county-judge',
//   name: '...', office: 'County Judge', seat: 'County Judge', email: '...' },
// { ...countyBase, verified_on: 'YYYY-MM-DD', external_id: 'tx-williamson-pct-1',
//   name: '...', office: 'County Commissioner', seat: 'Precinct 1', email: '...' },
const COUNTY_ROWS = [];
const ROWS = [
  {
    ...base,
    external_id: 'tx-round-rock-mayor',
    name: 'Craig Morgan',
    office: 'Mayor',
    seat: 'Mayor',
    email: 'cmorgan@roundrocktexas.gov',
    photo_url: 'https://www.roundrocktexas.gov/wp-content/uploads/2024/07/4x5Morgan_Craig_420-3547-Retouched-retouched.jpg',
  },
  {
    ...base,
    external_id: 'tx-round-rock-place-1',
    name: 'Michelle Ly',
    office: 'City Council',
    seat: 'Place 1',
    email: 'michellely@roundrocktexas.gov',
    photo_url: 'https://www.roundrocktexas.gov/wp-content/uploads/2021/01/HiRes-Michelle_Ly-5194-Edit-1040x1300.jpg',
  },
  {
    ...base,
    external_id: 'tx-round-rock-place-2',
    name: 'Rene Flores',
    office: 'City Council',
    seat: 'Place 2',
    email: 'reneflores@roundrocktexas.gov',
    photo_url: 'https://www.roundrocktexas.gov/wp-content/uploads/2024/07/4x5Flores_Rene_456-3254-Retouched-retouched.jpg',
  },
  {
    ...base,
    external_id: 'tx-round-rock-place-3',
    name: 'Melissa Fleming',
    office: 'City Council',
    seat: 'Place 3',
    email: 'melissafleming@roundrocktexas.gov',
    photo_url: 'https://www.roundrocktexas.gov/wp-content/uploads/2024/07/4x5Fleming_Melissa_435-3578-Retouched-retouched.jpg',
  },
  {
    ...base,
    external_id: 'tx-round-rock-place-4',
    name: 'Frank Ortega',
    office: 'City Council',
    seat: 'Place 4',
    email: 'frankortega@roundrocktexas.gov',
    photo_url: 'https://www.roundrocktexas.gov/wp-content/uploads/2021/02/Web-Frank_Ortega-5578-Edit.jpg',
  },
  {
    ...base,
    external_id: 'tx-round-rock-place-5',
    name: 'Kristin Stevens',
    office: 'City Council',
    seat: 'Place 5',
    email: 'kristinstevens@roundrocktexas.gov',
    photo_url: 'https://www.roundrocktexas.gov/wp-content/uploads/2021/07/Kristin_Stevens-6671-Edit.jpg',
  },
  {
    ...base,
    external_id: 'tx-round-rock-place-6',
    name: 'Hilda Montgomery',
    office: 'City Council',
    seat: 'Place 6',
    email: 'hildamontgomery@roundrocktexas.gov',
    photo_url: 'https://www.roundrocktexas.gov/wp-content/uploads/2018/02/Web-Hilda_Montgomery-0026-Edit2.jpg',
  },
];

const adminHeaders = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  'Content-Type': 'application/json',
};

async function upsertRows(rows) {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/local_officials?on_conflict=external_id`,
    {
      method: 'POST',
      headers: { ...adminHeaders, Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows),
    }
  );
  if (!res.ok) throw new Error(`Upsert failed: ${res.status} ${await res.text()}`);
}

async function main() {
  const all = [...ROWS, ...COUNTY_ROWS];
  await upsertRows(all);
  console.log(`Upserted ${all.length} local officials (${COUNTY_ROWS.length} county).`);
  if (COUNTY_ROWS.length === 0) {
    console.log('Williamson County seats not seeded yet. See the note at the top of COUNTY_ROWS.');
  }
}

main().catch(err => {
  console.error(err.message);
  process.exit(1);
});
