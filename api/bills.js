// Router for bill and AI endpoints. These used to be six separate serverless
// functions; Vercel's Hobby plan caps a project at 12, so they share one.
// Old URLs (/api/bills-feed, /api/bill-detail, ...) still work: vercel.json
// rewrites each to /api/bills?op=<name>, and the original query string is
// passed through unchanged.

const HANDLERS = {
  feed:      require('./_bills-feed'),
  search:    require('./_bills-search'),
  detail:    require('./_bill-detail'),
  positions: require('./_party-positions'),
  plain:     require('./_plain-english'),
  auth:      require('./_auth'),
};

module.exports = async (req, res) => {
  const op = String(req.query.op || '');
  const handler = HANDLERS[op];
  if (!handler) return res.status(404).json({ error: `Unknown op: ${op || '(none)'}` });
  return handler(req, res);
};

module.exports.HANDLERS = HANDLERS;
