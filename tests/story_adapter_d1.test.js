const test = require('node:test');
const assert = require('node:assert/strict');

const runtimeApi = require('../scripts/CE_StoryRuntime.js');
const d1 = require('../scripts/CE_StoryAdapter_D1_HeelLesson.js');

function state(changes = {}) {
  return {
    phase: 7,
    money: 1200,
    exposed: 0,
    worn: { feet: { type: 'heels' } },
    ...changes,
  };
}

function adapterFixture(changes = {}) {
  const V = state(changes);
  const time = { year: 2026, month: 8, day: 12, hour: 14, minute: 25, second: 30, weekDay: 3 };
  let timeRestores = 0;
  let follows = 0;
  const adapter = {
    getV: () => V,
    absoluteTime: () => time,
    worn: () => V.worn,
    exposure: () => V.exposed,
    chargeMoney(amount) { V.money += amount; },
    sourceTimeCompensate() {
      const before = { ...time };
      return () => { Object.assign(time, before); timeRestores += 1; };
    },
    followPassageLink(passage) {
      assert.equal(passage, 'Heel Lesson');
      follows += 1;
      V.phase = 0;
      V.money -= 1200;
      time.minute += 30;
      return true;
    },
  };
  const handlers = new Map();
  const runtime = runtimeApi.createRuntime({
    roots: { V: () => V, T: () => ({}) },
    gameVersion: () => '0.5.10.12',
    passageExists: passage => ['Dance Studio', 'Heel Lesson'].includes(passage),
    play() {},
    passageTitle: value => value,
    on(event, handler) { handlers.set(event, handler); },
    off(event, handler) { if (handlers.get(event) === handler) handlers.delete(event); },
  });
  return {
    V, time, adapter, runtime, follows: () => follows,
    timeRestores: () => timeRestores,
    emit: (event, passage) => handlers.get(event)?.(passage),
  };
}

test('D1 resolves weekday and clothing blockers only through reversible transactions', () => {
  const value = adapterFixture({ money: 1100, worn: { feet: { type: 'boots' } }, exposed: 1 });
  const weekday = {
    ok: true, changed: true, apply() {}, compensate() {},
  };
  const clothing = {
    ok: true, changed: true, apply() {}, compensate() {},
  };
  const result = d1.resolvePlan({ weekDay: 4, feetType: 'boots', exposed: 1, money: 1100 }, {
    timeTransaction: () => weekday,
    clothingTransaction: () => clothing,
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.writes, [{ path: 'V.money', value: 1200, requirementId: 'money' }]);
  assert.equal(result.timeTransaction, weekday);
  assert.equal(result.clothingTransaction, clothing);
});

test('D1 preserves typed native transaction failures for the Story Tab', () => {
  const result = d1.resolvePlan({ weekDay: 4, feetType: 'boots', exposed: 1, money: 1200 }, {
    timeTransaction: () => ({ ok: false, diagnostics: [{ code: 'native-time-compensation-unavailable' }] }),
    clothingTransaction: () => ({ ok: false, diagnostics: [{ code: 'no-reversible-conservative-outfit' }] }),
  });
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics.some(item => item.requirementId === 'weekday'
    && item.code === 'native-time-compensation-unavailable'), true);
  assert.equal(result.diagnostics.some(item => ['footwear', 'exposure'].includes(item.requirementId)
    && item.code === 'no-reversible-conservative-outfit'), true);
  assert.equal(result.diagnostics.some(item => [
    'transactional-weekday-adapter-required', 'clothing-adapter-required',
  ].includes(item.code)), false);
});

test('D1 source link applies phase, charge and pass-through time exactly once', () => {
  const value = adapterFixture();
  const result = d1.launch({ runtime: value.runtime, adapter: value.adapter });
  assert.equal(result.ok, true);
  value.emit(':passageinit', 'Dance Studio');
  value.emit(':passagestart', 'Dance Studio');
  assert.equal(value.emit(':passagedisplay', 'Dance Studio').status, 'triggered');
  assert.equal(value.follows(), 1);
  assert.equal(value.V.phase, 0);
  assert.equal(value.V.money, 0);
  assert.equal(value.time.minute, 55);
  assert.equal(value.emit(':passagedisplay', 'Heel Lesson').status, 'committed');
  assert.equal(value.runtime.getLastResult().eventId, d1.EVENT_ID);
});

test('D1 source trigger and time compensation roll back on target failure', () => {
  const value = adapterFixture();
  const before = structuredClone(value.V);
  const beforeTime = { ...value.time };
  assert.equal(d1.launch({ runtime: value.runtime, adapter: value.adapter }).ok, true);
  value.emit(':passageinit', 'Dance Studio');
  value.emit(':passagestart', 'Dance Studio');
  value.emit(':passagedisplay', 'Dance Studio');
  assert.equal(value.V.money, 0);
  value.time.hour = 22;
  value.runtime.cancel('target-not-reached');
  assert.deepEqual(value.V, before);
  assert.deepEqual(value.time, beforeTime);
  assert.equal(value.timeRestores(), 1);
  assert.equal(value.runtime.getPending(), null);
});

test('D1 rolls back combined weekday, clothing, remedy and source transactions', () => {
  const value = adapterFixture({ money: 1100, exposed: 1, worn: { feet: { type: 'boots' } } });
  value.time.weekDay = 4;
  const beforeV = structuredClone(value.V);
  const beforeTime = { ...value.time };
  value.adapter.timeTransaction = () => ({
    ok: true,
    changed: true,
    apply() { value.time.day += 1; value.time.weekDay = 5; },
    compensate() { Object.assign(value.time, beforeTime); },
  });
  value.adapter.clothingTransaction = () => ({
    ok: true,
    changed: true,
    apply() { value.V.worn.feet.type = 'heels'; value.V.exposed = 0; },
    compensate() { value.V.worn.feet.type = 'boots'; value.V.exposed = 1; },
  });

  assert.equal(d1.launch({ runtime: value.runtime, adapter: value.adapter }).ok, true);
  assert.equal(value.time.weekDay, 5);
  assert.equal(value.V.worn.feet.type, 'heels');
  value.emit(':passageinit', 'Dance Studio');
  value.emit(':passagestart', 'Dance Studio');
  value.emit(':passagedisplay', 'Dance Studio');
  assert.equal(value.V.money, 0);
  value.runtime.cancel('target-not-reached');

  assert.deepEqual(value.V, beforeV);
  assert.deepEqual(value.time, beforeTime);
  assert.equal(value.runtime.getPending(), null);
});

test('D1 blocks when clothing adapter is unavailable', () => {
  const value = adapterFixture({ worn: { feet: { type: 'boots' } }, exposed: 1 });
  const result = d1.launch({ runtime: value.runtime, adapter: value.adapter });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'conditions-unresolved');
  assert.equal(result.plan.diagnostics.some(item => item.code === 'clothing-adapter-required'), true);
});

test('D1 planner and browser facade register under distinct contract keys', () => {
  const planner = require('../scripts/CE_StoryPlanner_D1_HeelLesson.js');
  const root = { setup: {} };
  planner.register(root);
  d1.register(root);
  assert.equal(root.setup.CEStoryPlannerD1HeelLesson, planner);
  assert.equal(typeof root.setup.CEStoryD1HeelLesson.inspect, 'function');
  assert.equal(typeof root.setup.CEStoryD1HeelLesson.launch, 'function');
});

test('D1 browser adapter requests reversible conservative heels from clothing adapter', () => {
  const host = {};
  let received = null;
  const root = {
    setup: {
      CEStoryClothingAdapter: {
        browserHost(value) { assert.equal(value, root); return host; },
        createTransaction(value, options) { received = { value, options }; return { ok: true, changed: false }; },
      },
    },
  };
  const result = d1.browserAdapter(root).clothingTransaction();
  assert.equal(result.ok, true);
  assert.equal(received.value, host);
  assert.equal(received.options.ensureCovered, true);
  assert.equal(received.options.requiredItems[0].slot, 'feet');
  assert.equal(received.options.requiredItems[0].test({ type: ['heels'] }), true);
  assert.equal(received.options.requiredItems[0].test({ type: ['boots'] }), false);
});

test('D1 browser inspect resolves native transactions without applying them', () => {
  let timeApplied = 0;
  let clothingApplied = 0;
  const V = state({ money: 1100, exposed: 1, worn: { feet: { type: 'boots' } } });
  const root = {
    V,
    setup: {
      CEStoryPlanner: require('../scripts/CE_StoryPlanner.js'),
      CEStoryPlannerD1HeelLesson: require('../scripts/CE_StoryPlanner_D1_HeelLesson.js'),
      CEStoryTimeAdapter: {
        browserHost: () => ({ readTime: () => ({ weekDay: 4 }) }),
        createWeekdayTransaction: () => ({
          ok: true, changed: true, apply() { timeApplied += 1; }, compensate() {},
        }),
      },
      CEStoryClothingAdapter: {
        browserHost: () => ({}),
        createTransaction: () => ({
          ok: true, changed: true, apply() { clothingApplied += 1; }, compensate() {},
        }),
      },
    },
  };
  const result = d1.createBrowserFacade(root).inspect();
  assert.equal(result.ok, true);
  assert.deepEqual(result.writes, [{ path: 'V.money', value: 1200, requirementId: 'money' }]);
  assert.equal(result.timeTransaction.changed, true);
  assert.equal(result.clothingTransaction.changed, true);
  assert.equal(timeApplied, 0);
  assert.equal(clothingApplied, 0);
});
