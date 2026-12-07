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
  assert.deepEqual(rawSavedSlots, []);
  const bar = host.document.getElementById('CE-story-sandbox-bar');
  assert.ok(findAll(bar, n => hasClass(n, 'CE-story-sandbox-save-warning')).length > 0);

  // Exit sandbox -> original feats & dolFeats restored; feat earning and save validation return to normal
  assert.equal(sandbox.exit().ok, true);
  assert.equal(Object.hasOwn(host.V.feats.currentSave, 'RogueFeat'), false);
  assert.equal(host.localStorage.getItem('dolFeats'), initialDolFeats);
  assert.equal(host.V.feats.locked, true);

  // Writable idb.saveState works normally again after exiting sandbox
  host.idb.saveState(2);
  assert.deepEqual(rawSavedSlots, [2]);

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

test('Slice 1 (#52): runner previews and applies top-level setup.outside & setup.inwater in sandbox and live runs, and rejects unregistered unknown setup keys', () => {
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  const confirmPrompts = [];
  const host = createMockHost({
    passages: ['Bedroom', 'Lake Shore'],
    confirm: msg => {
      confirmPrompts.push(msg);
      return true;
    },
  });
  host.V.outside = 0;
  host.V.inwater = 0;
  host.setup = { CEStoryRecipeSchema: schema, CEStoryVersionPolicy: policy };
  const sandbox = sandboxMod.createSandbox(host);
  const runner = runnerMod.createRunner(host, { sandbox });

  const recipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:top-level-outside-inwater',
    title: 'Top Level Flags',
    titleZhCN: '顶层室外涉水标志',
    interactionForm: 'random-encounter',
    groupId: 'loc:lake',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R2',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Lake Shore' },
    setup: { location: 'lake', outside: 1, inwater: 1 },
    allowCommit: true,
  };

  const inspected = runner.inspect(recipe);
  assert.equal(inspected.ok, true);
  assert.deepEqual(
    inspected.writes.filter(w => w.path === 'V.outside' || w.path === 'V.inwater').map(w => [w.path, w.value]),
    [['V.outside', 1], ['V.inwater', 1]],
  );

  // Sandbox run applies outside/inwater and restores them on exit
  const sbxRes = runner.launch(recipe, { mode: 'sandbox' });
  assert.equal(sbxRes.ok, true);
  assert.equal(host.V.outside, 1);
  assert.equal(host.V.inwater, 1);
  assert.equal(sandbox.exit().ok, true);
  assert.equal(host.V.outside, 0);
  assert.equal(host.V.inwater, 0);

  // Live run previews V.outside/V.inwater in R2 confirm prompt and writes them
  const liveRes = runner.launch({
    ...recipe,
    setup: { location: 'lake', outside: true, inwater: true },
  }, { mode: 'live' });
  assert.equal(liveRes.ok, true);
  assert.match(confirmPrompts[0], /V\.outside/);
  assert.match(confirmPrompts[0], /V\.inwater/);
  assert.equal(host.V.outside, 1);
  assert.equal(host.V.inwater, 1);

  // Unregistered unknown top-level setup key is rejected by inspect and launch
  const badInspect = runner.inspect({
    ...recipe,
    setup: { location: 'lake', bogusTypoKey: 123 },
  });
  assert.equal(badInspect.ok, false);
  assert.equal(badInspect.diagnostics[0].code, 'invalid-recipe');
  assert.equal(runner.launch({ ...recipe, setup: { location: 'lake', bogusTypoKey: 123 } }).reason, 'inspect-failed');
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

test('Slice 9 (#45 AC1): cloneValue and sandbox roundtrip preserve custom prototypes, Cloneable .clone(), TypedArrays, DataView, null-proto, and cycles', () => {
  const sandboxMod = require('../scripts/CE_StorySandbox.js');

  class CustomInventory {
    constructor(items) {
      this.items = items;
    }
    countItems() {
      return this.items.length;
    }
  }

  class CloneableTracker {
    #secret;
    constructor(label, secret) {
      this.label = label;
      this.#secret = secret;
    }
    getSecret() {
      return this.#secret;
    }
    clone() {
      return new CloneableTracker(this.label, this.#secret);
    }
  }

  // Simulate SugarCube 2.36 clone() which supports .clone() and Object.create(proto)
  // but breaks TypedArrays and infinite-loops on cycles.
  let scCloneCalls = 0;
  function sugarCubeClone(orig) {
    scCloneCalls += 1;
    if (orig === null || typeof orig !== 'object') return orig;
    if (orig instanceof Date) return new Date(orig.getTime());
    if (orig instanceof RegExp) return new RegExp(orig.source, orig.flags);
    if (typeof orig.clone === 'function') return orig.clone();
    const copy = Array.isArray(orig) ? [] : Object.create(Object.getPrototypeOf(orig));
    for (const key of Object.keys(orig)) {
      copy[key] = sugarCubeClone(orig[key]);
    }
    return copy;
  }

  const nullProtoObj = Object.create(null);
  nullProtoObj.flag = 'keep-null-proto';

  const cyclicNode = { name: 'root' };
  cyclicNode.self = cyclicNode;

  const rawBuffer = new Uint8Array([10, 20, 30, 40]).buffer;
  const subView = new DataView(rawBuffer, 1, 2);

  const host = createMockHost({ passages: ['Bedroom'] });
  host.V.inv = new CustomInventory(['coat', 'hat']);
  host.V.tracker = new CloneableTracker('alpha', 42);
  host.V.bytes = new Uint8Array([1, 2, 3, 4]);
  host.V.floats = new Float32Array([1.5, -2.5]);
  host.V.subView = subView;
  host.V.nullProto = nullProtoObj;
  host.V.cyclic = cyclicNode;
  host.clone = sugarCubeClone;

  // Standalone cloneValue fallback (without SugarCube clone) must also preserve prototypes & TypedArrays
  const standaloneCopy = sandboxMod.cloneValue({
    inv: host.V.inv,
    bytes: host.V.bytes,
    nullProto: host.V.nullProto,
  });
  assert.equal(standaloneCopy.inv instanceof CustomInventory, true);
  assert.equal(standaloneCopy.inv.countItems(), 2);
  assert.equal(standaloneCopy.bytes instanceof Uint8Array, true);
  assert.deepEqual(Array.from(standaloneCopy.bytes), [1, 2, 3, 4]);
  assert.equal(Object.getPrototypeOf(standaloneCopy.nullProto), null);

  const sandbox = sandboxMod.createSandbox(host);
  assert.equal(sandbox.begin({ eventId: 'test:prototypes', title: 'Prototypes' }).ok, true);
  assert.ok(scCloneCalls >= 1, 'safe objects should prefer SugarCube clone() when available');

  // Mutate, overwrite prototypes, and wipe fields inside sandbox
  host.V.inv.items.push('gloves');
  host.V.inv = { items: [] };
  host.V.tracker = { label: 'broken' };
  host.V.bytes[0] = 255;
  host.V.floats[0] = 999;
  host.V.subView.setUint8(0, 99);
  host.V.nullProto = {};
  delete host.V.cyclic;

  assert.equal(sandbox.exit({ navigate: false }).ok, true);

  // Verify prototypes, private-field .clone(), TypedArrays, DataView, null-proto, and cycles restored
  assert.equal(host.V.inv instanceof CustomInventory, true);
  assert.equal(host.V.inv.countItems(), 2);
  assert.deepEqual(host.V.inv.items, ['coat', 'hat']);

  assert.equal(host.V.tracker instanceof CloneableTracker, true);
  assert.equal(host.V.tracker.label, 'alpha');
  assert.equal(host.V.tracker.getSecret(), 42);

  assert.equal(host.V.bytes instanceof Uint8Array, true);
  assert.equal(ArrayBuffer.isView(host.V.bytes), true);
  assert.deepEqual(Array.from(host.V.bytes), [1, 2, 3, 4]);

  assert.equal(host.V.floats instanceof Float32Array, true);
  assert.deepEqual(Array.from(host.V.floats), [1.5, -2.5]);

  assert.equal(host.V.subView instanceof DataView, true);
  assert.equal(host.V.subView.byteLength, 2);
  assert.equal(host.V.subView.getUint8(0), 20);
  assert.equal(host.V.subView.getUint8(1), 30);

  assert.equal(Object.getPrototypeOf(host.V.nullProto), null);
  assert.equal(host.V.nullProto.flag, 'keep-null-proto');

  assert.equal(host.V.cyclic.name, 'root');
  assert.equal(host.V.cyclic.self, host.V.cyclic);
});

test('Slice 10 (#45 AC2): sandbox captures and truncates State.history + activeIdx/activeIndex and redraws via Engine.show without replaying returnPassage side effects', () => {
  const sandboxMod = require('../scripts/CE_StorySandbox.js');

  function createHistoryHost({ useReadOnlyAccessors = true } = {}) {
    const played = [];
    const shown = [];
    let history = [
      { title: 'Town', variables: { passage: 'Town', timeStamp: 35700, money: 500 } },
      { title: 'Bedroom', variables: { passage: 'Bedroom', timeStamp: 36000, money: 500 } },
    ];
    let activeIdx = 1;
    let expired = [];
    let turns = 2;
    let variables = sandboxMod.cloneValue(history[activeIdx].variables);
    const temporary = {};

    const state = {
      get active() {
        return useReadOnlyAccessors ? history[activeIdx] : state.history[state.activeIdx];
      },
      get passage() {
        return state.active?.title;
      },
      get variables() { return variables; },
      get temporary() { return temporary; },
    };

    if (useReadOnlyAccessors) {
      Object.defineProperties(state, {
        history: { get: () => history, enumerable: true },
        activeIndex: { get: () => activeIdx, enumerable: true },
        expired: { get: () => expired, enumerable: true },
        turns: { get: () => turns, enumerable: true },
      });
      state.marshalForSave = () => ({
        index: activeIdx,
        history: sandboxMod.cloneValue(history),
        expired: sandboxMod.cloneValue(expired),
        turns,
      });
      state.unmarshalForSave = saved => {
        history = sandboxMod.cloneValue(saved.history);
        expired = sandboxMod.cloneValue(saved.expired || []);
        activeIdx = saved.index;
        turns = saved.turns;
        variables = sandboxMod.cloneValue(history[activeIdx].variables);
      };
    } else {
      state.history = history;
      state.activeIdx = activeIdx;
      state.expired = expired;
      state.turns = turns;
    }

    const Engine = {
      play(title) {
        played.push(title);
        // Simulate passage side effect on Bedroom (advances clock +300s every time Bedroom is played)
        if (title === 'Bedroom') variables.timeStamp += 300;
        variables.passage = title;
        const moment = { title, variables: sandboxMod.cloneValue(variables) };
        if (useReadOnlyAccessors) {
          history.splice(activeIdx + 1);
          history.push(moment);
          activeIdx = history.length - 1;
          turns += 1;
        } else {
          state.history.splice(state.activeIdx + 1);
          state.history.push(moment);
          state.activeIdx = state.history.length - 1;
          state.turns += 1;
        }
        return true;
      },
      show() {
        const idx = useReadOnlyAccessors ? activeIdx : state.activeIdx;
        const hist = useReadOnlyAccessors ? history : state.history;
        const current = hist[idx];
        shown.push(current?.title || null);
        return true;
      },
      backward() {
        const idx = useReadOnlyAccessors ? activeIdx : state.activeIdx;
        if (idx <= 0) return false;
        if (useReadOnlyAccessors) activeIdx -= 1;
        else state.activeIdx -= 1;
        const nextIdx = useReadOnlyAccessors ? activeIdx : state.activeIdx;
        const hist = useReadOnlyAccessors ? history : state.history;
        variables = sandboxMod.cloneValue(hist[nextIdx].variables);
        Engine.show();
        return true;
      },
      forward() {
        const idx = useReadOnlyAccessors ? activeIdx : state.activeIdx;
        const hist = useReadOnlyAccessors ? history : state.history;
        if (idx >= hist.length - 1) return false;
        if (useReadOnlyAccessors) activeIdx += 1;
        else state.activeIdx += 1;
        const nextIdx = useReadOnlyAccessors ? activeIdx : state.activeIdx;
        variables = sandboxMod.cloneValue(hist[nextIdx].variables);
        Engine.show();
        return true;
      },
    };

    const host = {
      SugarCube: { State: state, Engine, Story: { has: () => true } },
      State: state,
      Engine,
      Story: { has: () => true },
      played,
      shown,
    };
    Object.defineProperty(host, 'V', { get: () => state.variables, enumerable: true });
    Object.defineProperty(host, 'T', { get: () => state.temporary, enumerable: true });
    return host;
  }

  for (const useReadOnlyAccessors of [true, false]) {
    const host = createHistoryHost({ useReadOnlyAccessors });
    const sandbox = sandboxMod.createSandbox(host);

    // Mid-passage variable mutation before entering sandbox must also survive unmarshalForSave
    host.V.midPassageNote = 'before-sandbox';
    const expectedTime = host.V.timeStamp;

    assert.equal(sandbox.begin({ eventId: 'test:history', title: 'History Guard' }).ok, true);
    host.Engine.play('Sandbox 1');
    host.Engine.play('Sandbox 2');
    host.Engine.play('Sandbox 3');
    assert.equal(host.State.history.length, 5);
    assert.equal(useReadOnlyAccessors ? host.State.activeIndex : host.State.activeIdx, 4);

    const exitRes = sandbox.exit();
    assert.equal(exitRes.ok, true);
    assert.equal(exitRes.navigated, true);

    assert.deepEqual(host.State.history.map(m => m.title), ['Town', 'Bedroom']);
    assert.equal(useReadOnlyAccessors ? host.State.activeIndex : host.State.activeIdx, 1);
    assert.equal(host.State.turns, 2);
    assert.equal(host.State.active.title, 'Bedroom');
    assert.equal(host.V.timeStamp, expectedTime, 'returnPassage must not replay time-advancing side effects');
    assert.equal(host.V.midPassageNote, 'before-sandbox');
    assert.deepEqual(host.played, ['Sandbox 1', 'Sandbox 2', 'Sandbox 3'], 'Engine.play(returnPassage) must not be called');
    assert.deepEqual(host.shown, ['Bedroom']);

    // Forward cannot re-enter sandbox; Backward steps to Town, never Sandbox 3
    assert.equal(host.Engine.forward(), false);
    assert.equal(host.Engine.backward(), true);
    assert.equal(host.State.active.title, 'Town');
  }
});

test('Slice 11 (#45 AC3): sandbox synchronously blocks autosave and manual save via Config.saves.isAllowed/autosave and Save hooks without throwing, and restores on exit and commit', () => {
  const sandboxMod = require('../scripts/CE_StorySandbox.js');

  for (const finishMode of ['exit', 'commit']) {
    const slotWrites = [];
    const autosaveWrites = [];
    const idbWrites = [];
    const warnings = [];
    const listeners = [];
    let getterThrown = false;

    const origIsAllowed = saveType => saveType !== 'forbidden';
    const host = createMockHost({ passages: ['Bedroom'] });
    host.onSaveWarning = info => warnings.push(info);
    host.Config = {
      saves: {
        autosave: true,
        isAllowed: origIsAllowed,
      },
    };
    Object.defineProperty(host.Config.saves, 'onSave', {
      enumerable: true,
      configurable: true,
      get() {
        getterThrown = true;
        throw new Error('Config.saves.onSave getter must not be read');
      },
    });
    host.SugarCube.Config = host.Config;

    host.Save = {
      ok: () => (typeof host.Config.saves.isAllowed === 'function' ? host.Config.saves.isAllowed() : true),
      serialize: () => {
        if (typeof host.Config.saves.isAllowed === 'function' && !host.Config.saves.isAllowed()) return null;
        return 'serialized-save';
      },
      onSave: {
        add: fn => listeners.push(fn),
      },
      slots: {
        ok: () => (typeof host.Config.saves.isAllowed === 'function' ? host.Config.saves.isAllowed('slot') : true),
        save(slot, title) {
          slotWrites.push({ slot, title });
          return true;
        },
      },
      autosave: {
        ok: () => Boolean(host.Config.saves.autosave) && (typeof host.Config.saves.isAllowed === 'function' ? host.Config.saves.isAllowed('autosave') : true),
        save() {
          autosaveWrites.push('auto');
          return true;
        },
      },
    };
    host.SugarCube.Save = host.Save;
    host.idb = {
      saveState: slot => {
        idbWrites.push(slot);
        return true;
      },
    };

    const sandbox = sandboxMod.createSandbox(host);
    assert.equal(sandbox.begin({ eventId: 'test:save-block', title: 'Save Block', allowCommit: true }).ok, true);
    assert.equal(getterThrown, false);

    // Passive Config.saves.isAllowed / ok checks synchronously return false without throwing or warning spam
    assert.equal(host.Config.saves.isAllowed(), false);
    assert.equal(host.Config.saves.autosave, false);
    assert.equal(host.Save.ok(), false);
    assert.equal(host.Save.slots.ok(), false);
    assert.equal(host.Save.autosave.ok(), false);
    assert.equal(warnings.length, 0);

    // Active save / autosave attempts are synchronously blocked before writing to slots/storage
    assert.equal(host.Save.autosave.save(), false);
    assert.equal(host.Save.slots.save(1, 'Bad Save'), false);
    assert.equal(host.Save.serialize(), null);
    assert.equal(host.idb.saveState(2), false);
    assert.deepEqual(autosaveWrites, []);
    assert.deepEqual(slotWrites, []);
    assert.deepEqual(idbWrites, []);
    assert.equal(warnings.length, 4);

    if (finishMode === 'exit') {
      assert.equal(sandbox.exit({ navigate: false }).ok, true);
    } else {
      assert.equal(sandbox.commit({ confirmed: true }).ok, true);
    }

    assert.equal(getterThrown, false);
    assert.equal(host.Config.saves.autosave, true);
    assert.equal(host.Config.saves.isAllowed, origIsAllowed);
    assert.equal(host.Save.ok(), true);
    assert.equal(host.Save.slots.ok(), true);
    assert.equal(host.Save.autosave.ok(), true);
    assert.equal(host.Save.autosave.save(), true);
    assert.equal(host.Save.slots.save(1, 'Real Save'), true);
    assert.equal(host.Save.serialize(), 'serialized-save');
    assert.equal(host.idb.saveState(2), true);
    assert.deepEqual(autosaveWrites, ['auto']);
    assert.deepEqual(slotWrites, [{ slot: 1, title: 'Real Save' }]);
    assert.deepEqual(idbWrites, [2]);
  }
});

test('Slice 12 (#45 AC4): exit preserves active/snapshot/bar/guards on state or storage restoration error for retry and suppresses feats during exit navigation', () => {
  const sandboxMod = require('../scripts/CE_StorySandbox.js');

  // Part A: storage restoration failure leaves active/snapshot/bar/save-guards intact for clean retry
  let failStorageWrite = true;
  const hostA = createMockHost({
    passages: ['Bedroom', 'Scene A'],
    localStorageEntries: { dolFeats: '{"Initial":1}' },
  });
  const baseSetItem = hostA.localStorage.setItem;
  hostA.localStorage.setItem = (key, val) => {
    if (failStorageWrite && key === 'dolFeats') {
      throw new Error('storage write failed');
    }
    return baseSetItem(key, val);
  };
  hostA.Config = { saves: { autosave: true, isAllowed: () => true } };
  hostA.SugarCube.Config = hostA.Config;

  const sandboxA = sandboxMod.createSandbox(hostA);
  assert.equal(sandboxA.begin({ eventId: 'test:atomic-exit', title: 'Atomic Exit' }).ok, true);
  hostA.V.money = 9999;

  assert.throws(() => sandboxA.exit(), /storage write failed/);
  assert.equal(sandboxA.isActive(), true);
  assert.equal(sandboxA.getState().eventId, 'test:atomic-exit');
  assert.ok(hostA.document.getElementById('CE-story-sandbox-bar'), 'bar must remain mounted when exit fails');
  assert.equal(hostA.Config.saves.isAllowed(), false, 'save guard must remain active after failed exit');
  assert.equal(hostA.Config.saves.autosave, false);

  // Clear transient failure and retry exit cleanly
  failStorageWrite = false;
  const retryRes = sandboxA.exit();
  assert.equal(retryRes.ok, true);
  assert.equal(sandboxA.isActive(), false);
  assert.equal(hostA.document.getElementById('CE-story-sandbox-bar'), null);
  assert.equal(hostA.V.money, 500);
  assert.equal(hostA.localStorage.getItem('dolFeats'), '{"Initial":1}');
  assert.equal(hostA.Config.saves.isAllowed(), true);
  assert.equal(hostA.Config.saves.autosave, true);

  // Part B: exit navigation executes while feat suppression is still active, then releases after exit
  const displayed = [];
  let activeDuringReturnShow = null;
  const earnFeatMacro = {
    name: 'earnFeat',
    handler(name) {
      const feat = name || this?.args?.[0];
      hostB.V.feats.currentSave[feat] = true;
      displayed.push(feat);
    },
  };
  const hostB = createMockHost({
    passages: ['Bedroom', 'Scene B'],
  });
  hostB.Macro = { get: n => (n === 'earnFeat' ? earnFeatMacro : null) };
  hostB.SugarCube.Macro = hostB.Macro;
  hostB.earnHourlyFeats = () => {
    earnFeatMacro.handler('ExitHourly');
    return true;
  };
  hostB.displayFeat = name => displayed.push(name);
  hostB.updateFeats = () => {
    hostB.localStorage.setItem('dolFeats', '{"LeakedOnExit":true}');
  };
  hostB.Engine.show = () => {
    activeDuringReturnShow = sandboxB.isActive();
    earnFeatMacro.handler.call({ args: ['ExitReturnFeat'] });
    hostB.earnHourlyFeats();
    hostB.displayFeat('ExitPopup');
    hostB.updateFeats();
    return true;
  };
  hostB.SugarCube.Engine = hostB.Engine;

  const sandboxB = sandboxMod.createSandbox(hostB);
  assert.equal(sandboxB.begin({ eventId: 'test:exit-feat-guard', title: 'Exit Feat Guard' }).ok, true);
  hostB.Engine.play('Scene B');

  const exitB = sandboxB.exit();
  assert.equal(exitB.ok, true);
  assert.equal(activeDuringReturnShow, true, 'sandbox must still be active during return navigation');
  assert.equal(sandboxB.isActive(), false);
  assert.equal(Object.hasOwn(hostB.V.feats.currentSave, 'ExitReturnFeat'), false);
  assert.equal(Object.hasOwn(hostB.V.feats.currentSave, 'ExitHourly'), false);
  assert.deepEqual(displayed, []);
  assert.ok(sandboxB.getState().featSuppressCount >= 4);

  // Post-exit feat calls succeed normally
  earnFeatMacro.handler.call({ args: ['NormalPostExit'] });
  assert.equal(hostB.V.feats.currentSave.NormalPostExit, true);
});

test('Slice 13 (#45 AC5): sandbox suppresses CE_featUnlocker globals, all feat macros/functions, and dolFeats localStorage writes while active and after commit', () => {
  const vm = require('node:vm');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const featUnlockerSource = fs.readFileSync(path.join(ROOT, 'scripts/CE_featUnlocker.js'), 'utf8');

  const initialDolFeats = JSON.stringify({ ExistingFeat: '2026-01-01T00:00:00.000Z', points: 1 });
  const host = createMockHost({
    passages: ['Bedroom'],
    localStorageEntries: { dolFeats: initialDolFeats },
    V: {
      passage: 'Bedroom',
      feats: {
        locked: false,
        currentSave: { ExistingFeat: '2026-01-01T00:00:00.000Z' },
        allSaves: { points: 1, ExistingFeat: '2026-01-01T00:00:00.000Z' },
      },
    },
  });

  const displayed = [];
  const macros = new Map([
    ['earnFeat', { name: 'earnFeat', handler(name) { host.V.feats.currentSave[name || this?.args?.[0]] = true; } }],
    ['displayFeat', { name: 'displayFeat', handler(name) { displayed.push(name || this?.args?.[0]); } }],
    ['updateFeats', { name: 'updateFeats', handler() { host.localStorage.setItem('dolFeats', JSON.stringify(host.V.feats.allSaves)); } }],
    ['earnHourlyFeats', { name: 'earnHourlyFeats', handler() { host.V.feats.currentSave.Hourly = true; return true; } }],
  ]);
  host.Macro = { get: n => macros.get(n) || null, add() {} };
  host.SugarCube.Macro = host.Macro;
  host.earnFeat = name => macros.get('earnFeat').handler(name);
  host.displayFeat = name => macros.get('displayFeat').handler(name);
  host.updateFeats = () => macros.get('updateFeats').handler();
  host.earnHourlyFeats = () => macros.get('earnHourlyFeats').handler();
  host.setup = {
    feats: {
      points: {},
      specialClothes: {},
      seeds: {},
      ExistingFeat: { title: 'Existing' },
      NewFeat: { title: 'New' },
    },
    specialClothesSets: {},
  };
  host.console = { log() {}, warn() {}, error() {} };

  // Evaluate real CE_featUnlocker.js against host
  const vmCtx = vm.createContext({
    console: host.console,
    get V() { return host.V; },
    State: host.State,
    setup: host.setup,
    Macro: host.Macro,
    localStorage: host.localStorage,
    updateFeats: () => host.updateFeats(),
    displayFeat: name => host.displayFeat(name),
    window: host,
    globalThis: host,
  });
  new vm.Script(featUnlockerSource, { filename: 'scripts/CE_featUnlocker.js' }).runInContext(vmCtx);

  const sandbox = sandboxMod.createSandbox(host);
  assert.equal(sandbox.begin({ eventId: 'test:feat-storage-block', title: 'Feat Storage Block', allowCommit: true }).ok, true);

  // Call all feat award/check/unlocker entry points + direct localStorage dolFeats writes while active
  host.unlockAllFeats();
  host.resetAllFeats();
  host.toggleFeat('NewFeat', true);
  host.toggleFeat('ExistingFeat', false);
  host.earnFeat('HostEarn');
  assert.equal(host.earnHourlyFeats(), false);
  host.displayFeat('HostDisplay');
  host.updateFeats();
  macros.get('earnFeat').handler.call({ args: ['MacroEarn'] });
  macros.get('displayFeat').handler.call({ args: ['MacroDisplay'] });
  macros.get('updateFeats').handler();
  assert.equal(macros.get('earnHourlyFeats').handler(), false);
  host.localStorage.setItem('dolFeats', '{"Hacked":true}');
  host.localStorage.removeItem('dolFeats');
  host.localStorage.setItem('unrelatedKey', 'keep-me');

  // Even BEFORE exit, dolFeats and V.feats were never overwritten; unrelated localStorage keys still work
  assert.equal(host.localStorage.getItem('dolFeats'), initialDolFeats);
  assert.equal(host.localStorage.getItem('unrelatedKey'), 'keep-me');
  assert.deepEqual(Object.keys(host.V.feats.currentSave), ['ExistingFeat']);
  assert.deepEqual(displayed, []);
  assert.ok(sandbox.getState().featSuppressCount >= 14);

  // Committing sandbox must NOT leak dolFeats writes
  assert.equal(sandbox.commit({ confirmed: true }).ok, true);
  assert.equal(host.localStorage.getItem('dolFeats'), initialDolFeats);

  // Post-commit, feat unlocker & dolFeats writes resume normally
  host.toggleFeat('NewFeat', true);
  assert.ok(host.V.feats.currentSave.NewFeat);
  assert.equal(JSON.parse(host.localStorage.getItem('dolFeats')).NewFeat !== undefined, true);

  // Also test Storage.prototype fallback when localStorage instance is non-extensible
  function FakeStorage(map) { this._map = map; }
  FakeStorage.prototype.getItem = function (k) { return this._map.has(k) ? this._map.get(k) : null; };
  FakeStorage.prototype.setItem = function (k, v) { this._map.set(k, String(v)); };
  FakeStorage.prototype.removeItem = function (k) { this._map.delete(k); };

  const lsMap = new Map([['dolFeats', initialDolFeats]]);
  const ssMap = new Map();
  const protoLocalStorage = Object.preventExtensions(new FakeStorage(lsMap));
  const protoSessionStorage = new FakeStorage(ssMap);
  const protoHost = createMockHost({ passages: ['Bedroom'] });
  protoHost.Storage = FakeStorage;
  protoHost.localStorage = protoLocalStorage;

  const protoSandbox = sandboxMod.createSandbox(protoHost);
  assert.equal(protoSandbox.begin({ eventId: 'test:storage-proto', title: 'Storage Proto' }).ok, true);
  protoLocalStorage.setItem('dolFeats', '{"Mutated":true}');
  protoLocalStorage.removeItem('dolFeats');
  protoSessionStorage.setItem('dolFeats', 'session-only');
  assert.equal(protoLocalStorage.getItem('dolFeats'), initialDolFeats);
  assert.equal(protoSessionStorage.getItem('dolFeats'), 'session-only');
  assert.equal(protoSandbox.exit({ navigate: false }).ok, true);
  protoLocalStorage.setItem('dolFeats', '{"AfterExit":true}');
  assert.equal(protoLocalStorage.getItem('dolFeats'), '{"AfterExit":true}');
});

test('Slice 5 (#52): resolveTimeSpec Time.set fallback aligns with DoL 7am UTC epoch without +7h drift', () => {
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const setCalls = [];
  const makeFallbackCtx = timeStamp => {
    const vars = { timeStamp, daystate: 'dawn' };
    const host = {
      Time: {
        set(ts) {
          setCalls.push(ts);
          vars.timeStamp = ts;
        },
      },
    };
    return { host, vars };
  };

  // Case A: timeStamp=0 (2022-09-04 07:00 UTC) -> hour 12:00 is 5h after epoch (18000), not 43200 (+7h drift)
  const ctx0 = makeFallbackCtx(0);
  sandboxMod.resolveTimeSpec({ hour: 12, minute: 0 }, ctx0);
  assert.equal(ctx0.vars.timeStamp, 18000);
  assert.equal(ctx0.vars.daystate, 'day');

  // Case B: timeStamp=82800 (2022-09-05 06:00 UTC) -> hour 12:00 stays on 2022-09-05 -> 104400
  const ctxNextMorning = makeFallbackCtx(82800);
  sandboxMod.resolveTimeSpec({ hour: 12, minute: 0 }, ctxNextMorning);
  assert.equal(ctxNextMorning.vars.timeStamp, 104400);

  // Case C: timeStamp=104400 (2022-09-05 12:00 UTC) -> hour 07:30 is 86400 + 1800 = 88200
  const ctxNextNoon = makeFallbackCtx(104400);
  sandboxMod.resolveTimeSpec({ hour: 7, minute: 30 }, ctxNextNoon);
  assert.equal(ctxNextNoon.vars.timeStamp, 88200);
  assert.equal(ctxNextNoon.vars.daystate, 'dawn');

  // Case D: timeStamp=0 (2022-09-04 07:00 UTC) -> hour 06:00 on same calendar date is -3600
  const ctxEarly = makeFallbackCtx(0);
  sandboxMod.resolveTimeSpec({ hour: 6, minute: 0 }, ctxEarly);
  assert.equal(ctxEarly.vars.timeStamp, -3600);
  assert.equal(setCalls.length, 4);
});

test('Slice 14 (#57 AC4): sandbox exit preserves V.CE_storyEventsUI favorites and recent across snapshot restore while atomically restoring other variables', () => {
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const host = createMockHost({
    passages: ['Bedroom', 'Sandbox Scene'],
    V: {
      passage: 'Bedroom',
      money: 500,
      location: 'home',
      CE_storyEventsUI: {
        uiVersion: 2,
        favorites: ['evt-existing'],
        recent: ['evt-old'],
      },
    },
  });

  const sandbox = sandboxMod.createSandbox(host);
  assert.equal(sandbox.begin({ eventId: 'evt-new', title: 'New Scene' }).ok, true);

  host.V.money = 9999;
  host.V.location = 'prison';
  host.V.tempFlag = 'sandbox-only';
  host.V.CE_storyEventsUI.favorites.unshift('evt-new');
  host.V.CE_storyEventsUI.recent.unshift('evt-new');

  assert.equal(sandbox.exit().ok, true);
  assert.equal(host.V.money, 500);
  assert.equal(host.V.location, 'home');
  assert.equal(host.V.tempFlag, undefined);
  assert.deepEqual(host.V.CE_storyEventsUI.favorites, ['evt-new', 'evt-existing']);
  assert.deepEqual(host.V.CE_storyEventsUI.recent, ['evt-new', 'evt-old']);
});

test('Slice 15 (real-browser SugarCube 2.36.1 frozen Config.saves & Save): sandbox blocks autosave via writable accessors and restores original array on exit', () => {
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const host = createMockHost({ passages: ['Bedroom', 'Scene'] });

  let internalAutosave = ['autosave'];
  let internalIsAllowed = type => (type === 'autosave' ? internalAutosave !== false : true);
  const autosaveWrites = [];
  const slotWrites = [];
  const onSaveHandlers = [];

  const configSaves = {};
  Object.defineProperties(configSaves, {
    autosave: {
      enumerable: true,
      get() { return internalAutosave; },
      set(val) { internalAutosave = val; },
    },
    isAllowed: {
      enumerable: true,
      get() { return internalIsAllowed; },
      set(val) { internalIsAllowed = val; },
    },
    onSave: {
      enumerable: true,
      get() {
        throw new Error('Config.saves.onSave has been deprecated, use the Save.onSave API instead');
      },
    },
  });
  Object.freeze(configSaves);
  host.Config = Object.freeze({ saves: configSaves });
  host.SugarCube.Config = host.Config;

  const saveSlots = Object.freeze({
    ok: () => (typeof configSaves.isAllowed === 'function' ? Boolean(configSaves.isAllowed('slot')) : true),
    save: (slot, title) => {
      if (!saveSlots.ok()) return false;
      onSaveHandlers.forEach(fn => fn({}, { type: 'slot', title }));
      slotWrites.push({ slot, title });
      return true;
    },
  });
  const saveAutosave = Object.freeze({
    ok: () => Boolean(configSaves.autosave) && (typeof configSaves.isAllowed === 'function' ? Boolean(configSaves.isAllowed('autosave')) : true),
    save: () => {
      if (typeof configSaves.isAllowed === 'function' && !configSaves.isAllowed('autosave')) return false;
      onSaveHandlers.forEach(fn => fn({}, { type: 'autosave' }));
      autosaveWrites.push('auto');
      return true;
    },
  });
  host.Save = Object.freeze({
    ok: () => (typeof configSaves.isAllowed === 'function' ? Boolean(configSaves.isAllowed()) : true),
    slots: saveSlots,
    autosave: saveAutosave,
    onSave: Object.freeze({
      add: fn => onSaveHandlers.push(fn),
    }),
  });
  host.SugarCube.Save = host.Save;

  const sandbox = sandboxMod.createSandbox(host);
  assert.equal(sandbox.begin({ eventId: 'test:frozen-config', title: 'Frozen Config' }).ok, true);

  assert.equal(host.Config.saves.autosave, false);
  assert.equal(host.Config.saves.isAllowed('autosave'), false);
  assert.equal(host.Save.ok(), false);
  assert.equal(host.Save.slots.ok(), false);
  assert.equal(host.Save.autosave.ok(), false);
  assert.equal(host.Save.autosave.save(), false);
  assert.equal(host.Save.slots.save(1, 'Blocked'), false);
  assert.deepEqual(autosaveWrites, []);
  assert.deepEqual(slotWrites, []);

  assert.equal(sandbox.exit({ navigate: false }).ok, true);
  assert.deepEqual(host.Config.saves.autosave, ['autosave']);
  assert.equal(host.Config.saves.isAllowed('autosave'), true);
  assert.equal(host.Save.ok(), true);
  assert.equal(host.Save.autosave.ok(), true);
  assert.equal(host.Save.autosave.save(), true);
  assert.deepEqual(autosaveWrites, ['auto']);
});

test('Slice 16 (Bug #1 <<numberStepper>> Illegal invocation): sandbox snapshot/restore and runtime clone preserve brand-checked DOM nodes and jQuery wrappers without passing T to SugarCube.clone', () => {
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runtimeMod = require('../scripts/CE_StoryRuntime.js');

  const validBrandSlots = new WeakSet();
  function MockHTMLButtonElement(label) {
    this.nodeType = 1;
    this.nodeName = 'BUTTON';
    this.label = label;
    validBrandSlots.add(this);
  }
  MockHTMLButtonElement.prototype.cloneNode = function cloneNode() {
    if (!validBrandSlots.has(this)) {
      throw new TypeError('Illegal invocation');
    }
    return new MockHTMLButtonElement(this.label);
  };

  function makeJQueryButton(el) {
    const jq = {
      0: el,
      length: 1,
      jquery: '3.7.1',
      clone() {
        return makeJQueryButton(this[0].cloneNode(true));
      },
    };
    return jq;
  }

  let sugarCubeCloneCalledWithDom = false;
  const host = createMockHost({
    passages: ['Bedroom', 'Scene'],
    T: { transientFlag: 'before' },
  });
  host.T.stepperStaticElements = {
    goToMin: makeJQueryButton(new MockHTMLButtonElement('goToMin')),
    singleLeft: makeJQueryButton(new MockHTMLButtonElement('singleLeft')),
  };
  host.SugarCube.clone = function mockSugarCubeClone(val) {
    if (val && typeof val === 'object' && ('stepperStaticElements' in val || val.jquery || typeof val.nodeType === 'number')) {
      sugarCubeCloneCalledWithDom = true;
      throw new Error('SugarCube.clone must not receive DOM/jQuery containers');
    }
    return JSON.parse(JSON.stringify(val));
  };
  host.SugarCube.Engine.show = function showWithPassageInit() {
    const passage = host.SugarCube.State.passage;
    for (const key of Object.keys(host.SugarCube.State.temporary)) delete host.SugarCube.State.temporary[key];
    host.emit(':passageinit', { passage: { title: passage } });
    host.emit(':passagestart', { passage: { title: passage } });
    host.emit(':passagedisplay', { passage: { title: passage } });
    return undefined;
  };

  const sandbox = sandboxMod.createSandbox(host);
  assert.equal(sandbox.begin({ eventId: 'test:stepper', title: 'Stepper Test' }).ok, true);
  host.SugarCube.State.active.title = 'Scene';
  host.T.stepperStaticElements = { mutated: true };
  host.T.transientFlag = 'during-sandbox';

  const exitRes = sandbox.exit({ navigate: true });
  assert.equal(exitRes.ok, true);
  assert.equal(sugarCubeCloneCalledWithDom, false);
  assert.equal(host.T.transientFlag, 'before');
  assert.ok(host.T.stepperStaticElements?.goToMin?.jquery);

  // Exact invocation used by DoL numberStepper macro after exiting sandbox
  const clonedBtn = host.T.stepperStaticElements.goToMin.clone();
  assert.equal(clonedBtn[0].label, 'goToMin');
  assert.equal(host.T.stepperStaticElements.singleLeft.clone()[0].label, 'singleLeft');

  // Verify captureStateSnapshot / restoreStateSnapshot preserve Windows/Errors/DOM cleanly
  const connectedNode = new MockHTMLButtonElement('connectedTab');
  connectedNode.isConnected = true;
  host.T.connectedTabNode = connectedNode;
  host.T.errObj = new Error('sample error');
  host.T.winRef = host;
  const snap = sandbox.helpers.captureStateSnapshot(host, { includeStorage: false });
  assert.equal(snap.temporary.errObj instanceof Error, true);
  assert.equal(snap.temporary.winRef, host);
  assert.equal(snap.temporary.connectedTabNode, connectedNode);
  sandbox.helpers.restoreStateSnapshot(host, snap, { restoreStorage: false, navigate: false });
  assert.equal(host.T.connectedTabNode, connectedNode);
  assert.equal(host.T.stepperStaticElements.goToMin.clone()[0].label, 'goToMin');

  // Verify CE_StoryRuntime cloneValue/freezeValue/equalValue never corrupt DOM/jQuery refs
  const jqBtn = makeJQueryButton(new MockHTMLButtonElement('rtBtn'));
  const clonedRt = runtimeMod.cloneValue({ jq: jqBtn, rawNode: jqBtn[0], err: new Error('e') });
  assert.equal(clonedRt.jq.clone()[0].label, 'rtBtn');
  assert.equal(clonedRt.rawNode.cloneNode(true).label, 'rtBtn');
  runtimeMod.freezeValue(clonedRt);
  assert.equal(Object.isFrozen(clonedRt.jq), false);
  assert.equal(Object.isFrozen(clonedRt.rawNode), false);
  assert.equal(runtimeMod.equalValue(jqBtn, clonedRt.jq), false);
  assert.equal(runtimeMod.equalValue(jqBtn, jqBtn), true);
});

test('Slice 17 (Bug #2 legacy 0.5.12.13 pregnancy bridge): runner populates legacy sexStats/C.npc pregnancy only when host lacks 0.5.13+ getLabouringPregnancy', () => {
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
  const recipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:passage:pregnancy-birth-prison',
    title: 'Pregnancy Birth Prison',
    titleZhCN: '监狱分娩',
    interactionForm: 'storyline',
    groupId: 'loc:prison',
    groupTitle: 'Prison',
    groupTitleZhCN: '监狱',
    tags: [],
    playabilityTier: 'L2',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    allowCommit: true,
    trigger: { kind: 'passage', passage: 'Pregnancy Birth Prison' },
    setup: {
      location: 'prison',
      variables: {
        pregnancies: [
          {
            pregnancyId: 0,
            carrier: 'pc',
            carrierSpecies: 'human',
            donor: 'Alex',
            donorSpecies: 'human',
            possibleDonors: ['Alex'],
            conceivedDate: -30000000,
            conceivedLocation: 'alex_cottage',
            orifice: 'vagina',
            deliveredDate: null,
            waterBreaking: true,
          },
          {
            pregnancyId: 1,
            carrier: 'Alex',
            carrierSpecies: 'human',
            donor: 'pc',
            donorSpecies: 'human',
            possibleDonors: ['pc'],
            conceivedDate: -30000000,
            conceivedLocation: 'alex_cottage',
            orifice: 'vagina',
            deliveredDate: null,
            waterBreaking: true,
          },
        ],
        childRecords: [
          {
            childId: 0,
            pregnancyId: 0,
            species: 'human',
            gender: 'f',
            features: { hairColour: 'brown' },
            name: 'BumpHuman',
          },
          {
            childId: 1,
            pregnancyId: 1,
            species: 'human',
            gender: 'm',
            features: { hairColour: 'blonde' },
            name: 'BumpAlex',
          },
        ],
      },
    },
  };

  // 1) Legacy 0.5.12.13 host (no getLabouringPregnancy)
  const legacyHost = createMockHost({
    passages: ['Bedroom', 'Pregnancy Birth Prison'],
    V: {
      passage: 'Bedroom',
      sexStats: { vagina: { pregnancy: { type: null, fetus: [] } }, anus: { pregnancy: { type: null, fetus: [] } } },
    },
  });
  legacyHost.C = { npc: { Alex: { init: 1, pregnancy: { nursery: true } } } };
  const legacySandbox = sandboxMod.createSandbox(legacyHost);
  const legacyRunner = runnerMod.createRunner(legacyHost, { sandbox: legacySandbox });
  assert.equal(legacyRunner.launch(recipe, { mode: 'sandbox' }).ok, true);
  assert.equal(legacyHost.V.sexStats.vagina.pregnancy.type, 'human');
  assert.equal(legacyHost.V.sexStats.vagina.pregnancy.waterBreaking, true);
  assert.equal(legacyHost.V.sexStats.vagina.pregnancy.fetus.length, 1);
  assert.equal(legacyHost.V.sexStats.vagina.pregnancy.fetus[0].father, 'Alex');
  assert.equal(legacyHost.C.npc.Alex.pregnancy.enabled, true);
  assert.equal(legacyHost.C.npc.Alex.pregnancy.nursery, true);
  assert.equal(legacyHost.C.npc.Alex.pregnancy.type, 'human');
  assert.equal(legacyHost.C.npc.Alex.pregnancy.fetus.length, 1);

  // 2) Modern 0.5.13.8 host (has getLabouringPregnancy): sexStats.vagina.pregnancy must remain untouched
  const modernHost = createMockHost({
    passages: ['Bedroom', 'Pregnancy Birth Prison'],
    V: {
      passage: 'Bedroom',
      sexStats: { vagina: { pregnancy: { type: null, fetus: [] } }, anus: { pregnancy: { type: null, fetus: [] } } },
    },
  });
  modernHost.getLabouringPregnancy = () => undefined;
  modernHost.C = { npc: { Alex: { init: 1, pregnancy: { nursery: true } } } };
  const modernSandbox = sandboxMod.createSandbox(modernHost);
  const modernRunner = runnerMod.createRunner(modernHost, { sandbox: modernSandbox });
  assert.equal(modernRunner.launch(recipe, { mode: 'sandbox' }).ok, true);
  assert.equal(modernHost.V.sexStats.vagina.pregnancy.type, null);
  assert.equal(modernHost.V.sexStats.vagina.pregnancy.fetus.length, 0);
  assert.equal(modernHost.C.npc.Alex.pregnancy.enabled, undefined);
});

test('Slice 18 (Phase 3B runtime & compat guards): default V.index=0, ignore hidden footer links in empty fallback, speech_attitude getter, and WIP link fallback', () => {
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
  const widgetMod = require('../scripts/CE_StoryWidgetTrigger.js');

  // 1) V.index defaults to 0 when undefined and Array.isArray(V.NPCList), without overwriting explicit index, and sandbox exit restores undefined
  const idxHost = createMockHost({
    passages: ['Bedroom', 'Wolf Scene'],
    V: {
      passage: 'Bedroom',
      location: 'home',
      NPCList: [{ name: 'wolf', intro: 0 }],
    },
  });
  const idxSandbox = sandboxMod.createSandbox(idxHost);
  const idxRunner = runnerMod.createRunner(idxHost, { sandbox: idxSandbox });
  const baseIdxRecipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:default-index',
    title: 'Wolf Scene',
    titleZhCN: '狼群场景',
    interactionForm: 'random-encounter',
    groupId: 'loc:forest',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    allowCommit: true,
    trigger: { kind: 'passage', passage: 'Wolf Scene' },
    setup: { location: 'forest' },
  };
  assert.equal(idxHost.V.index, undefined);
  assert.equal(idxRunner.launch(baseIdxRecipe, { mode: 'sandbox' }).ok, true);
  assert.equal(idxHost.V.index, 0);
  assert.equal(idxSandbox.exit({ navigate: false }).ok, true);
  assert.equal(Object.hasOwn(idxHost.V, 'index'), false);

  idxHost.V.index = 2;
  assert.equal(idxRunner.launch(baseIdxRecipe, { mode: 'live' }).ok, true);
  assert.equal(idxHost.V.index, 2);

  // 2) installEmptyPassageFallbackHook injects continue link even when hidden #exportWarning has an <a>, and skips when a real visible <a> exists
  function makeMockPassageDom({ hasVisibleLink }) {
    const passageEl = new FakeElement('div');
    passageEl.className = 'passage';
    const exportWarn = new FakeElement('div');
    exportWarn.id = 'exportWarning';
    exportWarn.className = 'no-numberify hidden';
    const hiddenLink = new FakeElement('a');
    hiddenLink.textContent = 'Export';
    hiddenLink.closest = sel => (sel.includes('#exportWarning') || sel.includes('.hidden') ? exportWarn : null);
    hiddenLink.classList = { contains: () => false };
    exportWarn.appendChild(hiddenLink);
    passageEl.appendChild(exportWarn);

    const visibleLink = new FakeElement('a');
    if (hasVisibleLink) {
      visibleLink.textContent = 'Real Next';
      visibleLink.closest = () => null;
      visibleLink.classList = { contains: () => false };
      passageEl.appendChild(visibleLink);
    }

    const candidates = hasVisibleLink ? [hiddenLink, visibleLink] : [hiddenLink];
    passageEl.querySelector = sel => (sel.includes('.error') ? null : candidates[0] || null);
    passageEl.querySelectorAll = () => candidates;
    return passageEl;
  }

  const hostEmpty = createMockHost({ passages: ['Bedroom', 'Dance Job Docks'] });
  const emptyDom = makeMockPassageDom({ hasVisibleLink: false });
  hostEmpty.document.querySelector = sel => (sel.includes('.passage') ? emptyDom : null);
  const runnerEmpty = runnerMod.createRunner(hostEmpty, { sandbox: sandboxMod.createSandbox(hostEmpty) });
  assert.equal(runnerEmpty.launch({
    ...baseIdxRecipe,
    eventId: 'dol-0.5.13.8:passage:dance-job-docks',
    trigger: { kind: 'passage', passage: 'Dance Job Docks' },
  }, { mode: 'sandbox' }).ok, true);
  const fallbackWrap = emptyDom.children.find(c => c.className === 'ce-empty-passage-continue');
  assert.ok(fallbackWrap, 'hidden #exportWarning link must not block fallback continue link');
  assert.equal(fallbackWrap.children[0].attributes['data-passage'], 'Bedroom');

  const hostNonEmpty = createMockHost({ passages: ['Bedroom', 'Real Passage'] });
  const nonEmptyDom = makeMockPassageDom({ hasVisibleLink: true });
  hostNonEmpty.document.querySelector = sel => (sel.includes('.passage') ? nonEmptyDom : null);
  const runnerNonEmpty = runnerMod.createRunner(hostNonEmpty, { sandbox: sandboxMod.createSandbox(hostNonEmpty) });
  assert.equal(runnerNonEmpty.launch({
    ...baseIdxRecipe,
    eventId: 'dol-0.5.13.8:passage:real-passage',
    trigger: { kind: 'passage', passage: 'Real Passage' },
  }, { mode: 'sandbox' }).ok, true);
  assert.equal(nonEmptyDom.children.find(c => c.className === 'ce-empty-passage-continue'), undefined);

  // 3) installNpcClothesCompatGuard installs speech_attitude getter and redirects missing WIP Estate Manor links
  const seenLinkArgs = [];
  const wipLinkMacro = {
    handler() {
      seenLinkArgs.push(structuredClone(this.args));
    },
  };
  const compatHost = createMockHost({
    passages: ['Bedroom', 'Estate'],
    V: { passage: 'Bedroom', speech_attitude: 'meek' },
  });
  compatHost.Macro = { get: name => (name === 'link' ? wipLinkMacro : null) };
  widgetMod.installNpcClothesCompatGuard(compatHost);

  assert.equal(compatHost.speech_attitude, 'meek');
  compatHost.speech_attitude = 'bratty';
  assert.equal(compatHost.V.speech_attitude, 'bratty');

  compatHost.Macro.get('link').handler.call({ args: [{ text: 'Next', link: 'Estate Manor Approach Defeat' }] });
  compatHost.Macro.get('link').handler.call({ args: ['Next', 'Estate Manor Intro Entrance'] });
  compatHost.Macro.get('link').handler.call({ args: [{ text: 'Back', link: 'Bedroom' }] });
  assert.equal(seenLinkArgs[0][0].link, 'Estate');
  assert.equal(seenLinkArgs[1][1], 'Estate');
  assert.equal(seenLinkArgs[2][0].link, 'Bedroom');
});

test('Slice 19 (Phase 3C avery_mansion location default): applyLocationPreset initializes V.avery_mansion before <<npc "Avery" 1>> runs <<getNNPCClothes>> and preserves subsequent flags merge', () => {
  const widgetMod = require('../scripts/CE_StoryWidgetTrigger.js');
  const order = [];
  const makeAveryHost = () => {
    const host = createMockHost({
      passages: ['Bedroom'],
      V: {
        passage: 'Bedroom',
        NPCNameList: ['Avery'],
        NPCName: [{ nam: 'Avery', description: 'Avery', init: 0 }],
        NPCList: [],
        C: { npc: { Avery: { nam: 'Avery', init: 0 } } },
      },
    });
    host.setup = {
      NPCNameList: ['Avery'],
      baseNPC: { chastity: { penis: '', vagina: '', anus: '' }, skills: {}, pronouns: {}, traits: [] },
      baseNNPC: { init: 0 },
    };
    const macros = {
      clearnpc: {
        handler() {
          host.V.NPCList = [];
        },
      },
      personselect: {
        handler() {
          host.V.index = Number(this.args?.[0] ?? 0);
        },
      },
      npc: {
        handler() {
          const name = this.args?.[0];
          const slot = Number(this.args?.[1] ?? 1) - 1;
          order.push(`npc:${name}:${slot}`);
          // Simulate DoL <<initnpc Avery>> -> <<getNNPCClothes Avery>>:
          // DoL reads $avery_mansion.schedule directly when $location is "avery_mansion".
          host.V.NPCName[0].init = 1;
          host.V.NPCName[0].gender = 'm';
          const clothes = (host.V.location === 'avery_mansion' && host.V.avery_mansion.schedule === 'sleep')
            ? { lower: { name: 'pyjama bottoms' }, upper: { name: 'pyjama shirt' } }
            : { lower: { name: 'slacks' }, upper: { name: 'formal shirt' } };
          host.V.NPCName[0].clothes = clothes;
          host.V.C.npc.Avery.clothes = structuredClone(clothes);
          host.V.NPCList[slot] = {
            fullDescription: name,
            pronoun: 'm',
            gender: 'm',
            clothes: structuredClone(clothes),
          };
        },
      },
    };
    host.Macro = { get: name => macros[name] || null };
    host.SugarCube.Macro = host.Macro;
    host.Wikifier = function MockWikifier(_el, text) {
      const m = /<<(\w+)(?:\s+([^>]*))?>>/.exec(text || '');
      if (!m) return;
      const macro = macros[m[1]];
      if (!macro) return;
      const rawArgs = (m[2] || '').trim().match(/"[^"]*"|\S+/g) || [];
      const args = rawArgs.map(tok => (tok.startsWith('"') ? JSON.parse(tok) : (/^-?\d+$/.test(tok) ? Number(tok) : tok)));
      macro.handler.call({ args });
    };
    return host;
  };

  // String form: 'avery_mansion'
  const host = makeAveryHost();
  widgetMod.applyLocationPreset('avery_mansion', { host, vars: host.V });
  assert.equal(host.V.location, 'avery_mansion');
  assert.deepEqual(host.V.avery_mansion, { schedule: 'work' });

  widgetMod.applyNpcsPreset({
    Avery: { init: 1, love: 75 },
    0: { name: 'Avery', pronoun: 'm', gender: 'm' },
  }, { host, vars: host.V });
  widgetMod.applyFlagsPreset({
    avery_mansion: { days_absent: 0, study_secret: 1 },
  }, { host, vars: host.V });

  assert.deepEqual(order, ['npc:Avery:0']);
  assert.equal(host.V.NPCList[0]?.clothes?.lower?.name, 'slacks');
  assert.equal(host.V.C.npc.Avery.love, 75);
  assert.equal(host.V.avery_mansion.schedule, 'work');
  assert.equal(host.V.avery_mansion.study_secret, 1);

  // Plain-object form: { location: 'avery_mansion' } and preservation when V.avery_mansion already exists
  const objHost = makeAveryHost();
  widgetMod.applyLocationPreset({ location: 'avery_mansion' }, { host: objHost, vars: objHost.V });
  assert.equal(objHost.V.location, 'avery_mansion');
  assert.deepEqual(objHost.V.avery_mansion, { schedule: 'work' });

  const presetHost = makeAveryHost();
  presetHost.V.avery_mansion = { schedule: 'sleep', custom: 1 };
  widgetMod.applyLocationPreset('avery_mansion', { host: presetHost, vars: presetHost.V });
  widgetMod.applyNpcsPreset({ 0: { name: 'Avery', pronoun: 'm', gender: 'm' } }, { host: presetHost, vars: presetHost.V });
  assert.equal(presetHost.V.avery_mansion.custom, 1);
  assert.equal(presetHost.V.NPCList[0]?.clothes?.lower?.name, 'pyjama bottoms');

  // flags.farm / flags.farm_work default hydration (both boolean `true` and partial object merge)
  const farmHost = createMockHost({ passages: ['Bedroom'] });
  widgetMod.applyFlagsPreset({ farm: true, farm_work: true }, { host: farmHost, vars: farmHost.V });
  assert.equal(farmHost.V.farm.beasts.pigs, 3);
  assert.equal(farmHost.V.farm.milking.caught, false);
  assert.equal(farmHost.V.farm_work.horse.genitals, 'penis');
  assert.equal(farmHost.V.farm_work.cattle.genitals, 'vagina');
  assert.equal(farmHost.V.farm_work.alex, 'still');

  const partialFarmHost = createMockHost({ passages: ['Bedroom'] });
  partialFarmHost.V.farm = { beasts: { horses: 5 } };
  widgetMod.applyFlagsPreset({
    farm: { stage: 6, wall: 0 },
    farm_work: { cattle_need: 3 },
  }, { host: partialFarmHost, vars: partialFarmHost.V });
  assert.equal(partialFarmHost.V.farm.beasts.horses, 5);
  assert.equal(partialFarmHost.V.farm.beasts.pigs, 3);
  assert.equal(partialFarmHost.V.farm.wall, 0);
  assert.equal(partialFarmHost.V.farm.stage, 6);
  assert.equal(partialFarmHost.V.farm_work.cattle_need, 3);
  assert.equal(partialFarmHost.V.farm_work.horse.gender, 'm');

  // flags.mine mirrors DoL <<mine_init>> by initializing V.prof.pickaxe = 0 without overwriting existing values
  const mineHost = createMockHost({ passages: ['Bedroom'] });
  widgetMod.applyFlagsPreset({ mine: true }, { host: mineHost, vars: mineHost.V });
  assert.deepEqual(mineHost.V.mine.gemPool, []);
  assert.equal(mineHost.V.prof.pickaxe, 0);

  const partialMineHost = createMockHost({ passages: ['Bedroom'] });
  widgetMod.applyFlagsPreset({ mine: { hope: 5 } }, { host: partialMineHost, vars: partialMineHost.V });
  assert.equal(partialMineHost.V.mine.hope, 5);
  assert.equal(partialMineHost.V.prof.pickaxe, 0);

  const skilledMineHost = createMockHost({ passages: ['Bedroom'] });
  skilledMineHost.V.prof = { pickaxe: 250 };
  widgetMod.applyFlagsPreset({ mine: { hope: 8 } }, { host: skilledMineHost, vars: skilledMineHost.V });
  assert.equal(skilledMineHost.V.mine.hope, 8);
  assert.equal(skilledMineHost.V.prof.pickaxe, 250);
});
