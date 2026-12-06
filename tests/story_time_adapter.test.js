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

test('Slice 3 (#58): browserHost fails closed at inspect time when maplebirch timeTravel API is missing', () => {
  const d2 = require('../scripts/CE_StoryAdapter_D2_StallRent.js');
  const rootNoTravel = {
    Time: { year: 2026, month: 8, monthDay: 10, hour: 22, minute: 0, second: 0, weekDay: 4 },
  };
  const hostNoTravel = time.browserHost(rootNoTravel);
  assert.equal(hostNoTravel.travelAbsolute, null);
  assert.equal(hostNoTravel.restoreAbsolute, null);

  const openTx = time.createTransaction(hostNoTravel);
  assert.equal(openTx.ok, false);
  assert.equal(openTx.diagnostics[0].code, 'native-time-api-unavailable');

  const weekdayTx = time.createWeekdayTransaction(hostNoTravel, [3, 5]);
  assert.equal(weekdayTx.ok, false);
  assert.equal(weekdayTx.diagnostics[0].code, 'native-time-api-unavailable');

  const dawnTx = d2.createDawnTransaction(hostNoTravel);
  assert.equal(dawnTx.ok, false);
  assert.equal(dawnTx.diagnostics[0].code, 'native-time-api-unavailable');

  // When maplebirch.state.timeTravel is present, this binding and call work cleanly
  const received = [];
  const stateOwner = {
    marker: 'state-owner',
    timeTravel(payload) {
      received.push({ owner: this.marker, payload });
      return true;
    },
  };
  const hostWithTravel = time.browserHost({
    ...rootNoTravel,
    maplebirch: { state: stateOwner },
  });
  const okTx = time.createTransaction(hostWithTravel);
  assert.equal(okTx.ok, true);
  assert.equal(okTx.changed, true);
  okTx.apply();
  assert.equal(received.length, 1);
  assert.equal(received[0].owner, 'state-owner');
  assert.equal(received[0].payload.hour, 7);
});

test('Phase 2C: CE_StorySandbox.resolveTimeSpec honors weekDay when month is specified without monthDay', () => {
  const sandbox = require('../scripts/CE_StorySandbox.js');

  function makeDateTime(year, month, day, hour = 0, minute = 0, second = 0) {
    if (typeof year === 'number' && month === undefined) {
      const d = new Date(year * 1000);
      return {
        timeStamp: year,
        year: d.getUTCFullYear(),
        month: d.getUTCMonth() + 1,
        day: d.getUTCDate(),
        hour: d.getUTCHours(),
        minute: d.getUTCMinutes(),
        weekDay: (d.getUTCDay() % 7) + 1,
      };
    }
    const ts = Math.floor(Date.UTC(year, month - 1, day, hour, minute, second) / 1000);
    const d = new Date(ts * 1000);
    return {
      timeStamp: ts,
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      weekDay: (d.getUTCDay() % 7) + 1,
    };
  }

  let current = makeDateTime(2022, 9, 4, 7, 0, 0);
  const vars = { startDate: 0, timeStamp: current.timeStamp, daystate: 'day' };
  const host = {
    DateTime: makeDateTime,
    Time: {
      get date() { return current; },
      get year() { return current.year; },
      get month() { return current.month; },
      get monthDay() { return current.day; },
      get hour() { return current.hour; },
      get minute() { return current.minute; },
      get weekDay() { return current.weekDay; },
      get dayState() { return current.hour >= 6 && current.hour < 18 ? 'day' : 'night'; },
      setDate(dt) { current = dt; vars.timeStamp = dt.timeStamp; },
      set(ts = vars.timeStamp) { current = makeDateTime(ts); vars.timeStamp = current.timeStamp; },
      setTime(h, m = 0) { this.setDate(makeDateTime(current.year, current.month, current.day, h, m, 0)); },
    },
  };

  // Without weekDay handling, 2022-05-04 is Wednesday (weekDay === 4); with weekDay: 7 it must shift to Saturday (weekDay === 7)
  sandbox.resolveTimeSpec({ month: 5, weekDay: 7, hour: 12 }, { host, vars });
  assert.equal(host.Time.month, 5);
  assert.equal(host.Time.weekDay, 7);
  assert.equal(host.Time.hour, 12);
});
