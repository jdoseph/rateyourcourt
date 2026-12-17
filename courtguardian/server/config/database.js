const { Pool } = require('pg');

// The only pg pool in the server; everything else requires ../db.
const useSupabase = Boolean(process.env.SUPABASE_DB_URL || process.env.SUPABASE_URL);

const pool = new Pool({
  connectionString: process.env.SUPABASE_DB_URL || process.env.DATABASE_URL,
  // shortcut: Supabase cert chain is not pinned (rejectUnauthorized:false), add its CA to verify.
  ssl: useSupabase ? { rejectUnauthorized: false } : undefined,
  max: 10,
  // Fail with an error instead of waiting forever when every connection is checked out.
  connectionTimeoutMillis: 10_000,
});

// An idle client error would otherwise crash the process.
pool.on('error', (err) => console.error('Postgres pool error:', err.message));

module.exports = pool;
