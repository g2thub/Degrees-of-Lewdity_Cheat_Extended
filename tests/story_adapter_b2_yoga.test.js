const test = require('node:test');
const assert = require('node:assert/strict');

const runtimeApi = require('../scripts/CE_StoryRuntime.js');
const planner = require('../scripts/CE_StoryPlanner_B2_YogaClass.js');
const b2 = require('../scripts/CE_StoryAdapter_B2_YogaClass.js');

function fixture(changes = {}) {
  const V = { money: 2200, ...changes };
  const time = { year: 2026, month: 8, day: 12, hour: 14, minute: 0, second: 0, weekDay: 4 };
  let follows = 0;
  const adapter = {
    getV: () => V,
    absoluteTime: () => time,
    followPassageLink(passage) {
      assert.equal(passage, 'Yoga Classes Change Room');
      follows += 1;
      return true;
    },
  };
  const handlers = new Map();
  const runtime = runtimeApi.createRuntime({
    roots: { V: () => V, T: () => ({}) },
    gameVersion: () => '0.5.10.12',
    passageExists: passage => ['Dance Studio', 'Yoga Classes Change Room'].includes(passage),
    play() {},
    passageTitle: value => value,
    on(event, handler) { handlers.set(event, handler); },
    off(event, handler) { if (handlers.get(event) === handler) handlers.delete(event); },
  });
  return { V, time, adapter, runtime, follows: () => follows, emit: (event, passage) => handlers.get(event)?.(passage) };
}

test('B2 planner models the complete enclosing weekday and money gates', () => {
  const result = planner.plan({ weekDay: 1, money: 2000 });
  assert.equal(result.ok, false);
  assert.deepEqual(result.writes, [{ path: 'V.money', value: 2200, requirementId: 'money' }]);
  assert.equal(result.diagnostics.some(item => item.requirementId === 'weekday'
    && item.code === 'transactional-weekday-adapter-required'), true);
  assert.equal(result.nativeInitialization, 'dancingclothes');
});

test('B2 resolves weekday only through the native reversible transaction', () => {
  const transaction = { ok: true, changed: true, apply() {}, compensate() {} };
  const result = b2.resolvePlan({ weekDay: 1, money: 2000 }, { timeTransaction: () => transaction });
  assert.equal(result.ok, true);
  assert.equal(result.timeTransaction, transaction);
  assert.deepEqual(result.writes, [{ path: 'V.money', value: 2200, requirementId: 'money' }]);
});

test('B2 preserves native weekday transaction diagnostics', () => {
  const result = b2.resolvePlan({ weekDay: 1, money: 2200 }, {
    timeTransaction: () => ({ ok: false, diagnostics: [{ code: 'native-time-compensation-unavailable' }] }),
  });
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics.some(item => item.requirementId === 'weekday'
    && item.code === 'native-time-compensation-unavailable'), true);
});

test('B2 source link declares no inline source writes and reaches the change room', () => {
  const value = fixture();
  assert.deepEqual(b2.TRIGGER_PATHS, []);
  assert.equal(b2.launch({ runtime: value.runtime, adapter: value.adapter }).ok, true);
  value.emit(':passageinit', 'Dance Studio');
  value.emit(':passagestart', 'Dance Studio');
  assert.equal(value.emit(':passagedisplay', 'Dance Studio').status, 'triggered');
  assert.equal(value.follows(), 1);
  assert.equal(value.emit(':passagedisplay', 'Yoga Classes Change Room').status, 'committed');
  assert.equal(value.runtime.getLastResult().eventId, b2.EVENT_ID);
});

test('B2 rolls back weekday and money remedy when the change room is not reached', () => {
  const value = fixture({ money: 2000 });
  value.time.weekDay = 1;
  const beforeTime = { ...value.time };
  value.adapter.timeTransaction = () => ({
    ok: true,
    changed: true,
    apply() { value.time.day += 1; value.time.weekDay = 2; },
    compensate() { Object.assign(value.time, beforeTime); },
  });
  assert.equal(b2.launch({ runtime: value.runtime, adapter: value.adapter }).ok, true);
  assert.equal(value.time.weekDay, 2);
  value.emit(':passageinit', 'Dance Studio');
  assert.equal(value.V.money, 2200);
  value.emit(':passagestart', 'Dance Studio');
  value.emit(':passagedisplay', 'Dance Studio');
  value.runtime.cancel('target-not-reached');
  assert.equal(value.V.money, 2000);
  assert.deepEqual(value.time, beforeTime);
});

test('B2 planner and browser facade register under separate keys', () => {
  const root = { setup: {} };
  planner.register(root);
  b2.register(root);
  assert.equal(root.setup.CEStoryPlannerB2YogaClass, planner);
  assert.equal(typeof root.setup.CEStoryB2YogaClass.inspect, 'function');
  assert.equal(typeof root.setup.CEStoryB2YogaClass.launch, 'function');
});

test('B2 browser adapter requests Tuesday Thursday Saturday weekday targets', () => {
  let weekdays = null;
  const host = { readTime: () => ({ weekDay: 1 }) };
  const root = {
    setup: {
      CEStoryTimeAdapter: {
        browserHost(value) { assert.equal(value, root); return host; },
        createWeekdayTransaction(value, targets) { assert.equal(value, host); weekdays = targets; return { ok: true }; },
      },
    },
  };
  assert.equal(b2.browserAdapter(root).timeTransaction().ok, true);
  assert.deepEqual(weekdays, [2, 4, 6]);
});
