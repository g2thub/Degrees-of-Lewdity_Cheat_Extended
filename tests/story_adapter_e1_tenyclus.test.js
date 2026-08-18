const test = require('node:test');
const assert = require('node:assert/strict');
const planner = require('../scripts/CE_StoryPlanner_E1_Tenyclus.js');
const adapter = require('../scripts/CE_StoryAdapter_E1_Tenyclus.js');

const eligible = { dayState: 'day', teensPresent: true, hallucinations: 1, tenyclusPlayed: false, playCount: 0, money: 500, exposed: 0, kidnappingSafe: true, combatSafe: true, captivitySafe: true };

test('E1 planner preserves exact M5 entry gates', () => {
  const result = planner.plan(eligible);
  assert.equal(result.ok, true);
  assert.deepEqual(result.writes, []);
  assert.equal(result.storyStart, 'Arcade Tenyclus Intro');
});

test('E1 planner hard-blocks kidnapping, combat and captivity overlays', () => {
  const result = planner.plan({ ...eligible, kidnappingSafe: false, combatSafe: false, captivitySafe: false });
  assert.equal(result.ok, false);
  assert.deepEqual(result.diagnostics.map(item => item.code).sort(), [
    'captivity-overlay-cleanup-pending', 'combat-overlay-cleanup-pending', 'kidnapping-overlay-cleanup-pending',
  ]);
});

test('E1 planner blocks non-eligible Arcade entry without mutating state', () => {
  const state = { ...eligible, dayState: 'night', hallucinations: 0, money: 0, exposed: 1, tenyclusPlayed: true, playCount: 7 };
  const result = planner.plan(state);
  assert.equal(result.ok, false);
  assert.equal(result.writes.length, 0);
  assert.equal(result.diagnostics.some(item => item.code === 'arcade-day-window-required'), true);
  assert.equal(result.diagnostics.some(item => item.code === 'tenyclus-play-count-exhausted'), true);
});

test('E1 browser facade never launches while high-risk cleanup is unproven', () => {
  const root = { setup: {}, V: { daily: {}, money: 500, hallucinations: 1, tenyclusPlayCount: 0, exposed: 0 }, Time: { dayState: 'day' } };
  planner.register(root);
  adapter.register(root);
  assert.equal(root.setup.CEStoryE1Tenyclus.launch().reason, 'high-risk-overlay-cleanup-pending');
  assert.equal(root.setup.CEStoryE1Tenyclus.inspect().ok, false);
});
