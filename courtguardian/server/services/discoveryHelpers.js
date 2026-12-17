// Pure helpers shared by discovery routes and jobs. No db/redis imports, so tests can load this.

const MAX_RADIUS = 50000;

// Returns { latitude, longitude } or null. Accepts 0, rejects out-of-range values.
function parseCoordinates(lat, lng) {
  if (lat === null || lat === undefined || lat === '' || lng === null || lng === undefined || lng === '') {
    return null;
  }
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
  return { latitude, longitude };
}

function clampRadius(radius, fallback = 5000) {
  const r = parseInt(radius, 10);
  if (!Number.isFinite(r) || r < 1) return fallback;
  return Math.min(r, MAX_RADIUS);
}

// Snap to a ~1km grid so nearby searches share one discovery_areas row (exact float match otherwise never hits).
function snapArea(latitude, longitude, radius) {
  return {
    latitude: Math.round(latitude * 100) / 100,
    longitude: Math.round(longitude * 100) / 100,
    radius: clampRadius(radius),
  };
}

// Haversine distance in meters from ($lat,$lng) to the row's latitude/longitude.
// acos argument is clamped: float error can exceed 1 for identical points and Postgres then raises.
function distanceSql(latParam, lngParam, latCol = 'latitude', lngCol = 'longitude') {
  return `(6371000 * acos(LEAST(1, GREATEST(-1,
    cos(radians(${latParam})) * cos(radians(${latCol})) * cos(radians(${lngCol}) - radians(${lngParam}))
    + sin(radians(${latParam})) * sin(radians(${latCol}))))))`;
}

// JSON.stringify(null) is the string 'null', which defeats COALESCE in SQL.
function jsonOrNull(value) {
  return value === null || value === undefined ? null : JSON.stringify(value);
}

// Maps a Google/axios error to a safe client response. Never exposes the raw message.
function placesErrorResponse(error, fallback = 'Request failed') {
  const status = error && error.placesStatus;
  if (status === 'OVER_QUERY_LIMIT' || status === 'RESOURCE_EXHAUSTED') {
    return { status: 429, error: 'Google API quota exceeded. Please try again later' };
  }
  if (status === 'REQUEST_DENIED' || status === 'NO_API_KEY') {
    return { status: 503, error: 'Google API is not configured' };
  }
  if (status === 'ZERO_RESULTS') {
    return { status: 404, error: 'No results found for that location' };
  }
  if (status === 'INVALID_REQUEST') {
    return { status: 400, error: 'Invalid location' };
  }
  const code = error && error.code;
  if (['ECONNABORTED', 'ETIMEDOUT', 'ECONNRESET', 'ENOTFOUND', 'EAI_AGAIN'].includes(code)) {
    return { status: 504, error: 'Google API did not respond. Please try again' };
  }
  return { status: 500, error: fallback };
}

// Log line that never includes the axios config (it carries the API key in params/URL).
function safeErrorSummary(error) {
  if (!error) return 'unknown error';
  const parts = [error.message];
  if (error.code) parts.push(`code=${error.code}`);
  if (error.response) parts.push(`http=${error.response.status}`);
  if (error.placesStatus) parts.push(`places=${error.placesStatus}`);
  return parts.join(' ');
}

// Same area + sport + UTC day gives the same Bull jobId, so a retried or timed-out add does not queue a duplicate.
function discoveryJobId(name, latitude, longitude, radius, sportType, now = new Date()) {
  const a = snapArea(latitude, longitude, radius);
  return `${name}:${a.latitude}:${a.longitude}:${a.radius}:${sportType}:${now.toISOString().slice(0, 10)}`;
}

module.exports = {
  MAX_RADIUS,
  discoveryJobId,
  parseCoordinates,
  clampRadius,
  snapArea,
  distanceSql,
  jsonOrNull,
  placesErrorResponse,
  safeErrorSummary,
};
