const express = require('express');
const crypto = require('crypto');
const multer = require('multer');
const sharp = require('sharp');
const pool = require('../db');
const authenticateToken = require('../middleware/auth');
const { requireAdmin } = require('../middleware/adminAuth');
const { expensiveLimiter } = require('../middleware/rateLimit');
const optionalAuth = require('../utils/optionalAuth');
const { isAdmin } = require('../utils/roles');
const { sendError } = require('../utils/http');
const { clampLimit, clampOffset } = require('../utils/validate');
const { uploadFile, getPublicUrl, deletePhotoFiles } = require('../utils/supabaseStorage');

const router = express.Router();

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME = /^image\/(jpeg|png|webp)$/;
const ALLOWED_EXT = /\.(jpe?g|png|webp)$/i;
const BUCKETS = { court: 'court-photos', review: 'review-photos' };
// ~96MB RGBA per decode at most; one libvips thread per image keeps parallel uploads from multiplying memory.
const MAX_INPUT_PIXELS = 24e6;
sharp.concurrency(1);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 5 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME.test(file.mimetype) && ALLOWED_EXT.test(file.originalname)) return cb(null, true);
    cb(Object.assign(new Error('Only JPEG, PNG and WebP images are allowed'), { status: 400 }));
  },
});

// Turns multer errors into JSON 4xx instead of Express's default HTML 500.
const acceptPhotos = (max) => (req, res, next) =>
  upload.array('photos', max)(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Each photo must be 10MB or smaller' });
    if (err instanceof multer.MulterError) return res.status(400).json({ error: `Upload up to ${max} photos in the "photos" field` });
    if (err.status === 400) return res.status(400).json({ error: err.message });
    return sendError(res, err, 'Failed to read upload');
  });

// Decodes and re-encodes to WebP (drops EXIF/GPS and anything that is not a real image),
// then uploads image + thumbnail. Filenames are server-generated, so no path input from the client.
async function processAndStore(file, { bucket, folder, prefix, size, quality, thumb, thumbQuality }) {
  // Decode the upload once; the thumbnail is cut from the small re-encoded image.
  const image = await sharp(file.buffer, { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'error' })
    .rotate()
    .resize(size[0], size[1], { fit: 'inside', withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();
  const thumbnail = await sharp(image)
    .resize(thumb[0], thumb[1], { fit: 'cover', position: 'center' })
    .webp({ quality: thumbQuality })
    .toBuffer();

  const filename = `${prefix}${crypto.randomUUID()}.webp`;
  const imagePath = `${folder}/${filename}`;
  const thumbPath = `thumbnails/thumb-${filename}`;

  const imageUpload = await uploadFile(image, bucket, imagePath, 'image/webp');
  if (imageUpload.error) throw imageUpload.error;
  const file_path = getPublicUrl(bucket, imagePath);

  const thumbUpload = await uploadFile(thumbnail, bucket, thumbPath, 'image/webp');
  if (thumbUpload.error) {
    await deletePhotoFiles(bucket, [{ file_path }]);
    throw thumbUpload.error;
  }
  return { file_path, thumbnail_path: getPublicUrl(bucket, thumbPath), file_size: image.length };
}

// Stores each file; a failed DB insert removes the objects it just uploaded.
async function storeAll(files, opts, insertRow) {
  const saved = [];
  for (const file of files) {
    let stored;
    try {
      stored = await processAndStore(file, opts);
      saved.push(await insertRow(stored, String(file.originalname).slice(0, 255)));
    } catch (err) {
      console.error('Error processing photo:', err);
      if (stored) await deletePhotoFiles(opts.bucket, [stored]);
    }
  }
  return saved;
}

router.post('/courts/:courtId/photos', authenticateToken, expensiveLimiter, acceptPhotos(5), async (req, res) => {
  try {
    const { courtId } = req.params;
    if (!req.files || req.files.length === 0) return res.status(400).json({ error: 'No photos uploaded' });

    const courtCheck = await pool.query('SELECT id FROM courts WHERE id = $1', [courtId]);
    if (courtCheck.rows.length === 0) return res.status(404).json({ error: 'Court not found' });

    const photos = await storeAll(
      req.files,
      { bucket: BUCKETS.court, folder: 'court-photos', prefix: '', size: [1200, 800], quality: 85, thumb: [300, 200], thumbQuality: 80 },
      async (s, originalName) => (await pool.query(
        `INSERT INTO court_photos (court_id, user_id, file_path, thumbnail_path, original_name, file_size)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [courtId, req.user.id, s.file_path, s.thumbnail_path, originalName, s.file_size]
      )).rows[0]
    );

    if (photos.length === 0) return res.status(500).json({ error: 'Failed to process any photos' });
    res.json({ message: `Successfully uploaded ${photos.length} photo(s)`, photos });
  } catch (err) {
    sendError(res, err, 'Failed to upload photos');
  }
});

router.post('/courts/:courtId/reviews/:reviewId/photos', authenticateToken, expensiveLimiter, acceptPhotos(3), async (req, res) => {
  try {
    const { courtId, reviewId } = req.params;
    if (!req.files || req.files.length === 0) return res.status(400).json({ error: 'No photos uploaded' });

    const reviewCheck = await pool.query(
      'SELECT id FROM reviews WHERE id = $1 AND court_id = $2 AND user_id = $3',
      [reviewId, courtId, req.user.id]
    );
    if (reviewCheck.rows.length === 0) return res.status(404).json({ error: 'Review not found or permission denied' });

    const photos = await storeAll(
      req.files,
      { bucket: BUCKETS.review, folder: 'review-photos', prefix: 'review-', size: [800, 600], quality: 80, thumb: [200, 150], thumbQuality: 75 },
      async (s, originalName) => (await pool.query(
        `INSERT INTO review_photos (review_id, user_id, file_path, thumbnail_path, original_name, file_size)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [reviewId, req.user.id, s.file_path, s.thumbnail_path, originalName, s.file_size]
      )).rows[0]
    );

    if (photos.length === 0) return res.status(500).json({ error: 'Failed to process any photos' });
    res.json({ message: `Successfully uploaded ${photos.length} review photo(s)`, photos });
  } catch (err) {
    sendError(res, err, 'Failed to upload review photos');
  }
});

// Court photos plus photos attached to the court's reviews, newest first. Hidden (unapproved) photos only reach their owner.
router.get('/courts/:courtId/photos', optionalAuth, async (req, res) => {
  try {
    const { courtId } = req.params;
    const currentUserId = req.user ? req.user.id : null;

    const [courtPhotos, reviewPhotos] = await Promise.all([
      pool.query(`
        SELECT cp.id, cp.file_path AS photo_url, COALESCE(cp.thumbnail_path, cp.file_path) AS thumbnail_url,
               cp.file_size, cp.created_at, cp.court_id, cp.user_id,
               u.username, u.avatar_colors, u.privacy_settings, 'court' AS photo_type
        FROM court_photos cp
        LEFT JOIN users u ON cp.user_id = u.id
        WHERE cp.court_id = $1 AND (cp.is_approved OR cp.user_id = $2)`, [courtId, currentUserId]),
      pool.query(`
        SELECT rp.id, rp.file_path AS photo_url, COALESCE(rp.thumbnail_path, rp.file_path) AS thumbnail_url,
               rp.file_size, rp.created_at, r.court_id, rp.user_id,
               u.username, u.avatar_colors, u.privacy_settings, 'review' AS photo_type
        FROM review_photos rp
        JOIN reviews r ON rp.review_id = r.id
        LEFT JOIN users u ON rp.user_id = u.id
        WHERE r.court_id = $1 AND (rp.is_approved OR rp.user_id = $2)`, [courtId, currentUserId]),
    ]);

    const photos = [...courtPhotos.rows, ...reviewPhotos.rows]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map(({ privacy_settings, ...photo }) => {
        const visible = (privacy_settings || {}).showReviews !== false || (currentUserId && photo.user_id === currentUserId);
        return { ...photo, username: visible ? photo.username : null, avatar_colors: visible ? photo.avatar_colors : null };
      });

    res.json(photos);
  } catch (err) {
    sendError(res, err, 'Failed to fetch photos');
  }
});

// Delete a photo (uploader or admin). ?type=review for review photos.
router.delete('/photos/:photoId', authenticateToken, async (req, res) => {
  try {
    const { photoId } = req.params;
    const type = req.query.type === 'review' ? 'review' : 'court';
    const table = type === 'review' ? 'review_photos' : 'court_photos';

    const { rows } = await pool.query(`SELECT id, user_id, file_path, thumbnail_path FROM ${table} WHERE id = $1`, [photoId]);
    const photo = rows[0];
    if (!photo || (photo.user_id !== req.user.id && !(await isAdmin(req.user.id)))) {
      return res.status(404).json({ error: 'Photo not found or permission denied' });
    }

    await pool.query(`DELETE FROM ${table} WHERE id = $1`, [photoId]);
    await deletePhotoFiles(BUCKETS[type], [photo]);
    res.json({ message: 'Photo deleted successfully', type });
  } catch (err) {
    sendError(res, err, 'Failed to delete photo');
  }
});

// All photos for admin review, newest first. ?limit (1..100, default 20) &offset apply per photo type.
router.get('/admin/photos', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const limit = clampLimit(req.query.limit);
    const offset = clampOffset(req.query.offset);
    const [courtPhotos, reviewPhotos] = await Promise.all([
      pool.query(`
        SELECT cp.id, cp.file_path AS photo_url, COALESCE(cp.thumbnail_path, cp.file_path) AS thumbnail_url,
               cp.original_name AS original_filename, cp.file_size, cp.created_at, cp.court_id, cp.user_id,
               u.username, c.name AS court_name, 'court' AS photo_type
        FROM court_photos cp
        LEFT JOIN users u ON cp.user_id = u.id
        LEFT JOIN courts c ON cp.court_id = c.id
        ORDER BY cp.created_at DESC LIMIT $1 OFFSET $2`, [limit, offset]),
      pool.query(`
        SELECT rp.id, rp.file_path AS photo_url, COALESCE(rp.thumbnail_path, rp.file_path) AS thumbnail_url,
               rp.original_name AS original_filename, rp.file_size, rp.created_at, r.court_id, rp.user_id, rp.review_id,
               u.username, c.name AS court_name, 'review' AS photo_type
        FROM review_photos rp
        LEFT JOIN users u ON rp.user_id = u.id
        LEFT JOIN reviews r ON rp.review_id = r.id
        LEFT JOIN courts c ON r.court_id = c.id
        ORDER BY rp.created_at DESC LIMIT $1 OFFSET $2`, [limit, offset]),
    ]);
    res.json([...courtPhotos.rows, ...reviewPhotos.rows].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)));
  } catch (err) {
    sendError(res, err, 'Failed to fetch photos');
  }
});

module.exports = router;
