const test = require('node:test');
const assert = require('node:assert/strict');
const runtime = require('../scripts/CE_StoryRuntime.js');
const adapterApi = require('../scripts/CE_StoryAdapter_W2MathsProject.js');

function fixture(changes = {}) {
  const V = { mathsproject: 'ongoing', mathschance: 0, mathsstim: 0, mathsinfo: 0,
    mathslibraryknown: 0, mathslibrarystudent: 0, exposed: 0, location: 'school', outside: 0, bus: 'schoollibrary', ...changes };
  let follows = 0;
  const adapter = { getV: () => V, time: () => ({ schoolDay: true, schoolState: 'morning' }), followPassageLink: passage => { assert.equal(passage, 'Maths Project'); follows += 1; return true; } };
  return { V, adapter, follows: () => follows };
}

test('Wave 2 capture and assertions pass for a native Maths Project state', () => {
  const f = fixture();
  const state = adapterApi.capture(f.adapter);
  assert.equal(adapterApi.resolvePlan(state).ok, true);
  const assertions = adapterApi.conditionAssertions(f.adapter);
  const read = path => ({ value: ({ V: f.V })[path.split('.')[0]]?.[path.split('.')[1]] });
  assert.equal(assertions.every(item => item.test({ read })), true);
});

test('Wave 2 trigger uses one native source link and keeps runtime writes empty', () => {
  const f = fixture();
  let passed;
  const context = { applyTriggerAction(paths, action) { passed = paths; return action(); } };
  adapterApi.runSourceLink(f.adapter, context);
  assert.deepEqual(passed, adapterApi.TRIGGER_PATHS);
  assert.equal(f.follows(), 1);
  const plan = adapterApi.runtimePlan(adapterApi.resolvePlan(adapterApi.capture(f.adapter)), f.adapter);
  assert.deepEqual(plan.writes, []);
  assert.deepEqual(plan.allowedPaths, []);
});

test('Wave 2 launch refuses unresolved task or source conditions', () => {
  const f = fixture({ mathsproject: 'complete' });
  const result = adapterApi.launch({ adapter: f.adapter, runtime: { begin: () => ({ ok: true }) } });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'conditions-unresolved');
  assert.equal(f.follows(), 0);
});
