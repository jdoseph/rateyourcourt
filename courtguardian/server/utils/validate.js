const { ALLOWED_SPORTS } = require('../constants');

function clampInt(value, { def, min, max }) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return def;
  return Math.min(Math.max(n, min), max);
}

const clampLimit = (value, def = 20) => clampInt(value, { def, min: 1, max: 100 });
const clampOffset = (value) => clampInt(value, { def: 0, min: 0, max: 1000000 });

// Integer 1..5 or null. Rejects '3.5', 'abc', true.
function parseRating(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
}

// Accepts arrays, plain strings, Postgres '{a,"b"}' literals, JSON arrays and
// the corrupted ['{"Tennis"}'] rows left by old verifications.
function normalizeSportTypes(value) {
  const raw = (Array.isArray(value) ? value : [value]).flat(Infinity);
  const out = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    for (const part of item.replace(/[{}[\]"]/g, '').split(',')) {
      const match = ALLOWED_SPORTS.find(s => s.toLowerCase() === part.trim().toLowerCase());
      if (match && !out.includes(match)) out.push(match);
    }
  }
  return out;
}

const escapeLike = (s) => s.replace(/[\\%_]/g, '\\$&');

// WHERE clauses for sport + free-text search. Placeholders start at $startIdx.
function buildCourtFilters({ sport, searchTerm }, startIdx = 1, alias = 'c') {
  const clauses = [];
  const params = [];
  const p = () => `$${startIdx + params.length}`;
  if (typeof sport === 'string' && sport) {
    const ph = p();
    params.push(sport);
    const like = p();
    params.push(`%${escapeLike(sport)}%`);
    // shortcut: the ILIKE matches rows with corrupted sport_types ('{"Tennis,Pickleball"}'); drop it once migration 009 has run.
    clauses.push(`(${alias}.sport_type = ${ph} OR ${ph} = ANY(${alias}.sport_types) OR ${alias}.sport_types::text ILIKE ${like})`);
  }
  if (typeof searchTerm === 'string') {
    const words = searchTerm.slice(0, 200).trim().split(/\s+/).filter(Boolean).slice(0, 10);
    for (const word of words) {
      const ph = p();
      clauses.push(`(${alias}.name ILIKE ${ph} OR ${alias}.address ILIKE ${ph})`);
      params.push(`%${escapeLike(word)}%`);
    }
  }
  return { clauses, params };
}

// Whitelisted ORDER BY for GET /api/courts?sort=; unknown values fall back to name.
const COURT_SORTS = {
  name: 'c.name, c.id',
  rating: 'r.average_rating DESC NULLS LAST, r.review_count DESC, c.name, c.id',
  reviews: 'r.review_count DESC, c.name, c.id',
};
const courtOrderBy = (sort) => (typeof sort === 'string' && Object.hasOwn(COURT_SORTS, sort) ? COURT_SORTS[sort] : COURT_SORTS.name);

module.exports = { courtOrderBy, clampInt, clampLimit, clampOffset, parseRating, normalizeSportTypes, escapeLike, buildCourtFilters };
