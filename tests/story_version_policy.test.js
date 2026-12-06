const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const policy = require('../scripts/CE_StoryVersionPolicy.js');

test('version policy publishes a disabled host-version gate', () => {
  assert.equal(policy.BASELINE_VERSION, '0.5.10.12');
  assert.deepEqual(policy.SUPPORTED_RANGE, {
    enforced: false,
    minInclusive: null,
    maxExclusive: null,
    label: 'host version ignored',
  });
  assert.equal(Object.isFrozen(policy.SUPPORTED_RANGE), true);
  for (const name of [
    'parseGameVersion',
    'compareGameVersions',
    'validateCatalogVersion',
    'assessHostVersion',
    'isHostVersionSupported',
  ]) {
    assert.equal(typeof policy[name], 'function', name);
  }
});

test('boot loads the shared policy before every Story version gate', () => {
  const boot = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'boot.json'), 'utf8'));
  const policyFile = 'scripts/CE_StoryVersionPolicy.js';
  const policyIndex = boot.scriptFileList.indexOf(policyFile);
  assert.notEqual(policyIndex, -1);
  for (const consumer of [
    'scripts/CE_StoryRuntime.js',
    'scripts/CE_StoryRecipeRunner.js',
    'scripts/CE_StoryEventsTab.js',
  ]) {
    assert.ok(policyIndex < boot.scriptFileList.indexOf(consumer), consumer);
  }
});

test('parseGameVersion accepts canonical four-part versions with trim and v prefixes', () => {
  const cases = [
    ['0.5.10.12', '0.5.10.12', [0, 5, 10, 12]],
    [' 0.5.10.13 ', '0.5.10.13', [0, 5, 10, 13]],
    ['v0.5.10.99', '0.5.10.99', [0, 5, 10, 99]],
    [' V0.5.10.14 ', '0.5.10.14', [0, 5, 10, 14]],
  ];

  for (const [raw, normalized, parts] of cases) {
    const parsed = policy.parseGameVersion(raw);
    assert.ok(parsed, raw);
    assert.equal(Object.isFrozen(parsed), true, raw);
    assert.equal(parsed.raw, raw.trim(), raw);
    assert.equal(parsed.normalized, normalized, raw);
    assert.deepEqual(parsed.parts, parts, raw);
  }
});

test('parseGameVersion rejects missing, malformed, partial, extended, and suffixed versions', () => {
  const invalid = [
    undefined,
    null,
    '',
    '   ',
    '0.5.10',
    '0.5.10.12.1',
    '0.5.10.13-beta',
    '0.5.10.x',
    'version 0.5.10.13',
    {},
    [],
    0.51013,
  ];
  for (const value of invalid) assert.equal(policy.parseGameVersion(value), null, String(value));
});

test('compareGameVersions orders all four numeric components and rejects invalid input', () => {
  assert.equal(policy.compareGameVersions('0.5.10.11', '0.5.10.12'), -1);
  assert.equal(policy.compareGameVersions('0.5.10.12', 'V0.5.10.12'), 0);
  assert.equal(policy.compareGameVersions('0.5.10.99', '0.5.11.0'), -1);
  assert.equal(policy.compareGameVersions('0.6.0.0', '0.5.11.0'), 1);
  assert.throws(() => policy.compareGameVersions('0.5.10', '0.5.10.12'), TypeError);
  assert.throws(() => policy.compareGameVersions('0.5.10.12', undefined), TypeError);
});

test('catalog provenance remains exact even though host versions are ignored', () => {
  assert.equal(policy.validateCatalogVersion('0.5.10.12'), true);
  for (const value of [
    '0.5.10.11',
    '0.5.10.13',
    'v0.5.10.12',
    ' 0.5.10.12 ',
    null,
    undefined,
  ]) {
    assert.equal(policy.validateCatalogVersion(value), false, String(value));
  }

  const assessed = policy.assessHostVersion('0.5.10.13', '0.5.10.13');
  assert.deepEqual({
    supported: assessed.supported,
    status: assessed.status,
    code: assessed.code,
  }, {
    supported: false,
    status: 'unsupported-catalog',
    code: 'unsupported-catalog-version',
  });
  assert.equal(policy.isHostVersionSupported('0.5.10.13', '0.5.10.13'), false);
});

test('host compatibility never blocks a valid baseline catalog', () => {
  const cases = [
    ['0.5.10.12', true, 'exact', null],
    ['0.5.10.13', true, 'ignored', null],
    ['0.5.10.11', true, 'ignored', null],
    ['0.5.11.0', true, 'ignored', null],
    ['1.0.0.0', true, 'ignored', null],
    ['0.5.10', true, 'ignored', null],
    ['0.5.10.13-beta', true, 'ignored', null],
    ['not-a-version', true, 'ignored', null],
    ['', true, 'ignored', null],
    [null, true, 'ignored', null],
    [undefined, true, 'ignored', null],
  ];

  for (const [version, supported, status, code] of cases) {
    const assessed = policy.assessHostVersion(version);
    assert.equal(Object.isFrozen(assessed), true, String(version));
    assert.equal(assessed.supported, supported, String(version));
    assert.equal(assessed.status, status, String(version));
    assert.equal(assessed.code, code, String(version));
    assert.equal(assessed.expected, policy.BASELINE_VERSION, String(version));
    assert.equal(assessed.actual, version == null ? null : String(version), String(version));
    assert.strictEqual(assessed.range, policy.SUPPORTED_RANGE, String(version));
    assert.equal(policy.isHostVersionSupported(version), supported, String(version));
  }
});

test('Slice 5 (#58): assessHostCapabilities checks active v2 core runtime modules instead of retired CEStoryDirectEntry', () => {
  const baseHost = {
    Story: { has: () => true, get: () => ({ text: '' }) },
    Engine: { play() {} },
    State: { variables: { eventPoolOverride: null }, temporary: {} },
    Wikifier: function Wikifier() {},
    document: {},
    CE_TabManager: { register() {} },
    setup: {
      CEStoryVersionPolicy: policy,
      CEStoryRecipeSchema: {},
      CEStoryCatalog: { EVENTS: [] },
      CEStoryRuntime: {},
      CEStorySandbox: {},
      CEStoryPoolPin: {},
      CEStoryWidgetTrigger: {},
      CEStoryChastityOverride: {},
      CEStoryRecipeRunner: {},
      CEStoryEvents: {},
    },
  };

  const full = policy.assessHostCapabilities(baseHost);
  assert.equal(full.facadeReady, true);
  assert.deepEqual(full.facadeMissing, []);
  assert.equal(Object.hasOwn(full.capabilities.facade, 'directEntry'), false);

  for (const [setupKey, label] of [
    ['CEStorySandbox', 'setup.CEStorySandbox'],
    ['CEStoryPoolPin', 'setup.CEStoryPoolPin'],
    ['CEStoryWidgetTrigger', 'setup.CEStoryWidgetTrigger'],
    ['CEStoryChastityOverride', 'setup.CEStoryChastityOverride'],
    ['CEStoryRecipeRunner', 'setup.CEStoryRecipeRunner'],
    ['CEStoryEvents', 'setup.CEStoryEvents'],
  ]) {
    const partial = { ...baseHost, setup: { ...baseHost.setup } };
    delete partial.setup[setupKey];
    const assessed = policy.assessHostCapabilities(partial);
    assert.equal(assessed.facadeReady, false, `${setupKey} missing must mark facadeReady=false`);
    assert.equal(assessed.facadeMissing.includes(label), true, `expected ${label} in facadeMissing`);
    assert.equal(assessed.facadeMissing.includes('setup.CEStoryDirectEntry'), false);
  }
});
