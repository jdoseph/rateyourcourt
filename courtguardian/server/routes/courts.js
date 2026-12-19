const express = require('express');
const router = express.Router();
const pool = require('../db');
const authenticateToken = require('../middleware/auth');
const { requireAdmin } = require('../middleware/adminAuth');
const { ALLOWED_SPORTS } = require('../constants');
const { sendError } = require('../utils/http');
const { courtOrderBy, clampInt, clampLimit, clampOffset, normalizeSportTypes, buildCourtFilters } = require('../utils/validate');
const { deletePhotoFiles } = require('../utils/supabaseStorage');
const { distanceSql } = require('../services/discoveryHelpers');
const { COURTS_WITH_STATS, BUSY_NOW } = require('../db/courts');

const isLat = (n) => Number.isFinite(n) && Math.abs(n) <= 90;
const isLng = (n) => Number.isFinite(n) && Math.abs(n) <= 180;
// Numbers or numeric strings only: Number('') / Number(true) / Number([]) would sneak through as 0 or 1.
const toCoord = (v) => (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '') ? Number(v) : NaN);
const optionalText = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

// POST /api/courts (admin only; users go through /suggest)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  const { name, address, surface_type, lighting, court_count } = req.body || {};
  const lat = Number(req.body?.latitude ?? req.body?.lat);
  const lng = Number(req.body?.longitude ?? req.body?.lng);
  const sports = normalizeSportTypes(req.body?.sport_types ?? req.body?.sport_type);

  if (typeof name !== 'string' || !name.trim() || !isLat(lat) || !isLng(lng) || sports.length === 0) {
    return res.status(400).json({ error: `name, valid latitude/longitude and sport_types (${ALLOWED_SPORTS.join(', ')}) are required` });
  }
  const count = court_count == null || court_count === '' ? null : Number(court_count);
  if (count !== null && (!Number.isInteger(count) || count < 1 || count > 100)) {
    return res.status(400).json({ error: 'court_count must be a whole number from 1 to 100' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO public.courts
         (name, address, latitude, longitude, surface_type, lighting, court_count, sport_types, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::text[], $9)
       RETURNING *`,
      [
        name.trim().slice(0, 200),
        optionalText(address, 500),
        lat,
        lng,
        optionalText(surface_type, 100),
        lighting === true || lighting === 'true',
        count,
        sports,
        req.user.id,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    sendError(res, err);
  }
});

// DELETE /api/courts/:id (admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  const courtId = req.params.id;
  const client = await pool.connect();
  let released = false;

  try {
    await client.query('BEGIN');

    const courtCheck = await client.query('SELECT id, name FROM courts WHERE id = $1', [courtId]);
    if (courtCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Court not found' });
    }
    const courtName = courtCheck.rows[0].name;

    const reviewPhotos = await client.query(
      `DELETE FROM review_photos WHERE review_id IN (SELECT id FROM reviews WHERE court_id = $1)
       RETURNING file_path, thumbnail_path`,
      [courtId]
    );
    const courtPhotos = await client.query(
      'DELETE FROM court_photos WHERE court_id = $1 RETURNING file_path, thumbnail_path',
      [courtId]
    );
    // Reviews, saved courts and verifications go with the court (ON DELETE CASCADE).
    await client.query('DELETE FROM courts WHERE id = $1', [courtId]);

    await client.query('COMMIT');
    released = true;
    client.release();

    // Storage cleanup only after the rows are gone for good, and with the pg client already released.
    await Promise.all([
      deletePhotoFiles('review-photos', reviewPhotos.rows),
      deletePhotoFiles('court-photos', courtPhotos.rows),
    ]);

    console.log(`Admin ${req.admin.username} deleted court: ${courtName} (${courtId})`);
    res.json({ message: 'Court deleted successfully', deletedCourt: { id: courtId, name: courtName } });
  } catch (err) {
    if (!released) await client.query('ROLLBACK').catch(() => {});
    sendError(res, err, 'Failed to delete court');
  } finally {
    if (!released) client.release();
  }
});

// GET /api/courts/search?latitude&longitude&radius(m, 100..100000)&sportType&searchTerm&limit(1..100, default 50)&offset
router.get('/search', async (req, res) => {
  const lat = Number(req.query.latitude);
  const lng = Number(req.query.longitude);
  if (!isLat(lat) || !isLng(lng)) {
    return res.status(400).json({ error: 'Valid latitude and longitude are required' });
  }
  const radius = clampInt(req.query.radius, { def: 5000, min: 100, max: 100000 });
  const sport = ALLOWED_SPORTS.includes(req.query.sportType) ? req.query.sportType : undefined;

  // Bounding box lets courts_location_idx narrow rows before the exact distance check.
  // shortcut: no wrap at the ±180° meridian, fine for the areas this app covers.
  const latDelta = radius / 111320;
  const lngDelta = Math.min(180, radius / (111320 * Math.max(Math.cos((lat * Math.PI) / 180), 0.01)));
  const params = [lat, lng, radius, lat - latDelta, lat + latDelta, lng - lngDelta, lng + lngDelta];
  const filters = buildCourtFilters({ sport, searchTerm: req.query.searchTerm }, params.length + 1);
  const limit = clampLimit(req.query.limit, 50);
  const offset = clampOffset(req.query.offset);

  try {
    const result = await pool.query(
      `SELECT * FROM (
         SELECT c.*, s.average_rating, s.review_count, ${BUSY_NOW} AS busy_now, ${distanceSql('$1', '$2', 'c.latitude', 'c.longitude')} AS distance
         FROM ${COURTS_WITH_STATS}
         WHERE c.latitude BETWEEN $4 AND $5
           AND c.longitude BETWEEN $6 AND $7
           AND c.verification_status IN ('verified', 'pending')
           ${filters.clauses.map(cl => `AND ${cl}`).join(' ')}
       ) near
       WHERE near.distance <= $3
       ORDER BY near.distance, near.id
       LIMIT ${limit + 1} OFFSET ${offset}`,
      [...params, ...filters.params]
    );
    // One extra row tells the client whether another page exists.
    const courts = result.rows.slice(0, limit);
    res.json({ courts, hasMore: result.rows.length > limit, stats: { total: courts.length, searchRadius: radius } });
  } catch (err) {
    sendError(res, err, 'Failed to search courts');
  }
});

// GET /api/courts/count?sport_type&searchTerm
router.get('/count', async (req, res) => {
  try {
    const { clauses, params } = buildCourtFilters({ sport: req.query.sport_type, searchTerm: req.query.searchTerm });
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    // The sport chips count every sport for the same search term, so they ignore the sport filter.
    const term = buildCourtFilters({ searchTerm: req.query.searchTerm });
    const termWhere = term.clauses.length ? `WHERE ${term.clauses.join(' AND ')}` : '';
    const [result, all, bySport] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS total_count FROM courts c ${where}`, params),
      pool.query(`SELECT COUNT(*)::int AS n FROM courts c ${termWhere}`, term.params),
      pool.query(`SELECT s.sport, COUNT(*)::int AS n FROM courts c CROSS JOIN LATERAL unnest(c.sport_types) AS s(sport) ${termWhere} GROUP BY s.sport`, term.params),
    ]);
    res.json({
      total_count: result.rows[0].total_count,
      all_count: all.rows[0].n,
      by_sport: Object.fromEntries(bySport.rows.map((r) => [r.sport, r.n])),
    });
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/courts?sport_type&searchTerm&sort(name|rating|reviews)&limit(1..100, default 20)&offset
router.get('/', async (req, res) => {
  try {
    const { clauses, params } = buildCourtFilters({ sport: req.query.sport_type, searchTerm: req.query.searchTerm });
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    params.push(clampLimit(req.query.limit), clampOffset(req.query.offset));
    const result = await pool.query(
      `SELECT c.*, s.average_rating, s.review_count, ${BUSY_NOW} AS busy_now
       FROM ${COURTS_WITH_STATS}
       ${where}
       ORDER BY ${courtOrderBy(req.query.sort)}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    sendError(res, err);
  }
});

// Suggest a new court (requires authentication)
router.post('/suggest', authenticateToken, async (req, res) => {
  const { name, address, sportType, latitude, longitude, description, contactInfo } = req.body || {};

  if (typeof name !== 'string' || !name.trim() || typeof address !== 'string' || !address.trim() || !sportType) {
    return res.status(400).json({ error: 'Name, address, and sport type are required' });
  }
  if (!ALLOWED_SPORTS.includes(sportType)) {
    return res.status(400).json({ error: 'Invalid sport type' });
  }
  // Approval turns the suggestion into a court, and courts need a location.
  const lat = toCoord(latitude);
  const lng = toCoord(longitude);
  if (!isLat(lat) || !isLng(lng)) {
    return res.status(400).json({ error: 'A valid location (latitude and longitude) is required' });
  }

  try {
    const result = await pool.query(`
      INSERT INTO court_suggestions (
        name, address, sport_type, latitude, longitude,
        description, contact_info, suggested_by, status, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', CURRENT_TIMESTAMP)
      RETURNING *
    `, [
      name.trim().slice(0, 200),
      address.trim().slice(0, 500),
      sportType,
      lat,
      lng,
      optionalText(description, 2000),
      optionalText(contactInfo, 500),
      req.user.id,
    ]);

    res.status(201).json({ message: 'Court suggestion submitted successfully', suggestion: result.rows[0] });
  } catch (err) {
    sendError(res, err, 'Failed to submit court suggestion');
  }
});

// GET /api/courts/suggestions/my: the caller's own suggestions, newest first.
router.get('/suggestions/my', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, address, sport_type, status, admin_notes, created_at, reviewed_at
       FROM court_suggestions WHERE suggested_by = $1
       ORDER BY created_at DESC, id DESC`,
      [req.user.id]
    );
    res.json({ suggestions: result.rows });
  } catch (err) {
    sendError(res, err, 'Failed to fetch suggestions');
  }
});

// GET /api/courts/:id (must stay after the fixed paths above)
router.get('/:id', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.*, s.average_rating, s.review_count, s.rating_breakdown
       FROM ${COURTS_WITH_STATS}
       WHERE c.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Court not found' });
    res.json(result.rows[0]);
  } catch (err) {
    if (err.code === '22P02') return res.status(404).json({ error: 'Court not found' });
    sendError(res, err);
  }
});

const reviewsRoutes = require('./reviews');
router.use('/:courtId/reviews', reviewsRoutes);

module.exports = router;
