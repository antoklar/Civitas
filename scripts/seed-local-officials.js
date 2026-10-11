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

// Williamson County (County Judge, Commissioners Precincts 1-4) is not seeded:
// wilcotx.gov blocked every fetch attempt, so none of those seats could be
// confirmed from the official pages.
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
  await upsertRows(ROWS);
  console.log(`Upserted ${ROWS.length} local officials.`);
  console.log('Not seeded (could not be confirmed from official pages): Williamson County Judge, Commissioners Precincts 1-4.');
}

main().catch(err => {
  console.error(err.message);
  process.exit(1);
});
