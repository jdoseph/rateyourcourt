const test = require('node:test');
const assert = require('node:assert');
const { validatePasswordStrength, slugUsername, validateUsername, normalizeEmail } = require('../models/userValidation');

test('validatePasswordStrength', () => {
  assert.strictEqual(validatePasswordStrength('Abcdefg1'), null);
  assert.match(validatePasswordStrength('Abc1'), /at least 8/);
  assert.match(validatePasswordStrength('abcdefg1'), /uppercase/);
  assert.match(validatePasswordStrength('ABCDEFG1'), /uppercase/);
  assert.match(validatePasswordStrength('Abcdefgh'), /uppercase/);
  assert.strictEqual(validatePasswordStrength('Aa1' + 'x'.repeat(69)), null); // 72 bytes
  assert.match(validatePasswordStrength('Aa1' + 'x'.repeat(70)), /72 bytes/);
  assert.match(validatePasswordStrength('Aa1' + 'é'.repeat(35)), /72 bytes/); // 73 bytes, 38 chars
  assert.match(validatePasswordStrength(undefined), /required/);
  assert.match(validatePasswordStrength(12345678), /required/);
});

test('slugUsername produces a valid username', () => {
  assert.strictEqual(slugUsername('John Smith'), 'John-Smith');
  assert.strictEqual(slugUsername('José Núñez'), 'Jose-Nunez');
  assert.strictEqual(slugUsername('  --hi!!  '), 'player-hi');
  assert.strictEqual(slugUsername(''), 'player');
  assert.strictEqual(slugUsername(null), 'player');
  assert.strictEqual(slugUsername('李小龙'), 'player');
  assert.strictEqual(slugUsername('a'.repeat(80)).length, 40);
  assert.strictEqual(slugUsername('John Smith', '1234'), 'John-Smith-1234');
  for (const s of ['John Smith', '李', 'a'.repeat(80)]) {
    assert.strictEqual(validateUsername(slugUsername(s, '9999')), null);
  }
});

test('normalizeEmail', () => {
  assert.strictEqual(normalizeEmail('  Foo@Bar.COM '), 'foo@bar.com');
  assert.strictEqual(normalizeEmail(undefined), '');
});
