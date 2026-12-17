const { userFromHeader } = require('../middleware/auth');

// Sets req.user when a valid, unrevoked token is sent, otherwise null. Never rejects.
async function optionalAuth(req, res, next) {
  try {
    req.user = await userFromHeader(req.headers.authorization);
  } catch {
    req.user = null;
  }
  next();
}

module.exports = optionalAuth;
