const test = require('node:test');
const assert = require('node:assert/strict');

const planner = require('../scripts/CE_StoryPlanner.js');
const b1 = require('../scripts/CE_StoryAdapter_B1_DancingLesson.js');

const requirements = [
  {
    id: 'money',
    condition: { kind: 'gte', left: { path: 'V.money' }, right: { value: 1200 } },
    remedy: { kind: 'set-boundary', path: 'V.money', value: { value: 1200 } },
  },
  {
    id: 'stress',
    condition: { kind: 'lt', left: { path: 'V.stress' }, right: { path: 'V.stressmax' } },
    remedy: { kind: 'set-below', path: 'V.stress', upper: { path: 'V.stressmax' }, step: 1 },
  },
];

test('already-satisfied conditions produce no writes', () => {
  const result = planner.planMinimumChanges({
    requirements,
    snapshot: { 'V.money': 1200, 'V.stress': 999, 'V.stressmax': 1000 },
    allowedPaths: ['V.money', 'V.stress'],
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.writes, []);
});

test('numeric remedies use exact nearest boundaries', () => {
  const result = planner.planMinimumChanges({
    requirements,
    snapshot: { 'V.money': 1, 'V.stress': 1000, 'V.stressmax': 1000 },
    allowedPaths: ['V.money', 'V.stress'],
  });
  assert.deepEqual(result.writes, [
    { path: 'V.money', value: 1200, requirementId: 'money' },
    { path: 'V.stress', value: 999, requirementId: 'stress' },
  ]);
});

test('unsupported conditions return diagnostics without speculative writes', () => {
  const result = planner.planMinimumChanges({
    requirements: [{
      id: 'exposure',
      condition: { kind: 'lt', left: { path: 'V.exposed' }, right: { value: 1 } },
      remedy: { kind: 'unsupported', code: 'clothing-adapter-required' },
    }],
    snapshot: { 'V.exposed': 1 },
    allowedPaths: [],
  });
  assert.equal(result.ok, false);
  assert.deepEqual(result.writes, []);
  assert.equal(result.diagnostics[0].code, 'clothing-adapter-required');
});

test('in-set conditions model finite host selections without coercion', () => {
  const requirement = {
    id: 'weekday',
    condition: { kind: 'in-set', left: { path: 'Host.Time.weekDay' }, right: { value: [3, 5] } },
    remedy: { kind: 'unsupported', code: 'transactional-weekday-adapter-required' },
  };
  const allowed = [];
  assert.equal(planner.planMinimumChanges({
    requirements: [requirement], snapshot: { 'Host.Time.weekDay': 3 }, allowedPaths: allowed,
  }).ok, true);
  const wrongDay = planner.planMinimumChanges({
    requirements: [requirement], snapshot: { 'Host.Time.weekDay': 4 }, allowedPaths: allowed,
  });
  assert.equal(wrongDay.ok, false);
  assert.equal(wrongDay.diagnostics[0].code, 'transactional-weekday-adapter-required');
  const malformed = planner.planMinimumChanges({
    requirements: [{ ...requirement, condition: {
      kind: 'in-set', left: { path: 'Host.Time.weekDay' }, right: { value: 3 },
    } }],
    snapshot: { 'Host.Time.weekDay': 3 }, allowedPaths: allowed,
  });
  assert.equal(malformed.diagnostics[0].code, 'invalid-set');
});

test('planning is deterministic regardless of requirement input order', () => {
  const input = {
    snapshot: { 'V.money': 0, 'V.stress': 1000, 'V.stressmax': 1000 },
    allowedPaths: ['V.stress', 'V.money'],
  };
  const forward = planner.planMinimumChanges({ ...input, requirements });
  const reverse = planner.planMinimumChanges({ ...input, requirements: [...requirements].reverse() });
  assert.deepEqual(forward, reverse);
});

test('planner rejects non-numeric comparisons and ineffective remedies', () => {
  const invalidNumber = planner.planMinimumChanges({
    requirements,
    snapshot: { 'V.money': '0', 'V.stress': 0, 'V.stressmax': 1000 },
    allowedPaths: ['V.money', 'V.stress'],
  });
  assert.equal(invalidNumber.ok, false);
  assert.equal(invalidNumber.diagnostics[0].code, 'invalid-number');

  const ineffective = planner.planMinimumChanges({
    requirements: [{
      id: 'money',
      condition: { kind: 'gte', left: { path: 'V.money' }, right: { value: 1200 } },
      remedy: { kind: 'set-boundary', path: 'V.money', value: { value: 1000 } },
    }],
    snapshot: { 'V.money': 0 },
    allowedPaths: ['V.money'],
  });
  assert.equal(ineffective.ok, false);
  assert.equal(ineffective.diagnostics[0].code, 'remedy-does-not-satisfy');
  assert.deepEqual(ineffective.writes, []);
});

function satisfiedB1(changes = {}) {
  return {
    stress: 100,
    stressmax: 1000,
    arousal: 100,
    arousalmax: 1000,
    exposed: 0,
    money: 1200,
    danceskill: 100,
    danceStudio: { intro: false, jobOffered: false },
    openingHours: true,
    hour: 12,
    minute: 0,
    ...changes,
  };
}

test('B1 satisfied state is zero-write and uses the natural source link', () => {
  const result = b1.plan(satisfiedB1());
  assert.equal(result.ok, true);
  assert.deepEqual(result.writes, []);
  assert.equal(result.entryPassage, 'Dance Studio');
  assert.equal(result.storyStart, 'Dancing Lesson');
  assert.equal(result.triggerStrategy, 'source-link');
});

test('B1 numeric remedies use exact boundaries and never write forbidden fields', () => {
  const result = b1.plan(satisfiedB1({ stress: 1000, arousal: 1000, money: 0 }));
  assert.equal(result.ok, true);
  assert.deepEqual(result.writes, [
    { path: 'V.arousal', value: 999, requirementId: 'arousal-guard' },
    { path: 'V.money', value: 1200, requirementId: 'money' },
    { path: 'V.stress', value: 999, requirementId: 'stress' },
  ]);
  assert.equal(result.writes.some(write => [
    'V.exposed', 'V.danceskill', 'V.danceStudio.intro', 'V.danceStudio.jobOffered',
  ].includes(write.path)), false);
});

test('B1 reports unsupported Time and clothing remedies with no derived writes', () => {
  const time = b1.plan(satisfiedB1({ openingHours: false, hour: 21, minute: 0 }));
  assert.equal(time.ok, false);
  assert.equal(time.diagnostics.find(item => item.requirementId === 'opening-hours').code,
    'transactional-time-adapter-required');
  assert.deepEqual(time.diagnostics.find(item => item.requirementId === 'opening-hours').suggestion,
    { dayOffset: 1, hour: 7, minute: 0 });

  const clothing = b1.plan(satisfiedB1({ exposed: 1 }));
  assert.equal(clothing.ok, false);
  assert.equal(clothing.diagnostics.find(item => item.requirementId === 'exposure').code,
    'clothing-adapter-required');
  assert.equal([...time.writes, ...clothing.writes]
    .some(write => ['V.timeStamp', 'V.exposed'].includes(write.path)), false);
});

test('B1 opening target uses the host inclusive 07:00 through 20:59 window', () => {
  assert.deepEqual(b1.nextOpeningTarget(6, 59), { dayOffset: 0, hour: 7, minute: 0 });
  assert.equal(b1.nextOpeningTarget(7, 0), null);
  assert.equal(b1.nextOpeningTarget(20, 59), null);
  assert.deepEqual(b1.nextOpeningTarget(21, 0), { dayOffset: 1, hour: 7, minute: 0 });
});

test('B1 route conflict selects only the approved custom source equivalent', () => {
  const result = b1.plan(satisfiedB1({
    danceskill: 800,
    danceStudio: { intro: true, jobOffered: false },
  }));
  assert.equal(result.ok, true);
  assert.equal(result.triggerStrategy, 'custom-source-equivalent');

  const V = { phase: 9, money: 1200, danceStudio: { stage: 4 } };
  const calls = [];
  const context = {
    applyTriggerAction(paths, action) {
      assert.deepEqual(paths, b1.TRIGGER_PATHS);
      return action();
    },
  };
  b1.runCustomBootstrap({
    getV: () => V,
    chargeMoney(amount, source) { calls.push(['money', amount, source]); V.money += amount; },
    play(passage) { calls.push(['play', passage]); },
  }, context);
  assert.equal(V.phase, 0);
  assert.equal(V.money, 0);
  assert.equal(V.danceStudio.stage, 0);
  assert.deepEqual(calls, [
    ['money', -1200, 'danceStudioLessons'],
    ['play', 'Dancing Lesson'],
  ]);
});
