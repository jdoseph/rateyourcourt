require('dotenv').config();
const fs = require('fs');
const path = require('path');
const pool = require('./db');

// Runs one migration file in a transaction so a failure leaves no partial schema change.
async function runMigration(migrationFile) {
  const sql = fs.readFileSync(path.join(__dirname, 'migrations', path.basename(migrationFile)), 'utf8');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    console.log(`Migration ${migrationFile} completed`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  const migrationFile = process.argv[2];
  if (!migrationFile) {
    console.error('Usage: node run-migration.js <migration-file>');
    process.exit(1);
  }
  runMigration(migrationFile)
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(`Migration ${migrationFile} failed:`, error.message);
      process.exit(1);
    });
}

module.exports = { runMigration };
