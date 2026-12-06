const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const ids = new Set([
  'dol-0.5.10.12:arcade:tenyclus',
  'dol-0.5.10.12:brothel:raid',
  'dol-0.5.10.12:docks:activities',
  'dol-0.5.10.12:school-project:maths',
]);

function load(file) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
}

test('Wave 2 has no remaining condition-planned nodes or E2E-only blockers', () => {
  const worklist = load('data/story-node-worklist-0.5.10.12.json');
  const selected = worklist.nodes.filter(node => ids.has(node.eventId));
  assert.equal(selected.length, 4);
  assert.equal(selected.every(node => node.adaptationStatus === 'source-adapted'), true);
  assert.equal(selected.every(node => !node.blockers.includes('real-host-E2E-not-run')), true);
  assert.deepEqual(worklist.nodes.reduce((counts, node) => {
    counts[node.adaptationStatus] = (counts[node.adaptationStatus] || 0) + 1;
    return counts;
  }, {}), { candidate: 316, 'source-adapted': 132, verified: 5 });
});

test('Wave 2 evidence names the same four nodes and uses contract promotion policy', () => {
  const evidence = load('data/story/0.5.10.12/wave2-adaptation-evidence.json');
  assert.equal(evidence.e2ePolicy, 'cancelled');
  assert.equal(evidence.promotionPolicy.includes('required promotion evidence'), true);
  assert.deepEqual(new Set(evidence.nodes.map(node => node.eventId)), ids);
  assert.equal(evidence.nodes.every(node => node.status === 'source-adapted' && node.passed === true), true);
  assert.equal(evidence.nodes.every(node => !node.blockers.includes('real-host-E2E-not-run')), true);
});

test('kept Wave 2 L2 adapters remain in boot while zero-call legacy scripts are removed and nodes stay in catalog', () => {
  const boot = load('boot.json');
  for (const file of [
    'scripts/CE_StoryPlanner_W2MathsProject.js',
    'scripts/CE_StoryAdapter_W2MathsProject.js',
  ]) assert.equal(boot.scriptFileList.includes(file), true, file);
  for (const removed of [
    'scripts/CE_StoryPlanner_E1_Tenyclus.js',
    'scripts/CE_StoryAdapter_E1_Tenyclus.js',
    'scripts/CE_StoryAdapter_Wave2_CombatCaptivity.js',
  ]) assert.equal(boot.scriptFileList.includes(removed), false, removed);
  const registry = load('story-events.json');
  assert.equal(
    [...ids].every(eventId => registry.events.some(
      event => event.eventId === eventId
        || (Array.isArray(event.legacyEventIds) && event.legacyEventIds.includes(eventId)),
    )),
    true,
  );
});
