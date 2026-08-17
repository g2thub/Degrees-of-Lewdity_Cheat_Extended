const test = require('node:test');
const assert = require('node:assert/strict');
const time = require('../scripts/CE_StoryTimeAdapter.js');

const at = (hour, minute = 0, day = 10) => ({ year: 2026, month: 8, day, hour, minute, second: 30 });

test('opening hours preserve an already valid time without a native write', () => {
  const result = time.createTransaction({ readTime: () => at(12, 15) });
  assert.equal(result.ok, true);
  assert.equal(result.changed, false);
  assert.deepEqual(result.writes, []);
});

test('before opening targets 07:00 on the same day', () => {
  const result = time.nextOpeningTarget(at(6, 59));
  assert.deepEqual(result.target, { year: 2026, month: 8, day: 10, hour: 7, minute: 0, second: 0 });
});

test('after closing targets 07:00 on the next day', () => {
  const result = time.nextOpeningTarget(at(21, 0));
  assert.deepEqual(result.target, { year: 2026, month: 8, day: 11, hour: 7, minute: 0, second: 0 });
});

test('out-of-hours launch is blocked unless native apply and compensation exist', () => {
  const unavailable = time.createTransaction({ readTime: () => at(21) });
  assert.equal(unavailable.ok, false);
  assert.equal(unavailable.diagnostics[0].code, 'native-time-api-unavailable');

  let applied = null;
  let restored = null;
  const result = time.createTransaction({
    readTime: () => at(21),
    travelAbsolute: target => { applied = target; },
    restoreAbsolute: snapshot => { restored = snapshot; },
  });
  assert.equal(result.ok, true);
  result.apply();
  result.compensate();
  assert.equal(applied.hour, 7);
  assert.equal(restored.hour, 21);
});

test('invalid host time never invokes a native API', () => {
  let calls = 0;
  const result = time.createTransaction({
    readTime: () => ({ year: 2026, month: 13, day: 1, hour: 12, minute: 0 }),
    travelAbsolute: () => { calls += 1; },
  });
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics[0].code, 'invalid-host-time');
  assert.equal(calls, 0);
});
