const test = require('node:test');
const assert = require('node:assert/strict');

const runtimeApi = require('../scripts/CE_StoryRuntime.js');
const b1 = require('../scripts/CE_StoryAdapter_B1_DancingLesson.js');

function state(changes = {}) {
  return {
    stress: 100,
    stressmax: 1000,
    arousal: 100,
    arousalmax: 1000,
    exposed: 0,
    money: 1200,
    danceskill: 100,
    danceStudio: { intro: false, jobOffered: false, stage: 4 },
    openingHours: true,
    hour: 12,
    minute: 0,
    ...changes,
  };
}

test('B1 money remedy changes 1199 to 1200 and leaves 1200 untouched', () => {
  const below = b1.plan(state({ money: 1199 }));
  assert.equal(below.ok, true);
  assert.deepEqual(below.writes, [
    { path: 'V.money', value: 1200, requirementId: 'money' },
  ]);
  assert.deepEqual(b1.plan(state({ money: 1200 })).writes, []);
});

test('B1 stress and arousal remedies use max minus one without changing maxima', () => {
  const result = b1.plan(state({ stress: 1000, arousal: 1000 }));
  assert.equal(result.ok, true);
  assert.deepEqual(result.writes, [
    { path: 'V.arousal', value: 999, requirementId: 'arousal-guard' },
    { path: 'V.stress', value: 999, requirementId: 'stress' },
  ]);
  assert.equal(result.writes.some(write => ['V.stressmax', 'V.arousalmax'].includes(write.path)), false);
  assert.deepEqual(b1.plan(state({ stress: 999, arousal: 999 })).writes, []);
});

test('B1 opening window is exactly 07:00 through 20:59', () => {
  const cases = [
    [0, 0, { dayOffset: 0, hour: 7, minute: 0 }],
    [6, 59, { dayOffset: 0, hour: 7, minute: 0 }],
    [7, 0, null],
    [20, 59, null],
    [21, 0, { dayOffset: 1, hour: 7, minute: 0 }],
    [23, 59, { dayOffset: 1, hour: 7, minute: 0 }],
  ];
  for (const [hour, minute, expected] of cases) {
    assert.deepEqual(b1.nextOpeningTarget(hour, minute), expected, `${hour}:${minute}`);
  }
  assert.equal(b1.nextOpeningTarget(24, 0), null);
  assert.equal(b1.nextOpeningTarget(7, 60), null);

  const closed = b1.plan(state({ openingHours: false, hour: 21, minute: 0 }));
  const diagnostic = closed.diagnostics.find(item => item.requirementId === 'opening-hours');
  assert.equal(closed.ok, false);
  assert.equal(diagnostic.code, 'transactional-time-adapter-required');
  assert.deepEqual(diagnostic.suggestion, { dayOffset: 1, hour: 7, minute: 0 });
  assert.equal(closed.writes.some(write => write.path === 'V.timeStamp'), false);
});

test('B1 exposed state remains unsupported and launch never writes the derived field', () => {
  const planned = b1.plan(state({ exposed: 1, money: 1199 }));
  assert.equal(planned.ok, false);
  assert.equal(planned.diagnostics.find(item => item.requirementId === 'exposure').code,
    'clothing-adapter-required');
  assert.equal(planned.writes.some(write => write.path === 'V.exposed'), false);

  let began = false;
  const result = b1.launch({
    runtime: { begin() { began = true; } },
    planner: require('../scripts/CE_StoryPlanner.js'),
    adapter: {
      getV: () => state({ exposed: 1 }),
      time: () => ({ hour: 12, minute: 0 }),
      openingHours: () => true,
    },
  });
  assert.equal(result.reason, 'conditions-unresolved');
  assert.equal(began, false);
});

test('B1 inspection resolves reversible native transactions and surfaces native failures', () => {
  const timeTransaction = { ok: true, changed: true, apply() {}, compensate() {} };
  const resolved = b1.resolvePlan(state({ openingHours: false, exposed: 1, hour: 21 }), {
    timeTransaction: () => timeTransaction,
    clothingTransaction: () => ({
      ok: false,
      diagnostics: [{ code: 'cursed-clothing-conflict', slots: ['lower'] }],
    }),
  });

  assert.equal(resolved.ok, false);
  assert.equal(resolved.timeTransaction, timeTransaction);
  assert.equal(resolved.diagnostics.some(item => item.code === 'transactional-time-adapter-required'), false);
  assert.deepEqual(resolved.diagnostics.find(item => item.code === 'cursed-clothing-conflict'), {
    requirementId: 'exposure',
    code: 'cursed-clothing-conflict',
    slots: ['lower'],
  });
  assert.equal(resolved.diagnostics.some(item => item.code === 'clothing-adapter-required'), false);
});

test('B1 inspection plans native transactions without applying them', () => {
  const calls = [];
  const transaction = {
    ok: true,
    changed: true,
    apply() { calls.push('apply'); },
    compensate() { calls.push('compensate'); },
  };
  const result = b1.resolvePlan(state({ openingHours: false, hour: 21 }), {
    timeTransaction: () => { calls.push('plan'); return transaction; },
  });

  assert.equal(result.ok, true);
  assert.equal(result.timeTransaction, transaction);
  assert.deepEqual(calls, ['plan']);
});

test('B1 inspection uses stable diagnostics when a native transaction is unavailable', () => {
  const result = b1.resolvePlan(state({ exposed: 1 }), {
    clothingTransaction: () => null,
  });
  assert.equal(result.ok, false);
  assert.deepEqual(result.diagnostics.find(item => item.requirementId === 'exposure'), {
    requirementId: 'exposure',
    code: 'native-clothing-adapter-unavailable',
  });
});

test('route conflict never remedies skill or quest flags and bootstrap acts exactly once', () => {
  const input = state({
    danceskill: 800,
    danceStudio: { intro: true, jobOffered: false, stage: 4 },
  });
  const planned = b1.plan(input);
  assert.equal(planned.ok, true);
  assert.equal(planned.triggerStrategy, 'custom-source-equivalent');
  assert.equal(planned.writes.some(write => [
    'V.danceskill', 'V.danceStudio.intro', 'V.danceStudio.jobOffered',
  ].includes(write.path)), false);

  const V = { phase: 7, money: 1200, danceskill: 800,
    danceStudio: { intro: true, jobOffered: false, stage: 4 } };
  const calls = [];
  const context = {
    applyTriggerAction(paths, action) {
      assert.deepEqual(paths, b1.TRIGGER_PATHS);
      return action();
    },
  };
  assert.equal(b1.runCustomBootstrap({
    getV: () => V,
    chargeMoney(amount, reason) { calls.push(['money', amount, reason]); V.money += amount; },
    play(passage) { calls.push(['play', passage]); },
  }, context), true);
  assert.deepEqual(calls, [
    ['money', -1200, 'danceStudioLessons'],
    ['play', 'Dancing Lesson'],
  ]);
  assert.deepEqual(V, { phase: 0, money: 0, danceskill: 800,
    danceStudio: { intro: true, jobOffered: false, stage: 0 } });
});

function integratedConflictFixture() {
  let money = 1200;
  let moneyApiActive = false;
  let directMoneyWrites = 0;
  const moneyCalls = [];
  const V = {
    stress: 100,
    stressmax: 1000,
    arousal: 100,
    arousalmax: 1000,
    exposed: 0,
    danceskill: 800,
    phase: 7,
    danceStudio: { intro: true, jobOffered: false, stage: 4 },
  };
  Object.defineProperty(V, 'money', {
    configurable: true,
    enumerable: true,
    get: () => money,
    set(value) {
      if (!moneyApiActive) directMoneyWrites += 1;
      money = value;
    },
  });
  const T = {};
  const handlers = new Map();
  const adapter = {
    getV: () => V,
    time: () => ({ hour: 12, minute: 0 }),
    openingHours: () => true,
    chargeMoney(amount, source) {
      moneyCalls.push([amount, source]);
      moneyApiActive = true;
      try { V.money += amount; } finally { moneyApiActive = false; }
    },
    play() {},
    followPassageLink() { throw new Error('route conflict must not follow Job Intro link'); },
  };
  const runtime = runtimeApi.createRuntime({
    roots: { V: () => V, T: () => T },
    gameVersion: () => '0.5.10.12',
    passageExists: name => ['Dance Studio', 'Dancing Lesson'].includes(name),
    play() {},
    passageTitle: value => value,
    on(event, handler) { handlers.set(event, handler); },
    off(event, handler) { if (handlers.get(event) === handler) handlers.delete(event); },
  });
  const emit = (event, passage) => handlers.get(event)?.(passage);
  return { V, adapter, runtime, emit, moneyCalls, directMoneyWrites: () => directMoneyWrites };
}

test('custom bootstrap side effects roll back if the target never verifies', () => {
  const value = integratedConflictFixture();
  const before = structuredClone(value.V);
  assert.equal(b1.launch({ runtime: value.runtime, adapter: value.adapter }).ok, true);
  value.emit(':passageinit', 'Dance Studio');
  value.emit(':passagestart', 'Dance Studio');
  assert.equal(value.emit(':passagedisplay', 'Dance Studio').status, 'triggered');
  assert.equal(value.V.money, 0);

  value.runtime.cancel('target-not-reached');

  assert.deepEqual(value.V, before);
  assert.deepEqual(value.moneyCalls, [
    [-1200, 'danceStudioLessons'],
    [1200, 'danceStudioLessonsRollback'],
  ]);
  assert.equal(value.directMoneyWrites(), 0);
  assert.equal(value.runtime.getPending(), null);
});

test('ordinary route follows the real link once and commits only at exact story start', () => {
  const V = { stress: 100, stressmax: 1000, arousal: 100, arousalmax: 1000,
    exposed: 0, money: 1200, danceskill: 100, phase: 9,
    danceStudio: { intro: false, jobOffered: false, stage: 4 } };
  const T = {};
  const handlers = new Map();
  let follows = 0;
  const adapter = {
    getV: () => V,
    time: () => ({ hour: 12, minute: 0 }),
    openingHours: () => true,
    followPassageLink(passage) { follows += 1; assert.equal(passage, 'Dancing Lesson'); return true; },
  };
  const runtime = runtimeApi.createRuntime({
    roots: { V: () => V, T: () => T }, gameVersion: () => '0.5.10.12',
    passageExists: name => ['Dance Studio', 'Dancing Lesson'].includes(name), play() {},
    passageTitle: value => value,
    on(event, handler) { handlers.set(event, handler); },
    off(event, handler) { if (handlers.get(event) === handler) handlers.delete(event); },
  });
  const emit = (event, passage) => handlers.get(event)?.(passage);
  b1.launch({ runtime, adapter });
  emit(':passageinit', 'Dance Studio');
  emit(':passagestart', 'Dance Studio');
  assert.equal(emit(':passagedisplay', 'Dance Studio').status, 'triggered');
  assert.equal(emit(':passagedisplay', 'Dance Studio').status, 'ignored');
  assert.equal(follows, 1);
  assert.equal(emit(':passagedisplay', 'Dancing Lesson').status, 'committed');
  assert.equal(runtime.getLastResult().eventId, b1.EVENT_ID);
});
