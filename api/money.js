// /api/money — federal spending data for the Follow the Money page (V4).
//
//   ?op=agencies            budget authority by top-level federal agency
//   ?op=geography&state=TX  federal award obligations for every state (for
//                           rank + per capita) and for the counties in one state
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

    return res.status(400).json({ error: 'op must be agencies or geography' });
  } catch (e) {
    console.error(`money ${op} failed: ${e.message}`);
    return res.status(502).json({ error: 'Federal spending data is unavailable right now.' });
  }
};

module.exports.shapeAgencies = shapeAgencies;
module.exports.shapeGeography = shapeGeography;
module.exports.lastCompleteFiscalYear = lastCompleteFiscalYear;
