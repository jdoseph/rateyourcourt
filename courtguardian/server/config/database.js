const { Pool } = require('pg');

// The only pg pool in the server; everything else requires ../db.
const connectionString = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;

function needsSsl(url) {
  if (process.env.PGSSL === 'require') return true;
  try {
    return !['localhost', '127.0.0.1', '[::1]', ''].includes(new URL(url).hostname);
  } catch {
    return false; // not a URL (e.g. unset): pg falls back to PG* env vars on a local socket
  }
}

const pool = new Pool({
  connectionString,
  // shortcut: remote cert chain is not pinned (rejectUnauthorized:false), add the host's CA to verify.
  ssl: needsSsl(connectionString) ? { rejectUnauthorized: false } : undefined,
  max: 10,
  // Fail with an error instead of waiting forever when every connection is checked out or the host is down.
  connectionTimeoutMillis: 10_000,
});

// An idle client error would otherwise crash the process.
pool.on('error', (err) => console.error('Postgres pool error:', err.message));

module.exports = pool;
