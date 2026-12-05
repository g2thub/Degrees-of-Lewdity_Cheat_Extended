const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.id = '';
    this.className = '';
    this.textContent = '';
    this.type = '';
    this.disabled = false;
    this.onclick = null;
    this.style = {};
    this.children = [];
    this.parentNode = null;
    this.attributes = {};
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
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

  remove() {
    if (this.parentNode) this.parentNode.removeChild(this);
  }

  set innerHTML(value) {
    assert.equal(value, '');
    for (const child of this.children) child.parentNode = null;
    this.children = [];
  }
}

function findAll(node, predicate) {
  if (!node) return [];
  const matches = predicate(node) ? [node] : [];
  for (const child of node.children || []) {
    matches.push(...findAll(child, predicate));
  }
  return matches;
}

function hasClass(node, cls) {
  return String(node?.className || '').split(/\s+/).includes(cls);
}

function createMockHost(overrides = {}) {
  const passages = new Set(overrides.passages || ['Bedroom', 'Forest Shop', 'Gwylan Chastity Removal']);
  const played = [];
  const listeners = new Map();
  const timeCalls = [];
  const warnings = [];
  const storageMap = new Map(Object.entries(overrides.localStorageEntries || {}));

  const body = new FakeElement('body');
  const document = {
    body,
    createElement: tag => new FakeElement(tag),
    getElementById: id => findAll(body, node => node.id === id)[0] || null,
  };

  const variables = structuredClone(overrides.V || {
    passage: 'Bedroom',
    location: 'home',
    weather: 'clear',
    outside: 0,
    timeStamp: 36000,
    money: 500,
    trauma: 10,
    player: { virginity: { vaginal: true, penile: true }, penisExist: false, vaginaExist: true },
    worn: {
      upper: { name: 't-shirt', integrity: 100 },
      genitals: { name: 'naked', type: ['naked'] },
    },
    wardrobe: {
      upper: [{ name: 'school shirt', integrity: 200 }],
      genitals: [],
    },
    NPCList: [{ name: 'Robin', trust: 20 }],
    C: { npc: { Robin: { love: 15, init: 1 }, Whitney: { dom: 10, init: 1 } } },
    feats: {
      locked: false,
      currentSave: { ExistingFeat: new Date('2026-01-01T00:00:00Z') },
      allSaves: { points: 1, ExistingFeat: new Date('2026-01-01T00:00:00Z') },
    },
  });
  const temporary = structuredClone(overrides.T || { initialTemp: 'keep-me' });
  const state = {
    active: { title: variables.passage || 'Bedroom' },
    get passage() { return state.active.title; },
    variables,
    temporary,
  };

  const timeState = { hour: 10, minute: 0 };
  const Time = {
    get hour() { return timeState.hour; },
    get minute() { return timeState.minute; },
    set(ts = variables.timeStamp) {
      variables.timeStamp = ts;
      timeState.hour = Math.floor(ts / 3600) % 24;
      timeState.minute = Math.floor((ts % 3600) / 60);
      timeCalls.push(ts);
    },
    setTime(hour, minute) {
      Time.set((hour * 3600) + ((minute || 0) * 60));
    },
  };
  Time.set(variables.timeStamp);
  timeCalls.length = 0;

  const jQuery = target => ({
    off(event, handler) {
      if (!handler) {
        for (const key of [...listeners.keys()]) {
          if (key === event || key.startsWith(event + '.')) listeners.delete(key);
        }
      } else {
        const list = listeners.get(event) || [];
        const filtered = list.filter(item => item !== handler);
        if (filtered.length) listeners.set(event, filtered);
        else listeners.delete(event);
      }
      return this;
    },
    on(event, handler) {
      const list = listeners.get(event) || [];
      list.push(handler);
      listeners.set(event, list);
      return this;
    },
  });

  const emit = (event, payload) => {
    for (const [key, handlers] of [...listeners.entries()]) {
      if (key === event || key.startsWith(event + '.')) {
        for (const handler of [...handlers]) handler(payload);
      }
    }
  };

  const Story = {
    has: title => passages.has(title),
    get: title => (passages.has(title) ? { title, text: '' } : undefined),
  };

  const Engine = {
    play(title) {
      played.push(title);
      if (typeof overrides.onPlay === 'function') {
        const res = overrides.onPlay(title, host);
        if (res === false) return false;
      }
      state.active.title = title;
      // Simulate SugarCube clearing State.temporary before :passageinit
      for (const key of Object.keys(state.temporary)) delete state.temporary[key];
      emit(':passageinit', { passage: { title } });
      emit(':passagestart', { passage: { title } });
      emit(':passagedisplay', { passage: { title } });
      return undefined;
    },
  };

  const host = {
    StartConfig: { version: overrides.gameVersion || '0.5.13.8' },
    setup: {},
    document,
    jQuery,
    SugarCube: { Story, Engine, State: state },
    Story,
    Engine,
    State: state,
    Time,
    localStorage: {
      getItem: key => (storageMap.has(key) ? storageMap.get(key) : null),
      setItem: (key, val) => storageMap.set(key, String(val)),
      removeItem: key => storageMap.delete(key),
    },
    onSaveWarning: info => warnings.push(info),
    confirm: overrides.confirm,
    played,
    timeCalls,
    warnings,
    storageMap,
    listeners,
    emit,
    passages,
  };
  Object.defineProperty(host, 'V', { get: () => state.variables, enumerable: true });
  Object.defineProperty(host, 'T', { get: () => state.temporary, enumerable: true });
  return host;
}

test('Slice 1: CEStorySandbox and CEStoryRecipeRunner mount via :storyready, register in boot.json in order, and isolate + restore passage sandbox state', () => {
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const runtime = require('../scripts/CE_StoryRuntime.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
  const boot = JSON.parse(fs.readFileSync(path.join(ROOT, 'boot.json'), 'utf8'));

  const idxSchema = boot.scriptFileList.indexOf('scripts/CE_StoryRecipeSchema.js');
  const idxRuntime = boot.scriptFileList.indexOf('scripts/CE_StoryRuntime.js');
  const idxSandbox = boot.scriptFileList.indexOf('scripts/CE_StorySandbox.js');
  const idxRunner = boot.scriptFileList.indexOf('scripts/CE_StoryRecipeRunner.js');
  const idxTab = boot.scriptFileList.indexOf('scripts/CE_StoryEventsTab.js');
  assert.notEqual(idxSandbox, -1);
  assert.notEqual(idxRunner, -1);
  assert.ok(idxSchema < idxSandbox && idxRuntime < idxSandbox);
  assert.ok(idxSandbox < idxRunner && idxRunner < idxTab);

  // Verify :storyready retry mounting when host.setup is initially absent
  const host = createMockHost();
  delete host.setup;
  assert.equal(sandboxMod.register(host), false);
  assert.equal(runnerMod.register(host), false);

  host.setup = {
    CEStoryRecipeSchema: schema,
    CEStoryVersionPolicy: policy,
    CEStoryRuntime: runtime.createRuntime(runtime.browserEnvironment(host)),
  };
  host.emit(':storyready');
  assert.ok(host.setup.CEStorySandbox);
  assert.ok(host.setup.CEStoryRecipeRunner);
  assert.equal(host.setup.CEStorySandbox.isActive(), false);

  const originalVariables = sandboxMod.cloneValue(host.State.variables);
  const originalTemporary = sandboxMod.cloneValue(host.State.temporary);
  const originalTitle = host.State.active.title;

  const recipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:forest-shop:gwylan-chastity',
    title: 'Gwylan Chastity Removal',
    titleZhCN: 'Gwylan 摘除贞操带',
    interactionForm: 'named-npc',
    groupId: 'npc:gwylan',
    tags: ['chastity'],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Gwylan Chastity Removal' },
    setup: {
      location: 'forest_shop',
      weather: 'rain',
      time: { hour: 21, minute: 30 },
      variables: {
        'C.npc.Gwylan.love': 40,
        'gwylanSeen': ['request_gold_accessories'],
      },
      temporary: {
        sandboxTempFlag: 99,
      },
    },
    allowCommit: true,
  };

  const launchResult = host.setup.CEStoryRecipeRunner.launch(recipe);
  assert.equal(launchResult.ok, true);
  assert.equal(launchResult.mode, 'sandbox');
  assert.equal(host.setup.CEStorySandbox.isActive(), true);
  assert.deepEqual(host.played, ['Gwylan Chastity Removal']);
  assert.equal(host.State.active.title, 'Gwylan Chastity Removal');

  // Setup applied inside sandbox, host $frozenValues / $replayScene untouched
  assert.equal(host.V.location, 'forest_shop');
  assert.equal(host.V.weather, 'rain');
  assert.equal(host.Time.hour, 21);
  assert.equal(host.Time.minute, 30);
  assert.equal(host.V.C.npc.Gwylan.love, 40);
  assert.deepEqual(host.V.gwylanSeen, ['request_gold_accessories']);
  assert.equal(host.T.sandboxTempFlag, 99);
  assert.equal(host.V.frozenValues, undefined);
  assert.equal(host.V.statFreeze, undefined);
  assert.equal(host.V.replayScene, undefined);

  // Persistent collapsible top control bar mounted
  const bar = host.document.getElementById('CE-story-sandbox-bar');
  assert.ok(bar, 'sandbox control bar must be mounted');
  const barTexts = findAll(bar, () => true).map(n => n.textContent).join(' ');
  assert.match(barTexts, /沙盒试玩中 · 退出并还原原档/);
  assert.match(barTexts, /Gwylan 摘除贞操带/);

  const toggleBtn = findAll(bar, n => hasClass(n, 'CE-story-sandbox-toggle'))[0];
  assert.ok(toggleBtn);
  toggleBtn.onclick();
  assert.equal(host.setup.CEStorySandbox.getState().collapsed, true);
  toggleBtn.onclick();
  assert.equal(host.setup.CEStorySandbox.getState().collapsed, false);

  // Heavy state mutations during sandbox play
  host.V.money = 999999;
  host.V.trauma = 800;
  host.V.outside = 1;
  host.V.player.virginity.vaginal = false;
  host.V.worn.genitals = { name: 'gold chastity belt', type: ['chastity', 'hidden'], cursed: 1 };
  host.V.worn.upper = { name: 'torn rag', integrity: 5 };
  host.V.wardrobe.upper.push({ name: 'extra dress', integrity: 100 });
  host.V.NPCList[0].trust = -50;
  host.V.NPCList.push({ name: 'Whitney', anger: 100 });
  host.V.C.npc.Whitney.dom = 99;
  host.V.newAddedFlag = { deep: true };
  delete host.V.C.npc.Robin;
  host.Time.setTime(3, 15);
  host.T.dirtyTemp = 'should-vanish';

  // Exit via persistent control bar button
  const exitBtn = findAll(bar, n => hasClass(n, 'CE-story-sandbox-exit'))[0];
  assert.ok(exitBtn);
  exitBtn.onclick();

  assert.equal(host.setup.CEStorySandbox.isActive(), false);
  assert.equal(host.document.getElementById('CE-story-sandbox-bar'), null);
  assert.equal(host.State.active.title, originalTitle);
  assert.equal(host.played.at(-1), 'Bedroom');
  assert.deepEqual(host.State.variables, originalVariables);
  assert.deepEqual(host.State.temporary, originalTemporary);
  assert.equal(host.Time.hour, 10);
  assert.equal(host.Time.minute, 0);
  assert.ok(host.timeCalls.includes(originalVariables.timeStamp));
});

test('Slice 2: nested host $frozenValues overwrite/delete inside sandbox and pre-entry launch failure both restore exact pre-sandbox state', () => {
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  // Case A: pre-sandbox has NO frozenValues; inner nightmare creates, mutates, then deletes frozenValues
  const hostA = createMockHost({ passages: ['Bedroom', 'Nightmare Passage'] });
  hostA.setup = {
    CEStoryRecipeSchema: schema,
    CEStoryVersionPolicy: policy,
  };
  const sandboxA = sandboxMod.createSandbox(hostA);
  const runnerA = runnerMod.createRunner(hostA, { sandbox: sandboxA });
  const beforeA = sandboxMod.cloneValue(hostA.V);

  const nightmareRecipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:nightmare:sydney',
    title: 'Sydney Nightmare',
    titleZhCN: 'Sydney 噩梦',
    interactionForm: 'physiology-supernatural',
    groupId: 'state:nightmares',
    tags: ['nightmare'],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R2',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Nightmare Passage' },
    setup: { variables: { nightmares: 1 } },
    allowCommit: false,
  };

  assert.equal(runnerA.launch(nightmareRecipe).ok, true);
  // Attempting a second nested sandbox.begin must fail-closed without overwriting original snapshot
  assert.equal(sandboxA.begin(nightmareRecipe).reason, 'sandbox-already-active');

  // Simulate DoL <<freezePlayerStats>> creating $frozenValues inside sandbox, then overwriting & clearing
  hostA.V.frozenValues = { money: 1, sydneyNightmareDoor: 1, nested: { stage: 9 } };
  hostA.V.statFreeze = true;
  hostA.V.trauma = 999;
  hostA.V.frozenValues.sydneyNightmareDoor = 2;
  delete hostA.V.frozenValues;
  delete hostA.V.statFreeze;

  const exitA = sandboxA.exit();
  assert.equal(exitA.ok, true);
  assert.equal(Object.prototype.hasOwnProperty.call(hostA.V, 'frozenValues'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(hostA.V, 'statFreeze'), false);
  assert.deepEqual(hostA.V, beforeA);

  // Case B: pre-sandbox ALREADY has $frozenValues and $statFreeze; inner Hopeless Cycle overwrites & deletes them
  const hostB = createMockHost({
    passages: ['Museum', 'Hopeless Cycle'],
    V: {
      passage: 'Museum',
      money: 250,
      trauma: 30,
      statFreeze: true,
      frozenValues: { preExistingFreeze: { money: 42 }, sydneyNightmareSyd: true },
      hcChallenge: 'none',
    },
  });
  hostB.setup = { CEStoryRecipeSchema: schema, CEStoryVersionPolicy: policy };
  const sandboxB = sandboxMod.createSandbox(hostB);
  const runnerB = runnerMod.createRunner(hostB, { sandbox: sandboxB });
  const beforeB = sandboxMod.cloneValue(hostB.V);

  const cycleRecipe = {
    ...nightmareRecipe,
    eventId: 'dol-0.5.13.8:museum:hopeless-cycle',
    title: 'Hopeless Cycle',
    trigger: { kind: 'passage', passage: 'Hopeless Cycle' },
    setup: { variables: { hcChallenge: 'active' } },
  };
  assert.equal(runnerB.launch(cycleRecipe).ok, true);
  // CE sandbox must NOT touch pre-existing $frozenValues when entering
  assert.deepEqual(hostB.V.frozenValues, beforeB.frozenValues);
  // Simulate host scene clobbering and deleting $frozenValues
  hostB.V.frozenValues = { overwrittenByHost: true };
  hostB.V.money = 0;
  delete hostB.V.frozenValues;
  delete hostB.V.statFreeze;

  assert.equal(sandboxB.exit().ok, true);
  assert.deepEqual(hostB.V.frozenValues, beforeB.frozenValues);
  assert.equal(hostB.V.statFreeze, true);
  assert.deepEqual(hostB.V, beforeB);

  // Case C: Engine.play throws or returns false in sandbox -> automatic sandbox rollback without navigation
  for (const failureMode of ['throw', 'reject']) {
    const hostC = createMockHost({
      passages: ['Bedroom', 'Broken Passage'],
      onPlay: title => {
        if (title !== 'Broken Passage') return undefined;
        if (failureMode === 'throw') throw new Error('boom during play');
        return false;
      },
    });
    hostC.setup = { CEStoryRecipeSchema: schema, CEStoryVersionPolicy: policy };
    const sandboxC = sandboxMod.createSandbox(hostC);
    const runnerC = runnerMod.createRunner(hostC, { sandbox: sandboxC });
    const beforeVars = sandboxMod.cloneValue(hostC.V);
    const beforeTemps = sandboxMod.cloneValue(hostC.T);

    const failRes = runnerC.launch({
      ...nightmareRecipe,
      trigger: { kind: 'passage', passage: 'Broken Passage' },
      setup: { location: 'forest', variables: { money: 1 }, temporary: { tempDirty: true } },
    });
    assert.equal(failRes.ok, false);
    assert.equal(failRes.reason, 'launch-failed');
    assert.equal(failRes.rolledBack, true);
    assert.equal(sandboxC.isActive(), false);
    assert.equal(hostC.document.getElementById('CE-story-sandbox-bar'), null);
    assert.deepEqual(hostC.V, beforeVars);
    assert.deepEqual(hostC.T, beforeTemps);
    assert.deepEqual(hostC.played, ['Broken Passage']);
  }
});

test('Slice 3: sandbox suppresses feats even with $CE_featBypass enabled, avoids $replayScene hijacking, and warns on save attempts', () => {
  const vm = require('node:vm');
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
  const featBypassSource = fs.readFileSync(path.join(ROOT, 'scripts/CE_featBypass.js'), 'utf8');

  const existingDate = new Date('2026-01-01T00:00:00Z');
  const initialDolFeats = JSON.stringify({ ExistingFeat: existingDate.toISOString(), points: 1 });
  const host = createMockHost({
    passages: ['Bedroom', 'Scene Start', 'Scene Step 2'],
    localStorageEntries: { dolFeats: initialDolFeats },
    V: {
      passage: 'Bedroom',
      CE_featBypass: true,
      cheatsEnabled: true,
      debug: false,
      statFreeze: false,
      gamemode: 'normal',
      settings: { allureModifier: 1 },
      feats: {
        locked: true,
        currentSave: { ExistingFeat: existingDate },
        allSaves: { points: 1, ExistingFeat: existingDate },
      },
    },
  });

  const displayedFeats = [];
  const saveListeners = [];
  const rawSavedSlots = [];

  // Realistic DoL earnFeat macro wrapped by real CE_featBypass.js
  const earnFeatMacro = {
    name: 'earnFeat',
    handler() {
      const featName = this.args[0];
      if (!featName || host.V.feats.locked || host.V.cheatsEnabled === true || host.V.debug || host.V.statFreeze) return;
      host.V.feats.currentSave[featName] = new Date('2026-05-01T00:00:00Z');
      displayedFeats.push(featName);
    },
  };
  const Macro = {
    get: name => (name === 'earnFeat' ? earnFeatMacro : null),
  };

  // Run real CE_featBypass.js in VM context against host's Macro & V
  vm.runInNewContext(featBypassSource, {
    Macro,
    get V() { return host.V; },
    console: { log() {} },
    setup: host.setup,
    window: host,
    globalThis: host,
  });

  host.Macro = Macro;
  host.SugarCube.Macro = Macro;
  host.earnHourlyFeats = () => {
    earnFeatMacro.handler.call({ args: ['HourlyFeat'] });
    return true;
  };
  host.updateFeats = () => {
    const next = { ...host.V.feats.allSaves, ...host.V.feats.currentSave };
    host.V.feats.allSaves = next;
    host.localStorage.setItem('dolFeats', JSON.stringify(next));
  };
  host.displayFeat = name => displayedFeats.push(name);
  host.Save = {
    onSave: { add: fn => saveListeners.push(fn) },
  };
  host.SugarCube.Save = host.Save;
  host.Config = { saves: {} };
  host.SugarCube.Config = host.Config;
  host.idb = {
    saveState: slot => { rawSavedSlots.push(slot); },
  };

  // Simulate DoL sugarcubeConfig.js:822 V.replayScene navigation redirect guard
  const baseOnPlay = host.Engine.play;
  host.Engine.play = title => {
    if (host.V.replayScene && title !== host.V.replayScene.startPassage && !(host.V.replayScene.passages || []).includes(title)) {
      return baseOnPlay('Scene Viewer End');
    }
    return baseOnPlay(title);
  };
  host.SugarCube.Engine = host.Engine;

  host.setup = {
    CEStoryRecipeSchema: schema,
    CEStoryVersionPolicy: policy,
  };
  const sandbox = sandboxMod.createSandbox(host);
  host.setup.CEStorySandbox = sandbox;
  const runner = runnerMod.createRunner(host, { sandbox });

  const recipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:fishing:nice-bass',
    title: 'Nice Bass Catch',
    titleZhCN: '钓到大鲈鱼',
    interactionForm: 'occupation-activity',
    groupId: 'fishing:pier',
    tags: ['fishing'],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Scene Start' },
    setup: {},
    allowCommit: true,
  };

  assert.equal(runner.launch(recipe).ok, true);
  // Must NOT set V.replayScene, so multi-passage exploration inside sandbox is never hijacked to "Scene Viewer End"
  assert.equal(host.V.replayScene, undefined);
  host.Engine.play('Scene Step 2');
  assert.equal(host.State.active.title, 'Scene Step 2');
  assert.notEqual(host.State.active.title, 'Scene Viewer End');

  // Trigger feats via macro (with CE_featBypass=true), hourly feats, updateFeats, and displayFeat
  earnFeatMacro.handler.call({ args: ['Nice Bass'] });
  assert.equal(host.earnHourlyFeats(), false);
  host.updateFeats();
  host.displayFeat('PopupFeat');

  assert.equal(Object.hasOwn(host.V.feats.currentSave, 'Nice Bass'), false);
  assert.equal(Object.hasOwn(host.V.feats.currentSave, 'HourlyFeat'), false);
  assert.equal(Object.hasOwn(host.V.feats.allSaves, 'Nice Bass'), false);
  assert.deepEqual(displayedFeats, []);
  assert.equal(host.localStorage.getItem('dolFeats'), initialDolFeats);
  assert.ok(sandbox.getState().featSuppressCount >= 4);

  // Also verify reversed-order evaluation of CE_featBypass.js while sandbox is active still suppresses feats
  const unpatchedMacro = {
    name: 'earnFeat',
    handler() {
      host.V.feats.currentSave[this.args[0]] = new Date('2026-05-01T00:00:00Z');
      displayedFeats.push(this.args[0]);
    },
  };
  vm.runInNewContext(featBypassSource, {
    Macro: { get: name => (name === 'earnFeat' ? unpatchedMacro : null) },
    get V() { return host.V; },
    console: { log() {} },
    setup: host.setup,
    window: host,
    globalThis: host,
  });
  unpatchedMacro.handler.call({ args: ['ReversedOrderFeat'] });
  assert.equal(Object.hasOwn(host.V.feats.currentSave, 'ReversedOrderFeat'), false);
  assert.deepEqual(displayedFeats, []);

  // Even if rogue script directly writes dolFeats or V.feats.currentSave, exit() restores exact original feats & dolFeats
  host.localStorage.setItem('dolFeats', JSON.stringify({ RogueFeat: 'mutated' }));
  host.V.feats.currentSave.RogueFeat = new Date();

  // Save attempts in sandbox trigger clear warning via validateSaveAttempt, Save.onSave, Config.saves.onSave, and idb.saveState
  const manualGuard = sandbox.validateSaveAttempt({ source: 'manual' });
  assert.equal(manualGuard.ok, false);
  assert.equal(manualGuard.warned, true);
  assert.equal(manualGuard.inSandbox, true);
  assert.match(manualGuard.warning, /沙盒试玩/);

  for (const listener of saveListeners) listener({}, { type: 'slot' });
  host.Config.saves.onSave({}, { type: 'slot' });
  host.idb.saveState(2);

  assert.equal(host.warnings.length, 4);
  assert.deepEqual(rawSavedSlots, [2]);
  const bar = host.document.getElementById('CE-story-sandbox-bar');
  assert.ok(findAll(bar, n => hasClass(n, 'CE-story-sandbox-save-warning')).length > 0);

  // Exit sandbox -> original feats & dolFeats restored; feat earning and save validation return to normal
  assert.equal(sandbox.exit().ok, true);
  assert.equal(Object.hasOwn(host.V.feats.currentSave, 'RogueFeat'), false);
  assert.equal(host.localStorage.getItem('dolFeats'), initialDolFeats);
  assert.equal(host.V.feats.locked, true);

  const postExitSave = sandbox.validateSaveAttempt({ source: 'manual' });
  assert.equal(postExitSave.ok, true);
  assert.equal(postExitSave.warned, false);
  assert.equal(postExitSave.inSandbox, false);

  // With CE_featBypass=true after exiting sandbox, earnFeat works normally again
  earnFeatMacro.handler.call({ args: ['AfterExitFeat'] });
  assert.ok(host.V.feats.currentSave.AfterExitFeat instanceof Date);
  assert.deepEqual(displayedFeats, ['AfterExitFeat']);
});

test('Slice 4: allowCommit defaults disabled, rejects high-risk or non-committable recipes, and requires explicit user confirmation when enabled', () => {
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  // Case A: Direct sandbox.begin() with no allowCommit defaults to false (strictly disabled)
  const hostDefault = createMockHost({ passages: ['Bedroom', 'Mystery Room'] });
  const sandboxDefault = sandboxMod.createSandbox(hostDefault);
  assert.equal(sandboxDefault.begin({ eventId: 'test:no-flag', title: 'No Flag' }).ok, true);
  assert.equal(sandboxDefault.getState().allowCommit, false);
  const barDefault = hostDefault.document.getElementById('CE-story-sandbox-bar');
  const commitBtnDefault = findAll(barDefault, n => hasClass(n, 'CE-story-sandbox-commit'))[0];
  assert.equal(commitBtnDefault.disabled, true);
  assert.equal(sandboxDefault.commit({ confirmed: true }).reason, 'commit-not-allowed');
  assert.equal(sandboxDefault.isActive(), true);
  sandboxDefault.exit({ navigate: false });

  // Case B: High-risk R3 / captivity-ending recipe normalized via Schema v2 has allowCommit: false & cannot commit
  const hostR3 = createMockHost({ passages: ['Bedroom', 'Asylum Ending'] });
  hostR3.setup = { CEStoryRecipeSchema: schema, CEStoryVersionPolicy: policy };
  const sandboxR3 = sandboxMod.createSandbox(hostR3);
  const runnerR3 = runnerMod.createRunner(hostR3, { sandbox: sandboxR3 });
  const r3Before = sandboxMod.cloneValue(hostR3.V);
  const r3Recipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:ending:asylum',
    title: 'Asylum Bad Ending',
    titleZhCN: '疯人院坏结局',
    interactionForm: 'captivity-ending',
    groupId: 'ending:asylum',
    tags: ['ending'],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R3',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Asylum Ending' },
    setup: { variables: { asylumstate: 'permanent' } },
  };
  assert.equal(runnerR3.launch(r3Recipe).ok, true);
  assert.equal(sandboxR3.getState().allowCommit, false);
  const barR3 = hostR3.document.getElementById('CE-story-sandbox-bar');
  const commitBtnR3 = findAll(barR3, n => hasClass(n, 'CE-story-sandbox-commit'))[0];
  assert.equal(commitBtnR3.disabled, true);
  assert.equal(sandboxR3.commit({ confirmed: true }).reason, 'commit-not-allowed');
  assert.equal(sandboxR3.isActive(), true);
  assert.equal(sandboxR3.exit().ok, true);
  assert.deepEqual(hostR3.V, r3Before);

  // Case C: Recipe with allowCommit: true enables button, still rejects without confirmation, and commits only when confirmed
  let confirmAnswer = false;
  const confirmMessages = [];
  const hostCommit = createMockHost({
    passages: ['Bedroom', 'Salon Makeover'],
    confirm: msg => {
      confirmMessages.push(msg);
      return confirmAnswer;
    },
  });
  hostCommit.setup = { CEStoryRecipeSchema: schema, CEStoryVersionPolicy: policy };
  const sandboxCommit = sandboxMod.createSandbox(hostCommit);
  const runnerCommit = runnerMod.createRunner(hostCommit, { sandbox: sandboxCommit });

  const committableRecipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:salon:hairstyle',
    title: 'Salon Styling',
    titleZhCN: '沙龙造型体验',
    interactionForm: 'occupation-activity',
    groupId: 'loc:salon',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Salon Makeover' },
    setup: { variables: { money: 777 } },
    allowCommit: true,
  };
  assert.equal(runnerCommit.launch(committableRecipe).ok, true);
  assert.equal(sandboxCommit.getState().allowCommit, true);
  hostCommit.V.hairstyle = 'twin-tails';

  const barCommit = hostCommit.document.getElementById('CE-story-sandbox-bar');
  const commitBtn = findAll(barCommit, n => hasClass(n, 'CE-story-sandbox-commit'))[0];
  assert.equal(commitBtn.disabled, false);

  // Non-boolean / declined confirmation keeps sandbox active
  confirmAnswer = 'yes';
  assert.equal(sandboxCommit.commit().reason, 'commit-confirmation-required');
  assert.equal(sandboxCommit.isActive(), true);

  confirmAnswer = false;
  commitBtn.onclick();
  assert.equal(sandboxCommit.isActive(), true);

  // Confirmed commit preserves changes, closes sandbox, unmounts bar
  confirmAnswer = true;
  commitBtn.onclick();
  assert.equal(confirmMessages.length, 3);
  assert.equal(sandboxCommit.isActive(), false);
  assert.equal(hostCommit.document.getElementById('CE-story-sandbox-bar'), null);
  assert.equal(hostCommit.V.money, 777);
  assert.equal(hostCommit.V.hairstyle, 'twin-tails');
  assert.equal(hostCommit.State.active.title, 'Salon Makeover');
  // Exit after commit is a no-op because snapshot was discarded
  assert.equal(sandboxCommit.exit().reason, 'sandbox-not-active');
});

test('Slice 5: live launch enforces R2/R3 confirmation, rolls back setup on failure, and exposes clean extension hooks', () => {
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const runtimeMod = require('../scripts/CE_StoryRuntime.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  // Case A: R2/R3 in live mode requires explicit confirmation (boolean true)
  for (const riskLevel of ['R2', 'R3']) {
    let confirmPrompt = null;
    let confirmResult = false;
    const host = createMockHost({
      passages: ['Bedroom', 'High Risk Passage'],
      confirm: msg => {
        confirmPrompt = msg;
        return confirmResult;
      },
    });
    host.setup = { CEStoryRecipeSchema: schema, CEStoryVersionPolicy: policy };
    const sandbox = sandboxMod.createSandbox(host);
    const runner = runnerMod.createRunner(host, { sandbox });
    const before = sandboxMod.cloneValue(host.V);

    const recipe = {
      schemaVersion: 2,
      eventId: `dol-0.5.13.8:risk:${riskLevel.toLowerCase()}`,
      title: 'High Risk Event',
      titleZhCN: '高风险事件',
      interactionForm: 'storyline',
      groupId: 'story:risk',
      tags: [],
      playabilityTier: 'L1',
      defaultMode: 'live',
      riskLevel,
      gameVersion: '0.5.13.8',
      trigger: { kind: 'passage', passage: 'High Risk Passage' },
      setup: { location: 'alley', variables: { 'kylar.love': 80 }, temporary: { liveTemp: 1 } },
      allowCommit: riskLevel !== 'R3',
    };

    // Declined confirmation -> rejected with zero mutations and zero navigation
    confirmResult = false;
    const declined = runner.launch(recipe, { mode: 'live' });
    assert.equal(declined.ok, false);
    assert.equal(declined.reason, 'confirmation-required');
    assert.equal(declined.riskLevel, riskLevel);
    assert.match(confirmPrompt, new RegExp(riskLevel));
    assert.deepEqual(host.played, []);
    assert.deepEqual(host.V, before);
    assert.equal(sandbox.isActive(), false);

    // Non-boolean truthy confirmation -> rejected
    confirmResult = 'ok';
    assert.equal(runner.launch(recipe, { mode: 'live' }).reason, 'confirmation-required');
    assert.deepEqual(host.played, []);

    // Confirmed live launch -> mutates live V/T directly without activating sandbox
    confirmResult = true;
    const okResult = runner.launch(recipe, { mode: 'live' });
    assert.equal(okResult.ok, true);
    assert.equal(okResult.mode, 'live');
    assert.equal(sandbox.isActive(), false);
    assert.equal(host.State.active.title, 'High Risk Passage');
    assert.equal(host.V.location, 'alley');
    assert.equal(host.V.kylar.love, 80);
    assert.equal(host.T.liveTemp, 1);
  }

  // Case B: live launch failure (throw, navigation rejection, preLaunch rejection, or verify=false) rolls back all setup writes
  for (const modeFailure of ['play-throw', 'play-reject', 'prelaunch-reject', 'verify-false']) {
    const host = createMockHost({
      passages: ['Bedroom', 'Fail Live'],
      onPlay: title => {
        if (title !== 'Fail Live') return undefined;
        if (modeFailure === 'play-throw') throw new Error('play exploded');
        if (modeFailure === 'play-reject') return false;
        return undefined;
      },
    });
    host.setup = {
      CEStoryRecipeSchema: schema,
      CEStoryVersionPolicy: policy,
      CEStoryRuntime: runtimeMod.createRuntime(runtimeMod.browserEnvironment(host)),
    };
    const sandbox = sandboxMod.createSandbox(host);
    const runner = runnerMod.createRunner(host, { sandbox });
    if (modeFailure === 'prelaunch-reject') {
      runner.registerPreLaunchHook('chastity', () => ({ ok: false, reason: 'chastity-declined' }));
    }
    const beforeV = sandboxMod.cloneValue(host.V);
    const beforeT = sandboxMod.cloneValue(host.T);

    const failLive = runner.launch({
      schemaVersion: 2,
      eventId: 'dol-0.5.13.8:live:rollback-test',
      title: 'Live Rollback Test',
      interactionForm: 'occupation-activity',
      groupId: 'loc:town',
      tags: [],
      playabilityTier: 'L1',
      defaultMode: 'live',
      riskLevel: 'R1',
      gameVersion: '0.5.13.8',
      trigger: { kind: 'passage', passage: 'Fail Live' },
      setup: {
        location: 'docks',
        weather: 'storm',
        time: { hour: 23, minute: 45 },
        variables: { money: 1234, 'kylar.rage': 99 },
        temporary: { dirtyTemp: 'rolled-back' },
      },
      allowCommit: true,
    }, {
      verify: modeFailure === 'verify-false' ? () => false : undefined,
    });

    assert.equal(failLive.ok, false, modeFailure);
    assert.equal(failLive.rolledBack, true, modeFailure);
    assert.equal(sandbox.isActive(), false);
    assert.equal(host.State.active.title, 'Bedroom');
    assert.deepEqual(host.V, beforeV, modeFailure);
    assert.deepEqual(host.T, beforeT, modeFailure);
    assert.equal(host.Time.hour, 10, modeFailure);
    assert.equal(host.Time.minute, 0, modeFailure);
  }

  // Case C: Extension hooks (triggerRegistry, preLaunchHook, setupApplier, legacy chain adapter, and unimplemented trigger diagnostics)
  const extHost = createMockHost({ passages: ['Bedroom', 'Dance Studio', 'Dancing Lesson', 'Pool Target'] });
  const hookOrder = [];
  extHost.setup = {
    CEStoryRecipeSchema: schema,
    CEStoryVersionPolicy: policy,
    CEStoryB1DancingLesson: {
      inspect: () => ({ ok: true, diagnostics: [], writes: [] }),
      launch: () => {
        hookOrder.push('legacy-chain-launch');
        extHost.Engine.play('Dancing Lesson');
        return { ok: true, targetPassage: 'Dancing Lesson' };
      },
    },
  };
  const extSandbox = sandboxMod.createSandbox(extHost);
  const extRunner = runnerMod.createRunner(extHost, { sandbox: extSandbox });

  // Runner with builtin triggers disabled fails inspect cleanly when pool-pin is unregistered
  const bareRunner = runnerMod.createRunner(extHost, { sandbox: extSandbox, registerBuiltinTriggers: false });
  const unregPool = bareRunner.inspect({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:street:pool-sample',
    title: 'Pool Sample',
    interactionForm: 'random-encounter',
    groupId: 'loc:street',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', pool: 'eventsstreet', poolEventId: 'thugAmbush' },
    setup: {},
    allowCommit: true,
  });
  assert.equal(unregPool.ok, false);
  assert.equal(unregPool.diagnostics[0].code, 'trigger-handler-unavailable');

  // Registering pool-pin trigger + preLaunchHook + setupApplier works cleanly
  extRunner.registerPreLaunchHook('chastity', recipe => {
    if (recipe.setup?.chastity?.required) hookOrder.push('chastity-hook');
    return { ok: true };
  });
  extRunner.registerSetupApplier('customPreset', val => {
    hookOrder.push(`preset:${val}`);
  });
  extRunner.registerTrigger('pool-pin', {
    inspect: recipe => ({ ok: true, targetPassage: recipe.trigger.pool, diagnostics: [] }),
    execute: ({ recipe }) => {
      hookOrder.push(`pool-pin:${recipe.trigger.poolEventId}`);
      return { ok: true, targetPassage: 'Pool Target' };
    },
  });

  const extRes = extRunner.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:street:pool-sample',
    title: 'Pool Sample',
    interactionForm: 'random-encounter',
    groupId: 'loc:street',
    tags: ['chastity'],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', pool: 'eventsstreet', poolEventId: 'thugAmbush' },
    setup: { chastity: { required: true }, customPreset: 'street-night' },
    allowCommit: true,
  });
  assert.equal(extRes.ok, true);
  assert.deepEqual(hookOrder, ['chastity-hook', 'preset:street-night', 'pool-pin:thugAmbush']);
  extSandbox.exit({ navigate: false });

  // Legacy L2 chain adapter delegation works through CEStoryRecipeRunner
  const chainRes = extRunner.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.10.12:dance-studio:dancing-lesson',
    title: 'Dancing Lesson',
    interactionForm: 'occupation-activity',
    groupId: 'occupation:dance-studio',
    tags: [],
    playabilityTier: 'L2',
    defaultMode: 'live',
    riskLevel: 'R1',
    gameVersion: '0.5.10.12',
    trigger: { kind: 'chain', adapterKey: 'CEStoryB1DancingLesson', entryPassage: 'Dance Studio', storyStart: 'Dancing Lesson' },
    setup: {},
    allowCommit: true,
  });
  assert.equal(chainRes.ok, true);
  assert.equal(extHost.State.active.title, 'Dancing Lesson');
  assert.equal(hookOrder.at(-1), 'legacy-chain-launch');

  // Pending CEStoryRuntime transaction inside sandbox is cancelled cleanly when exiting sandbox
  const rtHost = createMockHost({ passages: ['Bedroom', 'Entry', 'Target'] });
  rtHost.setup = {
    CEStoryRecipeSchema: schema,
    CEStoryVersionPolicy: policy,
    CEStoryRuntime: runtimeMod.createRuntime(runtimeMod.browserEnvironment(rtHost)),
  };
  const rtSandbox = sandboxMod.createSandbox(rtHost);
  rtHost.setup.CEStorySandbox = rtSandbox;
  assert.equal(rtSandbox.begin({ eventId: 'rt:test', title: 'RT Sandbox' }).ok, true);
  assert.equal(rtHost.setup.CEStoryRuntime.begin({
    eventId: 'rt:test',
    gameVersion: '0.5.13.8',
    entryPassage: 'Entry',
    storyStart: 'Target',
    writes: [{ path: 'V.money', value: 999 }],
    allowedPaths: ['V.money'],
    timeoutMs: 0,
  }).ok, true);
  assert.ok(rtHost.setup.CEStoryRuntime.getPending());
  assert.equal(rtSandbox.exit().ok, true);
  assert.equal(rtHost.setup.CEStoryRuntime.getPending(), null);
  assert.equal(rtHost.V.money, 500);
});

test('Slice 8 (real-browser SugarCube 2.36+ guard): CEStorySandbox avoids deprecated throwing Config.saves.onSave getter when Save.onSave is present', () => {
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const listeners = [];
  const host = createMockHost({ passages: ['Bedroom'] });
  host.Config = { saves: {} };
  host.SugarCube.Config = host.Config;
  Object.defineProperty(host.Config.saves, 'onSave', {
    enumerable: true,
    configurable: true,
    get() {
      throw new Error('Config.saves.onSave has been deprecated, use the Save.onSave API instead');
    },
  });
  host.Save = {
    onSave: {
      add(fn) {
        listeners.push(fn);
      },
    },
  };
  host.SugarCube.Save = host.Save;
  host.idb = Object.defineProperties(Object.create(null), {
    saveState: { value: () => {} },
  });

  const warnings = [];
  host.onSaveWarning = payload => warnings.push(payload);
  const sandbox = sandboxMod.createSandbox(host);
  assert.equal(sandbox.begin({ eventId: 'test:sc2-save-getter', title: 'Save Getter Guard' }).ok, true);
  assert.equal(listeners.length, 1);
  listeners[0]({}, { type: 'slot' });
  assert.equal(warnings.length, 1);
  assert.equal(sandbox.exit({ navigate: false }).ok, true);
});
