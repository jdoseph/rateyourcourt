#!/usr/bin/env node
// Standalone worker (`npm run jobs`). The web server also processes jobs in-process whenever REDIS_URL is set,
// so this is only needed to run the worker and scheduler on a separate instance.
require('dotenv').config();
const { queueEnabled, close } = require('./courtDiscoveryQueue');
const scheduler = require('./scheduler');

async function shutdown() {
  scheduler.stop();
  await close();
  process.exit(0);
}

function start() {
  if (!queueEnabled) {
    console.error('REDIS_URL is not set; the job processor has nothing to do.');
    process.exit(1);
  }
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
  scheduler.start();
  console.log('Job processor running');
}

if (require.main === module) start();

module.exports = { start, shutdown };
