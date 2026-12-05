const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const tab = require('../scripts/CE_StoryEventsTab.js');
const b1 = require('../scripts/CE_StoryAdapter_B1_DancingLesson.js');
const d1 = require('../scripts/CE_StoryAdapter_D1_HeelLesson.js');
const b2 = require('../scripts/CE_StoryAdapter_B2_YogaClass.js');
const c1 = require('../scripts/CE_StoryAdapter_C1_SoupKitchenMaths.js');

const GAME_VERSION = '0.5.10.12';

function dependencies(plan, calls = []) {
  const adapter = {
    inspect() { calls.push('inspect'); return plan; },
    launch() { calls.push('launch'); return { ok: true, token: 1 }; },
  };
  return {
    gameVersion: GAME_VERSION,
    adapters: {
      CEStoryC2RobinHugCuddle: adapter,
      ...Object.fromEntries(tab.EVENT_DEFINITIONS.map(event => [event.adapterKey, adapter])),
    },
  };
}

test('B1, D1, B2 and C1 registry metadata match their adapters and shipped JSON registry', () => {
  const definition = tab.EVENT_DEFINITIONS.find(event => event.eventId === b1.EVENT_ID);
  const heel = tab.EVENT_DEFINITIONS.find(event => event.eventId === d1.EVENT_ID);
  const yoga = tab.EVENT_DEFINITIONS.find(event => event.eventId === b2.EVENT_ID);
  const maths = tab.EVENT_DEFINITIONS.find(event => event.eventId === c1.EVENT_ID);
  const registry = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'story-events.json'), 'utf8'));
  assert.equal(tab.EVENT_DEFINITIONS.length, registry.events.length);
  assert.equal(definition.eventId, b1.EVENT_ID);
  assert.equal(definition.gameVersion, b1.GAME_VERSION);
  assert.equal(definition.entryPassage, b1.ENTRY_PASSAGE);
  assert.equal(definition.storyStart, b1.STORY_START);
  assert.equal(definition.riskLevel, 'R1');
  assert.equal(heel.gameVersion, d1.GAME_VERSION);
  assert.equal(heel.entryPassage, d1.ENTRY_PASSAGE);
  assert.equal(heel.storyStart, d1.STORY_START);
  assert.equal(heel.adapterKey, 'CEStoryD1HeelLesson');
  assert.equal(heel.adaptationStatus, 'verified');
  assert.equal(yoga.gameVersion, b2.GAME_VERSION);
  assert.equal(yoga.entryPassage, b2.ENTRY_PASSAGE);
  assert.equal(yoga.storyStart, b2.STORY_START);
  assert.equal(yoga.adapterKey, 'CEStoryB2YogaClass');
  assert.equal(yoga.adaptationStatus, 'verified');
  assert.equal(maths.gameVersion, c1.GAME_VERSION);
  assert.equal(maths.entryPassage, c1.ENTRY_PASSAGE);
  assert.equal(maths.storyStart, c1.STORY_START);
  assert.equal(maths.adapterKey, 'CEStoryC1SoupKitchenMaths');
  assert.equal(maths.adaptationStatus, 'verified');
  assert.deepEqual(registry.events, tab.EVENT_DEFINITIONS);
});

test('unmet events remain listed with diagnostics and cannot launch', () => {
  const calls = [];
  const value = dependencies({
    ok: false,
    diagnostics: [{ requirementId: 'exposure', code: 'clothing-adapter-required' }],
  }, calls);
  const listed = tab.inspectEvent(tab.EVENT_DEFINITIONS[0], value);
  assert.equal(listed.canLaunch, false);
  assert.equal(listed.diagnostics[0].code, 'clothing-adapter-required');
  assert.equal(tab.launchEvent(listed.definition.eventId, value).reason, 'conditions-unresolved');
  assert.deepEqual(calls, ['inspect', 'inspect']);
});

const LEGACY_SOURCE_ADAPTED_V1 = {
  eventId: 'dol-0.5.10.12:robin:hug-cuddle',
  seriesId: 'dol-0.5.10.12:robin',
  title: 'Robin Hug Cuddle',
  gameVersion: GAME_VERSION,
  entryPassage: 'Robin Room',
  storyStart: 'Robin Hug Cuddle',
  riskLevel: 'R1',
  adaptationStatus: 'source-adapted',
  adapterKey: 'CEStoryC2RobinHugCuddle',
  directEntry: true,
  requirements: [],
};

test('source-adapted event remains disabled until real-host verification', () => {
  const calls = [];
  const value = dependencies({ ok: true, diagnostics: [], writes: [] }, calls);
  value.events = [LEGACY_SOURCE_ADAPTED_V1];
  const result = tab.launchEvent('dol-0.5.10.12:robin:hug-cuddle', value);
  assert.equal(result.reason, 'conditions-unresolved');
  assert.equal(result.inspected.canLaunch, false);
  assert.equal(result.inspected.diagnostics.at(-1).code, 'event-not-verified');
  assert.deepEqual(calls, ['inspect']);
});

test('testing mode defaults off and rejects non-boolean opt-in values', () => {
  assert.equal(tab.testingModeEnabled(), false);
  assert.equal(tab.testingModeEnabled({}), false);
  assert.equal(tab.testingModeEnabled({ allowUnverifiedForTesting: false }), false);
  for (const value of ['true', '1', 1, {}, [], 'yes']) {
    assert.equal(tab.testingModeEnabled({ allowUnverifiedForTesting: value }), false);
  }
  assert.equal(tab.testingModeEnabled({ allowUnverifiedForTesting: true }), true);

  const definition = LEGACY_SOURCE_ADAPTED_V1;
  const omitted = { ...dependencies({ ok: true, diagnostics: [], writes: [] }), events: [definition] };
  assert.equal(tab.inspectEvent(definition, omitted).canLaunch, false);
  assert.equal(tab.inspectEvent(definition, omitted).diagnostics.at(-1).code, 'event-not-verified');

  const explicitOff = { ...dependencies({ ok: true, diagnostics: [], writes: [] }), events: [definition] };
  explicitOff.allowUnverifiedForTesting = false;
  const blocked = tab.inspectEvent(definition, explicitOff);
  assert.equal(blocked.canLaunch, false);
  assert.equal(blocked.diagnostics.at(-1).code, 'event-not-verified');
  assert.equal(tab.launchEvent(definition.eventId, explicitOff).ok, false);
});

test('unverified testing requires an explicit boolean opt-in and reports a warning', () => {
  const definition = LEGACY_SOURCE_ADAPTED_V1;
  const rejectedCalls = [];
  const rejected = { ...dependencies({ ok: true, diagnostics: [], writes: [] }, rejectedCalls), events: [definition] };
  rejected.allowUnverifiedForTesting = 'true';
  assert.equal(tab.inspectEvent(definition, rejected).canLaunch, false);

  const calls = [];
  const value = { ...dependencies({ ok: true, diagnostics: [], writes: [] }, calls), events: [definition] };
  value.allowUnverifiedForTesting = true;
  value.confirmRisk = () => true;
  const inspected = tab.inspectEvent(definition, value);
  assert.equal(inspected.canLaunch, true);
  assert.equal(inspected.diagnostics.at(-1).code, 'event-in-testing');
  assert.equal(tab.launchEvent(inspected.definition.eventId, value).ok, true);
  assert.deepEqual(calls, ['inspect', 'inspect', 'launch']);
});

test('opt-in testing still cannot launch when the plan is not ok', () => {
  const definition = LEGACY_SOURCE_ADAPTED_V1;
  const calls = [];
  const value = {
    ...dependencies({
      ok: false,
      diagnostics: [{ requirementId: 'exposure', code: 'clothing-adapter-required' }],
    }, calls),
    events: [definition],
  };
  value.allowUnverifiedForTesting = true;
  const inspected = tab.inspectEvent(definition, value);
  assert.equal(inspected.canLaunch, false);
  assert.equal(inspected.diagnostics.at(-1).code, 'event-in-testing');
  assert.equal(tab.launchEvent(inspected.definition.eventId, value).reason, 'conditions-unresolved');
  assert.deepEqual(calls, ['inspect', 'inspect']);
});

test('testing diagnostics do not mutate the adapter plan', () => {
  const definition = LEGACY_SOURCE_ADAPTED_V1;
  const diagnostics = [];
  const plan = { ok: true, diagnostics, writes: [] };
  const value = { ...dependencies(plan), events: [definition] };
  value.allowUnverifiedForTesting = true;

  const inspected = tab.inspectEvent(definition, value);
  assert.equal(inspected.diagnostics.at(-1).code, 'event-in-testing');
  assert.deepEqual(diagnostics, []);
});

test('verified definitions can launch after their condition plan is satisfied', () => {
  const calls = [];
  const definition = { ...tab.EVENT_DEFINITIONS[0], adaptationStatus: 'verified' };
  const inspected = tab.inspectEvent(definition, dependencies({ ok: true, diagnostics: [], writes: [] }, calls));
  assert.equal(inspected.canLaunch, true);
  assert.deepEqual(calls, ['inspect']);
});

test('verified nodes can launch regardless of the testing-mode switch', () => {
  const definition = { ...tab.EVENT_DEFINITIONS[0], adaptationStatus: 'verified' };
  for (const flag of [undefined, false, true, 'true', 1]) {
    const value = dependencies({ ok: true, diagnostics: [{ requirementId: 'ok', code: 'already-met' }], writes: [] });
    if (flag !== undefined) value.allowUnverifiedForTesting = flag;
    const inspected = tab.inspectEvent(definition, value);
    assert.equal(inspected.canLaunch, true, `flag=${String(flag)}`);
    assert.equal(inspected.diagnostics.some(item => item.code === 'event-not-verified'), false);
    assert.equal(inspected.diagnostics.some(item => item.code === 'event-in-testing'), false);
  }

  const unmet = dependencies({
    ok: false,
    diagnostics: [{ requirementId: 'exposure', code: 'clothing-adapter-required' }],
  });
  unmet.allowUnverifiedForTesting = true;
  assert.equal(tab.inspectEvent(definition, unmet).canLaunch, false);
});

test('browser facade enables direct-entry catalog nodes in production', () => {
  const definition = LEGACY_SOURCE_ADAPTED_V1;
  const adapter = {
    inspect: () => ({ ok: true, diagnostics: [], writes: [] }),
    launch: () => ({ ok: true, source: 'adapter' }),
  };
  const root = {
    setup: {
      CEStoryCatalog: { EVENTS: [definition] },
      [definition.adapterKey]: adapter,
      CEStoryDirectEntry: { createEventAdapter: () => adapter },
    },
    StartConfig: { version: definition.gameVersion },
    State: { variables: { CE_ALLOW_UNVERIFIED_STORY_EVENTS: true, allowUnverifiedForTesting: true } },
    V: { CE_ALLOW_UNVERIFIED_STORY_EVENTS: true },
    confirm: () => true,
  };

  const facade = tab.createBrowserFacade(root);
  const listed = facade.list().find(item => item.definition.eventId === definition.eventId);
  assert.equal(listed.canLaunch, true);
  assert.equal(facade.launch(definition.eventId).ok, true);

  for (const value of ['true', 1, '1', { enabled: true }]) {
    root.CE_ALLOW_UNVERIFIED_STORY_EVENTS = value;
    const stillBlocked = facade.list().find(item => item.definition.eventId === definition.eventId);
    assert.equal(stillBlocked.canLaunch, true, `window flag=${String(value)}`);
  }

  root.CE_ALLOW_UNVERIFIED_STORY_EVENTS = true;
  const testing = facade.list().find(item => item.definition.eventId === definition.eventId);
  assert.equal(testing.canLaunch, true);
  assert.equal(testing.diagnostics.length, 0);
  assert.equal(facade.launch(definition.eventId).ok, true);

  const verified = { ...definition, adaptationStatus: 'verified' };
  delete root.CE_ALLOW_UNVERIFIED_STORY_EVENTS;
  const verifiedOff = tab.inspectEvent(verified, {
    gameVersion: definition.gameVersion,
    adapterFor: () => adapter,
  });
  root.CE_ALLOW_UNVERIFIED_STORY_EVENTS = true;
  const verifiedOn = tab.inspectEvent(verified, {
    gameVersion: definition.gameVersion,
    adapterFor: () => adapter,
    get allowUnverifiedForTesting() { return root.CE_ALLOW_UNVERIFIED_STORY_EVENTS === true; },
  });
  assert.equal(verifiedOff.canLaunch, true);
  assert.equal(verifiedOn.canLaunch, true);
  assert.equal(verifiedOn.diagnostics.some(item => item.code === 'event-in-testing'), false);
});

test('forward-compatible host revisions can inspect and launch B1', () => {
  const calls = [];
  const value = dependencies({ ok: true, diagnostics: [], writes: [] }, calls);
  value.gameVersion = '0.5.10.13';
  const definition = tab.EVENT_DEFINITIONS.find(event => event.eventId === b1.EVENT_ID);
  const inspected = tab.inspectEvent(definition, value);
  assert.equal(inspected.canLaunch, true);
  assert.equal(inspected.diagnostics.some(item => item.code === 'game-version-mismatch'), false);
  assert.equal(tab.launchEvent(b1.EVENT_ID, value).ok, true);
  assert.deepEqual(calls, ['inspect', 'inspect', 'launch']);
});

test('unrecognized host versions do not disable B1', () => {
  const calls = [];
  const value = dependencies({ ok: true }, calls);
  value.gameVersion = 'custom-unversioned-build';
  const definition = tab.EVENT_DEFINITIONS.find(event => event.eventId === b1.EVENT_ID);
  const inspected = tab.inspectEvent(definition, value);
  assert.equal(inspected.canLaunch, true);
  assert.equal(inspected.diagnostics.some(item => item.code === 'game-version-mismatch'), false);
  assert.equal(tab.launchEvent(b1.EVENT_ID, value).ok, true);
  assert.deepEqual(calls, ['inspect', 'inspect', 'launch']);
});

test('catalog provenance stays pinned to the audited baseline', () => {
  const calls = [];
  const value = dependencies({ ok: true }, calls);
  value.gameVersion = '0.5.10.13';
  const definition = {
    ...tab.EVENT_DEFINITIONS.find(event => event.eventId === b1.EVENT_ID),
    gameVersion: '0.5.10.13',
  };
  const inspected = tab.inspectEvent(definition, value);
  assert.equal(inspected.canLaunch, false);
  assert.equal(inspected.diagnostics[0].code, 'unsupported-catalog-version');
  assert.deepEqual(calls, []);
});

test('tab registration uses the existing manager and remains idempotent', () => {
  const registrations = [];
  const manager = {
    tabs: [],
    register(value) { registrations.push(value); this.tabs.push(value); },
  };
  const facade = { render() {} };
  assert.equal(tab.installTab({ CE_TabManager: manager }, facade), true);
  assert.equal(tab.installTab({ CE_TabManager: manager }, facade), true);
  assert.equal(registrations.length, 1);
  assert.equal(registrations[0].id, 'storyEvents');
  assert.equal(registrations[0].condition, undefined);
});
