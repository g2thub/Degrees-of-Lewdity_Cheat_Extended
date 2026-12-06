const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const tab = require('../scripts/CE_StoryEventsTab.js');
const catalog = require('../scripts/CE_StoryCatalog.js');
const b1 = require('../scripts/CE_StoryAdapter_B1_DancingLesson.js');
const d1 = require('../scripts/CE_StoryAdapter_D1_HeelLesson.js');
const b2 = require('../scripts/CE_StoryAdapter_B2_YogaClass.js');
const c1 = require('../scripts/CE_StoryAdapter_C1_SoupKitchenMaths.js');

const ROOT = path.resolve(__dirname, '..');

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.className = '';
    this.textContent = '';
    this.children = [];
    this.disabled = false;
    this.onclick = null;
    this.type = '';
  }

  appendChild(child) {
    this.children.push(child);
    return child;
  }

  set innerHTML(value) {
    assert.equal(value, '');
    this.children = [];
  }
}

const document = { createElement: tagName => new FakeElement(tagName) };

function descendants(node) {
  return [node, ...node.children.flatMap(descendants)];
}

function dependencies(plan, probes = {}) {
  const adapter = {
    inspect() {
      probes.inspections = (probes.inspections || 0) + 1;
      return plan;
    },
    launch() {
      probes.launches = (probes.launches || 0) + 1;
      return { ok: true, source: 'adapter' };
    },
  };
  return {
    gameVersion: b1.GAME_VERSION,
    adapterFor: definition => {
      assert.equal(typeof definition.adapterKey, 'string');
      return adapter;
    },
  };
}

test('story registry is valid release data declared by the manifest', () => {
  const boot = JSON.parse(fs.readFileSync(path.join(ROOT, 'boot.json'), 'utf8'));
  const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'story-events.json'), 'utf8'));

  assert.equal(boot.scriptFileList.includes('scripts/CE_StoryEventsTab.js'), true);
  assert.equal(boot.scriptFileList.includes('scripts/CE_StoryCatalog.js'), true);
  assert.equal(boot.additionFile.includes('story-events.json'), false);
  assert.equal(boot.additionFile.includes('data/story/0.5.13.8/release-profile.json'), false);
  assert.equal(boot.additionFile.includes('data/story/0.5.10.12/mvp-release-profile.json'), false);
  assert.equal(registry.schemaVersion, 2);
  assert.equal(registry.gameVersion, '0.5.13.8');
  assert.equal(catalog.SCHEMA_VERSION, registry.schemaVersion);
  assert.deepEqual(registry.events, tab.EVENT_DEFINITIONS);
  assert.deepEqual(registry.events, catalog.EVENTS);
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const validated = schema.validateCatalog(registry.events);
  assert.equal(validated.valid, true, JSON.stringify(validated.errors.slice(0, 5)));
  const expectedCounts = {
    total: registry.events.length,
    L1: registry.events.filter(e => e.playabilityTier === 'L1').length,
    L2: registry.events.filter(e => e.playabilityTier === 'L2').length,
    sandbox: registry.events.filter(e => e.defaultMode === 'sandbox').length,
    live: registry.events.filter(e => e.defaultMode === 'live').length,
    chastity: registry.events.filter(e => Array.isArray(e.tags) && (e.tags.includes('chastity') || e.tags.includes('贞操带'))).length,
  };
  assert.deepEqual(catalog.counts(), expectedCounts);
  assert.equal(catalog.tierCounts().L2, expectedCounts.L2);
  assert.ok(catalog.tierCounts().L2 >= 9);
  assert.equal(new Set(registry.events.map(event => event.eventId)).size, registry.events.length);
  assert.equal(registry.events.some(event => event.eventId === d1.EVENT_ID
    && event.adapterKey === 'CEStoryD1HeelLesson'), true);
  assert.equal(registry.events.some(event => event.eventId === b2.EVENT_ID
    && event.adapterKey === 'CEStoryB2YogaClass'), true);
  assert.equal(registry.events.some(event => event.eventId === c1.EVENT_ID
    && event.adapterKey === 'CEStoryC1SoupKitchenMaths'), true);
  for (const event of registry.events) {
    for (const field of ['eventId', 'title', 'gameVersion', 'riskLevel', 'interactionForm', 'groupId', 'playabilityTier', 'defaultMode']) {
      assert.equal(typeof event[field], 'string', `${event.eventId} requires ${field}`);
      assert.notEqual(event[field].trim(), '', `${event.eventId} has empty ${field}`);
    }
    assert.equal(event.schemaVersion, 2, `${event.eventId} requires schemaVersion=2`);
    assert.equal(typeof event.trigger?.kind, 'string', `${event.eventId} requires trigger.kind`);
  }
});

const DANCE_GROUP_STATE = {
  interactionForm: 'occupation-activity',
  expandedGroups: ['occupation:dance-studio'],
};
const DANCE_GROUP_COUNT = tab.EVENT_DEFINITIONS.filter(event => event.groupId === 'occupation:dance-studio').length;

test('render keeps an unmet event visible and shows its blocking diagnostic', () => {
  const target = new FakeElement('main');
  const value = dependencies({
    ok: false,
    diagnostics: [{ requirementId: 'exposure', code: 'clothing-adapter-required' }],
  });

  assert.equal(tab.render(document, target, value, DANCE_GROUP_STATE), true);
  const nodes = descendants(target);
  const cards = nodes.filter(node => node.className.split(/\s+/).includes('CE-story-event'));
  const buttons = nodes.filter(node => node.tagName === 'BUTTON'
    && node.className.split(/\s+/).includes('CE-story-launch'));
  const visibleText = nodes.map(node => node.textContent).filter(Boolean).join('\n');

  assert.equal(cards.length, DANCE_GROUP_COUNT);
  assert.equal(buttons.length, DANCE_GROUP_COUNT);
  assert.equal(buttons.every(button => button.disabled), true);
  assert.match(visibleText, /Dancing Lesson/);
  assert.match(visibleText, /分组：舞蹈工作室/);
  assert.match(visibleText, /exposure: 当前衣着不满足入口要求，需要可回滚的原生衣柜调整/);
  assert.match(visibleText, /无直接写入（需先解决上述条件）/);
});

test('render explains native weekday and clothing transaction failures', () => {
  const target = new FakeElement('main');
  const value = dependencies({
    ok: false,
    diagnostics: [
      { requirementId: 'weekday', code: 'native-time-compensation-unavailable' },
      { requirementId: 'footwear', code: 'cursed-clothing-conflict' },
    ],
  });

  assert.equal(tab.render(document, target, value, DANCE_GROUP_STATE), true);
  const visibleText = descendants(target).map(node => node.textContent).filter(Boolean).join('\n');
  assert.match(visibleText, /weekday: 游戏未提供完整恢复日期与时间的接口/);
  assert.match(visibleText, /footwear: 受诅咒衣物阻止了可回滚的换装/);
  assert.equal(descendants(target).find(node => node.className.split(/\s+/).includes('CE-story-launch')).disabled, true);
});

test('render shows the minimum planned state changes before launch', () => {
  const target = new FakeElement('main');
  const value = dependencies({
    ok: true,
    diagnostics: [],
    writes: [
      { path: 'V.money', value: 1200 },
      { path: 'V.stress', value: 999 },
    ],
  });

  assert.equal(tab.render(document, target, value, DANCE_GROUP_STATE), true);
  const visibleText = descendants(target).map(node => node.textContent).filter(Boolean).join('\n');
  assert.match(visibleText, /准备修改/);
  assert.match(visibleText, /V\.money -> 1200/);
  assert.match(visibleText, /V\.stress -> 999/);
});

test('blocked launch leaves state and navigation untouched', () => {
  const state = { money: 1199, stress: 1000, marker: { stage: 4 } };
  const before = structuredClone(state);
  const probes = { navigations: 0 };
  const value = dependencies({
    ok: false,
    diagnostics: [{ requirementId: 'opening-hours', code: 'transactional-time-adapter-required' }],
  }, probes);
  value.navigate = () => { probes.navigations += 1; };

  const result = tab.launchEvent(b1.EVENT_ID, value);
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'conditions-unresolved');
  assert.deepEqual(state, before);
  assert.equal(probes.launches || 0, 0);
  assert.equal(probes.navigations, 0);
});

const LEGACY_SOURCE_ADAPTED_V1 = {
  eventId: 'dol-0.5.10.12:robin:hug-cuddle',
  seriesId: 'dol-0.5.10.12:robin',
  seriesTitle: 'Robin',
  title: 'Robin Hug Cuddle',
  gameVersion: b1.GAME_VERSION,
  entryPassage: 'Robin Room',
  storyStart: 'Robin Hug Cuddle',
  riskLevel: 'R1',
  adaptationStatus: 'source-adapted',
  adapterKey: 'CEStoryC2RobinHugCuddle',
  requirements: [],
};

test('source-adapted event remains blocked even when its conditions are satisfied', () => {
  const probes = { navigations: 0 };
  const value = dependencies({ ok: true, diagnostics: [], writes: [] }, probes);
  value.events = [LEGACY_SOURCE_ADAPTED_V1];
  value.navigate = () => { probes.navigations += 1; };

  const result = tab.launchEvent(LEGACY_SOURCE_ADAPTED_V1.eventId, value);
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'conditions-unresolved');
  assert.equal(result.inspected.canLaunch, false);
  assert.equal(result.inspected.diagnostics.at(-1).code, 'event-not-verified');
  assert.equal(probes.inspections, 1);
  assert.equal(probes.launches || 0, 0);
  assert.equal(probes.navigations, 0);
});

test('opt-in testing launches a source-adapted event and reports event-in-testing', () => {
  const probes = { navigations: 0 };
  const value = dependencies({ ok: true, diagnostics: [], writes: [] }, probes);
  value.events = [LEGACY_SOURCE_ADAPTED_V1];
  value.allowUnverifiedForTesting = true;
  value.confirmRisk = () => true;
  value.navigate = () => { probes.navigations += 1; };

  const inspected = tab.inspectEvent(LEGACY_SOURCE_ADAPTED_V1, value);
  assert.equal(LEGACY_SOURCE_ADAPTED_V1.adaptationStatus, 'source-adapted');
  assert.equal(inspected.canLaunch, true);
  assert.equal(inspected.diagnostics.at(-1).code, 'event-in-testing');

  const result = tab.launchEvent(LEGACY_SOURCE_ADAPTED_V1.eventId, value);
  assert.equal(result.ok, true);
  assert.equal(probes.inspections, 2);
  assert.equal(probes.launches, 1);
  assert.equal(probes.navigations, 0);
});

test('forward-compatible host revision keeps the verified Story button enabled', () => {
  const target = new FakeElement('main');
  const probes = {};
  const value = dependencies({ ok: true, diagnostics: [], writes: [] }, probes);
  value.gameVersion = '0.5.10.13';

  assert.equal(tab.render(document, target, value, DANCE_GROUP_STATE), true);
  const card = descendants(target).find(node => node.className.split(/\s+/).includes('CE-story-event')
    && descendants(node).some(child => child.className.split(/\s+/).includes('CE-story-entry-title')
      && child.textContent.includes('Dancing Lesson')));
  assert.ok(card);
  const button = descendants(card).find(node => node.className.split(/\s+/).includes('CE-story-launch'));
  assert.equal(button.disabled, false);
  assert.match(descendants(card).map(node => node.textContent).join('\n'),
    /宿主版本号已忽略：0\.5\.10\.13；仅按实际运行能力检查/);
  assert.equal(tab.launchEvent(b1.EVENT_ID, value).ok, true);
  assert.equal(probes.inspections, DANCE_GROUP_COUNT + 1);
  assert.equal(probes.launches, 1);
});

test('unrecognized host versions do not disable the UI', () => {
  const target = new FakeElement('main');
  const state = { money: 1200, marker: { stage: 4 } };
  const before = structuredClone(state);
  const probes = {};
  const value = dependencies({ ok: true, diagnostics: [] }, probes);
  value.gameVersion = 'custom-unversioned-build';

  const listed = tab.inspectAll(value);
  assert.equal(listed.length, tab.EVENT_DEFINITIONS.length);
  const b1Item = listed.find(item => item.definition.eventId === b1.EVENT_ID);
  assert.equal(b1Item.canLaunch, true);
  assert.equal(b1Item.diagnostics.some(item => item.code === 'game-version-mismatch'), false);
  assert.equal(tab.render(document, target, value, DANCE_GROUP_STATE), true);
  const card = descendants(target).find(node => node.className.split(/\s+/).includes('CE-story-event')
    && descendants(node).some(child => child.className.split(/\s+/).includes('CE-story-entry-title')
      && child.textContent.includes('Dancing Lesson')));
  const button = descendants(card).find(node => node.className.split(/\s+/).includes('CE-story-launch'));
  assert.equal(button.disabled, false);
  assert.match(descendants(target).map(node => node.textContent).join('\n'),
    /宿主版本号已忽略：custom-unversioned-build/);
  assert.equal(tab.launchEvent(b1.EVENT_ID, value).ok, true);
  assert.deepEqual(state, before);
  assert.ok(probes.inspections > 0);
  assert.equal(probes.launches, 1);
});

test('Slice 2 (#58): all 26 legacy diagnostic codes plus planner/runtime/fallback codes map to clear Chinese without leaking raw English codes', () => {
  const legacy26 = [
    'task-stage-not-eligible',
    'task-stage-not-initialized',
    'event-already-completed',
    'named-npc-unavailable',
    'relationship-transaction-required',
    'source-introduction-required',
    'source-hours-not-eligible',
    'native-relationship-adapter-unavailable',
    'transactional-dawn-adapter-required',
    'gag-removal-required',
    'arm-restraint-removal-required',
    'inventory-adapter-required',
    'natural-source-preempted',
    'native-inventory-adapter-unavailable',
    'native-inventory-api-unavailable',
    'foodstuff-inventory-unavailable',
    'foodstuff-catalog-unavailable',
    'foodstuff-catalog-entry-unavailable',
    'foodstuff-sample-unavailable',
    'source-session-already-seen',
    'source-session-active',
    'school-hours-not-eligible',
    'event-not-found',
    'entry-passage-unavailable',
    'mine-continuation-unavailable',
    'mine-context-unavailable',
  ];
  const genericAndHostCodes = [
    'native-exposure-api-unavailable',
    'macro-api-unavailable',
    'invalid-widget-args',
    'invalid-requirement',
    'remedy-does-not-satisfy',
    'invalid-operand',
    'missing-state',
    'unsupported-condition',
    'invalid-number',
    'invalid-set',
    'invalid-collection',
    'invalid-boundary',
    'unsupported-remedy',
    'path-not-allowlisted',
    'conflicting-remedy',
    'conditions-unresolved',
    'runtime-adapter-unavailable',
    'native-navigation-error',
    'wardrobe-item-changed',
    'exposure-recheck-failed',
    'clothing-transaction-already-applied',
    'invalid-native-wear-request',
    'state-unavailable',
    'sandbox-not-active',
    'commit-not-allowed',
    'commit-confirmation-required',
    'stale-transaction',
    'post-apply-validation',
    'entry-trigger-rejected',
    'passage-display-trigger-rejected',
    'entry-display-trigger-rejected',
    'story-start-validation',
    'unknown-lifecycle-phase',
    'lifecycle-error',
    'launch-timeout',
    'transaction-pending',
    'invalid-plan',
    'pre-navigation-rejected',
    'transaction-terminated',
    'navigation-error',
    'unknown-diagnostic',
    'already-met',
  ];

  for (const code of [...legacy26, ...genericAndHostCodes]) {
    const label = tab.DIAGNOSTIC_LABELS[code];
    assert.equal(typeof label, 'string', `missing DIAGNOSTIC_LABELS for ${code}`);
    assert.ok(label.trim().length > 0, `empty label for ${code}`);
    assert.match(label, /[\u4e00-\u9fff]/, `label for ${code} must be Chinese: ${label}`);
    assert.equal(label.includes(code), false, `label for ${code} must not expose raw code`);

    const rendered = tab.diagnosticText({ code });
    assert.match(rendered, /[\u4e00-\u9fff]/, `diagnosticText(${code}) must be Chinese`);
    assert.equal(rendered.includes(code), false, `diagnosticText(${code}) must not leak raw code`);
  }

  // Unknown future code without message must NOT leak raw kebab-case code
  const unknownRendered = tab.diagnosticText({ code: 'unmapped-future-error' });
  assert.match(unknownRendered, /[\u4e00-\u9fff]/);
  assert.equal(unknownRendered.includes('unmapped-future-error'), false);

  // Rendered UI card with mine-context-unavailable & entry-passage-unavailable displays Chinese and never exposes raw English codes
  const target = new FakeElement('main');
  const mineDeps = dependencies({
    ok: false,
    diagnostics: [
      { code: 'entry-passage-unavailable', passage: 'Mine Return' },
      { code: 'mine-context-unavailable', required: 'V.mine.setup', alsoRequired: 'V.mine.tunnel' },
      { code: 'mine-continuation-unavailable', passage: 'Mine Explore' },
    ],
  });
  const mineGroupState = {
    interactionForm: 'captivity-ending',
    expandedGroups: ['captivity:mines'],
  };
  assert.equal(tab.render(document, target, mineDeps, mineGroupState), true);
  const visibleText = descendants(target).map(node => node.textContent).filter(Boolean).join('\n');
  assert.equal(visibleText.includes('entry-passage-unavailable'), false);
  assert.equal(visibleText.includes('mine-context-unavailable'), false);
  assert.equal(visibleText.includes('mine-continuation-unavailable'), false);
  assert.match(visibleText, /Mine Return/);
  assert.match(visibleText, /Mine Explore/);
});
