const test = require('node:test');
const assert = require('node:assert/strict');
const planner = require('../scripts/CE_StoryPlanner_W2MathsProject.js');

function state(changes = {}) {
  return {
    mathsproject: 'ongoing', mathschance: 0, mathsstim: 0, mathsinfo: 0,
    mathsLibraryKnown: 0, mathsLibraryStudent: 0, schoolDay: true,
    schoolState: 'morning', exposed: 0, location: 'school', ...changes,
  };
}

test('Wave 2 Maths Project preserves native task and School Library entry gates', () => {
  const result = planner.plan(state());
  assert.equal(result.ok, true);
  assert.deepEqual(result.writes, []);
  assert.equal(result.entryPassage, 'School Library');
  assert.equal(result.storyStart, 'Maths Project');
  assert.equal(result.triggerStrategy, 'source-link');
});

test('Wave 2 Maths Project reports all unsafe source conditions without writes', () => {
  const result = planner.plan(state({
    mathsproject: 'complete', mathschance: undefined, mathsstim: undefined, mathsinfo: undefined,
    mathsLibraryKnown: 1, mathsLibraryStudent: 1, schoolDay: false,
    schoolState: 'late', exposed: 1, location: 'home',
  }));
  assert.equal(result.ok, false);
  assert.deepEqual(result.writes, []);
  const codes = new Set(result.diagnostics.map(item => item.code));
  for (const code of ['task-stage-not-eligible', 'invalid-number', 'source-session-already-seen',
    'source-session-active', 'school-hours-not-eligible', 'clothing-adapter-required',
    'location-selector-required']) assert.equal(codes.has(code), true, code);
});

test('Wave 2 does not auto-repair school state, exposure, or location', () => {
  const result = planner.plan(state({ schoolState: 'early', exposed: 1, location: 'home' }));
  assert.equal(result.ok, false);
  assert.deepEqual(result.writes, []);
  assert.equal(result.diagnostics.some(item => item.code === 'school-hours-not-eligible'), true);
  assert.equal(result.diagnostics.some(item => item.code === 'clothing-adapter-required'), true);
  assert.equal(result.diagnostics.some(item => item.code === 'location-selector-required'), true);
});
