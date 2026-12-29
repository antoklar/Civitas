# Civitas — rules for anyone (human or AI) working in this repo

Civitas (civitasus.com) is a free, nonpartisan civic engagement app: find your
representatives, see how they vote and who funds them, decode bills, and
engage locally. Owner: Anthony (antoklar).

## Non-negotiables

1. **Nonpartisan by design.** Show every side's position in neutral language
   and let users decide. Never label users by party. No editorializing in UI
   copy, AI prompts, or data presentation. If a feature could tilt, add the
   other side or cut it.
2. **Never push to `main`.** `main` deploys straight to production on Vercel.
   Work on a `feature/<name>` branch and open a pull request. Anthony merges.
3. **Official sources only for officials' data.** Names, seats, and contact
   info for officials come from government pages (city, county, state, or
   federal). News may only be used for notes, never for seeded rows.
4. **Database changes are migration files, never live edits.** Add
   `supabase/migrations/NNNN_description.sql` (next number in sequence) with
   RLS policies included. Anthony runs it in the Supabase SQL editor. Never
   write to the production database from a script or agent.
5. **No secrets in code.** API keys live in Vercel environment variables. The
   Supabase publishable (anon) key is public by design; the service-role key
   must never appear in this repo or in client code.

## Platform limits

- **Vercel Hobby plan: at most 12 serverless functions.** Every `api/*.js` file
  without a leading underscore is a function. Currently 9 (see `api/`). Before
  adding one, see if it fits an existing router:
  - `api/bills.js` routes `?op=feed|search|detail|positions|plain|auth`;
    `vercel.json` rewrites the old URLs to it.
  - `api/money.js` routes `?op=agencies|geography` (USAspending) and
    `?op=trends` (Census state finances 2019+, needs `CENSUS_API_KEY`).
    Older years ship as `public/data/state-finance.json`, built by
    `scripts/build-state-finance.py`; HUD homelessness counts are
    `public/data/homeless-pit.json`.
  - Texas property tax rates (Comptroller, 2021+) ship as
    `public/data/ptax/<county>.json`, built by `scripts/build-property-tax.py`
    from the Comptroller's rate spreadsheets (the site blocks automated
    downloads; Anthony downloads them). Add each new year's four files and
    re-run. `/api/representatives` returns `location.schoolDistrict` for it.
  - `api/courts.js` routes `?op=term|case|justices` (Supreme Court via Oyez;
    the justices roster is hardcoded from supremecourt.gov and must be
    updated by hand when the bench changes; never expose Oyez's ideology).
  - Shared code and route handlers go in `api/_name.js` (not deployed as
    functions).
- Node 24 on Vercel. CommonJS (`module.exports`) in `api/`.

## Data model (Supabase)

Migrations `0001`–`0011` in order. `local_officials.jurisdiction_type` is city, county or township (townships match Census Designated Places). `district` (null = citywide) is matched via `DISTRICT_LAYERS` in `api/representatives.js`; rows show only while `term_starts <= today < term_ends`. Key tables: `profiles` (saved addresses),
`local_officials`, `quiz_results`, `issues` / `issue_votes` / `issue_updates`
(+ `issue-photos` bucket), `discourse_arguments` / `discourse_helpful` /
`discourse_flags`, `gov_accounts` (granted by hand; staff scoped to a map
bounding box, `admin` global), `civic_events`. Privileged writes go through
`security definer` functions that check `gov_accounts`.

## Stack

- Every page includes `<script src="/nav.js" defer></script>` (site nav bar).
- Frontend: plain HTML/CSS/JS, one file per page in `public/`. No build step,
  no framework. Match the existing design tokens (`--ink`, `--paper`,
  `--accent`, DM Serif Display + DM Sans).
- Backend: Vercel serverless functions in `api/`.
- Auth + database: Supabase (project `mhcupdxtgvhmxnddshhd`, us-east-1).
  Client pages use supabase-js v2 from the CDN; RLS protects every table.
- External data: Census geocoder, unitedstates/congress-legislators,
  OpenStates, Congress.gov, FEC, Wikidata/Wikipedia, Google Places,
  Anthropic API.

## Conventions

- Every page: canonical URL, meta description, Open Graph tags, manifest,
  and an entry in `public/sitemap.xml` plus `scripts/generate-sitemap.js`.
- Wrap `localStorage`/`sessionStorage` access in try/catch.
- Escape all user- and API-provided text before inserting it into HTML.
- Cache API responses at the CDN (`s-maxage`) where data isn't per-user.
- Commits: short imperative subject, body explains why.

## Before opening a PR

- `node --check` every changed `api/` and `scripts/` file.
- Count functions: `ls api/*.js | grep -v '/_' | wc -l` must be ≤ 12.
- Load each changed page in a browser and check the console for errors.
- Describe in the PR what to click through on the Vercel preview, and list
  any migration Anthony needs to run.
