require('dotenv').config();

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is not set');
}

const app = require('./app');

const PORT = process.env.PORT || 5001;
const server = app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

// Railway sends SIGTERM on redeploy: finish in-flight requests, then close the pool.
process.on('SIGTERM', () => {
  server.close(() => require('./db').end().finally(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10_000).unref();
});
