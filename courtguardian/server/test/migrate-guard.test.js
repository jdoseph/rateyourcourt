const test = require('node:test');
const assert = require('node:assert');
const { devTarget } = require('../db/migrate');

function withUrl(url, fn) {
  const prev = process.env.DATABASE_URL;
  process.env.DATABASE_URL = url;
  try { return fn(); } finally { process.env.DATABASE_URL = prev; }
}

test('devTarget refuses remote hosts, including ?host= / ?hostaddr= overrides', () => {
  for (const url of [
    'postgresql://db.example.com/courtguardian_dev',
    'postgresql://localhost/courtguardian_dev?host=db.example.com',
    'postgresql://localhost/courtguardian_dev?hostaddr=10.0.0.1',
  ]) {
    assert.throws(() => withUrl(url, devTarget), /not a local host/, url);
  }
});

test('devTarget refuses non-dev database names', () => {
  assert.throws(() => withUrl('postgresql://localhost/courtguardian', devTarget), /does not start with/);
});

test('devTarget accepts local dev/test databases', () => {
  for (const url of [
    'postgresql://localhost:5432/courtguardian_dev',
    'postgresql://127.0.0.1/courtguardian_test_x',
    'postgresql:///courtguardian_dev?host=/tmp',
  ]) {
    assert.strictEqual(withUrl(url, devTarget).name, url.match(/\/(courtguardian_\w+)/)[1], url);
  }
});
