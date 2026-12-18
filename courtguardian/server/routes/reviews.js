const express = require('express');
const pool = require('../db');
const authenticateToken = require('../middleware/auth');
const optionalAuth = require('../utils/optionalAuth');
const { isAdmin } = require('../utils/roles');
const { sendError } = require('../utils/http');
const { parseRating } = require('../utils/validate');
const { deleteReviewWithPhotos } = require('../models/review');
const { deletePhotoFiles } = require('../utils/supabaseStorage');

const router = express.Router({ mergeParams: true }); // courtId comes from the parent route

const MAX_COMMENT = 2000;
const SORTS = {
  recent: 'r.created_at DESC',
  highest: 'r.rating DESC, r.created_at DESC',
  lowest: 'r.rating ASC, r.created_at DESC',
  helpful: 'helpful_count DESC, r.created_at DESC',
};

// Returns an error string, or null when the body is valid. Sets req.review.
function validateBody(req) {
  const rating = parseRating(req.body?.rating);
  if (rating === null) return 'Rating must be a whole number between 1 and 5';
  const comment = req.body.comment == null ? null : req.body.comment;
  if (comment !== null && typeof comment !== 'string') return 'Comment must be text';
  if (comment && comment.length > MAX_COMMENT) return `Comment must be ${MAX_COMMENT} characters or fewer`;
  req.review = { rating, comment };
  return null;
}

// Owner-or-admin check; returns the review row or null.
async function findEditableReview(req) {
  const { rows } = await pool.query(
    'SELECT id, user_id FROM reviews WHERE id = $1 AND court_id = $2',
    [req.params.reviewId, req.params.courtId]
  );
  const review = rows[0];
  if (!review) return null;
  if (review.user_id === req.user.id || (await isAdmin(req.user.id))) return review;
  return null;
}

// GET reviews for a court. ?sort=recent|highest|lowest|helpful (default recent)
router.get('/', optionalAuth, async (req, res) => {
  const { courtId } = req.params;
  const currentUserId = req.user ? req.user.id : null;
  const orderBy = Object.hasOwn(SORTS, req.query.sort) ? SORTS[req.query.sort] : SORTS.recent;

  try {
    const reviewResult = await pool.query(
      `SELECT r.id, r.rating, r.comment, r.created_at, r.user_id,
              u.username, u.avatar_colors, u.privacy_settings,
              (SELECT COUNT(*)::int FROM review_votes v WHERE v.review_id = r.id) AS helpful_count,
              EXISTS (SELECT 1 FROM review_votes v WHERE v.review_id = r.id AND v.user_id = $2) AS voted_by_me
       FROM reviews r JOIN users u ON r.user_id = u.id
       WHERE r.court_id = $1 ORDER BY ${orderBy}`,
      [courtId, currentUserId]
    );

    const photosByReview = new Map();
    const reviewIds = reviewResult.rows.map(r => r.id);
    if (reviewIds.length > 0) {
      const photosResult = await pool.query(
        `SELECT id, review_id, file_path AS photo_url, COALESCE(thumbnail_path, file_path) AS thumbnail_url, created_at, 'review' AS photo_type
         FROM review_photos WHERE review_id = ANY($1) AND (is_approved OR user_id = $2) ORDER BY created_at ASC`,
        [reviewIds, currentUserId]
      );
      for (const photo of photosResult.rows) {
        if (!photosByReview.has(photo.review_id)) photosByReview.set(photo.review_id, []);
        photosByReview.get(photo.review_id).push(photo);
      }
    }

    res.json(reviewResult.rows.map(review => {
      const isOwnReview = Boolean(currentUserId) && review.user_id === currentUserId;
      // showReviews=false hides the author's name and avatar (same rule as photos.js); defaults to visible.
      const showAvatar = (review.privacy_settings || {}).showReviews !== false || isOwnReview;
      return {
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        created_at: review.created_at,
        username: showAvatar ? review.username : null,
        avatar_colors: showAvatar ? review.avatar_colors : null,
        show_avatar: showAvatar,
        is_own_review: isOwnReview,
        helpful_count: review.helpful_count,
        voted_by_me: review.voted_by_me,
        photos: photosByReview.get(review.id) || [],
      };
    }));
  } catch (err) {
    sendError(res, err);
  }
});

// POST review (one per user per court)
router.post('/', authenticateToken, async (req, res) => {
  const invalid = validateBody(req);
  if (invalid) return res.status(400).json({ error: invalid });
  const { courtId } = req.params;
  const { rating, comment } = req.review;

  try {
    const court = await pool.query('SELECT id FROM courts WHERE id = $1', [courtId]);
    if (court.rows.length === 0) return res.status(404).json({ error: 'Court not found' });

    const existing = await pool.query('SELECT 1 FROM reviews WHERE court_id = $1 AND user_id = $2', [courtId, req.user.id]);
    if (existing.rows.length > 0) return res.status(409).json({ error: 'You have already reviewed this court' });

    // reviews_court_user_key closes the race the pre-check leaves open.
    const result = await pool.query(
      `INSERT INTO reviews (court_id, user_id, rating, comment)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING
       RETURNING *`,
      [courtId, req.user.id, rating, comment]
    );
    if (result.rows.length === 0) return res.status(409).json({ error: 'You have already reviewed this court' });
    res.status(201).json(result.rows[0]);
  } catch (err) {
    sendError(res, err);
  }
});

// PUT review (author only)
router.put('/:reviewId', authenticateToken, async (req, res) => {
  const invalid = validateBody(req);
  if (invalid) return res.status(400).json({ error: invalid });
  const { courtId, reviewId } = req.params;
  const { rating, comment } = req.review;

  try {
    const result = await pool.query(
      `UPDATE reviews SET rating = $1, comment = $2
       WHERE id = $3 AND court_id = $4 AND user_id = $5
       RETURNING *`,
      [rating, comment, reviewId, courtId, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Review not found or permission denied' });
    res.json(result.rows[0]);
  } catch (err) {
    sendError(res, err);
  }
});

// DELETE review (author or admin), including its photos in storage
router.delete('/:reviewId', authenticateToken, async (req, res) => {
  try {
    // Ownership check uses pool.query before any client is checked out (no nested connections).
    const review = await findEditableReview(req);
    if (!review || !(await deleteReviewWithPhotos(review.id))) {
      return res.status(404).json({ error: 'Review not found or permission denied' });
    }
    res.json({ message: 'Review deleted successfully' });
  } catch (err) {
    sendError(res, err);
  }
});

// DELETE one review photo (review author or admin)
router.delete('/:reviewId/photos/:photoId', authenticateToken, async (req, res) => {
  try {
    const review = await findEditableReview(req);
    if (!review) return res.status(404).json({ error: 'Review not found or permission denied' });

    const { rows } = await pool.query(
      'DELETE FROM review_photos WHERE id = $1 AND review_id = $2 RETURNING file_path, thumbnail_path',
      [req.params.photoId, review.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Photo not found' });

    await deletePhotoFiles('review-photos', rows);
    res.json({ message: 'Photo deleted successfully' });
  } catch (err) {
    sendError(res, err);
  }
});

module.exports = router;
