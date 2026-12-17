const { rateLimit } = require('express-rate-limit');

const limiter = (windowMs, limit, extra = {}) =>
  rateLimit({
    windowMs,
    limit,
    ...extra,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later' },
  });

// Login/register/google: brute-force protection.
const authLimiter = limiter(15 * 60 * 1000, 20);
// Routes that spend Google API quota.
const expensiveLimiter = limiter(15 * 60 * 1000, 60);

// Public geocode endpoints (anonymous homepage search): per IP, then one shared cap for all
// clients so rotating IPs cannot drain the billed Google quota. Per-IP runs first so blocked IPs
// do not use up the shared budget.
const geocodeLimiter = [
  limiter(15 * 60 * 1000, 30),
  limiter(60 * 60 * 1000, 1000, { keyGenerator: () => 'geocode-global' }),
];

module.exports = { authLimiter, expensiveLimiter, geocodeLimiter };
