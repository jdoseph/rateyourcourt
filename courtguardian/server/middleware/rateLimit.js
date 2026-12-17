const { rateLimit } = require('express-rate-limit');

const limiter = (windowMs, limit) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later' },
  });

// Login/register/google: brute-force protection.
const authLimiter = limiter(15 * 60 * 1000, 20);
// Routes that spend Google API quota.
const expensiveLimiter = limiter(15 * 60 * 1000, 60);

// Public geocode endpoints (anonymous homepage search), per IP.
const geocodeLimiter = limiter(15 * 60 * 1000, 30);

module.exports = { authLimiter, expensiveLimiter, geocodeLimiter };
