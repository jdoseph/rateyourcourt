const express = require('express');
const { OAuth2Client } = require('google-auth-library');
const {
  createUser,
  validatePassword,
  findUserByEmail,
  findUserByGoogleId,
  createGoogleUser,
  linkGoogleId,
} = require('../models/user');
const { validateUsername, normalizeEmail, validateEmail, validatePasswordStrength, slugUsername } = require('../models/userValidation');
const { signToken } = require('../middleware/auth');

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const authResponse = (user) => ({
  token: signToken(user),
  user: {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role || 'user',
    avatar_colors: user.avatar_colors,
  },
});

router.post('/register', async (req, res) => {
  const { username, password } = req.body ?? {};
  const email = normalizeEmail(req.body?.email);
  if (!username || !email || !password) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  const invalid = validateUsername(username) || validateEmail(email) || validatePasswordStrength(password);
  if (invalid) return res.status(400).json({ error: invalid });

  if (await findUserByEmail(email)) {
    return res.status(400).json({ error: 'Email address is already registered' });
  }

  try {
    const user = await createUser(username, email, password);
    res.status(201).json(authResponse(user));
  } catch (err) {
    if (err.code !== '23505') throw err;
    const error = /email/.test(err.constraint || '')
      ? 'Email address is already registered'
      : /username/.test(err.constraint || '')
        ? 'Username is already taken'
        : 'Email or username already in use';
    res.status(400).json({ error });
  }
});

router.post('/login', async (req, res) => {
  const { password } = req.body ?? {};
  const email = normalizeEmail(req.body?.email);
  if (!email || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Missing email or password' });
  }

  const user = await validatePassword(email, password);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  res.json(authResponse(user));
});

// Usernames are unique, so on a collision retry with a random suffix.
async function createGoogleUserWithUniqueName({ email, name, googleId, avatar }) {
  const source = name || email.split('@')[0];
  for (let attempt = 0; attempt < 5; attempt++) {
    const suffix = attempt === 0 ? '' : String(Math.floor(1000 + Math.random() * 9000));
    try {
      return await createGoogleUser({ email, username: slugUsername(source, suffix), googleId, avatar });
    } catch (err) {
      if (err.code !== '23505' || /email|google/.test(err.constraint || '')) throw err;
    }
  }
  throw new Error('Could not generate a unique username');
}

router.post('/google', async (req, res) => {
  const { credential } = req.body ?? {};
  if (typeof credential !== 'string' || !credential) {
    return res.status(400).json({ error: 'Missing Google credential' });
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: process.env.GOOGLE_CLIENT_ID });
    payload = ticket.getPayload();
  } catch {
    return res.status(401).json({ error: 'Invalid Google credential' });
  }

  const { sub: googleId, name, picture } = payload;
  const email = normalizeEmail(payload.email);
  if (!email) return res.status(400).json({ error: 'No email provided by Google' });
  // An unverified Google email must never sign in to (or take over) an account with that email.
  if (payload.email_verified !== true) {
    return res.status(401).json({ error: 'Your Google email address is not verified' });
  }

  let user = await findUserByGoogleId(googleId);
  if (!user) {
    user = await findUserByEmail(email);
    if (user?.google_id && user.google_id !== googleId) {
      return res.status(409).json({ error: 'This email is linked to a different Google account' });
    }
    if (user && !user.google_id) user = await linkGoogleId(user.id, googleId);
  }
  if (!user) user = await createGoogleUserWithUniqueName({ email, name, googleId, avatar: picture });

  res.json(authResponse(user));
});

module.exports = router;
