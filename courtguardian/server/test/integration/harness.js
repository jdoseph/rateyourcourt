// Shared boot for feature integration tests. Each test file runs in its own process,
// so each must pass its own database name: require('./harness')('courtguardian_test_<feature>').
const { before, after } = require('node:test');

module.exports = function harness(dbName) {
  if (!/^courtguardian_test_\w+$/.test(dbName)) throw new Error('db name must look like courtguardian_test_<feature>');
  const BASE_URL = 'postgresql://localhost:5432';
  // Set before anything requires config/database (the pool reads it once). dotenv never overrides these.
  process.env.DATABASE_URL = `${BASE_URL}/${dbName}`;
  process.env.JWT_SECRET ||= 'integration-test-secret';
  process.env.REDIS_URL = '';
  process.env.REDIS_PUBLIC_URL = '';
  process.env.SUPABASE_URL = '';
  process.env.SUPABASE_SERVICE_ROLE_KEY = '';

  const { Client } = require('pg');
  const pool = require('../../db');
  const { migrate, seed } = require('../../db/migrate');
  const app = require('../../app');

  const onMaintenanceDb = async (sql) => {
    const client = new Client({ connectionString: `${BASE_URL}/postgres` });
    await client.connect();
    try { await client.query(sql); } finally { await client.end(); }
  };

  const ctx = {
    pool,
    COURT: {
      centralPark: '00000000-0000-4000-9000-000000000001',
      hudson: '00000000-0000-4000-9000-000000000003',
      zilker: '00000000-0000-4000-9000-000000000009',
    },
    LOGINS: {
      admin: ['admin@courtguardian.dev', 'AdminPass123'],
      moderator: ['moderator@courtguardian.dev', 'ModPass123'],
      player: ['player@courtguardian.dev', 'PlayerPass123'],
    },
    api: null,
    // Returns { status, body, headers }; body is parsed JSON when possible.
    async call(method, url, { token, body, form } = {}) {
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      const res = await fetch(`${ctx.api}${url}`, { method, headers, body: form ?? (body === undefined ? undefined : JSON.stringify(body)) });
      const text = await res.text();
      let parsed = text;
      try { parsed = JSON.parse(text); } catch { /* not JSON */ }
      return { status: res.status, body: parsed, headers: res.headers };
    },
    async token(role) {
      const [email, password] = ctx.LOGINS[role];
      const res = await ctx.call('POST', '/auth/login', { body: { email, password } });
      if (res.status !== 200) throw new Error(`login ${role} failed: ${res.status}`);
      return res.body.token;
    },
  };

  let server;
  before(async () => {
    await onMaintenanceDb(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
    await onMaintenanceDb(`CREATE DATABASE ${dbName}`);
    await migrate();
    await seed();
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    ctx.api = `http://127.0.0.1:${server.address().port}/api`;
  });
  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
    await onMaintenanceDb(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
  });
  return ctx;
};
