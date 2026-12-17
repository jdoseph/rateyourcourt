const express = require('express');
const authenticateToken = require('../../middleware/auth');
const { requireAdmin } = require('../../middleware/adminAuth');
const { queueEnabled, getQueue, addDiscoveryJob, withTimeout, QueueUnavailableError } = require('../../jobs/courtDiscoveryQueue');
const scheduler = require('../../jobs/scheduler');
const { parseCoordinates, clampRadius, distanceSql } = require('../../services/discoveryHelpers');
const { ALLOWED_SPORTS } = require('../../constants');
const pool = require('../../db');

const router = express.Router();
const JOB_STATES = ['completed', 'failed', 'active', 'waiting'];

// Opt-in so only one instance owns the cron schedule.
if (queueEnabled && process.env.ENABLE_SCHEDULER === 'true') scheduler.start();

router.use(authenticateToken);
router.use(requireAdmin);

function formatJob(job, status) {
  return {
    id: job.id,
    status,
    data: job.data,
    progress: job.progress(),
    timestamp: job.timestamp,
    processedOn: job.processedOn,
    finishedOn: job.finishedOn,
    failedReason: job.failedReason,
    returnvalue: job.returnvalue,
    attemptsMade: job.attemptsMade,
  };
}

function sendQueueError(res, error, fallback) {
  if (error instanceof QueueUnavailableError || error.name === 'MaxRetriesPerRequestError') {
    return res.status(503).json({ error: 'Job queue unavailable' });
  }
  console.error(`${fallback}:`, error.message);
  res.status(500).json({ error: fallback });
}

router.get('/status', async (req, res) => {
  let queue = { enabled: queueEnabled, waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 };
  if (queueEnabled) {
    try {
      const counts = await withTimeout(getQueue().getJobCounts());
      queue = { enabled: true, ...counts };
    } catch (error) {
      console.warn('Queue status query failed:', error.message);
      queue.enabled = false;
    }
  }
  res.json({ queue, scheduler: scheduler.getStatus(), uptime: process.uptime() });
});

router.get('/recent', async (req, res) => {
  const parsedLimit = parseInt(req.query.limit, 10);
  const limit = parsedLimit >= 1 ? Math.min(parsedLimit, 100) : 20;
  const states = JOB_STATES.includes(req.query.status) ? [req.query.status] : JOB_STATES;

  try {
    const queue = getQueue();
    const lists = await withTimeout(Promise.all(states.map(s => queue.getJobs([s], 0, limit - 1))));
    const jobs = lists
      .flatMap((list, i) => list.filter(Boolean).map(job => formatJob(job, states[i])))
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
    res.json({ jobs });
  } catch (error) {
    sendQueueError(res, error, 'Failed to get recent jobs');
  }
});

router.get('/popular-areas', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT latitude, longitude, total_found, last_discovered, sport_type,
             ROUND(${distanceSql('40.7128', '-74.0060')}::numeric, 0) AS distance_from_nyc
      FROM discovery_areas
      WHERE total_found > 0
      ORDER BY total_found DESC, last_discovered DESC
      LIMIT 50
    `);
    res.json({ areas: rows });
  } catch (error) {
    console.error('Error getting popular areas:', error.message);
    res.status(500).json({ error: 'Failed to get popular areas' });
  }
});

router.post('/trigger-discovery', async (req, res) => {
  const { sportType = 'Tennis', priority = 'high' } = req.body || {};
  const coords = parseCoordinates(req.body?.latitude, req.body?.longitude);
  if (!coords) return res.status(400).json({ error: 'Valid latitude and longitude are required' });
  if (!ALLOWED_SPORTS.includes(sportType)) return res.status(400).json({ error: 'Valid sport type is required' });
  if (!['high', 'normal', 'low'].includes(priority)) return res.status(400).json({ error: 'Invalid priority' });
  const radius = clampRadius(req.body.radius, 10000);

  try {
    const job = await addDiscoveryJob(coords.latitude, coords.longitude, radius, sportType, priority);
    res.status(202).json({ message: 'Discovery job queued', jobId: job.id, jobData: job.data });
  } catch (error) {
    sendQueueError(res, error, 'Failed to trigger discovery job');
  }
});

router.post('/scheduler/:action', (req, res) => {
  const { action } = req.params;
  if (action === 'start') {
    if (!queueEnabled) return res.status(503).json({ error: 'Job queue unavailable' });
    scheduler.start();
    return res.json({ message: 'Scheduler started successfully' });
  }
  if (action === 'stop') {
    scheduler.stop();
    return res.json({ message: 'Scheduler stopped successfully' });
  }
  res.status(400).json({ error: 'Invalid action. Use start or stop.' });
});

router.delete('/cleanup', async (req, res) => {
  const days = Math.max(parseInt(req.query.days, 10) || 30, 1);
  const grace = days * 24 * 60 * 60 * 1000;
  try {
    const queue = getQueue();
    await withTimeout(Promise.all([queue.clean(grace, 'completed'), queue.clean(grace, 'failed')]));
    res.json({ message: `Cleaned up jobs older than ${days} days` });
  } catch (error) {
    sendQueueError(res, error, 'Failed to clean up jobs');
  }
});

router.get('/job/:id', async (req, res) => {
  try {
    const job = await withTimeout(getQueue().getJob(req.params.id));
    if (!job) return res.status(404).json({ error: 'Job not found' });
    res.json({ ...formatJob(job, await job.getState()), opts: job.opts });
  } catch (error) {
    sendQueueError(res, error, 'Failed to get job details');
  }
});

router.post('/job/:id/retry', async (req, res) => {
  try {
    const job = await withTimeout(getQueue().getJob(req.params.id));
    if (!job) return res.status(404).json({ error: 'Job not found' });
    await job.retry();
    res.json({ message: 'Job queued for retry' });
  } catch (error) {
    sendQueueError(res, error, 'Failed to retry job');
  }
});

module.exports = router;
