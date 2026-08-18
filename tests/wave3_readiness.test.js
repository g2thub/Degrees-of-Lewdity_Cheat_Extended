const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const load = file => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));

test('Wave 3 readiness evidence is reproducible from the current ledgers', () => {
  const evidence = load('data/story/0.5.10.12/wave3-readiness-evidence.json');
  const series = load('data/story-series-catalog-0.5.10.12.json');
  const worklist = load('data/story-node-worklist-0.5.10.12.json');
  const statuses = worklist.nodes.reduce((out, node) => {
    out[node.adaptationStatus] = (out[node.adaptationStatus] || 0) + 1;
    return out;
  }, { candidate: 0, 'condition-planned': 0, 'source-adapted': 0, verified: 0 });
  const candidateRisks = worklist.nodes.filter(node => node.adaptationStatus === 'candidate')
    .reduce((out, node) => {
      const risk = node.riskLevel || 'unassessed';
      out[risk] = (out[risk] || 0) + 1;
      return out;
    }, {});

  assert.equal(series.series.length, evidence.denominator.series);
  assert.equal(worklist.nodes.length, evidence.denominator.nodes);
  assert.deepEqual(statuses, evidence.denominator.statuses);
  assert.deepEqual(candidateRisks, evidence.candidateRiskBuckets);
  assert.equal(evidence.status, 'ready-for-wave3');
  assert.equal(evidence.e2ePolicy.status, 'cancelled-by-product-decision');
  assert.equal(evidence.e2ePolicy.usedForReadiness, false);
  assert.equal(worklist.nodes.some(node => node.adaptationStatus === 'condition-planned'), false);
  assert.equal(worklist.nodes.filter(node => node.adaptationStatus === 'source-adapted')
    .every(node => node.verified === false), true);
});

test('Wave 3 readiness keeps manifest, formal catalog, and deferred-family boundaries coherent', () => {
  const boot = load('boot.json');
  const registry = load('story-events.json');
  const evidence = load('data/story/0.5.10.12/wave3-readiness-evidence.json');
  const storyScripts = boot.scriptFileList.filter(file => file.includes('CE_Story'));
  assert.equal(storyScripts.length > 0, true);
  assert.equal(storyScripts.every(file => fs.existsSync(path.join(ROOT, file))), true);
  assert.equal(registry.events.length, evidence.formalCatalog.events);
  assert.equal(registry.events.every(event => event.adaptationStatus === 'source-adapted'), true);
  assert.deepEqual(registry.events.map(event => event.eventId), [
    'dol-0.5.10.12:dance-studio:dancing-lesson',
    'dol-0.5.10.12:dance-studio:heel-lesson',
    'dol-0.5.10.12:dance-studio:yoga-class',
    'dol-0.5.10.12:soup-kitchen:maths-help',
    'dol-0.5.10.12:robin:hug-cuddle',
    'dol-0.5.10.12:market:stall-rent',
  ]);

  const worklist = load('data/story-node-worklist-0.5.10.12.json');
  const deferred = {
    'adapter-family-unapproved:random-selector': 0,
    'adapter-family-unapproved:pregnancy-ending-external-write': 0,
  };
  for (const node of worklist.nodes) for (const blocker of node.blockers || []) {
    if (Object.prototype.hasOwnProperty.call(deferred, blocker)) deferred[blocker] += 1;
  }
  assert.deepEqual(deferred, {
    'adapter-family-unapproved:random-selector': evidence.deferredFamilies['random-selector'],
    'adapter-family-unapproved:pregnancy-ending-external-write': evidence.deferredFamilies['pregnancy-ending-external-write'],
  });
  assert.equal(worklist.nodes.filter(node => node.riskLevel === 'unassessed')
    .every(node => node.blockers.includes('risk-classification-pending')), true);
});
