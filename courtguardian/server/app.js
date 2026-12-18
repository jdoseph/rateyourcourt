// Builds the Express app; index.js loads env and listens. Tests require this directly.
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { authLimiter } = require('./middleware/rateLimit');

const app = express();
app.set('trust proxy', 1); // behind Railway's proxy; needed for per-IP rate limits

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:3000').split(',').map((o) => o.trim());
// Uploaded images are loaded by the client from another origin.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '100kb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), { dotfiles: 'deny' }));

// Deploy health check: 200 only when the database answers.
app.get('/api/health', async (req, res) => {
  try {
    await require('./db').query('SELECT 1');
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
});
app.use('/api/auth', authLimiter, require('./routes/auth'));
app.use('/api/users/public', require('./routes/publicProfiles')); // before /api/users, which requires auth
app.use('/api/users', require('./routes/account'));
app.use('/api/users', require('./routes/users'));
app.use('/api/courts/:courtId/conditions', require('./routes/conditions'));
app.use('/api/courts/:courtId/reviews/:reviewId/helpful', require('./routes/reviewVotes'));
app.use('/api/courts', require('./routes/courts'));
app.use('/api/discovery', require('./routes/discovery'));
app.use('/api/verifications', require('./routes/verifications'));
app.use('/api/admin/jobs', require('./routes/admin/jobs'));
app.use('/api', require('./routes/photos'));
app.use('/api', require('./routes/moderation'));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Express 5 forwards rejected async handlers here. Never send err.message for 5xx.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.code === '22P02') return res.status(400).json({ error: 'Invalid id' }); // pg: malformed uuid/number
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status >= 500) {
    console.error(`${req.method} ${req.originalUrl}:`, err);
    return res.status(status).json({ error: 'Server error' });
  }
  res.status(status).json({ error: err.expose ? err.message : 'Bad request' });
});

module.exports = app;
