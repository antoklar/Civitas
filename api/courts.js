// /api/courts — the U.S. Supreme Court: what's in front of it and how each
// justice voted.
//
//   ?op=term&term=2026            every case on that term's docket, with
//                                 status (granted / argued / decided), dates,
//                                 question presented, and the vote split
//   ?op=case&term=2026&docket=25-170
//                                 one case: facts, question, ruling, lower
//                                 court, and each justice's vote and opinion
//   ?op=justices&term=2026        the current bench plus, for that term,
//                                 how often each justice was in the majority,
//                                 and opinions written
//
// Case data: Oyez (Cornell LII / Justia / Chicago-Kent), no key. The roster
// of justices comes from the Court's own biographies page (official-sources
// rule). Oyez also publishes an "ideology" score per vote; it is deliberately
// dropped here to keep Civitas nonpartisan.

const OYEZ = 'https://api.oyez.org';
const SIX_HOURS = 6 * 60 * 60 * 1000;
const cache = new Map();

// Source: https://www.supremecourt.gov/about/biographies.aspx (checked 2026-12-29)
const ROSTER_SOURCE = 'https://www.supremecourt.gov/about/biographies.aspx';
const JUSTICES = [
  { name: 'John G. Roberts, Jr.', last: 'Roberts', title: 'Chief Justice', seated: '2005-09-29', nominatedBy: 'George W. Bush' },
  { name: 'Clarence Thomas', last: 'Thomas', title: 'Associate Justice', seated: '1991-10-23', nominatedBy: 'George H. W. Bush' },
  { name: 'Samuel A. Alito, Jr.', last: 'Alito', title: 'Associate Justice', seated: '2006-01-31', nominatedBy: 'George W. Bush' },
  { name: 'Sonia Sotomayor', last: 'Sotomayor', title: 'Associate Justice', seated: '2009-08-08', nominatedBy: 'Barack Obama' },
  { name: 'Elena Kagan', last: 'Kagan', title: 'Associate Justice', seated: '2010-08-07', nominatedBy: 'Barack Obama' },
  { name: 'Neil M. Gorsuch', last: 'Gorsuch', title: 'Associate Justice', seated: '2017-04-10', nominatedBy: 'Donald J. Trump' },
  { name: 'Brett M. Kavanaugh', last: 'Kavanaugh', title: 'Associate Justice', seated: '2018-10-06', nominatedBy: 'Donald J. Trump' },
  { name: 'Amy Coney Barrett', last: 'Barrett', title: 'Associate Justice', seated: '2020-10-27', nominatedBy: 'Donald J. Trump' },
  { name: 'Ketanji Brown Jackson', last: 'Jackson', title: 'Associate Justice', seated: '2022', nominatedBy: 'Joseph R. Biden' },
];

// The Court's term starts the first Monday in October.
function currentTerm(now = new Date()) {
  const y = now.getUTCFullYear();
  return now.getUTCMonth() >= 9 ? y : y - 1;
}

async function cachedJson(url) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.ts < SIX_HOURS) return hit.data;
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`Oyez ${r.status}`);
  const data = await r.json();
  cache.set(url, { data, ts: Date.now() });
  return data;
}

// Run async fn over items, at most `limit` at a time.
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch(() => null); }
  }));
  return out;
}

function text(html) {
  if (!html) return '';
  return String(html)
    .replace(/<\/p>\s*<p[^>]*>/gi, '\n\n').replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&sect;/g, '§')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

const toDate = sec => (sec ? new Date(sec * 1000).toISOString().slice(0, 10) : null);

function timelineDates(timeline) {
  const d = {};
  for (const ev of timeline || []) {
    const key = String(ev.event || '').toLowerCase();
    const first = toDate(ev.dates?.[0]);
    if (key.startsWith('granted')) d.granted = first;
    else if (key.startsWith('argued') || key.startsWith('reargued')) d.argued = toDate(ev.dates?.[ev.dates.length - 1]);
    else if (key.startsWith('decided')) d.decided = first;
  }
  return d;
}

function statusOf(d) {
  if (d.decided) return 'decided';
  if (d.argued) return 'argued';
  return 'granted';
}

function shapeListItem(c) {
  const dates = timelineDates(c.timeline);
  return {
    name: c.name,
    docket: c.docket_number,
    term: c.term,
    status: statusOf(dates),
    dates,
    question: text(c.question),
    description: text(c.description),
    justiaUrl: c.justia_url || null,
  };
}

function matchJustice(memberName = '') {
  const n = memberName.toLowerCase();
  return JUSTICES.find(j => n.includes(j.last.toLowerCase())) || null;
}

function shapeDecision(dec) {
  if (!dec) return null;
  return {
    majority: dec.majority_vote ?? null,
    minority: dec.minority_vote ?? null,
    winningParty: dec.winning_party || null,
    type: dec.decision_type || null,
    votes: (dec.votes || []).map(v => ({
      justice: v.member?.name || '',
      vote: v.vote || null,                       // "majority" | "minority" | "none"
      opinion: v.opinion_type || 'none',          // majority | concurrence | dissent | ...
      joining: (v.joining || []).map(j => j.name).filter(Boolean),
      // v.ideology intentionally omitted (nonpartisan rule).
    })),
  };
}

function shapeCase(c) {
  const dates = timelineDates(c.timeline);
  const decisions = (c.decisions || []).map(shapeDecision).filter(Boolean);
  return {
    name: c.name,
    docket: c.docket_number,
    term: c.term,
    status: statusOf(dates),
    dates,
    firstParty: c.first_party || null,
    firstPartyLabel: c.first_party_label || null,
    secondParty: c.second_party || null,
    secondPartyLabel: c.second_party_label || null,
    lowerCourt: c.lower_court?.name || null,
    facts: text(c.facts_of_the_case),
    question: text(c.question),
    conclusion: text(c.conclusion),
    decision: decisions[0] || null,
    citation: c.citation?.volume ? `${c.citation.volume} U.S. ${c.citation.page || '___'} (${c.citation.year || c.term})` : null,
    justiaUrl: c.justia_url || null,
    oyezUrl: `https://www.oyez.org/cases/${c.term}/${c.docket_number}`,
  };
}

function justiceStats(cases) {
  const stats = Object.fromEntries(JUSTICES.map(j => [j.last, { decided: 0, inMajority: 0, inMinority: 0, majorityOpinions: 0, dissents: 0, concurrences: 0 }]));
  for (const c of cases) {
    const d = c?.decision;
    if (!d?.votes?.length) continue;
    for (const v of d.votes) {
      const j = matchJustice(v.justice); if (!j) continue;
      const s = stats[j.last];
      if (v.vote === 'majority' || v.vote === 'minority') s.decided++;
      if (v.vote === 'majority') s.inMajority++;
      if (v.vote === 'minority') s.inMinority++;
      const op = String(v.opinion || '').toLowerCase();
      if (op === 'majority' || op === 'plurality') s.majorityOpinions++;
      else if (op.includes('dissent')) s.dissents++;
      else if (op.includes('concurrence')) s.concurrences++;
    }
  }
  return stats;
}

async function termCases(term) {
  const list = await cachedJson(`${OYEZ}/cases?per_page=0&filter=term:${term}`);
  return (Array.isArray(list) ? list : []).map(shapeListItem);
}

async function decidedDetails(term, items) {
  const decided = items.filter(i => i.status === 'decided');
  const details = await mapLimit(decided, 6, i => cachedJson(`${OYEZ}/cases/${term}/${encodeURIComponent(i.docket)}`).then(shapeCase));
  return details.filter(Boolean);
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const op = String(req.query.op || '');
  const term = Number(req.query.term) || currentTerm();
  if (term < 1955 || term > currentTerm() + 1) return res.status(400).json({ error: 'term out of range' });

  try {
    if (op === 'term') {
      const items = await termCases(term);
      // Attach vote splits for decided cases so the list can show "6–3".
      const details = await decidedDetails(term, items);
      const byDocket = Object.fromEntries(details.map(d => [d.docket, d]));
      const cases = items.map(i => {
        const d = byDocket[i.docket]?.decision;
        return d ? { ...i, split: d.majority != null ? `${d.majority}–${d.minority}` : null, winningParty: d.winningParty } : i;
      });
      const order = { argued: 0, granted: 1, decided: 2 };
      cases.sort((a, b) => order[a.status] - order[b.status]
        || (b.dates.decided || '').localeCompare(a.dates.decided || '')
        || (a.dates.argued || a.dates.granted || '9').localeCompare(b.dates.argued || b.dates.granted || '9'));
      res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400');
      return res.status(200).json({
        term, currentTerm: currentTerm(), cases,
        counts: { granted: cases.filter(c => c.status === 'granted').length, argued: cases.filter(c => c.status === 'argued').length, decided: cases.filter(c => c.status === 'decided').length },
        source: 'https://www.oyez.org',
      });
    }

    if (op === 'case') {
      const docket = String(req.query.docket || '');
      if (!/^[0-9A-Za-z-]{2,20}$/.test(docket)) return res.status(400).json({ error: 'docket required' });
      const c = shapeCase(await cachedJson(`${OYEZ}/cases/${term}/${encodeURIComponent(docket)}`));
      res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400');
      return res.status(200).json(c);
    }

    if (op === 'justices') {
      const details = await decidedDetails(term, await termCases(term));
      const stats = justiceStats(details);
      res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400');
      return res.status(200).json({
        term, decidedCases: details.length,
        justices: JUSTICES.map(j => ({ ...j, stats: stats[j.last] })),
        rosterSource: ROSTER_SOURCE,
      });
    }

    return res.status(400).json({ error: 'op must be term, case or justices' });
  } catch (e) {
    console.error(`courts ${op} failed: ${e.message}`);
    return res.status(502).json({ error: 'Supreme Court data is unavailable right now.' });
  }
};

Object.assign(module.exports, { shapeCase, shapeListItem, justiceStats, timelineDates, text, currentTerm, JUSTICES });
