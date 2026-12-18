// Photo reports (any signed-in user) and the photo moderation queue (moderators and admins).
const express = require('express');
const pool = require('../db');
const authenticateToken = require('../middleware/auth');
const { requireModerator } = require('../middleware/adminAuth');
const { sendError } = require('../utils/http');
const { clampLimit, clampOffset } = require('../utils/validate');
const { deletePhotoFiles } = require('../utils/supabaseStorage');

const router = express.Router();

const REPORT_REASONS = ['spam', 'inappropriate', 'wrong_court', 'other'];
const MAX_NOTE = 500;
const AUTO_HIDE_AT = 3;
// Throwaway accounts can still report (the queue shows them) but do not count toward auto-hide.
const REPORTER_MIN_AGE_DAYS = 7;
// Table names are only ever taken from this map, never from the request.
const TYPES = {
  court: { table: 'court_photos', fk: 'court_photo_id', bucket: 'court-photos' },
  review: { table: 'review_photos', fk: 'review_photo_id', bucket: 'review-photos' },
};

// Resolves :type/:id or sends 400. Ids are integer identities.
function photoTarget(req, res) {
  const t = Object.hasOwn(TYPES, req.params.type) ? TYPES[req.params.type] : null;
  const id = /^\d{1,9}$/.test(req.params.id) ? Number(req.params.id) : null;
  if (!t || !id) {
    res.status(400).json({ error: 'Invalid photo' });
    return null;
  }
  return { ...t, id };
}

router.post('/photos/:type/:id/report', authenticateToken, async (req, res) => {
  const target = photoTarget(req, res);
  if (!target) return;
  const { reason, note } = req.body || {};
  if (!REPORT_REASONS.includes(reason)) return res.status(400).json({ error: `reason must be one of: ${REPORT_REASONS.join(', ')}` });
  if (note !== undefined && note !== null && typeof note !== 'string') return res.status(400).json({ error: 'note must be text' });
  const cleanNote = typeof note === 'string' ? note.trim() : '';
  if (cleanNote.length > MAX_NOTE) return res.status(400).json({ error: `note must be ${MAX_NOTE} characters or fewer` });

  try {
    const { rows } = await pool.query(`SELECT user_id FROM ${target.table} WHERE id = $1`, [target.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Photo not found' });
    if (rows[0].user_id === req.user.id) return res.status(400).json({ error: 'You cannot report your own photo' });

    try {
      await pool.query(
        `INSERT INTO photo_reports (${target.fk}, user_id, reason, note) VALUES ($1, $2, $3, $4)`,
        [target.id, req.user.id, reason, cleanNote || null]
      );
    } catch (err) {
      if (err.code === '23505') return res.status(409).json({ error: 'You already reported this photo' });
      throw err;
    }

    // Open reports only grow between moderator actions, so a plain count-then-hide is race-safe.
    // Only established accounts count, and a photo a moderator approved (has cleared reports) waits for a moderator.
    const hidden = await pool.query(
      `UPDATE ${target.table} SET is_approved = false
       WHERE id = $1 AND is_approved
         AND NOT EXISTS (SELECT 1 FROM photo_reports WHERE ${target.fk} = $1 AND status = 'cleared')
         AND (SELECT count(*) FROM photo_reports r JOIN users u ON u.id = r.user_id
              WHERE r.${target.fk} = $1 AND r.status = 'open'
                AND u.created_at < now() - make_interval(days => $3)) >= $2
       RETURNING id`,
      [target.id, AUTO_HIDE_AT, REPORTER_MIN_AGE_DAYS]
    );
    res.status(201).json({ message: 'Report received', hidden: hidden.rowCount > 0 });
  } catch (err) {
    sendError(res, err, 'Failed to report photo');
  }
});

const queueSelect = (type) => {
  const { table, fk } = TYPES[type];
  const court = type === 'court' ? 'c.id = p.court_id' : 'c.id = (SELECT court_id FROM reviews WHERE id = p.review_id)';
  return `
    SELECT '${type}' AS photo_type, p.id, p.file_path AS photo_url, COALESCE(p.thumbnail_path, p.file_path) AS thumbnail_url,
           p.is_approved, p.created_at, p.user_id, u.username, c.id AS court_id, c.name AS court_name,
           count(r.id)::int AS report_count,
           COALESCE(array_agg(DISTINCT r.reason) FILTER (WHERE r.id IS NOT NULL), '{}') AS reasons,
           COALESCE(array_agg(r.note ORDER BY r.created_at) FILTER (WHERE r.note IS NOT NULL), '{}') AS notes,
           max(r.created_at) AS last_reported_at
    FROM ${table} p
    LEFT JOIN users u ON u.id = p.user_id
    LEFT JOIN courts c ON ${court}
    LEFT JOIN photo_reports r ON r.${fk} = p.id AND r.status = 'open'
    GROUP BY p.id, u.username, c.id
    HAVING NOT p.is_approved OR count(r.id) > 0`;
};

// Reported or hidden photos, most reported first. ?limit (1..100, default 50) &offset.
router.get('/moderation/photos', authenticateToken, requireModerator, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `${queueSelect('court')} UNION ALL ${queueSelect('review')}
       ORDER BY report_count DESC, last_reported_at DESC NULLS LAST, created_at DESC
       LIMIT $1 OFFSET $2`,
      [clampLimit(req.query.limit, 50), clampOffset(req.query.offset)]
    );
    res.json({ photos: rows });
  } catch (err) {
    sendError(res, err, 'Failed to load moderation queue');
  }
});

// Makes the photo public again and clears its open reports (those users cannot report it again).
router.patch('/moderation/photos/:type/:id/approve', authenticateToken, requireModerator, async (req, res) => {
  const target = photoTarget(req, res);
  if (!target) return;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const updated = await client.query(`UPDATE ${target.table} SET is_approved = true WHERE id = $1`, [target.id]);
    if (updated.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Photo not found' });
    }
    const cleared = await client.query(
      `UPDATE photo_reports SET status = 'cleared' WHERE ${target.fk} = $1 AND status = 'open'`,
      [target.id]
    );
    await client.query('COMMIT');
    res.json({ message: 'Photo approved', cleared: cleared.rowCount });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    sendError(res, err, 'Failed to approve photo');
  } finally {
    client.release();
  }
});

// Deletes the photo row (its reports cascade) and then its stored files.
router.delete('/moderation/photos/:type/:id', authenticateToken, requireModerator, async (req, res) => {
  const target = photoTarget(req, res);
  if (!target) return;
  try {
    const { rows } = await pool.query(
      `DELETE FROM ${target.table} WHERE id = $1 RETURNING file_path, thumbnail_path`,
      [target.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Photo not found' });
    await deletePhotoFiles(target.bucket, rows);
    res.json({ message: 'Photo removed' });
  } catch (err) {
    sendError(res, err, 'Failed to remove photo');
  }
});

module.exports = router;
