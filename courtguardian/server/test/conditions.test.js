const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseConditionReport, relativeTime } = require('../utils/conditions');

test('parseConditionReport accepts, dedupes and orders conditions', () => {
  assert.deepEqual(parseConditionReport({ conditions: ['wet', 'busy', 'wet'], note: '  slippery  ' }), { conditions: ['busy', 'wet'], note: 'slippery' });
  assert.deepEqual(parseConditionReport({ conditions: ['closed'] }), { conditions: ['closed'], note: null });
});

test('parseConditionReport rejects bad input', () => {
  for (const body of [undefined, {}, { conditions: [] }, { conditions: 'busy' }, { conditions: ['muddy'] }, { conditions: [1] },
    { conditions: ['busy', 'quiet'] }, { conditions: ['lights_on', 'lights_out'] },
    { conditions: ['wet'], note: 5 }, { conditions: ['wet'], note: 'x'.repeat(141) }]) {
    assert.ok(parseConditionReport(body).error, JSON.stringify(body));
  }
  assert.equal(parseConditionReport({ conditions: ['wet'], note: 'x'.repeat(140) }).error, undefined);
});

test('relativeTime', () => {
  assert.equal(relativeTime(-5), 'just now');
  assert.equal(relativeTime(59), 'just now');
  assert.equal(relativeTime(20 * 60 + 30), '20 min ago');
  assert.equal(relativeTime(3 * 3600 + 10), '3 h ago');
});
