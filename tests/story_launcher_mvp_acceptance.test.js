const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const load = file => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));

const PROFILE_PATH = 'data/story/0.5.10.12/mvp-release-profile.json';
const EXPECTED_IDS = [
  'dol-0.5.10.12:dance-studio:dancing-lesson',
  'dol-0.5.10.12:dance-studio:heel-lesson',
  'dol-0.5.10.12:dance-studio:yoga-class',
  'dol-0.5.10.12:soup-kitchen:maths-help',
  'dol-0.5.10.12:market:stall-rent',
];
const EXPECTED_ID_SET = new Set(EXPECTED_IDS);
const REQUIRED_CONTRACT_CHECKS = new Set([
  'planner-contract',
  'transaction-compensation',
  'source-start-contract',
]);

test('MVP profile freezes exactly five verified R1 launch IDs', () => {
  const profile = load(PROFILE_PATH);
  assert.equal(profile.schemaVersion, 1);
  assert.equal(profile.profileId, 'story-launcher-mvp-5');
  assert.equal(profile.gameVersion, '0.5.10.12');
  assert.equal(profile.ceVersion, load('boot.json').version);
  assert.equal(profile.recoveryPolicy, 'history-first');
  assert.equal(profile.e2ePolicy, 'cancelled-by-product-decision');
  assert.equal(profile.enabledNodeCount, EXPECTED_IDS.length);
  assert.deepEqual(profile.enabledEventIds, EXPECTED_IDS);
  assert.equal(profile.riskPolicy.maximumEnabledRisk, 'R1');
  assert.deepEqual(profile.riskPolicy.confirmationRequired, ['R2', 'R3']);
  assert.equal(profile.scope.longTermSeries, 99);
  assert.equal(profile.scope.longTermNodes, 453);
  assert.equal(profile.scope.bulkContractsEnabled, false);
});

test('MVP profile, 0.5.13.8 release profile, formal catalog and worklist keep legacy 5 verified R1 IDs as L2 without promoting bulk rows', () => {
  const profile = load(PROFILE_PATH);
  const releaseProfile = load('data/story/0.5.13.8/release-profile.json');
  const registry = load('story-events.json');
  const catalog = require('../scripts/CE_StoryCatalog.js');
  const worklist = load('data/story-node-worklist-0.5.10.12.json');
  const byId = new Map(registry.events.map(event => [event.eventId, event]));
  const workById = new Map(worklist.nodes.map(node => [node.eventId, node]));
  const enabledIds = new Set(catalog.enabledEvents().map(event => event.eventId));

  assert.equal(registry.schemaVersion, 2);
  assert.equal(registry.gameVersion, releaseProfile.gameVersion);
  assert.deepEqual(releaseProfile.mvpFiveEventIds, EXPECTED_IDS);
  assert.equal(catalog.enabledEvents().length, registry.events.length);
  assert.deepEqual(
    new Set(registry.events.filter(event => event.adaptationStatus === 'verified').map(event => event.eventId)),
    EXPECTED_ID_SET,
  );
  for (const eventId of EXPECTED_IDS) {
    const event = byId.get(eventId);
    const node = workById.get(eventId);
    assert.ok(event, `missing formal event: ${eventId}`);
    assert.ok(node, `missing worklist node: ${eventId}`);
    assert.equal(enabledIds.has(eventId), true);
    assert.equal(event.playabilityTier, 'L2');
    assert.equal(event.gameVersion, profile.gameVersion);
    assert.equal(event.riskLevel, 'R1');
    assert.equal(event.adaptationStatus, 'verified');
    assert.equal(node.adaptationStatus, 'verified');
    assert.equal(node.verified, true);
  }

  const bulkFiles = [
    'data/story/0.5.10.12/wave3a-contracts.json',
    'data/story/0.5.10.12/wave3-low-risk-bulk-contracts.json',
  ];
  for (const file of bulkFiles) {
    const ledger = load(file);
    assert.equal(ledger.contracts.some(contract => EXPECTED_ID_SET.has(contract.eventId)), false,
      `${file} must not redefine an MVP event`);
    assert.equal(ledger.contracts.every(contract => contract.promotion?.verified === false), true,
      `${file} contains a falsely verified bulk contract`);
  }
});

test('MVP node contracts and boot adapters cover exactly the enabled IDs', () => {
  const profile = load(PROFILE_PATH);
  const evidence = load('data/story-delivery-evidence-0.5.10.12.json');
  const boot = load('boot.json');
  const contracts = new Map(evidence.nodeContracts.map(contract => [contract.eventId, contract]));
  const requiredAdapters = [
    'scripts/CE_StoryAdapter_B1_DancingLesson.js',
    'scripts/CE_StoryAdapter_D1_HeelLesson.js',
    'scripts/CE_StoryAdapter_B2_YogaClass.js',
    'scripts/CE_StoryAdapter_C1_SoupKitchenMaths.js',
    'scripts/CE_StoryAdapter_D2_StallRent.js',
  ];
  assert.equal(new Set(profile.enabledEventIds).size, profile.enabledNodeCount);
  for (const file of requiredAdapters) assert.equal(boot.scriptFileList.includes(file), true, file);
  assert.equal(boot.scriptFileList.includes('scripts/CE_StoryNativeLinkRegistry.js'), false);
  for (const eventId of EXPECTED_IDS) {
    const contract = contracts.get(eventId);
    assert.ok(contract, `missing node contract evidence: ${eventId}`);
    assert.equal(contract.passed, true);
    assert.deepEqual(
      new Set(contract.checks.filter(check => check.passed === true).map(check => check.id)),
      REQUIRED_CONTRACT_CHECKS,
    );
    assert.deepEqual(contract.fixtures, ['new', 'early', 'mid', 'late']);
  }
  assert.equal(evidence.nodeE2E.length, 0);
});
