const express = require('express');
const pool = require('../db');
const authenticateToken = require('../middleware/auth');
const { sendError } = require('../utils/http');

// Mounted at /api/courts/:courtId/reviews/:reviewId/helpful
const router = express.Router({ mergeParams: true });

async function voteState(reviewId, userId) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS helpful_count, COALESCE(bool_or(user_id = $2), false) AS voted_by_me
     FROM review_votes WHERE review_id = $1`,
    [reviewId, userId]
  );
  return rows[0];
}

// One vote per user (primary key); voting twice is a no-op. Voting on your own review is refused.
router.post('/', authenticateToken, async (req, res) => {
  const { courtId, reviewId } = req.params;
  try {
    const { rows } = await pool.query('SELECT user_id FROM reviews WHERE id = $1 AND court_id = $2', [reviewId, courtId]);
    if (rows.length === 0) return res.status(404).json({ error: 'Review not found' });
    if (rows[0].user_id === req.user.id) return res.status(403).json({ error: 'You cannot vote on your own review' });
    await pool.query('INSERT INTO review_votes (review_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [reviewId, req.user.id]);
    res.json(await voteState(reviewId, req.user.id));
  } catch (err) {
    sendError(res, err);
  }
});

router.delete('/', authenticateToken, async (req, res) => {
  const { courtId, reviewId } = req.params;
  try {
    const { rows } = await pool.query('SELECT 1 FROM reviews WHERE id = $1 AND court_id = $2', [reviewId, courtId]);
    if (rows.length === 0) return res.status(404).json({ error: 'Review not found' });
    await pool.query('DELETE FROM review_votes WHERE review_id = $1 AND user_id = $2', [reviewId, req.user.id]);
    res.json(await voteState(reviewId, req.user.id));
  } catch (err) {
    sendError(res, err);
  }
});

module.exports = router;
