'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { createFakeHost, FakeElement, createStorage, readJson } = require('./helpers/fake_host');

const ROOT = path.resolve(__dirname, '..');

function loadModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  delete require.cache[fullPath];
  return require(fullPath);
}

test('Slice 1: CE_YanlingSchema normalizes, validates, summarizes declarative Action Yanling and enforces code-free invariants', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');

  assert.equal(Schema.SCHEMA_VERSION, 1);
  assert.deepEqual([...Schema.YANLING_KINDS], ['action', 'watcher', 'guard', 'code']);

  // Valid multi-step Action Yanling
  const normalized = Schema.normalizeYanling({
    name: '  战前一键整备  ',
    kind: 'action',
    pinned: true,
    steps: [
      { blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } },
      { blockId: 'clothing_dry_all', params: {} },
    ],
  });

  assert.equal(normalized.schemaVersion, 1);
  assert.equal(normalized.name, '战前一键整备');
  assert.equal(normalized.kind, 'action');
  assert.equal(normalized.pinned, true);
  assert.equal(typeof normalized.id, 'string');
  assert.ok(normalized.id.length > 0);
  assert.equal(normalized.steps.length, 2);

  const validRes = Schema.validateYanling(normalized);
  assert.equal(validRes.ok, true, `expected valid action, got errors: ${validRes.errors.join('; ')}`);

  // Prototype pollution keys are stripped from step params
  const pollutedInput = JSON.parse(
    '{"name":"测试","kind":"action","steps":[{"blockId":"core_set_stat","params":{"stat":"pain","__proto__":{"polluted":true},"constructor":"bad","value":0}}]}',
  );
  const cleanNormalized = Schema.normalizeYanling(pollutedInput);
  assert.equal(({}).polluted, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(cleanNormalized.steps[0].params, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(cleanNormalized.steps[0].params, 'constructor'), false);

  // Action Yanling rejects empty name, empty steps, and code steps
  assert.equal(Schema.validateYanling({ name: '   ', kind: 'action', steps: [{ blockId: 'clothing_dry_all', params: {} }] }).ok, false);
  assert.equal(Schema.validateYanling({ name: '空步骤', kind: 'action', steps: [] }).ok, false);
  assert.equal(
    Schema.validateYanling({
      name: '非法代码动作',
      kind: 'action',
      steps: [{ blockId: 'code_eval', params: { source: 'V.money = 999' } }],
    }).ok,
    false,
  );

  // Auto-Guard strictly rejects any code step or code source
  const guardWithCodeStep = Schema.validateYanling({
    name: '非法代码守护',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metricId: 'pain', op: '>', value: 50 }],
    steps: [{ blockId: 'code', params: { source: 'alert(1)' } }],
  });
  assert.equal(guardWithCodeStep.ok, false);

  const guardWithCodeSource = Schema.validateYanling({
    name: '非法源码守护',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metricId: 'pain', op: '>', value: 50 }],
    source: 'V.pain = 0;',
    codeMode: 'js',
    steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
  });
  assert.equal(guardWithCodeSource.ok, false);

  // Valid guard and watcher schemas accepted cleanly for downstream #5/#6
  const validGuard = Schema.validateYanling({
    name: '高痛清零守护',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metricId: 'pain', op: '>=', value: 80 }],
    steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
  });
  assert.equal(validGuard.ok, true);

  const validWatcher = Schema.validateYanling({
    name: '疼痛监控',
    kind: 'watcher',
    metric: { metricId: 'pain' },
  });
  assert.equal(validWatcher.ok, true);

  // isSceneJump & summarizeYanling delegate cleanly to registry
  const fakeRegistry = {
    getActionBlock(id) {
      if (id === 'teleport_safe_location') {
        return {
          id,
          executionKind: 'scene-jump',
          summarize: step => `安全传送至 ${step.params.passage}`,
        };
      }
      if (id === 'clothing_dry_all') {
        return {
          id,
          executionKind: 'instant',
          summarize: () => '烘干全部衣物',
        };
      }
      return null;
    },
  };

  const instantAction = Schema.normalizeYanling({
    name: '烘干',
    kind: 'action',
    steps: [{ blockId: 'clothing_dry_all', params: {} }],
  });
  assert.equal(Schema.isSceneJump(instantAction, fakeRegistry), false);
  assert.equal(Schema.getExecutionKind(instantAction, fakeRegistry), 'instant');
  assert.equal(Schema.summarizeYanling(instantAction, fakeRegistry), '烘干全部衣物');

  const jumpAction = Schema.normalizeYanling({
    name: '烘干回卧室',
    kind: 'action',
    steps: [
      { blockId: 'clothing_dry_all', params: {} },
      { blockId: 'teleport_safe_location', params: { passage: 'Bedroom' } },
    ],
  });
  assert.equal(Schema.isSceneJump(jumpAction, fakeRegistry), true);
  assert.equal(Schema.getExecutionKind(jumpAction, fakeRegistry), 'scene-jump');
  assert.equal(Schema.summarizeYanling(jumpAction, fakeRegistry), '烘干全部衣物 → 安全传送至 Bedroom');

  // UMD browser registration via fake host
  const host = createFakeHost();
  host.runScript('scripts/CE_YanlingSchema.js');
  assert.equal(host.setup.CEYanlingSchema.SCHEMA_VERSION, 1);
});

test('Slice 2: CE_YanlingRegistry provides 6 categories of DoL 0.5.13.8 action blocks, Chinese keyword search, and extension points', () => {
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');

  // 1. All 6 core categories exist in canonical order (with downstream #9 categories appended)
  const categories = Registry.getActionCategories();
  assert.deepEqual(
    categories.slice(0, 6).map(c => c.id),
    [
      'core_stats',
      'clothing_items',
      'economy_time',
      'npc_relations',
      'traits_transform',
      'safe_teleport',
    ],
  );

  // 2. Chinese keyword search finds relevant blocks in each category
  assert.ok(Registry.searchActionBlocks('疼痛').some(b => b.id === 'core_set_stat'));
  assert.ok(Registry.searchActionBlocks('烘干').some(b => b.id === 'clothing_dry_all'));
  assert.ok(Registry.searchActionBlocks('修复衣物').some(b => b.id === 'clothing_repair_worn'));
  assert.ok(Registry.searchActionBlocks('喷雾').some(b => b.id === 'item_refill_spray'));
  assert.ok(Registry.searchActionBlocks('金钱').some(b => b.id === 'economy_money'));
  assert.ok(Registry.searchActionBlocks('房租').some(b => b.id === 'economy_bailey_rent'));
  assert.ok(Registry.searchActionBlocks('NPC').some(b => b.id === 'npc_adjust_stat'));
  assert.ok(Registry.searchActionBlocks('好感').some(b => b.id === 'npc_adjust_stat'));
  assert.ok(Registry.searchActionBlocks('转化').some(b => b.id === 'transform_build'));
  assert.ok(Registry.searchActionBlocks('贞操').some(b => b.id === 'trait_chastity_unlock'));
  assert.ok(Registry.searchActionBlocks('传送').some(b => b.id === 'teleport_safe_location'));

  // Build authentic DoL 0.5.13.8 fake host state
  const npcList = [
    { nam: 'Robin', love: 15, lust: 5, dom: 10, rage: 0, trust: 20, jealousy: 0, trauma: 10 },
    { nam: 'Whitney', love: 5, lust: 25, dom: 60, rage: 15, trust: 0, jealousy: 10, trauma: 0 },
  ];
  const npcNames = ['Robin', 'Whitney'];
  let wardrobeOpened = 0;
  const teleportCalls = [];
  const host = createFakeHost({
    V: {
      passage: 'Domus Street',
      timeStamp: 8 * 3600, // 08:00
      pain: 120,
      stress: 4500,
      stressmax: 10000,
      trauma: 1500,
      traumamax: 5000,
      tiredness: 1200,
      arousal: 3000,
      arousalmax: 10000,
      control: 200,
      controlmax: 1000,
      purity: 600,
      awareness: 300,
      drunk: 400,
      drugged: 200,
      hallucinogen: 150,
      oxygen: 400,
      oxygenmax: 1200,
      facebruise: 40,
      upperwet: 180,
      lowerwet: 160,
      underlowerwet: 120,
      underupperwet: 90,
      upperwetstage: 3,
      lowerwetstage: 3,
      underlowerwetstage: 2,
      underupperwetstage: 2,
      worn: {
        upper: { variable: 'hoodie', name: 'hoodie', integrity: 40, integrity_max: 150 },
        lower: { variable: 'jeans', name: 'jeans', integrity: 300, integrity_max: 200 }, // reinforced, must NOT downgrade
        genitals: { variable: 'chastitybelt', name: 'chastity belt', integrity: 200, cursed: 0, type: ['chastity'] },
      },
      spray: 0,
      spraymax: 2,
      condoms: 1,
      player: {
        inventory: { sextoys: {} },
        virginity: { vaginal: false, penile: true, anal: 'Robin', oral: false, kiss: true, handholding: true, temple: false },
      },
      money: 5000, // £50
      rentMoney: 10000, // £100
      rentTime: 2,
      NPCName: npcList,
      NPCNameList: npcNames,
      angelbuild: 10,
      wolfbuild: 0,
      transformationParts: { traits: { fangs: 'disabled' } },
      hypnosis: 4,
      hypnosis_traits: { desire: 2, exhibitionism: 3, deviancy: 1, devotion: 2 },
    },
    setup: {
      NPCNameList: npcNames,
      clothes: {
        upper: [{ variable: 'hoodie', name: 'hoodie', integrity: 150, integrity_max: 150 }],
        lower: [{ variable: 'jeans', name: 'jeans', integrity: 200, integrity_max: 200 }],
        genitals: [{ index: 0, slot: 'genitals', name: 'naked', variable: 'naked', integrity: 0, integrity_max: 0, type: ['naked'] }],
      },
      sextoys: [
        { index: 8, name: 'lube', namecap: 'Lube', type: ['lube'], size: 3, uses: 3, default_colour: 'pink' },
      ],
      CEPortableWardrobe: {
        open() {
          wardrobeOpened += 1;
        },
      },
      CEFullMapTeleport: {
        classifyTeleport: () => ({ action: 'allow' }),
        teleportTo(dest) {
          teleportCalls.push(dest);
          host.V.passage = dest;
          return Promise.resolve({ ok: true });
        },
      },
    },
    globals: {
      C: {
        npc: {
          get Robin() { return npcList[0]; },
          get Whitney() { return npcList[1]; },
        },
      },
    },
    passages: ['Bedroom', 'Orphanage', 'Domus Street', 'High Street', 'Town Hall', 'Lake Shore', 'Wolf Street'],
  });

  // Category 1: Core stats & full recovery
  const setPain = Registry.getActionBlock('core_set_stat');
  assert.equal(setPain.executionKind, 'instant');
  setPain.execute({ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }, host.context);
  assert.equal(host.V.pain, 0);

  const fullRecover = Registry.getActionBlock('core_full_recovery');
  fullRecover.execute({ blockId: 'core_full_recovery', params: { clearBruises: true } }, host.context);
  assert.equal(host.V.stress, 0);
  assert.equal(host.V.trauma, 0);
  assert.equal(host.V.tiredness, 0);
  assert.equal(host.V.arousal, 0);
  assert.equal(host.V.control, 1000);
  assert.equal(host.V.drunk, 0);
  assert.equal(host.V.drugged, 0);
  assert.equal(host.V.hallucinogen, 0);
  assert.equal(host.V.oxygen, 1200);
  assert.equal(host.V.facebruise, 0);

  // Category 2: Clothing & items
  Registry.getActionBlock('clothing_dry_all').execute({ blockId: 'clothing_dry_all', params: {} }, host.context);
  assert.equal(host.V.upperwet, 0);
  assert.equal(host.V.lowerwet, 0);
  assert.equal(host.V.underlowerwet, 0);
  assert.equal(host.V.underupperwet, 0);
  assert.equal(host.V.upperwetstage, 0);
  assert.equal(host.V.lowerwetstage, 0);

  Registry.getActionBlock('clothing_repair_worn').execute({ blockId: 'clothing_repair_worn', params: { slot: 'all' } }, host.context);
  assert.equal(host.V.worn.upper.integrity, 150);
  assert.equal(host.V.worn.lower.integrity, 300, 'reinforced clothing integrity must not be downgraded');

  Registry.getActionBlock('item_refill_spray').execute({ blockId: 'item_refill_spray', params: { mode: 'refill', amount: 3 } }, host.context);
  assert.equal(host.V.spraymax, 3);
  assert.equal(host.V.spray, 3);

  Registry.getActionBlock('item_condoms').execute({ blockId: 'item_condoms', params: { mode: 'add', amount: 5 } }, host.context);
  assert.equal(host.V.condoms, 6);

  Registry.getActionBlock('item_lube').execute({ blockId: 'item_lube', params: { bottles: 2 } }, host.context);
  assert.equal(host.V.player.inventory.sextoys.lube.length, 2);
  assert.equal(host.V.player.inventory.sextoys.lube[0].uses, 3);
  assert.equal(host.V.player.inventory.sextoys.lube[0].carried, true);

  Registry.getActionBlock('item_open_wardrobe').execute({ blockId: 'item_open_wardrobe', params: {} }, host.context);
  assert.equal(wardrobeOpened, 1);

  // Category 3: Economy & Time
  Registry.getActionBlock('economy_money').execute({ blockId: 'economy_money', params: { mode: 'add', pounds: 250 } }, host.context);
  assert.equal(host.V.money, 30000, '£50 + £250 = £300 = 30000 pence');

  Registry.getActionBlock('economy_bailey_rent').execute({ blockId: 'economy_bailey_rent', params: { mode: 'clear_rent', amount: 0 } }, host.context);
  assert.equal(host.V.rentMoney, 0);
  Registry.getActionBlock('economy_bailey_rent').execute({ blockId: 'economy_bailey_rent', params: { mode: 'extend_days', amount: 7 } }, host.context);
  assert.equal(host.V.rentTime, 9);

  Registry.getActionBlock('time_advance').execute({ blockId: 'time_advance', params: { hours: 1, minutes: 30 } }, host.context);
  assert.equal(host.V.timeStamp, (8 * 3600) + (90 * 60));

  Registry.getActionBlock('time_set_clock').execute({ blockId: 'time_set_clock', params: { hour: 14, minute: 15 } }, host.context);
  assert.equal(host.Time.hour, 14);
  assert.equal(host.Time.minute, 15);

  // Category 4: NPC relations
  Registry.getActionBlock('npc_adjust_stat').execute(
    { blockId: 'npc_adjust_stat', params: { npc: 'Robin', stat: 'love', mode: 'delta', value: 35 } },
    host.context,
  );
  assert.equal(npcList[0].love, 50);

  // Category 5: Transformations, traits & chastity
  Registry.getActionBlock('transform_build').execute(
    { blockId: 'transform_build', params: { transform: 'angelbuild', mode: 'set', value: 50 } },
    host.context,
  );
  assert.equal(host.V.angelbuild, 50);

  Registry.getActionBlock('trait_chastity_unlock').execute({ blockId: 'trait_chastity_unlock', params: {} }, host.context);
  assert.equal(host.V.worn.genitals.name, 'naked');

  Registry.getActionBlock('trait_fangs').execute({ blockId: 'trait_fangs', params: { state: 'default' } }, host.context);
  assert.equal(host.V.transformationParts.traits.fangs, 'default');

  Registry.getActionBlock('trait_clear_hypnosis').execute({ blockId: 'trait_clear_hypnosis', params: { target: 'all' } }, host.context);
  assert.equal(host.V.hypnosis, 0);
  assert.deepEqual(host.V.hypnosis_traits, {});

  Registry.getActionBlock('trait_restore_virginity').execute({ blockId: 'trait_restore_virginity', params: { target: 'all' } }, host.context);
  assert.equal(host.V.player.virginity.vaginal, true);
  assert.equal(host.V.player.virginity.anal, true);
  assert.equal(host.V.player.virginity.temple, true);

  // Category 6: Safe teleport (marked scene-jump)
  const tpBlock = Registry.getActionBlock('teleport_safe_location');
  assert.equal(tpBlock.executionKind, 'scene-jump');
  tpBlock.execute({ blockId: 'teleport_safe_location', params: { passage: 'Lake Shore' } }, host.context);
  assert.deepEqual(teleportCalls, ['Lake Shore']);
  assert.equal(host.V.passage, 'Lake Shore');

  // Extension points for #5 (metrics) and #9 (custom action blocks)
  Registry.registerMetric({
    id: 'test_pain_metric',
    category: 'core_stats',
    label: '测试疼痛',
    read: h => h.V.pain,
    format: val => `${val}/200`,
  });
  const painReading = Registry.readMetric({ metricId: 'test_pain_metric' }, host.context);
  assert.equal(painReading.ok, true);
  assert.equal(painReading.missing, false);
  assert.equal(painReading.value, 0);
  assert.equal(painReading.display, '0/200');
  assert.equal(Registry.formatMetricValue({ metricId: 'test_pain_metric' }, 0), '0/200');
  Registry.unregisterMetric('test_pain_metric');

  Registry.registerActionBlock({
    id: 'test_ext_block',
    category: 'core_stats',
    title: '扩展测试积木',
    description: '用于验证扩展点',
    executionKind: 'instant',
    params: [],
    capturePaths: () => [],
    summarize: () => '执行扩展测试',
    execute: () => ({ ok: true, changes: ['扩展生效'] }),
  });
  assert.ok(Registry.getActionBlock('test_ext_block'));
  Registry.unregisterActionBlock('test_ext_block');
});

test('Slice 3: CE_YanlingRuntime executes ordered multi-step combos, generates Chinese change feedback, accurately undoes instant actions, and marks scene-jump non-undoable', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');

  const npcList = [{ nam: 'Robin', love: 20, lust: 0, dom: 0, rage: 0, trust: 10, jealousy: 0, trauma: 0 }];
  const originalGenitals = {
    variable: 'goldchastitybelt',
    name: 'gold chastity belt',
    integrity: 400,
    cursed: 0,
    type: ['chastity'],
  };

  let sandboxActive = false;
  const host = createFakeHost({
    V: {
      passage: 'Domus Street',
      combat: 0,
      pain: 140,
      stress: 4000,
      stressmax: 10000,
      upperwet: 180,
      lowerwet: 150,
      underlowerwet: 100,
      underupperwet: 80,
      upperwetstage: 3,
      lowerwetstage: 3,
      underlowerwetstage: 2,
      underupperwetstage: 2,
      spray: 0,
      spraymax: 1,
      worn: {
        genitals: structuredClone(originalGenitals),
      },
      player: { inventory: { sextoys: {} } },
      NPCName: npcList,
      NPCNameList: ['Robin'],
    },
    setup: {
      CEYanlingSchema: Schema,
      CEYanlingRegistry: Registry,
      NPCNameList: ['Robin'],
      CEStorySandbox: {
        isActive: () => sandboxActive,
      },
    },
    passages: ['Domus Street', 'Bedroom', 'Lake Shore'],
  });

  const runtime = RuntimeMod.createRuntime({ schema: Schema, registry: Registry, host: host.context });
  assert.equal(runtime.canUndo(), false);

  // Ordered combo touching the same variable twice (pain = 50 -> pain - 50 = 0),
  // plus drying, spray refill, chastity unlock, NPC love, and creating a new lube key
  const combo = Schema.normalizeYanling({
    name: '战前一键整备',
    kind: 'action',
    steps: [
      { blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 50 } },
      { blockId: 'core_set_stat', params: { stat: 'pain', mode: 'delta', value: -50 } },
      { blockId: 'clothing_dry_all', params: {} },
      { blockId: 'item_refill_spray', params: { mode: 'refill', amount: 3 } },
      { blockId: 'trait_chastity_unlock', params: {} },
      { blockId: 'npc_adjust_stat', params: { npc: 'Robin', stat: 'love', mode: 'delta', value: 30 } },
      { blockId: 'item_lube', params: { bottles: 1 } },
    ],
  });

  const res = runtime.executeAction(combo, { host: host.context });
  assert.equal(res.ok, true);
  assert.equal(res.executionKind, 'instant');
  assert.equal(res.undoable, true);
  assert.equal(runtime.canUndo(), true);
  assert.equal(runtime.getLastResult().actionName, '战前一键整备');
  assert.ok(res.summary.includes('战前一键整备'));
  assert.ok(res.summary.includes('烘干'));

  // Verify mutations occurred in order
  assert.equal(host.V.pain, 0);
  assert.equal(host.V.upperwet, 0);
  assert.equal(host.V.upperwetstage, 0);
  assert.equal(host.V.spray, 3);
  assert.equal(host.V.spraymax, 3);
  assert.equal(host.V.worn.genitals.name, 'naked');
  assert.equal(npcList[0].love, 50);
  assert.equal(host.V.player.inventory.sextoys.lube.length, 1);

  // Single-step Undo precisely restores EVERY variable to pre-combo snapshot
  const undoRes = runtime.undoLastAction(host.context);
  assert.equal(undoRes.ok, true);
  assert.equal(runtime.canUndo(), false, 'single-step Undo must clear buffer after restoring');
  assert.equal(host.V.pain, 140, 'pain must restore to value BEFORE step 1 (140), not intermediate step value (50)');
  assert.equal(host.V.upperwet, 180);
  assert.equal(host.V.upperwetstage, 3);
  assert.equal(host.V.spray, 0);
  assert.equal(host.V.spraymax, 1);
  assert.deepEqual(host.V.worn.genitals, originalGenitals);
  assert.equal(npcList[0].love, 20);
  assert.equal(
    Object.prototype.hasOwnProperty.call(host.V.player.inventory.sextoys, 'lube'),
    false,
    'newly created property must be removed on Undo',
  );

  // Second Undo fails gracefully
  const secondUndo = runtime.undoLastAction(host.context);
  assert.equal(secondUndo.ok, false);

  // Execute another instant action so undo buffer is populated, then execute a scene-jump action
  runtime.executeAction(
    Schema.normalizeYanling({
      name: '清痛',
      kind: 'action',
      steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
    }),
    { host: host.context },
  );
  assert.equal(runtime.canUndo(), true);

  const jumpAction = Schema.normalizeYanling({
    name: '一键回卧室',
    kind: 'action',
    steps: [
      { blockId: 'clothing_dry_all', params: {} },
      { blockId: 'teleport_safe_location', params: { passage: 'Bedroom' } },
    ],
  });

  // Combat/sandbox confirmation guardrail cancels jump without modifying state when declined
  host.V.combat = 1;
  let confirmCalls = 0;
  const cancelledRes = runtime.executeAction(jumpAction, {
    host: host.context,
    confirmSceneJump: () => {
      confirmCalls += 1;
      return false;
    },
  });
  assert.equal(confirmCalls, 1);
  assert.equal(cancelledRes.ok, false);
  assert.equal(cancelledRes.cancelled, true);
  assert.equal(host.V.passage, 'Domus Street');
  assert.equal(host.V.upperwet, 180, 'cancelled scene-jump combo must not run earlier steps');
  assert.equal(runtime.canUndo(), true, 'cancelled scene-jump must not erase prior Undo buffer');

  // Sandbox active also triggers guardrail; confirming proceeds and clears Undo
  host.V.combat = 0;
  sandboxActive = true;
  const confirmedRes = runtime.executeAction(jumpAction, {
    host: host.context,
    confirmSceneJump: () => {
      confirmCalls += 1;
      return true;
    },
  });
  assert.equal(confirmCalls, 2);
  assert.equal(confirmedRes.ok, true);
  assert.equal(confirmedRes.executionKind, 'scene-jump');
  assert.equal(confirmedRes.undoable, false);
  assert.equal(runtime.canUndo(), false, 'scene-jump must clear Undo buffer');
  assert.equal(host.V.passage, 'Bedroom');
  assert.ok(confirmedRes.summary.includes('无法') || confirmedRes.summary.includes('不可'));
});

test('Slice 4: CE_YanlingStore persists cross-save in localStorage["CE_Yanling_v1"], recovers from corruption/quota errors, and is untouched by clearCEVars()', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const StoreMod = loadModule('scripts/CE_YanlingStore.js');

  assert.equal(StoreMod.STORAGE_KEY, 'CE_Yanling_v1');

  const storage = createStorage();
  const store = StoreMod.createStore({ storage, schema: Schema, registry: Registry });
  assert.equal(store.getStatus().storageMode, 'localStorage');
  assert.equal(store.getStatus().recoveredFromCorruption, false);
  assert.deepEqual(store.list(), []);

  // Create two Action Yanling items
  const r1 = store.create({
    name: '清痛烘干',
    kind: 'action',
    pinned: true,
    steps: [
      { blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } },
      { blockId: 'clothing_dry_all', params: {} },
    ],
  });
  assert.equal(r1.ok, true);

  const r2 = store.create({
    name: '补满喷雾',
    kind: 'action',
    pinned: false,
    steps: [{ blockId: 'item_refill_spray', params: { mode: 'refill', amount: 3 } }],
  });
  assert.equal(r2.ok, true);

  assert.deepEqual(store.list().map(i => i.name), ['清痛烘干', '补满喷雾']);

  // Move up / down ordering
  assert.equal(store.moveUp(r2.item.id).moved, true);
  assert.deepEqual(store.list().map(i => i.name), ['补满喷雾', '清痛烘干']);
  assert.equal(store.moveDown(r2.item.id).moved, true);
  assert.deepEqual(store.list().map(i => i.name), ['清痛烘干', '补满喷雾']);

  // Toggle pin, update, duplicate
  const pinRes = store.togglePin(r2.item.id);
  assert.equal(pinRes.ok, true);
  assert.equal(pinRes.item.pinned, true);
  assert.equal(store.list({ pinned: true }).length, 2);

  const updRes = store.update(r2.item.id, { name: '补满防狼喷雾' });
  assert.equal(updRes.ok, true);
  assert.equal(store.get(r2.item.id).name, '补满防狼喷雾');

  const dupRes = store.duplicate(r2.item.id);
  assert.equal(dupRes.ok, true);
  assert.notEqual(dupRes.item.id, r2.item.id);
  assert.ok(dupRes.item.name.startsWith('补满防狼喷雾'));
  assert.equal(dupRes.item.pinned, false);
  assert.equal(store.list().length, 3);

  // Prefs persistence
  store.setPrefs({ activeView: 'mine', globalGuardPaused: true });
  assert.equal(store.getPrefs().globalGuardPaused, true);
  assert.equal(store.isGlobalGuardPaused(), true);

  // Verify persistence in localStorage["CE_Yanling_v1"] survives reload & cross-save switch
  const rawStored = storage.getItem('CE_Yanling_v1');
  assert.ok(rawStored && rawStored.includes('补满防狼喷雾'));

  const host = createFakeHost({
    V: {
      passage: 'Bedroom',
      cccheat: ['legacy-code'],
      cccheat_name: ['旧言灵'],
      swich_yanling: 1,
      money: 1234,
    },
    localStorage: storage,
  });
  host.runScript('scripts/clearCEVars.js');
  host.runScript('scripts/CE_YanlingSchema.js');
  host.runScript('scripts/CE_YanlingRegistry.js');
  host.runScript('scripts/CE_YanlingStore.js');

  assert.equal(host.setup.CEYanlingStore.list().length, 3);

  // Running clearCEVars() clears save-scoped legacy vars, NEVER localStorage["CE_Yanling_v1"]
  host.context.clearCEVars();
  assert.equal(host.V.cccheat, undefined);
  assert.equal(host.V.swich_yanling, undefined);
  assert.equal(host.V.money, 1234);
  assert.equal(storage.getItem('CE_Yanling_v1'), rawStored);
  assert.equal(host.setup.CEYanlingStore.reload().length, 3);

  // Switching to a completely fresh save retains global Yanling library
  host.State.variables = { passage: 'Orphanage', money: 0 };
  assert.equal(host.setup.CEYanlingStore.list().length, 3);

  // Remove & resetAll
  assert.equal(store.remove(dupRes.item.id).ok, true);
  assert.equal(store.list().length, 2);
  store.resetAll();
  assert.deepEqual(store.list(), []);

  // Corrupted JSON recovery
  const corruptStorage = createStorage({ CE_Yanling_v1: '{not-valid-json!!!' });
  const recoveredStore = StoreMod.createStore({ storage: corruptStorage, schema: Schema, registry: Registry });
  assert.equal(recoveredStore.getStatus().recoveredFromCorruption, true);
  assert.deepEqual(recoveredStore.list(), []);
  assert.equal(
    recoveredStore.create({
      name: '恢复后新建',
      kind: 'action',
      steps: [{ blockId: 'clothing_dry_all', params: {} }],
    }).ok,
    true,
  );
  assert.equal(recoveredStore.list().length, 1);

  // QuotaExceeded / SecurityError in-memory fallback
  const throwingStorage = {
    getItem() {
      const err = new Error('Access denied');
      err.name = 'SecurityError';
      throw err;
    },
    setItem() {
      const err = new Error('Storage quota exceeded');
      err.name = 'QuotaExceededError';
      throw err;
    },
    removeItem() {
      throw new Error('blocked');
    },
  };
  const fallbackStore = StoreMod.createStore({ storage: throwingStorage, schema: Schema, registry: Registry });
  assert.equal(fallbackStore.getStatus().storageMode, 'memory-fallback');
  const fbCreate = fallbackStore.create({
    name: '内存兜底言灵',
    kind: 'action',
    steps: [{ blockId: 'clothing_dry_all', params: {} }],
  });
  assert.equal(fbCreate.ok, true);
  assert.equal(fallbackStore.list().length, 1);
  assert.equal(fallbackStore.getStatus().storageMode, 'memory-fallback');
});

function createStrictDom() {
  class StrictEl {
    constructor(tagName) {
      this.tagName = String(tagName || 'div').toUpperCase();
      this.id = '';
      this.className = '';
      this.type = '';
      this.name = '';
      this.placeholder = '';
      this.value = '';
      this.checked = false;
      this.disabled = false;
      this.title = '';
      this.style = {};
      this.children = [];
      this.parentNode = null;
      this.attributes = new Map();
      this._listeners = new Map();
      this._text = '';
      this.onclick = null;
      this.oninput = null;
      this.onchange = null;
    }

    get firstChild() {
      return this.children.length > 0 ? this.children[0] : null;
    }

    get textContent() {
      if (this.children.length === 0) return this._text;
      return this._text + this.children.map(c => c.textContent).join('');
    }

    set textContent(val) {
      for (const c of this.children) c.parentNode = null;
      this.children = [];
      this._text = val === null || val === undefined ? '' : String(val);
    }

    set innerHTML(val) {
      if (val !== '' && val !== null && val !== undefined) {
        throw new Error(`XSS violation: non-empty innerHTML assignment forbidden: ${String(val)}`);
      }
      for (const c of this.children) c.parentNode = null;
      this.children = [];
      this._text = '';
    }

    setAttribute(k, v) {
      const key = String(k);
      const strVal = String(v);
      this.attributes.set(key, strVal);
      if (key === 'id') this.id = strVal;
      if (key === 'class') this.className = strVal;
    }

    getAttribute(k) {
      const key = String(k);
      if (key === 'id' && this.id) return this.id;
      if (key === 'class' && this.className) return this.className;
      return this.attributes.has(key) ? this.attributes.get(key) : null;
    }

    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.children.push(child);
      return child;
    }

    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx !== -1) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }

    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, []);
      this._listeners.get(type).push(fn);
    }

    dispatchEvent(ev) {
      const event = Object.assign({ target: this, currentTarget: this, preventDefault() {} }, ev);
      const list = this._listeners.get(event.type) || [];
      for (const fn of list.slice()) fn(event);
      const prop = this[`on${event.type}`];
      if (typeof prop === 'function') prop(event);
    }

    click() {
      if (this.disabled) return;
      this.dispatchEvent({ type: 'click' });
    }

    setInput(val) {
      this.value = String(val);
      this.dispatchEvent({ type: 'input' });
    }

    setChange(val) {
      this.value = String(val);
      this.dispatchEvent({ type: 'change' });
    }

    setChecked(flag) {
      this.checked = Boolean(flag);
      this.dispatchEvent({ type: 'change' });
    }

    matches(selector) {
      const sel = String(selector || '').trim();
      const parts = sel.match(/^(?:[a-zA-Z0-9_-]+)?(?:#[a-zA-Z0-9_-]+|\.[a-zA-Z0-9_-]+|\[[^\]]+\])*$/);
      if (!parts) return false;
      const tagMatch = sel.match(/^([a-zA-Z0-9_-]+)/);
      if (tagMatch && this.tagName !== tagMatch[1].toUpperCase()) return false;
      const idMatch = sel.match(/#([a-zA-Z0-9_-]+)/);
      if (idMatch && this.id !== idMatch[1]) return false;
      const clsMatches = [...sel.matchAll(/\.([a-zA-Z0-9_-]+)/g)];
      const classSet = new Set(String(this.className || '').split(/\s+/).filter(Boolean));
      for (const m of clsMatches) {
        if (!classSet.has(m[1])) return false;
      }
      const attrMatches = [...sel.matchAll(/\[([^\]=]+)(?:="([^"]*)")?\]/g)];
      for (const m of attrMatches) {
        const attrVal = this.getAttribute(m[1]);
        if (m[2] !== undefined) {
          if (attrVal !== m[2]) return false;
        } else if (attrVal === null) {
          return false;
        }
      }
      return true;
    }

    querySelectorAll(selector) {
      const chain = String(selector || '').trim().split(/\s+/).filter(Boolean);
      if (chain.length === 0) return [];
      const findMatching = (roots, singleSel) => {
        const found = [];
        const seen = new Set();
        const walk = node => {
          for (const child of node.children) {
            if (child.matches(singleSel) && !seen.has(child)) {
              seen.add(child);
              found.push(child);
            }
            walk(child);
          }
        };
        for (const r of roots) walk(r);
        return found;
      };
      let current = [this];
      for (const part of chain) {
        current = findMatching(current, part);
      }
      return current;
    }

    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    }
  }

  const body = new StrictEl('body');
  return {
    StrictEl,
    document: {
      body,
      createElement: tag => new StrictEl(tag),
      getElementById: id => body.querySelector(`#${id}`),
      querySelector: sel => body.querySelector(sel),
      querySelectorAll: sel => body.querySelectorAll(sel),
    },
  };
}

test('Slice 5: CE_YanlingUI main panel supports zero-code multi-step Block Builder, IME-safe search, live summary, card CRUD, execution feedback & Undo', () => {
  const { document: doc } = createStrictDom();
  const storage = createStorage();
  const host = createFakeHost({
    document: doc,
    localStorage: storage,
    V: {
      passage: 'Domus Street',
      pain: 110,
      stress: 3500,
      stressmax: 10000,
      upperwet: 160,
      lowerwet: 140,
      underlowerwet: 80,
      underupperwet: 60,
      upperwetstage: 3,
      lowerwetstage: 2,
      underlowerwetstage: 1,
      underupperwetstage: 1,
      spray: 0,
      spraymax: 2,
    },
    passages: ['Domus Street', 'Bedroom', 'Lake Shore'],
  });

  host.runScript('scripts/CE_YanlingSchema.js');
  host.runScript('scripts/CE_YanlingRegistry.js');
  host.runScript('scripts/CE_YanlingRuntime.js');
  host.runScript('scripts/CE_YanlingStore.js');
  host.runScript('scripts/CE_YanlingUI.js');

  const panelRoot = doc.createElement('div');
  panelRoot.id = 'CE-yanling-panel-root';
  doc.body.appendChild(panelRoot);

  host.setup.CEYanlingUI.renderMainPanel(panelRoot, host.context);

  // View navigation shell exists with expected tabs
  const navButtons = panelRoot.querySelectorAll('button[data-view]');
  assert.deepEqual(navButtons.map(b => b.getAttribute('data-view')), ['mine', 'presets', 'share']);
  assert.ok(panelRoot.textContent.includes('我的言灵'));
  assert.ok(panelRoot.textContent.includes('预设言灵库'));
  assert.ok(panelRoot.textContent.includes('导入 / 导出'));

  // Empty state guide offers creating first Action Yanling
  const newBtn = panelRoot.querySelector('button[data-action="new-action"]');
  assert.ok(newBtn, 'new Action Yanling button must exist');
  newBtn.click();

  // Block search input stays the exact same DOM node across typing (preserves focus / IME)
  const blockSearch = panelRoot.querySelector('input[data-role="block-search"]');
  assert.ok(blockSearch, 'block search input must exist in builder');
  blockSearch.setInput('烘干');
  assert.equal(panelRoot.querySelector('input[data-role="block-search"]'), blockSearch, 'search input node must stay mounted across filter updates');
  assert.ok(panelRoot.querySelector('button[data-action="add-step"][data-block-id="clothing_dry_all"]'));

  // Add step 1: dry clothes
  panelRoot.querySelector('button[data-action="add-step"][data-block-id="clothing_dry_all"]').click();

  // Search for spray & add step 2
  blockSearch.setInput('喷雾');
  panelRoot.querySelector('button[data-action="add-step"][data-block-id="item_refill_spray"]').click();

  // Search for pain & add step 3, then move step 3 up to step 2
  blockSearch.setInput('疼痛');
  panelRoot.querySelector('button[data-action="add-step"][data-block-id="core_set_stat"]').click();

  // Live Chinese summary preview updates accurately
  const previewBeforeMove = panelRoot.querySelector('.CE-yanling-summary-preview').textContent;
  assert.ok(previewBeforeMove.includes('烘干全部衣物'));
  assert.ok(previewBeforeMove.includes('防狼喷雾'));
  assert.ok(previewBeforeMove.includes('疼痛 设为 0'));

  // Reorder step 2 (index 2: pain) up to index 1
  const stepUpBtns = panelRoot.querySelectorAll('button[data-action="step-up"]');
  stepUpBtns[2].click();
  const previewAfterMove = panelRoot.querySelector('.CE-yanling-summary-preview').textContent;
  assert.ok(previewAfterMove.indexOf('疼痛 设为 0') < previewAfterMove.indexOf('防狼喷雾'));

  // Fill name, pin to sidebar, save
  const nameInput = panelRoot.querySelector('input[data-field="name"]');
  nameInput.setInput('战前急救连招');
  const pinCheckbox = panelRoot.querySelector('input[data-field="pinned"]');
  pinCheckbox.setChecked(true);
  panelRoot.querySelector('button[data-action="save-builder"]').click();

  // Card list renders saved Action Yanling with 即时生效 badge & Chinese summary
  const cards = panelRoot.querySelectorAll('.CE-yanling-card');
  assert.equal(cards.length, 1);
  assert.ok(cards[0].textContent.includes('战前急救连招'));
  assert.ok(cards[0].textContent.includes('即时生效'));
  assert.ok(cards[0].textContent.includes('烘干全部衣物'));

  // Execute from card -> state changes, feedback toast & Undo button appear
  cards[0].querySelector('button[data-action="execute"]').click();
  assert.equal(host.V.pain, 0);
  assert.equal(host.V.upperwet, 0);
  assert.equal(host.V.spray, 3);
  const feedback = panelRoot.querySelector('.CE-yanling-feedback');
  assert.ok(feedback.textContent.includes('战前急救连招'));
  const undoBtn = panelRoot.querySelector('button[data-action="undo"]');
  assert.ok(undoBtn, 'Undo button must appear after instant action execution');

  // Click Undo -> restores exact pre-execution state
  undoBtn.click();
  assert.equal(host.V.pain, 110);
  assert.equal(host.V.upperwet, 160);
  assert.equal(host.V.spray, 0);
  assert.equal(panelRoot.querySelector('button[data-action="undo"]'), null, 'Undo button disappears after single-step Undo');

  // Duplicate, move up/down, toggle pin, edit, delete from cards
  cards[0].querySelector('button[data-action="duplicate"]').click();
  assert.equal(panelRoot.querySelectorAll('.CE-yanling-card').length, 2);

  const cardsAfterDup = panelRoot.querySelectorAll('.CE-yanling-card');
  cardsAfterDup[1].querySelector('button[data-action="move-up"]').click();
  const titlesAfterMove = panelRoot.querySelectorAll('.CE-yanling-card-title').map(el => el.textContent);
  assert.ok(titlesAfterMove[0].includes('副本'));

  // Create a scene-jump Action Yanling and verify 触发场景 badge
  panelRoot.querySelector('button[data-action="new-action"]').click();
  panelRoot.querySelector('input[data-role="block-search"]').setInput('传送');
  panelRoot.querySelector('button[data-action="add-step"][data-block-id="teleport_safe_location"]').click();
  panelRoot.querySelector('input[data-field="name"]').setInput('秒回卧室');
  panelRoot.querySelector('button[data-action="save-builder"]').click();

  const jumpCard = panelRoot.querySelectorAll('.CE-yanling-card').find(c => c.textContent.includes('秒回卧室'));
  assert.ok(jumpCard.textContent.includes('触发场景'));
  jumpCard.querySelector('button[data-action="execute"]').click();
  assert.equal(host.V.passage, 'Bedroom');
  assert.equal(panelRoot.querySelector('button[data-action="undo"]'), null, 'scene-jump must not offer Undo');

  // Delete card
  jumpCard.querySelector('button[data-action="delete"]').click();
  assert.equal(panelRoot.querySelectorAll('.CE-yanling-card').length, 2);
});

test('Slice 6: Sidebar light view syncs pinned actions, handles standalone vs CE_yanling.twee mount, enforces XSS baseline, and matches boot.json order', () => {
  // 1. Verify boot.json load order after CE_StoryEventsTab.js
  const boot = readJson('boot.json');
  const scripts = boot.scriptFileList;
  const storyTabIdx = scripts.indexOf('scripts/CE_StoryEventsTab.js');
  assert.ok(storyTabIdx >= 0);
  const expectedOrder = [
    'scripts/CE_YanlingSchema.js',
    'scripts/CE_YanlingRegistry.js',
    'scripts/CE_YanlingRuntime.js',
    'scripts/CE_YanlingStore.js',
    'scripts/CE_YanlingUI.js',
  ];
  let prevIdx = storyTabIdx;
  for (const rel of expectedOrder) {
    const idx = scripts.indexOf(rel);
    assert.ok(idx > prevIdx, `${rel} must be loaded after previous dependency in boot.json`);
    prevIdx = idx;
  }

  // 2. End-to-end sidebar light view + XSS attack payloads
  const { document: doc } = createStrictDom();
  const storage = createStorage();
  let iconClicked = 0;
  const host = createFakeHost({
    document: doc,
    localStorage: storage,
    V: {
      passage: 'Domus Street',
      pain: 95,
      upperwet: 180,
      CE_LastTab: 'statControl',
    },
    globals: {
      CEiconClicked() {
        iconClicked += 1;
      },
    },
  });

  for (const rel of expectedOrder) {
    host.runScript(rel);
  }

  const xssName = '<img src="x" onerror="globalThis.__pwn=1"><<run globalThis.__macroPwn=1>>恶意言灵';
  const xssDesc = '<script>globalThis.__scriptPwn=1</script>描述';
  const created = host.setup.CEYanlingStore.create({
    name: xssName,
    description: xssDesc,
    kind: 'action',
    pinned: true,
    steps: [
      { blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } },
      { blockId: 'clothing_dry_all', params: {} },
    ],
  });
  assert.equal(created.ok, true);

  // Render main panel with malicious name/desc -> zero innerHTML, zero Wikifier, zero XSS
  const panelRoot = doc.createElement('div');
  panelRoot.id = 'CE-yanling-panel-root';
  doc.body.appendChild(panelRoot);
  host.setup.CEYanlingUI.renderMainPanel(panelRoot, host.context);
  assert.equal(host.wikified.length, 0);
  assert.equal(host.context.__pwn, undefined);
  assert.equal(host.context.__macroPwn, undefined);
  assert.equal(host.context.__scriptPwn, undefined);
  assert.equal(panelRoot.querySelectorAll('img').length, 0);
  assert.equal(panelRoot.querySelectorAll('script').length, 0);
  assert.ok(panelRoot.textContent.includes('恶意言灵'));

  // 3. Mounted inside .CE-yanling-sidebar (CE_yanling.twee style) with sibling .CE-yanling-sidebar-actions -> must NOT duplicate 管理言灵
  const wrapper = doc.createElement('div');
  wrapper.className = 'CE-yanling-sidebar';
  const sidebarRoot = doc.createElement('div');
  sidebarRoot.id = 'CE-yanling-sidebar-root';
  wrapper.appendChild(sidebarRoot);
  const siblingActions = doc.createElement('div');
  siblingActions.className = 'CE-yanling-sidebar-actions';
  const siblingManageBtn = doc.createElement('button');
  siblingManageBtn.textContent = '管理言灵';
  siblingActions.appendChild(siblingManageBtn);
  wrapper.appendChild(siblingActions);
  doc.body.appendChild(wrapper);

  host.setup.CEYanlingUI.renderSidebar(sidebarRoot, host.context);
  assert.equal(wrapper.querySelectorAll('.CE-yanling-sidebar-actions').length, 1, 'must not duplicate 管理言灵 when sibling exists');
  assert.equal(sidebarRoot.querySelectorAll('input').length, 0, 'sidebar must not contain inline edit inputs');
  assert.equal(sidebarRoot.querySelectorAll('textarea').length, 0);
  assert.equal(sidebarRoot.querySelectorAll('select').length, 0);

  // Clicking pinned action button in sidebar executes & shows feedback + quick Undo
  const sidebarBtns = sidebarRoot.querySelectorAll('button.CE-yanling-sidebar-btn');
  assert.equal(sidebarBtns.length, 1);
  assert.ok(sidebarBtns[0].textContent.includes('恶意言灵'));
  sidebarBtns[0].click();
  assert.equal(host.V.pain, 0);
  assert.equal(host.V.upperwet, 0);
  assert.ok(sidebarRoot.querySelector('.CE-yanling-sidebar-feedback').textContent.includes('疼痛'));

  // Triggering :passagedisplay refreshes sidebar cleanly
  host.setup.CEYanlingStore.create({
    name: '新钉选动作',
    kind: 'action',
    pinned: true,
    steps: [{ blockId: 'item_refill_spray', params: { mode: 'refill', amount: 2 } }],
  });
  host.trigger(':passagedisplay');
  assert.equal(sidebarRoot.querySelectorAll('button.CE-yanling-sidebar-btn').length, 2);

  // 4. Standalone renderSidebar (no sibling .CE-yanling-sidebar-actions) renders clickable 管理言灵 button
  const standaloneRoot = doc.createElement('div');
  standaloneRoot.id = 'CE-yanling-standalone-sidebar';
  doc.body.appendChild(standaloneRoot);
  host.setup.CEYanlingUI.renderSidebar(standaloneRoot, host.context);

  const manageBtn = standaloneRoot.querySelector('.CE-yanling-sidebar-actions button');
  assert.ok(manageBtn, 'standalone renderSidebar must include 管理言灵 button');
  assert.equal(manageBtn.textContent.trim(), '管理言灵');
  manageBtn.click();
  assert.equal(host.V.CE_LastTab, 'yanling');
  assert.equal(iconClicked, 1);
});

test('Slice 7: Edit flow, sidebar quick-Undo, builder validation, downstream UI extension hooks, and lazy :storyready registration', () => {
  // 1. Lazy :storyready registration for all 5 modules when setup is absent at load time
  const lazyHost = createFakeHost({ setup: undefined });
  const modules = [
    ['scripts/CE_YanlingSchema.js', 'CEYanlingSchema'],
    ['scripts/CE_YanlingRegistry.js', 'CEYanlingRegistry'],
    ['scripts/CE_YanlingRuntime.js', 'CEYanlingRuntime'],
    ['scripts/CE_YanlingStore.js', 'CEYanlingStore'],
    ['scripts/CE_YanlingUI.js', 'CEYanlingUI'],
  ];
  for (const [rel] of modules) {
    lazyHost.runScript(rel);
  }
  lazyHost.context.setup = {};
  lazyHost.trigger(':storyready');
  for (const [, globalKey] of modules) {
    assert.ok(lazyHost.context.setup[globalKey], `${globalKey} must lazy-register on :storyready`);
  }

  // 2. Edit flow + validation + sidebar quick-Undo + extension hooks
  const { document: doc } = createStrictDom();
  const host = createFakeHost({
    document: doc,
    localStorage: createStorage(),
    V: {
      passage: 'Bedroom',
      pain: 80,
      stress: 2000,
      stressmax: 10000,
    },
  });
  for (const [rel] of modules) host.runScript(rel);

  const panelRoot = doc.createElement('div');
  panelRoot.id = 'CE-yanling-panel-root';
  doc.body.appendChild(panelRoot);
  const sidebarRoot = doc.createElement('div');
  sidebarRoot.id = 'CE-yanling-sidebar-root';
  doc.body.appendChild(sidebarRoot);

  // Register downstream hooks (simulating #5/#8/#9)
  host.setup.CEYanlingUI.registerView('presets', ({ container, doc: d }) => {
    const marker = d.createElement('div');
    marker.className = 'CE-yanling-ext-presets';
    marker.textContent = '12大领域预设库已接入';
    container.appendChild(marker);
  });
  host.setup.CEYanlingUI.registerSidebarSection('watchers', ({ container, doc: d }) => {
    const chip = d.createElement('div');
    chip.className = 'CE-yanling-ext-watcher';
    chip.textContent = '疼痛监控：80';
    container.appendChild(chip);
  });

  host.setup.CEYanlingUI.renderMainPanel(panelRoot, host.context);
  host.setup.CEYanlingUI.renderSidebar(sidebarRoot, host.context);

  assert.ok(sidebarRoot.querySelector('.CE-yanling-ext-watcher')?.textContent.includes('疼痛监控'));

  // Empty builder validation rejects missing name & empty steps gracefully
  panelRoot.querySelector('button[data-action="new-action"]').click();
  panelRoot.querySelector('button[data-action="save-builder"]').click();
  assert.ok(panelRoot.querySelector('.CE-yanling-errors').textContent.includes('名称'));
  assert.equal(host.setup.CEYanlingStore.list().length, 0);

  // Save a valid pinned action, then edit its step param through the UI
  panelRoot.querySelector('button[data-action="add-step"][data-block-id="core_set_stat"]').click();
  panelRoot.querySelector('input[data-field="name"]').setInput('减压测试');
  panelRoot.querySelector('input[data-field="pinned"]').setChecked(true);
  panelRoot.querySelector('button[data-action="save-builder"]').click();

  // Click Edit on the card -> change stat from pain to stress & value to 500
  panelRoot.querySelector('button[data-action="edit"]').click();
  panelRoot.querySelector('select[data-param-key="stat"]').setChange('stress');
  panelRoot.querySelector('input[data-param-key="value"]').setInput('500');
  assert.ok(panelRoot.querySelector('.CE-yanling-summary-preview').textContent.includes('压力 设为 500'));
  panelRoot.querySelector('button[data-action="save-builder"]').click();

  assert.ok(panelRoot.querySelector('.CE-yanling-card-summary').textContent.includes('压力 设为 500'));

  // Execute from sidebar -> stress becomes 500 -> click sidebar quick-Undo -> stress restores to 2000
  sidebarRoot.querySelector('button.CE-yanling-sidebar-btn').click();
  assert.equal(host.V.stress, 500);
  const sidebarUndoBtn = sidebarRoot.querySelector('button[data-action="sidebar-undo"]');
  assert.ok(sidebarUndoBtn, 'sidebar quick-Undo button must appear after instant action');
  sidebarUndoBtn.click();
  assert.equal(host.V.stress, 2000);
  assert.equal(sidebarRoot.querySelector('button[data-action="sidebar-undo"]'), null);

  // Unpinning from main panel removes button from sidebar immediately
  panelRoot.querySelector('button[data-action="toggle-pin"]').click();
  assert.equal(sidebarRoot.querySelectorAll('button.CE-yanling-sidebar-btn').length, 0);

  // Switching to "presets" view invokes registered extension view renderer
  panelRoot.querySelector('button[data-view="presets"]').click();
  assert.equal(panelRoot.querySelector('.CE-yanling-ext-presets')?.textContent, '12大领域预设库已接入');
});
