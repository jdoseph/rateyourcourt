// Schema runner and local dev database commands. Usage: node db/migrate.js [command]
//   migrate (default)  apply db/migrations/NNNN_*.sql not yet in schema_migrations; a legacy-shaped
//                      database (courts exists, schema_migrations does not) is upgraded first
//   seed               load db/seed.sql (skipped when the database holds non-seed users)
//   setup              create the DATABASE_URL database if missing, migrate, seed
//   reset              drop and set up again (courtguardian_dev* / courtguardian_test* only)
//   import-local       replace the dev database with a copy of the local `courtguardian` database,
//                      upgraded to the current schema (the source is only read, by pg_dump)
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { Client } = require('pg');
const { parse: parseConnString } = require('pg-connection-string');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');
const MIGRATION_FILE = /^(\d{4})_[a-z0-9_]+\.sql$/;
const LEGACY_SQL = path.join(__dirname, 'legacy', 'upgrade-legacy.sql');
const SEED_SQL = path.join(__dirname, 'seed.sql');
const IMPORT_SOURCE = 'courtguardian'; // the user's own data: read-only for every command here
const DEV_DB = /^courtguardian_(dev|test)/;
const SEED_EMAIL = '%@courtguardian.dev';

const fail = (msg) => { throw Object.assign(new Error(msg), { expected: true }); };

function target() {
  if (!process.env.DATABASE_URL) fail('DATABASE_URL is not set (see server/.env)');
  const url = new URL(process.env.DATABASE_URL);
  return { url, name: decodeURIComponent(url.pathname.slice(1)) };
}

const withDb = (url, name) => Object.assign(new URL(url), { pathname: `/${encodeURIComponent(name)}` }).href;

// Commands that create or drop databases only ever run against a local dev/test database.
function devTarget() {
  const t = target();
  // pg's own parser, so ?host= / ?hostaddr= overrides are seen the way pg will connect.
  const { host, hostaddr, database } = parseConnString(process.env.DATABASE_URL);
  for (const h of [host, hostaddr]) {
    if (h && !['localhost', '127.0.0.1', '::1', '[::1]'].includes(h) && !h.startsWith('/')) fail(`refusing: ${h} is not a local host`);
  }
  if (database !== t.name || !DEV_DB.test(t.name)) fail(`refusing: database "${database}" does not start with courtguardian_dev or courtguardian_test`);
  return t;
}

async function onMaintenanceDb(t, sql) {
  const client = new Client({ connectionString: withDb(t.url, 'postgres') });
  await client.connect();
  try {
    return await client.query(sql);
  } finally {
    await client.end();
  }
}

const quoteIdent = (s) => `"${s.replace(/"/g, '""')}"`;

async function createIfMissing(t) {
  const { rows } = await onMaintenanceDb(t, { text: 'SELECT 1 FROM pg_database WHERE datname = $1', values: [t.name] });
  if (rows.length) return;
  await onMaintenanceDb(t, `CREATE DATABASE ${quoteIdent(t.name)}`);
  console.log(`created database ${t.name}`);
}

const dropDb = (t) => onMaintenanceDb(t, `DROP DATABASE IF EXISTS ${quoteIdent(t.name)} WITH (FORCE)`);

// Runs fn inside one transaction on a fresh connection to DATABASE_URL.
async function inTransaction(fn) {
  const pool = require('../config/database');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['courtguardian:migrate']);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Only files directly inside db/migrations that match NNNN_name.sql are ever read.
function migrationFiles() {
  return fs.readdirSync(MIGRATIONS_DIR)
    .filter((f) => MIGRATION_FILE.test(f))
    .sort()
    .map((f) => ({ version: f.replace(/\.sql$/, ''), sql: fs.readFileSync(path.join(MIGRATIONS_DIR, f), 'utf8') }));
}

const CREATE_SCHEMA_MIGRATIONS = `CREATE TABLE IF NOT EXISTS schema_migrations (
  version    text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
)`;

async function upgradeLegacy(client, baseline) {
  const { name } = target();
  if (name === IMPORT_SOURCE && !process.env.ALLOW_LEGACY_UPGRADE) {
    fail(`refusing to upgrade "${IMPORT_SOURCE}" in place; use npm run db:import-local (or set ALLOW_LEGACY_UPGRADE=1)`);
  }
  const [before, after] = fs.readFileSync(LEGACY_SQL, 'utf8').split('-- ==== BASELINE ====');
  if (after === undefined) fail('upgrade-legacy.sql is missing its BASELINE marker');
  await client.query(before);
  await client.query(baseline.sql);
  await client.query(after);
  await client.query(CREATE_SCHEMA_MIGRATIONS);
  await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [baseline.version]);
  console.log(`upgraded legacy schema to ${baseline.version}`);
}

async function migrate() {
  const files = migrationFiles();
  const legacy = await inTransaction(async (client) => {
    const { rows: [state] } = await client.query(
      "SELECT to_regclass('public.courts') IS NOT NULL AS has_courts, to_regclass('public.schema_migrations') IS NOT NULL AS has_log"
    );
    if (state.has_courts && !state.has_log) {
      if (!files[0] || !files[0].version.startsWith('0001_')) fail('db/migrations/0001_*.sql not found');
      await upgradeLegacy(client, files[0]);
      return true;
    }
    await client.query(CREATE_SCHEMA_MIGRATIONS);
    return false;
  });

  let applied = legacy ? 1 : 0;
  for (const file of files) {
    const ran = await inTransaction(async (client) => {
      const done = await client.query('SELECT 1 FROM schema_migrations WHERE version = $1', [file.version]);
      if (done.rows.length) return false;
      await client.query(file.sql);
      await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file.version]);
      return true;
    });
    if (ran) {
      applied++;
      console.log(`applied ${file.version}`);
    }
  }
  if (!applied) console.log('schema up to date');
}

async function seed() {
  const ran = await inTransaction(async (client) => {
    const other = await client.query('SELECT 1 FROM users WHERE email NOT LIKE $1 LIMIT 1', [SEED_EMAIL]);
    if (other.rows.length) return false; // real (imported) data: never mix seed rows into it
    await client.query(fs.readFileSync(SEED_SQL, 'utf8'));
    return true;
  });
  console.log(ran ? 'seed loaded' : 'seed skipped: database has non-seed users');
}

// pg_dump (read-only on the source) piped into pg_restore on the freshly created target.
async function copyFromSource(t) {
  const dump = spawn('pg_dump', ['-Fc', '-d', withDb(t.url, IMPORT_SOURCE)], { stdio: ['ignore', 'pipe', 'inherit'] });
  const restore = spawn('pg_restore', ['--no-owner', '--no-acl', '--exit-on-error', '-d', t.url.href], { stdio: ['pipe', 'inherit', 'inherit'] });
  dump.stdout.pipe(restore.stdin);
  const exit = (child, name) => new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${name} exited with code ${code}`))));
  });
  await Promise.all([exit(dump, 'pg_dump'), exit(restore, 'pg_restore')]);
}

const commands = {
  migrate,
  seed,
  async setup() {
    await createIfMissing(devTarget());
    await migrate();
    await seed();
  },
  async reset() {
    const t = devTarget();
    await dropDb(t);
    console.log(`dropped database ${t.name}`);
    await commands.setup();
  },
  async 'import-local'() {
    const t = devTarget();
    await dropDb(t);
    await createIfMissing(t);
    await copyFromSource(t);
    console.log(`copied ${IMPORT_SOURCE} into ${t.name}`);
    await migrate();
  },
};

if (require.main === module) {
  const name = process.argv[2] || 'migrate';
  if (!Object.hasOwn(commands, name)) {
    console.error(`Unknown command "${name}". Commands: ${Object.keys(commands).join(', ')}`);
    process.exit(1);
  }
  commands[name]()
    .then(() => require('../config/database').end())
    .catch((err) => {
      console.error(`db ${name} failed: ${err.expected ? err.message : err.stack}`);
      process.exitCode = 1;
      return require('../config/database').end().catch(() => {});
    });
}

module.exports = { migrate, seed, devTarget };
