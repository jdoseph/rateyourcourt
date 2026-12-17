const jwt = require('jsonwebtoken');
const pool = require('../db');

const ALGORITHM = 'HS256';
const INVALID = { error: 'Invalid or expired token' };

function signToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role || 'user', tv: user.token_version || 0 },
    process.env.JWT_SECRET,
    { algorithm: ALGORITHM, expiresIn: '7d' }
  );
}

// Until migration 008 adds users.token_version, fall back to a query without it (no revocation).
let hasTokenVersion = true;
async function loadUser(id) {
  if (hasTokenVersion) {
    try {
      const { rows } = await pool.query('SELECT id, username, role, token_version FROM users WHERE id = $1', [id]);
      return rows[0];
    } catch (err) {
      if (err.code !== '42703') throw err;
      hasTokenVersion = false;
    }
  }
  const { rows } = await pool.query('SELECT id, username, role FROM users WHERE id = $1', [id]);
  return rows[0];
}

async function authenticateToken(req, res, next) {
  const match = /^Bearer (.+)$/i.exec(req.headers.authorization || '');
  if (!match) return res.status(401).json({ error: 'No token provided' });

  let payload;
  try {
    payload = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: [ALGORITHM] });
  } catch {
    return res.status(401).json(INVALID);
  }

  // Load from the db so deleted users, role changes and password changes take effect immediately.
  const user = await loadUser(payload.id);
  if (!user || (user.token_version || 0) !== (payload.tv || 0)) return res.status(401).json(INVALID);
  req.user = { id: user.id, username: user.username, role: user.role };
  next();
}

module.exports = authenticateToken;
module.exports.signToken = signToken;
