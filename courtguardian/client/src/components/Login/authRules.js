// Mirrors server/models/userValidation.js so most mistakes show before submit; the server still decides.
const USERNAME_RE = /^[a-zA-Z0-9_-]+$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// UTF-8 byte length without TextEncoder (missing in the Jest DOM).
const bytes = (s) => {
  try {
    return encodeURIComponent(s).replace(/%[0-9A-F]{2}/g, 'x').length;
  } catch {
    return s.length * 3; // lone surrogate: overestimate; the server has the final say
  }
};

export const PASSWORD_RULES = [
  { id: 'length', label: '8 or more characters', test: (p) => p.length >= 8 },
  { id: 'case', label: 'Upper and lower case letters', test: (p) => /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { id: 'digit', label: 'At least one number', test: (p) => /\d/.test(p) },
];

function usernameError(value) {
  if (!value) return 'Username is required';
  if (value.length < 3) return 'Use at least 3 characters';
  if (value.length > 50) return 'Use 50 characters or fewer';
  if (!USERNAME_RE.test(value)) return 'Use only letters, numbers, - and _';
  return null;
}

function emailError(value) {
  if (!value.trim()) return 'Email is required';
  if (!EMAIL_RE.test(value.trim())) return 'Enter an email like name@example.com';
  if (value.length > 100) return 'Use 100 characters or fewer';
  return null;
}

function passwordError(value, mode) {
  if (!value) return 'Password is required';
  if (mode === 'login') return null;
  if (bytes(value) > 72) return 'Password is too long';
  if (!PASSWORD_RULES.every((rule) => rule.test(value))) return 'Password does not meet the rules below';
  return null;
}

// Returns { field: message } for every invalid field in this mode.
export function validate(mode, form) {
  const errors = {};
  const add = (name, message) => { if (message) errors[name] = message; };
  if (mode === 'register') add('username', usernameError(form.username));
  add('email', emailError(form.email));
  add('password', passwordError(form.password, mode));
  return errors;
}
