'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { createFakeHost, createStorage, readJson } = require('./helpers/fake_host');

const ROOT = path.resolve(__dirname, '..');

function loadModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  delete require.cache[fullPath];
  return require(fullPath);
}

function createStrictDom() {
  class StrictEl {
    constructor(tagName) {
      this.tagName = String(tagName || 'div').toUpperCase();
      this.id = '';
      this.className = '';
      this.type = '';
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
      const withoutAttrs = sel.replace(/\[[^\]]+\]/g, '');
      const tagMatch = withoutAttrs.match(/^([a-zA-Z0-9_-]+)/);
      if (tagMatch && this.tagName !== tagMatch[1].toUpperCase()) return false;
      const idMatch = withoutAttrs.match(/#([a-zA-Z0-9_-]+)/);
      if (idMatch && this.id !== idMatch[1]) return false;
      const clsMatches = [...withoutAttrs.matchAll(/\.([a-zA-Z0-9_-]+)/g)];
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

test('Slice 1: Universal Deep-Preset declarative primitives execute safely with full Undo, DoL 0.5.13.8 semantics, and prototype-pollution protection', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');

  const expectedBlocks = [
    ['set_var', 'instant'],
    ['set_vars', 'instant'],
    ['adjust_var', 'instant'],
    ['array_add_unique', 'instant'],
    ['array_remove', 'instant'],
    ['set_npc_flags', 'instant'],
    ['unlock_antique', 'instant'],
    ['set_world_time_weather', 'instant'],
    ['play_scene_passage', 'scene-jump'],
  ];

  for (const [blockId, execKind] of expectedBlocks) {
    const def = Registry.getActionBlock(blockId);
    assert.ok(def, `primitive block "${blockId}" must be registered`);
    assert.equal(def.executionKind, execKind, `primitive "${blockId}" must have executionKind="${execKind}"`);
  }

  let overlayClosed = 0;
  const playedPassages = [];
  const npcRobin = { nam: 'Robin', init: 0, love: 10, trust: 5 };
  const cNpcRobin = { nam: 'Robin', init: 0, love: 10, trust: 5 }; // distinct mirror object to verify dual sync
  const weatherCalls = [];

  const host = createFakeHost({
    V: {
      passage: 'Domus Street',
      timeStamp: Math.floor(Date.UTC(2022, 8, 4, 10, 0, 0) / 1000),
      weather: 'clear',
      moonstate: 0,
      location: 'town',
      combat: 0,
      farm: { aggro: 20 },
      plants_known: ['daisy'],
      NPCName: [npcRobin],
      NPCNameList: ['Robin'],
      per_npc: {},
      museumAntiques: {
        antiques: {
          antiquesilverring: 'notFound',
          antiquegoldchastitybelt: 'notFound',
        },
        paintings: {
          paintingward: 'notFound',
        },
        museumCount: 0,
        maxCount: 2,
      },
    },
    passages: ['Domus Street', 'Lake Ruin Box', 'Museum'],
    setup: {
      CEYanlingSchema: Schema,
      CEYanlingRegistry: Registry,
      NPCNameList: ['Robin'],
    },
    globals: {
      C: { npc: { Robin: cNpcRobin } },
      Weather: { bloodMoon: false },
      setWeather(name) {
        weatherCalls.push(name);
      },
      closeOverlay() {
        overlayClosed += 1;
      },
    },
  });
  const origPlay = host.context.Engine.play;
  host.context.Engine.play = title => {
    playedPassages.push(title);
    return origPlay(title);
  };

  const runtime = RuntimeMod.createRuntime({ host: host.context, schema: Schema, registry: Registry });

  // 1. set_var creates nested objects safely, deep-clones objects, and Undo restores exact missing state
  const setVarItem = Schema.normalizeYanling({
    name: '解锁潜水工程',
    kind: 'action',
    steps: [
      {
        blockId: 'set_var',
        params: {
          path: 'V.town_projects.diving',
          value: 4,
          label: '湖泊潜水工程',
          valueLabel: '阶段 4',
        },
      },
    ],
  });
  const setVarRes = runtime.executeAction(setVarItem, { host: host.context });
  assert.equal(setVarRes.ok, true, setVarRes.error);
  assert.equal(host.V.town_projects.diving, 4);
  assert.ok(setVarRes.summary.includes('湖泊潜水工程'));
  assert.equal(runtime.canUndo(), true);
  assert.equal(runtime.undoLastAction(host.context).ok, true);
  assert.equal(host.V.town_projects, undefined, 'Undo must remove newly created intermediate path cleanly');

  // 2. set_vars batch writes + Undo
  const batchItem = Schema.normalizeYanling({
    name: '批量设置',
    kind: 'action',
    steps: [
      {
        blockId: 'set_vars',
        params: {
          assignments: [
            { path: 'V.lakeRuin.goldchastityfound', value: true, label: '湖底金贞操带已发现' },
            { path: 'V.farm.aggro', value: 0, label: '农场敌意' },
          ],
          summaryLabel: '同步遗迹与农场状态',
        },
      },
    ],
  });
  const batchRes = runtime.executeAction(batchItem, { host: host.context });
  assert.equal(batchRes.ok, true, batchRes.error);
  assert.equal(host.V.lakeRuin.goldchastityfound, true);
  assert.equal(host.V.farm.aggro, 0);
  assert.equal(runtime.undoLastAction(host.context).ok, true);
  assert.equal(host.V.lakeRuin, undefined);
  assert.equal(host.V.farm.aggro, 20);

  // 3. adjust_var with clamping + Undo
  const adjustItem = Schema.normalizeYanling({
    name: '提升农场敌意并封顶',
    kind: 'action',
    steps: [
      { blockId: 'adjust_var', params: { path: 'V.farm.aggro', delta: 95, min: 0, max: 100, label: '农场敌意' } },
    ],
  });
  const adjustRes = runtime.executeAction(adjustItem, { host: host.context });
  assert.equal(adjustRes.ok, true, adjustRes.error);
  assert.equal(host.V.farm.aggro, 100);
  assert.equal(runtime.undoLastAction(host.context).ok, true);
  assert.equal(host.V.farm.aggro, 20);

  // 4. array_add_unique (initializes missing array + dedup) & array_remove + Undo
  const arrItem = Schema.normalizeYanling({
    name: '植物与图鉴维护',
    kind: 'action',
    steps: [
      { blockId: 'array_add_unique', params: { path: 'V.plants_known', item: 'daisy', label: '已知植物去重' } },
      { blockId: 'array_add_unique', params: { path: 'V.plants_known', item: 'blood_lemon', label: '解锁血柠檬' } },
      { blockId: 'array_add_unique', params: { path: 'V.unlockedClothes', item: 'goldchastitybelt', label: '解锁特殊服装' } },
    ],
  });
  const arrRes = runtime.executeAction(arrItem, { host: host.context });
  assert.equal(arrRes.ok, true, arrRes.error);
  assert.deepEqual(host.V.plants_known, ['daisy', 'blood_lemon']);
  assert.deepEqual(host.V.unlockedClothes, ['goldchastitybelt']);
  assert.equal(runtime.undoLastAction(host.context).ok, true);
  assert.deepEqual(host.V.plants_known, ['daisy']);
  assert.equal(host.V.unlockedClothes, undefined);

  const removeItem = Schema.normalizeYanling({
    name: '移除植物',
    kind: 'action',
    steps: [{ blockId: 'array_remove', params: { path: 'V.plants_known', item: 'daisy', label: '移除雏菊' } }],
  });
  assert.equal(runtime.executeAction(removeItem, { host: host.context }).ok, true);
  assert.deepEqual(host.V.plants_known, []);
  assert.equal(runtime.undoLastAction(host.context).ok, true);
  assert.deepEqual(host.V.plants_known, ['daisy']);

  // 5. set_npc_flags for Named NPC (syncing both V.NPCName and C.npc) & Persistent NPC (V.per_npc) + Undo
  const npcItem = Schema.normalizeYanling({
    name: '同步罗宾与米奇状态',
    kind: 'action',
    steps: [
      {
        blockId: 'set_npc_flags',
        params: { npc: 'Robin', persistent: false, stats: { init: 1, love: 85, trust: 60 }, label: '罗宾支线就绪' },
      },
      {
        blockId: 'set_npc_flags',
        params: { npc: 'hacker', persistent: true, stats: { love: 50, progress: 3 }, label: '黑客米奇委托解锁' },
      },
    ],
  });
  const npcRes = runtime.executeAction(npcItem, { host: host.context });
  assert.equal(npcRes.ok, true, npcRes.error);
  assert.equal(npcRobin.init, 1);
  assert.equal(npcRobin.love, 85);
  assert.equal(cNpcRobin.love, 85);
  assert.equal(host.V.per_npc.hacker.love, 50);
  assert.equal(host.V.per_npc.hacker.progress, 3);
  assert.equal(runtime.undoLastAction(host.context).ok, true);
  assert.equal(npcRobin.init, 0);
  assert.equal(npcRobin.love, 10);
  assert.equal(cNpcRobin.love, 10);
  assert.equal(host.V.per_npc.hacker, undefined);

  // 6. unlock_antique (single + batch + museumCount + painting) + Undo
  const antiqueItem = Schema.normalizeYanling({
    name: '解锁古董与画作',
    kind: 'action',
    steps: [
      {
        blockId: 'unlock_antique',
        params: {
          antiqueIds: ['antiquesilverring', 'antiquegoldchastitybelt'],
          status: 'museum',
          label: '入藏双古董',
        },
      },
      {
        blockId: 'unlock_antique',
        params: { antiqueId: 'paintingward', status: 'found', label: '发现失血病房画作' },
      },
    ],
  });
  const antiqueRes = runtime.executeAction(antiqueItem, { host: host.context });
  assert.equal(antiqueRes.ok, true, antiqueRes.error);
  assert.equal(host.V.museumAntiques.antiques.antiquesilverring, 'museum');
  assert.equal(host.V.museumAntiques.antiques.antiquegoldchastitybelt, 'museum');
  assert.equal(host.V.museumAntiques.museumCount, 2);
  assert.equal(host.V.museumAntiques.paintings.paintingward, 'found');
  assert.equal(runtime.undoLastAction(host.context).ok, true);
  assert.equal(host.V.museumAntiques.antiques.antiquesilverring, 'notFound');
  assert.equal(host.V.museumAntiques.museumCount, 0);
  assert.equal(host.V.museumAntiques.paintings.paintingward, 'notFound');

  // 7. set_world_time_weather (date/clock/weather/bloodmoon) + Undo
  const origTs = host.V.timeStamp;
  const worldItem = Schema.normalizeYanling({
    name: '万圣节血月之夜',
    kind: 'action',
    steps: [
      {
        blockId: 'set_world_time_weather',
        params: { month: 10, day: 31, hour: 21, minute: 30, weather: 'rain', bloodmoon: true, label: '万圣节血月雨夜' },
      },
    ],
  });
  const worldRes = runtime.executeAction(worldItem, { host: host.context });
  assert.equal(worldRes.ok, true, worldRes.error);
  assert.equal(host.V.weather, 'rain');
  assert.equal(host.V.moonstate, 'evening');
  assert.equal(host.context.Weather.bloodMoon, true);
  assert.equal(weatherCalls.includes('rain'), true);
  assert.notEqual(host.V.timeStamp, origTs);
  assert.equal(runtime.undoLastAction(host.context).ok, true);
  assert.equal(host.V.timeStamp, origTs);
  assert.equal(host.V.weather, 'clear');
  assert.equal(host.V.moonstate, 0);
  assert.equal(host.context.Weather.bloodMoon, false);

  // 8. Prototype-pollution paths are strictly rejected with ZERO mutation
  const pollutedVar = Schema.normalizeYanling({
    name: '恶意原型写入',
    kind: 'action',
    steps: [{ blockId: 'set_var', params: { path: 'V.__proto__.polluted', value: true } }],
  });
  const pollRes = runtime.executeAction(pollutedVar, { host: host.context });
  assert.equal(pollRes.ok, false);
  assert.equal(({}).polluted, undefined);

  const pollutedBatch = Schema.normalizeYanling({
    name: '恶意批量原型写入',
    kind: 'action',
    steps: [
      {
        blockId: 'set_vars',
        params: {
          assignments: [
            { path: 'V.farm.aggro', value: 77 },
            { path: 'V.constructor.prototype.polluted2', value: true },
          ],
        },
      },
    ],
  });
  const pollBatchRes = runtime.executeAction(pollutedBatch, { host: host.context });
  assert.equal(pollBatchRes.ok, false);
  assert.equal(host.V.farm.aggro, 20, 'atomic pre-validation must leave earlier paths untouched on failure');
  assert.equal(({}).polluted2, undefined);

  // 9. play_scene_passage: verifies Story.has, applies preSetup, closes overlay, calls Engine.play, and clears Undo
  const missingPassageItem = Schema.normalizeYanling({
    name: '不存在的场景',
    kind: 'action',
    steps: [
      {
        blockId: 'play_scene_passage',
        params: {
          passage: 'NonExistentPassage_XYZ',
          preSetup: { vars: { 'V.shouldNotWrite': 1 } },
        },
      },
    ],
  });
  const missingRes = runtime.executeAction(missingPassageItem, { host: host.context });
  assert.equal(missingRes.ok, false);
  assert.equal(host.V.shouldNotWrite, undefined, 'failed Story.has must not apply preSetup');

  const validPassageItem = Schema.normalizeYanling({
    name: '直达湖底遗迹宝箱',
    kind: 'action',
    steps: [
      {
        blockId: 'play_scene_passage',
        params: {
          passage: 'Lake Ruin Box',
          label: '湖底遗迹宝箱',
          preSetup: {
            location: 'lake_ruin',
            vars: { 'V.skulduggerysuccess': 1 },
            eventPoolOverride: 'gold chastity belt',
            endCombat: true,
          },
        },
      },
    ],
  });
  const playRes = runtime.executeAction(validPassageItem, { host: host.context });
  assert.equal(playRes.ok, true, playRes.error);
  assert.equal(playRes.executionKind, 'scene-jump');
  assert.equal(playRes.undoable, false);
  assert.equal(host.V.location, 'lake_ruin');
  assert.equal(host.V.skulduggerysuccess, 1);
  assert.equal(host.V.eventPoolOverride, 'gold chastity belt');
  assert.equal(overlayClosed, 1);
  assert.equal(playedPassages[playedPassages.length - 1], 'Lake Ruin Box');
  assert.equal(host.V.passage, 'Lake Ruin Box');
});

test('Slice 2: trigger_event_entry integrates unidirectionally with Story Event Launcher (incl. pool-pin & combos) and degrades gracefully when unmounted', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const StoryCatalog = loadModule('scripts/CE_StoryCatalog.js');

  const block = Registry.getActionBlock('trigger_event_entry');
  assert.ok(block, 'trigger_event_entry block must be registered');
  assert.equal(block.category, 'teleport_event');
  assert.equal(block.executionKind, 'scene-jump');
  assert.ok(Registry.searchActionBlocks('事件入口').some(b => b.id === 'trigger_event_entry'));
  assert.ok(Registry.searchActionBlocks('池内点播').some(b => b.id === 'trigger_event_entry'));

  // Auto-Guard strictly rejects trigger_event_entry and play_scene_passage
  const badGuard = Schema.validateYanling({
    name: '非法跳转守护',
    kind: 'guard',
    trigger: 'passage',
    logic: 'and',
    conditions: [{ metricId: 'pain', op: '>=', value: 10 }],
    steps: [{ blockId: 'trigger_event_entry', params: { eventId: 'dol-0.5.13.8:passage:farm-intro', mode: 'live' } }],
  }, Registry);
  assert.equal(badGuard.ok, false);

  // 1. Graceful degradation when Story Event Launcher is NOT mounted
  const unmountedHost = createFakeHost({
    V: { passage: 'Bedroom', pain: 50, upperwet: 120 },
    setup: { CEYanlingSchema: Schema, CEYanlingRegistry: Registry },
  });
  const unmountedRuntime = RuntimeMod.createRuntime({ host: unmountedHost.context, schema: Schema, registry: Registry });
  assert.deepEqual(Registry.searchStoryEventEntries(unmountedHost.context, 'Alex'), []);

  const unmountedAction = Schema.normalizeYanling({
    name: '未挂载启动器联动',
    kind: 'action',
    steps: [
      { blockId: 'trigger_event_entry', params: { eventId: 'dol-0.5.13.8:passage:farm-intro', mode: 'live' } },
    ],
  });
  const unmountedRes = unmountedRuntime.executeAction(unmountedAction, { host: unmountedHost.context });
  assert.equal(unmountedRes.ok, false);
  assert.ok(unmountedRes.error.includes('剧情事件启动器未就绪或未挂载'));

  // 2. Real CE_StoryCatalog search (covers passage & pool-pin entries)
  const poolPinEntry = StoryCatalog.EVENTS.find(e => e.trigger?.kind === 'pool-pin');
  const passageEntry = StoryCatalog.EVENTS.find(e => e.trigger?.kind === 'passage');
  assert.ok(poolPinEntry, 'real catalog must contain pool-pin entries');
  assert.ok(passageEntry, 'real catalog must contain passage entries');

  const runnerCalls = [];
  let nativeConfirmCalls = 0;
  const hostWithRunner = createFakeHost({
    V: { passage: 'Bedroom', pain: 90, upperwet: 160, lowerwet: 120, underlowerwet: 80, underupperwet: 40, upperwetstage: 2, lowerwetstage: 2, underlowerwetstage: 1, underupperwetstage: 1, combat: 0 },
    setup: {
      CEYanlingSchema: Schema,
      CEYanlingRegistry: Registry,
      CEStoryCatalog: StoryCatalog,
      CEStoryRecipeRunner: {
        launch(recipe, opts) {
          runnerCalls.push({ recipe, opts });
          return {
            ok: true,
            mode: opts.mode,
            eventId: recipe.eventId,
            targetPassage: recipe.trigger?.passage || recipe.trigger?.pool || 'TargetScene',
          };
        },
      },
    },
    globals: {
      confirm() {
        nativeConfirmCalls += 1;
        return false;
      },
    },
  });

  const searchHits = Registry.searchStoryEventEntries(hostWithRunner.context, poolPinEntry.eventId);
  assert.ok(searchHits.some(e => e.eventId === poolPinEntry.eventId));

  // Multi-step combo: instant pre-step (dry + pain=0) -> trigger_event_entry (pool-pin, live) -> post-step (set_var)
  const comboAction = Schema.normalizeYanling({
    name: '整备后触发池内点播连招',
    kind: 'action',
    steps: [
      { blockId: 'clothing_dry_all', params: {} },
      { blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } },
      {
        blockId: 'trigger_event_entry',
        params: { eventId: poolPinEntry.eventId, mode: 'live', label: poolPinEntry.titleZhCN },
      },
      { blockId: 'set_var', params: { path: 'V.ce_combo_post_flag', value: 'done', label: '后置标记' } },
    ],
  });
  assert.equal(Schema.isSceneJump(comboAction, Registry), true);

  const runnerRuntime = RuntimeMod.createRuntime({ host: hostWithRunner.context, schema: Schema, registry: Registry });
  const comboRes = runnerRuntime.executeAction(comboAction, { host: hostWithRunner.context });
  assert.equal(comboRes.ok, true, comboRes.error);
  assert.equal(comboRes.executionKind, 'scene-jump');
  assert.equal(comboRes.undoable, false);
  assert.equal(hostWithRunner.V.upperwet, 0, 'pre-step must execute before trigger_event_entry');
  assert.equal(hostWithRunner.V.pain, 0, 'pre-step must execute before trigger_event_entry');
  assert.equal(hostWithRunner.V.ce_combo_post_flag, 'done', 'post-step must execute after trigger_event_entry');
  assert.equal(runnerCalls.length, 1);
  assert.equal(runnerCalls[0].recipe.eventId, poolPinEntry.eventId);
  assert.equal(runnerCalls[0].recipe.trigger.kind, 'pool-pin');
  assert.equal(runnerCalls[0].opts.mode, 'live');
  assert.equal(typeof runnerCalls[0].opts.confirmRisk, 'function');
  assert.equal(runnerCalls[0].opts.confirmRisk(), false, 'unconfirmed live trigger_event_entry must NOT bypass ADR-0002 risk confirmation');
  assert.equal(typeof runnerCalls[0].opts.confirmChastityEquip, 'function');
  assert.equal(runnerCalls[0].opts.confirmChastityEquip(), false, 'unconfirmed live trigger_event_entry must NOT bypass ADR-0002 chastity confirmation');
  assert.equal(nativeConfirmCalls, 0, 'trigger_event_entry must never invoke native window.confirm');

  // Confirmed live call passes positive confirmation callbacks cleanly
  const confirmedComboRes = runnerRuntime.executeAction(comboAction, { host: hostWithRunner.context, confirmed: true });
  assert.equal(confirmedComboRes.ok, true, confirmedComboRes.error);
  assert.equal(runnerCalls[1].opts.confirmRisk(), true);
  assert.equal(runnerCalls[1].opts.confirmChastityEquip(), true);

  // 3. Fallback to CEStoryEvents.launch when CEStoryRecipeRunner is absent (sandbox mode)
  const facadeCalls = [];
  const hostWithFacade = createFakeHost({
    V: { passage: 'Bedroom', combat: 0 },
    setup: {
      CEYanlingSchema: Schema,
      CEYanlingRegistry: Registry,
      CEStoryCatalog: StoryCatalog,
      CEStoryEvents: {
        launch(eventId, opts) {
          facadeCalls.push({ eventId, opts });
          return { ok: true, mode: opts.mode, eventId, targetPassage: 'Farm Intro' };
        },
      },
    },
  });
  const facadeRuntime = RuntimeMod.createRuntime({ host: hostWithFacade.context, schema: Schema, registry: Registry });
  const sandboxEntryAction = Schema.normalizeYanling({
    name: '沙盒联动入口',
    kind: 'action',
    steps: [
      { blockId: 'trigger_event_entry', params: { eventId: passageEntry.eventId, mode: 'sandbox' } },
    ],
  });
  const facadeRes = facadeRuntime.executeAction(sandboxEntryAction, { host: hostWithFacade.context });
  assert.equal(facadeRes.ok, true, facadeRes.error);
  assert.equal(facadeCalls.length, 1);
  assert.equal(facadeCalls[0].eventId, passageEntry.eventId);
  assert.equal(facadeCalls[0].opts.mode, 'sandbox');
});

test('Slice 3: Scene-jump guardrail returns controlled needsConfirmation (zero native confirm), renders inline confirm in main panel & sidebar, and marks badges accurately', () => {
  const { document: doc } = createStrictDom();
  const storage = createStorage();
  let sandboxActive = false;
  let nativeConfirmCalls = 0;

  const host = createFakeHost({
    document: doc,
    localStorage: storage,
    V: {
      passage: 'Domus Street',
      pain: 80,
      upperwet: 140,
      combat: 0,
    },
    passages: ['Domus Street', 'Bedroom', 'Lake Ruin Box'],
    globals: {
      confirm() {
        nativeConfirmCalls += 1;
        return true;
      },
    },
  });

  host.runScript('scripts/CE_YanlingSchema.js');
  host.runScript('scripts/CE_YanlingRegistry.js');
  host.runScript('scripts/CE_YanlingRuntime.js');
  host.runScript('scripts/CE_YanlingStore.js');
  host.runScript('scripts/CE_YanlingUI.js');

  host.setup.CEStorySandbox = { isActive: () => sandboxActive };

  const store = host.setup.CEYanlingStore;
  const runtime = host.setup.CEYanlingRuntime;
  const UI = host.setup.CEYanlingUI;

  const instantItem = store.create({
    name: '即时止痛',
    kind: 'action',
    pinned: true,
    steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
  }).item;

  const jumpItem = store.create({
    name: '一键传卧室',
    kind: 'action',
    pinned: true,
    steps: [
      { blockId: 'clothing_dry_all', params: {} },
      { blockId: 'teleport_safe_location', params: { passage: 'Bedroom' } },
    ],
  }).item;

  // 1. Runtime contract: returns needsConfirmation in combat (numeric 1 or boolean true), sandbox, or both — zero native confirm!
  assert.equal(runtime.executeAction(instantItem, { host: host.context }).ok, true);
  assert.equal(runtime.canUndo(), true);

  host.V.combat = true;
  const needCombatRes = runtime.executeAction(jumpItem, { host: host.context });
  assert.equal(needCombatRes.ok, false);
  assert.equal(needCombatRes.needsConfirmation, true);
  assert.equal(needCombatRes.confirmReason, 'combat');
  assert.ok(needCombatRes.confirmMessage.includes('战斗'));
  assert.equal(nativeConfirmCalls, 0, 'runtime must NOT fall back to native window.confirm');
  assert.equal(host.V.passage, 'Domus Street');
  assert.equal(host.V.upperwet, 140, 'must not mutate state before confirmation');
  assert.equal(runtime.canUndo(), true, 'must not erase prior Undo before confirmation');

  host.V.combat = 1;
  sandboxActive = true;
  const needBothRes = runtime.executeAction(jumpItem, { host: host.context });
  assert.equal(needBothRes.needsConfirmation, true);
  assert.equal(needBothRes.confirmReason, 'combat_and_sandbox');

  host.V.combat = 0;
  sandboxActive = true;
  const needSandboxRes = runtime.executeAction(jumpItem, { host: host.context });
  assert.equal(needSandboxRes.needsConfirmation, true);
  assert.equal(needSandboxRes.confirmReason, 'sandbox');
  assert.ok(needSandboxRes.confirmMessage.includes('沙盒'));

  // 2. Main panel + Sidebar badges accurately show 即时生效 vs 触发场景
  const panelRoot = doc.createElement('div');
  panelRoot.id = 'CE-yanling-panel-root';
  doc.body.appendChild(panelRoot);
  UI.renderMainPanel(panelRoot, host.context);

  const sidebarRoot = doc.createElement('div');
  sidebarRoot.id = 'CE-yanling-sidebar-root';
  doc.body.appendChild(sidebarRoot);
  UI.renderSidebar(sidebarRoot, host.context);

  const mainCards = panelRoot.querySelectorAll('.CE-yanling-card');
  assert.equal(mainCards.length, 2);
  assert.equal(mainCards[0].querySelector('[data-badge="instant"]')?.textContent, '即时生效');
  assert.equal(mainCards[1].querySelector('[data-badge="scene-jump"]')?.textContent, '触发场景');

  const sidebarBtns = sidebarRoot.querySelectorAll('button.CE-yanling-sidebar-btn');
  assert.equal(sidebarBtns.length, 2);
  assert.equal(sidebarBtns[0].querySelector('[data-badge="instant"]')?.textContent, '即时生效');
  assert.equal(sidebarBtns[1].querySelector('[data-badge="scene-jump"]')?.textContent, '触发场景');

  // 3. Main panel inline confirmation during sandbox: cancel aborts cleanly, confirm executes & clears Undo
  const mainJumpBtn = mainCards[1].querySelector('button[data-action="execute"]');
  mainJumpBtn.click();
  const mainConfirmBanner = panelRoot.querySelector('[data-role="scene-jump-confirm"]');
  assert.ok(mainConfirmBanner, 'main panel must show inline confirmation banner in sandbox');
  assert.equal(nativeConfirmCalls, 0);
  assert.equal(host.V.passage, 'Domus Street');

  mainConfirmBanner.querySelector('button[data-action="cancel-scene-jump"]').click();
  assert.equal(panelRoot.querySelector('[data-role="scene-jump-confirm"]'), null);
  assert.equal(host.V.passage, 'Domus Street');
  assert.equal(runtime.canUndo(), true);

  // Trigger again and confirm
  panelRoot.querySelectorAll('.CE-yanling-card')[1].querySelector('button[data-action="execute"]').click();
  panelRoot.querySelector('button[data-action="confirm-scene-jump"]').click();
  assert.equal(host.V.passage, 'Bedroom');
  assert.equal(host.V.upperwet, 0);
  assert.equal(runtime.canUndo(), false, 'confirmed scene-jump must clear Undo');
  assert.equal(panelRoot.querySelector('button[data-action="undo"]'), null);
  assert.ok(panelRoot.querySelector('.CE-yanling-feedback').textContent.includes('无法') || panelRoot.querySelector('.CE-yanling-feedback').textContent.includes('不可'));

  // 4. Sidebar inline confirmation during combat: cancel aborts, confirm jumps
  host.V.passage = 'Domus Street';
  host.V.combat = 1;
  sandboxActive = false;
  UI.renderSidebar(sidebarRoot, host.context);

  sidebarRoot.querySelectorAll('button.CE-yanling-sidebar-btn')[1].click();
  const sbConfirm = sidebarRoot.querySelector('[data-role="sidebar-scene-jump-confirm"]');
  assert.ok(sbConfirm, 'sidebar must show inline confirmation banner during combat');
  assert.equal(host.V.passage, 'Domus Street');
  sbConfirm.querySelector('button[data-action="sidebar-cancel-scene-jump"]').click();
  assert.equal(sidebarRoot.querySelector('[data-role="sidebar-scene-jump-confirm"]'), null);
  assert.equal(host.V.passage, 'Domus Street');

  sidebarRoot.querySelectorAll('button.CE-yanling-sidebar-btn')[1].click();
  sidebarRoot.querySelector('button[data-action="sidebar-confirm-scene-jump"]').click();
  assert.equal(host.V.passage, 'Bedroom');
  assert.equal(nativeConfirmCalls, 0);

  // 5. Safe state (combat=0, sandboxActive=false): 1-click immediate jump with NO confirmation banner
  host.V.passage = 'Domus Street';
  host.V.combat = 0;
  sandboxActive = false;
  UI.renderMainPanel(panelRoot, host.context);
  panelRoot.querySelectorAll('.CE-yanling-card')[1].querySelector('button[data-action="execute"]').click();
  assert.equal(panelRoot.querySelector('[data-role="scene-jump-confirm"]'), null);
  assert.equal(host.V.passage, 'Bedroom');
  assert.equal(nativeConfirmCalls, 0);
});

test('Slice 4: CE_YanlingPresets manages 13 canonical domains, starter presets, filtering/search, clone/execute/pin, disk loading, and boot.json order', () => {
  // 1. boot.json places CE_YanlingPresets.js strictly after CE_YanlingStore.js and before CE_YanlingUI.js
  const boot = readJson('boot.json');
  const scripts = boot.scriptFileList;
  const storeIdx = scripts.indexOf('scripts/CE_YanlingStore.js');
  const presetsIdx = scripts.indexOf('scripts/CE_YanlingPresets.js');
  const uiIdx = scripts.indexOf('scripts/CE_YanlingUI.js');
  assert.ok(storeIdx >= 0 && presetsIdx > storeIdx && uiIdx > presetsIdx, 'boot.json must load CE_YanlingPresets.js after CE_YanlingStore.js and before CE_YanlingUI.js');

  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const StoreMod = loadModule('scripts/CE_YanlingStore.js');
  const Presets = loadModule('scripts/CE_YanlingPresets.js');

  // 2. Canonical 13 domain buckets match audit-5source-ledger.json verbatim
  const ledger = readJson('data/yanling/0.5.13.8/audit-5source-ledger.json');
  const ledgerDomainIds = ledger.domains.map(d => d.id);
  assert.deepEqual(Presets.DOMAINS.map(d => d.id), ledgerDomainIds);
  assert.equal(Presets.DOMAINS.length, 13);

  // 3. Built-in starter recommended presets cover Action (instant + scene-jump), Watcher, and Guard
  const starters = Presets.getRecommendedStarterPresets();
  assert.ok(starters.some(p => p.kind === 'action' && p.executionKind === 'instant'), 'must include instant Action starter');
  assert.ok(starters.some(p => p.kind === 'action' && p.executionKind === 'scene-jump'), 'must include scene-jump Action starter');
  assert.ok(starters.some(p => p.kind === 'watcher'), 'must include Watcher starter');
  assert.ok(starters.some(p => p.kind === 'guard'), 'must include Guard starter');

  // 4. Dynamic registerDomain: idempotent re-register, duplicate across domains handled gracefully, code presets rejected
  const regD05 = Presets.registerDomain('D05', [
    {
      id: 'd05_test_antique_unlock',
      title: '解锁金贞操带博物馆馆藏',
      description: '将湖底遗迹金贞操带直接记为已入藏博物馆。',
      kind: 'action',
      tags: ['古董', '博物馆', '测试标签'],
      steps: [
        { blockId: 'unlock_antique', params: { antiqueId: 'antiquegoldchastitybelt', status: 'museum', label: '金贞操带入藏' } },
      ],
    },
    {
      id: 'd05_bad_code_preset',
      title: '非法代码预设',
      kind: 'code',
      source: 'alert(1)',
    },
  ]);
  assert.equal(regD05.registeredCount, 1);
  assert.equal(regD05.rejected.length, 1);
  assert.ok(Presets.getById('d05_test_antique_unlock'));
  assert.equal(Presets.getById('d05_bad_code_preset'), null);

  // Idempotent re-register on same domain succeeds cleanly
  const reRegD05 = Presets.registerDomain('D05', [
    {
      id: 'd05_test_antique_unlock',
      title: '解锁金贞操带博物馆馆藏（更新版）',
      description: '将湖底遗迹金贞操带直接记为已入藏博物馆。',
      kind: 'action',
      tags: ['古董', '博物馆', '测试标签'],
      steps: [
        { blockId: 'unlock_antique', params: { antiqueId: 'antiquegoldchastitybelt', status: 'museum', label: '金贞操带入藏' } },
      ],
    },
  ]);
  assert.equal(reRegD05.ok, true);
  assert.equal(Presets.getById('d05_test_antique_unlock').title, '解锁金贞操带博物馆馆藏（更新版）');

  // Cross-domain duplicate ID is gracefully skipped without crashing
  const dupAcross = Presets.registerDomain('D06', [
    {
      id: 'd05_test_antique_unlock',
      title: '冲突预设',
      kind: 'action',
      steps: [{ blockId: 'clothing_dry_all', params: {} }],
    },
  ]);
  assert.equal(dupAcross.skippedDuplicates.includes('d05_test_antique_unlock'), true);
  assert.equal(Presets.getById('d05_test_antique_unlock').domainId, 'D05');

  // 5. Search & filter by domainId (including D12 grouping), Chinese query, kind, executionKind, tag
  assert.ok(Presets.byDomain('D05').some(p => p.id === 'd05_test_antique_unlock'));
  assert.ok(Presets.byDomain('D12').some(p => p.domainId === 'D12A'));
  assert.ok(Presets.search({ query: '金贞操带', domainId: 'D05' }).some(p => p.id === 'd05_test_antique_unlock'));
  assert.ok(Presets.search({ kind: 'watcher' }).every(p => p.kind === 'watcher'));
  assert.ok(Presets.search({ executionKind: 'scene-jump' }).every(p => p.executionKind === 'scene-jump'));
  assert.ok(Presets.search({ tag: '测试标签' }).some(p => p.id === 'd05_test_antique_unlock'));
  assert.ok(Presets.getAllTags().some(t => t.tag === '测试标签'));

  // 6. cloneToCustomYanling, executeOrEnablePreset, pinPresetToSidebar
  const host = createFakeHost({
    V: {
      passage: 'Museum',
      pain: 100,
      stress: 2000,
      upperwet: 180,
      combat: 0,
      museumAntiques: { antiques: { antiquegoldchastitybelt: 'notFound' }, paintings: {}, museumCount: 0 },
    },
    passages: ['Museum', 'Lake Ruin Box'],
    setup: { CEYanlingSchema: Schema, CEYanlingRegistry: Registry },
  });
  const store = StoreMod.createStore({ host: host.context, storage: createStorage(), schema: Schema, registry: Registry });
  const runtime = RuntimeMod.createRuntime({ host: host.context, schema: Schema, registry: Registry, store });

  // Execute instant action preset -> mutates state & supports single-step Undo
  const execAction = Presets.executeOrEnablePreset('d05_test_antique_unlock', { host: host.context, store, runtime });
  assert.equal(execAction.ok, true);
  assert.equal(host.V.museumAntiques.antiques.antiquegoldchastitybelt, 'museum');
  assert.equal(runtime.canUndo(), true);
  assert.equal(runtime.undoLastAction(host.context).ok, true);
  assert.equal(host.V.museumAntiques.antiques.antiquegoldchastitybelt, 'notFound');

  // Execute scene-jump preset during combat -> returns needsConfirmation without mutating
  host.V.combat = 1;
  const jumpStarter = starters.find(p => p.kind === 'action' && p.executionKind === 'scene-jump');
  const blockedJump = Presets.executeOrEnablePreset(jumpStarter.id, { host: host.context, store, runtime });
  assert.equal(blockedJump.ok, false);
  assert.equal(blockedJump.needsConfirmation, true);
  assert.equal(host.V.passage, 'Museum');

  // Enable watcher & guard presets -> stored with pinned / enabled
  const watcherStarter = starters.find(p => p.kind === 'watcher');
  const enabledWatcher = Presets.executeOrEnablePreset(watcherStarter.id, { host: host.context, store, runtime });
  assert.equal(enabledWatcher.ok, true);
  assert.equal(enabledWatcher.item.kind, 'watcher');
  assert.equal(enabledWatcher.item.pinned, true);
  assert.equal(enabledWatcher.item.sourcePresetId, watcherStarter.id);

  const guardStarter = starters.find(p => p.kind === 'guard');
  const enabledGuard = Presets.executeOrEnablePreset(guardStarter.id, { host: host.context, store, runtime });
  assert.equal(enabledGuard.ok, true);
  assert.equal(enabledGuard.item.kind, 'guard');
  assert.equal(enabledGuard.item.enabled, true);

  // Pin action preset to sidebar
  const pinnedAct = Presets.pinPresetToSidebar('d05_test_antique_unlock', { store, host: host.context });
  assert.equal(pinnedAct.ok, true);
  assert.equal(pinnedAct.item.pinned, true);
  assert.equal(pinnedAct.item.steps.length, 1);

  // Clone preset to custom Yanling -> preserves declarative steps and generates distinct copy name
  const cloned = Presets.cloneToCustomYanling('d05_test_antique_unlock', { store, host: host.context });
  assert.equal(cloned.ok, true);
  assert.equal(cloned.item.sourcePresetId, 'd05_test_antique_unlock');
  assert.equal(cloned.item.steps[0].blockId, 'unlock_antique');
  assert.notEqual(cloned.item.id, pinnedAct.item.id);

  // 7. loadRegisteredDomainsFromDisk loads CE_YanlingPresets_D*.js files cleanly from a temp directory
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ce-yanling-presets-disk-'));
  try {
    fs.writeFileSync(
      path.join(tmpDir, 'CE_YanlingPresets_D09.js'),
      `module.exports = { domainId: "D09", presets: [{ id: "d09_disk_demo", title: "磁盘职业预设", description: "测试加载", kind: "action", tags: ["职业"], steps: [{ blockId: "economy_money", params: { mode: "add", pounds: 100 } }] }] };\n`,
      'utf8',
    );
    const loaded = Presets.loadRegisteredDomainsFromDisk({ scriptsDir: tmpDir });
    assert.equal(loaded.length, 1);
    assert.equal(loaded[0].domainId, 'D09');
    assert.ok(Presets.getById('d09_disk_demo'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    Presets.resetToStarters();
  }

  // 8. Lazy :storyready browser UMD registration
  const lazyHost = createFakeHost({ setup: undefined });
  lazyHost.runScript('scripts/CE_YanlingPresets.js');
  lazyHost.context.setup = {};
  lazyHost.trigger(':storyready');
  assert.ok(lazyHost.context.setup.CEYanlingPresets, 'CEYanlingPresets must mount lazily on :storyready');
});

test('Slice 5: End-to-end Preset Library UI, Empty-State 10s Onboarding Hero, Clone-to-Edit combo with trigger_event_entry picker, XSS safety, and CSS scoping', () => {
  const { document: doc } = createStrictDom();
  const storage = createStorage();
  const StoryCatalog = loadModule('scripts/CE_StoryCatalog.js');
  const poolPinEntry = StoryCatalog.EVENTS.find(e => e.trigger?.kind === 'pool-pin');
  assert.ok(poolPinEntry);

  const runnerCalls = [];
  let nativeConfirmCalls = 0;

  const host = createFakeHost({
    document: doc,
    localStorage: storage,
    V: {
      passage: 'Domus Street',
      pain: 120,
      stress: 4200,
      stressmax: 10000,
      oxygen: 300,
      oxygenmax: 1200,
      upperwet: 180,
      lowerwet: 160,
      underlowerwet: 80,
      underupperwet: 60,
      upperwetstage: 3,
      lowerwetstage: 3,
      underlowerwetstage: 1,
      underupperwetstage: 1,
      combat: 0,
      worn: {
        upper: { variable: 'hoodie', name: 'hoodie', integrity: 30, integrity_max: 150 },
      },
    },
    passages: ['Domus Street', 'Bedroom', 'Lake Ruin Box'],
    globals: {
      confirm() {
        nativeConfirmCalls += 1;
        return true;
      },
    },
  });

  // Load in exact boot.json order: Schema -> Registry -> Runtime -> Store -> Presets -> UI
  host.runScript('scripts/CE_YanlingSchema.js');
  host.runScript('scripts/CE_YanlingRegistry.js');
  host.runScript('scripts/CE_YanlingRuntime.js');
  host.runScript('scripts/CE_YanlingStore.js');
  host.runScript('scripts/CE_YanlingPresets.js');
  host.runScript('scripts/CE_YanlingUI.js');

  host.setup.CEStoryCatalog = StoryCatalog;
  host.setup.CEStoryRecipeRunner = {
    launch(recipe, opts) {
      runnerCalls.push({ recipe, opts });
      return { ok: true, mode: opts.mode, eventId: recipe.eventId, targetPassage: 'PinnedPoolScene' };
    },
  };

  const UI = host.setup.CEYanlingUI;
  const Presets = host.setup.CEYanlingPresets;
  const Store = host.setup.CEYanlingStore;

  const panelRoot = doc.createElement('div');
  panelRoot.id = 'CE-yanling-panel-root';
  doc.body.appendChild(panelRoot);

  const sidebarRoot = doc.createElement('div');
  sidebarRoot.id = 'CE-yanling-sidebar-root';
  doc.body.appendChild(sidebarRoot);

  // 1. Empty state: 10-second onboarding hero renders intro + Action(instant & scene-jump) + Watcher + Guard cards
  UI.renderMainPanel(panelRoot, host.context);
  UI.renderSidebar(sidebarRoot, host.context);

  const hero = panelRoot.querySelector('[data-role="onboarding-hero"]');
  assert.ok(hero, 'empty state must render 10-second onboarding hero');
  assert.ok(hero.textContent.includes('动作言灵'));
  assert.ok(hero.textContent.includes('状态监控'));
  assert.ok(hero.textContent.includes('自动守护'));
  const starterCards = hero.querySelectorAll('.CE-yanling-onboarding-card');
  assert.ok(starterCards.length >= 4, 'onboarding hero must show starter cards covering all 3 kinds + scene-jump');
  assert.ok(hero.querySelector('[data-preset-kind="action"][data-execution-kind="instant"] [data-badge="instant"]'));
  assert.ok(hero.querySelector('[data-preset-kind="action"][data-execution-kind="scene-jump"] [data-badge="scene-jump"]'));
  assert.ok(hero.querySelector('[data-preset-kind="watcher"]'));
  assert.ok(hero.querySelector('[data-preset-kind="guard"]'));

  // Try instant starter preset right from onboarding hero -> executes & supports Undo
  const instantTryBtn = hero.querySelector('[data-starter-id="starter_d01_full_emergency_prep"] button[data-action="onboarding-try"]');
  assert.ok(instantTryBtn);
  instantTryBtn.click();
  assert.equal(host.V.pain, 0);
  assert.equal(host.V.upperwet, 0);
  assert.equal(host.setup.CEYanlingRuntime.canUndo(), true);

  // Try scene-jump starter preset from onboarding hero during combat -> inline confirm appears, cancel aborts cleanly
  host.V.combat = 1;
  const jumpTryBtn = panelRoot.querySelector('[data-starter-id="starter_d05_lake_ruin_gold_chastity_box"] button[data-action="onboarding-try"]');
  jumpTryBtn.click();
  assert.ok(panelRoot.querySelector('[data-role="scene-jump-confirm"]'), 'onboarding scene-jump must use inline confirmation during combat');
  assert.equal(nativeConfirmCalls, 0);
  panelRoot.querySelector('button[data-action="cancel-scene-jump"]').click();
  assert.equal(host.V.passage, 'Domus Street');
  host.V.combat = 0;

  // Pin watcher starter preset from onboarding -> sidebar shows live watcher & onboarding hero disappears!
  const pinWatcherBtn = panelRoot.querySelector('[data-starter-id="starter_d01_watcher_core_stress"] button[data-action="onboarding-pin"]');
  pinWatcherBtn.click();
  assert.equal(Store.list().length, 1);
  assert.equal(panelRoot.querySelector('[data-role="onboarding-hero"]'), null, 'onboarding hero must disappear once user has an item');
  assert.ok(sidebarRoot.querySelector('.CE-yanling-watcher-strip'), 'pinned watcher must appear in sidebar live strip');

  // 2. Switch to Preset Library view (预设言灵库)
  panelRoot.querySelector('button[data-view="presets"]').click();
  const domainBtns = panelRoot.querySelectorAll('button.CE-yanling-preset-domain-btn');
  assert.equal(domainBtns.length, 14, 'must render All + all 13 canonical domain buckets');

  // Register a malicious-payload domain preset to prove strict XSS safety in Preset Library
  const xssTitle = '<img src="x" onerror="globalThis.__presetXss=1"><<run globalThis.__presetMacro=1>>测试域预设';
  Presets.registerDomain('D08', [
    {
      id: 'd08_xss_safe_preset',
      title: xssTitle,
      description: '<script>globalThis.__presetScript=1</script>校园测试',
      kind: 'action',
      tags: ['<b>校园</b>', '测试过滤'],
      steps: [{ blockId: 'core_set_stat', params: { stat: 'stress', mode: 'set', value: 0 } }],
    },
  ]);

  // Re-render / filter by domain D08 -> zero XSS, zero Wikifier, exact match
  panelRoot.querySelector('button[data-view="presets"]').click();
  panelRoot.querySelector('button.CE-yanling-preset-domain-btn[data-domain-id="D08"]').click();
  assert.equal(host.wikified.length, 0);
  assert.equal(host.context.__presetXss, undefined);
  assert.equal(host.context.__presetMacro, undefined);
  assert.equal(host.context.__presetScript, undefined);
  assert.equal(panelRoot.querySelectorAll('img').length, 0);
  assert.equal(panelRoot.querySelectorAll('script').length, 0);
  const d08Cards = panelRoot.querySelectorAll('.CE-yanling-preset-card');
  assert.equal(d08Cards.length, 1);
  assert.equal(d08Cards[0].getAttribute('data-preset-id'), 'd08_xss_safe_preset');
  assert.equal(d08Cards[0].querySelector('[data-badge="instant"]')?.textContent, '即时生效');

  // Switch back to All domains -> IME-safe search input stays mounted across typing!
  panelRoot.querySelector('button.CE-yanling-preset-domain-btn[data-domain-id="all"]').click();
  const presetSearch = panelRoot.querySelector('input[data-role="preset-search"]');
  assert.ok(presetSearch);
  presetSearch.setInput('金贞操带');
  assert.equal(panelRoot.querySelector('input[data-role="preset-search"]'), presetSearch, 'preset search input must remain mounted');
  const searchCards = panelRoot.querySelectorAll('.CE-yanling-preset-card');
  assert.equal(searchCards.length, 1);
  assert.equal(searchCards[0].getAttribute('data-preset-id'), 'starter_d05_lake_ruin_gold_chastity_box');
  assert.equal(searchCards[0].querySelector('[data-badge="scene-jump"]')?.textContent, '触发场景');

  // Clear search & test kind filter (guard) + executionKind filter (scene-jump) + tag filter
  presetSearch.setInput('');
  const kindSel = panelRoot.querySelector('select[data-role="preset-kind-filter"]');
  kindSel.setChange('guard');
  assert.ok(panelRoot.querySelectorAll('.CE-yanling-preset-card').every(c => c.getAttribute('data-preset-kind') === 'guard'));
  kindSel.setChange('all');

  const execSel = panelRoot.querySelector('select[data-role="preset-exec-filter"]');
  execSel.setChange('scene-jump');
  assert.ok(panelRoot.querySelectorAll('.CE-yanling-preset-card').every(c => c.getAttribute('data-execution-kind') === 'scene-jump'));
  execSel.setChange('all');

  const tagChip = panelRoot.querySelector('button.CE-yanling-preset-tag-chip[data-tag="测试过滤"]');
  assert.ok(tagChip);
  tagChip.click();
  assert.equal(panelRoot.querySelectorAll('.CE-yanling-preset-card').length, 1);
  panelRoot.querySelector('button.CE-yanling-preset-tag-chip[data-tag="测试过滤"]').click(); // toggle off

  // 3. Click「复制为自定义言灵」on starter_d01_full_emergency_prep -> clones, switches to 我的言灵, opens builder with all 3 steps expanded!
  const cloneBtn = panelRoot.querySelector('button[data-action="preset-clone"][data-preset-id="starter_d01_full_emergency_prep"]');
  assert.ok(cloneBtn);
  cloneBtn.click();

  // Verify builder is open in 我的言灵 with all 3 declarative steps expanded
  const stepCards = panelRoot.querySelectorAll('.CE-yanling-step-card');
  assert.equal(stepCards.length, 3, 'cloned preset must open in builder with all underlying declarative steps expanded');

  // 4. Add a 4th step using trigger_event_entry + inline Story Event Launcher catalog search picker!
  const blockSearch = panelRoot.querySelector('input[data-role="block-search"]');
  blockSearch.setInput('事件入口');
  const addTriggerBtn = panelRoot.querySelector('button[data-action="add-step"][data-block-id="trigger_event_entry"]');
  assert.ok(addTriggerBtn, 'trigger_event_entry must appear in Action Block Builder');
  addTriggerBtn.click();

  assert.equal(panelRoot.querySelectorAll('.CE-yanling-step-card').length, 4);
  const eventSearchInput = panelRoot.querySelector('input[data-role="event-entry-search"]');
  assert.ok(eventSearchInput, 'trigger_event_entry step must render inline Story Event Launcher search picker');
  eventSearchInput.setInput(poolPinEntry.eventId);
  const pickBtn = panelRoot.querySelector(`button[data-action="pick-event-entry"][data-event-id="${poolPinEntry.eventId}"]`);
  assert.ok(pickBtn, 'inline catalog picker must find real pool-pin event entry');
  pickBtn.click();

  // Preview badge updates to 触发场景 automatically!
  assert.equal(panelRoot.querySelector('.CE-yanling-summary-preview [data-badge="scene-jump"]')?.textContent, '触发场景');

  // Rename and save customized combo!
  panelRoot.querySelector('input[data-field="name"]').setInput('整备并联动池内点播');
  panelRoot.querySelector('button[data-action="save-builder"]').click();

  const savedCombo = Store.list({ kind: 'action' }).find(i => i.name === '整备并联动池内点播');
  assert.ok(savedCombo);
  assert.equal(savedCombo.steps.length, 4);
  assert.equal(savedCombo.steps[3].blockId, 'trigger_event_entry');
  assert.equal(savedCombo.steps[3].params.eventId, poolPinEntry.eventId);

  // Execute the customized combo directly from My Yanling card -> runs all 3 pre-steps + Story Event Launcher pool-pin!
  host.V.pain = 95;
  const comboCard = panelRoot.querySelector(`.CE-yanling-card[data-yanling-id="${savedCombo.id}"]`);
  assert.ok(comboCard);
  assert.equal(comboCard.querySelector('[data-badge="scene-jump"]')?.textContent, '触发场景');
  comboCard.querySelector('button[data-action="execute"]').click();
  assert.equal(host.V.pain, 0);
  assert.equal(runnerCalls.length, 1);
  assert.equal(runnerCalls[0].recipe.eventId, poolPinEntry.eventId);

  // Clean up test domain registration
  Presets.resetToStarters();

  // 5. Verify CSS scoping & pre-e2e static gates pass with zero issues
  const preE2e = require('../tools/pre-e2e-checks.js');
  assert.deepEqual(preE2e.auditCssStaticGates(ROOT), []);
  assert.deepEqual(preE2e.auditManifestDiskConsistency(ROOT), []);
  assert.deepEqual(preE2e.auditScriptMacroInterpolation(ROOT), []);
});

test('Slice 6: Edge cases — play_scene_passage poolPin via CEStoryPoolPin, cloning guard preset to condition builder, Preset Library scene-jump confirm flow, and unmounted launcher picker fallback', () => {
  const { document: doc } = createStrictDom();
  const storage = createStorage();
  const poolPinCalls = [];

  const host = createFakeHost({
    document: doc,
    localStorage: storage,
    V: {
      passage: 'Lake Shore',
      oxygen: 200,
      oxygenmax: 1200,
      pain: 40,
      combat: 1,
    },
    passages: ['Lake Shore', 'Lake Ruin Box'],
  });

  host.runScript('scripts/CE_YanlingSchema.js');
  host.runScript('scripts/CE_YanlingRegistry.js');
  host.runScript('scripts/CE_YanlingRuntime.js');
  host.runScript('scripts/CE_YanlingStore.js');
  host.runScript('scripts/CE_YanlingPresets.js');
  host.runScript('scripts/CE_YanlingUI.js');

  // Mount CEStoryPoolPin (without CEStoryRecipeRunner) to verify play_scene_passage poolPin delegation
  host.setup.CEStoryPoolPin = {
    createHandler() {
      return {
        execute({ recipe }) {
          poolPinCalls.push(recipe);
          host.V.passage = recipe.trigger.poolPassage || 'Lake Ruin Box';
          return { ok: true, targetPassage: host.V.passage };
        },
      };
    },
  };

  const UI = host.setup.CEYanlingUI;
  const Store = host.setup.CEYanlingStore;
  const Runtime = host.setup.CEYanlingRuntime;

  const panelRoot = doc.createElement('div');
  panelRoot.id = 'CE-yanling-panel-root';
  doc.body.appendChild(panelRoot);
  UI.renderMainPanel(panelRoot, host.context);

  // Switch to Presets view and execute scene-jump preset during combat -> inline confirm -> confirm executes poolPin!
  panelRoot.querySelector('button[data-view="presets"]').click();
  const runJumpBtn = panelRoot.querySelector('button[data-action="preset-execute"][data-preset-id="starter_d05_lake_ruin_gold_chastity_box"]');
  assert.ok(runJumpBtn);
  runJumpBtn.click();

  assert.ok(panelRoot.querySelector('[data-role="scene-jump-confirm"]'), 'Preset Library scene-jump must trigger inline confirm in combat');
  assert.equal(poolPinCalls.length, 0);
  panelRoot.querySelector('button[data-action="confirm-scene-jump"]').click();

  assert.equal(poolPinCalls.length, 1);
  assert.equal(poolPinCalls[0].trigger.kind, 'pool-pin');
  assert.equal(poolPinCalls[0].trigger.pinId, 'gold chastity belt');
  assert.equal(host.V.location, 'lake_ruin');
  assert.equal(host.V.skulduggerysuccess, 1);
  assert.equal(host.V.passage, 'Lake Ruin Box');
  assert.equal(Runtime.canUndo(), false);
  assert.ok(panelRoot.querySelector('.CE-yanling-feedback').textContent.includes('无法') || panelRoot.querySelector('.CE-yanling-feedback').textContent.includes('不可'));

  // Clone a Guard preset from Preset Library -> switches to 我的言灵 and opens Auto-Guard Condition Builder with conditions & steps!
  const cloneGuardBtn = panelRoot.querySelector('button[data-action="preset-clone"][data-preset-id="starter_d01_guard_pain_wet_rescue"]');
  assert.ok(cloneGuardBtn);
  cloneGuardBtn.click();
  assert.equal(panelRoot.querySelectorAll('.CE-yanling-guard-cond-row').length, 2, 'cloned guard must expand both conditions in Guard builder');
  assert.equal(panelRoot.querySelectorAll('.CE-yanling-guard-builder .CE-yanling-step-card').length, 2, 'cloned guard must expand both action steps');
  panelRoot.querySelector('button[data-action="cancel-guard-builder"]').click();

  // Open Action builder while Story Event Launcher is NOT mounted -> trigger_event_entry renders graceful fallback hint & manual input
  panelRoot.querySelector('button[data-action="new-action"]').click();
  panelRoot.querySelector('input[data-role="block-search"]').setInput('事件入口');
  panelRoot.querySelector('button[data-action="add-step"][data-block-id="trigger_event_entry"]').click();
  const hint = panelRoot.querySelector('.CE-yanling-event-picker-hint');
  assert.ok(hint && hint.textContent.includes('未挂载'), 'must show graceful fallback hint when Story Event Launcher is absent');
  const manualInput = panelRoot.querySelector('input[data-param-key="eventId"]');
  assert.ok(manualInput, 'manual eventId input must still be editable when launcher is absent');
  assert.ok(Store.list({ kind: 'guard' }).length >= 1);
});
