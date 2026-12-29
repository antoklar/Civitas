// Member directory renderer. Served at /members through api/rep-meta.js
// (vercel.json rewrites /members to /api/rep-meta?view=members). The leading
// underscore keeps Vercel from deploying this file as its own function: the
// Hobby plan allows 12, and the project is already at 12.
//
// Server-rendered directory of every current member of
// Congress, grouped by state, each linking to its profile page.
//
// Why: rep profiles were only reachable after an address search (JS), so
// Google had no internal links to follow — only the sitemap. A plain-HTML
// directory gives every profile a crawlable link from a real page, and is
// useful to people in its own right.
//
// Data: unitedstates/congress-legislators (no key), cached per warm instance
// and at the CDN for a day.

const LEG_URL = 'https://unitedstates.github.io/congress-legislators/legislators-current.json';
const SITE = 'https://www.civitasus.com';
const SIX_HOURS = 6 * 60 * 60 * 1000;
const cache = { data: null, ts: 0 };

const STATE_NAMES = {
  AL:'Alabama', AK:'Alaska', AZ:'Arizona', AR:'Arkansas', CA:'California', CO:'Colorado',
  CT:'Connecticut', DE:'Delaware', FL:'Florida', GA:'Georgia', HI:'Hawaii', ID:'Idaho',
  IL:'Illinois', IN:'Indiana', IA:'Iowa', KS:'Kansas', KY:'Kentucky', LA:'Louisiana',
  ME:'Maine', MD:'Maryland', MA:'Massachusetts', MI:'Michigan', MN:'Minnesota', MS:'Mississippi',
  MO:'Missouri', MT:'Montana', NE:'Nebraska', NV:'Nevada', NH:'New Hampshire', NJ:'New Jersey',
  NM:'New Mexico', NY:'New York', NC:'North Carolina', ND:'North Dakota', OH:'Ohio',
  OK:'Oklahoma', OR:'Oregon', PA:'Pennsylvania', RI:'Rhode Island', SC:'South Carolina',
  SD:'South Dakota', TN:'Tennessee', TX:'Texas', UT:'Utah', VT:'Vermont', VA:'Virginia',
  WA:'Washington', WV:'West Virginia', WI:'Wisconsin', WY:'Wyoming', DC:'District of Columbia',
  PR:'Puerto Rico', GU:'Guam', VI:'U.S. Virgin Islands', AS:'American Samoa', MP:'Northern Mariana Islands',
};

function esc(s = '') {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function loadLegislators() {
  if (cache.data && Date.now() - cache.ts < SIX_HOURS) return cache.data;
  const r = await fetch(LEG_URL);
  if (!r.ok) throw new Error(`legislators ${r.status}`);
  cache.data = await r.json();
  cache.ts = Date.now();
  return cache.data;
}

function partyAbbr(p = '') {
  if (/democrat/i.test(p)) return 'D';
  if (/republican/i.test(p)) return 'R';
  if (/independent/i.test(p)) return 'I';
  return p ? p[0] : '';
}

// Pure function so it can be unit-tested without the network.
function buildDirectory(legislators) {
  const byState = {};
  for (const leg of legislators) {
    const bioguide = leg.id?.bioguide;
    const term = leg.terms?.[leg.terms.length - 1];
    if (!bioguide || !term) continue;
    const st = term.state;
    (byState[st] ||= { senators: [], reps: [] });
    const entry = {
      bioguide,
      name: leg.name?.official_full || `${leg.name?.first || ''} ${leg.name?.last || ''}`.trim(),
      last: leg.name?.last || '',
      party: term.party || '',
      district: term.district,
    };
    if (term.type === 'sen') byState[st].senators.push(entry);
    else byState[st].reps.push(entry);
  }
  for (const s of Object.values(byState)) {
    s.senators.sort((a, b) => a.last.localeCompare(b.last));
    s.reps.sort((a, b) => (a.district ?? 0) - (b.district ?? 0));
  }
  return Object.keys(byState)
    .sort((a, b) => (STATE_NAMES[a] || a).localeCompare(STATE_NAMES[b] || b))
    .map(code => ({ code, name: STATE_NAMES[code] || code, ...byState[code] }));
}

function memberLink(m, label) {
  const href = `/representative.html?bioguide=${encodeURIComponent(m.bioguide)}`;
  return `<li><a href="${href}">${esc(m.name)}</a> <span class="meta">${esc(label)} · ${esc(partyAbbr(m.party))}</span></li>`;
}

function renderPage(states) {
  const total = states.reduce((n, s) => n + s.senators.length + s.reps.length, 0);
  const jump = states.map(s => `<a href="#${s.code}">${esc(s.code)}</a>`).join(' ');
  const sections = states.map(s => `
    <section id="${s.code}">
      <h2>${esc(s.name)}</h2>
      ${s.senators.length ? `<h3>U.S. Senate</h3><ul>${s.senators.map(m => memberLink(m, 'Senator')).join('')}</ul>` : ''}
      ${s.reps.length ? `<h3>U.S. House</h3><ul>${s.reps.map(m => memberLink(m, m.district === 0 ? 'At-Large' : (m.district != null ? `District ${m.district}` : 'Delegate'))).join('')}</ul>` : ''}
    </section>`).join('');

  const title = 'Every Member of Congress, by State | Civitas';
  const description = `Browse all ${total} current members of the U.S. Senate and House by state. See each member's voting record, committees, sponsored bills, and campaign donors.`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${SITE}/members">
  <meta property="og:site_name" content="Civitas">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${SITE}/members">
  <meta property="og:image" content="${SITE}/icons/icon-512.png">
  <link rel="manifest" href="/manifest.json" />
  <script src="/nav.js" defer></script>
  <meta name="theme-color" content="#b5371f" />
  <link rel="icon" href="/icons/icon-192.svg" type="image/svg+xml" />
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=DM+Sans:wght@300;400;500;600&display=swap" rel="stylesheet">
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    :root { --ink:#0f1923; --paper:#f4f1eb; --accent:#b5371f; --muted:#6e6860; --border:#ddd8ce; }
    body { font-family:'DM Sans',sans-serif; background:var(--paper); color:var(--ink); -webkit-font-smoothing:antialiased; }
    .app { max-width:900px; margin:0 auto; padding:0 24px 100px; }
    .topbar { padding:24px 0 20px; border-bottom:1px solid var(--border); margin-bottom:40px; display:flex; justify-content:space-between; align-items:center; }
    .topbar a { color:var(--accent); font-size:.75rem; font-weight:600; letter-spacing:2px; text-transform:uppercase; text-decoration:none; }
    .brand { font-family:'DM Serif Display',serif; color:var(--muted); }
    h1 { font-family:'DM Serif Display',serif; font-size:clamp(1.8rem,4vw,2.6rem); line-height:1.1; margin-bottom:10px; }
    .lede { color:var(--muted); font-weight:300; margin-bottom:24px; line-height:1.6; }
    .jump { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:40px; padding-bottom:24px; border-bottom:1.5px solid var(--ink); }
    .jump a { font-size:.75rem; font-weight:600; color:var(--accent); text-decoration:none; border:1px solid var(--border); padding:3px 7px; border-radius:2px; }
    .jump a:hover { background:var(--accent); color:#fff; }
    section { margin-bottom:36px; scroll-margin-top:16px; }
    h2 { font-family:'DM Serif Display',serif; font-size:1.5rem; margin-bottom:10px; }
    h3 { font-size:.68rem; letter-spacing:3px; text-transform:uppercase; color:var(--muted); font-weight:600; margin:14px 0 6px; }
    ul { list-style:none; columns:2 260px; column-gap:24px; }
    li { padding:4px 0; break-inside:avoid; font-size:.95rem; }
    li a { color:var(--ink); text-decoration:none; font-weight:500; }
    li a:hover { color:var(--accent); }
    .meta { color:var(--muted); font-size:.8rem; }
    footer { margin-top:60px; padding-top:20px; border-top:1.5px solid var(--ink); font-size:.75rem; color:var(--muted); }
    footer a { color:var(--accent); text-decoration:none; }
  </style>
</head>
<body>
  <div class="app">
    <div class="topbar"><a href="/">← Find your reps</a><span class="brand">Civitas</span></div>
    <h1>Every Member of Congress</h1>
    <p class="lede">All ${total} current senators, representatives, and delegates, by state. Pick anyone to see their voting record, committees, sponsored bills, and donors — or <a href="/" style="color:var(--accent)">enter your address</a> to find your own.</p>
    <nav class="jump" aria-label="Jump to state">${jump}</nav>
    ${sections}
    <footer>Data: <a href="https://github.com/unitedstates/congress-legislators">unitedstates/congress-legislators</a> · <a href="/about.html">About Civitas</a></footer>
  </div>
</body>
</html>`;
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  try {
    const states = buildDirectory(await loadLegislators());
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).send(renderPage(states));
  } catch (e) {
    console.error(`members directory failed: ${e.message}`);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).send('<!DOCTYPE html><title>Civitas</title><p>The member directory is temporarily unavailable. <a href="/">Find your representatives</a>.</p>');
  }
};

module.exports.buildDirectory = buildDirectory;
module.exports.renderPage = renderPage;
