const pool = require('../db');

// Role comes from the DB, not the JWT, so demotions take effect at once.
async function isAdmin(userId) {
  const { rows } = await pool.query('SELECT role FROM users WHERE id = $1', [userId]);
  return rows[0]?.role === 'admin';
}

module.exports = { isAdmin };
