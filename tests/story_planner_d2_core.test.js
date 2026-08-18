const test = require('node:test');
const assert = require('node:assert/strict');

const d2 = require('../scripts/CE_StoryPlanner_D2_StallRent.js');

function state(changes = {}) {
  return {
    dayState: 'dawn', stallRented: 0, exposed: 0, gagged: false,
    armsBothBound: false, money: 1500, hasFoodstuff: true,
    sourcePriorityClear: true, ...changes,
  };
}

test('D2 models the complete deterministic enclosing gates with no writes when eligible', () => {
  const result = d2.plan(state());
  assert.equal(result.ok, true);
  assert.deepEqual(result.writes, []);
  assert.equal(result.entryPassage, 'Connudatus Street');
  assert.equal(result.storyStart, 'Stall Rent');
  assert.equal(result.triggerStrategy, 'source-link');
  assert.equal(result.sourceTimeMinutes, 0);
  assert.deepEqual(result.sourceEffects, {
    charge: 1500, stallRented: 1, stallMoney: 0, stallStatsInitialization: true,
  });
});

test('D2 only repairs the minimum money boundary and preserves all unsafe blockers', () => {
  const result = d2.plan(state({
    dayState: 'day', stallRented: 1, exposed: 1, gagged: true,
    armsBothBound: true, money: 200, hasFoodstuff: false,
    sourcePriorityClear: false,
  }));
  assert.equal(result.ok, false);
  assert.deepEqual(result.writes, [{ path: 'V.money', value: 1500, requirementId: 'money' }]);
  const codes = new Set(result.diagnostics.map(item => item.code));
  for (const code of [
    'transactional-dawn-adapter-required', 'event-already-completed',
    'clothing-adapter-required', 'gag-removal-required',
    'arm-restraint-removal-required', 'inventory-adapter-required',
    'natural-source-preempted',
  ]) assert.equal(codes.has(code), true, code);
});

test('D2 never creates a foodstuff sample or rewrites daily task state', () => {
  const result = d2.plan(state({ stallRented: 1, hasFoodstuff: false }));
  assert.equal(result.ok, false);
  assert.deepEqual(result.allowedPaths, ['V.money']);
  assert.deepEqual(result.writes, []);
  assert.equal(result.diagnostics.some(item => item.requirementId === 'sale-sample'
    && item.code === 'inventory-adapter-required'), true);
  assert.equal(result.diagnostics.some(item => item.requirementId === 'not-already-rented'
    && item.code === 'event-already-completed'), true);
});
