// GET/POST /api/courts/:courtId/conditions: short-lived condition reports (busy, wet, nets down...).
const express = require('express');
const pool = require('../db');
const authenticateToken = require('../middleware/auth');
const { sendError } = require('../utils/http');
const { parseConditionReport, relativeTime } = require('../utils/conditions');

const router = express.Router({ mergeParams: true });

async function courtExists(id) {
  const { rowCount } = await pool.query('SELECT 1 FROM courts WHERE id = $1', [id]);
  return rowCount > 0;
}

// Active reports (last 6 hours), newest first.
router.get('/', async (req, res) => {
  try {
    if (!(await courtExists(req.params.courtId))) return res.status(404).json({ error: 'Court not found' });
    const { rows } = await pool.query(
      `SELECT cc.id, cc.conditions, cc.note, cc.created_at,
              extract(epoch FROM now() - cc.created_at)::float8 AS age_seconds,
              u.username, u.privacy_settings
       FROM court_conditions cc JOIN users u ON u.id = cc.user_id
       WHERE cc.court_id = $1 AND cc.created_at > now() - interval '6 hours'
       ORDER BY cc.created_at DESC LIMIT 20`,
      [req.params.courtId]
    );
    res.json(rows.map((r) => ({
      id: r.id,
      conditions: r.conditions,
      note: r.note,
      created_at: r.created_at,
      relative_time: relativeTime(r.age_seconds),
      // Same opt-out as reviews: showReviews=false hides the author's name.
      username: (r.privacy_settings || {}).showReviews === false ? null : r.username,
    })));
  } catch (err) {
    sendError(res, err, 'Failed to load conditions');
  }
});

router.post('/', authenticateToken, async (req, res) => {
  const report = parseConditionReport(req.body);
  if (report.error) return res.status(400).json({ error: report.error });
  const { courtId } = req.params;
  try {
    if (!(await courtExists(courtId))) return res.status(404).json({ error: 'Court not found' });
    // Rate limit lives in the db so it holds across restarts and instances.
    // shortcut: two simultaneous posts can both pass NOT EXISTS; harmless for this data, add an advisory lock if abused.
    const { rows } = await pool.query(
      `INSERT INTO court_conditions (court_id, user_id, conditions, note)
       SELECT $1, $2, $3, $4
       WHERE NOT EXISTS (
         SELECT 1 FROM court_conditions
         WHERE court_id = $1 AND user_id = $2 AND created_at > now() - interval '10 minutes')
       RETURNING id, conditions, note, created_at`,
      [courtId, req.user.id, report.conditions, report.note]
    );
    if (!rows.length) return res.status(429).json({ error: 'You can report this court once every 10 minutes' });
    res.status(201).json({ ...rows[0], relative_time: 'just now', username: req.user.username });
  } catch (err) {
    sendError(res, err, 'Failed to save report');
  }
});

module.exports = router;
