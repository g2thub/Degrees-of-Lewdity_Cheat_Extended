'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { createFakeHost, createStorage } = require('./helpers/fake_host');

const ROOT = path.resolve(__dirname, '..');

function loadModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  delete require.cache[fullPath];
  return require(fullPath);
}

test('Slice 1: CE_YanlingSchema validates Auto-Guard conditions (both metric shapes, 6 ops + aliases, AND/OR, passage/day), rejects code & scene-jump, and builds clear Chinese summaries', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');

  // 1. Operator alias normalization ("==" -> "=", "≠" -> "!=", "≥" -> ">=", "≤" -> "<=")
  assert.equal(Schema.normalizeConditionOperator('=='), '=');
  assert.equal(Schema.normalizeConditionOperator('==='), '=');
  assert.equal(Schema.normalizeConditionOperator('≠'), '!=');
  assert.equal(Schema.normalizeConditionOperator('!=='), '!=');
  assert.equal(Schema.normalizeConditionOperator('≥'), '>=');
  assert.equal(Schema.normalizeConditionOperator('≤'), '<=');
  assert.equal(Schema.normalizeConditionOperator('~='), '');

  // 2. Dual condition input shape: nested { metric: { metricId, params } } and flat { metricId, params }
  const nestedNorm = Schema.normalizeCondition({
    metric: { metricId: 'npc_stat', params: { npc: 'Robin', stat: 'love' } },
    op: '≠',
    value: 0,
  });
  assert.equal(nestedNorm.metricId, 'npc_stat');
  assert.deepEqual(nestedNorm.params, { npc: 'Robin', stat: 'love' });
  assert.equal(nestedNorm.op, '!=');
  assert.equal(nestedNorm.value, 0);

  const flatNorm = Schema.normalizeCondition({
    metricId: 'pain',
    params: {},
    op: '==',
    value: 100,
  });
  assert.equal(flatNorm.metricId, 'pain');
  assert.equal(flatNorm.op, '=');
  assert.equal(flatNorm.value, 100);

  // 3. Valid multi-condition Auto-Guard using nested metric ref + operator aliases
  const validGuardCheck = Schema.validateYanling(
    {
      name: '高痛湿身双防护',
      kind: 'guard',
      trigger: 'passage',
      logic: 'and',
      conditions: [
        { metric: { metricId: 'pain', params: {} }, op: '≥', value: 500 },
        { metric: { metricId: 'clothing_wetness_max', params: {} }, op: '>', value: 100 },
      ],
      steps: [
        { blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } },
        { blockId: 'clothing_dry_all', params: {} },
      ],
    },
    Registry,
  );
  assert.equal(validGuardCheck.ok, true, `expected valid guard, got errors: ${validGuardCheck.errors.join('; ')}`);
  assert.equal(validGuardCheck.item.trigger, 'passage');
  assert.equal(validGuardCheck.item.logic, 'and');
  assert.equal(validGuardCheck.item.enabled, true);
  assert.equal(validGuardCheck.item.conditions[0].op, '>=');

  // Clear Chinese summary for AND/passage and OR/day guards
  const passageSummary = Schema.summarizeYanling(validGuardCheck.item, Registry);
  assert.ok(passageSummary.includes('每次过场'), `expected passage trigger in summary: ${passageSummary}`);
  assert.ok(passageSummary.includes('疼痛'), `expected pain metric in summary: ${passageSummary}`);
  assert.ok(passageSummary.includes('且'), `expected AND joiner in summary: ${passageSummary}`);
  assert.ok(passageSummary.includes('烘干全部衣物'), `expected dry clothes action in summary: ${passageSummary}`);

  const dayOrGuard = Schema.validateYanling(
    {
      name: '每日喷雾补给',
      kind: 'guard',
      trigger: 'day',
      logic: 'or',
      conditions: [
        { metric: { metricId: 'spray', params: {} }, op: '<', value: 2 },
        { metric: { metricId: 'scene_passage', params: {} }, op: '==', value: 'Bedroom' },
      ],
      steps: [{ blockId: 'item_refill_spray', params: { mode: 'refill', amount: 3 } }],
    },
    Registry,
  );
  assert.equal(dayOrGuard.ok, true);
  const daySummary = Schema.summarizeYanling(dayOrGuard.item, Registry);
  assert.ok(daySummary.includes('每日检查'), `expected day trigger in summary: ${daySummary}`);
  assert.ok(daySummary.includes('或'), `expected OR joiner in summary: ${daySummary}`);
  assert.ok(daySummary.includes('防狼喷雾'), `expected spray metric/action in summary: ${daySummary}`);

  // Direct summarizeCondition works with nested { metric } too
  assert.equal(
    Schema.summarizeCondition({ metric: { metricId: 'npc_stat', params: { npc: 'Robin', stat: 'love' } }, op: '≠', value: 10 }, Registry),
    '罗宾 · 好感 不等于 10',
  );

  // 4. Validation rejects invalid operator, empty threshold, unknown metric, prototype custom_path, and missing conditions/steps
  const badOp = Schema.validateYanling(
    {
      name: '非法比较符',
      kind: 'guard',
      trigger: 'passage',
      logic: 'and',
      conditions: [{ metricId: 'pain', op: '~=', value: 50 }],
      steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
    },
    Registry,
  );
  assert.equal(badOp.ok, false, 'invalid operator must be rejected');

  const emptyVal = Schema.validateYanling(
    {
      name: '空阈值',
      kind: 'guard',
      trigger: 'passage',
      logic: 'and',
      conditions: [{ metricId: 'pain', op: '>=', value: '   ' }],
      steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
    },
    Registry,
  );
  assert.equal(emptyVal.ok, false, 'empty threshold must be rejected');

  const unknownMetric = Schema.validateYanling(
    {
      name: '未知指标',
      kind: 'guard',
      trigger: 'passage',
      logic: 'and',
      conditions: [{ metric: { metricId: 'nonexistent_metric' }, op: '>', value: 1 }],
      steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
    },
    Registry,
  );
  assert.equal(unknownMetric.ok, false, 'unknown metric in condition must be rejected');

  const protoPath = Schema.validateYanling(
    {
      name: '原型链条件',
      kind: 'guard',
      trigger: 'passage',
      logic: 'and',
      conditions: [{ metric: { metricId: 'custom_path', params: { path: 'V.__proto__.x' } }, op: '=', value: 1 }],
      steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
    },
    Registry,
  );
  assert.equal(protoPath.ok, false, 'prototype traversal custom_path must be rejected in guard condition');

  // 5. Strict anti-code & anti-scene-jump enforcement for Auto-Guard
  const codeItem = {
    name: '高危代码',
    kind: 'code',
    codeMode: 'js',
    source: 'V.pain = 0;',
  };
  assert.equal(Schema.canUseInAutoGuard(codeItem, Registry), false);

  const guardWithSceneJump = {
    name: '传送守护（禁止）',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metricId: 'pain', op: '>=', value: 50 }],
    steps: [{ blockId: 'teleport_safe_location', params: { passage: 'Bedroom' } }],
  };
  assert.equal(Schema.validateYanling(guardWithSceneJump, Registry).ok, false, 'scene-jump step must be rejected in Auto-Guard');
  assert.equal(Schema.canUseInAutoGuard(guardWithSceneJump, Registry), false);
});

test('Slice 2: CE_YanlingRuntime evaluates all 6 comparison operators, numeric/string values, AND/OR combinators, parameterized metrics, missing-metric fail-safe, and refuses code items', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');

  const host = createFakeHost({
    V: {
      passage: 'Bedroom',
      location: 'town',
      pain: 50,
      upperwet: 140,
      lowerwet: 60,
      underupperwet: 0,
      underlowerwet: 0,
      spray: 1,
      NPCName: [{ nam: 'Robin', love: 35 }],
      NPCNameList: ['Robin'],
      earSlime: { growth: 80 },
    },
    setup: { NPCNameList: ['Robin'] },
  });
  host.setup.CEYanlingSchema = Schema;
  host.setup.CEYanlingRegistry = Registry;

  const runtime = RuntimeMod.createRuntime({ host: host.context, schema: Schema, registry: Registry });

  // 1. All 6 numeric operators (including numeric string thresholds and alias ops)
  assert.equal(runtime.evaluateCondition({ metric: { metricId: 'pain', params: {} }, op: '>', value: 49 }, host.context).matched, true);
  assert.equal(runtime.evaluateCondition({ metric: { metricId: 'pain', params: {} }, op: '>', value: 50 }, host.context).matched, false);
  assert.equal(runtime.evaluateCondition({ metric: { metricId: 'pain', params: {} }, op: '>=', value: 50 }, host.context).matched, true);
  assert.equal(runtime.evaluateCondition({ metric: { metricId: 'pain', params: {} }, op: '<', value: 51 }, host.context).matched, true);
  assert.equal(runtime.evaluateCondition({ metric: { metricId: 'pain', params: {} }, op: '<', value: 50 }, host.context).matched, false);
  assert.equal(runtime.evaluateCondition({ metric: { metricId: 'pain', params: {} }, op: '<=', value: '50' }, host.context).matched, true);
  assert.equal(runtime.evaluateCondition({ metric: { metricId: 'pain', params: {} }, op: '=', value: '50' }, host.context).matched, true);
  assert.equal(runtime.evaluateCondition({ metric: { metricId: 'pain', params: {} }, op: '==', value: 50 }, host.context).matched, true);
  assert.equal(runtime.evaluateCondition({ metric: { metricId: 'pain', params: {} }, op: '!=', value: 50 }, host.context).matched, false);
  assert.equal(runtime.evaluateCondition({ metric: { metricId: 'pain', params: {} }, op: '≠', value: 60 }, host.context).matched, true);

  // 2. String metric comparison & type-mismatch ordering fail-safe
  assert.equal(runtime.evaluateCondition({ metricId: 'scene_passage', op: '=', value: 'Bedroom' }, host.context).matched, true);
  assert.equal(runtime.evaluateCondition({ metricId: 'scene_passage', op: '!=', value: 'Orphanage' }, host.context).matched, true);
  assert.equal(runtime.evaluateCondition({ metricId: 'scene_passage', op: '=', value: 'Orphanage' }, host.context).matched, false);
  assert.equal(runtime.evaluateCondition({ metricId: 'scene_passage', op: '>', value: 50 }, host.context).matched, false);

  // 3. Parameterized metric (NPC stat) and custom dot-path metric
  const robinCond = runtime.evaluateCondition(
    { metric: { metricId: 'npc_stat', params: { npc: 'Robin', stat: 'love' } }, op: '<=', value: 40 },
    host.context,
  );
  assert.equal(robinCond.ok, true);
  assert.equal(robinCond.matched, true);
  assert.equal(robinCond.actual, 35);

  const customCond = runtime.evaluateCondition(
    { metric: { metricId: 'custom_path', params: { path: 'V.earSlime.growth' } }, op: '>=', value: 80 },
    host.context,
  );
  assert.equal(customCond.ok, true);
  assert.equal(customCond.matched, true);

  // 4. Missing or throwing metric evaluates fail-safe to false (never throws!)
  const missingCustom = runtime.evaluateCondition(
    { metric: { metricId: 'custom_path', params: { path: 'V.missingBranch.deep' } }, op: '!=', value: 0 },
    host.context,
  );
  assert.equal(missingCustom.matched, false, 'missing metric must evaluate fail-safe to false even for !=');
  assert.equal(missingCustom.missing, true);

  const unknownMetric = runtime.evaluateCondition(
    { metricId: 'unknown_metric_xyz', op: '=', value: 0 },
    host.context,
  );
  assert.equal(unknownMetric.matched, false);
  assert.equal(unknownMetric.ok, false);

  Registry.registerMetric({
    id: 'test_throwing_metric',
    category: 'custom',
    label: '抛错测试指标',
    read() {
      throw new Error('boom');
    },
  });
  try {
    const throwingRes = runtime.evaluateCondition({ metricId: 'test_throwing_metric', op: '>=', value: 0 }, host.context);
    assert.equal(throwingRes.matched, false);
    assert.equal(throwingRes.ok, false);
  } finally {
    Registry.unregisterMetric('test_throwing_metric');
  }

  // 5. AND vs OR multi-condition guard evaluation
  const andRule = {
    id: 'g_and',
    name: '高痛且湿身',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [
      { metric: { metricId: 'pain', params: {} }, op: '>=', value: 50 },
      { metric: { metricId: 'clothing_wetness_max', params: {} }, op: '>', value: 200 },
    ],
    steps: [{ blockId: 'clothing_dry_all', params: {} }],
  };
  assert.equal(runtime.evaluateGuard(andRule, host.context).matched, false, 'AND requires all conditions true');
  host.V.upperwet = 220;
  assert.equal(runtime.evaluateGuard(andRule, host.context).matched, true, 'AND matches once all conditions true');

  const orRule = {
    id: 'g_or',
    name: '高痛或低喷雾',
    kind: 'guard',
    trigger: 'passage',
    logic: 'or',
    conditions: [
      { metric: { metricId: 'pain', params: {} }, op: '>', value: 999 },
      { metric: { metricId: 'spray', params: {} }, op: '<=', value: 1 },
    ],
    steps: [{ blockId: 'item_refill_spray', params: { mode: 'refill', amount: 3 } }],
  };
  assert.equal(runtime.evaluateGuard(orRule, host.context).matched, true, 'OR matches when at least one condition is true');
  host.V.spray = 3;
  assert.equal(runtime.evaluateGuard(orRule, host.context).matched, false, 'OR fails when no condition matches');

  // 6. Code item refused by evaluateGuard
  const codeEval = runtime.evaluateGuard(
    { id: 'c1', name: '代码', kind: 'code', codeMode: 'js', source: 'V.pain = 0;' },
    host.context,
  );
  assert.equal(codeEval.ok, false);
  assert.equal(codeEval.matched, false);
});

test('Slice 3: Auto-Guard scheduler binds :passagedisplay & onDay hooks idempotently, guarantees max-once-per-passage anti-loop/reentrancy, preserves manual Undo, notifies subscribers, and rejects tampered code rules', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const CodeRunner = loadModule('scripts/CE_YanlingCodeRunner.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const StoreMod = loadModule('scripts/CE_YanlingStore.js');

  const registeredTimeEvents = [];
  const host = createFakeHost({
    V: {
      passage: 'Domus Street',
      pain: 120,
      stress: 2000,
      upperwet: 180,
      lowerwet: 0,
      underupperwet: 0,
      underlowerwet: 0,
      spray: 0,
      spraymax: 3,
      money: 5000,
    },
    globals: {
      registerCE_genericTimeEvent(eventType, eventName, callback) {
        registeredTimeEvents.push({ eventType, eventName, callback });
      },
    },
  });
  host.setup.CEYanlingSchema = Schema;
  host.setup.CEYanlingRegistry = Registry;
  host.setup.CEYanlingCodeRunner = CodeRunner;

  const storage = createStorage();
  const store = StoreMod.createStore({ host: host.context, storage, schema: Schema, registry: Registry });
  host.setup.CEYanlingStore = store;

  const runtime = RuntimeMod.createRuntime({ host: host.context, schema: Schema, registry: Registry, store });
  host.setup.CEYanlingRuntime = runtime;

  // Create one passage guard (pain >= 100 -> set pain 0) and one daily guard (spray < 2 -> refill spray)
  const passageGuard = store.create({
    name: '疼痛过场守护',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metric: { metricId: 'pain', params: {} }, op: '>=', value: 100 }],
    steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
  });
  assert.equal(passageGuard.ok, true);

  const dayGuard = store.create({
    name: '每日喷雾补满',
    kind: 'guard',
    trigger: 'day',
    logic: 'and',
    conditions: [{ metric: { metricId: 'spray', params: {} }, op: '<', value: 2 }],
    steps: [{ blockId: 'item_refill_spray', params: { mode: 'refill', amount: 3 } }],
  });
  assert.equal(dayGuard.ok, true);

  // Install hooks twice — must be idempotent (only 1 daily event registered!)
  runtime.installGuardHooks(host.context, store);
  runtime.installGuardHooks(host.context, store);
  assert.equal(registeredTimeEvents.length, 1, 'daily time event must register only once');
  assert.equal(registeredTimeEvents[0].eventType, 'onDay');
  assert.equal(registeredTimeEvents[0].eventName, 'CE_言灵自动守护每日检查');

  // Execute a manual declarative Action Yanling first so manual Undo buffer is active
  const manualRes = runtime.executeAction(
    {
      id: 'manual_money',
      name: '手动加钱',
      kind: 'action',
      steps: [{ blockId: 'economy_money', params: { mode: 'add', pounds: 50 } }],
    },
    { host: host.context },
  );
  assert.equal(manualRes.ok, true);
  assert.equal(host.V.money, 10000);
  assert.equal(runtime.canUndo(), true);
  assert.equal(runtime.getUndoMeta().actionName, '手动加钱');

  // Track subscriber notifications
  const notifications = [];
  runtime.subscribe(ev => notifications.push(ev));

  // 1. Trigger :passagedisplay -> passage guard fires, daily guard does NOT fire
  host.trigger(':passagedisplay');
  assert.equal(host.V.pain, 0, 'passage guard should clear pain');
  assert.equal(host.V.spray, 0, 'daily guard must not fire on :passagedisplay');
  assert.ok(notifications.some(e => e.type === 'guard-run'), 'subscribers must be notified when guard fires');

  // Manual Undo MUST remain intact and still undo only the manual action!
  assert.equal(runtime.canUndo(), true, 'Auto-Guard must not clobber manual Undo buffer');
  assert.equal(runtime.getUndoMeta().actionName, '手动加钱');
  const undoRes = runtime.undoLastAction(host.context);
  assert.equal(undoRes.ok, true);
  assert.equal(host.V.money, 5000, 'manual Undo still restores manual action state cleanly');
  assert.equal(host.V.pain, 0, 'manual Undo does not revert Auto-Guard change');

  // 2. Per-passage once-only dedup: even if pain spikes again in the SAME passage and runGuards("passage") runs again, rule MUST NOT re-fire
  host.V.pain = 150;
  const secondSamePassage = runtime.runGuards('passage', { host: host.context, store });
  assert.equal(secondSamePassage.ok, true);
  assert.equal(secondSamePassage.fired.length, 0, 'rule must fire at most once per passage');
  assert.equal(host.V.pain, 150, 'state untouched on duplicate same-passage evaluation');

  // 3. New :passagedisplay resets per-passage dedup Set -> rule fires once again
  host.trigger(':passagedisplay');
  assert.equal(host.V.pain, 0, 'new passage resets dedup Set so guard fires again');

  // 4. Anti-loop / synchronous re-entrancy test: custom block that tries to trigger :passagedisplay and runGuards recursively
  let recursiveCalls = 0;
  let blockExecCount = 0;
  Registry.registerActionBlock({
    id: 'test_reentrant_block',
    category: 'core_stats',
    title: '重入测试积木',
    executionKind: 'instant',
    params: [],
    capturePaths: () => ['V.stress'],
    summarize: () => '重入测试',
    execute(step, h) {
      blockExecCount += 1;
      h.V.stress = 2500; // keeps condition >= 1000 true!
      // Attempt both synchronous nested runGuards AND nested :passagedisplay!
      const nested = runtime.runGuards('passage', { host: h, store });
      if (nested.skipped && nested.reason === 'reentrant') recursiveCalls += 1;
      h.jQuery(h.document).trigger(':passagedisplay');
      return { ok: true, changes: ['测试重入'] };
    },
  });
  try {
    const loopGuard = store.create({
      name: '防死循环测试守护',
      kind: 'guard',
      trigger: 'passage',
      logic: 'and',
      conditions: [{ metricId: 'stress', op: '>=', value: 1000 }],
      steps: [{ blockId: 'test_reentrant_block', params: {} }],
    });
    assert.equal(loopGuard.ok, true);

    host.trigger(':passagedisplay');
    assert.equal(blockExecCount, 1, 're-entrant guard must execute strictly ONCE per passage without infinite loop');
    assert.equal(recursiveCalls, 1, 'nested runGuards call must be blocked as reentrant');

    // Clean up test guard so later assertions stay isolated
    store.remove(loopGuard.item.id);
  } finally {
    Registry.unregisterActionBlock('test_reentrant_block');
  }

  // 5. Daily trigger via onDay callback
  assert.equal(host.V.spray, 0);
  registeredTimeEvents[0].callback();
  assert.equal(host.V.spray, 3, 'daily guard fires on onDay callback');

  // Consecutive Day 2: spray drops again, onDay fires again cleanly
  host.V.spray = 1;
  registeredTimeEvents[0].callback();
  assert.equal(host.V.spray, 3, 'daily guard fires again on subsequent onDay');

  // 6. Tampered code item injected directly into runGuards rules list is strictly rejected and NEVER executed
  host.V.pain = 99;
  const tamperedRun = runtime.runGuards('passage', {
    host: host.context,
    rules: [
      {
        id: 'tampered_code_1',
        name: '非法代码规则',
        kind: 'code',
        codeMode: 'js',
        source: 'V.pain = 0;',
        enabled: true,
        trigger: 'passage',
      },
      {
        id: 'tampered_guard_with_source',
        name: '夹带源码守护',
        kind: 'guard',
        trigger: 'passage',
        logic: 'and',
        enabled: true,
        source: 'V.pain = 0;',
        conditions: [{ metricId: 'pain', op: '>=', value: 50 }],
        steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
      },
    ],
  });
  assert.equal(tamperedRun.fired.length, 0);
  assert.equal(host.V.pain, 99, 'tampered code guard must never execute');

  // 7. getGuardStatus reports active counts and lastFired metadata
  const status = runtime.getGuardStatus(host.context, store);
  assert.equal(status.total, 2);
  assert.equal(status.enabled, 2);
  assert.equal(status.active, 2);
  assert.equal(status.globalPaused, false);
  assert.equal(status.sandboxPaused, false);
  assert.equal(status.state, 'active');
  assert.ok(status.lastFired && status.lastFired.firedCount >= 1);
});

test('Slice 4: Scene Sandbox auto-pause & auto-resume (incl. real CE_StorySandbox), manual Action inside sandbox unaffected, global pause/resume, per-rule toggle, and Store anti-code hardening', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const StoreMod = loadModule('scripts/CE_YanlingStore.js');

  const registeredTimeEvents = [];
  let sandboxActive = false;
  const host = createFakeHost({
    V: {
      passage: 'Domus Street',
      pain: 150,
      upperwet: 200,
      lowerwet: 0,
      underupperwet: 0,
      underlowerwet: 0,
      spray: 0,
      spraymax: 3,
      money: 5000,
    },
    globals: {
      registerCE_genericTimeEvent(eventType, eventName, callback) {
        registeredTimeEvents.push({ eventType, eventName, callback });
      },
    },
  });
  host.setup.CEYanlingSchema = Schema;
  host.setup.CEYanlingRegistry = Registry;
  host.setup.CEStorySandbox = {
    isActive: () => sandboxActive,
  };

  const storage = createStorage();
  const store = StoreMod.createStore({ host: host.context, storage, schema: Schema, registry: Registry });
  host.setup.CEYanlingStore = store;
  const runtime = RuntimeMod.createRuntime({ host: host.context, schema: Schema, registry: Registry, store });
  host.setup.CEYanlingRuntime = runtime;
  runtime.installGuardHooks(host.context, store);

  const gPain = store.create({
    name: '高痛清零',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metric: { metricId: 'pain', params: {} }, op: '>=', value: 100 }],
    steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
  });
  const gDry = store.create({
    name: '湿身烘干',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metric: { metricId: 'clothing_wetness_max', params: {} }, op: '>', value: 100 }],
    steps: [{ blockId: 'clothing_dry_all', params: {} }],
  });
  const gDay = store.create({
    name: '每日补喷雾',
    kind: 'guard',
    trigger: 'day',
    logic: 'and',
    conditions: [{ metric: { metricId: 'spray', params: {} }, op: '<', value: 2 }],
    steps: [{ blockId: 'item_refill_spray', params: { mode: 'refill', amount: 3 } }],
  });
  assert.equal(gPain.ok && gDry.ok && gDay.ok, true);

  // 1. Enter Scene Sandbox -> BOTH passage & day Auto-Guards auto-pause with ZERO mutations
  sandboxActive = true;
  const sandboxStatus = runtime.getGuardStatus(host.context, store);
  assert.equal(sandboxStatus.sandboxPaused, true);
  assert.equal(sandboxStatus.state, 'sandbox_paused');
  assert.equal(sandboxStatus.total, 3);
  assert.equal(sandboxStatus.enabled, 3);
  assert.equal(sandboxStatus.active, 0);

  const passageInSandbox = runtime.runGuards('passage', { host: host.context, store });
  assert.equal(passageInSandbox.skipped, true);
  assert.equal(passageInSandbox.reason, 'sandbox_paused');
  assert.equal(passageInSandbox.fired.length, 0);

  host.trigger(':passagedisplay');
  registeredTimeEvents[0].callback();
  assert.equal(host.V.pain, 150, 'pain must NOT be modified by Auto-Guard in Scene Sandbox');
  assert.equal(host.V.upperwet, 200, 'wetness must NOT be modified by Auto-Guard in Scene Sandbox');
  assert.equal(host.V.spray, 0, 'daily Auto-Guard must NOT mutate state in Scene Sandbox');

  // 2. Manual instant Action Yanling inside Scene Sandbox STILL works!
  const manualInSandbox = runtime.executeAction(
    {
      id: 'manual_money_sandbox',
      name: '沙盒内手动加钱',
      kind: 'action',
      steps: [{ blockId: 'economy_money', params: { mode: 'add', pounds: 20 } }],
    },
    { host: host.context },
  );
  assert.equal(manualInSandbox.ok, true, 'manual instant Action Yanling must still work in Scene Sandbox');
  assert.equal(host.V.money, 7000);

  // 3. Exit Scene Sandbox -> Auto-Guards automatically resume on next passage/day!
  sandboxActive = false;
  const resumedStatus = runtime.getGuardStatus(host.context, store);
  assert.equal(resumedStatus.sandboxPaused, false);
  assert.equal(resumedStatus.state, 'active');
  assert.equal(resumedStatus.active, 3);

  host.trigger(':passagedisplay');
  assert.equal(host.V.pain, 0, 'passage Auto-Guard resumes automatically after exiting sandbox');
  assert.equal(host.V.upperwet, 0, 'wetness Auto-Guard resumes automatically after exiting sandbox');
  registeredTimeEvents[0].callback();
  assert.equal(host.V.spray, 3, 'daily Auto-Guard resumes automatically after exiting sandbox');

  // 4. Global master pause switch pauses ALL guards and persists in store
  store.setGlobalGuardPaused(true);
  assert.equal(store.isGlobalGuardPaused(), true);
  assert.equal(runtime.getGuardStatus(host.context, store).state, 'global_paused');
  assert.equal(runtime.getGuardStatus(host.context, store).active, 0);

  host.V.pain = 180;
  host.V.spray = 0;
  const pausedRun = runtime.runGuards('passage', { host: host.context, store });
  assert.equal(pausedRun.skipped, true);
  assert.equal(pausedRun.reason, 'global_paused');
  host.trigger(':passagedisplay');
  registeredTimeEvents[0].callback();
  assert.equal(host.V.pain, 180, 'globally paused guard must not fire');
  assert.equal(host.V.spray, 0, 'globally paused daily guard must not fire');

  // Reloading store preserves globalGuardPaused
  const reloadedStore = StoreMod.createStore({ host: host.context, storage, schema: Schema, registry: Registry });
  assert.equal(reloadedStore.isGlobalGuardPaused(), true);

  // Resume global pause -> guards fire again
  store.setGlobalGuardPaused(false);
  assert.equal(runtime.getGuardStatus(host.context, store).state, 'active');
  host.trigger(':passagedisplay');
  assert.equal(host.V.pain, 0);

  // 5. Independent per-rule enable/disable toggle
  store.toggleEnabled(gPain.item.id, false);
  const partialStatus = runtime.getGuardStatus(host.context, store);
  assert.equal(partialStatus.total, 3);
  assert.equal(partialStatus.enabled, 2);
  assert.equal(partialStatus.active, 2);

  host.V.pain = 160;
  host.V.upperwet = 180;
  host.trigger(':passagedisplay');
  assert.equal(host.V.pain, 160, 'disabled rule must not fire');
  assert.equal(host.V.upperwet, 0, 'enabled sibling rule must still fire');

  // Disabling all rules transitions status to idle
  store.toggleEnabled(gDry.item.id, false);
  store.toggleEnabled(gDay.item.id, false);
  const idleStatus = runtime.getGuardStatus(host.context, store);
  assert.equal(idleStatus.enabled, 0);
  assert.equal(idleStatus.active, 0);
  assert.equal(idleStatus.state, 'idle');

  // 6. Real CE_StorySandbox.js end-to-end auto-pause & restore verification
  const realHost = createFakeHost({
    V: {
      passage: 'Bedroom',
      pain: 140,
      money: 5000,
      timeStamp: 36000,
      eventskip: 0,
      combat: 0,
    },
    passages: ['Bedroom', 'Lake Ruin'],
  });
  realHost.runScript('scripts/CE_StorySandbox.js');
  realHost.runScript('scripts/CE_YanlingSchema.js');
  realHost.runScript('scripts/CE_YanlingRegistry.js');
  realHost.runScript('scripts/CE_YanlingCodeRunner.js');
  realHost.runScript('scripts/CE_YanlingRuntime.js');
  realHost.runScript('scripts/CE_YanlingStore.js');

  const realStore = realHost.setup.CEYanlingStore;
  const realRuntime = realHost.setup.CEYanlingRuntime;
  const realSandbox = realHost.setup.CEStorySandbox;
  realStore.create({
    name: '实沙盒疼痛守护',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metricId: 'pain', op: '>=', value: 100 }],
    steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
  });

  const beginRes = realSandbox.begin({
    eventId: 'test:sandbox:guard',
    title: '沙盒测试场景',
    returnPassage: 'Bedroom',
    riskLevel: 'R1',
    allowCommit: false,
  });
  assert.equal(beginRes.ok, true);
  assert.equal(realSandbox.isActive(), true);
  realHost.V.pain = 180;
  realHost.trigger(':passagedisplay');
  assert.equal(realHost.V.pain, 180, 'real CEStorySandbox active must pause Auto-Guard');
  assert.equal(realRuntime.getGuardStatus(realHost.context, realStore).state, 'sandbox_paused');

  const exitRes = realSandbox.exit();
  assert.equal(exitRes.ok, true);
  assert.equal(realSandbox.isActive(), false);
  assert.equal(realHost.V.pain, 140, 'sandbox exit restores original save pain');
  realHost.trigger(':passagedisplay');
  assert.equal(realHost.V.pain, 0, 'Auto-Guard automatically resumes after real sandbox exit');

  // 7. Store anti-code fallback even when schema is omitted
  const bareStore = StoreMod.createStore({ host: {}, storage: createStorage(), schema: null, registry: null });
  const bareCodeGuard = bareStore.create({
    name: '无Schema夹带代码守护',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    source: 'V.pain = 0;',
    conditions: [{ metricId: 'pain', op: '>', value: 10 }],
    steps: [{ blockId: 'core_set_stat', params: {} }],
  });
  assert.equal(bareCodeGuard.ok, false, 'Store must reject code-tainted guard even without schema');

  const bareCodeStepGuard = bareStore.create({
    name: '无Schema代码步骤守护',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metricId: 'pain', op: '>', value: 10 }],
    steps: [{ blockId: 'code_eval', params: { source: 'alert(1)' } }],
  });
  assert.equal(bareCodeStepGuard.ok, false, 'Store must reject code step in guard even without schema');
});

function createStrictFakeDom() {
  class StrictEl {
    constructor(tagName) {
      this.tagName = String(tagName || 'div').toUpperCase();
      this.id = '';
      this.className = '';
      this._textContent = '';
      this.value = '';
      this.checked = false;
      this.type = '';
      this.disabled = false;
      this.placeholder = '';
      this.attributes = {};
      this.children = [];
      this.parentNode = null;
      this._listeners = new Map();
    }

    get firstChild() {
      return this.children[0] || null;
    }

    get textContent() {
      if (this.children.length > 0) {
        return this.children.map(c => c.textContent).join('');
      }
      return this._textContent;
    }

    set textContent(val) {
      this._textContent = String(val ?? '');
      for (const child of this.children) child.parentNode = null;
      this.children = [];
    }

    get innerHTML() {
      throw new Error('innerHTML read forbidden in strict DOM test');
    }

    set innerHTML(_val) {
      throw new Error('innerHTML write forbidden — CE_YanlingUI must use pure controlled DOM');
    }

    appendChild(child) {
      if (!child) return child;
      if (child.parentNode && child.parentNode !== this) {
        child.parentNode.removeChild(child);
      }
      child.parentNode = this;
      this.children.push(child);
      return child;
    }

    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }

    setAttribute(k, v) {
      const key = String(k);
      const val = String(v);
      this.attributes[key] = val;
      if (key === 'id') this.id = val;
      if (key === 'class') this.className = val;
      if (key === 'value') this.value = val;
    }

    getAttribute(k) {
      const key = String(k);
      if (key === 'id' && this.id) return this.id;
      if (key === 'class' && this.className) return this.className;
      return Object.prototype.hasOwnProperty.call(this.attributes, key) ? this.attributes[key] : null;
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
        if (m[2] === undefined) {
          if (attrVal === null) return false;
        } else if (attrVal !== m[2]) {
          return false;
        }
      }
      return true;
    }

    querySelectorAll(selector) {
      const tokens = String(selector || '').trim().split(/\s+/).filter(Boolean);
      if (tokens.length === 0) return [];
      const findDirect = (root, tok) => {
        const out = [];
        const walk = node => {
          for (const child of node.children) {
            if (child.matches(tok)) out.push(child);
            walk(child);
          }
        };
        walk(root);
        return out;
      };
      let current = [this];
      for (const tok of tokens) {
        const next = [];
        const seen = new Set();
        for (const base of current) {
          for (const hit of findDirect(base, tok)) {
            if (!seen.has(hit)) {
              seen.add(hit);
              next.push(hit);
            }
          }
        }
        current = next;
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
      getElementById(id) {
        const walk = node => {
          if (node.id === id) return node;
          for (const c of node.children) {
            const found = walk(c);
            if (found) return found;
          }
          return null;
        };
        return walk(body);
      },
    },
  };
}

test('Slice 5: Main panel provides Auto-Guard status bar, zero-code Condition Builder CRUD, excludes Code/scene-jump blocks, guard card badges & controls (no pin), and strict XSS safety', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const CodeRunner = loadModule('scripts/CE_YanlingCodeRunner.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const StoreMod = loadModule('scripts/CE_YanlingStore.js');
  const UI = loadModule('scripts/CE_YanlingUI.js');

  const { document: doc } = createStrictFakeDom();
  let sandboxActive = false;
  const host = createFakeHost({
    document: doc,
    V: {
      passage: 'Bedroom',
      pain: 600,
      upperwet: 150,
      lowerwet: 0,
      underupperwet: 0,
      underlowerwet: 0,
      spray: 1,
      spraymax: 3,
      NPCName: [{ nam: 'Robin', love: 40 }],
      NPCNameList: ['Robin'],
    },
    setup: {
      NPCNameList: ['Robin'],
    },
  });
  host.setup.CEYanlingSchema = Schema;
  host.setup.CEYanlingRegistry = Registry;
  host.setup.CEYanlingCodeRunner = CodeRunner;
  host.setup.CEStorySandbox = { isActive: () => sandboxActive };

  const store = StoreMod.createStore({ host: host.context, storage: createStorage(), schema: Schema, registry: Registry });
  host.setup.CEYanlingStore = store;
  const runtime = RuntimeMod.createRuntime({ host: host.context, schema: Schema, registry: Registry, store });
  host.setup.CEYanlingRuntime = runtime;
  host.setup.CEYanlingUI = UI;

  const panelRoot = doc.createElement('div');
  panelRoot.id = 'CE-yanling-panel-root';
  doc.body.appendChild(panelRoot);

  assert.equal(UI.renderMainPanel(panelRoot, host.context), true);

  // 1. Top Auto-Guard status bar & master toggle button present
  const statusBar = panelRoot.querySelector('[data-role="guard-status-capsule"]');
  assert.ok(statusBar, 'main panel must render top Auto-Guard status bar');
  assert.ok(statusBar.textContent.includes('自动守护'));
  assert.ok(panelRoot.querySelector('[data-action="toggle-global-guard-pause"]'), 'master pause/resume button must exist');

  // 2. Open zero-code Auto-Guard Condition Builder via "+ 新建自动守护"
  const newGuardBtn = panelRoot.querySelector('[data-action="new-guard"]');
  assert.ok(newGuardBtn, 'toolbar must expose "+ 新建自动守护" button');
  newGuardBtn.click();

  const guardBuilder = panelRoot.querySelector('.CE-yanling-guard-builder');
  assert.ok(guardBuilder, 'Guard Condition Builder should open');

  // Builder action step picker MUST strictly exclude Code Yanling & scene-jump blocks
  const pickerButtons = guardBuilder.querySelectorAll('[data-action="guard-add-step"]');
  assert.ok(pickerButtons.length > 0, 'declarative action blocks must be available');
  const offeredBlockIds = pickerButtons.map(b => b.getAttribute('data-block-id'));
  assert.equal(offeredBlockIds.includes('teleport_safe_location'), false, 'scene-jump block must be excluded from Guard Builder');
  assert.equal(offeredBlockIds.some(id => id.includes('code') || id.includes('eval') || id.includes('script')), false, 'no code block in Guard Builder');

  // Verify all 6 operators appear in condition operator dropdown
  const firstOpSelect = guardBuilder.querySelector('[data-cond-field="op"]');
  assert.ok(firstOpSelect);
  const opValues = firstOpSelect.children.map(opt => opt.value);
  assert.deepEqual(opValues, ['>', '>=', '<', '<=', '=', '!=']);

  // Validation rejects incomplete rule (empty name & zero steps)
  guardBuilder.querySelector('[data-action="save-guard-builder"]').click();
  assert.ok(guardBuilder.querySelectorAll('.CE-yanling-error-item').length > 0, 'empty draft must show validation errors');
  assert.equal(store.list({ kind: 'guard' }).length, 0);

  // Fill multi-condition rule with XSS payload in name to verify pure textContent safety
  const xssName = '<img src=x onerror=alert(1)>高痛湿身守护';
  guardBuilder.querySelector('[data-field="guard-name"]').setInput(xssName);
  guardBuilder.querySelector('[data-field="guard-trigger"]').setChange('passage');
  guardBuilder.querySelector('[data-field="guard-logic"]').setChange('and');

  // Condition 1: pain >= 500
  const condRow0 = guardBuilder.querySelector('[data-cond-index="0"]');
  condRow0.querySelector('[data-cond-field="metricId"]').setChange('pain');
  condRow0.querySelector('[data-cond-field="op"]').setChange('>=');
  condRow0.querySelector('[data-cond-field="value"]').setInput('500');

  // Add Condition 2: clothing_wetness_max > 100
  guardBuilder.querySelector('[data-action="guard-add-condition"]').click();
  const condRow1 = guardBuilder.querySelector('[data-cond-index="1"]');
  assert.ok(condRow1, 'second condition row should be added');
  condRow1.querySelector('[data-cond-field="metricId"]').setChange('clothing_wetness_max');
  condRow1.querySelector('[data-cond-field="op"]').setChange('>');
  condRow1.querySelector('[data-cond-field="value"]').setInput('100');

  // Search and add declarative action steps: pain=0 & dry clothes
  const guardSearch = guardBuilder.querySelector('[data-role="guard-block-search"]');
  guardSearch.setInput('烘干');
  const dryBtn = guardBuilder.querySelector('[data-action="guard-add-step"][data-block-id="clothing_dry_all"]');
  assert.ok(dryBtn, 'block search inside Guard Builder should find clothing_dry_all');
  dryBtn.click();

  guardSearch.setInput('');
  const setStatBtn = guardBuilder.querySelector('[data-action="guard-add-step"][data-block-id="core_set_stat"]');
  assert.ok(setStatBtn);
  setStatBtn.click();

  // Live Chinese summary preview updates dynamically
  const preview = guardBuilder.querySelector('.CE-yanling-summary-preview');
  assert.ok(preview.textContent.includes('每次过场'));
  assert.ok(preview.textContent.includes('疼痛'));
  assert.ok(preview.textContent.includes('衣物最高湿度'));
  assert.ok(preview.textContent.includes('烘干全部衣物'));

  // Save new guard rule
  guardBuilder.querySelector('[data-action="save-guard-builder"]').click();
  const savedGuards = store.list({ kind: 'guard' });
  assert.equal(savedGuards.length, 1);
  const g1 = savedGuards[0];
  assert.equal(g1.name, xssName);
  assert.equal(g1.trigger, 'passage');
  assert.equal(g1.logic, 'and');
  assert.equal(g1.conditions.length, 2);
  assert.equal(g1.steps.length, 2);
  assert.equal(g1.enabled, true);

  // Guard card renders badges (自动守护, 过场), summary, per-rule 停用/启用, NO pin button, and XSS text strictly escaped
  const guardCard = panelRoot.querySelector(`.CE-yanling-card[data-yanling-id="${g1.id}"]`);
  assert.ok(guardCard, 'saved guard must render card in 我的言灵');
  assert.equal(guardCard.querySelector('.CE-yanling-card-title').textContent, xssName);
  assert.equal(guardCard.querySelectorAll('img').length, 0, 'XSS payload must never produce DOM elements');
  assert.ok(guardCard.textContent.includes('自动守护'));
  assert.ok(guardCard.textContent.includes('过场'));
  assert.equal(guardCard.querySelector('[data-action="toggle-pin"]'), null, 'guard cards must NOT show confusing pin button');

  // Status bar reflects active count (1/1)
  assert.ok(panelRoot.querySelector('[data-role="guard-status-capsule"]').textContent.includes('运行中 (1/1)'));

  // Per-rule independent toggle (停用 -> 启用)
  const toggleBtn = guardCard.querySelector('[data-action="toggle-enabled"]');
  assert.ok(toggleBtn);
  assert.equal(toggleBtn.textContent, '停用');
  toggleBtn.click();
  assert.equal(store.get(g1.id).enabled, false);
  assert.ok(panelRoot.querySelector('[data-role="guard-status-capsule"]').textContent.includes('0/1'));

  panelRoot.querySelector(`.CE-yanling-card[data-yanling-id="${g1.id}"] [data-action="toggle-enabled"]`).click();
  assert.equal(store.get(g1.id).enabled, true);
  assert.ok(panelRoot.querySelector('[data-role="guard-status-capsule"]').textContent.includes('运行中 (1/1)'));

  // Edit existing guard -> change trigger to "day", logic to "or", save
  panelRoot.querySelector(`.CE-yanling-card[data-yanling-id="${g1.id}"] [data-action="edit"]`).click();
  const editBuilder = panelRoot.querySelector('.CE-yanling-guard-builder');
  assert.ok(editBuilder);
  editBuilder.querySelector('[data-field="guard-trigger"]').setChange('day');
  editBuilder.querySelector('[data-field="guard-logic"]').setChange('or');
  editBuilder.querySelector('[data-action="save-guard-builder"]').click();
  assert.equal(store.get(g1.id).trigger, 'day');
  assert.equal(store.get(g1.id).logic, 'or');
  assert.ok(panelRoot.querySelector(`.CE-yanling-card[data-yanling-id="${g1.id}"]`).textContent.includes('每日'));

  // Duplicate, move up/down, master pause toggle, sandbox paused status, and delete
  panelRoot.querySelector(`.CE-yanling-card[data-yanling-id="${g1.id}"] [data-action="duplicate"]`).click();
  assert.equal(store.list({ kind: 'guard' }).length, 2);
  assert.ok(panelRoot.querySelector('[data-role="guard-status-capsule"]').textContent.includes('运行中 (2/2)'));

  const secondId = store.list({ kind: 'guard' })[1].id;
  panelRoot.querySelector(`.CE-yanling-card[data-yanling-id="${secondId}"] [data-action="move-up"]`).click();
  assert.equal(store.list({ kind: 'guard' })[0].id, secondId);

  // Master global pause toggle button
  const masterBtn = panelRoot.querySelector('[data-action="toggle-global-guard-pause"]');
  assert.equal(masterBtn.textContent, '暂停全部守护');
  masterBtn.click();
  assert.equal(store.isGlobalGuardPaused(), true);
  assert.ok(panelRoot.querySelector('[data-role="guard-status-capsule"]').textContent.includes('已全局暂停'));
  assert.equal(panelRoot.querySelector('[data-action="toggle-global-guard-pause"]').textContent, '恢复全部守护');
  panelRoot.querySelector('[data-action="toggle-global-guard-pause"]').click();
  assert.equal(store.isGlobalGuardPaused(), false);

  // Sandbox active state reflected in main panel top capsule on refresh
  sandboxActive = true;
  UI.refreshMainPanels(host.context);
  assert.ok(panelRoot.querySelector('[data-role="guard-status-capsule"]').textContent.includes('沙盒试玩中已自动暂停'));
  sandboxActive = false;
  UI.refreshMainPanels(host.context);
  assert.ok(panelRoot.querySelector('[data-role="guard-status-capsule"]').textContent.includes('运行中 (2/2)'));

  // Delete second guard
  panelRoot.querySelector(`.CE-yanling-card[data-yanling-id="${secondId}"] [data-action="delete"]`).click();
  assert.equal(store.list({ kind: 'guard' }).length, 1);
  assert.ok(panelRoot.querySelector('[data-role="guard-status-capsule"]').textContent.includes('运行中 (1/1)'));
});

test('Slice 6: Sidebar renders compact Auto-Guard status capsule synced with main panel, updates automatically on :passagedisplay / Sandbox enter-exit, refreshes pinned Watchers after guard mutations, and scopes CSS safely', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const StoreMod = loadModule('scripts/CE_YanlingStore.js');
  const UI = loadModule('scripts/CE_YanlingUI.js');

  const { document: doc } = createStrictFakeDom();
  const registeredTimeEvents = [];
  let sandboxActive = false;

  const host = createFakeHost({
    document: doc,
    V: {
      passage: 'Domus Street',
      pain: 120,
      spray: 0,
      spraymax: 3,
      money: 5000,
    },
    globals: {
      registerCE_genericTimeEvent(eventType, eventName, callback) {
        registeredTimeEvents.push({ eventType, eventName, callback });
      },
    },
  });
  host.setup.CEYanlingSchema = Schema;
  host.setup.CEYanlingRegistry = Registry;
  host.setup.CEStorySandbox = { isActive: () => sandboxActive };

  const store = StoreMod.createStore({ host: host.context, storage: createStorage(), schema: Schema, registry: Registry });
  host.setup.CEYanlingStore = store;
  const runtime = RuntimeMod.createRuntime({ host: host.context, schema: Schema, registry: Registry, store });
  host.setup.CEYanlingRuntime = runtime;
  host.setup.CEYanlingUI = UI;

  runtime.installGuardHooks(host.context, store);
  UI.installPassageSync(host.context);

  const panelRoot = doc.createElement('div');
  panelRoot.id = 'CE-yanling-panel-root';
  doc.body.appendChild(panelRoot);

  const sidebarRoot = doc.createElement('div');
  sidebarRoot.id = 'CE-yanling-sidebar-root';
  doc.body.appendChild(sidebarRoot);

  // 1. With 0 guards, sidebar hides guard capsule cleanly and shows empty hint
  UI.renderSidebar(sidebarRoot, host.context);
  assert.equal(sidebarRoot.querySelector('[data-role="sidebar-guard-capsule"]'), null, 'capsule stays hidden when 0 guards configured');

  // Create pinned Pain Watcher + Passage Pain Guard + Daily Spray Guard
  const wPain = store.create({
    name: '疼痛监控',
    kind: 'watcher',
    pinned: true,
    metric: { metricId: 'pain', params: {} },
  });
  const gPain = store.create({
    name: '过场止痛守护',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metric: { metricId: 'pain', params: {} }, op: '>=', value: 100 }],
    steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
  });
  const gSpray = store.create({
    name: '每日喷雾守护',
    kind: 'guard',
    trigger: 'day',
    logic: 'and',
    conditions: [{ metric: { metricId: 'spray', params: {} }, op: '<', value: 2 }],
    steps: [{ blockId: 'item_refill_spray', params: { mode: 'refill', amount: 3 } }],
  });
  assert.equal(wPain.ok && gPain.ok && gSpray.ok, true);

  UI.renderMainPanel(panelRoot, host.context);
  UI.renderSidebar(sidebarRoot, host.context);

  // 2. Sidebar renders compact 'guards' section capsule showing active count (2/2) + compact pause button
  const sbCapsule = sidebarRoot.querySelector('[data-role="sidebar-guard-capsule"]');
  assert.ok(sbCapsule, 'sidebar must render Auto-Guard status capsule when guards exist');
  assert.equal(sbCapsule.getAttribute('data-guard-state'), 'active');
  assert.ok(sbCapsule.textContent.includes('运行中 (2/2)'), `expected active count in sidebar capsule, got: ${sbCapsule.textContent}`);

  // 3. Clicking compact Pause in sidebar updates BOTH sidebar & main panel synchronously
  const sbToggleBtn = sbCapsule.querySelector('[data-action="sidebar-toggle-global-guard-pause"]');
  assert.ok(sbToggleBtn);
  assert.equal(sbToggleBtn.textContent, '暂停');
  sbToggleBtn.click();

  assert.equal(store.isGlobalGuardPaused(), true);
  assert.equal(sidebarRoot.querySelector('[data-role="sidebar-guard-capsule"]').getAttribute('data-guard-state'), 'global_paused');
  assert.ok(sidebarRoot.querySelector('[data-role="sidebar-guard-capsule"]').textContent.includes('已暂停'));
  assert.equal(sidebarRoot.querySelector('[data-action="sidebar-toggle-global-guard-pause"]').textContent, '恢复');
  assert.ok(panelRoot.querySelector('[data-role="guard-status-capsule"]').textContent.includes('已全局暂停'));

  // While paused, :passagedisplay does NOT clear pain (watcher still shows 120)
  host.trigger(':passagedisplay');
  assert.equal(host.V.pain, 120);
  assert.ok(sidebarRoot.querySelector('.CE-yanling-watcher-value').textContent.includes('120'));

  // Resume from sidebar
  sidebarRoot.querySelector('[data-action="sidebar-toggle-global-guard-pause"]').click();
  assert.equal(store.isGlobalGuardPaused(), false);
  assert.equal(sidebarRoot.querySelector('[data-role="sidebar-guard-capsule"]').getAttribute('data-guard-state'), 'active');

  // 4. On :passagedisplay -> Auto-Guard fires, clears pain -> sidebar pinned Watcher IMMEDIATELY updates to 0!
  host.trigger(':passagedisplay');
  assert.equal(host.V.pain, 0);
  assert.ok(
    sidebarRoot.querySelector('.CE-yanling-watcher-value').textContent.startsWith('0'),
    `expected watcher to refresh immediately to 0, got: ${sidebarRoot.querySelector('.CE-yanling-watcher-value').textContent}`,
  );

  // 5. Enter Scene Sandbox -> :passagedisplay auto-pauses guards & flips sidebar capsule to 沙盒试玩自动暂停
  sandboxActive = true;
  host.V.pain = 150;
  host.trigger(':passagedisplay');
  assert.equal(host.V.pain, 150, 'guard must not mutate pain in sandbox');
  const sbSandboxCapsule = sidebarRoot.querySelector('[data-role="sidebar-guard-capsule"]');
  assert.equal(sbSandboxCapsule.getAttribute('data-guard-state'), 'sandbox_paused');
  assert.ok(sbSandboxCapsule.textContent.includes('沙盒试玩'), `expected sandbox paused label, got: ${sbSandboxCapsule.textContent}`);
  assert.ok(panelRoot.querySelector('[data-role="guard-status-capsule"]').textContent.includes('沙盒试玩中已自动暂停'));

  // 6. Exit Scene Sandbox -> :passagedisplay automatically resumes guards & restores capsule to 运行中 (2/2)
  sandboxActive = false;
  host.trigger(':passagedisplay');
  assert.equal(host.V.pain, 0, 'guard auto-resumes upon exiting sandbox');
  const sbResumedCapsule = sidebarRoot.querySelector('[data-role="sidebar-guard-capsule"]');
  assert.equal(sbResumedCapsule.getAttribute('data-guard-state'), 'active');
  assert.ok(sbResumedCapsule.textContent.includes('运行中 (2/2)'));
  assert.ok(sidebarRoot.querySelector('.CE-yanling-watcher-value').textContent.startsWith('0'));

  // 7. Daily trigger also fires and refreshes UI cleanly
  registeredTimeEvents[0].callback();
  assert.equal(host.V.spray, 3);
});

test('Slice 7: Parameterized condition builder, cascading A<->B loop termination, real CE_Time_Event + lazy :storyready boot.json lifecycle, and step/condition reorder controls', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const StoreMod = loadModule('scripts/CE_YanlingStore.js');
  const UI = loadModule('scripts/CE_YanlingUI.js');

  // 1. Real CE_Time_Event.js + lazy :storyready boot.json sequence (setup absent at script eval, mounted at :storyready)
  const maplebirchEvents = [];
  const bootHost = createFakeHost({
    setup: undefined,
    V: {
      passage: 'Bedroom',
      pain: 150,
      stress: 0,
      spray: 0,
      spraymax: 3,
    },
    globals: {
      modUtils: {
        getAnyModByNameNoAlias: name => (name === 'maplebirch' ? { name: 'maplebirch' } : undefined),
        getLogger: () => ({ error() {} }),
      },
      maplebirch: {
        dynamic: {
          regTimeEvent(eventType, eventName, cfg) {
            maplebirchEvents.push({ eventType, eventName, cfg });
          },
        },
      },
    },
  });

  bootHost.runScript('scripts/CE_Time_Event.js');
  bootHost.runScript('scripts/CE_YanlingSchema.js');
  bootHost.runScript('scripts/CE_YanlingRegistry.js');
  bootHost.runScript('scripts/CE_YanlingCodeRunner.js');
  bootHost.runScript('scripts/CE_YanlingRuntime.js');
  bootHost.runScript('scripts/CE_YanlingStore.js');
  bootHost.runScript('scripts/CE_YanlingUI.js');

  // Now SugarCube finishes initializing setup and fires :storyready
  bootHost.context.setup = {};
  bootHost.trigger(':storyready');

  assert.ok(bootHost.context.setup.CEYanlingRuntime, 'runtime must mount on :storyready');
  assert.ok(bootHost.context.setup.CEYanlingStore, 'store must mount on :storyready');
  const dailyReg = maplebirchEvents.find(e => e.eventName === 'CE_言灵自动守护每日检查');
  assert.ok(dailyReg, 'CE_言灵自动守护每日检查 must register via real CE_Time_Event.js on :storyready');
  assert.equal(dailyReg.eventType, 'onDay');

  const bootStore = bootHost.context.setup.CEYanlingStore;
  const bootRuntime = bootHost.context.setup.CEYanlingRuntime;

  // 2. Cascading A <-> B rules cannot cause infinite loop in a single passage!
  const ruleA = bootStore.create({
    name: '规则A：痛高则加压',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metricId: 'pain', op: '>=', value: 100 }],
    steps: [
      { blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } },
      { blockId: 'core_set_stat', params: { stat: 'stress', mode: 'set', value: 5000 } },
    ],
  });
  const ruleB = bootStore.create({
    name: '规则B：压高则加痛',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metricId: 'stress', op: '>=', value: 4000 }],
    steps: [
      { blockId: 'core_set_stat', params: { stat: 'stress', mode: 'set', value: 0 } },
      { blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 150 } },
    ],
  });
  const ruleDaily = bootStore.create({
    name: '每日喷雾',
    kind: 'guard',
    trigger: 'day',
    logic: 'and',
    conditions: [{ metricId: 'spray', op: '<', value: 2 }],
    steps: [{ blockId: 'item_refill_spray', params: { mode: 'refill', amount: 3 } }],
  });
  assert.equal(ruleA.ok && ruleB.ok && ruleDaily.ok, true);

  bootHost.trigger(':passagedisplay');
  // A ran once (pain->0, stress->5000), then B ran once (stress->0, pain->150). A MUST NOT re-fire!
  assert.equal(bootHost.V.pain, 150, 'A must not re-fire after B raises pain in same passage');
  assert.equal(bootHost.V.stress, 0);
  // Even an explicit second runGuards('passage') in the same passage fires 0 rules
  const secondPass = bootRuntime.runGuards('passage', { host: bootHost.context, store: bootStore });
  assert.equal(secondPass.fired.length, 0);

  // Trigger MapleBirch onDay callback -> daily spray rule runs
  dailyReg.cfg.action();
  assert.equal(bootHost.V.spray, 3);

  // 3. Parameterized metric condition builder (NPC stat) + step reorder/remove + condition remove
  const { document: doc } = createStrictFakeDom();
  const uiHost = createFakeHost({
    document: doc,
    V: {
      passage: 'Bedroom',
      pain: 0,
      NPCName: [{ nam: 'Robin', love: 20 }, { nam: 'Whitney', love: 15 }],
      NPCNameList: ['Robin', 'Whitney'],
    },
    setup: { NPCNameList: ['Robin', 'Whitney'] },
  });
  uiHost.setup.CEYanlingSchema = Schema;
  uiHost.setup.CEYanlingRegistry = Registry;
  const uiStore = StoreMod.createStore({ host: uiHost.context, storage: createStorage(), schema: Schema, registry: Registry });
  uiHost.setup.CEYanlingStore = uiStore;
  const uiRuntime = RuntimeMod.createRuntime({ host: uiHost.context, schema: Schema, registry: Registry, store: uiStore });
  uiHost.setup.CEYanlingRuntime = uiRuntime;
  uiHost.setup.CEYanlingUI = UI;

  const panelRoot = doc.createElement('div');
  doc.body.appendChild(panelRoot);
  UI.renderMainPanel(panelRoot, uiHost.context);

  panelRoot.querySelector('[data-action="new-guard"]').click();
  const builder = panelRoot.querySelector('.CE-yanling-guard-builder');
  builder.querySelector('[data-field="guard-name"]').setInput('惠特尼好感保底');

  // Switch condition 0 to npc_stat -> param controls appear
  builder.querySelector('[data-cond-index="0"] [data-cond-field="metricId"]').setChange('npc_stat');
  const npcSelect = builder.querySelector('[data-cond-index="0"] [data-metric-param-key="npc"]');
  assert.ok(npcSelect, 'parameterized metric must render NPC select inside Guard Condition Builder');
  npcSelect.setChange('Whitney');
  builder.querySelector('[data-cond-index="0"] [data-cond-field="op"]').setChange('<');
  builder.querySelector('[data-cond-index="0"] [data-cond-field="value"]').setInput('30');

  // Add and remove an extra condition
  builder.querySelector('[data-action="guard-add-condition"]').click();
  assert.equal(builder.querySelectorAll('.CE-yanling-guard-cond-row').length, 2);
  builder.querySelector('[data-cond-index="1"] [data-action="guard-remove-condition"]').click();
  assert.equal(builder.querySelectorAll('.CE-yanling-guard-cond-row').length, 1);

  // Add 2 steps, reorder them, then remove one
  builder.querySelector('[data-action="guard-add-step"][data-block-id="clothing_dry_all"]').click();
  builder.querySelector('[data-action="guard-add-step"][data-block-id="npc_adjust_stat"]').click();
  assert.equal(builder.querySelectorAll('[data-guard-step-index]').length, 2);
  builder.querySelector('[data-guard-step-index="1"] [data-action="guard-step-up"]').click();
  builder.querySelector('[data-guard-step-index="1"] [data-action="guard-step-remove"]').click();
  assert.equal(builder.querySelectorAll('[data-guard-step-index]').length, 1);

  // Configure npc_adjust_relation step param to Whitney +20
  builder.querySelector('[data-guard-step-index="0"] [data-param-key="npc"]').setChange('Whitney');
  builder.querySelector('[data-guard-step-index="0"] [data-param-key="mode"]').setChange('set');
  builder.querySelector('[data-guard-step-index="0"] [data-param-key="value"]').setInput('50');

  // Summary preview reflects Whitney condition & step
  const summaryText = builder.querySelector('.CE-yanling-summary-preview').textContent;
  assert.ok(summaryText.includes('惠特尼'), `expected Whitney in summary preview: ${summaryText}`);

  builder.querySelector('[data-action="save-guard-builder"]').click();
  const saved = uiStore.list({ kind: 'guard' })[0];
  assert.ok(saved);
  assert.equal(saved.conditions[0].metricId, 'npc_stat');
  assert.equal(saved.conditions[0].params.npc, 'Whitney');

  // Evaluate and run saved parameterized guard against host!
  const runRes = uiRuntime.runGuards('passage', { host: uiHost.context, store: uiStore });
  assert.equal(runRes.fired.length, 1);
  assert.equal(uiHost.V.NPCName[1].love, 50, 'saved parameterized guard should boost Whitney love to 50');
});
