const express = require('express');
const {
  findUserById,
  updateUserAvatarColors,
  updateUserPassword,
  updateUserNotificationSettings,
  updateUserPrivacySettings,
  updateUsername,
  deleteUser,
} = require('../models/user');
const { getUserReviews, updateReview, deleteReviewWithPhotos } = require('../models/review');
const { getUserSavedCourts, saveCourtForUser, removeSavedCourt, isCourtSavedByUser, updateSavedCourtNote } = require('../models/savedCourt');
const { validateUsername, validatePasswordStrength } = require('../models/userValidation');
const authenticateToken = require('../middleware/auth');
const { signToken } = authenticateToken;

const router = express.Router();
router.use(authenticateToken);

const NOT_FOUND = { error: 'User not found' };
const HEX_COLOR = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
const NOTIFICATION_KEYS = ['emailNotifications', 'pushNotifications', 'reviewReminders', 'newCourtAlerts'];
const PROFILE_VISIBILITY = ['public', 'private', 'friends'];
const MAX_COMMENT_LENGTH = 2000;
const MAX_NOTE_LENGTH = 280;

router.get('/profile', async (req, res) => {
  const user = await findUserById(req.user.id);
  if (!user) return res.status(404).json(NOT_FOUND);
  res.json({ user });
});

router.put('/profile', async (req, res) => {
  const username = req.body?.username;
  const invalid = validateUsername(username);
  if (invalid) return res.status(400).json({ error: invalid });
  try {
    const user = await updateUsername(req.user.id, username);
    if (!user) return res.status(404).json(NOT_FOUND);
    res.json({ user });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Username already taken' });
    throw err;
  }
});

router.put('/avatar-colors', async (req, res) => {
  const { start, end } = req.body ?? {};
  if (!HEX_COLOR.test(start) || !HEX_COLOR.test(end)) {
    return res.status(400).json({ error: 'Invalid color format. Please provide valid hex colors.' });
  }
  const user = await updateUserAvatarColors(req.user.id, { start, end });
  if (!user) return res.status(404).json(NOT_FOUND);
  res.json({ message: 'Avatar colors updated successfully', user });
});

// Returns a fresh token because the change revokes every token issued before it.
router.put('/password', async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof currentPassword !== 'string' || !currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current password and new password are required' });
  }
  const invalid = validatePasswordStrength(newPassword);
  if (invalid) return res.status(400).json({ error: invalid });

  const updated = await updateUserPassword(req.user.id, currentPassword, newPassword);
  if (!updated) return res.status(404).json(NOT_FOUND);
  const { token_version, ...user } = updated;
  res.json({ message: 'Password updated successfully', user, token: signToken({ ...user, token_version }) });
});

router.put('/notification-settings', async (req, res) => {
  const body = req.body ?? {};
  const settings = Object.fromEntries(NOTIFICATION_KEYS.filter((k) => k in body).map((k) => [k, body[k] === true]));
  const user = await updateUserNotificationSettings(req.user.id, settings);
  if (!user) return res.status(404).json(NOT_FOUND);
  res.json({ message: 'Notification settings updated successfully', user });
});

// privacy_settings is read by reviews/photos to hide usernames, so only store known keys and types.
router.put('/privacy-settings', async (req, res) => {
  const body = req.body ?? {};
  const settings = {};
  if ('profileVisibility' in body) {
    if (!PROFILE_VISIBILITY.includes(body.profileVisibility)) {
      return res.status(400).json({ error: 'Invalid profile visibility' });
    }
    settings.profileVisibility = body.profileVisibility;
  }
  if ('showReviews' in body) settings.showReviews = body.showReviews === true;
  const user = await updateUserPrivacySettings(req.user.id, settings);
  if (!user) return res.status(404).json(NOT_FOUND);
  res.json({ message: 'Privacy settings updated successfully', user });
});

router.delete('/account', async (req, res) => {
  if (!(await deleteUser(req.user.id))) return res.status(404).json(NOT_FOUND);
  res.json({ message: 'Account deleted successfully' });
});

router.get('/reviews', async (req, res) => {
  res.json({ reviews: await getUserReviews(req.user.id) });
});

router.put('/reviews/:reviewId', async (req, res) => {
  const { comment } = req.body ?? {};
  const rating = Number(req.body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be between 1 and 5' });
  }
  if (comment != null && (typeof comment !== 'string' || comment.length > MAX_COMMENT_LENGTH)) {
    return res.status(400).json({ error: `Comment must be ${MAX_COMMENT_LENGTH} characters or less` });
  }
  const review = await updateReview(req.params.reviewId, req.user.id, { rating, comment });
  if (!review) return res.status(404).json({ error: 'Review not found or not authorized' });
  res.json({ message: 'Review updated successfully', review });
});

router.delete('/reviews/:reviewId', async (req, res) => {
  if (!(await deleteReviewWithPhotos(req.params.reviewId, req.user.id))) {
    return res.status(404).json({ error: 'Review not found or not authorized' });
  }
  res.json({ message: 'Review deleted successfully' });
});

router.get('/saved-courts', async (req, res) => {
  res.json({ savedCourts: await getUserSavedCourts(req.user.id) });
});

router.post('/saved-courts/:courtId', async (req, res) => {
  const savedCourt = await saveCourtForUser(req.user.id, req.params.courtId);
  res.status(201).json({ message: 'Court saved successfully', savedCourt });
});

router.delete('/saved-courts/:courtId', async (req, res) => {
  if (!(await removeSavedCourt(req.user.id, req.params.courtId))) {
    return res.status(404).json({ error: 'Saved court not found' });
  }
  res.json({ message: 'Court removed from saved list successfully' });
});

// Body { note }: a string of at most 280 characters; blank or null clears it.
router.put('/saved-courts/:courtId', async (req, res) => {
  const { note } = req.body || {};
  if (note !== null && typeof note !== 'string') return res.status(400).json({ error: 'Note must be a string or null' });
  const text = note?.trim() || null;
  if (text && text.length > MAX_NOTE_LENGTH) {
    return res.status(400).json({ error: `Note must be ${MAX_NOTE_LENGTH} characters or less` });
  }
  const savedCourt = await updateSavedCourtNote(req.user.id, req.params.courtId, text);
  if (!savedCourt) return res.status(404).json({ error: 'Saved court not found' });
  res.json({ message: 'Note saved', savedCourt });
});

router.get('/saved-courts/:courtId/status', async (req, res) => {
  res.json({ isSaved: await isCourtSavedByUser(req.user.id, req.params.courtId) });
});

module.exports = router;
