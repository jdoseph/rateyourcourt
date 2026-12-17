const cron = require('node-cron');
const pool = require('../db');
const { addDiscoveryJob, queueEnabled } = require('./courtDiscoveryQueue');
const { ALLOWED_SPORTS } = require('../constants');

// Errors inside a cron callback would otherwise be unhandled rejections.
function safeRun(name, fn) {
  return async () => {
    try {
      await fn();
    } catch (error) {
      console.error(`Scheduled ${name} failed:`, error.message);
    }
  };
}

class JobScheduler {
  constructor() {
    this.isRunning = false;
    this.scheduledJobs = new Map();
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;

    this.scheduledJobs.set('popularAreas', cron.createTask('0 */6 * * *', safeRun('popularAreas', () => this.discoverPopularAreas())));
    this.scheduledJobs.set('majorCities', cron.createTask('0 2 * * *', safeRun('majorCities', () => this.discoverMajorCities())));
    this.scheduledJobs.set('cleanup', cron.createTask('0 3 * * 0', safeRun('cleanup', () => this.cleanupOldData())));
    this.scheduledJobs.forEach(task => task.start());

    console.log('Job scheduler started');
  }

  stop() {
    if (!this.isRunning) return;
    this.scheduledJobs.forEach(task => task.destroy());
    this.scheduledJobs.clear();
    this.isRunning = false;
    console.log('Job scheduler stopped');
  }

  async queueJobs(targets, priority) {
    if (!queueEnabled) {
      console.warn('Skipping scheduled discovery: job queue unavailable');
      return;
    }
    for (const t of targets) {
      for (const sport of ALLOWED_SPORTS) {
        try {
          await addDiscoveryJob(Number(t.latitude), Number(t.longitude), Number(t.radius) || 10000, sport, priority);
        } catch (error) {
          console.error(`Failed to queue ${sport} discovery at ${t.latitude}, ${t.longitude}:`, error.message);
        }
      }
    }
  }

  async discoverPopularAreas() {
    await this.queueJobs(await this.getPopularSearchAreas(), 'normal');
  }

  async discoverMajorCities() {
    const majorCities = [
      // US Major Cities
      { name: 'New York, NY', latitude: 40.7128, longitude: -74.0060, radius: 15000 },
      { name: 'Los Angeles, CA', latitude: 34.0522, longitude: -118.2437, radius: 15000 },
      { name: 'Chicago, IL', latitude: 41.8781, longitude: -87.6298, radius: 15000 },
      { name: 'Houston, TX', latitude: 29.7604, longitude: -95.3698, radius: 15000 },
      { name: 'Phoenix, AZ', latitude: 33.4484, longitude: -112.0740, radius: 15000 },
      { name: 'Philadelphia, PA', latitude: 39.9526, longitude: -75.1652, radius: 15000 },
      { name: 'San Antonio, TX', latitude: 29.4241, longitude: -98.4936, radius: 15000 },
      { name: 'San Diego, CA', latitude: 32.7157, longitude: -117.1611, radius: 15000 },
      { name: 'Dallas, TX', latitude: 32.7767, longitude: -96.7970, radius: 15000 },
      { name: 'Austin, TX', latitude: 30.2672, longitude: -97.7431, radius: 15000 },
      { name: 'San Jose, CA', latitude: 37.3382, longitude: -121.8863, radius: 15000 },
      { name: 'Jacksonville, FL', latitude: 30.3322, longitude: -81.6557, radius: 15000 },
      { name: 'San Francisco, CA', latitude: 37.7749, longitude: -122.4194, radius: 15000 },
      { name: 'Indianapolis, IN', latitude: 39.7684, longitude: -86.1581, radius: 15000 },
      { name: 'Columbus, OH', latitude: 39.9612, longitude: -82.9988, radius: 15000 },
      { name: 'Fort Worth, TX', latitude: 32.7555, longitude: -97.3308, radius: 15000 },
      { name: 'Charlotte, NC', latitude: 35.2271, longitude: -80.8431, radius: 15000 },
      { name: 'Seattle, WA', latitude: 47.6062, longitude: -122.3321, radius: 15000 },
      { name: 'Denver, CO', latitude: 39.7392, longitude: -104.9903, radius: 15000 },
      { name: 'Washington, DC', latitude: 38.9072, longitude: -77.0369, radius: 15000 },
      
      // International Cities (sample)
      { name: 'Toronto, ON', latitude: 43.6532, longitude: -79.3832, radius: 15000 },
      { name: 'London, UK', latitude: 51.5074, longitude: -0.1278, radius: 15000 },
      { name: 'Paris, France', latitude: 48.8566, longitude: 2.3522, radius: 15000 },
      { name: 'Tokyo, Japan', latitude: 35.6762, longitude: 139.6503, radius: 15000 },
      { name: 'Sydney, Australia', latitude: -33.8688, longitude: 151.2093, radius: 15000 }
    ];

    await this.queueJobs(majorCities, 'low');
  }

  async getPopularSearchAreas() {
    // MAX keeps an existing radius; AVG produced new radii that never matched the 7-day skip check.
    const { rows } = await pool.query(`
      SELECT latitude, longitude, COUNT(*) AS search_count, MAX(radius)::int AS radius,
             MAX(last_discovered) AS last_searched
      FROM discovery_areas
      WHERE last_discovered > NOW() - INTERVAL '30 days'
      GROUP BY latitude, longitude
      HAVING COUNT(*) >= 2
      ORDER BY search_count DESC, last_searched DESC
      LIMIT 20
    `);
    return rows;
  }

  async cleanupOldData() {
    const result = await pool.query(`DELETE FROM discovery_areas WHERE last_discovered < NOW() - INTERVAL '90 days'`);
    console.log(`Cleaned up ${result.rowCount} old discovery area records`);
    return result.rowCount;
  }

  getStatus() {
    return {
      running: this.isRunning,
      scheduledJobs: Array.from(this.scheduledJobs.keys()),
      nextRuns: Array.from(this.scheduledJobs.entries()).map(([name, task]) => ({
        name,
        nextRun: task.getNextRun()?.toISOString() ?? 'Unknown',
      })),
    };
  }
}

module.exports = new JobScheduler();