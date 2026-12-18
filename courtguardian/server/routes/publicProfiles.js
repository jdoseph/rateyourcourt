const express = require('express');
const pool = require('../db');
const { validateUsername } = require('../models/userValidation');

const router = express.Router();
const NOT_FOUND = { error: 'User not found' };

// Public, no auth. profileVisibility other than 'public' is 404. showReviews=false (same rule as reviews.js) hides stats and reviews, not the header.
router.get('/:username', async (req, res) => {
  const { username } = req.params;
  if (validateUsername(username)) return res.status(404).json(NOT_FOUND);

  const { rows } = await pool.query(
    `SELECT id, username, avatar_colors, created_at, privacy_settings
     FROM users WHERE lower(username) = lower($1)`,
    [username]
  );
  const user = rows[0];
  if (!user) return res.status(404).json(NOT_FOUND);

  const settings = user.privacy_settings || {};
  // 'private' and 'friends' (no friends feature) both mean not public.
  if (settings.profileVisibility && settings.profileVisibility !== 'public') return res.status(404).json(NOT_FOUND);

  const profile = { username: user.username, avatar_colors: user.avatar_colors, created_at: user.created_at };
  if (settings.showReviews === false) {
    return res.json({ user: { ...profile, reviews_private: true } });
  }

  const reviews = (await pool.query(
    `SELECT r.id, r.rating, r.comment, r.created_at, c.id AS court_id, c.name AS court_name
     FROM reviews r JOIN courts c ON c.id = r.court_id
     WHERE r.user_id = $1 ORDER BY r.created_at DESC, r.id`,
    [user.id]
  )).rows;
  const average = reviews.length ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : null;

  res.json({
    user: {
      ...profile,
      reviews_private: false,
      review_count: reviews.length,
      average_rating: average == null ? null : Math.round(average * 10) / 10,
      reviews,
    },
  });
});

module.exports = router;
