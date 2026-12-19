import { ALLOWED_SPORTS } from '../../constants';
import { escapeRegExp, parseSportTypes } from '../../utils/courtFormat';

/** Canonical sports a court offers (sport_types plus the legacy sport_type column). */
export function courtSports(court) {
  const names = parseSportTypes([court.sport_types, court.sport_type]).map((s) => s.toLowerCase());
  return ALLOWED_SPORTS.filter((sport) => names.includes(sport.toLowerCase()));
}

/** [{ sport, count }] for sports present in the results (or in server totals { Tennis: 8 }), most common first. */
export function sportCounts(courts, totals) {
  return ALLOWED_SPORTS
    .map((sport) => ({ sport, count: totals ? totals[sport] || 0 : courts.filter((c) => courtSports(c).includes(sport)).length }))
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);
}

const SORTS = {
  rating: (a, b) => (Number(b.average_rating) || 0) - (Number(a.average_rating) || 0),
  reviews: (a, b) => (Number(b.review_count) || 0) - (Number(a.review_count) || 0),
};

export const SORT_LABELS = { rating: 'Top rated', reviews: 'Most reviewed' };

/**
 * The server already matches every query word with ILIKE. A query of 3 characters or less is
 * usually a state code ("GA"), so only keep courts where it is a whole word, not "Garden".
 */
export function refineCourts(courts, { q = '', sort } = {}) {
  const term = q.trim();
  let result = courts;
  if (term && term.length <= 3) {
    const word = new RegExp(`\\b${escapeRegExp(term)}\\b`, 'i');
    result = result.filter((c) => word.test(c.name || '') || word.test(c.address || ''));
  }
  // The server ranks /courts by ?sort=; this re-sorts near-me results (ranked by distance). Stable, so server order holds on ties.
  if (SORTS[sort]) result = [...result].sort(SORTS[sort]);
  return result;
}

/** Search URL for the given filters; an empty search lists every court. */
export function searchPath({ q, sport, lat, lng, sort } = {}) {
  const params = new URLSearchParams();
  if (q && q.trim()) params.set('q', q.trim());
  if (sport && ALLOWED_SPORTS.includes(sport)) params.set('sport', sport);
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    params.set('lat', lat.toFixed(5));
    params.set('lng', lng.toFixed(5));
  }
  if (SORTS[sort]) params.set('sort', sort);
  if (![...params.keys()].length) params.set('show', 'all');
  return `/search?${params}`;
}
