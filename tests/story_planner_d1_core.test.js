const test = require('node:test');
const assert = require('node:assert/strict');

const d1 = require('../scripts/CE_StoryPlanner_D1_HeelLesson.js');

function state(changes = {}) {
  return { weekDay: 3, feetType: 'heels', exposed: 0, money: 1200, ...changes };
}

test('D1 satisfied conditions produce no writes and preserve source metadata', () => {
  const result = d1.plan(state());
  assert.equal(result.ok, true);
  assert.deepEqual(result.writes, []);
  assert.equal(result.storyStart, 'Heel Lesson');
  assert.deepEqual(result.sourceEffects, { phase: 0, charge: 1200, minutes: 30 });
});

test('D1 identifies weekday and footwear blockers without speculative writes', () => {
  const result = d1.plan(state({ weekDay: 4, feetType: 'boots' }));
  assert.equal(result.ok, false);
  assert.equal(result.writes.length, 0);
  assert.equal(result.diagnostics.find(item => item.requirementId === 'weekday').code,
    'transactional-weekday-adapter-required');
  assert.equal(result.diagnostics.find(item => item.requirementId === 'footwear').code,
    'clothing-adapter-required');
});

test('D1 can plan only the approved money boundary', () => {
  const result = d1.plan(state({ money: 0 }));
  assert.equal(result.ok, true);
  assert.deepEqual(result.writes, [{ path: 'V.money', value: 1200, requirementId: 'money' }]);
  assert.equal(result.writes.some(write => write.path !== 'V.money'), false);
});

test('D1 rejects exposure without writing the derived field', () => {
  const result = d1.plan(state({ exposed: 1 }));
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics.find(item => item.requirementId === 'exposure').code,
    'clothing-adapter-required');
  assert.equal(result.writes.some(write => write.path === 'V.exposed'), false);
});
