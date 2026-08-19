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
    }, { R0: 0, R1: 0, R2: 0, R3: 0 });

  assert.equal(series.series.length, evidence.denominator.series);
  assert.equal(worklist.nodes.length, evidence.denominator.nodes);
  assert.deepEqual(statuses, evidence.denominator.statuses);
  assert.deepEqual(candidateRisks, evidence.candidateRiskBuckets);
  assert.equal(evidence.status, 'wave3-admission-complete');
  assert.equal(evidence.e2ePolicy.status, 'cancelled-by-product-decision');
  assert.equal(evidence.e2ePolicy.usedForReadiness, false);
  assert.equal(worklist.nodes.some(node => node.adaptationStatus === 'condition-planned'), false);
  assert.equal(worklist.nodes.filter(node => node.adaptationStatus === 'source-adapted')
    .every(node => node.verified === false), true);
  assert.equal(worklist.nodes.filter(node => node.adaptationStatus === 'verified')
    .every(node => node.verified === true), true);
  assert.equal(worklist.nodes.filter(node => node.adaptationStatus === 'candidate')
    .every(node => ['R0', 'R1', 'R2', 'R3'].includes(node.riskLevel)), true);
  assert.deepEqual(evidence.wave3BClassification.distribution,
    { R0: 0, R1: 21, R2: 46, R3: 9 });
  assert.equal(evidence.wave3BClassification.status, 'complete');
  assert.equal(evidence.wave3BClassification.promotionEffect.includes('does not change'), true);
  assert.deepEqual(evidence.wave3Execution, {
    status: 'source-link-integration-complete',
    threeA: { candidates: 114, integrationReady: 105, held: 9, verified: 5 },
    threeC: { candidates: 198, contractWorkAdmitted: 24, hardHold: 174 },
    threeD: { candidates: 131, contractWorkAdmitted: 0, hardHold: 131 },
    promotionEffect: '105 low-risk no-write native-link contracts are source-adapted; 22 admitted R2 unique-link contracts are source-adapted and unverified; two ambiguous R2 links remain candidate; five R1 nodes are verified by the runtime matrix',
  });
});

test('Wave 3 readiness keeps manifest, formal catalog, and deferred-family boundaries coherent', () => {
  const boot = load('boot.json');
  const registry = load('story-events.json');
  const evidence = load('data/story/0.5.10.12/wave3-readiness-evidence.json');
  const wave3a = load('data/story/0.5.10.12/wave3a-contracts.json');
  const lowRiskBulk = load('data/story/0.5.10.12/wave3-low-risk-bulk-contracts.json');
  const wave3cd = load('data/story/0.5.10.12/wave3cd-admission.json');
  const storyScripts = boot.scriptFileList.filter(file => file.includes('CE_Story'));
  assert.equal(storyScripts.length > 0, true);
  assert.equal(storyScripts.every(file => fs.existsSync(path.join(ROOT, file))), true);
  assert.equal(wave3a.summary.integrationReady, 53);
  assert.equal(wave3a.summary.held, 61);
  assert.equal(lowRiskBulk.summary.integrationReady, 52);
  assert.equal(lowRiskBulk.summary.held, 9);
  assert.equal(wave3a.contracts.every(row => row.promotion.verified === false), true);
  assert.deepEqual(wave3cd.summary.byDisposition, { 'contract-work-admitted': 24, 'hard-hold': 305 });
  assert.equal(wave3cd.decisions.every(row => row.promotionAllowed === false), true);
  assert.equal(boot.scriptFileList.indexOf('scripts/CE_StoryWave3AContracts.js')
    < boot.scriptFileList.indexOf('scripts/CE_StoryAdapter_Wave3A.js'), true);
  assert.equal(boot.scriptFileList.indexOf('scripts/CE_StoryLowRiskBulkContracts.js')
    < boot.scriptFileList.indexOf('scripts/CE_StoryAdapter_LowRiskBulk.js'), true);
  assert.equal(registry.events.length, evidence.formalCatalog.events);
  assert.equal(registry.events.filter(event => event.adaptationStatus === 'verified').length, 5);
  assert.equal(registry.events.filter(event => event.adaptationStatus === 'source-adapted').length, 1);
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
  assert.equal(worklist.nodes.some(node => node.riskLevel === 'unassessed'), false);
  assert.equal(worklist.nodes.some(node => node.blockers.includes('risk-classification-pending')), false);
});
