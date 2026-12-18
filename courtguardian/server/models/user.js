const pool = require('../db');
const bcrypt = require('bcryptjs');
const { deletePhotoFiles } = require('../utils/supabaseStorage');

const SALT_ROUNDS = 10;
// has_password is a boolean so the client knows which accounts can change a password; the hash never leaves the DB.
const PUBLIC_COLUMNS = 'id, username, email, role, avatar_colors, notification_settings, privacy_settings, created_at, (password IS NOT NULL) AS has_password';

const httpError = (status, message) => Object.assign(new Error(message), { status, expose: true });

async function createUser(username, email, password) {
  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const result = await pool.query(
    `INSERT INTO users (username, email, password) VALUES ($1, $2, $3) RETURNING ${PUBLIC_COLUMNS}`,
    [username, email, hashedPassword]
  );
  return result.rows[0];
}

// Case-insensitive: rows created before emails were lowercased may be mixed case (unique on lower(email)).
async function findUserByEmail(email) {
  const result = await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email]);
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
  const result = await pool.query(
    `UPDATE users SET password = $1, token_version = token_version + 1 WHERE id = $2
     RETURNING ${PUBLIC_COLUMNS}, token_version`,
    [hashed, userId]
  );
  return result.rows[0];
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
  const { rows } = await pool.query(
    `UPDATE users SET google_id = $1, password = NULL, token_version = token_version + 1
     WHERE id = $2 AND google_id IS NULL RETURNING ${PUBLIC_COLUMNS}, token_version`,
    [googleId, userId]
  );
  if (!rows[0]) throw httpError(409, 'This email is linked to a different Google account');
  return rows[0];
}

// Deletes the user and every photo they uploaded (rows, then files). The cascades alone would drop
// review photo rows but leave their files public, and keep court photos (user_id SET NULL).
async function deleteUser(userId) {
  const client = await pool.connect();
  let deleted;
  let reviewPhotos;
  let courtPhotos;
  try {
    await client.query('BEGIN');
    reviewPhotos = (await client.query(
      `DELETE FROM review_photos WHERE user_id = $1 OR review_id IN (SELECT id FROM reviews WHERE user_id = $1)
       RETURNING file_path, thumbnail_path`, [userId])).rows;
    courtPhotos = (await client.query('DELETE FROM court_photos WHERE user_id = $1 RETURNING file_path, thumbnail_path', [userId])).rows;
    deleted = (await client.query('DELETE FROM users WHERE id = $1 RETURNING id', [userId])).rows[0];
    await client.query(deleted ? 'COMMIT' : 'ROLLBACK');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  // Storage is an outside call: only after the rows are gone for good and the client is back in the pool.
  if (deleted) {
    await Promise.all([deletePhotoFiles('review-photos', reviewPhotos), deletePhotoFiles('court-photos', courtPhotos)]);
  }
  return deleted;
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
