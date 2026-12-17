// Pure helpers (no db) so they can be unit tested.
const USERNAME_RE = /^[a-zA-Z0-9_-]{3,50}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateUsername(username) {
  if (typeof username !== 'string') return 'Username is required';
  if (username.length < 3) return 'Username must be at least 3 characters long';
  if (username.length > 50) return 'Username must be 50 characters or less';
  if (!USERNAME_RE.test(username)) return 'Username can only contain letters, numbers, underscores, and hyphens';
  return null;
}

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function validateEmail(email) {
  if (!EMAIL_RE.test(email)) return 'Please enter a valid email address';
  if (email.length > 100) return 'Email must be 100 characters or less';
  return null;
}

// bcrypt ignores everything past 72 bytes, so cap by bytes, not characters.
function validatePasswordStrength(password) {
  if (typeof password !== 'string') return 'Password is required';
  if (password.length < 8) return 'Password must be at least 8 characters long';
  if (Buffer.byteLength(password, 'utf8') > 72) return 'Password must be 72 bytes or less';
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return 'Password must contain at least one uppercase letter, one lowercase letter, and one number';
  }
  return null;
}

// Builds a valid username from a display name or email local part; `suffix` makes retries unique.
function slugUsername(source, suffix = '') {
  let base = String(source || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  if (base.length < 3) base = `player${base ? `-${base}` : ''}`;
  return suffix ? `${base}-${suffix}` : base;
}

module.exports = { validateUsername, normalizeEmail, validateEmail, validatePasswordStrength, slugUsername };
