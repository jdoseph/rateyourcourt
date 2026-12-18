// Shared court SQL. Alias courts as c; rating stats as s (zeros when unreviewed).
// A per-row lateral, so WHERE filters on c (bbox, sport, saved_courts) limit which reviews get aggregated.
const COURTS_WITH_STATS = `courts c CROSS JOIN LATERAL (
  SELECT COALESCE(avg(r.rating), 0)::float8 AS average_rating,
         count(*)::int AS review_count,
         jsonb_build_object(
           '1', count(*) FILTER (WHERE r.rating = 1),
           '2', count(*) FILTER (WHERE r.rating = 2),
           '3', count(*) FILTER (WHERE r.rating = 3),
           '4', count(*) FILTER (WHERE r.rating = 4),
           '5', count(*) FILTER (WHERE r.rating = 5)
         ) AS rating_breakdown
  FROM reviews r WHERE r.court_id = c.id
) s`;

// True when the newest unexpired condition report for court c says busy.
const BUSY_NOW = `COALESCE((SELECT 'busy' = ANY(cc.conditions) FROM court_conditions cc
  WHERE cc.court_id = c.id AND cc.created_at > now() - interval '6 hours'
  ORDER BY cc.created_at DESC LIMIT 1), false)`;

module.exports = { COURTS_WITH_STATS, BUSY_NOW };
