const Queue = require('bull');
const { discoverAndSave, findRecentSearch } = require('../services/discoveryStore');
const { snapArea, discoveryJobId } = require('../services/discoveryHelpers');

const JOB_NAME = 'discover-popular-area';
const redisUrl = process.env.REDIS_URL || process.env.REDIS_PUBLIC_URL;

class QueueUnavailableError extends Error {
  constructor(message = 'Job queue unavailable') {
    super(message);
    this.name = 'QueueUnavailableError';
  }
}

function withTimeout(promise, ms = 5000) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new QueueUnavailableError('Job queue timed out')), ms); }),
  ]).finally(() => clearTimeout(timer));
}

// Without REDIS_URL there is no queue at all: routes answer 503 instead of reporting fake jobs.
let queue = null;
if (redisUrl) {
  // maxRetriesPerRequest makes commands fail fast while Redis is down instead of hanging requests.
  queue = new Queue('court discovery', redisUrl, {
    redis: { maxRetriesPerRequest: 1 },
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 50,
      removeOnFail: 20,
    },
  });

  let lastErrorLog = 0;
  queue.on('error', (error) => {
    if (Date.now() - lastErrorLog > 60000) {
      lastErrorLog = Date.now();
      console.error('Discovery queue Redis error:', error.message);
    }
  });
  queue.on('failed', (job, err) => console.error(`Discovery job ${job.id} failed: ${err.message}`));
  queue.on('stalled', (job) => console.warn(`Discovery job ${job.id} stalled`));

  // Registered in whichever process loads this module (web server via routes/admin/jobs.js, or jobs/jobProcessor.js).
  queue.process(JOB_NAME, async (job) => {
    const { latitude, longitude, radius, sportType } = job.data;
    await job.progress(10);

    const recent = await findRecentSearch(snapArea(latitude, longitude, radius), sportType, '7 days');
    if (recent) {
      await job.progress(100);
      return {
        status: 'skipped',
        reason: 'recently_searched',
        last_searched: recent.last_discovered,
        courts_found: recent.total_found || 0,
      };
    }

    await job.progress(25);
    const result = await discoverAndSave({
      latitude, longitude, radius, sportType,
      onProgress: (fraction) => job.progress(25 + Math.round(fraction * 70)),
    });
    await job.progress(100);

    return {
      status: 'completed',
      courts_processed: result.courts.length,
      new_courts: result.newCount,
      duplicates: result.duplicates,
      search_area: { latitude, longitude, radius, sportType },
    };
  });
} else {
  console.warn('REDIS_URL not set; background discovery jobs are disabled.');
}

function getQueue() {
  if (!queue) throw new QueueUnavailableError();
  return queue;
}

async function addDiscoveryJob(latitude, longitude, radius = 5000, sportType = 'Tennis', priority = 'normal') {
  const data = { latitude, longitude, radius, sportType, priority };
  const opts = {
    priority: priority === 'high' ? 1 : priority === 'low' ? 10 : 5,
    delay: priority === 'low' ? 60000 : 0,
    jobId: discoveryJobId(JOB_NAME, latitude, longitude, radius, sportType),
  };
  return withTimeout(getQueue().add(JOB_NAME, data, opts));
}

async function close() {
  if (queue) await queue.close();
}

module.exports = {
  queueEnabled: Boolean(queue),
  getQueue,
  addDiscoveryJob,
  withTimeout,
  close,
  QueueUnavailableError,
};
