// Runs after authenticateToken, which loads the role fresh from the db on every request.
const requireRole = (roles, reqKey) => (req, res, next) => {
  if (!req.user?.id) return res.status(401).json({ error: 'Authentication required' });
  if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Insufficient permissions' });
  req[reqKey] = req.user;
  next();
};

const requireAdmin = requireRole(['admin'], 'admin');
const requireModerator = requireRole(['admin', 'moderator'], 'moderator');

module.exports = { requireAdmin, requireModerator };
