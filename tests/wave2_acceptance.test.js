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

test('Wave 2 has no remaining condition-planned nodes and preserves verified-only status', () => {
  const worklist = load('data/story-node-worklist-0.5.10.12.json');
  const selected = worklist.nodes.filter(node => ids.has(node.eventId));
  assert.equal(selected.length, 4);
  assert.equal(selected.every(node => node.adaptationStatus === 'source-adapted'), true);
  assert.equal(selected.every(node => node.verified === false), true);
  assert.equal(selected.every(node => node.blockers.includes('real-host-E2E-not-run')), true);
  assert.deepEqual(worklist.nodes.reduce((counts, node) => {
    counts[node.adaptationStatus] = (counts[node.adaptationStatus] || 0) + 1;
    return counts;
  }, {}), { candidate: 443, 'source-adapted': 10 });
});

test('Wave 2 evidence names the same four source-adapted nodes and blocks promotion', () => {
  const evidence = load('data/story/0.5.10.12/wave2-adaptation-evidence.json');
  assert.equal(evidence.exactHost, false);
  assert.equal(evidence.promotionPolicy.includes('cannot promote'), true);
  assert.deepEqual(new Set(evidence.nodes.map(node => node.eventId)), ids);
  assert.equal(evidence.nodes.every(node => node.status === 'source-adapted' && node.passed === true), true);
  assert.equal(evidence.nodes.every(node => node.blockers.includes('real-host-E2E-not-run')), true);
});

test('Wave 2 adapters are included in boot manifest and remain outside formal six-event UI catalog', () => {
  const boot = load('boot.json');
  for (const file of [
    'scripts/CE_StoryPlanner_E1_Tenyclus.js',
    'scripts/CE_StoryAdapter_E1_Tenyclus.js',
    'scripts/CE_StoryPlanner_W2MathsProject.js',
    'scripts/CE_StoryAdapter_W2MathsProject.js',
    'scripts/CE_StoryAdapter_Wave2_CombatCaptivity.js',
  ]) assert.equal(boot.scriptFileList.includes(file), true, file);
  const registry = load('story-events.json');
  assert.equal(registry.events.some(event => ids.has(event.eventId)), false);
});
