// Ports and database shared by the global setup and the specs.
// Override with E2E_API_PORT / E2E_CLIENT_PORT / E2E_DB to run two suites side by side.
const API_PORT = Number(process.env.E2E_API_PORT || 5401);
const CLIENT_PORT = Number(process.env.E2E_CLIENT_PORT || 5402);
const DB_NAME = process.env.E2E_DB || 'courtguardian_test_e2e';
if (!/^courtguardian_test_\w+$/.test(DB_NAME)) throw new Error('E2E_DB must start with courtguardian_test_');
module.exports = {
  API_PORT,
  CLIENT_PORT,
  DB_NAME,
  DB_URL: `postgresql://localhost:5432/${DB_NAME}`,
  API: `http://localhost:${API_PORT}/api`,
  CLIENT: `http://localhost:${CLIENT_PORT}`,
};
