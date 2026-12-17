const express = require('express');
const router = express.Router();
const pool = require('../db');
const authenticateToken = require('../middleware/auth');
const { requireModerator } = require('../middleware/adminAuth');
const { sendError } = require('../utils/http');
const { VALID_FIELDS, sanitizeProposed, courtUpdate } = require('../utils/verificationFields');

const VALID_TYPES = ['correction', 'confirmation', 'addition'];
const MAX_NOTES = 1000;

// Get verification data for a specific court
router.get('/court/:courtId', async (req, res) => {
  try {
    const { courtId } = req.params;

    const courtResult = await pool.query(`
      SELECT
        id, name, address, sport_types, surface_type, court_count,
        lighting, phone_number, website_url, opening_hours,
        verification_status, verification_count, last_verified_at,
        google_rating, google_total_ratings
      FROM courts
      WHERE id = $1
    `, [courtId]);

    if (courtResult.rows.length === 0) {
      return res.status(404).json({ error: 'Court not found' });
    }

    const court = courtResult.rows[0];

    const verificationsResult = await pool.query(`
      SELECT
        cv.id, cv.field_name, cv.current_value as old_value, cv.proposed_value as new_value,
        cv.status, cv.evidence as notes, cv.created_at,
        -- showReviews=false hides the contributor's name (same rule as reviews.js and photos.js).
        CASE WHEN (u.privacy_settings->>'showReviews') = 'false' THEN NULL ELSE u.username END as contributor_name
      FROM court_verifications cv
      LEFT JOIN users u ON cv.user_id = u.id
      WHERE cv.court_id = $1
      ORDER BY cv.created_at DESC
      LIMIT 10
    `, [courtId]);

    const missingFields = ['surface_type', 'court_count', 'lighting', 'phone_number', 'website_url', 'opening_hours']
      .filter(field => [null, undefined, '', '?'].includes(court[field]));

    res.json({
      court,
      recentVerifications: verificationsResult.rows,
      missingFields,
      needsVerification: missingFields.length > 0 || court.verification_status === 'pending'
    });
  } catch (err) {
    sendError(res, err, 'Failed to fetch verification data');
  }
});

// Submit a new verification/correction for a court field
router.post('/submit', authenticateToken, async (req, res) => {
  try {
    const { courtId, fieldName, oldValue, newValue, verificationType, notes } = req.body || {};

    if (!courtId || !fieldName || !verificationType) {
      return res.status(400).json({ error: 'Missing required fields: courtId, fieldName, verificationType' });
    }
    if (!VALID_TYPES.includes(verificationType)) {
      return res.status(400).json({ error: 'Invalid verification type. Must be: correction, confirmation, or addition' });
    }
    if (!VALID_FIELDS.includes(fieldName)) {
      return res.status(400).json({ error: `Invalid field name. Valid fields: ${VALID_FIELDS.join(', ')}` });
    }
    if (notes != null && (typeof notes !== 'string' || notes.length > MAX_NOTES)) {
      return res.status(400).json({ error: `Notes must be text of ${MAX_NOTES} characters or fewer` });
    }
    const proposed = sanitizeProposed(fieldName, newValue);
    if (proposed.error) return res.status(400).json({ error: proposed.error });

    const courtCheck = await pool.query('SELECT id FROM courts WHERE id = $1', [courtId]);
    if (courtCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Court not found' });
    }

    const duplicateCheck = await pool.query(`
      SELECT id FROM court_verifications
      WHERE court_id = $1 AND user_id = $2 AND field_name = $3
        AND created_at > NOW() - INTERVAL '24 hours'
        AND status = 'pending'
    `, [courtId, req.user.id, fieldName]);
    if (duplicateCheck.rows.length > 0) {
      return res.status(400).json({ error: 'You have already submitted a verification for this field in the last 24 hours' });
    }

    const current = oldValue == null ? null
      : (typeof oldValue === 'string' ? oldValue : JSON.stringify(oldValue)).slice(0, 2000);

    const result = await pool.query(`
      INSERT INTO court_verifications
      (court_id, user_id, field_name, current_value, proposed_value, evidence)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, created_at
    `, [courtId, req.user.id, fieldName, current, proposed.value, notes || null]);

    res.status(201).json({
      message: 'Verification submitted successfully',
      verificationId: result.rows[0].id,
      submittedAt: result.rows[0].created_at
    });
  } catch (err) {
    sendError(res, err, 'Failed to submit verification');
  }
});

// Get pending verifications for moderator review
router.get('/admin/pending', authenticateToken, requireModerator, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        cv.id,
        cv.court_id,
        cv.field_name,
        cv.current_value as old_value,
        cv.proposed_value as new_value,
        cv.evidence as notes,
        cv.created_at,
        cv.status,
        u.username as contributor_name,
        c.name as court_name,
        c.address as court_address,
        'correction' as verification_type
      FROM court_verifications cv
      LEFT JOIN users u ON cv.user_id = u.id
      LEFT JOIN courts c ON cv.court_id = c.id
      WHERE cv.status = 'pending'
      ORDER BY cv.created_at ASC
      LIMIT 50
    `);

    res.json({ pendingVerifications: result.rows });
  } catch (err) {
    sendError(res, err, 'Failed to fetch pending verifications');
  }
});

// Approve or reject a verification (moderator or admin)
router.patch('/admin/:verificationId', authenticateToken, requireModerator, async (req, res) => {
  const { verificationId } = req.params;
  const { action, adminNotes } = req.body || {};

  if (!['approve', 'reject'].includes(action)) {
    return res.status(400).json({ error: 'Action must be "approve" or "reject"' });
  }
  if (adminNotes != null && (typeof adminNotes !== 'string' || adminNotes.length > MAX_NOTES)) {
    return res.status(400).json({ error: `Notes must be text of ${MAX_NOTES} characters or fewer` });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // The status guard in WHERE makes concurrent approvals apply only once.
    const claimed = await client.query(`
      UPDATE court_verifications
      SET status = $1, reviewed_at = CURRENT_TIMESTAMP, reviewed_by = $2, notes = COALESCE($3, notes)
      WHERE id = $4 AND status = 'pending'
      RETURNING court_id, field_name, proposed_value,
                (SELECT name FROM courts WHERE courts.id = court_verifications.court_id) AS court_name
    `, [action === 'approve' ? 'approved' : 'rejected', req.user.id, adminNotes || null, verificationId]);

    const verification = claimed.rows[0];
    if (!verification) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Verification not found or already processed' });
    }

    if (action === 'approve') {
      const update = courtUpdate(verification.field_name, verification.proposed_value);
      if (update.error) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: `Cannot apply this verification: ${update.error}. Reject it instead.` });
      }
      const idParam = `$${update.values.length + 1}`;
      await client.query(
        `UPDATE courts SET ${update.set},
           verification_count = COALESCE(verification_count, 0) + 1,
           last_verified_at = CURRENT_TIMESTAMP,
           verification_status = 'verified',
           updated_at = CURRENT_TIMESTAMP
         WHERE id = ${idParam}`,
        [...update.values, verification.court_id]
      );
    }

    await client.query('COMMIT');
    res.json({
      message: `Verification ${action}d successfully`,
      courtName: verification.court_name,
      fieldName: verification.field_name,
      newValue: verification.proposed_value
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    sendError(res, err, 'Failed to process verification');
  } finally {
    client.release();
  }
});

// Get verification statistics
router.get('/stats', async (req, res) => {
  try {
    const [stats, needing] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)::int AS total_verifications,
          COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_count,
          COUNT(*) FILTER (WHERE status = 'approved')::int AS approved_count,
          COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected_count,
          COUNT(DISTINCT court_id)::int AS courts_with_verifications,
          COUNT(DISTINCT user_id)::int AS contributing_users
        FROM court_verifications
      `),
      pool.query(`
        SELECT COUNT(*)::int AS courts_needing_verification
        FROM courts
        WHERE surface_type IS NULL OR court_count IS NULL OR lighting IS NULL
      `),
    ]);
    res.json({ ...stats.rows[0], ...needing.rows[0] });
  } catch (err) {
    sendError(res, err, 'Failed to fetch verification statistics');
  }
});

module.exports = router;
