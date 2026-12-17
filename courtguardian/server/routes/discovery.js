const express = require('express');
const googlePlacesService = require('../services/googlePlacesService');
const discoveryStore = require('../services/discoveryStore');
const { parseCoordinates, clampRadius, snapArea, placesErrorResponse, safeErrorSummary, MAX_RADIUS } = require('../services/discoveryHelpers');
const { ALLOWED_SPORTS } = require('../constants');
const authenticateToken = require('../middleware/auth');
const { expensiveLimiter, geocodeLimiter } = require('../middleware/rateLimit');
const { requireAdmin, requireModerator } = require('../middleware/adminAuth');
const pool = require('../db');
const { sendError } = require('../utils/http');

const router = express.Router();
const SUGGESTION_STATUSES = ['pending', 'approved', 'rejected'];

function sendPlacesError(res, error, fallback) {
  console.error(`${fallback}: ${safeErrorSummary(error)}`);
  const { status, error: message } = placesErrorResponse(error, fallback);
  res.status(status).json({ error: message });
}

// Public: the homepage address search runs before sign-in, so a strict per-IP limit guards the quota.
router.post('/geocode', geocodeLimiter, async (req, res) => {
  const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
  if (!address) return res.status(400).json({ error: 'Address is required' });
  if (address.length > 200) return res.status(400).json({ error: 'Address is too long' });

  try {
    res.json(await googlePlacesService.geocodeAddress(address));
  } catch (error) {
    sendPlacesError(res, error, 'Failed to geocode address');
  }
});

router.post('/reverse-geocode', geocodeLimiter, async (req, res) => {
  const coords = parseCoordinates(req.body?.latitude, req.body?.longitude);
  if (!coords) return res.status(400).json({ error: 'Valid latitude and longitude are required' });

  try {
    res.json(await googlePlacesService.reverseGeocode(coords.latitude, coords.longitude));
  } catch (error) {
    sendPlacesError(res, error, 'Failed to reverse geocode coordinates');
  }
});

router.post('/admin/discover', authenticateToken, requireAdmin, expensiveLimiter, async (req, res) => {
  const { sportType } = req.body || {};
  const coords = parseCoordinates(req.body?.latitude, req.body?.longitude);
  if (!coords) return res.status(400).json({ error: 'Valid latitude and longitude are required' });
  if (!sportType || !ALLOWED_SPORTS.includes(sportType)) {
    return res.status(400).json({ error: 'Valid sport type is required' });
  }
  if (Number(req.body.radius) > MAX_RADIUS) return res.status(400).json({ error: 'Radius cannot exceed 50km' });
  const radius = clampRadius(req.body.radius);

  try {
    const area = snapArea(coords.latitude, coords.longitude, radius);
    const recent = await discoveryStore.findRecentSearch(area, sportType, '24 hours');
    if (recent) {
      const courts = await discoveryStore.getCourtsNear(coords.latitude, coords.longitude, radius, sportType);
      return res.json({ courts, fromCache: true, searchArea: recent });
    }

    const result = await discoveryStore.discoverAndSave({ ...coords, radius, sportType, createdBy: req.user.id });
    res.json({
      courts: result.courts,
      stats: { total: result.courts.length, new: result.newCount, duplicates: result.duplicates, searchRadius: radius },
      fromCache: false,
    });
  } catch (error) {
    sendPlacesError(res, error, 'Failed to discover courts');
  }
});

const SUGGESTION_SELECT = `
  SELECT cs.*,
         u.username AS suggested_by_username,
         u.email AS suggested_by_email,
         admin.username AS reviewed_by_username
  FROM court_suggestions cs
  JOIN users u ON cs.suggested_by = u.id
  LEFT JOIN users admin ON cs.reviewed_by = admin.id`;

async function getCourtSuggestionById(id) {
  const { rows } = await pool.query(`${SUGGESTION_SELECT} WHERE cs.id = $1`, [id]);
  return rows[0] || null;
}

router.get('/admin/suggestions', authenticateToken, requireModerator, async (req, res) => {
  const status = SUGGESTION_STATUSES.includes(req.query.status) ? req.query.status : 'pending';
  const parsedLimit = parseInt(req.query.limit, 10);
  const limit = parsedLimit >= 1 ? Math.min(parsedLimit, 100) : 20;
  const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);

  try {
    const [list, count] = await Promise.all([
      pool.query(`${SUGGESTION_SELECT} WHERE cs.status = $1 ORDER BY cs.created_at DESC LIMIT $2 OFFSET $3`, [status, limit, offset]),
      pool.query('SELECT COUNT(*) FROM court_suggestions WHERE status = $1', [status]),
    ]);
    res.json({
      suggestions: list.rows,
      pagination: { total: parseInt(count.rows[0].count, 10), limit, offset },
    });
  } catch (error) {
    sendError(res, error, 'Failed to fetch suggestions');
  }
});

router.patch('/admin/suggestions/:id', authenticateToken, requireModerator, async (req, res) => {
  const { id } = req.params;
  const { status, adminNotes, createCourt = false } = req.body || {};
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Status must be approved or rejected' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [suggestion] } = await client.query('SELECT * FROM court_suggestions WHERE id = $1 FOR UPDATE', [id]);
    if (!suggestion) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Suggestion not found' });
    }
    const willCreate = status === 'approved' && createCourt && suggestion.status !== 'approved';
    if (willCreate && (suggestion.latitude == null || suggestion.longitude == null)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Suggestion has no coordinates, so a court cannot be created' });
    }

    const { rows: [updated] } = await client.query(`
      UPDATE court_suggestions
      SET status = $2, admin_notes = $3, reviewed_by = $4, reviewed_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
    `, [id, status, adminNotes ?? null, req.user.id]);

    let court = null;
    // Skip when already approved so re-saving an approval does not create a second court.
    if (willCreate) {
      const { rows } = await client.query(`
        INSERT INTO courts (name, sport_types, address, latitude, longitude, verification_status, discovery_source, created_by)
        VALUES ($1, $2, $3, $4, $5, 'pending', 'user_submission', $6)
        RETURNING *
      `, [suggestion.name, [suggestion.sport_type], suggestion.address,
        suggestion.latitude, suggestion.longitude, suggestion.suggested_by]);
      court = rows[0];
    }

    await client.query('COMMIT');
    res.json({ suggestion: updated, court, message: `Suggestion ${status} successfully` });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    sendError(res, error, 'Failed to review suggestion');
  } finally {
    client.release();
  }
});

router.get('/admin/suggestions/:id', authenticateToken, requireModerator, async (req, res) => {
  try {
    const suggestion = await getCourtSuggestionById(req.params.id);
    if (!suggestion) return res.status(404).json({ error: 'Suggestion not found' });
    res.json({ suggestion });
  } catch (error) {
    sendError(res, error, 'Failed to fetch suggestion details');
  }
});

module.exports = router;
