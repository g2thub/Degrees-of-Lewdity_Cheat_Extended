const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const adapter = require('../scripts/CE_StoryAdapter_LowRiskBulk.js');
const registry = require('../scripts/CE_StoryLowRiskBulkContracts.js');
const evidence = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/0.5.10.12/wave3-low-risk-bulk-contracts.json')));
const boot = JSON.parse(fs.readFileSync(path.join(ROOT, 'boot.json')));

test('low-risk bulk registry projects every approved contract as zero-write', () => {
  assert.equal(registry.contracts.length, evidence.contracts.length);
  assert.deepEqual(registry.contracts.map(row => row.eventId), evidence.contracts.map(row => row.eventId));
  assert.equal(registry.contracts.every(row => row.remedyContract.writes.length === 0), true);
  const target = { setup: {} };
  assert.equal(registry.register(target), true);
  assert.equal(target.setup.CEStoryLowRiskBulkContracts.length, evidence.contracts.length);
  assert.deepEqual(registry.contracts, evidence.contracts);
  assert.equal(registry.contracts.filter(row => row.sourceLinkEvidence).every(row => row.sourceLinkEvidence.count === 1), true);
  assert.ok(boot.scriptFileList.indexOf('scripts/CE_StoryLowRiskBulkContracts.js')
    < boot.scriptFileList.indexOf('scripts/CE_StoryAdapter_LowRiskBulk.js'));
});

test('low-risk bulk adapter only follows a unique visible native link', () => {
  const contract = registry.contracts[0];
  let followed = null;
  const plan = adapter.runtimePlan(contract, { followPassageLink: passage => { followed = passage; return true; } });
  assert.deepEqual(plan.writes, []);
  assert.equal(plan.onEntryDisplay(), true);
  assert.equal(followed, contract.storyStart);
  const unsafe = structuredClone(contract);
  unsafe.remedyContract.writes.push({ path: 'V.money' });
  assert.throws(() => adapter.runtimePlan(unsafe, { followPassageLink: () => true }), /no state writes/);
});
