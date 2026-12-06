const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('CEStoryRecipeSchema exports canonical Schema v2 constants, mounts on :storyready, and loads before CE_StoryCatalog.js', () => {
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const boot = JSON.parse(fs.readFileSync(path.join(ROOT, 'boot.json'), 'utf8'));

  assert.equal(schema.SCHEMA_VERSION, 2);
  assert.deepEqual(schema.PLAYABILITY_TIERS, ['L1', 'L2']);
  assert.deepEqual(schema.LAUNCH_MODES, ['sandbox', 'live']);
  assert.deepEqual(schema.TRIGGER_TYPES, ['passage', 'pool-pin', 'widget', 'chain']);
  assert.equal(Object.isFrozen(schema.PLAYABILITY_TIERS), true);
  assert.equal(Object.isFrozen(schema.LAUNCH_MODES), true);
  assert.equal(Object.isFrozen(schema.TRIGGER_TYPES), true);

  const expectedForms = [
    ['named-npc', '具名 NPC'],
    ['random-encounter', '随机与异种遭遇'],
    ['storyline', '故事线'],
    ['occupation-activity', '职业活动'],
    ['physiology-supernatural', '生理心理与超自然'],
    ['time-weather-festival', '时间天气与节日'],
    ['captivity-ending', '囚禁与结局'],
  ];
  assert.equal(schema.INTERACTION_FORMS.length, 7);
  assert.equal(Object.isFrozen(schema.INTERACTION_FORMS), true);
  assert.deepEqual(
    schema.INTERACTION_FORMS.map(form => [form.id, form.titleZhCN]),
    expectedForms,
  );
  for (const form of schema.INTERACTION_FORMS) {
    assert.equal(Object.isFrozen(form), true, form.id);
  }

  const schemaIndex = boot.scriptFileList.indexOf('scripts/CE_StoryRecipeSchema.js');
  const catalogIndex = boot.scriptFileList.indexOf('scripts/CE_StoryCatalog.js');
  assert.notEqual(schemaIndex, -1);
  assert.notEqual(catalogIndex, -1);
  assert.equal(schemaIndex, catalogIndex - 1);

  // Verify UMD :storyready retry registration when target.setup is initially absent.
  const listeners = new Map();
  const fakeTarget = {
    document: {},
    jQuery() {
      return {
        off(event, handler) {
          if (!handler) listeners.delete(event);
          else if (listeners.get(event) === handler) listeners.delete(event);
          return this;
        },
        on(event, handler) {
          listeners.set(event, handler);
          return this;
        },
      };
    },
  };
  assert.equal(schema.register(fakeTarget), false);
  assert.equal(listeners.has(':storyready.CEStoryRecipeSchemaRegister'), true);

  fakeTarget.setup = {};
  listeners.get(':storyready.CEStoryRecipeSchemaRegister')();
  assert.strictEqual(fakeTarget.setup.CEStoryRecipeSchema, schema);
  assert.equal(listeners.has(':storyready.CEStoryRecipeSchemaRegister'), false);
});

test('validateRecipe and validateCatalog enforce Schema v2 fields, all 4 trigger kinds, and unique eventIds', () => {
  const schema = require('../scripts/CE_StoryRecipeSchema.js');

  const passageRecipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:fishing:pier-whitney',
    title: 'Fishing Pier Whitney Bet',
    titleZhCN: '码头钓鱼打赌',
    interactionForm: 'named-npc',
    groupId: 'npc:whitney',
    groupTitleZhCN: 'Whitney',
    tags: ['chastity', 'fishing'],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Fishing Pier Whitney Arrive' },
    setup: { location: 'pier', npcs: ['Whitney'], chastity: { required: true } },
    allowCommit: true,
  };
  const poolPinRecipe = {
    eventId: 'dol-0.5.13.8:street:thug-ambush',
    title: 'Thug Ambush',
    interactionForm: 'random-encounter',
    groupId: 'loc:street',
    groupTitleZhCN: '城镇街道',
    tags: ['bailey-thugs'],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R2',
    trigger: { kind: 'pool-pin', pool: 'eventsstreet', poolEventId: 'thugAmbush' },
    setup: { variables: { 'rentThug.anger': 3 } },
    allowCommit: true,
  };
  const widgetRecipe = {
    eventId: 'dol-0.5.13.8:sleep:ear-slime-obey',
    title: 'Ear Slime Sleep Command',
    interactionForm: 'physiology-supernatural',
    groupId: 'state:ear-slime',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    trigger: { kind: 'widget', widget: 'setSlimeSleepEvents' },
    setup: {},
    allowCommit: false,
  };
  const chainRecipe = {
    eventId: 'dol-0.5.10.12:dance-studio:dancing-lesson',
    title: 'Dancing Lesson',
    interactionForm: 'occupation-activity',
    groupId: 'occupation:dance-studio',
    tags: [],
    playabilityTier: 'L2',
    defaultMode: 'live',
    riskLevel: 'R1',
    trigger: { kind: 'chain', adapterKey: 'CEStoryB1DancingLesson', entryPassage: 'Dance Studio', storyStart: 'Dancing Lesson' },
    setup: {},
    allowCommit: true,
  };

  for (const valid of [passageRecipe, poolPinRecipe, widgetRecipe, chainRecipe]) {
    const res = schema.validateRecipe(valid);
    assert.equal(res.valid, true, JSON.stringify(res.errors));
    assert.deepEqual(res.errors, []);
    assert.equal(Object.isFrozen(res), true);
  }

  const catalogResult = schema.validateCatalog([passageRecipe, poolPinRecipe, widgetRecipe, chainRecipe]);
  assert.equal(catalogResult.valid, true);
  assert.deepEqual(catalogResult.errors, []);

  const invalidCases = [
    { ...passageRecipe, eventId: '' },
    { ...passageRecipe, interactionForm: 'unknown-form' },
    { ...passageRecipe, groupId: '  ' },
    { ...passageRecipe, tags: 'chastity' },
    { ...passageRecipe, tags: ['ok', ''] },
    { ...passageRecipe, playabilityTier: 'L3' },
    { ...passageRecipe, defaultMode: 'replay' },
    { ...passageRecipe, riskLevel: 'R9' },
    { ...passageRecipe, trigger: { kind: 'pool-pin', pool: 'eventsstreet' } },
    { ...passageRecipe, trigger: { kind: 'widget' } },
    { ...passageRecipe, trigger: { kind: 'magic', passage: 'Foo' } },
    { ...passageRecipe, setup: [] },
    { ...passageRecipe, setup: { npcs: 'Whitney' } },
    { ...passageRecipe, setup: { variables: 'bad' } },
    { ...passageRecipe, allowCommit: 'yes' },
    { ...passageRecipe, schemaVersion: 1 },
  ];
  for (const bad of invalidCases) {
    const res = schema.validateRecipe(bad);
    assert.equal(res.valid, false, JSON.stringify(bad));
    assert.ok(res.errors.length > 0, JSON.stringify(bad));
  }

  const dupResult = schema.validateCatalog([passageRecipe, { ...poolPinRecipe, eventId: passageRecipe.eventId }]);
  assert.equal(dupResult.valid, false);
  assert.ok(dupResult.errors.some(err => err.includes(passageRecipe.eventId)));
});

test('Slice 1 (#52): validateSetup accepts top-level outside/inwater and rejects unknown top-level setup keys unless allowed', () => {
  const schema = require('../scripts/CE_StoryRecipeSchema.js');

  const base = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:setup-keys',
    title: 'Setup Keys Test',
    interactionForm: 'storyline',
    groupId: 'story:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    trigger: { kind: 'passage', passage: 'Town' },
    setup: { location: 'town', outside: 1, inwater: 0 },
    allowCommit: false,
  };

  assert.equal(schema.validateRecipe(base).valid, true);
  assert.equal(schema.validateRecipe({ ...base, setup: { outside: true, inwater: false } }).valid, true);

  const badUnknown = schema.validateRecipe({ ...base, setup: { location: 'town', unknownTypoKey: 1 } });
  assert.equal(badUnknown.valid, false);
  assert.ok(badUnknown.errors.some(err => err.includes('unknownTypoKey')));

  const badCustomWithoutAllow = schema.validateRecipe({ ...base, setup: { customPreset: 'x' } });
  assert.equal(badCustomWithoutAllow.valid, false);

  const okWithAllowed = schema.validateRecipe(
    { ...base, setup: { customPreset: 'x' } },
    { allowedSetupKeys: ['customPreset'] },
  );
  assert.equal(okWithAllowed.valid, true);
});

test('normalizeRecipe lifts v1 fixtures into Schema v2 and shipped story-events.json preserves valid Schema v2 + 9 legacy L2 adapters', () => {
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'story-events.json'), 'utf8'));
  assert.equal(registry.schemaVersion, 2);
  assert.equal(registry.gameVersion, '0.5.13.8');

  const expectedLegacyL2 = new Map([
    ['dol-0.5.10.12:dance-studio:dancing-lesson', 'CEStoryB1DancingLesson'],
    ['dol-0.5.10.12:dance-studio:heel-lesson', 'CEStoryD1HeelLesson'],
    ['dol-0.5.10.12:dance-studio:yoga-class', 'CEStoryB2YogaClass'],
    ['dol-0.5.10.12:soup-kitchen:maths-help', 'CEStoryC1SoupKitchenMaths'],
    ['dol-0.5.10.12:market:stall-rent', 'CEStoryD2StallRent'],
    ['dol-0.5.10.12:school-project:maths', 'CEStoryW2MathsProject'],
    ['dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines-intro', 'CEStoryMineAdapter'],
    ['dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines', 'CEStoryMineAdapter'],
    ['dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines-escape', 'CEStoryMineAdapter'],
  ]);

  const liftedV1 = [
    {
      eventId: 'dol-0.5.10.12:dance-studio:dancing-lesson',
      seriesId: 'dol-0.5.10.12:dance-studio-courses',
      seriesTitle: 'Dance Studio courses',
      seriesTitleZhCN: '舞蹈工作室课程',
      seriesCategory: 'School, Work and Community Series',
      title: 'Dancing Lesson',
      titleZhCN: '舞蹈课',
      gameVersion: '0.5.10.12',
      entryPassage: 'Dance Studio',
      storyStart: 'Dancing Lesson',
      riskLevel: 'R1',
      adaptationStatus: 'verified',
      adapterKey: 'CEStoryB1DancingLesson',
      directEntry: false,
      requirements: [],
    },
    {
      eventId: 'dol-0.5.10.12:street:direct-sample',
      seriesId: 'dol-0.5.10.12:street-series',
      seriesTitle: 'Street Events',
      seriesTitleZhCN: '街道事件',
      seriesCategory: 'Location and Street Series',
      title: 'Street Direct Sample',
      titleZhCN: '街头示例',
      gameVersion: '0.5.10.12',
      entryPassage: 'Domus Street',
      storyStart: 'Domus Street Event',
      riskLevel: 'R0',
      adaptationStatus: 'candidate',
      adapterKey: 'CEStoryDirectEntry',
      directEntry: true,
      requirements: [],
    },
  ].map(entry => schema.normalizeRecipe(entry));

  assert.equal(schema.validateCatalog(liftedV1).valid, true);
  assert.equal(liftedV1[0].playabilityTier, 'L2');
  assert.equal(liftedV1[0].trigger.kind, 'chain');
  assert.equal(liftedV1[0].trigger.adapterKey, 'CEStoryB1DancingLesson');
  assert.equal(liftedV1[1].playabilityTier, 'L1');
  assert.equal(liftedV1[1].trigger.kind, 'passage');

  const normalizedShipped = registry.events.map(entry => schema.normalizeRecipe(entry));
  const validation = schema.validateCatalog(normalizedShipped);
  assert.equal(validation.valid, true, JSON.stringify(validation.errors.slice(0, 10)));

  const l2Items = normalizedShipped.filter(item => item.playabilityTier === 'L2');
  const l2ById = new Map(l2Items.map(item => [item.eventId, item]));
  assert.ok(l2Items.length >= expectedLegacyL2.size);
  for (const [legacyId, legacyAdapterKey] of expectedLegacyL2.entries()) {
    const item = l2ById.get(legacyId);
    assert.ok(item, `missing legacy L2 entry: ${legacyId}`);
    assert.equal(item.adapterKey, legacyAdapterKey);
    assert.equal(item.trigger.kind, 'chain');
    assert.equal(item.trigger.adapterKey, legacyAdapterKey);
  }
  assert.equal(normalizedShipped.every(item => item.schemaVersion === 2), true);

  // Explicit v2 fields must be preserved cleanly without mutating the input.
  const explicit = {
    eventId: 'dol-0.5.13.8:chastity:gwylan-remove',
    seriesId: 'old-series-ignored-for-group',
    seriesTitleZhCN: '旧系列名',
    title: 'Gwylan Chastity Removal',
    titleZhCN: 'Gwylan 摘除贞操带',
    gameVersion: '0.5.13.8',
    riskLevel: 'R1',
    interactionForm: 'named-npc',
    groupId: 'npc:gwylan',
    groupTitleZhCN: 'Gwylan 森林商店',
    tags: ['chastity', 'gwylan', 'chastity'],
    playabilityTier: 'L2',
    defaultMode: 'sandbox',
    trigger: { kind: 'pool-pin', pool: 'gwylanShopEvents', poolEventId: 'removeChastity' },
    setup: { location: 'Forest Shop', npcs: ['Gwylan'], chastity: { required: true } },
    allowCommit: false,
  };
  const snapshot = JSON.stringify(explicit);
  const normalized = schema.normalizeRecipe(explicit);
  assert.equal(JSON.stringify(explicit), snapshot);
  assert.equal(normalized.schemaVersion, 2);
  assert.equal(normalized.interactionForm, 'named-npc');
  assert.equal(normalized.groupId, 'npc:gwylan');
  assert.equal(normalized.groupTitleZhCN, 'Gwylan 森林商店');
  assert.deepEqual(normalized.tags, ['chastity', 'gwylan']);
  assert.equal(normalized.playabilityTier, 'L2');
  assert.equal(normalized.defaultMode, 'sandbox');
  assert.deepEqual(normalized.trigger, { kind: 'pool-pin', pool: 'gwylanShopEvents', poolEventId: 'removeChastity' });
  assert.deepEqual(normalized.setup, { location: 'Forest Shop', npcs: ['Gwylan'], chastity: { required: true } });
  assert.equal(normalized.allowCommit, false);
  assert.equal(schema.validateRecipe(normalized).valid, true);
});

test('CEStoryVersionPolicy supports both 0.5.10.12 and 0.5.13.8 catalog versions with host-version-ignored capability-first policy', () => {
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const directEntry = require('../scripts/CE_StoryDirectEntryAdapter.js');

  assert.equal(policy.BASELINE_VERSION, '0.5.10.12');
  assert.equal(policy.PHASE1_BASELINE_VERSION, '0.5.13.8');
  assert.deepEqual(policy.SUPPORTED_CATALOG_VERSIONS, ['0.5.10.12', '0.5.13.8']);
  assert.equal(Object.isFrozen(policy.SUPPORTED_CATALOG_VERSIONS), true);

  assert.equal(policy.validateCatalogVersion('0.5.10.12'), true);
  assert.equal(policy.validateCatalogVersion('0.5.13.8'), true);
  assert.equal(policy.validateCatalogVersion('0.5.13.9'), false);
  assert.equal(policy.validateCatalogVersion('v0.5.13.8'), false);

  const exact05138 = policy.assessHostVersion('0.5.13.8', '0.5.13.8');
  assert.equal(exact05138.supported, true);
  assert.equal(exact05138.status, 'exact');
  assert.equal(exact05138.code, null);
  assert.equal(exact05138.expected, '0.5.13.8');

  const patch05139 = policy.assessHostVersion('0.5.13.9', '0.5.13.8');
  assert.equal(patch05139.supported, true);
  assert.equal(patch05139.status, 'ignored');
  assert.equal(patch05139.expected, '0.5.13.8');
  assert.equal(policy.isHostVersionSupported('0.5.14.0', '0.5.13.8'), true);

  // Direct-entry inspect and runtime begin must accept 0.5.13.8 catalog entries.
  const mockRoot = {
    StartConfig: { version: '0.5.13.8' },
    setup: { CEStoryVersionPolicy: policy },
    SugarCube: {
      Story: { has: name => name === 'Park Pumpkin Practice' },
      Engine: { play() {} },
    },
  };
  const inspected = directEntry.inspect(mockRoot, {
    eventId: 'dol-0.5.13.8:halloween:park-pumpkin',
    gameVersion: '0.5.13.8',
    storyStart: 'Park Pumpkin Practice',
  });
  assert.equal(inspected.ok, true);
  assert.deepEqual(inspected.diagnostics, []);

  const runtimeMod = require('../scripts/CE_StoryRuntime.js');
  const runtime = runtimeMod.createRuntime({
    roots: { V: () => ({}), T: () => ({}) },
    gameVersion: () => '0.5.13.9',
    versionPolicy: () => policy,
    passageExists: title => title === 'Park Pumpkin Practice',
    play: () => {},
    passageTitle: event => event?.title,
    on: () => {},
    off: () => {},
    launchTimeoutMs: 0,
  });
  const begun = runtime.begin({
    eventId: 'dol-0.5.13.8:halloween:park-pumpkin',
    gameVersion: '0.5.13.8',
    entryPassage: 'Park Pumpkin Practice',
    storyStart: 'Park Pumpkin Practice',
    writes: [],
    allowedPaths: [],
  });
  assert.equal(begun.ok, true);
  assert.equal(runtime.getPending().status, 'pending-navigation');
  runtime.cancel('cleanup');
});

test('assessHostCapabilities inspects SugarCube/DoL runtime APIs, optional eventPoolOverride, and CEStoryEvents facade dependencies', () => {
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const schema = require('../scripts/CE_StoryRecipeSchema.js');

  const empty = policy.assessHostCapabilities(null);
  assert.equal(empty.ok, false);
  assert.equal(empty.supported, false);
  assert.equal(empty.facadeReady, false);
  assert.deepEqual(empty.missing, [
    'Story.has',
    'Story.get',
    'Engine.play',
    'State.variables',
    'State.temporary',
    'Wikifier',
  ]);
  assert.deepEqual(empty.optionalMissing, ['eventPoolOverride']);
  assert.equal(Object.isFrozen(empty), true);

  const runtimeOnlyHost = {
    SugarCube: {
      Story: { has: () => true, get: () => ({ text: '' }) },
      Engine: { play() {} },
      State: { variables: {}, temporary: {} },
      Wikifier: { wikifyEval() {} },
    },
  };
  const runtimeResult = policy.assessHostCapabilities(runtimeOnlyHost);
  assert.equal(runtimeResult.ok, true);
  assert.equal(runtimeResult.supported, true);
  assert.equal(runtimeResult.capabilities.storyHas, true);
  assert.equal(runtimeResult.capabilities.storyGet, true);
  assert.equal(runtimeResult.capabilities.enginePlay, true);
  assert.equal(runtimeResult.capabilities.stateVariables, true);
  assert.equal(runtimeResult.capabilities.stateTemporary, true);
  assert.equal(runtimeResult.capabilities.wikifier, true);
  assert.equal(runtimeResult.capabilities.eventPoolOverride, false);
  assert.deepEqual(runtimeResult.missing, []);
  assert.deepEqual(runtimeResult.optionalMissing, ['eventPoolOverride']);
  assert.equal(runtimeResult.facadeReady, false);
  assert.equal(runtimeResult.ready, false);

  const fullHost = {
    Story: { has: () => true, get: () => ({ text: '' }) },
    Engine: { play() {} },
    State: { variables: { eventPoolOverride: null }, temporary: {} },
    Wikifier: function Wikifier() {},
    document: {},
    CE_TabManager: { register() {} },
    setup: {
      CEStoryVersionPolicy: policy,
      CEStoryRecipeSchema: schema,
      CEStoryCatalog: { EVENTS: [] },
      CEStoryRuntime: { begin() {} },
      CEStoryDirectEntry: { createEventAdapter() {} },
    },
  };
  const fullResult = policy.assessHostCapabilities(fullHost);
  assert.equal(fullResult.ok, true);
  assert.equal(fullResult.capabilities.eventPoolOverride, true);
  assert.deepEqual(fullResult.optionalMissing, []);
  assert.equal(fullResult.facadeReady, true);
  assert.equal(fullResult.ready, true);
  assert.deepEqual(fullResult.facadeMissing, []);
});
