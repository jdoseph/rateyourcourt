// Account-wide actions under /api/users: data export and revoking every session.
const express = require('express');
const pool = require('../db');
const authenticateToken = require('../middleware/auth');
const { signToken } = authenticateToken;

const router = express.Router();

// Explicit columns so password, google_id and token_version never leave the server.
router.get('/export', authenticateToken, async (req, res) => {
  const q = (sql) => pool.query(sql, [req.user.id]).then((r) => r.rows);
  const [[user], reviews, savedCourts, suggestions, verifications] = await Promise.all([
    q(`SELECT id, username, email, role, avatar_url, avatar_colors, notification_settings, privacy_settings, created_at, updated_at
       FROM users WHERE id = $1`),
    q(`SELECT r.id, r.court_id, c.name AS court_name, r.rating, r.comment, r.created_at, r.updated_at
       FROM reviews r JOIN courts c ON c.id = r.court_id WHERE r.user_id = $1 ORDER BY r.created_at`),
    q(`SELECT sc.court_id, c.name AS court_name, c.address, sc.created_at
       FROM saved_courts sc JOIN courts c ON c.id = sc.court_id WHERE sc.user_id = $1 ORDER BY sc.created_at`),
    q(`SELECT id, name, address, sport_type, latitude, longitude, description, contact_info, status, admin_notes, created_at, reviewed_at
       FROM court_suggestions WHERE suggested_by = $1 ORDER BY created_at`),
    q(`SELECT id, court_id, field_name, old_value, new_value, verification_type, status, notes, admin_notes, created_at, reviewed_at
       FROM court_verifications WHERE user_id = $1 ORDER BY created_at`),
  ]);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const { notification_settings, privacy_settings, ...profile } = user;
  const now = new Date().toISOString();
  res.attachment(`rate-your-court-data-${now.slice(0, 10)}.json`);
  res.json({
    exported_at: now,
    profile,
    settings: { notifications: notification_settings, privacy: privacy_settings },
    reviews,
    saved_courts: savedCourts,
    suggestions,
    verifications,
  });
});

// Bumping token_version revokes every token issued so far; the caller gets a fresh one.
router.post('/logout-all', authenticateToken, async (req, res) => {
  const { rows: [user] } = await pool.query(
    'UPDATE users SET token_version = token_version + 1 WHERE id = $1 RETURNING id, username, role, token_version',
    [req.user.id]
  );
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ message: 'Logged out of all other devices', token: signToken(user) });
});

module.exports = router;
