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
// Re-probe every minute so applying 008 without a restart turns revocation on.
const PROBE_MS = 60_000;
let noTokenVersionSince = 0;
async function loadUser(id) {
  if (Date.now() - noTokenVersionSince >= PROBE_MS) {
    try {
      const { rows } = await pool.query('SELECT id, username, role, token_version FROM users WHERE id = $1', [id]);
      noTokenVersionSince = 0;
      return rows[0];
    } catch (err) {
      if (err.code !== '42703') throw err;
      noTokenVersionSince = Date.now();
    }
  }
  const { rows } = await pool.query('SELECT id, username, role FROM users WHERE id = $1', [id]);
  return rows[0];
}

// Returns the live user for a Bearer header, or null when the token is missing, invalid or revoked.
async function userFromHeader(header) {
  const match = /^Bearer (.+)$/i.exec(header || '');
  if (!match) return null;
  let payload;
  try {
    payload = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: [ALGORITHM] });
  } catch {
    return null;
  }
  // Load from the db so deleted users, role changes and password changes take effect immediately.
  const user = await loadUser(payload.id);
  if (!user || (user.token_version || 0) !== (payload.tv || 0)) return null;
  return { id: user.id, username: user.username, role: user.role };
}

async function authenticateToken(req, res, next) {
  if (!/^Bearer (.+)$/i.test(req.headers.authorization || '')) return res.status(401).json({ error: 'No token provided' });
  const user = await userFromHeader(req.headers.authorization);
  if (!user) return res.status(401).json(INVALID);
  req.user = user;
  next();
}

module.exports = authenticateToken;
module.exports.signToken = signToken;
module.exports.userFromHeader = userFromHeader;
