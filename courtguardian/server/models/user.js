const pool = require('../db');
const bcrypt = require('bcryptjs');

const SALT_ROUNDS = 10;
const PUBLIC_COLUMNS = 'id, username, email, role, avatar_colors, notification_settings, privacy_settings, created_at';

const httpError = (status, message) => Object.assign(new Error(message), { status, expose: true });

async function createUser(username, email, password) {
  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const result = await pool.query(
    `INSERT INTO users (username, email, password) VALUES ($1, $2, $3) RETURNING ${PUBLIC_COLUMNS}`,
    [username, email, hashedPassword]
  );
  return result.rows[0];
}

// Case-insensitive: rows created before emails were lowercased may be mixed case.
async function findUserByEmail(email) {
  const result = await pool.query(
    'SELECT * FROM users WHERE LOWER(email) = LOWER($1) ORDER BY (email = $1) DESC LIMIT 1',
    [email]
  );
  return result.rows[0];
}

async function findUserByGoogleId(googleId) {
  const result = await pool.query('SELECT * FROM users WHERE google_id = $1', [googleId]);
  return result.rows[0];
}

async function findUserById(id) {
  const result = await pool.query(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`, [id]);
  return result.rows[0];
}

async function validatePassword(email, password) {
  const user = await findUserByEmail(email);
  if (!user || !user.password) return null; // Google-only accounts have no password
  const isValid = await bcrypt.compare(password, user.password);
  return isValid ? user : null;
}

async function updateUser(userId, column, value) {
  const result = await pool.query(
    `UPDATE users SET ${column} = $1 WHERE id = $2 RETURNING ${PUBLIC_COLUMNS}`,
    [value, userId]
  );
  return result.rows[0];
}

const updateUserAvatarColors = (userId, avatarColors) => updateUser(userId, 'avatar_colors', JSON.stringify(avatarColors));
const updateUserNotificationSettings = (userId, settings) => updateUser(userId, 'notification_settings', JSON.stringify(settings));
const updateUserPrivacySettings = (userId, settings) => updateUser(userId, 'privacy_settings', JSON.stringify(settings));
const updateUsername = (userId, username) => updateUser(userId, 'username', username);

// Bumps token_version so every previously issued JWT stops working.
async function updateUserPassword(userId, currentPassword, newPassword) {
  const { rows } = await pool.query('SELECT password FROM users WHERE id = $1', [userId]);
  if (!rows[0]) return null;
  if (!rows[0].password) throw httpError(400, 'This account uses Google sign-in and has no password');
  if (!(await bcrypt.compare(currentPassword, rows[0].password))) {
    throw httpError(400, 'Current password is incorrect');
  }

  const hashed = await bcrypt.hash(newPassword, SALT_ROUNDS);
  try {
    const result = await pool.query(
      `UPDATE users SET password = $1, token_version = COALESCE(token_version, 0) + 1 WHERE id = $2
       RETURNING ${PUBLIC_COLUMNS}, token_version`,
      [hashed, userId]
    );
    return result.rows[0];
  } catch (err) {
    if (err.code !== '42703') throw err; // migration 008 not applied yet
    return updateUser(userId, 'password', hashed);
  }
}

async function createGoogleUser({ email, username, googleId, avatar }) {
  const result = await pool.query(
    `INSERT INTO users (username, email, google_id, avatar_url) VALUES ($1, $2, $3, $4) RETURNING ${PUBLIC_COLUMNS}`,
    [username, email, googleId, avatar]
  );
  return result.rows[0];
}

// Registration never verifies email, so a password set before linking may belong to someone else:
// drop it and revoke every old token in the same UPDATE.
async function linkGoogleId(userId, googleId) {
  try {
    const { rows } = await pool.query(
      `UPDATE users SET google_id = $1, password = NULL, token_version = COALESCE(token_version, 0) + 1
       WHERE id = $2 AND google_id IS NULL RETURNING ${PUBLIC_COLUMNS}, token_version`,
      [googleId, userId]
    );
    if (!rows[0]) throw httpError(409, 'This email is linked to a different Google account');
    return rows[0];
  } catch (err) {
    // Before migration 008 the password cannot be cleared: refuse to link rather than keep it.
    if (err.code !== '42703' && err.code !== '23502') throw err;
    throw httpError(409, 'An account with this email already exists. Log in with your password.');
  }
}

async function deleteUser(userId) {
  const result = await pool.query('DELETE FROM users WHERE id = $1 RETURNING id', [userId]);
  return result.rows[0];
}

module.exports = {
  createUser,
  findUserByEmail,
  findUserByGoogleId,
  findUserById,
  validatePassword,
  createGoogleUser,
  linkGoogleId,
  updateUserAvatarColors,
  updateUserPassword,
  updateUserNotificationSettings,
  updateUserPrivacySettings,
  updateUsername,
  deleteUser,
  httpError,
};
