// Ports and database shared by the global setup and the specs.
const API_PORT = 5401;
const CLIENT_PORT = 5402;
const DB_NAME = 'courtguardian_test_e2e';
module.exports = {
  API_PORT,
  CLIENT_PORT,
  DB_NAME,
  DB_URL: `postgresql://localhost:5432/${DB_NAME}`,
  API: `http://localhost:${API_PORT}/api`,
  CLIENT: `http://localhost:${CLIENT_PORT}`,
};
