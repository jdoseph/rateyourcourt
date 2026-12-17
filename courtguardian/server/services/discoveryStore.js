// Single home for discovery persistence, used by routes/discovery.js and jobs/courtDiscoveryQueue.js.
const pool = require('../db');
const googlePlacesService = require('./googlePlacesService');
const { snapArea, distanceSql, jsonOrNull, safeErrorSummary } = require('./discoveryHelpers');

// Most recent successful search of this area newer than `maxAge` (a Postgres interval like '24 hours').
async function findRecentSearch(area, sportType, maxAge) {
  const { rows } = await pool.query(`
    SELECT * FROM discovery_areas
    WHERE latitude = $1 AND longitude = $2 AND radius = $3 AND sport_type = $4
      AND last_discovered > NOW() - $5::interval
    ORDER BY last_discovered DESC
    LIMIT 1
  `, [area.latitude, area.longitude, area.radius, sportType, maxAge]);
  return rows[0] || null;
}

// Written only after a successful search, so a failed one (e.g. quota) does not block retries.
async function markAreaSearched(area, sportType, courtsFound) {
  await pool.query(`
    INSERT INTO discovery_areas (latitude, longitude, radius, sport_type, total_found, last_discovered)
    VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
    ON CONFLICT (latitude, longitude, radius, sport_type)
    DO UPDATE SET total_found = EXCLUDED.total_found, last_discovered = CURRENT_TIMESTAMP
  `, [area.latitude, area.longitude, area.radius, sportType, courtsFound]);
}

async function getCourtsNear(latitude, longitude, radius, sportType) {
  const distance = distanceSql('$1', '$2');
  const { rows } = await pool.query(`
    SELECT *, ${distance} AS distance
    FROM courts
    WHERE latitude IS NOT NULL AND longitude IS NOT NULL
      AND verification_status != 'rejected'
      AND ${distance} <= $3
      -- shortcut: ILIKE matches corrupted sport_types rows ($4 is an ALLOWED_SPORTS value); drop it once migration 009 has run.
      AND (sport_type = $4 OR $4 = ANY(sport_types) OR sport_types::text ILIKE '%' || $4 || '%')
    ORDER BY distance
  `, [latitude, longitude, radius, sportType]);
  return rows;
}

async function saveDiscoveredCourt(court, createdBy) {
  const hours = jsonOrNull(court.opening_hours);
  const photos = jsonOrNull(court.photos);
  const sports = court.sport_types || [court.sport_type];

  if (court.google_place_id) {
    const { rows } = await pool.query(`
      UPDATE courts SET
        google_rating = COALESCE($2, google_rating),
        google_total_ratings = COALESCE($3, google_total_ratings),
        phone_number = COALESCE($4, phone_number),
        website_url = COALESCE($5, website_url),
        opening_hours = COALESCE($6, opening_hours),
        price_level = COALESCE($7, price_level),
        photos = COALESCE($8, photos),
        sport_types = ARRAY(SELECT DISTINCT unnest(COALESCE(sport_types, '{}') || $9::text[])),
        updated_at = CURRENT_TIMESTAMP
      WHERE google_place_id = $1
      RETURNING *
    `, [court.google_place_id, court.google_rating, court.google_total_ratings, court.phone_number,
      court.website_url, hours, court.price_level, photos, sports]);
    if (rows[0]) return { court: rows[0], isNew: false };
  }

  const dup = await pool.query(`
    SELECT * FROM courts
    WHERE LOWER(name) = LOWER($1)
      AND latitude IS NOT NULL AND longitude IS NOT NULL
      AND ${distanceSql('$2', '$3')} <= 100
    LIMIT 1
  `, [court.name, court.latitude, court.longitude]);
  if (dup.rows[0]) return { court: dup.rows[0], isNew: false };

  const { rows } = await pool.query(`
    INSERT INTO courts (
      name, sport_type, sport_types, address, surface_type, lighting, court_count,
      lat, lng, latitude, longitude, google_place_id, google_rating, google_total_ratings,
      phone_number, website_url, opening_hours, price_level, photos,
      verification_status, discovery_source, created_by, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
      CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    RETURNING *
  `, [court.name, court.sport_type || sports[0], sports, court.address, court.surface_type, court.lighting,
    court.court_count, court.latitude, court.longitude, court.google_place_id, court.google_rating,
    court.google_total_ratings, court.phone_number, court.website_url, hours, court.price_level, photos,
    court.verification_status, court.discovery_source, createdBy]);
  return { court: rows[0], isNew: true };
}

// Google search + save. Throws on Google failure without recording the area.
async function discoverAndSave({ latitude, longitude, radius, sportType, createdBy = null, onProgress }) {
  const area = snapArea(latitude, longitude, radius);
  const found = await googlePlacesService.searchCourts(latitude, longitude, area.radius, sportType);

  const courts = [];
  let newCount = 0;
  for (const [i, data] of found.entries()) {
    try {
      const saved = await saveDiscoveredCourt(data, createdBy);
      if (saved.isNew) newCount++;
      courts.push(saved.court);
    } catch (error) {
      console.error(`Saving discovered court failed: ${safeErrorSummary(error)}`);
    }
    if (onProgress) await onProgress((i + 1) / found.length);
  }

  await markAreaSearched(area, sportType, courts.length);
  return { courts, newCount, duplicates: courts.length - newCount, area };
}

module.exports = { findRecentSearch, markAreaSearched, getCourtsNear, saveDiscoveredCourt, discoverAndSave };
