const pool = require('../db');
const { httpError } = require('./user');
const { COURTS_WITH_STATS } = require('../db/courts');

// Get all saved courts for a user with court details and average ratings
async function getUserSavedCourts(userId) {
  const result = await pool.query(
    `SELECT sc.created_at, sc.note, c.id, c.name, c.address, c.sport_types, c.surface_type, c.court_count, c.lighting,
            c.latitude, c.longitude, c.opening_hours,
            s.average_rating, s.review_count
     FROM saved_courts sc
     JOIN ${COURTS_WITH_STATS} ON c.id = sc.court_id
     WHERE sc.user_id = $1
     ORDER BY sc.created_at DESC`,
    [userId]
  );
  return result.rows;
}

// Save a court for a user
async function saveCourtForUser(userId, courtId) {
  try {
    const result = await pool.query(
      `INSERT INTO saved_courts (user_id, court_id) 
       VALUES ($1, $2) 
       RETURNING court_id, created_at`,
      [userId, courtId]
    );
    return result.rows[0];
  } catch (error) {
    if (error.code === '23505') {
      throw httpError(409, 'Court is already saved');
    }
    if (error.code === '23503') {
      throw httpError(404, 'Court not found');
    }
    throw error;
  }
}

// Remove a saved court for a user
async function removeSavedCourt(userId, courtId) {
  const result = await pool.query(
    `DELETE FROM saved_courts 
     WHERE user_id = $1 AND court_id = $2 
     RETURNING court_id`,
    [userId, courtId]
  );
  return result.rows[0];
}

// Set (or clear, with null) the note on a saved court; undefined when the court is not saved
async function updateSavedCourtNote(userId, courtId, note) {
  const result = await pool.query(
    `UPDATE saved_courts SET note = $3
     WHERE user_id = $1 AND court_id = $2
     RETURNING court_id, note`,
    [userId, courtId, note]
  );
  return result.rows[0];
}

// Check if a court is saved by a user
async function isCourtSavedByUser(userId, courtId) {
  const result = await pool.query(
    `SELECT 1 FROM saved_courts 
     WHERE user_id = $1 AND court_id = $2`,
    [userId, courtId]
  );
  return result.rows.length > 0;
}

module.exports = {
  getUserSavedCourts,
  saveCourtForUser,
  removeSavedCourt,
  isCourtSavedByUser,
  updateSavedCourtNote,
};