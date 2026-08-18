const test = require('node:test');
const assert = require('node:assert/strict');

const c1 = require('../scripts/CE_StoryPlanner_C1_SoupKitchenMaths.js');

function state(changes = {}) {
  return {
    mathsproject: 'ongoing', mathsprojectdays: 21, mathschance: 0,
    riverHelp: 0, riverExists: true, riverLove: 30,
    soupKitchenInit: 1, sourceOpen: true, ...changes,
  };
}

test('C1 preserves source identity and needs no writes when all gates pass', () => {
  const result = c1.plan(state());
  assert.equal(result.ok, true);
  assert.deepEqual(result.writes, []);
  assert.equal(result.entryPassage, 'Soup Kitchen');
  assert.equal(result.storyStart, 'Soup Kitchen Maths');
  assert.equal(result.triggerStrategy, 'source-link');
});

test('C1 preserves task stage, completion, NPC existence and source introduction gates', () => {
  const result = c1.plan(state({
    mathsproject: 'none', mathsprojectdays: undefined, mathschance: undefined,
    riverHelp: 1, riverExists: false, riverLove: undefined,
    soupKitchenInit: 0, sourceOpen: false,
  }));
  assert.equal(result.ok, false);
  assert.deepEqual(result.writes, []);
  const codes = new Set(result.diagnostics.map(item => item.code));
  // Task stage variables produce 'invalid-number' when undefined (framework behavior)
  // Custom 'task-stage-not-eligible' when mathsproject is wrong
  for (const code of [
    'task-stage-not-eligible', 'invalid-number', 'event-already-completed',
    'named-npc-unavailable', 'source-introduction-required', 'source-hours-not-eligible',
  ]) assert.equal(codes.has(code), true, code);
});

test('C1 delegates only the minimum River love boundary to a relationship transaction', () => {
  const result = c1.plan(state({ riverLove: 12 }));
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics.length, 1);
  assert.deepEqual(result.diagnostics[0], {
    requirementId: 'river-love',
    code: 'relationship-transaction-required',
    message: 'No approved automatic remedy is available.',
  });
  assert.deepEqual(result.allowedPaths, []);
});

test('C1 blocks when task stage variables are uninitialized', () => {
  const result = c1.plan(state({ mathsprojectdays: undefined }));
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics.some(item => item.code === 'invalid-number'), true);
});

test('C1 blocks when mathschance is uninitialized', () => {
  const result = c1.plan(state({ mathschance: undefined }));
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics.some(item => item.code === 'invalid-number'), true);
});

test('C1 allows naturally initialized task state with valid values', () => {
  const result = c1.plan(state({ mathsprojectdays: 15, mathschance: 25 }));
  assert.equal(result.ok, true);
  assert.deepEqual(result.writes, []);
});
