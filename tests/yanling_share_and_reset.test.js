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

test('Slice 1: Portable versioned share code supports single, subset, and full-library round-trip across all 4 Yanling kinds with full Unicode fidelity in Node and vm host', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const CodeRunner = loadModule('scripts/CE_YanlingCodeRunner.js');
  const Share = loadModule('scripts/CE_YanlingShare.js');

  assert.equal(Share.SHARE_PREFIX, 'CEYL1:');
  assert.equal(Share.SHARE_FORMAT, 'CE_YANLING_SHARE');
  assert.equal(Share.SHARE_VERSION, 1);

  const actionItem = {
    id: 'yl_local_action_1',
    order: 0,
    createdAt: 1700000000001,
    updatedAt: 1700000000002,
    name: '战前一键整备 ⚔️',
    kind: 'action',
    description: '止痛 + 烘干 + 补满喷雾',
    pinned: true,
    enabled: true,
    tags: ['日常', '急救'],
    steps: [
      { blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } },
      { blockId: 'clothing_dry_all', params: {} },
      { blockId: 'item_refill_spray', params: { mode: 'refill', amount: 3 } },
    ],
  };

  const watcherItem = {
    id: 'yl_local_watcher_2',
    order: 1,
    createdAt: 1700000000010,
    updatedAt: 1700000000011,
    name: '自定义压力监控',
    kind: 'watcher',
    description: '只读观察自定义路径',
    pinned: true,
    enabled: true,
    metric: { metricId: 'custom_path', params: { path: 'V.custom.score' } },
  };

  const guardItem = {
    id: 'yl_local_guard_3',
    order: 2,
    createdAt: 1700000000020,
    updatedAt: 1700000000021,
    name: '高痛自动守护',
    kind: 'guard',
    description: '每次过场疼痛超标自动清零',
    pinned: false,
    enabled: true,
    trigger: 'passage',
    logic: 'or',
    conditions: [
      { metricId: 'pain', params: {}, op: '>=', value: 80 },
      { metricId: 'stress', params: {}, op: '>', value: 5000 },
    ],
    steps: [
      { blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } },
    ],
  };

  const codeJsItem = {
    id: 'yl_local_code_4',
    order: 3,
    createdAt: 1700000000030,
    updatedAt: 1700000000031,
    name: '高级JS脚本',
    kind: 'code',
    description: '仅手动点击执行',
    pinned: false,
    enabled: true,
    codeMode: 'js',
    source: 'V.pain = 0; // 中文注释',
    highRisk: true,
    legacyIndex: 2,
  };

  const codeScItem = {
    id: 'yl_local_code_5',
    order: 4,
    createdAt: 1700000000040,
    updatedAt: 1700000000041,
    name: '贴吧兼容脚本',
    kind: 'code',
    description: 'SugarCube 经典写法',
    pinned: false,
    enabled: true,
    codeMode: 'sugarcube',
    source: '[[一键止痛|$passage][$pain = 0]]',
    highRisk: true,
  };

  const allItems = [actionItem, watcherItem, guardItem, codeJsItem, codeScItem];

  // 1. Single-item export (passing single object directly)
  const singleRes = Share.exportItems(actionItem, { schema: Schema, registry: Registry, codeRunner: CodeRunner });
  assert.equal(singleRes.ok, true);
  assert.equal(singleRes.count, 1);
  assert.equal(singleRes.hasHighRisk, false);
  assert.ok(singleRes.shareCode.startsWith('CEYL1:'));

  const parsedSingle = Share.parseShareCode(singleRes.shareCode, Registry, { schema: Schema, codeRunner: CodeRunner });
  assert.equal(parsedSingle.ok, true);
  assert.equal(parsedSingle.count, 1);
  assert.equal(parsedSingle.hasHighRisk, false);
  assert.equal(parsedSingle.items[0].name, '战前一键整备 ⚔️');
  assert.equal(parsedSingle.items[0].kind, 'action');
  assert.deepEqual(parsedSingle.items[0].steps, actionItem.steps);
  assert.notEqual(parsedSingle.items[0].id, 'yl_local_action_1', 'transient local id must be stripped on export');

  // Verify raw envelope stripped transient local fields (id, order, createdAt, updatedAt, legacyIndex)
  const rawEnvelope = JSON.parse(Share.decodeBase64Utf8(singleRes.shareCode.slice('CEYL1:'.length)));
  assert.equal(rawEnvelope.format, 'CE_YANLING_SHARE');
  assert.equal(rawEnvelope.version, 1);
  assert.equal(rawEnvelope.items[0].id, undefined);
  assert.equal(rawEnvelope.items[0].order, undefined);
  assert.equal(rawEnvelope.items[0].createdAt, undefined);
  assert.equal(rawEnvelope.items[0].updatedAt, undefined);

  // 2. Selected subset export (2 of 5 items)
  const subsetRes = Share.exportItems([watcherItem, guardItem], { schema: Schema, registry: Registry, codeRunner: CodeRunner });
  assert.equal(subsetRes.ok, true);
  assert.equal(subsetRes.count, 2);
  assert.equal(subsetRes.hasHighRisk, false);
  const parsedSubset = Share.parseShareCode(subsetRes.shareCode, Registry, { schema: Schema, codeRunner: CodeRunner });
  assert.equal(parsedSubset.ok, true);
  assert.equal(parsedSubset.count, 2);
  assert.deepEqual(parsedSubset.items.map(i => i.kind), ['watcher', 'guard']);
  assert.deepEqual(parsedSubset.items[0].metric, watcherItem.metric);
  assert.equal(parsedSubset.items[1].trigger, 'passage');
  assert.equal(parsedSubset.items[1].logic, 'or');
  assert.deepEqual(parsedSubset.items[1].conditions, guardItem.conditions);

  // 3. Full library export across all 4 kinds (including Unicode + both code modes)
  const fullRes = Share.exportItems(allItems, { schema: Schema, registry: Registry, codeRunner: CodeRunner });
  assert.equal(fullRes.ok, true);
  assert.equal(fullRes.count, 5);
  assert.equal(fullRes.hasHighRisk, true);

  const parsedFull = Share.parseShareCode(`  \n${fullRes.shareCode}\n  `, Registry, { schema: Schema, codeRunner: CodeRunner });
  assert.equal(parsedFull.ok, true);
  assert.equal(parsedFull.count, 5);
  assert.equal(parsedFull.hasHighRisk, true);
  assert.deepEqual(parsedFull.items.map(i => i.kind), ['action', 'watcher', 'guard', 'code', 'code']);
  assert.deepEqual(parsedFull.items.map(i => i.name), allItems.map(i => i.name));
  assert.equal(parsedFull.items[3].codeMode, 'js');
  assert.equal(parsedFull.items[3].source, 'V.pain = 0; // 中文注释');
  assert.equal(parsedFull.items[4].codeMode, 'sugarcube');
  assert.equal(parsedFull.items[4].source, '[[一键止痛|$passage][$pain = 0]]');

  // Verify legacyIndex stripped on code export
  const rawFullEnv = JSON.parse(Share.decodeBase64Utf8(fullRes.shareCode.slice('CEYL1:'.length)));
  assert.equal(rawFullEnv.items[3].legacyIndex, undefined);

  // 4. Empty export rejected with friendly Chinese error
  const emptyRes = Share.exportItems([], { schema: Schema, registry: Registry });
  assert.equal(emptyRes.ok, false);
  assert.ok(emptyRes.error.includes('至少'), `expected Chinese error for empty export, got: ${emptyRes.error}`);

  // 5. Cross-environment vm.createContext (NO Buffer / btoa / TextEncoder) round-trip compatibility
  const vmHost = createFakeHost({
    localStorage: createStorage(),
    V: { passage: 'Bedroom', pain: 120, stress: 1000, spray: 1, spraymax: 5, upperwet: 200, custom: { score: 88 } },
  });
  for (const rel of [
    'scripts/CE_YanlingSchema.js',
    'scripts/CE_YanlingRegistry.js',
    'scripts/CE_YanlingCodeRunner.js',
    'scripts/CE_YanlingRuntime.js',
    'scripts/CE_YanlingStore.js',
    'scripts/CE_YanlingShare.js',
  ]) {
    vmHost.runScript(rel);
  }
  const vmParsed = vmHost.setup.CEYanlingShare.parseShareCode(fullRes.shareCode, vmHost.setup.CEYanlingRegistry);
  assert.equal(vmParsed.ok, true, `vm host must decode Node-generated share code cleanly: ${vmParsed.error}`);
  assert.equal(vmParsed.count, 5);
  assert.equal(vmParsed.items[0].name, '战前一键整备 ⚔️');

  // Re-export inside vm host and decode back in Node!
  const vmExport = vmHost.setup.CEYanlingShare.exportItems(vmParsed.items);
  assert.equal(vmExport.ok, true);
  const nodeReparsed = Share.parseShareCode(vmExport.shareCode, Registry, { schema: Schema, codeRunner: CodeRunner });
  assert.equal(nodeReparsed.ok, true);
  assert.deepEqual(nodeReparsed.items.map(i => i.name), allItems.map(i => i.name));
  assert.deepEqual(nodeReparsed.items[0].steps, actionItem.steps);

  // Execute round-tripped action in vm host to verify exact behavioral equivalence
  const execRes = vmHost.setup.CEYanlingRuntime.executeAction(vmParsed.items[0], { host: vmHost.context });
  assert.equal(execRes.ok, true);
  assert.equal(vmHost.V.pain, 0);
  assert.equal(vmHost.V.upperwet, 0);
  assert.equal(vmHost.V.spray, 5);
});

test('Slice 2: Corrupted, truncated, bad-prefix, incompatible-version, prototype-pollution, and code-tainted guard share codes fail safely with clear Chinese errors', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const CodeRunner = loadModule('scripts/CE_YanlingCodeRunner.js');
  const Share = loadModule('scripts/CE_YanlingShare.js');

  const opts = { schema: Schema, codeRunner: CodeRunner };
  const validExp = Share.exportItems(
    {
      name: '正常止痛',
      kind: 'action',
      steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
    },
    { schema: Schema, registry: Registry, codeRunner: CodeRunner },
  );
  assert.equal(validExp.ok, true);

  function assertChineseFail(res, label, expectedRegex) {
    assert.equal(res.ok, false, `${label}: expected ok=false`);
    assert.equal(typeof res.error, 'string', `${label}: expected string error`);
    assert.ok(/[\u4e00-\u9fa5]/.test(res.error), `${label}: expected Chinese error, got "${res.error}"`);
    if (expectedRegex) {
      assert.match(res.error, expectedRegex, `${label}: error "${res.error}" did not match ${expectedRegex}`);
    }
  }

  // 1. Empty / whitespace / non-string
  assertChineseFail(Share.parseShareCode('', Registry, opts), 'empty', /请输入/);
  assertChineseFail(Share.parseShareCode('   \n\t  ', Registry, opts), 'whitespace', /请输入/);
  assertChineseFail(Share.parseShareCode(null, Registry, opts), 'null', /请输入/);

  // 2. Bad prefix & future version prefix
  assertChineseFail(Share.parseShareCode('HELLO:abc', Registry, opts), 'bad prefix', /CEYL1:/);
  assertChineseFail(Share.parseShareCode('{"items":[]}', Registry, opts), 'raw json', /CEYL1:/);
  assertChineseFail(Share.parseShareCode('CEYL2:' + validExp.shareCode.slice(6), Registry, opts), 'future prefix CEYL2', /版本/);

  // 3. Empty payload, invalid Base64, misplaced padding, invalid UTF-8
  assertChineseFail(Share.parseShareCode('CEYL1:', Registry, opts), 'empty payload', /截断|不完整/);
  assertChineseFail(Share.parseShareCode('CEYL1:!!!not-base64!!!', Registry, opts), 'invalid b64', /损坏|截断/);
  assertChineseFail(Share.parseShareCode('CEYL1:AB=C', Registry, opts), 'misplaced pad', /损坏|截断/);
  assertChineseFail(Share.parseShareCode('CEYL1:////', Registry, opts), 'invalid utf8 bytes', /损坏|截断/);

  // 4. Truncated valid share code at multiple cut points
  for (const cut of [1, 2, 3, 5, Math.floor(validExp.shareCode.length / 2)]) {
    const truncated = validExp.shareCode.slice(0, validExp.shareCode.length - cut);
    assertChineseFail(Share.parseShareCode(truncated, Registry, opts), `truncated-${cut}`, /损坏|截断/);
  }

  // 5. Wrong format & incompatible envelope versions
  const encodeRaw = obj => 'CEYL1:' + Share.encodeBase64Utf8(JSON.stringify(obj));
  assertChineseFail(
    Share.parseShareCode(encodeRaw({ format: 'OTHER_MOD', version: 1, items: [] }), Registry, opts),
    'wrong format',
    /格式/,
  );
  assertChineseFail(
    Share.parseShareCode(encodeRaw({ format: 'CE_YANLING_SHARE', version: 99, items: [] }), Registry, opts),
    'future json version 99',
    /版本过新|v99/,
  );
  assertChineseFail(
    Share.parseShareCode(encodeRaw({ format: 'CE_YANLING_SHARE', version: 0, items: [] }), Registry, opts),
    'bad json version 0',
    /版本/,
  );
  assertChineseFail(
    Share.parseShareCode(encodeRaw({ format: 'CE_YANLING_SHARE', version: 1, items: [] }), Registry, opts),
    'empty items',
    /不包含任何/,
  );

  // 6. Prototype pollution keys rejected without polluting Object.prototype
  const protoJson = '{"format":"CE_YANLING_SHARE","version":1,"items":[{"name":"正常","kind":"action","steps":[{"blockId":"clothing_dry_all","params":{"__proto__":{"cePolluted":true}}}]}]}';
  assertChineseFail(
    Share.parseShareCode('CEYL1:' + Share.encodeBase64Utf8(protoJson), Registry, opts),
    'prototype pollution __proto__',
    /原型链|安全/,
  );
  assert.equal(({}).cePolluted, undefined);

  const ctorJson = '{"format":"CE_YANLING_SHARE","version":1,"constructor":{"bad":1},"items":[{"name":"正常","kind":"action","steps":[{"blockId":"clothing_dry_all","params":{}}]}]}';
  assertChineseFail(
    Share.parseShareCode('CEYL1:' + Share.encodeBase64Utf8(ctorJson), Registry, opts),
    'prototype pollution constructor',
    /原型链|安全/,
  );

  // 7. Invalid schema items (unknown blockId, missing name, empty code source)
  assertChineseFail(
    Share.parseShareCode(
      encodeRaw({
        format: 'CE_YANLING_SHARE',
        version: 1,
        items: [{ name: '坏积木', kind: 'action', steps: [{ blockId: 'nonexistent_block_xyz', params: {} }] }],
      }),
      Registry,
      opts,
    ),
    'unknown blockId',
    /校验失败|未注册/,
  );
  assertChineseFail(
    Share.parseShareCode(
      encodeRaw({
        format: 'CE_YANLING_SHARE',
        version: 1,
        items: [{ name: '空代码', kind: 'code', codeMode: 'js', source: '   ' }],
      }),
      Registry,
      opts,
    ),
    'empty code source',
    /校验失败|不能为空/,
  );

  // 8. Tampered code-in-guard payloads strictly rejected (BOTH with schema AND standalone without schema!)
  const tamperedGuards = [
    {
      label: 'guard with source',
      item: {
        name: '篡改守护1',
        kind: 'guard',
        trigger: 'passage',
        logic: 'and',
        conditions: [{ metricId: 'pain', params: {}, op: '>=', value: 50 }],
        steps: [{ blockId: 'clothing_dry_all', params: {} }],
        source: 'V.money = 999999;',
      },
    },
    {
      label: 'guard with codeMode',
      item: {
        name: '篡改守护2',
        kind: 'guard',
        trigger: 'passage',
        logic: 'and',
        conditions: [{ metricId: 'pain', params: {}, op: '>=', value: 50 }],
        steps: [{ blockId: 'clothing_dry_all', params: {} }],
        codeMode: 'js',
      },
    },
    {
      label: 'guard with code_eval step',
      item: {
        name: '篡改守护3',
        kind: 'guard',
        trigger: 'passage',
        logic: 'and',
        conditions: [{ metricId: 'pain', params: {}, op: '>=', value: 50 }],
        steps: [{ blockId: 'code_eval', params: { source: 'evil()' } }],
      },
    },
    {
      label: 'guard with code-marked step',
      item: {
        name: '篡改守护4',
        kind: 'guard',
        trigger: 'passage',
        logic: 'and',
        conditions: [{ metricId: 'pain', params: {}, op: '>=', value: 50 }],
        steps: [{ blockId: 'clothing_dry_all', kind: 'code', source: 'evil()', params: {} }],
      },
    },
  ];

  for (const tc of tamperedGuards) {
    const code = encodeRaw({ format: 'CE_YANLING_SHARE', version: 1, items: [tc.item] });
    assertChineseFail(Share.parseShareCode(code, Registry, opts), `${tc.label} (with schema)`, /自动守护|高危|高级代码|拦截|禁止/);
    assertChineseFail(Share.parseShareCode(code), `${tc.label} (standalone defense-in-depth)`, /自动守护|高级代码|拦截|禁止/);
    assertChineseFail(Share.exportItems(tc.item, { schema: Schema, registry: Registry }), `${tc.label} export blocked`, /自动守护|高级代码|禁止|校验失败/);
  }

  // 9. Guard with scene-jump step also rejected
  const sceneJumpBlock = Registry.getActionBlocks().find(b => b.executionKind === 'scene-jump');
  assert.ok(sceneJumpBlock, 'registry should have at least one scene-jump block for guard rejection test');
  const jumpGuardCode = encodeRaw({
    format: 'CE_YANLING_SHARE',
    version: 1,
    items: [{
      name: '非法传送守护',
      kind: 'guard',
      trigger: 'passage',
      logic: 'and',
      conditions: [{ metricId: 'pain', params: {}, op: '>=', value: 50 }],
      steps: [{ blockId: sceneJumpBlock.id, params: Registry.getDefaultParams(sceneJumpBlock.id) }],
    }],
  });
  assertChineseFail(Share.parseShareCode(jumpGuardCode, Registry, opts), 'scene-jump guard', /场景跳转|自动守护|校验失败/);
});

test('Slice 3: Security review preview defaults all Code Yanling unchecked with full source exposed, and applyImport enforces suffix merge by default vs explicit overwrite', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const CodeRunner = loadModule('scripts/CE_YanlingCodeRunner.js');
  const StoreMod = loadModule('scripts/CE_YanlingStore.js');
  const Share = loadModule('scripts/CE_YanlingShare.js');

  const store = StoreMod.createStore({
    storage: createStorage(),
    schema: Schema,
    registry: Registry,
  });

  // Pre-seed local library with 2 existing items (index 0: action, index 1: code)
  const localAction = store.create({
    name: '战前整备',
    kind: 'action',
    description: '本地旧版本',
    pinned: true,
    steps: [{ blockId: 'clothing_dry_all', params: {} }],
  });
  assert.equal(localAction.ok, true);

  const localCode = store.create({
    name: '旧代码快捷',
    kind: 'code',
    codeMode: 'js',
    source: 'V.pain = 1;',
    pinned: false,
  });
  assert.equal(localCode.ok, true);

  // Build share package containing:
  // 0: duplicate-named action ("战前整备") with different steps
  // 1: duplicate-named action ("战前整备") AGAIN inside same batch (tests batch suffix dedup!)
  // 2: new watcher
  // 3: new guard
  // 4: high-risk JS code item
  // 5: high-risk SugarCube code item
  const packItems = [
    {
      name: '战前整备',
      kind: 'action',
      description: '社区新版连招',
      steps: [
        { blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } },
        { blockId: 'clothing_dry_all', params: {} },
      ],
    },
    {
      name: '战前整备',
      kind: 'action',
      description: '包内同名第二条',
      steps: [{ blockId: 'clothing_repair_worn', params: { slot: 'all' } }],
    },
    {
      name: '疼痛监控',
      kind: 'watcher',
      pinned: true,
      metric: { metricId: 'pain', params: {} },
    },
    {
      name: '自动止痛守护',
      kind: 'guard',
      trigger: 'passage',
      logic: 'and',
      conditions: [{ metricId: 'pain', params: {}, op: '>=', value: 50 }],
      steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
    },
    {
      name: '社区JS脚本',
      kind: 'code',
      codeMode: 'js',
      source: 'V.money += 5000;',
    },
    {
      name: '社区贴吧链接',
      kind: 'code',
      codeMode: 'sugarcube',
      source: '[[一键回满|$passage][$pain = 0]]',
    },
  ];

  const exp = Share.exportItems(packItems, { schema: Schema, registry: Registry, codeRunner: CodeRunner });
  assert.equal(exp.ok, true);
  assert.equal(exp.hasHighRisk, true);

  const parsed = Share.parseShareCode(exp.shareCode, Registry, { schema: Schema, codeRunner: CodeRunner });
  assert.equal(parsed.ok, true);

  // 1. Build import preview against existing store items
  const preview = Share.buildImportPreview(parsed, store.list(), Registry, { schema: Schema, codeRunner: CodeRunner });
  assert.equal(preview.ok, true);
  assert.equal(preview.totalCount, 6);
  assert.equal(preview.highRiskCount, 2);
  assert.equal(preview.hasHighRisk, true);
  assert.equal(preview.conflictCount, 2);
  assert.equal(preview.entries.length, 6);

  // Entry 0 & 1: duplicate name conflict with distinct non-colliding suffix names
  assert.equal(preview.entries[0].kind, 'action');
  assert.equal(preview.entries[0].kindLabel, '动作言灵');
  assert.equal(preview.entries[0].isHighRisk, false);
  assert.equal(preview.entries[0].defaultSelected, true);
  assert.equal(preview.entries[0].hasNameConflict, true);
  assert.ok(preview.entries[0].summary.includes('疼痛') && preview.entries[0].summary.includes('烘干'));
  assert.notEqual(preview.entries[0].resolvedSuffixName, '战前整备');
  assert.notEqual(preview.entries[1].resolvedSuffixName, '战前整备');
  assert.notEqual(preview.entries[0].resolvedSuffixName, preview.entries[1].resolvedSuffixName);

  // Entry 2: watcher
  assert.equal(preview.entries[2].kindLabel, '状态监控');
  assert.equal(preview.entries[2].isHighRisk, false);
  assert.equal(preview.entries[2].defaultSelected, true);
  assert.equal(preview.entries[2].hasNameConflict, false);
  assert.ok(preview.entries[2].summary.includes('监控'));

  // Entry 3: guard
  assert.equal(preview.entries[3].kindLabel, '自动守护');
  assert.equal(preview.entries[3].isHighRisk, false);
  assert.equal(preview.entries[3].defaultSelected, true);
  assert.ok(preview.entries[3].summary.includes('每次过场'));

  // Entry 4 & 5: Code Yanling -> HIGH RISK, UNCHECKED BY DEFAULT, FULL SOURCE EXPOSED
  assert.equal(preview.entries[4].kindLabel, '高级代码言灵');
  assert.equal(preview.entries[4].isHighRisk, true);
  assert.equal(preview.entries[4].defaultSelected, false);
  assert.equal(preview.entries[4].sourcePreview, 'V.money += 5000;');
  assert.equal(preview.entries[4].codeModeLabel, 'JS 片段');

  assert.equal(preview.entries[5].kindLabel, '高级代码言灵');
  assert.equal(preview.entries[5].isHighRisk, true);
  assert.equal(preview.entries[5].defaultSelected, false);
  assert.equal(preview.entries[5].sourcePreview, '[[一键回满|$passage][$pain = 0]]');
  assert.equal(preview.entries[5].codeModeLabel, 'SugarCube 兼容');

  // 2. Apply import with default selection + default conflictStrategy ("suffix")
  const defaultSel = Object.fromEntries(preview.entries.map(e => [e.index, e.defaultSelected]));
  const resSuffix = Share.applyImport(preview, defaultSel, {
    store,
    schema: Schema,
    registry: Registry,
    codeRunner: CodeRunner,
  });
  assert.equal(resSuffix.ok, true);
  assert.equal(resSuffix.importedCount, 4, 'only 4 non-high-risk entries imported by default');
  assert.equal(resSuffix.overwrittenCount, 0);
  assert.equal(resSuffix.skippedCount, 2, '2 unchecked code items must be skipped');
  assert.equal(resSuffix.importedIds.length, 4);

  const afterSuffix = store.list();
  assert.equal(afterSuffix.length, 6, '2 original + 4 imported = 6 items');
  // Original local "战前整备" MUST remain intact (unmodified!)
  const origLocal = afterSuffix.find(i => i.id === localAction.item.id);
  assert.equal(origLocal.name, '战前整备');
  assert.equal(origLocal.description, '本地旧版本');
  assert.deepEqual(origLocal.steps, [{ blockId: 'clothing_dry_all', params: {} }]);
  // Neither code item was imported
  assert.equal(afterSuffix.some(i => i.name === '社区JS脚本'), false);
  assert.equal(afterSuffix.some(i => i.name === '社区贴吧链接'), false);
  // All names in store must be unique
  assert.equal(new Set(afterSuffix.map(i => i.name)).size, afterSuffix.length);

  // 3. Explicit selection of high-risk code entry #4 imports it cleanly
  const resCodeOnly = Share.applyImport(preview, { 4: true }, {
    store,
    schema: Schema,
    registry: Registry,
    codeRunner: CodeRunner,
  });
  assert.equal(resCodeOnly.ok, true);
  assert.equal(resCodeOnly.importedCount, 1);
  assert.equal(resCodeOnly.skippedCount, 5);
  const importedCode = store.list({ kind: 'code' }).find(i => i.name === '社区JS脚本');
  assert.ok(importedCode);
  assert.equal(importedCode.source, 'V.money += 5000;');
  assert.equal(importedCode.highRisk, true);

  // 4. Explicit conflictStrategy: "overwrite" updates matching item in-place preserving order
  const overwriteExp = Share.exportItems([
    {
      name: '战前整备',
      kind: 'action',
      description: '覆写后的新版本',
      steps: [{ blockId: 'item_refill_spray', params: { mode: 'refill', amount: 3 } }],
    },
    {
      name: '旧代码快捷',
      kind: 'action',
      description: '跨形态覆盖为安全动作言灵',
      steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
    },
  ], { schema: Schema, registry: Registry, codeRunner: CodeRunner });
  const overwriteParsed = Share.parseShareCode(overwriteExp.shareCode, Registry, { schema: Schema, codeRunner: CodeRunner });
  const overwritePreview = Share.buildImportPreview(overwriteParsed, store.list(), Registry, { schema: Schema, codeRunner: CodeRunner });
  assert.equal(overwritePreview.conflictCount, 2);

  const countBeforeOverwrite = store.list().length;
  const resOverwrite = Share.applyImport(overwritePreview, { 0: true, 1: true }, {
    store,
    conflictStrategy: 'overwrite',
    schema: Schema,
    registry: Registry,
    codeRunner: CodeRunner,
  });
  assert.equal(resOverwrite.ok, true);
  assert.equal(resOverwrite.overwrittenCount, 2);
  assert.equal(resOverwrite.importedCount, 0);
  assert.equal(store.list().length, countBeforeOverwrite, 'overwrite must not increase total item count');

  const afterOverwrite = store.list();
  // Same-kind overwrite preserved exact order=0 and replaced steps
  assert.equal(afterOverwrite[0].name, '战前整备');
  assert.equal(afterOverwrite[0].description, '覆写后的新版本');
  assert.deepEqual(afterOverwrite[0].steps, [{ blockId: 'item_refill_spray', params: { mode: 'refill', amount: 3 } }]);
  // Cross-kind overwrite (code -> clean action) preserved exact order=1 and dropped stale code fields
  assert.equal(afterOverwrite[1].name, '旧代码快捷');
  assert.equal(afterOverwrite[1].kind, 'action');
  assert.equal(afterOverwrite[1].source, undefined);
  assert.equal(afterOverwrite[1].codeMode, undefined);

  // 5. Tampered guard entry injected into synthetic preview MUST be blocked even on overwrite!
  const tamperedPreview = {
    ok: true,
    entries: [{
      index: 0,
      name: '战前整备',
      kind: 'guard',
      isHighRisk: false,
      defaultSelected: false,
      item: {
        name: '战前整备',
        kind: 'guard',
        trigger: 'passage',
        logic: 'and',
        conditions: [{ metricId: 'pain', params: {}, op: '>=', value: 50 }],
        steps: [{ blockId: 'clothing_dry_all', params: {} }],
        source: 'V.money = 999999;',
      },
    }],
  };
  const tamperedRes = Share.applyImport(tamperedPreview, { 0: true }, {
    store,
    conflictStrategy: 'overwrite',
    schema: Schema,
    registry: Registry,
    codeRunner: CodeRunner,
  });
  assert.equal(tamperedRes.ok, false);
  assert.equal(tamperedRes.overwrittenCount, 0);
  assert.equal(tamperedRes.importedCount, 0);
  assert.ok(tamperedRes.errors.length > 0);
  // Original item untouched!
  assert.equal(store.list()[0].kind, 'action');
  assert.equal(store.list()[0].description, '覆写后的新版本');
});

function createStrictUiDom() {
  class StrictEl {
    constructor(tagName) {
      this.tagName = String(tagName || 'div').toUpperCase();
      this.id = '';
      this.className = '';
      this._text = '';
      this.value = '';
      this.type = '';
      this.checked = false;
      this.disabled = false;
      this.readOnly = false;
      this.placeholder = '';
      this.selectedCalled = false;
      this.children = [];
      this.parentNode = null;
      this.attributes = new Map();
      this._listeners = new Map();
      this.onclick = null;
      this.onchange = null;
      this.oninput = null;
    }
    get firstChild() { return this.children[0] || null; }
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
      this.textContent = '';
    }
    select() {
      this.selectedCalled = true;
    }
    setAttribute(k, v) {
      const key = String(k);
      const strVal = String(v);
      this.attributes.set(key, strVal);
      if (key === 'id') this.id = strVal;
      if (key === 'class') this.className = strVal;
      if (key === 'readonly') this.readOnly = true;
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

function mountFullYanlingHost(extraOverrides = {}) {
  const { document: doc } = createStrictUiDom();
  const host = createFakeHost(Object.assign({
    document: doc,
    localStorage: createStorage(),
    V: {
      passage: 'Domus Street',
      pain: 120,
      stress: 2000,
      money: 5000,
      upperwet: 180,
      spray: 1,
      spraymax: 5,
    },
    passages: ['Domus Street', 'Bedroom'],
  }, extraOverrides));

  for (const rel of [
    'scripts/CE_YanlingSchema.js',
    'scripts/CE_YanlingRegistry.js',
    'scripts/CE_YanlingCodeRunner.js',
    'scripts/CE_YanlingRuntime.js',
    'scripts/CE_YanlingStore.js',
    'scripts/CE_YanlingShare.js',
    'scripts/CE_YanlingUI.js',
  ]) {
    host.runScript(rel);
  }

  const panelRoot = doc.createElement('div');
  panelRoot.id = 'CE-yanling-panel-root';
  doc.body.appendChild(panelRoot);

  const sidebarRoot = doc.createElement('div');
  sidebarRoot.id = 'CE-yanling-sidebar-root';
  doc.body.appendChild(sidebarRoot);

  return { host, doc, panelRoot, sidebarRoot };
}

test('Slice 4: boot.json order, auto-registration in all load orders, strict XSS-free Share Export/Import Preview UI, high-risk interception, and conflict strategy UI', () => {
  const { readJson } = require('./helpers/fake_host');

  // 1. Verify boot.json load order: CE_YanlingShare.js right after CE_YanlingStore.js and before CE_YanlingUI.js
  const boot = readJson('boot.json');
  const scripts = boot.scriptFileList;
  const storeIdx = scripts.indexOf('scripts/CE_YanlingStore.js');
  const shareIdx = scripts.indexOf('scripts/CE_YanlingShare.js');
  const uiIdx = scripts.indexOf('scripts/CE_YanlingUI.js');
  assert.ok(storeIdx >= 0 && shareIdx === storeIdx + 1 && uiIdx > shareIdx,
    `CE_YanlingShare.js must be right after CE_YanlingStore.js and before CE_YanlingUI.js (store=${storeIdx}, share=${shareIdx}, ui=${uiIdx})`);

  // 2. Verify lazy :storyready registration & reverse load order both auto-attach the "share" view
  const lazyHost = createFakeHost({ setup: undefined, document: createStrictUiDom().document });
  for (const rel of [
    'scripts/CE_YanlingSchema.js',
    'scripts/CE_YanlingRegistry.js',
    'scripts/CE_YanlingCodeRunner.js',
    'scripts/CE_YanlingRuntime.js',
    'scripts/CE_YanlingStore.js',
    'scripts/CE_YanlingShare.js',
    'scripts/CE_YanlingUI.js',
  ]) {
    lazyHost.runScript(rel);
  }
  lazyHost.context.setup = {};
  lazyHost.trigger(':storyready');
  assert.ok(lazyHost.context.setup.CEYanlingShare, 'CEYanlingShare must lazy-register on :storyready');
  const lazyPanel = lazyHost.document.createElement('div');
  lazyHost.document.body.appendChild(lazyPanel);
  lazyHost.context.setup.CEYanlingUI.renderMainPanel(lazyPanel, lazyHost.context);
  lazyPanel.querySelector('button[data-view="share"]').click();
  assert.ok(lazyPanel.querySelector('.CE-yanling-share-view'), 'share view must render after lazy :storyready registration');

  // 3. Full strict-DOM E2E in boot.json order (NO manual :storyready required!)
  const copiedTexts = [];
  const { host, panelRoot, sidebarRoot } = mountFullYanlingHost({
    globals: {
      navigator: {
        clipboard: {
          writeText(text) {
            copiedTexts.push(String(text));
            return Promise.resolve();
          },
        },
      },
    },
  });

  const store = host.setup.CEYanlingStore;
  const act1 = store.create({
    name: '战前一键整备',
    kind: 'action',
    pinned: true,
    steps: [
      { blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } },
      { blockId: 'clothing_dry_all', params: {} },
    ],
  });
  const watch1 = store.create({
    name: '疼痛实时监控',
    kind: 'watcher',
    pinned: true,
    metric: { metricId: 'pain', params: {} },
  });
  const guard1 = store.create({
    name: '高痛自动守护',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metricId: 'pain', params: {}, op: '>=', value: 80 }],
    steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
  });
  const code1 = store.create({
    name: '<img src=x onerror=window.__shareXss=1>高危JS脚本',
    kind: 'code',
    codeMode: 'js',
    source: 'V.money += 1234; /* <script>window.__shareXss=2</script> */',
    pinned: false,
  });
  assert.ok(act1.ok && watch1.ok && guard1.ok && code1.ok);

  host.setup.CEYanlingUI.renderMainPanel(panelRoot, host.context);
  host.setup.CEYanlingUI.renderSidebar(sidebarRoot, host.context);

  // Quick single-item export directly from "mine" quickbar
  const quickSelect = panelRoot.querySelector('select[data-role="quick-export-select"]');
  assert.ok(quickSelect, 'mine view quickbar should provide single-item quick export selector');
  quickSelect.setChange(act1.item.id);
  panelRoot.querySelector('button[data-action="quick-export-single"]').click();
  const quickCode = panelRoot.querySelector('textarea[data-role="quick-export-output"]')?.value || '';
  assert.ok(quickCode.startsWith('CEYL1:'), 'quick single export must generate CEYL1 share code');
  const quickParsed = host.setup.CEYanlingShare.parseShareCode(quickCode, host.setup.CEYanlingRegistry);
  assert.equal(quickParsed.ok, true);
  assert.equal(quickParsed.count, 1);
  assert.equal(quickParsed.items[0].name, '战前一键整备');

  // Switch to "导入 / 导出" view
  panelRoot.querySelector('button[data-view="share"]').click();
  assert.ok(panelRoot.querySelector('.CE-yanling-share-view'), 'clicking share nav tab must render CEYanlingShare view');
  assert.equal(panelRoot.querySelectorAll('img').length, 0);
  assert.equal(host.context.__shareXss, undefined);

  // Single-item export button inside export list
  const singleBtns = panelRoot.querySelectorAll('button[data-action="share-export-single"]');
  assert.equal(singleBtns.length, 4);
  singleBtns[1].click(); // watcher only
  const singleOut = panelRoot.querySelector('textarea[data-role="share-export-output"]')?.value || '';
  assert.ok(singleOut.startsWith('CEYL1:'));
  assert.equal(host.setup.CEYanlingShare.parseShareCode(singleOut, host.setup.CEYanlingRegistry).count, 1);

  // Multi-select export: deselect all -> select 2 -> generate
  panelRoot.querySelector('button[data-action="share-select-none"]').click();
  const expCheckboxes = panelRoot.querySelectorAll('input[data-action="share-toggle-export-item"]');
  assert.equal(expCheckboxes.length, 4);
  expCheckboxes[0].setChecked(true);
  expCheckboxes[2].setChecked(true);
  panelRoot.querySelector('button[data-action="share-generate-code"]').click();
  const subsetOut = panelRoot.querySelector('textarea[data-role="share-export-output"]')?.value || '';
  assert.equal(host.setup.CEYanlingShare.parseShareCode(subsetOut, host.setup.CEYanlingRegistry).count, 2);

  // Full export + Copy share code button
  panelRoot.querySelector('button[data-action="share-select-all"]').click();
  panelRoot.querySelector('button[data-action="share-generate-code"]').click();
  const fullOut = panelRoot.querySelector('textarea[data-role="share-export-output"]')?.value || '';
  assert.equal(host.setup.CEYanlingShare.parseShareCode(fullOut, host.setup.CEYanlingRegistry).count, 4);

  panelRoot.querySelector('button[data-action="share-copy-code"]').click();
  assert.equal(copiedTexts.length, 1);
  assert.equal(copiedTexts[0], fullOut);

  // Import error handling in UI: invalid code produces Chinese error without crashing
  const importInput = panelRoot.querySelector('textarea[data-role="share-import-input"]');
  importInput.setInput('CEYL9:broken-code');
  panelRoot.querySelector('button[data-action="share-parse-preview"]').click();
  const errBox = panelRoot.querySelector('[data-role="share-import-error"]');
  assert.ok(errBox && /版本/.test(errBox.textContent), `expected Chinese version error, got: ${errBox?.textContent}`);
  assert.equal(panelRoot.querySelector('[data-role="share-import-preview"]'), null);

  // Import valid 4-kind share code -> inspect controlled Chinese preview checklist
  importInput.setInput(fullOut);
  panelRoot.querySelector('button[data-action="share-parse-preview"]').click();

  const previewBox = panelRoot.querySelector('[data-role="share-import-preview"]');
  assert.ok(previewBox, 'valid share code must render preview checklist');
  assert.equal(panelRoot.querySelectorAll('img').length, 0, 'preview must have zero XSS <img> tags');
  assert.equal(panelRoot.querySelectorAll('script').length, 0, 'preview must have zero XSS <script> tags');
  assert.equal(host.context.__shareXss, undefined);

  const previewItems = previewBox.querySelectorAll('.CE-yanling-share-preview-item');
  assert.equal(previewItems.length, 4);

  // Verify safe items checked by default, high-risk code item UNCHECKED + red class + expanded full source
  const importCheckboxes = previewBox.querySelectorAll('input[data-action="share-toggle-import-item"]');
  assert.equal(importCheckboxes.length, 4);
  assert.equal(importCheckboxes[0].checked, true);
  assert.equal(importCheckboxes[1].checked, true);
  assert.equal(importCheckboxes[2].checked, true);
  assert.equal(importCheckboxes[3].checked, false, 'Code Yanling MUST default unchecked in preview UI');

  const highRiskRow = previewItems[3];
  assert.ok(highRiskRow.matches('.CE-yanling-share-high-risk'), 'Code Yanling preview row must have .CE-yanling-share-high-risk');
  const sourcePre = highRiskRow.querySelector('pre[data-role="share-source-code"]');
  assert.ok(sourcePre, 'Code Yanling complete source must be expanded by default in <pre>');
  assert.equal(sourcePre.textContent, 'V.money += 1234; /* <script>window.__shareXss=2</script> */');

  // Verify conflict notice & default suffix strategy
  const strategySelect = previewBox.querySelector('select[data-field="share-conflict-strategy"]');
  assert.equal(strategySelect.value, 'suffix', 'default conflict strategy must be suffix');
  assert.ok(previewItems[0].querySelector('[data-role="share-conflict-notice"]')?.textContent.includes('(导入)'));

  // Confirm import with default selection & suffix strategy -> adds 3 suffixed items, skips unchecked code item
  previewBox.querySelector('button[data-action="share-confirm-import"]').click();
  assert.equal(store.list().length, 7, '4 existing + 3 imported safe items = 7 (high-risk code skipped!)');
  assert.equal(store.list({ kind: 'code' }).length, 1, 'unchecked code item must NOT be imported');
  assert.ok(store.list().some(i => i.name === '战前一键整备'));
  assert.ok(store.list().some(i => i.name === '战前一键整备 (导入)'));

  // Re-parse, manually check the high-risk code entry, switch conflict strategy to "overwrite", and confirm!
  const importInput2 = panelRoot.querySelector('textarea[data-role="share-import-input"]');
  importInput2.setInput(fullOut);
  panelRoot.querySelector('button[data-action="share-parse-preview"]').click();

  const previewBox2 = panelRoot.querySelector('[data-role="share-import-preview"]');
  const strategySelect2 = previewBox2.querySelector('select[data-field="share-conflict-strategy"]');
  strategySelect2.setChange('overwrite');
  const firstConflictNotice = previewBox2.querySelectorAll('.CE-yanling-share-preview-item')[0].querySelector('[data-role="share-conflict-notice"]');
  assert.ok(firstConflictNotice?.textContent.includes('覆盖'), 'switching to overwrite must update conflict warning text');

  // Manually check ONLY the high-risk code entry and entry 0
  const cbs2 = previewBox2.querySelectorAll('input[data-action="share-toggle-import-item"]');
  cbs2[1].setChecked(false);
  cbs2[2].setChecked(false);
  cbs2[3].setChecked(true);
  previewBox2.querySelector('button[data-action="share-confirm-import"]').click();

  assert.equal(store.list().length, 7, 'overwriting 2 existing items keeps total count at 7');
  const fbText = panelRoot.querySelector('.CE-yanling-feedback')?.textContent || '';
  assert.ok(fbText.includes('覆盖 2 条'), `feedback should report 2 overwritten items, got: ${fbText}`);
});

test('Slice 5: Two-step confirmed Reset Local Yanling Library safely clears store + Undo + sidebar and returns to empty-state onboarding (while cancel & clearCEVars preserve store)', () => {
  const { host, panelRoot, sidebarRoot } = mountFullYanlingHost();
  const store = host.setup.CEYanlingStore;
  const runtime = host.setup.CEYanlingRuntime;

  const created = store.create({
    name: '待清空止痛言灵',
    kind: 'action',
    pinned: true,
    steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
  });
  assert.equal(created.ok, true);

  // Execute action so Undo buffer is active
  const execRes = runtime.executeAction(created.item, { host: host.context });
  assert.equal(execRes.ok, true);
  assert.equal(runtime.canUndo(), true);

  host.setup.CEYanlingUI.renderMainPanel(panelRoot, host.context);
  host.setup.CEYanlingUI.renderSidebar(sidebarRoot, host.context);
  assert.equal(sidebarRoot.querySelectorAll('button[data-yanling-id]').length, 1);

  // 1. Test two-step reset inside "share" view: first click opens inline confirm, Cancel keeps store & Undo intact
  panelRoot.querySelector('button[data-view="share"]').click();
  assert.equal(panelRoot.querySelector('[data-role="reset-confirm-panel"]'), null, 'confirmation panel must be hidden before click');

  panelRoot.querySelector('button[data-action="reset-library"]').click();
  const confirmPanel = panelRoot.querySelector('[data-role="reset-confirm-panel"]');
  assert.ok(confirmPanel, 'clicking reset button must open inline two-step confirmation panel');
  assert.equal(store.list().length, 1, 'store must NOT be cleared before explicit confirmation');
  assert.equal(runtime.canUndo(), true);

  // Cancel -> leaves store & Undo intact
  confirmPanel.querySelector('button[data-action="reset-library-cancel"]').click();
  assert.equal(panelRoot.querySelector('[data-role="reset-confirm-panel"]'), null);
  assert.equal(store.list().length, 1);
  assert.equal(runtime.canUndo(), true);

  // Re-open & Confirm -> clears store, clears Undo, refreshes sidebar, returns to "mine" empty-state onboarding!
  panelRoot.querySelector('button[data-action="reset-library"]').click();
  panelRoot.querySelector('button[data-action="reset-library-confirm"]').click();

  assert.equal(store.list().length, 0, 'store must be completely emptied after confirmed reset');
  assert.equal(runtime.canUndo(), false, 'runtime Undo buffer must be cleared on library reset');
  assert.ok(panelRoot.querySelector('.CE-yanling-empty-onboarding'), 'main panel must return to empty-state onboarding after reset');
  assert.equal(sidebarRoot.querySelectorAll('button[data-yanling-id]').length, 0, 'sidebar pinned buttons must clear after reset');
  assert.ok(sidebarRoot.querySelector('.CE-yanling-sidebar-empty'), 'sidebar must display empty state hint');

  // Verify persisted localStorage reflects empty library
  const persisted = JSON.parse(host.localStorage.getItem('CE_Yanling_v1'));
  assert.deepEqual(persisted.items, []);

  // 2. Test two-step reset directly from "mine" view quickbar
  const item2 = store.create({
    name: '主面板快捷重置测试',
    kind: 'watcher',
    pinned: true,
    metric: { metricId: 'pain', params: {} },
  });
  assert.equal(item2.ok, true);
  host.setup.CEYanlingUI.renderMainPanel(panelRoot, host.context);
  host.setup.CEYanlingUI.renderSidebar(sidebarRoot, host.context);

  const mineResetBtn = panelRoot.querySelector('button[data-action="reset-library"]');
  assert.ok(mineResetBtn, 'mine view should expose reset button when store is non-empty');
  mineResetBtn.click();
  assert.ok(panelRoot.querySelector('[data-role="reset-confirm-panel"]'));
  assert.equal(store.list().length, 1);
  panelRoot.querySelector('button[data-action="reset-library-cancel"]').click();
  assert.equal(store.list().length, 1);

  panelRoot.querySelector('button[data-action="reset-library"]').click();
  panelRoot.querySelector('button[data-action="reset-library-confirm"]').click();
  assert.equal(store.list().length, 0);
  assert.ok(panelRoot.querySelector('.CE-yanling-empty-onboarding'));

  // 3. Verify clearCEVars() still never wipes global CEYanlingStore
  store.create({
    name: '跨档不受存档清理影响',
    kind: 'action',
    steps: [{ blockId: 'clothing_dry_all', params: {} }],
  });
  host.V.cccheat = ['[[old|$passage]]'];
  host.runScript('scripts/clearCEVars.js');
  if (typeof host.context.clearCEVars === 'function') {
    host.context.clearCEVars();
  }
  assert.equal(store.list().length, 1, 'clearCEVars must never delete cross-save global Yanling store');
});

test('Slice 6: Reverse script load order, clipboard fallback, zero-selected guard, select-safe-only button, and repeated view-switching resilience', async () => {
  // 1. Reverse load order: CE_YanlingUI.js BEFORE CE_YanlingShare.js
  const { document: revDoc } = createStrictUiDom();
  const revHost = createFakeHost({
    document: revDoc,
    localStorage: createStorage(),
    V: { passage: 'Bedroom', pain: 40 },
  });
  for (const rel of [
    'scripts/CE_YanlingSchema.js',
    'scripts/CE_YanlingRegistry.js',
    'scripts/CE_YanlingCodeRunner.js',
    'scripts/CE_YanlingRuntime.js',
    'scripts/CE_YanlingStore.js',
    'scripts/CE_YanlingUI.js',
    'scripts/CE_YanlingShare.js',
  ]) {
    revHost.runScript(rel);
  }
  const revPanel = revDoc.createElement('div');
  revDoc.body.appendChild(revPanel);
  revHost.setup.CEYanlingUI.renderMainPanel(revPanel, revHost.context);
  revPanel.querySelector('button[data-view="share"]').click();
  assert.ok(revPanel.querySelector('.CE-yanling-share-view'), 'share view must register cleanly even when CE_YanlingUI loads before CE_YanlingShare');

  // 2. Clipboard unavailable fallback & rejected clipboard promise handling
  const { host, panelRoot } = mountFullYanlingHost({
    globals: { navigator: {} },
  });
  const store = host.setup.CEYanlingStore;
  store.create({
    name: '烘干衣物',
    kind: 'action',
    steps: [{ blockId: 'clothing_dry_all', params: {} }],
  });
  store.create({
    name: '高危自定义脚本',
    kind: 'code',
    codeMode: 'js',
    source: 'V.pain = 0;',
  });

  host.setup.CEYanlingUI.renderMainPanel(panelRoot, host.context);
  panelRoot.querySelector('button[data-view="share"]').click();
  panelRoot.querySelector('button[data-action="share-export-all"]').click();

  const outEl = panelRoot.querySelector('textarea[data-role="share-export-output"]');
  const code = outEl.value;
  assert.ok(code.startsWith('CEYL1:'));

  panelRoot.querySelector('button[data-action="share-copy-code"]').click();
  assert.equal(outEl.selectedCalled, true, 'fallback copy must select output textarea for manual copy');
  assert.ok(panelRoot.querySelector('.CE-yanling-share-status')?.textContent.includes('手动'));

  // Rejected clipboard Promise must also fall back cleanly without unhandled rejection
  host.context.navigator = {
    clipboard: {
      writeText() {
        return Promise.reject(new Error('Permission denied'));
      },
    },
  };
  panelRoot.querySelector('button[data-action="share-copy-code"]').click();
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.ok(panelRoot.querySelector('.CE-yanling-share-status')?.textContent.includes('手动'));

  // 3. Preview: zero-selected guard & "仅全选安全项"
  const importInput = panelRoot.querySelector('textarea[data-role="share-import-input"]');
  importInput.setInput(code);
  panelRoot.querySelector('button[data-action="share-parse-preview"]').click();

  const previewBox = panelRoot.querySelector('[data-role="share-import-preview"]');
  const cbs = previewBox.querySelectorAll('input[data-action="share-toggle-import-item"]');
  assert.equal(cbs.length, 2);
  assert.equal(cbs[0].checked, true);
  assert.equal(cbs[1].checked, false);

  // Uncheck all -> confirm -> blocked with Chinese hint, store unchanged
  cbs[0].setChecked(false);
  previewBox.querySelector('button[data-action="share-confirm-import"]').click();
  assert.equal(store.list().length, 2);
  assert.ok(panelRoot.querySelector('[data-role="share-import-error"]')?.textContent.includes('至少'));

  // Manually check code item, then click "仅全选安全项" -> safe checked, code unchecked!
  const cbsAfterErr = panelRoot.querySelectorAll('input[data-action="share-toggle-import-item"]');
  cbsAfterErr[1].setChecked(true);
  panelRoot.querySelector('button[data-action="share-select-safe"]').click();
  const cbsAfterSafe = panelRoot.querySelectorAll('input[data-action="share-toggle-import-item"]');
  assert.equal(cbsAfterSafe[0].checked, true);
  assert.equal(cbsAfterSafe[1].checked, false, 'select-safe must uncheck high-risk Code Yanling');

  // 4. Switch mine -> add new item -> switch back to share: export list reflects new item & state stays intact
  panelRoot.querySelector('button[data-view="mine"]').click();
  store.create({
    name: '新增监控条目',
    kind: 'watcher',
    metric: { metricId: 'stress', params: {} },
  });
  panelRoot.querySelector('button[data-view="share"]').click();
  const exportRows = panelRoot.querySelectorAll('.CE-yanling-share-export-item');
  assert.equal(exportRows.length, 3);
  assert.ok(panelRoot.querySelector('.CE-yanling-share-export-list')?.textContent.includes('新增监控条目'));
});
