const jwt = require('jsonwebtoken');

// Sets req.user when a valid token is sent, otherwise null. Never rejects.
function optionalAuth(req, res, next) {
  const token = (req.headers.authorization || '').split(' ')[1];
  req.user = null;
  if (!token) return next();
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    req.user = null;
  }
  next();
}

module.exports = optionalAuth;
