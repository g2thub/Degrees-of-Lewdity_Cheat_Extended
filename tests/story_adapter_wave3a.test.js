const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const adapterApi = require('../scripts/CE_StoryAdapter_Wave3A.js');
const contractRegistry = require('../scripts/CE_StoryWave3AContracts.js');
const evidence = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/0.5.10.12/wave3a-contracts.json')));
const worklist = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story-node-worklist-0.5.10.12.json')));
const boot = JSON.parse(fs.readFileSync(path.join(ROOT, 'boot.json')));
const wave3aCandidates = worklist.nodes.filter(node => node.adaptationStatus === 'candidate'
  && ['R0', 'R1'].includes(node.riskLevel));

test('Wave 3A artifact is fully partitioned without false verification', () => {
  assert.equal(evidence.summary.candidates, evidence.contracts.length + evidence.held.length);
  assert.equal(evidence.contracts.length, 53);
  assert.equal(evidence.held.length, evidence.summary.candidates - evidence.contracts.length);
  const worklistIds = new Set(worklist.nodes.map(node => node.eventId));
  assert.equal([...evidence.contracts, ...evidence.held].every(row => worklistIds.has(row.eventId)), true);
  assert.equal(evidence.contracts.every(row => row.promotion.verified === false), true);
  assert.equal(evidence.contracts.every(row => row.remedyContract.writes.length === 0), true);
});

test('generic Wave 3A adapter creates no-write runtime plans for every ready contract', () => {
  assert.equal(contractRegistry.contracts.length, evidence.contracts.length);
  assert.deepEqual(contractRegistry.contracts.map(row => row.eventId), evidence.contracts.map(row => row.eventId));
  for (const contract of evidence.contracts) {
    let followed = null;
    const plan = adapterApi.runtimePlan(contract, { followPassageLink: passage => { followed = passage; return true; } });
    assert.equal(plan.eventId, contract.eventId);
    assert.deepEqual(plan.allowedPaths, []);
    assert.deepEqual(plan.triggerAllowedPaths, []);
    assert.deepEqual(plan.writes, []);
    assert.equal(plan.onEntryDisplay(), true);
    assert.equal(followed, contract.storyStart);
    assert.equal(plan.verify({ passage: contract.storyStart }), true);
  }
});

test('boot loads the Wave 3A registry before its generic adapter', () => {
  assert.ok(boot.scriptFileList.indexOf('scripts/CE_StoryWave3AContracts.js')
    < boot.scriptFileList.indexOf('scripts/CE_StoryAdapter_Wave3A.js'));
  const target = { setup: {} };
  assert.equal(contractRegistry.register(target), true);
  assert.equal(target.setup.CEStoryWave3AContracts.length, 53);
  assert.equal(target.setup.CEStoryWave3AContractRegistry, contractRegistry);
  const facade = adapterApi.createBrowserFacade({ setup: {} }, target.setup.CEStoryWave3AContracts);
  assert.equal(facade.eventIds().length, 53);
  assert.equal(facade.inspect(evidence.contracts[0].eventId).storyStart, evidence.contracts[0].storyStart);
});

test('generic Wave 3A launch delegates to runtime and rejects unsafe contracts', () => {
  const contract = evidence.contracts[0];
  let received = null;
  const result = adapterApi.launch(contract, {
    adapter: { followPassageLink: () => true },
    runtime: { begin: plan => { received = plan; return { ok: true, token: 7 }; } },
  });
  assert.deepEqual(result, { ok: true, token: 7 });
  assert.equal(received.eventId, contract.eventId);

  const unsafe = structuredClone(contract);
  unsafe.remedyContract.writes.push({ path: 'V.money', value: 1 });
  assert.equal(adapterApi.launch(unsafe, {
    adapter: { followPassageLink: () => true }, runtime: { begin: () => assert.fail('must not begin') },
  }).reason, 'invalid-wave3a-contract');
});

test('browser adapter requires exactly one native story-start link', () => {
  let clicks = 0;
  const link = { getAttribute: key => key === 'data-passage' ? 'Target' : null, click: () => { clicks += 1; } };
  const browser = adapterApi.browserAdapter({ document: { querySelectorAll: () => [link] } });
  assert.equal(browser.followPassageLink('Target'), true);
  assert.equal(clicks, 1);
  assert.throws(() => browser.followPassageLink('Other'), /found 0/);
});
