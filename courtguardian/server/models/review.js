const pool = require('../db');
const { deletePhotoFiles } = require('../utils/supabaseStorage');

// Get all reviews by a user
async function getUserReviews(userId) {
  const result = await pool.query(
    `SELECT r.id, r.rating, r.comment, r.created_at, r.court_id,
            c.name as court_name, c.sport_types
     FROM reviews r 
     JOIN courts c ON r.court_id = c.id
     WHERE r.user_id = $1 
     ORDER BY r.created_at DESC`,
    [userId]
  );
  return result.rows;
}

// Update a review
async function updateReview(reviewId, userId, { rating, comment }) {
  const result = await pool.query(
    `UPDATE reviews 
     SET rating = $1, comment = $2 
     WHERE id = $3 AND user_id = $4 
     RETURNING id, rating, comment, created_at, court_id`,
    [rating, comment, reviewId, userId]
  );
  return result.rows[0];
}

// Deletes a review and its photo rows in one transaction, then removes the photo files from storage.
// With userId, only that user's review is deleted. Returns false when no review matched.
async function deleteReviewWithPhotos(reviewId, userId = null) {
  const owner = userId == null ? '' : ' AND user_id = $2';
  const params = userId == null ? [reviewId] : [reviewId, userId];
  const client = await pool.connect();
  let photos;
  try {
    await client.query('BEGIN');
    // Read the photo paths before the review delete cascades their rows away.
    photos = (await client.query(
      'DELETE FROM review_photos WHERE review_id = $1 RETURNING file_path, thumbnail_path',
      [reviewId]
    )).rows;
    const deleted = await client.query(`DELETE FROM reviews WHERE id = $1${owner} RETURNING id`, params);
    if (deleted.rows.length === 0) {
      await client.query('ROLLBACK'); // also restores the photo rows of someone else's review
      return false;
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  // Storage is an outside HTTP call: run it after the pg client is back in the pool.
  await deletePhotoFiles('review-photos', photos);
  return true;
}

module.exports = {
  getUserReviews,
  updateReview,
  deleteReviewWithPhotos,
};