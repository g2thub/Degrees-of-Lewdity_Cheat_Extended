const test = require('node:test');
const assert = require('node:assert/strict');
const time = require('../scripts/CE_StoryTimeAdapter.js');

const at = (hour, minute = 0, day = 10) => ({ year: 2026, month: 8, day, hour, minute, second: 30 });
const on = (weekDay, changes = {}) => ({ ...at(14, 25), weekDay, ...changes });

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

test('weekday transaction preserves a matching Wednesday without a native write', () => {
  const result = time.createWeekdayTransaction({ readTime: () => on(3) }, [3, 5]);
  assert.equal(result.ok, true);
  assert.equal(result.changed, false);
  assert.equal(result.targetWeekDay, 3);
  assert.deepEqual(result.target, at(14, 25));
  assert.deepEqual(result.writes, []);
});

test('weekday transaction advances to the nearest allowed weekday and preserves clock time', () => {
  const thursday = time.nextWeekdayTarget(on(4), [3, 5]);
  assert.equal(thursday.changed, true);
  assert.equal(thursday.targetWeekDay, 5);
  assert.deepEqual(thursday.target, { year: 2026, month: 8, day: 11, hour: 14, minute: 25, second: 30 });

  const saturday = time.nextWeekdayTarget(on(7), [3, 5]);
  assert.equal(saturday.targetWeekDay, 3);
  assert.equal(saturday.target.day, 13);
});

test('weekday transaction rolls across month boundaries using an absolute target', () => {
  const result = time.nextWeekdayTarget(on(2, {
    year: 2026, month: 8, day: 31, hour: 23, minute: 59, second: 58,
  }), [3, 5]);
  assert.deepEqual(result.target, {
    year: 2026, month: 9, day: 1, hour: 23, minute: 59, second: 58,
  });
  assert.equal(result.targetWeekDay, 3);
});

test('weekday transaction applies and compensates from the complete absolute snapshot', () => {
  let applied = null;
  let restored = null;
  const snapshot = on(2, { year: 2026, month: 12, day: 28, hour: 9, minute: 17, second: 42 });
  const result = time.createWeekdayTransaction({
    readTime: () => snapshot,
    travelAbsolute: target => { applied = target; },
    restoreAbsolute: value => { restored = value; },
  }, [3, 5]);

  assert.equal(result.ok, true);
  assert.equal(result.changed, true);
  result.apply();
  result.compensate();
  assert.deepEqual(applied, { year: 2026, month: 12, day: 29, hour: 9, minute: 17, second: 42 });
  assert.deepEqual(restored, snapshot);
  assert.notEqual(restored, snapshot);
});

test('weekday changes require both native apply and absolute compensation', () => {
  const noApply = time.createWeekdayTransaction({ readTime: () => on(4) }, [3, 5]);
  assert.equal(noApply.ok, false);
  assert.equal(noApply.diagnostics[0].code, 'native-time-api-unavailable');

  const noRestore = time.createWeekdayTransaction({
    readTime: () => on(4),
    travelAbsolute: () => {},
  }, [3, 5]);
  assert.equal(noRestore.ok, false);
  assert.equal(noRestore.diagnostics[0].code, 'native-time-compensation-unavailable');
});

test('weekday transaction rejects invalid host and target weekdays without native calls', () => {
  let calls = 0;
  const invalidHost = time.createWeekdayTransaction({
    readTime: () => on(0),
    travelAbsolute: () => { calls += 1; },
  }, [3, 5]);
  assert.equal(invalidHost.ok, false);
  assert.equal(invalidHost.diagnostics[0].code, 'invalid-host-weekday');

  const invalidTargets = time.createWeekdayTransaction({
    readTime: () => on(4),
    travelAbsolute: () => { calls += 1; },
  }, []);
  assert.equal(invalidTargets.ok, false);
  assert.equal(invalidTargets.diagnostics[0].code, 'invalid-target-weekdays');
  assert.equal(calls, 0);
});
