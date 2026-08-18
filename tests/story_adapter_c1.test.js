const test = require('node:test');
const assert = require('node:assert/strict');

const runtimeApi = require('../scripts/CE_StoryRuntime.js');
const c1 = require('../scripts/CE_StoryAdapter_C1_SoupKitchenMaths.js');

function fixture(changes = {}) {
  const V = {
    mathsproject: 'ongoing', mathsprojectdays: 21, mathschance: 0,
    river_help: 0, soup_kitchen_init: 1,
    phase: 8, phase2: 4, phaselast: 2, molestavoid: 0,
    ...changes,
  };
  const River = { love: 30 };
  let follows = 0;
  const handlers = new Map();
  const adapter = {
    getV: () => V,
    river: () => River,
    sourceOpen: () => true,
    followPassageLink(passage) {
      assert.equal(passage, 'Soup Kitchen Maths');
      follows += 1;
      V.molestavoid = 1;
      V.phaselast = V.phase;
      V.phase = 0;
      V.phase2 = 0;
      return true;
    },
  };
  const runtime = runtimeApi.createRuntime({
    roots: { V: () => V, T: () => ({}) },
    gameVersion: () => '0.5.10.12',
    passageExists: passage => ['Soup Kitchen', 'Soup Kitchen Maths'].includes(passage),
    play() {},
    passageTitle: value => value,
    on(event, handler) { handlers.set(event, handler); },
    off(event, handler) { if (handlers.get(event) === handler) handlers.delete(event); },
  });
  return {
    V, River, adapter, runtime, follows: () => follows,
    emit: (event, passage) => handlers.get(event)?.(passage),
  };
}

test('C1 resolves low River love only through a reversible relationship transaction', () => {
  const transaction = { ok: true, changed: true, apply() {}, compensate() {} };
  const result = c1.resolvePlan({
    mathsproject: 'ongoing', mathsprojectdays: 21, mathschance: 0,
    riverHelp: 0, riverExists: true, riverLove: 10,
    soupKitchenInit: 1, sourceOpen: true,
  }, { relationshipTransaction: () => transaction });
  assert.equal(result.ok, true);
  assert.equal(result.relationshipTransaction, transaction);
  assert.deepEqual(result.writes, []);
});

test('C1 keeps task and completion blockers even when relationship can be repaired', () => {
  const result = c1.resolvePlan({
    mathsproject: 'none', mathsprojectdays: undefined, mathschance: undefined,
    riverHelp: 1, riverExists: true, riverLove: 10,
    soupKitchenInit: 1, sourceOpen: true,
  }, { relationshipTransaction: () => ({ ok: true, changed: true, apply() {}, compensate() {} }) });
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics.some(item => item.code === 'task-stage-not-eligible'), true);
  assert.equal(result.diagnostics.some(item => item.code === 'invalid-number'), true); // Framework code for undefined numeric values
  assert.equal(result.diagnostics.some(item => item.code === 'event-already-completed'), true);
});

test('C1 follows the exact native source link and commits on storyStart', () => {
  const value = fixture();
  assert.equal(c1.launch({ runtime: value.runtime, adapter: value.adapter }).ok, true);
  value.emit(':passageinit', 'Soup Kitchen');
  value.emit(':passagestart', 'Soup Kitchen');
  assert.equal(value.emit(':passagedisplay', 'Soup Kitchen').status, 'triggered');
  assert.equal(value.follows(), 1);
  assert.deepEqual(
    { phase: value.V.phase, phase2: value.V.phase2, phaselast: value.V.phaselast, molestavoid: value.V.molestavoid },
    { phase: 0, phase2: 0, phaselast: 8, molestavoid: 1 },
  );
  assert.equal(value.emit(':passagedisplay', 'Soup Kitchen Maths').status, 'committed');
});

test('C1 rolls back relationship and native endevent core effects when target is not reached', () => {
  const value = fixture();
  value.River.love = 10;
  const beforeV = structuredClone(value.V);
  value.adapter.relationshipTransaction = () => ({
    ok: true,
    changed: true,
    apply() { value.River.love = 30; },
    compensate() { if (value.River.love === 30) value.River.love = 10; },
  });
  assert.equal(c1.launch({ runtime: value.runtime, adapter: value.adapter }).ok, true);
  assert.equal(value.River.love, 30);
  value.emit(':passageinit', 'Soup Kitchen');
  value.emit(':passagestart', 'Soup Kitchen');
  value.emit(':passagedisplay', 'Soup Kitchen');
  value.runtime.cancel('target-not-reached');
  assert.deepEqual(value.V, beforeV);
  assert.equal(value.River.love, 10);
});

test('C1 browser relationship transaction applies nearest boundary and conditionally compensates', () => {
  const root = { V: {}, C: { npc: { River: { love: 12 } } }, Time: { hour: 19 } };
  const adapter = c1.browserAdapter(root);
  const transaction = adapter.relationshipTransaction();
  assert.equal(transaction.ok, true);
  assert.equal(transaction.changed, true);
  transaction.apply();
  assert.equal(root.C.npc.River.love, 30);
  transaction.compensate();
  assert.equal(root.C.npc.River.love, 12);
});

test('C1 planner and browser facade use distinct setup keys', () => {
  const planner = require('../scripts/CE_StoryPlanner_C1_SoupKitchenMaths.js');
  const root = { setup: {} };
  planner.register(root);
  c1.register(root);
  assert.equal(root.setup.CEStoryPlannerC1SoupKitchenMaths, planner);
  assert.equal(typeof root.setup.CEStoryC1SoupKitchenMaths.inspect, 'function');
  assert.equal(typeof root.setup.CEStoryC1SoupKitchenMaths.launch, 'function');
});
