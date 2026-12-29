// /api/money — federal spending data for the Follow the Money page (V4).
//
//   ?op=agencies            budget authority by top-level federal agency
//   ?op=geography&state=TX  federal award obligations for every state (for
//                           rank + per capita) and for the counties in one state
//   ?op=trends&state=TX     state government spending by function for 2019 on,
//                           from the Census API (needs CENSUS_API_KEY; free).
//                           Years before that ship as /data/state-finance.json.
//
// Source: USAspending.gov API (no key). Responses are cached at the CDN for
// a day; the data updates monthly at most.

const BASE = 'https://api.usaspending.gov/api/v2';
const DAY = 24 * 60 * 60;

const STATE_CODES = new Set(('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR GU VI AS MP').split(' '));

// Most recent complete federal fiscal year (Oct 1 – Sep 30).
function lastCompleteFiscalYear(now = new Date()) {
  const y = now.getUTCFullYear();
  const fyEndingThisYear = new Date(Date.UTC(y, 8, 30, 23, 59, 59)); // Sep 30
  return now > fyEndingThisYear ? y : y - 1;
}

function fiscalYearPeriod(fy) {
  return { start_date: `${fy - 1}-10-01`, end_date: `${fy}-09-30` };
}

async function usa(path, body) {
  const r = await fetch(`${BASE}${path}`, body ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  } : undefined);
  if (!r.ok) throw new Error(`USAspending ${r.status} on ${path}`);
  return r.json();
}

function shapeAgencies(data, limit = 20) {
  const rows = (data.results || [])
    .filter(a => a.budget_authority_amount > 0)
    .sort((a, b) => b.budget_authority_amount - a.budget_authority_amount);
  const fy = rows[0]?.active_fy || null;
  const total = rows[0]?.current_total_budget_authority_amount || rows.reduce((n, a) => n + a.budget_authority_amount, 0);
  return {
    fiscalYear: fy,
    totalBudgetAuthority: total,
    agencyCount: rows.length,
    agencies: rows.slice(0, limit).map(a => ({
      name: a.agency_name,
      abbreviation: a.abbreviation || null,
      budgetAuthority: a.budget_authority_amount,
      share: a.percentage_of_total_budget_authority,
      outlays: a.outlay_amount,
      url: a.agency_slug ? `https://www.usaspending.gov/agency/${a.agency_slug}` : null,
    })),
  };
}

function shapeGeography(statesData, countiesData, state, fy) {
  const states = (statesData.results || [])
    .filter(s => STATE_CODES.has(s.shape_code))
    .sort((a, b) => b.aggregated_amount - a.aggregated_amount);
  const idx = states.findIndex(s => s.shape_code === state);
  const mine = states[idx] || null;
  const withPerCapita = states.filter(s => s.per_capita != null).sort((a, b) => b.per_capita - a.per_capita);
  const perCapitaRank = mine ? withPerCapita.findIndex(s => s.shape_code === state) + 1 : null;
  const counties = (countiesData?.results || [])
    .sort((a, b) => b.aggregated_amount - a.aggregated_amount)
    .slice(0, 15)
    .map(c => ({ name: c.display_name, amount: c.aggregated_amount, perCapita: c.per_capita, population: c.population }));
  return {
    fiscalYear: fy,
    state: mine ? {
      code: mine.shape_code,
      name: mine.display_name,
      amount: mine.aggregated_amount,
      perCapita: mine.per_capita,
      population: mine.population,
      rank: idx + 1,
      perCapitaRank: perCapitaRank || null,
      of: states.length,
    } : null,
    counties,
    url: 'https://www.usaspending.gov/search',
  };
}

// ---- State spending trends (Census Annual Survey of State Government Finances)
const FIPS = { AL:'01',AK:'02',AZ:'04',AR:'05',CA:'06',CO:'08',CT:'09',DE:'10',FL:'12',GA:'13',HI:'15',ID:'16',IL:'17',IN:'18',IA:'19',KS:'20',KY:'21',LA:'22',ME:'23',MD:'24',MA:'25',MI:'26',MN:'27',MS:'28',MO:'29',MT:'30',NE:'31',NV:'32',NH:'33',NJ:'34',NM:'35',NY:'36',NC:'37',ND:'38',OH:'39',OK:'40',OR:'41',PA:'42',RI:'44',SC:'45',SD:'46',TN:'47',TX:'48',UT:'49',VT:'50',VA:'51',WA:'53',WV:'54',WI:'55',WY:'56' };
// Same keys as public/data/state-finance.json (scripts/build-state-finance.py).
const TREND_KEYS = {
  'total revenue':'revenue', 'taxes':'taxes', 'total taxes':'taxes',
  'total expenditure':'total', 'general expenditure':'general',
  'education':'education', 'public welfare':'welfare', 'hospitals':'hospitals', 'health':'health',
  'highways':'highways', 'police protection':'police', 'correction':'correction',
  'natural resources':'natural', 'parks and recreation':'parks',
  'governmental administration':'admin', 'government administration':'admin',
  'interest on general debt':'interest', 'other and unallocable':'other',
  'general revenue':'genrev', 'intergovernmental revenue':'intergov', 'current charges':'charges', 'current charge':'charges',
  'miscellaneous general revenue':'misc', 'general sales and gross receipts taxes':'sales', 'general sales':'sales',
  'selective sales and gross receipts taxes':'selsales', 'selective sales':'selsales', 'license taxes':'license',
  'individual income taxes':'income', 'individual income tax':'income', 'corporation net income taxes':'corp',
  'corporate income tax':'corp', 'all other taxes':'othertax', 'other taxes':'othertax',
  'insurance trust expenditure':'insurance',
};
const FUNCTION_KEYS = new Set(['education','welfare','hospitals','health','highways','police','correction','natural','parks','admin','interest','other']);

// Census labels look like "General Expenditure, by Function: - Education".
// Function rows are only trusted when the label says "by function", so a
// same-named line elsewhere in the table can't be mistaken for one.
function trendKey(label) {
  const raw = String(label || '').replace(/\s+/g, ' ').trim();
  const tail = raw.split(' - ').pop().toLowerCase().replace(/\(\d\)/g, '').trim();
  const key = TREND_KEYS[tail];
  if (!key) return null;
  if (FUNCTION_KEYS.has(key)) return /by function/i.test(raw) ? key : null;
  if (key === 'general' && !/^(total expenditure - )?general expenditure$/i.test(raw)) return null;
  // "Intergovernmental revenue" only counts inside revenue, never "- From Federal" etc.
  if (key === 'intergov' && /expenditure/i.test(raw)) return null;
  if (key === 'total' && !/^total expenditure$/i.test(raw)) return null;
  return key;
}

function shapeTrends(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return {};
  const head = rows[0];
  const iLabel = head.indexOf('AGG_DESC_LABEL'), iAmt = head.indexOf('AMOUNT');
  const iYear = head.indexOf('YEAR') >= 0 ? head.indexOf('YEAR') : head.indexOf('time');
  const out = {};
  for (const r of rows.slice(1)) {
    const key = trendKey(r[iLabel]);
    const yr = parseInt(String(r[iYear]).slice(0, 4), 10);
    const amt = Number(r[iAmt]);
    if (!key || !yr || !Number.isFinite(amt)) continue;
    const byYear = out[key] || (out[key] = {});
    if (byYear[yr] == null) byYear[yr] = Math.round(amt / 1000); // $1,000s -> $ millions
  }
  return out;
}

async function censusTrends(state) {
  const key = process.env.CENSUS_API_KEY;
  if (!key) return { available: false, reason: 'no-key' };
  const url = `https://api.census.gov/data/timeseries/govsstatefin?get=AGG_DESC,AGG_DESC_LABEL,AMOUNT,YEAR`
    + `&for=state:${FIPS[state]}&time=from+2019&key=${encodeURIComponent(key)}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`census ${r.status}`);
  return { available: true, units: 'millions of current dollars', series: shapeTrends(await r.json()) };
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const op = String(req.query.op || '');
  try {
    if (op === 'agencies') {
      const data = await usa('/references/toptier_agencies/?sort=budget_authority_amount&order=desc');
      res.setHeader('Cache-Control', `public, s-maxage=${DAY}, stale-while-revalidate=${7 * DAY}`);
      return res.status(200).json(shapeAgencies(data));
    }

    if (op === 'geography') {
      const state = String(req.query.state || '').toUpperCase();
      if (!STATE_CODES.has(state)) return res.status(400).json({ error: 'state must be a two-letter code' });
      const fy = lastCompleteFiscalYear();
      const filters = { time_period: [fiscalYearPeriod(fy)] };
      const [statesData, countiesData] = await Promise.all([
        usa('/search/spending_by_geography/', { scope: 'place_of_performance', geo_layer: 'state', filters }),
        usa('/search/spending_by_geography/', {
          scope: 'place_of_performance',
          geo_layer: 'county',
          filters: { ...filters, place_of_performance_locations: [{ country: 'USA', state }] },
        }).catch(() => null), // counties are a bonus; the state view stands alone
      ]);
      res.setHeader('Cache-Control', `public, s-maxage=${DAY}, stale-while-revalidate=${7 * DAY}`);
      return res.status(200).json(shapeGeography(statesData, countiesData, state, fy));
    }

    if (op === 'trends') {
      const state = String(req.query.state || '').toUpperCase();
      if (!FIPS[state]) return res.status(400).json({ error: 'state must be a two-letter code' });
      const data = await censusTrends(state);
      res.setHeader('Cache-Control', `public, s-maxage=${7 * DAY}, stale-while-revalidate=${30 * DAY}`);
      return res.status(200).json({ state, source: 'U.S. Census Bureau, Annual Survey of State Government Finances', ...data });
    }

    return res.status(400).json({ error: 'op must be agencies, geography or trends' });
  } catch (e) {
    console.error(`money ${op} failed: ${e.message}`);
    return res.status(502).json({ error: 'Federal spending data is unavailable right now.' });
  }
};

module.exports.shapeAgencies = shapeAgencies;
module.exports.shapeTrends = shapeTrends;
module.exports.trendKey = trendKey;
module.exports.shapeGeography = shapeGeography;
module.exports.lastCompleteFiscalYear = lastCompleteFiscalYear;
