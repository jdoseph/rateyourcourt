const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const ctx = require('./harness')('courtguardian_test_conditions');

const { COURT, call } = ctx;
const url = (id = COURT.centralPark) => `/courts/${id}/conditions`;

describe('court conditions', () => {
  let player;
  let admin;
  before(async () => {
    player = await ctx.token('player');
    admin = await ctx.token('admin');
  });

  it('GET is public and empty at first', async () => {
    const res = await call('GET', url());
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, []);
  });

  it('404s for unknown court, 400 for malformed id', async () => {
    assert.equal((await call('GET', url('00000000-0000-4000-9000-0000000000ff'))).status, 404);
    assert.equal((await call('GET', url('nope'))).status, 400);
    assert.equal((await call('POST', url('00000000-0000-4000-9000-0000000000ff'), { token: player, body: { conditions: ['wet'] } })).status, 404);
  });

  it('POST requires auth and valid body', async () => {
    assert.equal((await call('POST', url(), { body: { conditions: ['busy'] } })).status, 401);
    assert.equal((await call('POST', url(), { token: player, body: { conditions: ['muddy'] } })).status, 400);
    assert.equal((await call('POST', url(), { token: player, body: { conditions: ['wet'], note: 'x'.repeat(141) } })).status, 400);
  });

  it('POST creates a report and rate-limits per user per court', async () => {
    const res = await call('POST', url(), { token: player, body: { conditions: ['busy', 'nets_down'], note: 'queue of 3' } });
    assert.equal(res.status, 201);
    assert.deepEqual(res.body.conditions, ['busy', 'nets_down']);
    assert.equal(res.body.username, 'player');
    assert.equal((await call('POST', url(), { token: player, body: { conditions: ['quiet'] } })).status, 429);
    // Another court and another user are not limited.
    assert.equal((await call('POST', url(COURT.hudson), { token: player, body: { conditions: ['quiet'] } })).status, 201);
    assert.equal((await call('POST', url(), { token: admin, body: { conditions: ['wet'] } })).status, 201);
  });

  it('GET returns active reports newest first with relative time; expired ones drop out', async () => {
    let res = await call('GET', url());
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 2);
    assert.deepEqual(res.body[0].conditions, ['wet']);
    assert.equal(res.body[0].relative_time, 'just now');
    assert.equal(res.body[1].note, 'queue of 3');

    await ctx.pool.query(`UPDATE court_conditions SET created_at = now() - interval '20 minutes' WHERE 'busy' = ANY(conditions)`);
    await ctx.pool.query(`UPDATE court_conditions SET created_at = now() - interval '7 hours' WHERE 'wet' = ANY(conditions)`);
    res = await call('GET', url());
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].relative_time, '20 min ago');
  });

  it('court lists flag busy_now from the latest active report', async () => {
    const near = await call('GET', '/courts/search?latitude=40.78&longitude=-73.97&radius=20000');
    assert.equal(near.status, 200);
    const cp = near.body.courts.find((c) => c.id === COURT.centralPark);
    assert.equal(cp.busy_now, true);
    assert.equal(near.body.courts.find((c) => c.id === COURT.hudson).busy_now, false); // latest is quiet

    const list = await call('GET', '/courts?limit=100');
    assert.equal(list.body.find((c) => c.id === COURT.centralPark).busy_now, true);

    await ctx.pool.query(`UPDATE court_conditions SET created_at = now() - interval '7 hours'`);
    const after = await call('GET', '/courts?limit=100');
    assert.equal(after.body.find((c) => c.id === COURT.centralPark).busy_now, false);
  });
});
