import { PASSWORD_RULES, validate } from './authRules';

const ok = { username: 'court_rat', email: 'me@example.com', password: 'Rally2024' };

test('a valid registration has no errors', () => {
  expect(validate('register', ok)).toEqual({});
});

test('empty registration reports every field', () => {
  expect(Object.keys(validate('register', { username: '', email: '', password: '' }))).toEqual(['username', 'email', 'password']);
  expect(validate('register', { username: '', email: '', password: '' }).username).toBe('Username is required');
});

test('username rules match the server', () => {
  expect(validate('register', { ...ok, username: 'ab' }).username).toMatch(/at least 3/);
  expect(validate('register', { ...ok, username: 'has space' }).username).toMatch(/only letters/);
  expect(validate('register', { ...ok, username: 'a'.repeat(51) }).username).toMatch(/50/);
});

test('password rules apply to register only', () => {
  expect(validate('register', { ...ok, password: 'alllowercase1' }).password).toBeTruthy();
  expect(validate('login', { email: ok.email, password: 'x' })).toEqual({});
  expect(validate('login', { email: ok.email, password: '' }).password).toBe('Password is required');
});

test('passwords over 72 bytes are rejected like bcrypt requires', () => {
  expect(validate('register', { ...ok, password: `Aa1${'é'.repeat(35)}` }).password).toBe('Password is too long');
});

test('each rule reports independently', () => {
  const met = (p) => PASSWORD_RULES.filter((r) => r.test(p)).map((r) => r.id);
  expect(met('short')).toEqual([]);
  expect(met('Rally2024')).toEqual(['length', 'case', 'digit']);
  expect(met('rallyrally1')).toEqual(['length', 'digit']);
});

test('login does not ask for a username', () => {
  expect(validate('login', { email: '', password: '' })).not.toHaveProperty('username');
});
