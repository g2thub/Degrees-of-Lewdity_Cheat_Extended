'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { createFakeHost } = require('./helpers/fake_host');

const ROOT = path.resolve(__dirname, '..');

function loadModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  delete require.cache[fullPath];
  return require(fullPath);
}

test('Slice 1: CE_YanlingCodeRunner executes JS snippets in isolated strict scope with controlled host context and catches syntax/runtime errors gracefully', () => {
  const CodeRunner = loadModule('scripts/CE_YanlingCodeRunner.js');

  const npcRobin = { nam: 'Robin', love: 20 };
  const played = [];
  const host = createFakeHost({
    V: {
      passage: 'Domus Street',
      pain: 150,
      money: 5000,
      timeStamp: 8 * 3600,
    },
    T: { tempFlag: 0 },
    globals: {
      C: { npc: { Robin: npcRobin } },
    },
    passages: ['Domus Street', 'Bedroom'],
    Engine: {
      play(target) {
        played.push(target);
        host.V.passage = target;
      },
    },
  });

  // 1. Valid JS snippet accesses V, T, C, State, Engine, Story, setup, Time
  const okRes = CodeRunner.executeJsSnippet(
    'V.pain = 0; V.money += 2500; T.tempFlag = 7; C.npc.Robin.love += 10; if (Story.has("Bedroom")) { Time.setTime(12, 30); } return V.money;',
    host.context,
  );
  assert.equal(okRes.ok, true);
  assert.equal(okRes.kind, 'code');
  assert.equal(okRes.codeMode, 'js');
  assert.equal(okRes.undoable, false);
  assert.equal(okRes.result, 7500);
  assert.equal(host.V.pain, 0);
  assert.equal(host.V.money, 7500);
  assert.equal(host.T.tempFlag, 7);
  assert.equal(npcRobin.love, 30);
  assert.equal(host.context.Time.hour, 12);
  assert.equal(host.context.Time.minute, 30);

  // 2. Strict-mode isolation: undeclared global leak throws ReferenceError and is caught cleanly without leaking
  const leakRes = CodeRunner.executeJsSnippet('__leakedGlobalVar = 42;', host.context);
  assert.equal(leakRes.ok, false);
  assert.equal(leakRes.kind, 'code');
  assert.equal(leakRes.codeMode, 'js');
  assert.equal(leakRes.errorType, 'runtime');
  assert.equal(globalThis.__leakedGlobalVar, undefined);
  assert.equal(host.context.__leakedGlobalVar, undefined);
  assert.ok(leakRes.summary.includes('失败'), `expected Chinese failure summary, got: ${leakRes.summary}`);

  // 3. Syntax error is caught gracefully and does not throw or corrupt host state
  const moneyBefore = host.V.money;
  const syntaxRes = CodeRunner.executeJsSnippet('V.money = 99999; if ( {', host.context);
  assert.equal(syntaxRes.ok, false);
  assert.equal(syntaxRes.kind, 'code');
  assert.equal(syntaxRes.codeMode, 'js');
  assert.equal(syntaxRes.errorType, 'syntax');
  assert.equal(host.V.money, moneyBefore, 'syntax error must not mutate host state');
  assert.ok(syntaxRes.error.includes('语法'), `expected Chinese syntax error, got: ${syntaxRes.error}`);

  // 4. Runtime exception is caught gracefully and returns friendly Chinese error
  const runtimeRes = CodeRunner.executeJsSnippet('const x = null; x.boom();', host.context);
  assert.equal(runtimeRes.ok, false);
  assert.equal(runtimeRes.errorType, 'runtime');
  assert.ok(runtimeRes.error.includes('异常') || runtimeRes.error.includes('错误'));
  assert.ok(runtimeRes.summary.includes('失败'));

  // 5. Empty source rejected gracefully
  const emptyRes = CodeRunner.executeJsSnippet('   ', host.context);
  assert.equal(emptyRes.ok, false);
  assert.ok(emptyRes.error.includes('空'));

  // 6. Trailing single-line comment does not break Function wrapper
  const commentRes = CodeRunner.executeJsSnippet('V.pain = 5; // trailing comment', host.context);
  assert.equal(commentRes.ok, true);
  assert.equal(host.V.pain, 5);

  // 7. executeCodeYanling dispatches JS item and enriches metadata
  const execRes = CodeRunner.executeCodeYanling(
    {
      id: 'yl_code_1',
      name: '清零测试脚本',
      kind: 'code',
      codeMode: 'js',
      source: 'V.pain = 0; Engine.play("Bedroom");',
    },
    host.context,
  );
  assert.equal(execRes.ok, true);
  assert.equal(execRes.actionId, 'yl_code_1');
  assert.equal(execRes.actionName, '清零测试脚本');
  assert.equal(execRes.highRisk, true);
  assert.equal(execRes.undoable, false);
  assert.equal(host.V.pain, 0);
  assert.deepEqual(played, ['Bedroom']);
  assert.ok(execRes.summary.includes('清零测试脚本'));

  // 8. Non-code items are rejected by executeCodeYanling
  const nonCodeRes = CodeRunner.executeCodeYanling(
    { id: 'yl_act_1', name: '普通动作', kind: 'action', steps: [] },
    host.context,
  );
  assert.equal(nonCodeRes.ok, false);
  assert.ok(nonCodeRes.error.includes('高级代码言灵'));
});

function createOffscreenAwareDom() {
  class El {
    constructor(tagName) {
      this.tagName = String(tagName || 'div').toUpperCase();
      this.id = '';
      this.className = '';
      this._text = '';
      this.children = [];
      this.parentNode = null;
      this.attributes = new Map();
      this._listeners = new Map();
      this.onclick = null;
      this.disabled = false;
    }
    get firstChild() {
      return this.children[0] || null;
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
        throw new Error(`Forbidden non-empty innerHTML: ${val}`);
      }
      this.textContent = '';
    }
    setAttribute(k, v) {
      const key = String(k);
      const val = String(v);
      this.attributes.set(key, val);
      if (key === 'id') this.id = val;
      if (key === 'class') this.className = val;
    }
    getAttribute(k) {
      if (k === 'id' && this.id) return this.id;
      if (k === 'class' && this.className) return this.className;
      return this.attributes.has(k) ? this.attributes.get(k) : null;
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
    click() {
      if (this.disabled) return;
      const list = this._listeners.get('click') || [];
      for (const fn of list.slice()) fn({ type: 'click', target: this });
      if (typeof this.onclick === 'function') this.onclick({ type: 'click', target: this });
    }
  }

  const body = new El('body');
  const createdDivs = [];
  return {
    El,
    createdDivs,
    document: {
      body,
      createElement(tag) {
        const el = new El(tag);
        if (String(tag).toLowerCase() === 'div') createdDivs.push(el);
        return el;
      },
      getElementById(id) {
        const walk = node => {
          if (node.id === id) return node;
          for (const c of node.children) {
            const hit = walk(c);
            if (hit) return hit;
          }
          return null;
        };
        return walk(body);
      },
    },
  };
}

test('Slice 2: SugarCube compat runner handles classic Tieba wikilinks, nested-bracket setters, detached offscreen macros/<<link>>, SugarCube errors, and blocks raw HTML XSS', () => {
  const CodeRunner = loadModule('scripts/CE_YanlingCodeRunner.js');
  const { document: doc, createdDivs } = createOffscreenAwareDom();

  const sidebarRoot = doc.createElement('div');
  sidebarRoot.id = 'CE-yanling-sidebar-root';
  doc.body.appendChild(sidebarRoot);

  const panelRoot = doc.createElement('div');
  panelRoot.id = 'CE-yanling-panel-root';
  doc.body.appendChild(panelRoot);

  const played = [];
  const wikifierInvocations = [];
  const npcList = [{ nam: 'Robin', love: 10 }];
  const npcNames = ['Robin'];

  const host = createFakeHost({
    document: doc,
    V: {
      passage: 'Domus Street',
      pain: 120,
      stress: 3000,
      money: 5000,
      skulduggerydifficulty: 500,
      temple_burden: 20,
      eventPoolOverride: '',
      NPCName: npcList,
      NPCNameList: npcNames,
      worn: { upper: { integrity: 40 } },
      once: false,
    },
    passages: ['Domus Street', 'Bedroom', 'Lake Ruin Box', 'Orphanage'],
    Engine: {
      play(target) {
        played.push(target);
        host.V.passage = target;
      },
    },
  });

  // Realistic SugarCube 2 constructor Wikifier mock writing into the provided output element
  function MockWikifier(output, text) {
    wikifierInvocations.push({ output, text, parentAtWikify: output?.parentNode || null });
    assert.equal(output.parentNode, null, 'offscreen Wikifier output MUST remain detached from live document');

    const src = String(text || '').trim();
    if (src.includes('<<throwboom>>')) {
      throw new Error('simulated wikifier crash');
    }
    if (src.includes('<<badmacro>>')) {
      const errSpan = doc.createElement('span');
      errSpan.className = 'error-view';
      errSpan.textContent = 'Error: <<badmacro>>: macro does not exist';
      output.appendChild(errSpan);
      return;
    }
    const linkMatch = src.match(/^<<link\s+"([^"]+)">>([\s\S]+)<<\/link>>$/);
    if (linkMatch) {
      const a = doc.createElement('a');
      a.className = 'link-internal macro-link';
      a.textContent = linkMatch[1];
      const inner = linkMatch[2].trim();
      a.addEventListener('click', () => {
        assert.equal(output.parentNode, null, 'offscreen container MUST still be detached when <<link>> is clicked');
        if (inner.includes('$worn.upper.integrity = 150')) {
          host.V.worn.upper.integrity = 150;
        }
        if (inner.includes('<<linkerr>>')) {
          const errSpan = doc.createElement('span');
          errSpan.className = 'error-view';
          errSpan.textContent = 'Error: <<linkerr>> failed inside link';
          output.appendChild(errSpan);
        }
      });
      output.appendChild(a);
      return;
    }
    // Simple <<set ...>> / <<run ...>> evaluation
    const setMatches = [...src.matchAll(/<<(set|run)\s+([\s\S]*?)>>/g)];
    for (const m of setMatches) {
      const jsExpr = CodeRunner.transpileTwineScript(m[2]);
      const res = CodeRunner.executeJsSnippet(jsExpr, host.context);
      if (!res.ok) throw new Error(res.error);
    }
  }
  host.context.Wikifier = MockWikifier;

  // 1. Classic Tieba [[label|$passage][setter]] applies setter without unwanted navigation
  const samePassageRes = CodeRunner.executeSugarCubeCompat(
    '[[止痛减压|$passage][$pain = 0, $stress to 0]]',
    host.context,
  );
  assert.equal(samePassageRes.ok, true);
  assert.equal(samePassageRes.navigated, false);
  assert.equal(host.V.pain, 0);
  assert.equal(host.V.stress, 0);
  assert.deepEqual(played, []);

  // 2. Classic Tieba [[label|Passage][setter]] applies setter AND navigates via Engine.play
  const boxRes = CodeRunner.executeSugarCubeCompat(
    '[[金贞操带|Lake Ruin Box][$skulduggerydifficulty = 0, $temple_burden = 0, $eventPoolOverride = "gold chastity belt"]]',
    host.context,
  );
  assert.equal(boxRes.ok, true);
  assert.equal(boxRes.navigated, true);
  assert.equal(boxRes.targetPassage, 'Lake Ruin Box');
  assert.equal(host.V.skulduggerydifficulty, 0);
  assert.equal(host.V.temple_burden, 0);
  assert.equal(host.V.eventPoolOverride, 'gold chastity belt');
  assert.deepEqual(played, ['Lake Ruin Box']);

  // 3. Nested brackets in setter ($NPCName[$NPCNameList.indexOf("Robin")].love += 25)
  const nestedRes = CodeRunner.executeSugarCubeCompat(
    '[[加罗宾好感|$passage][$NPCName[$NPCNameList.indexOf("Robin")].love += 25]]',
    host.context,
  );
  assert.equal(nestedRes.ok, true);
  assert.equal(npcList[0].love, 35);

  // 4. Shorthand [[Passage][setter]] & arrow syntax [[label->Passage][setter]]
  const shortRes = CodeRunner.executeSugarCubeCompat('[[Bedroom][$money += 1000]]', host.context);
  assert.equal(shortRes.ok, true);
  assert.equal(host.V.money, 6000);
  assert.equal(host.V.passage, 'Bedroom');

  const arrowRes = CodeRunner.executeSugarCubeCompat('[[去孤儿院->Orphanage][$pain = 10]]', host.context);
  assert.equal(arrowRes.ok, true);
  assert.equal(host.V.pain, 10);
  assert.equal(host.V.passage, 'Orphanage');

  // 5. Missing target passage fails cleanly BEFORE mutating state
  const missingRes = CodeRunner.executeSugarCubeCompat('[[去火星|Mars][$money = 999999]]', host.context);
  assert.equal(missingRes.ok, false);
  assert.equal(host.V.money, 6000, 'must not mutate state when target passage does not exist');
  assert.equal(host.V.passage, 'Orphanage');

  // 6. Broken syntax inside wikilink setter fails gracefully
  const badSetterRes = CodeRunner.executeSugarCubeCompat('[[坏链接|$passage][$pain = ???]]', host.context);
  assert.equal(badSetterRes.ok, false);
  assert.equal(badSetterRes.errorType, 'syntax');

  // 7. <<set ...>> macro runs in detached offscreen div; $once does NOT false-positive on on*= check
  const setRes = CodeRunner.executeSugarCubeCompat('<<set $pain = 0>><<set $once = true>>', host.context);
  assert.equal(setRes.ok, true);
  assert.equal(host.V.pain, 0);
  assert.equal(host.V.once, true);
  assert.equal(wikifierInvocations.length, 1);
  assert.equal(wikifierInvocations[0].output.children.length, 0, 'offscreen div must be disposed after execution');

  // 8. <<link ...>>...<</link>> renders a clickable link inside detached offscreen div and triggers it safely
  const linkRes = CodeRunner.executeCodeYanling(
    {
      id: 'yl_sc_link',
      name: '修复上衣',
      kind: 'code',
      codeMode: 'sugarcube',
      source: '<<link "修复衣物">><<set $worn.upper.integrity = 150>><</link>>',
    },
    host.context,
  );
  assert.equal(linkRes.ok, true);
  assert.equal(host.V.worn.upper.integrity, 150);
  assert.equal(sidebarRoot.children.length, 0, 'sidebar MUST never receive offscreen nodes');
  assert.equal(panelRoot.children.length, 0, 'panel MUST never receive offscreen nodes');
  assert.equal(doc.body.children.length, 2, 'document.body MUST never receive offscreen nodes');

  // 9. SugarCube .error-view output & thrown Wikifier errors are captured gracefully
  const macroErrRes = CodeRunner.executeSugarCubeCompat('<<badmacro>>', host.context);
  assert.equal(macroErrRes.ok, false);
  assert.equal(macroErrRes.errorType, 'macro');
  assert.ok(macroErrRes.error.includes('badmacro'));

  const linkErrRes = CodeRunner.executeSugarCubeCompat('<<link "坏链接">><<linkerr>><</link>>', host.context);
  assert.equal(linkErrRes.ok, false);
  assert.equal(linkErrRes.errorType, 'macro');

  const crashRes = CodeRunner.executeSugarCubeCompat('<<throwboom>>', host.context);
  assert.equal(crashRes.ok, false);
  assert.ok(crashRes.error.includes('simulated wikifier crash'));

  // 10. Raw HTML XSS payloads are blocked BEFORE ever reaching Wikifier
  const callsBeforeXss = wikifierInvocations.length;
  const xssPayloads = [
    '<img src="x" onerror="window.__xss=1">',
    '<script>window.__xss=2</script>',
    '<svg onload="window.__xss=3"><<set $pain = 0>>',
    '<<link "<img src=x onerror=window.__xss=4>">><<set $pain = 0>><</link>>',
    '<div onclick="window.__xss=5"><<set $pain = 0>></div>',
  ];
  for (const payload of xssPayloads) {
    const blocked = CodeRunner.executeSugarCubeCompat(payload, host.context);
    assert.equal(blocked.ok, false, `XSS payload must be blocked: ${payload}`);
    assert.equal(blocked.errorType, 'security', `expected security error for: ${payload}`);
  }
  assert.equal(wikifierInvocations.length, callsBeforeXss, 'blocked XSS payloads must never invoke Wikifier');
  assert.equal(host.context.__xss, undefined);

  // Verify every created offscreen div (excluding sidebarRoot & panelRoot) stayed detached and empty
  const offscreenDivs = createdDivs.filter(d => d !== sidebarRoot && d !== panelRoot);
  assert.ok(offscreenDivs.length > 0);
  for (const div of offscreenDivs) {
    assert.equal(div.parentNode, null, 'offscreen div must never stay attached to DOM');
    assert.equal(div.children.length, 0, 'offscreen div must be cleaned up in finally');
  }
});

test('Slice 3: Strict anti-guard enforcement across Schema, CodeRunner, Runtime, and Store plus high-risk metadata preservation', () => {
  const { createStorage } = require('./helpers/fake_host');
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const CodeRunner = loadModule('scripts/CE_YanlingCodeRunner.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const StoreMod = loadModule('scripts/CE_YanlingStore.js');

  // 1. Schema preserves highRisk & migratedFromLegacy on code items and rejects invalid codeMode
  const codeNorm = Schema.normalizeYanling({
    name: '自定义测试',
    kind: 'code',
    codeMode: 'sugarcube',
    source: '[[止痛|$passage][$pain = 0]]',
    migratedFromLegacy: true,
    legacyIndex: 2,
  });
  assert.equal(codeNorm.highRisk, true);
  assert.equal(codeNorm.migratedFromLegacy, true);
  assert.equal(codeNorm.legacyIndex, 2);

  const badMode = Schema.validateYanling({
    name: '错误模式',
    kind: 'code',
    codeMode: 'python',
    source: 'print(1)',
  });
  assert.equal(badMode.ok, false);
  assert.ok(badMode.errors.some(e => e.includes('代码模式')));

  // 2. Anti-guard checks in Schema & CodeRunner
  const codeItem = {
    id: 'yl_code_forbidden',
    name: '高危脚本',
    kind: 'code',
    codeMode: 'js',
    source: 'V.pain = 0;',
  };
  assert.equal(CodeRunner.isCodeYanling(codeItem), true);
  assert.equal(CodeRunner.canUseInAutoGuard(codeItem), false);
  assert.equal(Schema.canUseInAutoGuard(codeItem), false);

  const guardWithSugarCubeStep = {
    name: '伪装宏守护',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metricId: 'pain', op: '>=', value: 50 }],
    steps: [{ blockId: 'sugarcube_run', params: {} }],
  };
  assert.equal(Schema.validateYanling(guardWithSugarCubeStep).ok, false);
  assert.equal(CodeRunner.canUseInAutoGuard(guardWithSugarCubeStep), false);

  const cleanGuard = {
    name: '合法疼痛守护',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metricId: 'pain', op: '>=', value: 50 }],
    steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
  };
  assert.equal(CodeRunner.canUseInAutoGuard(cleanGuard), true);
  assert.equal(Schema.canUseInAutoGuard(cleanGuard), true);

  // 3. CodeRunner rejects auto-guard / render-time invocation without running code
  const host = createFakeHost({ V: { passage: 'Bedroom', pain: 90 } });
  host.setup.CEYanlingSchema = Schema;
  host.setup.CEYanlingRegistry = Registry;
  host.setup.CEYanlingCodeRunner = CodeRunner;

  for (const opts of [
    { auto: true },
    { source: 'auto-guard' },
    { trigger: 'guard' },
    { duringRender: true },
  ]) {
    const blocked = CodeRunner.executeCodeYanling(codeItem, host.context, opts);
    assert.equal(blocked.ok, false);
    assert.equal(blocked.errorType, 'policy');
    assert.equal(host.V.pain, 90, 'blocked policy invocation must not run code');
  }

  // 4. Runtime rejects code in executeAction, rejects code in canRegisterGuard, and safely gates executeCode
  const runtime = RuntimeMod.createRuntime({ host: host.context, schema: Schema, registry: Registry });
  assert.equal(runtime.canRegisterGuard(codeItem), false);
  assert.equal(runtime.canRegisterGuard(guardWithSugarCubeStep), false);
  assert.equal(runtime.canRegisterGuard(cleanGuard), true);

  const actRes = runtime.executeAction(codeItem, { host: host.context });
  assert.equal(actRes.ok, false);
  assert.equal(host.V.pain, 90);

  // Execute a declarative action first so Undo is populated, then executeCode clears Undo
  const decAction = {
    id: 'yl_dec_1',
    name: '疼痛设为50',
    kind: 'action',
    steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 50 } }],
  };
  assert.equal(runtime.executeAction(decAction, { host: host.context }).ok, true);
  assert.equal(runtime.canUndo(), true);
  assert.equal(host.V.pain, 50);

  const autoCodeBlocked = runtime.executeCode(codeItem, { host: host.context, source: 'auto-guard' });
  assert.equal(autoCodeBlocked.ok, false);
  assert.equal(host.V.pain, 50);

  const explicitCodeRes = runtime.executeCode(codeItem, { host: host.context });
  assert.equal(explicitCodeRes.ok, true);
  assert.equal(explicitCodeRes.undoable, false);
  assert.equal(host.V.pain, 0);
  assert.equal(runtime.canUndo(), false, 'successful Code Yanling must invalidate previous declarative Undo snapshot');

  // 5. Store blocks creating/updating code into guard AND strips tampered code-in-guard on reload
  const storage = createStorage();
  const store = StoreMod.createStore({ host: host.context, storage, schema: Schema, registry: Registry });

  const createdCode = store.create({
    name: '高危脚本A',
    kind: 'code',
    codeMode: 'js',
    source: 'V.pain = 0;',
    migratedFromLegacy: true,
  });
  assert.equal(createdCode.ok, true);
  assert.equal(createdCode.item.highRisk, true);
  assert.equal(createdCode.item.migratedFromLegacy, true);

  // Attempt to convert existing code item into a guard (even trying to clear source/codeMode)
  const convertRes = store.update(createdCode.item.id, {
    kind: 'guard',
    source: undefined,
    codeMode: undefined,
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metricId: 'pain', op: '>=', value: 50 }],
    steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
  });
  assert.equal(convertRes.ok, false, 'converting code item to guard must be strictly rejected');
  assert.equal(store.get(createdCode.item.id).kind, 'code');

  // Tampered localStorage payload trying to smuggle code into a guard must be dropped on load
  const tamperedPayload = JSON.stringify({
    schemaVersion: 1,
    items: [
      createdCode.item,
      {
        id: 'yl_tampered_guard',
        name: '篡改代码守护',
        kind: 'guard',
        trigger: 'passage',
        logic: 'and',
        conditions: [{ metricId: 'pain', op: '>', value: 10 }],
        source: 'V.pain = 0;',
        codeMode: 'js',
        steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
      },
    ],
    prefs: {},
  });
  storage.setItem(StoreMod.STORAGE_KEY, tamperedPayload);
  const reloadedStore = StoreMod.createStore({ host: host.context, storage, schema: Schema, registry: Registry });
  assert.equal(reloadedStore.get('yl_tampered_guard'), null, 'tampered guard containing code must be dropped on load');
  assert.ok(reloadedStore.get(createdCode.item.id), 'legitimate code item remains preserved');
});

test('Slice 4: Legacy $cccheat / $cccheat_name detection is read-only, infers codeMode & fallback names, and imports only explicitly checked entries', () => {
  const { createStorage } = require('./helpers/fake_host');
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const CodeRunner = loadModule('scripts/CE_YanlingCodeRunner.js');
  const StoreMod = loadModule('scripts/CE_YanlingStore.js');

  // Empty / missing legacy save returns []
  const cleanHost = createFakeHost({ V: { passage: 'Bedroom' } });
  assert.deepEqual(CodeRunner.detectLegacyEntries(cleanHost.context), []);
  assert.deepEqual(CodeRunner.detectLegacyEntries({ cccheat: ['', '   ', null, undefined] }), []);

  // Rich legacy save with mismatched cccheat_name, mixed SugarCube/JS, empty slot, and XSS payload
  const originalCccheat = [
    '[[止痛|$passage][$pain = 0]]',
    '   ',
    'if (V.pain < 50) V.money += 1000;',
    '<<set $stress = 0>>',
    '<img src="x" onerror="window.__legacyXss=1">',
  ];
  const originalNames = ['旧版止痛', '', '加钱JS']; // intentionally shorter than cccheat!

  const host = createFakeHost({
    V: {
      passage: 'Bedroom',
      pain: 80,
      stress: 3000,
      money: 100,
      cccheat: originalCccheat.slice(),
      cccheat_name: originalNames.slice(),
    },
  });

  // 1. detectLegacyEntries accepts host OR plain V and is strictly read-only
  const detected = CodeRunner.detectLegacyEntries(host.context);
  assert.equal(detected.length, 4, 'blank/whitespace slot at index 1 must be skipped');
  assert.deepEqual(detected.map(e => e.legacyIndex), [0, 2, 3, 4]);
  assert.deepEqual(detected.map(e => e.name), ['旧版止痛', '加钱JS', '言灵NO.4', '言灵NO.5']);
  assert.deepEqual(detected.map(e => e.codeMode), ['sugarcube', 'js', 'sugarcube', 'sugarcube']);
  assert.ok(detected.every(e => e.alreadyMigrated === false));

  // Direct V invocation works identically
  assert.equal(CodeRunner.detectLegacyEntries(host.V).length, 4);

  // Zero mutation & zero execution of save data
  assert.deepEqual(host.V.cccheat, originalCccheat);
  assert.deepEqual(host.V.cccheat_name, originalNames);
  assert.equal(host.V.pain, 80);
  assert.equal(host.V.stress, 3000);
  assert.equal(host.V.money, 100);
  assert.equal(host.context.__legacyXss, undefined);

  // 2. Selective opt-in import converts ONLY user-checked entries
  const store = StoreMod.createStore({
    host: host.context,
    storage: createStorage(),
    schema: Schema,
    registry: Registry,
  });

  // Pre-create an item with same name to verify non-destructive suffixing
  store.create({
    name: '旧版止痛',
    kind: 'action',
    steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
  });

  // Empty selection imports nothing
  const emptyImport = CodeRunner.importLegacyEntries([], store);
  assert.equal(emptyImport.importedCount, 0);
  assert.equal(store.list().length, 1);

  // User checks only index 0 ('旧版止痛') and index 2 ('加钱JS') — leaves XSS entry unchecked!
  const selected = [detected[0], detected[1]];
  const importRes = CodeRunner.importLegacyEntries(selected, store);
  assert.equal(importRes.ok, true);
  assert.equal(importRes.importedCount, 2);
  assert.equal(store.list({ kind: 'code' }).length, 2);

  const importedItems = importRes.imported;
  assert.equal(importedItems[0].kind, 'code');
  assert.equal(importedItems[0].codeMode, 'sugarcube');
  assert.equal(importedItems[0].highRisk, true);
  assert.equal(importedItems[0].migratedFromLegacy, true);
  assert.equal(importedItems[0].pinned, false);
  assert.equal(importedItems[0].legacyIndex, 0);
  assert.notEqual(importedItems[0].name, '旧版止痛', 'conflicting name must be suffixed instead of overwriting');
  assert.ok(importedItems[0].name.includes('旧版止痛'));

  assert.equal(importedItems[1].kind, 'code');
  assert.equal(importedItems[1].codeMode, 'js');
  assert.equal(importedItems[1].name, '加钱JS');
  assert.equal(importedItems[1].migratedFromLegacy, true);

  // 3. Deduplication reflects already-migrated items when store is provided
  const afterDetect = CodeRunner.detectLegacyEntries(host.context, store);
  assert.equal(afterDetect[0].alreadyMigrated, true);
  assert.equal(afterDetect[1].alreadyMigrated, true);
  assert.equal(afterDetect[2].alreadyMigrated, false);
  assert.equal(afterDetect[3].alreadyMigrated, false);

  // 4. Legacy save arrays remain completely untouched and unexecuted
  assert.deepEqual(host.V.cccheat, originalCccheat);
  assert.deepEqual(host.V.cccheat_name, originalNames);
  assert.equal(host.V.pain, 80);
  assert.equal(host.V.money, 100);
  assert.equal(host.context.__legacyXss, undefined);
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
      this.placeholder = '';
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

test('Slice 5: Main panel collapsed Advanced Mode, card high-risk badge & collapsed source preview, edit/error resilience, and click-only XSS-free sidebar execution', () => {
  const { createStorage, readJson } = require('./helpers/fake_host');

  // 1. Verify boot.json load order: CE_YanlingCodeRunner between Registry and Runtime
  const boot = readJson('boot.json');
  const scripts = boot.scriptFileList;
  const regIdx = scripts.indexOf('scripts/CE_YanlingRegistry.js');
  const codeIdx = scripts.indexOf('scripts/CE_YanlingCodeRunner.js');
  const rtIdx = scripts.indexOf('scripts/CE_YanlingRuntime.js');
  assert.ok(regIdx >= 0 && codeIdx > regIdx && rtIdx > codeIdx, 'CE_YanlingCodeRunner.js must be between Registry and Runtime in boot.json');

  // 2. Lazy :storyready registration when setup is absent at load time
  const lazyHost = createFakeHost({ setup: undefined });
  lazyHost.runScript('scripts/CE_YanlingCodeRunner.js');
  lazyHost.context.setup = {};
  lazyHost.trigger(':storyready');
  assert.ok(lazyHost.context.setup.CEYanlingCodeRunner, 'CEYanlingCodeRunner must lazy-register on :storyready');

  // 3. Full UI integration with StrictEl DOM (forbids non-empty innerHTML)
  const { document: doc } = createStrictUiDom();
  const wikifierCalls = [];
  const host = createFakeHost({
    document: doc,
    localStorage: createStorage(),
    V: {
      passage: 'Domus Street',
      pain: 100,
      money: 5000,
      stress: 2000,
    },
    passages: ['Domus Street', 'Bedroom'],
  });
  host.context.Wikifier = function MockWikifier(output, text) {
    wikifierCalls.push({ output, text, parentAtCall: output?.parentNode || null });
    assert.equal(output.parentNode, null, 'offscreen Wikifier target must stay detached');
    const linkMatch = String(text || '').trim().match(/^<<link\s+"([^"]+)">>([\s\S]+)<<\/link>>$/);
    if (linkMatch) {
      const a = doc.createElement('a');
      a.className = 'link-internal macro-link';
      a.textContent = linkMatch[1];
      a.addEventListener('click', () => {
        host.V.stress = 0;
      });
      output.appendChild(a);
    }
  };

  for (const rel of [
    'scripts/CE_YanlingSchema.js',
    'scripts/CE_YanlingRegistry.js',
    'scripts/CE_YanlingCodeRunner.js',
    'scripts/CE_YanlingRuntime.js',
    'scripts/CE_YanlingStore.js',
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

  host.setup.CEYanlingUI.renderMainPanel(panelRoot, host.context);
  host.setup.CEYanlingUI.renderSidebar(sidebarRoot, host.context);

  // Advanced Mode exists and is COLLAPSED by default
  const advWrap = panelRoot.querySelector('[data-role="advanced-mode"]');
  assert.ok(advWrap, 'Advanced Mode section must exist in main panel');
  assert.equal(advWrap.getAttribute('data-expanded'), 'false', 'Advanced Mode must be collapsed by default');
  assert.equal(panelRoot.querySelector('textarea[data-field="code-source"]'), null, 'code editor must stay hidden while collapsed');

  // Expand Advanced Mode -> create pinned JS Code Yanling
  panelRoot.querySelector('button[data-action="toggle-advanced"]').click();
  assert.equal(advWrap.getAttribute('data-expanded'), 'true');
  panelRoot.querySelector('input[data-field="code-name"]').setInput('<img src=x onerror=window.__pwn=1>JS止痛');
  panelRoot.querySelector('select[data-field="code-mode"]').setChange('js');
  panelRoot.querySelector('textarea[data-field="code-source"]').setInput('V.pain = 0; V.money += 1000;');
  panelRoot.querySelector('input[data-field="code-pinned"]').setChecked(true);
  panelRoot.querySelector('button[data-action="save-code"]').click();

  // Verify card shows high-risk red badge, zero <img> XSS, and collapsed source preview by default
  const codeCards = panelRoot.querySelectorAll('.CE-yanling-card[data-yanling-kind="code"]');
  assert.equal(codeCards.length, 1);
  assert.equal(panelRoot.querySelectorAll('img').length, 0);
  assert.equal(host.context.__pwn, undefined);
  assert.ok(codeCards[0].querySelector('.CE-yanling-badge-high-risk')?.textContent.includes('高危代码'));
  const previewBox = codeCards[0].querySelector('[data-role="code-preview"]');
  assert.ok(previewBox, 'code card must include collapsed source preview');
  assert.equal(previewBox.getAttribute('data-expanded'), 'false', 'source preview must be collapsed by default');
  assert.equal(previewBox.querySelector('pre.CE-yanling-code-source'), null);

  // Expand source preview -> exact source shown safely via textContent
  previewBox.querySelector('button[data-action="toggle-source-preview"]').click();
  assert.equal(previewBox.getAttribute('data-expanded'), 'true');
  assert.equal(previewBox.querySelector('pre.CE-yanling-code-source')?.textContent, 'V.pain = 0; V.money += 1000;');

  // Sidebar must NOT auto-execute on render or :passagedisplay, and renders ONLY controlled button with 高危代码 badge
  assert.equal(host.V.pain, 100, 'creating/pinning/rendering Code Yanling must NEVER auto-execute');
  assert.equal(host.V.money, 5000);
  assert.equal(wikifierCalls.length, 0);
  host.trigger(':passagedisplay');
  assert.equal(host.V.pain, 100, ':passagedisplay must NEVER auto-execute Code Yanling');

  const sbCodeBtns = sidebarRoot.querySelectorAll('button[data-yanling-kind="code"]');
  assert.equal(sbCodeBtns.length, 1);
  assert.equal(sidebarRoot.querySelectorAll('img').length, 0);
  assert.ok(sbCodeBtns[0].textContent.includes('JS止痛'));
  assert.ok(sbCodeBtns[0].querySelector('.CE-yanling-badge-high-risk')?.textContent.includes('高危代码'));
  assert.equal(sbCodeBtns[0].textContent.includes('V.money += 1000'), false, 'sidebar button must never render raw source');

  // Explicit click on sidebar Code Yanling executes it!
  sbCodeBtns[0].click();
  assert.equal(host.V.pain, 0);
  assert.equal(host.V.money, 6000);
  assert.ok(sidebarRoot.querySelector('.CE-yanling-sidebar-feedback')?.textContent.includes('JS止痛'));
  assert.equal(sidebarRoot.querySelector('button[data-action="sidebar-undo"]'), null, 'Code Yanling must not offer Undo');

  // Collapse Advanced Mode, then click Edit on the code card -> auto-expands editor & updates to SugarCube mode
  panelRoot.querySelector('button[data-action="toggle-advanced"]').click();
  assert.equal(advWrap.getAttribute('data-expanded'), 'false');

  panelRoot.querySelector('.CE-yanling-card[data-yanling-kind="code"] button[data-action="edit"]').click();
  assert.equal(advWrap.getAttribute('data-expanded'), 'true', 'clicking Edit on code card must expand Advanced Mode');
  panelRoot.querySelector('select[data-field="code-mode"]').setChange('sugarcube');
  panelRoot.querySelector('textarea[data-field="code-source"]').setInput('<<link "一键减压">><<set $stress = 0>><</link>>');
  panelRoot.querySelector('button[data-action="save-code"]').click();

  // Execute edited SugarCube Code Yanling from card -> runs offscreen, updates $stress, never pollutes live DOM
  panelRoot.querySelector('.CE-yanling-card[data-yanling-kind="code"] button[data-action="execute"]').click();
  assert.equal(host.V.stress, 0);
  assert.equal(wikifierCalls.length, 1);
  assert.equal(doc.body.children.length, 2, 'offscreen execution must not attach nodes to document.body');

  // Create a broken JS Code Yanling and click Execute -> friendly Chinese error shown, host UI stays healthy
  panelRoot.querySelector('input[data-field="code-name"]').setInput('坏脚本测试');
  panelRoot.querySelector('select[data-field="code-mode"]').setChange('js');
  panelRoot.querySelector('textarea[data-field="code-source"]').setInput('function broken( {');
  panelRoot.querySelector('input[data-field="code-pinned"]').setChecked(true);
  panelRoot.querySelector('button[data-action="save-code"]').click();

  const brokenCard = panelRoot.querySelectorAll('.CE-yanling-card[data-yanling-kind="code"]').find(c => c.textContent.includes('坏脚本测试'));
  assert.ok(brokenCard);
  brokenCard.querySelector('button[data-action="execute"]').click();
  const errFb = panelRoot.querySelector('.CE-yanling-feedback-error');
  assert.ok(errFb, 'broken script must display error feedback bar');
  assert.ok(errFb.textContent.includes('语法'));
  // Sidebar click on broken script also stays resilient
  const brokenSbBtn = sidebarRoot.querySelectorAll('button[data-yanling-kind="code"]').find(b => b.textContent.includes('坏脚本测试'));
  brokenSbBtn.click();
  assert.ok(sidebarRoot.querySelector('.CE-yanling-sidebar-feedback.CE-yanling-feedback-error')?.textContent.includes('语法'));
});

test('Slice 6: Legacy save migration banner appears on top of main panel, enforces opt-in preview checklist, handles dismiss/ignore, and never mutates or executes $cccheat', () => {
  const { createStorage } = require('./helpers/fake_host');
  const { document: doc } = createStrictUiDom();

  const legacyScripts = [
    '[[一键止痛|$passage][$pain = 0]]',
    'V.money += 8888;',
    '<img src="x" onerror="window.__bannerXss=1">',
  ];
  const legacyNames = ['贴吧止痛', 'JS加钱']; // missing 3rd name -> fallback 言灵NO.3

  const host = createFakeHost({
    document: doc,
    localStorage: createStorage(),
    V: {
      passage: 'Bedroom',
      pain: 95,
      money: 500,
      cccheat: legacyScripts.slice(),
      cccheat_name: legacyNames.slice(),
    },
  });

  for (const rel of [
    'scripts/CE_YanlingSchema.js',
    'scripts/CE_YanlingRegistry.js',
    'scripts/CE_YanlingCodeRunner.js',
    'scripts/CE_YanlingRuntime.js',
    'scripts/CE_YanlingStore.js',
    'scripts/CE_YanlingUI.js',
  ]) {
    host.runScript(rel);
  }

  // 1. Dismissing/ignoring banner never imports or executes anything
  const dismissPanelRoot = doc.createElement('div');
  dismissPanelRoot.id = 'CE-yanling-panel-dismiss';
  doc.body.appendChild(dismissPanelRoot);
  host.setup.CEYanlingUI.renderMainPanel(dismissPanelRoot, host.context);

  const dismissBanner = dismissPanelRoot.querySelector('.CE-yanling-migration-banner');
  assert.ok(dismissBanner, 'migration banner must appear when legacy $cccheat is non-empty');
  assert.ok(dismissBanner.textContent.includes('3'));
  assert.equal(host.setup.CEYanlingStore.list().length, 0, 'zero silent import on render');
  assert.equal(host.V.pain, 95, 'zero silent execution on render');
  assert.equal(host.context.__bannerXss, undefined);

  dismissBanner.querySelector('button[data-action="legacy-dismiss"]').click();
  assert.equal(dismissPanelRoot.querySelector('.CE-yanling-migration-banner'), null, 'dismissed banner hides cleanly');
  assert.equal(host.setup.CEYanlingStore.list().length, 0);
  assert.deepEqual(host.V.cccheat, legacyScripts);

  // 2. Fresh panel mount -> Preview & selectively import only checked entries
  const panelRoot = doc.createElement('div');
  panelRoot.id = 'CE-yanling-panel-root';
  doc.body.appendChild(panelRoot);
  host.setup.CEYanlingUI.renderMainPanel(panelRoot, host.context);

  const banner = panelRoot.querySelector('.CE-yanling-migration-banner');
  assert.ok(banner);
  banner.querySelector('button[data-action="legacy-preview"]').click();

  const preview = panelRoot.querySelector('.CE-yanling-migration-preview');
  assert.ok(preview, 'clicking 预览并导入 opens inline controlled checklist');
  assert.equal(panelRoot.querySelectorAll('img').length, 0, 'preview must escape malicious HTML via textContent');
  assert.equal(host.context.__bannerXss, undefined);

  const checkboxes = preview.querySelectorAll('input[data-action="legacy-toggle-entry"]');
  assert.equal(checkboxes.length, 3);
  assert.ok(checkboxes.every(cb => cb.checked === false), 'all legacy entries must be unchecked by default');

  const sourcePres = preview.querySelectorAll('pre.CE-yanling-migration-source');
  assert.equal(sourcePres.length, 3);
  assert.equal(sourcePres[0].textContent, legacyScripts[0]);
  assert.equal(sourcePres[2].textContent, legacyScripts[2]);
  assert.ok(preview.textContent.includes('言灵NO.3'));

  // Clicking import with 0 checked imports nothing
  preview.querySelector('button[data-action="legacy-import-selected"]').click();
  assert.equal(host.setup.CEYanlingStore.list().length, 0);

  // Manually check only entries 0 and 1 (skip malicious entry 2!)
  checkboxes[0].setChecked(true);
  checkboxes[1].setChecked(true);
  preview.querySelector('button[data-action="legacy-import-selected"]').click();

  const stored = host.setup.CEYanlingStore.list({ kind: 'code' });
  assert.equal(stored.length, 2, 'only manually checked entries are migrated');
  assert.deepEqual([...stored.map(i => i.name)], ['贴吧止痛', 'JS加钱']);
  assert.ok(stored.every(i => i.highRisk === true && i.migratedFromLegacy === true && i.pinned === false));

  // Cards list now renders the 2 migrated Code Yanling with 高危代码 & 旧档迁移 badges
  const cards = panelRoot.querySelectorAll('.CE-yanling-card[data-yanling-kind="code"]');
  assert.equal(cards.length, 2);
  assert.ok(cards[0].querySelector('.CE-yanling-badge-high-risk'));
  assert.ok(cards[0].textContent.includes('旧档迁移'));

  // Banner now shows only 1 remaining unmigrated entry
  assert.ok(panelRoot.querySelector('.CE-yanling-migration-banner')?.textContent.includes('1'));

  // Legacy $cccheat in save remains completely untouched and unexecuted
  assert.deepEqual(host.V.cccheat, legacyScripts);
  assert.deepEqual(host.V.cccheat_name, legacyNames);
  assert.equal(host.V.pain, 95);
  assert.equal(host.V.money, 500);
  assert.equal(host.context.__bannerXss, undefined);
});
