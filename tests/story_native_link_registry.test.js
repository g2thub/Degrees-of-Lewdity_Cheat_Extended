const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const nativeLinks = require('../scripts/CE_StoryNativeLinkRegistry.js');
const wave3a = require('../scripts/CE_StoryWave3AContracts.js');
const lowRisk = require('../scripts/CE_StoryLowRiskBulkContracts.js');
const storyTab = require('../scripts/CE_StoryEventsTab.js');

const ROOT = path.resolve(__dirname, '..');
const ALL_CONTRACTS = [
  ...wave3a.contracts.map(contract => ({ ...contract, gameVersion: wave3a.gameVersion })),
  ...lowRisk.contracts.map(contract => ({ ...contract, gameVersion: lowRisk.gameVersion })),
];
const BASE_CONTRACT = lowRisk.contracts.find(contract => contract.sourceLinkEvidence);

function copyContract() {
  assert.ok(BASE_CONTRACT, 'fixture requires one contract with source-link evidence');
  return { ...structuredClone(BASE_CONTRACT), gameVersion: lowRisk.gameVersion };
}

function makeLink(target, options = {}) {
  const attributes = {
    'data-passage': target,
    ...(options.hiddenAttribute ? { hidden: '' } : {}),
    ...(options.ariaHidden ? { 'aria-hidden': 'true' } : {}),
  };
  return {
    hidden: options.hidden === true,
    clicks: 0,
    getAttribute(name) { return Object.hasOwn(attributes, name) ? attributes[name] : null; },
    click() { this.clicks += 1; },
  };
}

function browserRoot(contract, options = {}) {
  const probes = { begins: 0, plan: null };
  const links = options.links || [];
  const setup = {};
  if (options.runtime !== false) {
    setup.CEStoryRuntime = {
      begin(plan) {
        probes.begins += 1;
        probes.plan = plan;
        return { ok: true, token: 'native-link-test' };
      },
    };
  }
  const available = new Set(options.availablePassages || [contract.entryPassage, contract.storyStart]);
  const version = Object.prototype.hasOwnProperty.call(options, 'version')
    ? options.version
    : nativeLinks.GAME_VERSION;
  return {
    root: {
      StartConfig: { version },
      State: { passage: options.currentPassage || contract.entryPassage, variables: {} },
      Story: { has: passage => available.has(passage) },
      setup,
      document: {
        querySelectorAll(selector) {
          assert.equal(selector, '#passages .passage:last-child a[data-passage]');
          return links;
        },
      },
    },
    probes,
  };
}

test('normalizeContract accepts fingerprint-only evidence and rejects malformed structured evidence or unsafe writes', () => {
  const normalized = nativeLinks.normalizeContract(copyContract());
  assert.equal(normalized.gameVersion, nativeLinks.GAME_VERSION);
  assert.equal(normalized.verificationProfile, 'native-link');
  assert.equal(normalized.evidenceMode, 'structured-link');
  assert.equal(Object.isFrozen(normalized), true);

  for (const evidence of [null, undefined]) {
    const contract = copyContract();
    if (evidence === undefined) delete contract.sourceLinkEvidence;
    else contract.sourceLinkEvidence = evidence;
    const fingerprintOnly = nativeLinks.normalizeContract(contract);
    assert.deepEqual(fingerprintOnly.sourceFingerprints, contract.sourceFingerprints);
    assert.equal(fingerprintOnly.evidenceMode, 'fingerprint-pair');
  }

  const cases = [
    ['empty structured evidence', contract => { contract.sourceLinkEvidence = {}; }, /source-link evidence is incomplete/],
    ['missing host', contract => { contract.sourceLinkEvidence.hostRef = ''; }, /source-link evidence is incomplete/],
    ['invalid source hash', contract => { contract.sourceLinkEvidence.sourceSha256 = 'bad'; }, /source-link evidence is incomplete/],
    ['invalid target hash', contract => { contract.sourceLinkEvidence.targetSha256 = 'bad'; }, /source-link evidence is incomplete/],
    ['non-unique source link', contract => { contract.sourceLinkEvidence.count = 2; }, /source-link evidence is incomplete/],
    ['wrong source target', contract => { contract.sourceLinkEvidence.target = 'Other Passage'; }, /source-link evidence is incomplete/],
    ['incomplete fingerprint pair', contract => { contract.sourceFingerprints.pop(); }, /requires SHA-256 sourceFingerprints/],
    ['missing catalog provenance', contract => { delete contract.gameVersion; }, /unsupported native-link game version/],
    ['null catalog provenance', contract => { contract.gameVersion = null; }, /unsupported native-link game version/],
    ['wrong catalog provenance', contract => { contract.gameVersion = '0.5.10.13'; }, /unsupported native-link game version/],
    ['verified promotion', contract => { contract.promotion.verified = true; }, /cannot claim verified/],
    ['state write', contract => { contract.remedyContract.writes.push({ path: 'V.money', value: 1 }); }, /permits state writes/],
  ];

  for (const [name, mutate, expected] of cases) {
    const contract = copyContract();
    mutate(contract);
    assert.throws(() => nativeLinks.normalizeContract(contract), expected, name);
  }
});

test('combined facade registers all 105 fingerprint-backed contracts without duplicates', () => {
  assert.equal(ALL_CONTRACTS.length, 105);
  const eventIds = ALL_CONTRACTS.map(contract => contract.eventId);
  const facade = nativeLinks.createBrowserFacade({ setup: {} }, ALL_CONTRACTS);

  assert.equal(new Set(eventIds).size, 105);
  assert.deepEqual(facade.eventIds(), eventIds);
  assert.deepEqual(facade.rejectedEventIds(), []);
  assert.deepEqual(facade.errors(), []);
  const modes = facade.contracts().reduce((counts, contract) => {
    counts[contract.evidenceMode] = (counts[contract.evidenceMode] || 0) + 1;
    return counts;
  }, {});
  assert.deepEqual(modes, { 'fingerprint-pair': 70, 'structured-link': 35 });
});

test('event adapter exposes inspect and launch through adapterFor with a zero-write runtime plan', () => {
  const contract = copyContract();
  const visible = makeLink(contract.storyStart);
  const hidden = makeLink(contract.storyStart, { hidden: true });
  const { root, probes } = browserRoot(contract, { links: [visible, hidden, makeLink('Other Passage')] });
  const facade = nativeLinks.createBrowserFacade(root, [contract]);
  const adapter = facade.adapterFor(contract.eventId);

  assert.equal(typeof adapter.inspect, 'function');
  assert.equal(typeof adapter.launch, 'function');
  const inspected = adapter.inspect();
  assert.equal(inspected.ok, true);
  assert.deepEqual(inspected.diagnostics, []);
  assert.deepEqual(inspected.writes, []);
  assert.deepEqual(inspected.allowedPaths, []);
  assert.equal(inspected.evidenceMode, 'structured-link');
  assert.equal(facade.inspect(contract.eventId).ok, true);

  assert.deepEqual(facade.launch(contract.eventId), { ok: true, token: 'native-link-test' });
  assert.equal(probes.begins, 1);
  assert.deepEqual(probes.plan.writes, []);
  assert.deepEqual(probes.plan.allowedPaths, []);
  assert.equal(probes.plan.evidenceMode, 'structured-link');
  assert.equal(probes.plan.onEntryDisplay(), true);
  assert.equal(visible.clicks, 1);
  assert.equal(hidden.clicks, 0);
  assert.equal(probes.plan.verify({ passage: contract.storyStart }), true);
  assert.equal(probes.plan.verify({ passage: 'Other Passage' }), false);
});

test('event adapter fails closed unless exactly one visible target link exists', () => {
  const contract = copyContract();
  for (const count of [0, 2]) {
    const links = Array.from({ length: count }, () => makeLink(contract.storyStart));
    const { root, probes } = browserRoot(contract, { links });
    const adapter = nativeLinks.createBrowserFacade(root, [contract]).adapterFor(contract.eventId);
    const inspected = adapter.inspect();
    assert.equal(inspected.ok, false, `count=${count}`);
    assert.deepEqual(inspected.diagnostics.at(-1), {
      code: 'native-link-not-unique', expected: 1, actual: count,
    });
    assert.equal(adapter.launch().reason, 'conditions-unresolved');
    assert.equal(probes.begins, 0);
  }
});

test('event adapter accepts supported forward host revisions', () => {
  const contract = copyContract();
  for (const version of ['0.5.10.13', '0.5.10.99', ' V0.5.10.13 ']) {
    const visible = makeLink(contract.storyStart);
    const { root, probes } = browserRoot(contract, { version, links: [visible] });
    const adapter = nativeLinks.createBrowserFacade(root, [contract]).adapterFor(contract.eventId);
    assert.equal(adapter.inspect().ok, true, version);
    assert.equal(adapter.launch().ok, true, version);
    assert.equal(probes.begins, 1, version);
  }
});

test('registry envelopes require exact provenance and inject it only into versionless generated rows', () => {
  const projected = nativeLinks.contractsFromRegistry(wave3a, 'wave3a');
  assert.equal(projected.length, wave3a.contracts.length);
  assert.equal(projected.every(contract => contract.gameVersion === nativeLinks.GAME_VERSION), true);

  const facade = nativeLinks.createBrowserFacadeFromRegistries({ setup: {} }, [
    { registryId: 'wave3a', registry: wave3a },
    { registryId: 'low-risk-bulk', registry: lowRisk },
  ]);
  assert.equal(facade.eventIds().length, 105);
  assert.deepEqual(facade.errors(), []);

  const target = {
    setup: {
      CEStoryWave3AContractRegistry: wave3a,
      CEStoryLowRiskBulkContractRegistry: lowRisk,
    },
  };
  assert.equal(nativeLinks.register(target), true);
  assert.equal(target.setup.CEStoryNativeLinkRegistry.eventIds().length, 105);
  assert.deepEqual(target.setup.CEStoryNativeLinkRegistry.errors(), []);

  for (const [name, registry] of [
    ['missing envelope version', { contracts: [] }],
    ['null envelope version', { gameVersion: null, contracts: [] }],
    ['wrong envelope version', { gameVersion: '0.5.10.13', contracts: [] }],
    ['missing contracts', { gameVersion: nativeLinks.GAME_VERSION }],
  ]) {
    assert.throws(() => nativeLinks.contractsFromRegistry(registry, name), /registry (game version|requires contracts)/, name);
  }

  const rejected = nativeLinks.createBrowserFacadeFromRegistries({ setup: {} }, [{
    registryId: 'wrong-source',
    registry: { gameVersion: '0.5.10.13', contracts: [copyContract()] },
  }]);
  assert.deepEqual(rejected.eventIds(), []);
  assert.equal(rejected.errors().length, 1);
  assert.equal(rejected.errors()[0].code, 'invalid-native-link-registry');
});

test('event adapter fails closed for unsupported version, missing passage, or missing runtime', () => {
  const contract = copyContract();
  const cases = [
    ['old version', { version: '0.5.10.11' }, 'game-version-mismatch', 'game-version-too-old'],
    ['outside range', { version: '0.5.11.0' }, 'game-version-mismatch', 'game-version-outside-supported-range'],
    ['invalid version', { version: 'other' }, 'game-version-mismatch', 'game-version-invalid'],
    ['missing version', { version: null }, 'game-version-mismatch', 'game-version-unavailable'],
    ['missing entry', { availablePassages: [contract.storyStart] }, 'entry-passage-unavailable'],
    ['missing target', { availablePassages: [contract.entryPassage] }, 'story-start-unavailable'],
    ['missing runtime', { runtime: false }, 'runtime-adapter-unavailable'],
  ];

  for (const [name, options, code, reason] of cases) {
    const { root, probes } = browserRoot(contract, { links: [makeLink(contract.storyStart)], ...options });
    const adapter = nativeLinks.createBrowserFacade(root, [contract]).adapterFor(contract.eventId);
    const inspected = adapter.inspect();
    assert.equal(inspected.ok, false, name);
    assert.equal(inspected.diagnostics.some(diagnostic => diagnostic.code === code), true, name);
    if (reason) {
      assert.equal(inspected.diagnostics.find(diagnostic => diagnostic.code === code).reason, reason, name);
    }
    assert.equal(adapter.launch().reason, 'conditions-unresolved', name);
    assert.equal(probes.begins, 0, name);
  }
});

test('boot loads native-link contracts before the registry and the registry before StoryEventsTab', () => {
  const boot = JSON.parse(fs.readFileSync(path.join(ROOT, 'boot.json'), 'utf8'));
  const index = file => boot.scriptFileList.indexOf(file);
  const registryFile = 'scripts/CE_StoryNativeLinkRegistry.js';

  assert.ok(index('scripts/CE_StoryWave3AContracts.js') < index(registryFile));
  assert.ok(index('scripts/CE_StoryLowRiskBulkContracts.js') < index(registryFile));
  assert.ok(index(registryFile) < index('scripts/CE_StoryEventsTab.js'));
});

test('StoryEventsTab falls back to the registry event-level inspect and launch adapter', () => {
  const definition = storyTab.EVENT_DEFINITIONS.find(event => event.adaptationStatus === 'verified');
  assert.ok(definition);
  const probes = { inspected: 0, launched: 0, requested: [] };
  const eventAdapter = {
    inspect() {
      probes.inspected += 1;
      return { ok: true, diagnostics: [], writes: [] };
    },
    launch() {
      probes.launched += 1;
      return { ok: true, source: 'native-link-registry' };
    },
  };
  const root = {
    StartConfig: { version: definition.gameVersion },
    State: { variables: {} },
    setup: {
      CEStoryNativeLinkRegistry: {
        adapterFor(eventId) {
          probes.requested.push(eventId);
          return eventId === definition.eventId ? eventAdapter : null;
        },
      },
    },
  };
  assert.equal(root.setup[definition.adapterKey], undefined);

  const facade = storyTab.createBrowserFacade(root);
  const listed = facade.list().find(item => item.definition.eventId === definition.eventId);
  assert.equal(listed.canLaunch, true);
  assert.deepEqual(facade.launch(definition.eventId), { ok: true, source: 'native-link-registry' });
  assert.equal(probes.inspected, 2);
  assert.equal(probes.launched, 1);
  assert.equal(probes.requested.filter(eventId => eventId === definition.eventId).length, 3);
});
