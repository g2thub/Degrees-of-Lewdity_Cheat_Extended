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
    if (!child) return child;
    if (child.tagName === 'FRAGMENT') {
      for (const item of [...child.children]) this.appendChild(item);
      return child;
    }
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

  querySelector(selector) {
    if (selector === '.passage') {
      return findAll(this, node => hasClass(node, 'passage'))[0] || null;
    }
    if (selector.startsWith('#')) {
      const targetId = selector.slice(1);
      return findAll(this, node => node.id === targetId)[0] || null;
    }
    return null;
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

function createSugarCubeMockHost(overrides = {}) {
  const passagesMap = new Map();
  for (const item of overrides.passages || ['Bedroom']) {
    if (typeof item === 'string') {
      passagesMap.set(item, { title: item, text: '' });
    } else {
      passagesMap.set(item.title, { title: item.title, text: item.text || '' });
    }
  }

  const played = [];
  const executedEvents = [];
  const listeners = new Map();
  const oneListeners = new Map();
  const timeCalls = [];
  let randomFallbackCalls = 0;

  const body = new FakeElement('body');
  const passagesContainer = new FakeElement('div');
  passagesContainer.id = 'passages';
  const activePassageEl = new FakeElement('div');
  activePassageEl.className = 'passage';
  passagesContainer.appendChild(activePassageEl);
  body.appendChild(passagesContainer);

  const document = {
    body,
    createElement: tag => new FakeElement(tag),
    createDocumentFragment: () => new FakeElement('FRAGMENT'),
    getElementById: id => findAll(body, node => node.id === id)[0] || null,
  };

  const baseNpcNames = [
    'Avery', 'Bailey', 'Briar', 'Charlie', 'Darryl', 'Doren', 'Eden', 'Gwylan',
    'Harper', 'Jordan', 'Kylar', 'Landry', 'Leighton', 'Mason', 'Morgan', 'River',
    'Robin', 'Sam', 'Sirris', 'Whitney', 'Winter', 'Black Wolf', 'Niki', 'Quinn',
    'Remy', 'Alex', 'Great Hawk', 'Wren', 'Sydney', 'Ivory Wraith', 'Zephyr', 'Night Monster',
  ];

  const variables = structuredClone(overrides.V || {
    passage: 'Bedroom',
    location: 'home',
    bus: 'home',
    weather: 'clear',
    outside: 0,
    inwater: 0,
    timeStamp: 36000,
    daystate: 'day',
    money: 500,
    exposed: 0,
    player: { penisExist: false, vaginaExist: true },
    worn: {
      upper: { name: 't-shirt', type: ['normal'], integrity: 100, exposed: 0 },
      lower: { name: 'jeans', type: ['normal'], integrity: 100, exposed: 0 },
      under_upper: { name: 'naked', type: ['naked'], integrity: 0, exposed: 1 },
      under_lower: { name: 'plain panties', type: ['normal'], integrity: 100, exposed: 0 },
      handheld: { name: 'naked', type: ['naked'], integrity: 0 },
      genitals: { name: 'naked', type: ['naked'], integrity: 0 },
    },
    wardrobe: {
      upper: [],
      lower: [],
      genitals: [],
      handheld: [],
    },
    outfit: [],
    NPCNameList: [...baseNpcNames],
    NPCName: baseNpcNames.map(nam => ({
      nam,
      description: nam,
      love: 0,
      lust: 0,
      rage: 0,
      dom: 0,
      trust: 0,
      init: 0,
      state: '',
      purity: 0,
      corruption: 0,
    })),
    NPCList: [],
    foodstuff: {},
    plants_known: [],
    fishing: { currentBait: undefined, autoRebait: false, locationsFound: [] },
    feats: { locked: false, currentSave: {}, allSaves: {} },
  });

  const temporary = structuredClone(overrides.T || { initialTemp: 'keep' });
  const state = {
    active: { title: variables.passage || 'Bedroom' },
    get passage() { return state.active.title; },
    variables,
    temporary,
  };

  const C = { npc: {} };
  for (let i = 0; i < baseNpcNames.length; i += 1) {
    const npcName = baseNpcNames[i];
    Object.defineProperty(C.npc, npcName, {
      enumerable: true,
      get: () => state.variables.NPCName[i],
      set: val => { state.variables.NPCName[i] = val; },
    });
  }

  class DateTime {
    constructor(year = 2022, month = 9, day = 4, hour = 0, minute = 0, second = 0) {
      if (arguments.length === 1) {
        const ts = typeof year === 'number' ? year : year.timeStamp;
        const d = new Date(Date.UTC(2022, 8, 4, 7, 0, 0) + (ts * 1000));
        this.year = d.getUTCFullYear();
        this.month = d.getUTCMonth() + 1;
        this.day = d.getUTCDate();
        this.hour = d.getUTCHours();
        this.minute = d.getUTCMinutes();
        this.second = d.getUTCSeconds();
        this.timeStamp = ts;
      } else {
        const base = Date.UTC(2022, 8, 4, 7, 0, 0);
        const target = Date.UTC(year, month - 1, day, hour, minute, second);
        this.year = year;
        this.month = month;
        this.day = day;
        this.hour = hour;
        this.minute = minute;
        this.second = second;
        this.timeStamp = Math.floor((target - base) / 1000);
      }
    }
    get weekDay() {
      const d = new Date(Date.UTC(this.year, this.month - 1, this.day));
      return d.getUTCDay() + 1;
    }
    get dayState() {
      if (this.hour < 6) return 'night';
      if (this.hour < 9) return 'dawn';
      if (this.hour < 18) return 'day';
      if (this.hour < 21) return 'dusk';
      return 'night';
    }
  }

  let currentDate = new DateTime(variables.timeStamp || 0);
  const Time = {
    get date() { return currentDate; },
    get year() { return currentDate.year; },
    get month() { return currentDate.month; },
    get monthDay() { return currentDate.day; },
    get hour() { return currentDate.hour; },
    get minute() { return currentDate.minute; },
    get weekDay() { return currentDate.weekDay; },
    get dayState() { return currentDate.dayState; },
    set(ts = state.variables.timeStamp) {
      if (ts instanceof DateTime) {
        state.variables.timeStamp = ts.timeStamp;
        currentDate = ts;
      } else {
        state.variables.timeStamp = ts;
        currentDate = new DateTime(ts);
      }
      timeCalls.push(state.variables.timeStamp);
    },
    setDate(dt) {
      Time.set(dt);
    },
    setTime(hour, minute = 0) {
      Time.setDate(new DateTime(currentDate.year, currentDate.month, currentDate.day, hour, minute, 0));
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
        for (const key of [...oneListeners.keys()]) {
          if (key === event || key.startsWith(event + '.')) oneListeners.delete(key);
        }
      } else {
        listeners.set(event, (listeners.get(event) || []).filter(item => item !== handler));
        oneListeners.set(event, (oneListeners.get(event) || []).filter(item => item !== handler));
      }
      return this;
    },
    on(event, handler) {
      const list = listeners.get(event) || [];
      list.push(handler);
      listeners.set(event, list);
      return this;
    },
    one(event, handler) {
      const list = oneListeners.get(event) || [];
      list.push(handler);
      oneListeners.set(event, list);
      return this;
    },
  });

  const emit = (event, payload) => {
    const evtObj = { type: event, ...(payload && typeof payload === 'object' ? payload : {}) };
    for (const [key, handlers] of [...listeners.entries()]) {
      if (key === event || key.startsWith(event + '.')) {
        for (const handler of [...handlers]) handler(evtObj, payload);
      }
    }
    for (const [key, handlers] of [...oneListeners.entries()]) {
      if (key === event || key.startsWith(event + '.')) {
        oneListeners.delete(key);
        for (const handler of [...handlers]) handler(evtObj, payload);
      }
    }
  };

  function rollWeightedRandomFromArray(items) {
    randomFallbackCalls += 1;
    return items.find(el => el && Number(el.weight) > 0) || null;
  }

  const macros = new Map();
  macros.set('cleareventpool', {
    name: 'cleareventpool',
    handler() {
      state.temporary.eventpool = [];
    },
  });
  macros.set('addinlineevent', {
    name: 'addinlineevent',
    handler(name, weight = 1, content = '') {
      state.temporary.eventpool.push({ name, weight, content });
    },
  });
  macros.set('addevent', {
    name: 'addevent',
    handler(widget, weight = 1) {
      state.temporary.eventpool.push({ name: widget, weight, content: `<<${widget}>>` });
    },
  });
  macros.set('runeventpool', {
    name: 'runeventpool',
    handler() {
      let pick;
      if (state.variables.eventPoolOverride !== undefined) {
        pick = state.temporary.eventpool.find(e => e.name === state.variables.eventPoolOverride);
        delete state.variables.eventPoolOverride;
      }
      if (!pick) pick = host.rollWeightedRandomFromArray(state.temporary.eventpool);
      if (!pick) throw new Error('Event pool is empty');
      executedEvents.push(pick.name);
      runWiki(this.output, pick.content);
    },
  });

  if (overrides.widgets) {
    for (const [name, fn] of Object.entries(overrides.widgets)) {
      macros.set(name, { name, handler: fn });
    }
  }

  const Macro = {
    has: name => macros.has(name),
    get: name => macros.get(name) || null,
    add(name, def) { macros.set(name, { name, ...def }); },
  };

  const Config = {
    passages: {
      onProcess: overrides.onProcess || null,
    },
  };

  function runWiki(outputEl, text) {
    if (typeof overrides.onWiki === 'function') {
      const handled = overrides.onWiki(outputEl, text, host);
      if (handled === true) return;
    }
    const macroMatches = [...String(text || '').matchAll(/<<([A-Za-z0-9_-]+)(?:\s+([^>]*))?>>/g)];
    if (macroMatches.length === 0) {
      if (outputEl && typeof outputEl.appendChild === 'function') {
        const span = document.createElement('span');
        span.textContent = String(text || '');
        outputEl.appendChild(span);
      }
      return;
    }
    for (const match of macroMatches) {
      const macroName = match[1];
      const rawArgs = (match[2] || '').trim();
      const args = rawArgs
        ? [...rawArgs.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map(m => m[1] ?? m[2] ?? m[3])
        : [];
      const macroDef = macros.get(macroName);
      if (macroDef && typeof macroDef.handler === 'function') {
        macroDef.handler.apply({ output: outputEl, args }, args);
      }
    }
  }

  function Wikifier(outputEl, text) {
    runWiki(outputEl, text);
  }
  Wikifier.wikifyEval = text => {
    const frag = document.createDocumentFragment();
    runWiki(frag, text);
    return frag;
  };

  const General = {
    linkOverride(map) {
      jQuery(document).one(':passageoverride', (_, passageArgs) => {
        if (Object.hasOwn(map, passageArgs.name)) {
          passageArgs.name = map[passageArgs.name];
        }
      });
    },
  };

  const Story = {
    has: title => passagesMap.has(title),
    get: title => passagesMap.get(title),
  };

  const Engine = {
    play(rawTitle) {
      const passageArgs = { name: rawTitle };
      emit(':passageoverride', passageArgs);
      const title = passageArgs.name;
      played.push(title);
      state.active.title = title;
      for (const key of Object.keys(state.temporary)) delete state.temporary[key];
      const passageObj = { title, text: passagesMap.get(title)?.text || '' };
      emit(':passageinit', { passage: passageObj });
      if (typeof Config.passages.onProcess === 'function') {
        passageObj.text = Config.passages.onProcess(passageObj) ?? passageObj.text;
      }
      emit(':passagestart', { passage: passageObj });
      activePassageEl.innerHTML = '';
      if (typeof overrides.onPlay === 'function') {
        const res = overrides.onPlay(title, host, activePassageEl);
        if (res === false) return false;
      }
      if (passageObj.text) {
        runWiki(activePassageEl, passageObj.text);
      }
      emit(':passagedisplay', { passage: passageObj });
      return undefined;
    },
  };

  const host = {
    StartConfig: { version: '0.5.13.8' },
    setup: {
      NPCNameList: [...baseNpcNames],
      clothes: overrides.clothes || {
        handheld: [
          { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0 },
          { name: 'fishing rod', variable: 'fishingrod', type: ['fishing_rod'], integrity: 100, integrity_max: 100 },
        ],
        upper: [
          { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0 },
          { name: 'school shirt', variable: 'schoolshirt', type: ['school', 'normal'], integrity: 200, exposed: 0 },
        ],
        lower: [
          { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0 },
          { name: 'school shorts', variable: 'schoolshorts', type: ['school', 'normal'], integrity: 200, exposed: 0 },
        ],
      },
      foodstuff: {
        apple: { name: 'apple', plural: 'apples' },
        baitfish: { name: 'baitfish', plural: 'baitfish' },
      },
    },
    document,
    jQuery,
    SugarCube: { Story, Engine, State: state, Macro, Wikifier, Config },
    Story,
    Engine,
    State: state,
    Macro,
    Wikifier,
    Config,
    Time,
    DateTime,
    C,
    General,
    rollWeightedRandomFromArray,
    played,
    executedEvents,
    get randomFallbackCalls() { return randomFallbackCalls; },
    timeCalls,
    emit,
    passagesMap,
  };
  Object.defineProperty(host, 'V', { get: () => state.variables, enumerable: true });
  Object.defineProperty(host, 'T', { get: () => state.temporary, enumerable: true });
  return host;
}

test('Slice 1: CEStoryPoolPin mounts via :storyready, registers in boot.json before CEStoryRecipeRunner, and deterministically triggers pinned passage & widget pools', () => {
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const poolPinMod = require('../scripts/CE_StoryPoolPin.js');
  const widgetMod = require('../scripts/CE_StoryWidgetTrigger.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
  const boot = JSON.parse(fs.readFileSync(path.join(ROOT, 'boot.json'), 'utf8'));

  const idxSandbox = boot.scriptFileList.indexOf('scripts/CE_StorySandbox.js');
  const idxPoolPin = boot.scriptFileList.indexOf('scripts/CE_StoryPoolPin.js');
  const idxWidget = boot.scriptFileList.indexOf('scripts/CE_StoryWidgetTrigger.js');
  const idxRunner = boot.scriptFileList.indexOf('scripts/CE_StoryRecipeRunner.js');
  assert.notEqual(idxPoolPin, -1);
  assert.notEqual(idxWidget, -1);
  assert.ok(idxSandbox < idxPoolPin && idxPoolPin < idxRunner);
  assert.ok(idxSandbox < idxWidget && idxWidget < idxRunner);

  let whitneyCondition = true;
  const host = createSugarCubeMockHost({
    passages: [
      'Bedroom',
      { title: 'Fishing Pier Wait Loop', text: '<<fishingPierPool>>' },
    ],
    widgets: {
      fishingPierPool() {
        host.Macro.get('cleareventpool').handler.call(this);
        host.Macro.get('addinlineevent').handler.call(this, 'trash', 5, 'Trash catch text');
        if (whitneyCondition) {
          host.Macro.get('addinlineevent').handler.call(this, 'whitneyArrive', 0.6, 'Whitney arrives at pier');
        }
        host.Macro.get('addinlineevent').handler.call(this, 'wait', 10, 'Waiting silently');
        host.Macro.get('runeventpool').handler.call(this);
      },
      eventsstreet() {
        host.Macro.get('cleareventpool').handler.call(this);
        host.Macro.get('addevent').handler.call(this, 'thugWander', 5);
        host.Macro.get('addevent').handler.call(this, 'thugAmbush', 0.5);
        host.Macro.get('runeventpool').handler.call(this);
      },
      thugWander() {
        const el = host.document.createElement('p');
        el.textContent = 'Thug wanders past';
        this.output.appendChild(el);
      },
      thugAmbush() {
        const el = host.document.createElement('p');
        el.textContent = 'Thug ambushes you!';
        this.output.appendChild(el);
      },
    },
  });

  // :storyready retry mounting when host.setup is initially absent (including CEStoryRecipeRunner)
  const savedSetup = host.setup;
  delete host.setup;
  assert.equal(sandboxMod.register(host), false);
  assert.equal(poolPinMod.register(host), false);
  assert.equal(widgetMod.register(host), false);
  assert.equal(runnerMod.register(host), false);
  host.setup = {
    ...savedSetup,
    CEStoryRecipeSchema: schema,
    CEStoryVersionPolicy: policy,
  };
  host.emit(':storyready');
  assert.ok(host.setup.CEStorySandbox);
  assert.ok(host.setup.CEStoryPoolPin);
  assert.ok(host.setup.CEStoryWidgetTrigger);
  assert.ok(host.setup.CEStoryRecipeRunner);

  const runner = host.setup.CEStoryRecipeRunner;

  // Case A: Passage pool deterministic hit in sandbox mode
  const beforeVars = sandboxMod.cloneValue(host.V);
  const pierRecipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:fishing:pier-whitney-arrive',
    title: 'Whitney Pier Arrive',
    interactionForm: 'named-npc',
    groupId: 'npc:whitney',
    tags: ['fishing'],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', poolPassage: 'Fishing Pier Wait Loop', pinId: 'whitneyArrive' },
    setup: { location: 'pier' },
    allowCommit: true,
  };
  const pierResult = runner.launch(pierRecipe);
  assert.equal(pierResult.ok, true);
  assert.equal(host.randomFallbackCalls, 0);
  assert.deepEqual(host.executedEvents, ['whitneyArrive']);
  assert.equal(host.V.eventPoolOverride, undefined);
  assert.match(findAll(host.document.getElementById('passages'), () => true).map(n => n.textContent).join(' '), /Whitney arrives at pier/);
  assert.equal(runner.getSandbox().exit().ok, true);
  assert.deepEqual(host.V, beforeVars);

  // Case B: Widget pool deterministic hit in live mode
  host.executedEvents.length = 0;
  const streetRecipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:street:thug-ambush',
    title: 'Thug Ambush',
    interactionForm: 'random-encounter',
    groupId: 'loc:street',
    tags: ['bailey-thugs'],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', poolWidget: 'eventsstreet', poolEventId: 'thugAmbush' },
    setup: { location: 'town' },
    allowCommit: true,
  };
  const streetResult = runner.launch(streetRecipe);
  assert.equal(streetResult.ok, true);
  assert.equal(host.randomFallbackCalls, 0);
  assert.deepEqual(host.executedEvents, ['thugAmbush']);
  assert.equal(host.V.eventPoolOverride, undefined);
  assert.equal(host.V.location, 'town');
  assert.match(findAll(host.document.getElementById('passages'), () => true).map(n => n.textContent).join(' '), /Thug ambushes you!/);
});

test('Slice 2: pool-pin Fail-Closed aborts on absent target with diagnostics, never runs random fallback, cleans V.eventPoolOverride, and rolls back sandbox & live snapshots', () => {
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  // Case A: Passage pool with text (preflight detects outer <<if>> exclusion BEFORE Engine.play navigates) in sandbox
  const hostA = createSugarCubeMockHost({
    passages: [
      'Bedroom',
      { title: 'Fishing Pier Wait Loop', text: '<<fishingPierPool>>' },
    ],
    widgets: {
      fishingPierPool() {
        hostA.V.sideMutationBeforePool = 'must-rollback';
        hostA.Macro.get('cleareventpool').handler.call(this);
        hostA.Macro.get('addinlineevent').handler.call(this, 'trash', 5, 'Trash catch text');
        if (hostA.V.allowWhitneyBet === true) {
          hostA.Macro.get('addinlineevent').handler.call(this, 'whitneyBet', 1, 'Whitney Bet');
        }
        hostA.Macro.get('addinlineevent').handler.call(this, 'wait', 10, 'Wait');
        hostA.Macro.get('runeventpool').handler.call(this);
      },
    },
  });

  const runnerA = runnerMod.createRunner(hostA);
  const beforeVarsA = sandboxMod.cloneValue(hostA.V);
  const beforeTempsA = sandboxMod.cloneValue(hostA.T);

  const failPreflight = runnerA.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:fishing:pier-whitney-bet',
    title: 'Whitney Pier Bet',
    interactionForm: 'named-npc',
    groupId: 'npc:whitney',
    tags: ['fishing'],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', poolPassage: 'Fishing Pier Wait Loop', pinId: 'whitneyBet' },
    setup: { location: 'pier', variables: { money: 9999 } },
    allowCommit: true,
  });

  assert.equal(failPreflight.ok, false);
  assert.equal(failPreflight.reason, 'launch-failed');
  assert.equal(failPreflight.detailReason, 'pool-pin-target-absent');
  assert.equal(failPreflight.rolledBack, true);
  assert.deepEqual(failPreflight.diagnostic, {
    code: 'pool-pin-target-absent',
    pinId: 'whitneyBet',
    poolPassage: 'Fishing Pier Wait Loop',
    availablePoolIds: ['trash', 'wait'],
  });
  assert.deepEqual(failPreflight.diagnostics, [failPreflight.diagnostic]);
  assert.equal(hostA.randomFallbackCalls, 0);
  assert.deepEqual(hostA.executedEvents, []);
  assert.deepEqual(hostA.played, []);
  assert.equal(Object.hasOwn(hostA.V, 'eventPoolOverride'), false);
  assert.equal(runnerA.getSandbox().isActive(), false);
  assert.deepEqual(hostA.V, beforeVarsA);
  assert.deepEqual(hostA.T, beforeTempsA);

  // Case B: Passage pool without passage text (runs via Engine.play) misses target in sandbox -> still fail-closed & rolled back
  const hostB = createSugarCubeMockHost({
    passages: ['Bedroom', 'Fishing Pier Wait Loop'],
    onPlay(title) {
      if (title !== 'Fishing Pier Wait Loop') return;
      hostB.V.money = 1;
      hostB.Macro.get('cleareventpool').handler.call({ output: null });
      hostB.Macro.get('addinlineevent').handler.call({ output: null }, 'trash', 5, 'Trash');
      hostB.Macro.get('addinlineevent').handler.call({ output: null }, 'wait', 10, 'Wait');
      hostB.Macro.get('runeventpool').handler.call({ output: null });
    },
  });
  const runnerB = runnerMod.createRunner(hostB);
  const beforeVarsB = sandboxMod.cloneValue(hostB.V);
  const failPlay = runnerB.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:fishing:pier-whitney-bet',
    title: 'Whitney Pier Bet',
    interactionForm: 'named-npc',
    groupId: 'npc:whitney',
    tags: ['fishing'],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', poolPassage: 'Fishing Pier Wait Loop', pinId: 'whitneyBet' },
    setup: { location: 'pier' },
    allowCommit: true,
  });
  assert.equal(failPlay.ok, false);
  assert.equal(failPlay.detailReason, 'pool-pin-target-absent');
  assert.equal(failPlay.rolledBack, true);
  assert.equal(failPlay.diagnostic.code, 'pool-pin-target-absent');
  assert.deepEqual(failPlay.diagnostic.availablePoolIds, ['trash', 'wait']);
  assert.equal(hostB.randomFallbackCalls, 0);
  assert.deepEqual(hostB.executedEvents, []);
  assert.equal(Object.hasOwn(hostB.V, 'eventPoolOverride'), false);
  assert.equal(runnerB.getSandbox().isActive(), false);
  assert.equal(hostB.State.active.title, 'Bedroom');
  assert.deepEqual(hostB.V, beforeVarsB);

  // Case C: Widget pool miss in LIVE mode -> aborts before random fallback and rolls back live snapshot
  const hostC = createSugarCubeMockHost({
    passages: ['Bedroom'],
    widgets: {
      eventsstreet() {
        hostC.V.mutatedInWidget = true;
        hostC.Macro.get('cleareventpool').handler.call(this);
        hostC.Macro.get('addevent').handler.call(this, 'thugWander', 5);
        hostC.Macro.get('runeventpool').handler.call(this);
      },
      thugWander() {
        hostC.executedEvents.push('thugWander-body');
      },
    },
  });
  const runnerC = runnerMod.createRunner(hostC);
  const beforeVarsC = sandboxMod.cloneValue(hostC.V);
  const beforeTempsC = sandboxMod.cloneValue(hostC.T);

  const failLiveWidget = runnerC.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:street:thug-ambush',
    title: 'Thug Ambush',
    interactionForm: 'random-encounter',
    groupId: 'loc:street',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', poolWidget: 'eventsstreet', poolEventId: 'thugAmbush' },
    setup: { location: 'town', variables: { money: 123, 'rentThug.anger': 3 } },
    allowCommit: true,
  });

  assert.equal(failLiveWidget.ok, false);
  assert.equal(failLiveWidget.mode, 'live');
  assert.equal(failLiveWidget.detailReason, 'pool-pin-target-absent');
  assert.equal(failLiveWidget.rolledBack, true);
  assert.deepEqual(failLiveWidget.diagnostic, {
    code: 'pool-pin-target-absent',
    pinId: 'thugAmbush',
    poolPassage: 'eventsstreet',
    availablePoolIds: ['thugWander'],
  });
  assert.equal(hostC.randomFallbackCalls, 0);
  assert.deepEqual(hostC.executedEvents, []);
  assert.equal(Object.hasOwn(hostC.V, 'eventPoolOverride'), false);
  assert.deepEqual(hostC.V, beforeVarsC);
  assert.deepEqual(hostC.T, beforeTempsC);

  // Case D: Host without Macro.get('runeventpool') still blocked via rollWeightedRandomFromArray + post-check
  const hostD = createSugarCubeMockHost({
    passages: ['Bedroom', 'NoMacroPool'],
    onPlay(title) {
      if (title !== 'NoMacroPool') return;
      hostD.T.eventpool = [{ name: 'wrongEvent', weight: 1, content: 'wrong' }];
      const picked = hostD.rollWeightedRandomFromArray(hostD.T.eventpool);
      if (picked) hostD.executedEvents.push(picked.name);
    },
  });
  hostD.Macro = { has: () => false, get: () => null };
  hostD.SugarCube.Macro = hostD.Macro;
  const runnerD = runnerMod.createRunner(hostD);
  const failNoMacro = runnerD.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:no-macro-pool',
    title: 'No Macro Pool',
    interactionForm: 'random-encounter',
    groupId: 'loc:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', poolPassage: 'NoMacroPool', pinId: 'targetEvent' },
    setup: {},
    allowCommit: true,
  });
  assert.equal(failNoMacro.ok, false);
  assert.equal(failNoMacro.detailReason, 'pool-pin-target-absent');
  assert.equal(failNoMacro.rolledBack, true);
  assert.deepEqual(failNoMacro.diagnostic.availablePoolIds, ['wrongEvent']);
  assert.deepEqual(hostD.executedEvents, []);
  assert.equal(hostD.randomFallbackCalls, 0);

  // Case E: inspect diagnostics for missing pool container and missing Wikifier
  const missingInspect = runnerA.inspect({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:missing-pool',
    title: 'Missing Pool',
    interactionForm: 'random-encounter',
    groupId: 'loc:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', poolWidget: 'nonExistentPoolWidget', pinId: 'foo' },
    setup: {},
    allowCommit: true,
  });
  assert.equal(missingInspect.ok, false);
  assert.equal(missingInspect.diagnostics[0].code, 'pool-container-unavailable');

  const noWikiHost = createSugarCubeMockHost({ passages: ['Bedroom'] });
  delete noWikiHost.Wikifier;
  delete noWikiHost.SugarCube.Wikifier;
  noWikiHost.Macro.add('eventsstreet', { handler() {} });
  const noWikiRunner = runnerMod.createRunner(noWikiHost);
  const noWikiInspect = noWikiRunner.inspect({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:no-wiki',
    title: 'No Wiki',
    interactionForm: 'random-encounter',
    groupId: 'loc:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', poolWidget: 'eventsstreet', pinId: 'foo' },
    setup: {},
    allowCommit: true,
  });
  assert.equal(noWikiInspect.ok, false);
  assert.equal(noWikiInspect.diagnostics[0].code, 'wikifier-unavailable');
});

test('Slice 3: widget container triggers execute nightmareCheck (with General.linkOverride), ear-slime sleep events, and passouttemperature cleanly in sandbox & live modes', () => {
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  // Case A: Nightmare widget with General.linkOverride + nested $frozenValues inside sandbox
  const hostNightmare = createSugarCubeMockHost({
    passages: ['Bedroom', 'Bed', 'Sleep', 'Nightmare Harper'],
    onPlay(title) {
      if (title === 'Nightmare Harper') {
        hostNightmare.V.frozenValues = { nightmareFreeze: true };
        hostNightmare.V.statFreeze = true;
        hostNightmare.V.activeNightmare = 'Harper';
      }
    },
    widgets: {
      nightmareCheck(nextPassage) {
        if (hostNightmare.V.nightmares > 0 && hostNightmare.V.controlled === 0 && !hostNightmare.V.nightmareTimer) {
          hostNightmare.V.nightmareNext = 'Nightmare Harper';
          hostNightmare.V.nightmareRedirect = nextPassage;
          hostNightmare.V.nightmareExit = hostNightmare.V.passage;
          hostNightmare.General.linkOverride({ [nextPassage]: hostNightmare.V.nightmareNext });
        }
      },
    },
  });

  const runnerA = runnerMod.createRunner(hostNightmare);
  const beforeVarsA = sandboxMod.cloneValue(hostNightmare.V);
  const nightmareRes = runnerA.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:nightmare:harper-widget',
    title: 'Nightmare Check Harper',
    interactionForm: 'physiology-supernatural',
    groupId: 'state:nightmares',
    tags: ['nightmare'],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R2',
    gameVersion: '0.5.13.8',
    trigger: {
      kind: 'widget',
      widgetName: 'nightmareCheck',
      widgetArgs: ['Sleep'],
      containerPassage: 'Bed',
      followOverride: true,
    },
    setup: {
      variables: { nightmares: 1, controlled: 0, nightmareTimer: 0 },
    },
    allowCommit: false,
  });

  assert.equal(nightmareRes.ok, true);
  assert.equal(hostNightmare.State.active.title, 'Nightmare Harper');
  assert.deepEqual(hostNightmare.played, ['Nightmare Harper']);
  assert.equal(hostNightmare.V.nightmareExit, 'Bed');
  assert.equal(hostNightmare.V.activeNightmare, 'Harper');
  assert.equal(runnerA.getSandbox().exit().ok, true);
  assert.deepEqual(hostNightmare.V, beforeVarsA);
  assert.equal(hostNightmare.State.active.title, 'Bedroom');

  // Case B: Ear slime preWidget + widget container in live mode
  const hostSlime = createSugarCubeMockHost({
    passages: ['Bedroom', 'Sleep'],
    widgets: {
      setSlimeSleepEvents() {
        hostSlime.V.earSlimeEvent = 'go commando';
      },
      slimeSleepEvents() {
        const el = hostSlime.document.createElement('p');
        el.textContent = `The slime commands you to ${hostSlime.V.earSlimeEvent}. [Obey] [Defy]`;
        this.output.appendChild(el);
      },
    },
  });
  const runnerB = runnerMod.createRunner(hostSlime);
  const slimeRes = runnerB.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:ear-slime:sleep-commands',
    title: 'Ear Slime Sleep Commands',
    interactionForm: 'physiology-supernatural',
    groupId: 'state:ear-slime',
    tags: ['ear-slime'],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: {
      kind: 'widget',
      preWidgets: ['setSlimeSleepEvents'],
      widgetName: 'slimeSleepEvents',
      containerPassage: 'Sleep',
    },
    setup: {
      variables: { 'earSlime.startedThreats': true },
    },
    allowCommit: true,
  });
  assert.equal(slimeRes.ok, true);
  assert.equal(slimeRes.mode, 'live');
  assert.equal(hostSlime.V.earSlimeEvent, 'go commando');
  assert.match(findAll(hostSlime.document.getElementById('passages'), () => true).map(n => n.textContent).join(' '), /The slime commands you to go commando/);

  // Case C: Temperature passout (both direct T.passout cold widget & Config.passages.onProcess heat override)
  const hostTemp = createSugarCubeMockHost({
    passages: ['Bedroom', 'Beach'],
    onProcess(passage) {
      if (passage.title === hostTemp.State.passage && hostTemp.V.passout) {
        hostTemp.T.passout = hostTemp.V.passout;
        delete hostTemp.V.passout;
        return '<<passouttemperature>>';
      }
      return passage.text;
    },
    widgets: {
      passouttemperature() {
        const kind = hostTemp.T.passout;
        const el = hostTemp.document.createElement('p');
        el.textContent = `Passout(${kind}) at ${hostTemp.V.location}`;
        this.output.appendChild(el);
      },
    },
  });
  const runnerC = runnerMod.createRunner(hostTemp);
  const beforeVarsC = sandboxMod.cloneValue(hostTemp.V);
  const beforeTempsC = sandboxMod.cloneValue(hostTemp.T);

  const coldRes = runnerC.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:weather:hypothermia-beach',
    title: 'Hypothermia Beach Passout',
    interactionForm: 'time-weather-festival',
    groupId: 'state:temperature',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: {
      kind: 'widget',
      widgetName: 'passouttemperature',
      containerPassage: 'Beach',
    },
    setup: {
      location: 'beach',
      temporary: { passout: 'cold' },
    },
    allowCommit: true,
  });
  assert.equal(coldRes.ok, true);
  assert.match(findAll(hostTemp.document.getElementById('passages'), () => true).map(n => n.textContent).join(' '), /Passout\(cold\) at beach/);
  assert.equal(runnerC.getSandbox().exit().ok, true);
  assert.deepEqual(hostTemp.V, beforeVarsC);
  assert.deepEqual(hostTemp.T, beforeTempsC);

  const heatRes = runnerC.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:weather:heatstroke-beach',
    title: 'Heatstroke Beach Passout',
    interactionForm: 'time-weather-festival',
    groupId: 'state:temperature',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: {
      kind: 'widget',
      widgetName: 'passouttemperature',
      containerPassage: 'Beach',
      navigateContainer: true,
    },
    setup: {
      location: 'beach',
      variables: { passout: 'heat' },
    },
    allowCommit: true,
  });
  assert.equal(heatRes.ok, true);
  assert.match(findAll(hostTemp.document.getElementById('passages'), () => true).map(n => n.textContent).join(' '), /Passout\(heat\) at beach/);
  assert.equal(runnerC.getSandbox().exit().ok, true);
  assert.deepEqual(hostTemp.V, beforeVarsC);

  // Case D: inspect diagnostics for missing widget & missing container passage
  const badWidget = runnerC.inspect({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:bad-widget',
    title: 'Bad Widget',
    interactionForm: 'physiology-supernatural',
    groupId: 'state:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'widget', widgetName: 'missingWidget' },
    setup: {},
    allowCommit: true,
  });
  assert.equal(badWidget.ok, false);
  assert.equal(badWidget.diagnostics[0].code, 'widget-unavailable');

  const badContainer = runnerC.inspect({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:bad-container',
    title: 'Bad Container',
    interactionForm: 'physiology-supernatural',
    groupId: 'state:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'widget', widgetName: 'passouttemperature', containerPassage: 'MissingArea' },
    setup: {},
    allowCommit: true,
  });
  assert.equal(badContainer.ok, false);
  assert.equal(badContainer.diagnostics[0].code, 'container-passage-unavailable');
});

test('Slice 4: reusable declarative setup presets (time, location, npcs, items, clothing, flags) validate, apply cleanly, preserve chastity hook boundary, and restore/rollback completely', () => {
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  const observedDuringFail = [];
  const host = createSugarCubeMockHost({
    passages: ['Bedroom', 'Fishing Pier Wait', 'Halloween Town', 'Broken Target'],
    onPlay(title) {
      if (title === 'Broken Target') {
        observedDuringFail.push({
          hour: host.Time.hour,
          weekDay: host.Time.weekDay,
          daystate: host.V.daystate,
          location: host.V.location,
          robinInit: host.C.npc.Robin.init,
          kylarLove: host.C.npc.Kylar.love,
          upperName: host.V.worn.upper.name,
          mineHope: host.V.mine.hope,
        });
        return false;
      }
      return undefined;
    },
  });
  const runner = runnerMod.createRunner(host);
  const beforeVars = sandboxMod.cloneValue(host.V);
  const beforeTemps = sandboxMod.cloneValue(host.T);
  const initialGenitals = sandboxMod.cloneValue(host.V.worn.genitals);
  const initialHour = host.Time.hour;
  const initialWeekDay = host.Time.weekDay;

  const l2Recipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:fishing:pier-halloween-l2',
    title: 'Fishing Pier Halloween L2',
    interactionForm: 'occupation-activity',
    groupId: 'fishing:pier',
    tags: ['fishing', 'halloween'],
    playabilityTier: 'L2',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Fishing Pier Wait' },
    setup: {
      time: {
        year: 2023,
        month: 10,
        monthDay: 31,
        hour: 20,
        minute: 15,
        daystate: 'dusk',
      },
      location: {
        location: 'pier',
        bus: 'fishingPier',
        weather: 'rain',
        outside: 1,
        inwater: 0,
      },
      npcs: {
        Whitney: { love: 25, lust: 10, dom: 45, trust: 20, state: 'active', init: 1, purity: 0, corruption: 20 },
        Mason: { chastityKeyCarried: 1, location: 'lake', flags: { talkedLake: true } },
        NPCList: [{ name: 'Fisher', gender: 'm', trust: 10 }],
      },
      items: {
        fishingRod: true,
        bait: { type: 'baitfish', amount: 5, autoRebait: true },
        keys: { 'prison.yard_key': 1 },
        foodstuff: { apple: 3 },
        plants_known: ['red_rose', 'garlic_bulb'],
        unlockedClothes: ['witch dress'],
      },
      clothing: {
        preset: 'school',
        wardrobe: { upper: ['school shirt'] },
      },
      flags: {
        'mine.hope': 35,
        'mine.setup.weapons': 1,
        fishing: { locationsFound: ['fishingCoastPath'] },
        rentThug: { anger: 3 },
        kylar_altar_research: ['library', 'temple'],
        temple_rank: 'initiate',
        grace: 40,
        halloween: 1,
        halloween_kylar: 1,
        transformations: { demon: 6, cat: 4 },
        exposed: 1,
      },
    },
    allowCommit: true,
  };

  assert.equal(schema.validateRecipe(l2Recipe).valid, true, JSON.stringify(schema.validateRecipe(l2Recipe).errors));

  const res = runner.launch(l2Recipe);
  assert.equal(res.ok, true);

  // Time assertions
  assert.equal(host.Time.year, 2023);
  assert.equal(host.Time.month, 10);
  assert.equal(host.Time.monthDay, 31);
  assert.equal(host.Time.hour, 20);
  assert.equal(host.Time.minute, 15);
  assert.equal(host.V.daystate, 'dusk');

  // Location assertions
  assert.equal(host.V.location, 'pier');
  assert.equal(host.V.bus, 'fishingPier');
  assert.equal(host.V.weather, 'rain');
  assert.equal(host.V.outside, 1);
  assert.equal(host.V.inwater, 0);

  // NPC assertions (V.NPCName + C.npc + V.NPCList)
  assert.equal(host.C.npc.Whitney.love, 25);
  assert.equal(host.C.npc.Whitney.dom, 45);
  assert.equal(host.C.npc.Whitney.init, 1);
  assert.equal(host.C.npc.Whitney.state, 'active');
  assert.equal(host.C.npc.Mason.chastityKeyCarried, 1);
  assert.equal(host.C.npc.Mason.location, 'lake');
  assert.deepEqual(host.C.npc.Mason.flags, { talkedLake: true });
  assert.equal(host.V.NPCName.find(n => n.nam === 'Mason').chastityKeyCarried, 1);
  assert.equal(host.V.NPCList[0].name, 'Fisher');

  // Items / inventory assertions
  assert.ok(host.V.worn.handheld.type.includes('fishing_rod'));
  assert.equal(host.V.fishing.currentBait, 'baitfish');
  assert.equal(host.V.fishing.autoRebait, true);
  assert.equal(host.V.foodstuff.baitfish.amount, 5);
  assert.equal(host.V.foodstuff.apple.amount, 3);
  assert.equal(host.V.prison.yard_key, 1);
  assert.deepEqual(host.V.plants_known, ['red_rose', 'garlic_bulb']);
  assert.deepEqual(host.V.unlockedClothes, ['witch dress']);

  // Clothing / wardrobe assertions (chastity genitals slot untouched for T4)
  assert.equal(host.V.worn.upper.name, 'school shirt');
  assert.equal(host.V.worn.lower.name, 'school shorts');
  assert.equal(host.V.wardrobe.upper.some(item => item.name === 'school shirt'), true);
  assert.deepEqual(host.V.worn.genitals, initialGenitals);

  // Flags / stage assertions
  assert.equal(host.V.mine.hope, 35);
  assert.equal(host.V.mine.setup.weapons, 1);
  assert.deepEqual(host.V.fishing.locationsFound, ['fishingCoastPath']);
  assert.equal(host.V.rentThug.anger, 3);
  assert.deepEqual(host.V.kylar_altar_research, ['library', 'temple']);
  assert.equal(host.V.temple_rank, 'initiate');
  assert.equal(host.V.grace, 40);
  assert.equal(host.V.halloween, 1);
  assert.equal(host.V.halloween_kylar, 1);
  assert.equal(host.V.demon, 6);
  assert.equal(host.V.cat, 4);
  assert.equal(host.V.transformationParts.demon.horns, 'default');
  assert.equal(host.V.transformationParts.cat.ears, 'default');
  assert.equal(host.V.exposed, 1);

  // Sandbox exit restores every single preset cleanly
  assert.equal(runner.getSandbox().exit().ok, true);
  assert.deepEqual(host.V, beforeVars);
  assert.deepEqual(host.T, beforeTemps);
  assert.equal(host.Time.hour, initialHour);
  assert.equal(host.Time.minute, 0);
  assert.equal(host.State.active.title, 'Bedroom');

  // Also test daystate/weekDay presets, array npcs, string location, naked clothing, and live rollback on failure
  const liveFailRes = runner.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:live-preset-rollback',
    title: 'Live Preset Rollback',
    interactionForm: 'storyline',
    groupId: 'story:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Broken Target' },
    setup: {
      time: { weekDay: 5, daystate: 'night' },
      location: 'forest',
      npcs: ['Robin', { name: 'Kylar', love: 80 }],
      clothing: 'naked',
      stage: { exposed: 2, 'mine.hope': 10 },
    },
    allowCommit: true,
  });
  assert.equal(liveFailRes.ok, false);
  assert.equal(liveFailRes.rolledBack, true);
  assert.deepEqual(observedDuringFail, [{
    hour: 22,
    weekDay: 5,
    daystate: 'night',
    location: 'forest',
    robinInit: 1,
    kylarLove: 80,
    upperName: 'naked',
    mineHope: 10,
  }]);
  assert.deepEqual(host.V, beforeVars);
  assert.equal(host.Time.hour, initialHour);
  assert.equal(host.Time.weekDay, initialWeekDay);
});

test('Regression: applyNpcsPreset initializes DoL NPC speaker state, skips <<npc>> on named-only setup, and applyClothingPreset preserves canonical variable identity', () => {
  const widgetTrigger = require('../scripts/CE_StoryWidgetTrigger.js');
  const macroCalls = [];
  const host = createSugarCubeMockHost({
    passages: ['Bedroom', 'Gwylan Scene'],
    widgets: {
      clearnpc() {
        macroCalls.push(['clearnpc']);
        host.V.NPCList = [{}, {}, {}, {}, {}, {}];
        host.V.npc = [];
        host.V.npcnum = [];
        host.V.npcrow = [];
        host.V.pronoun = 0;
      },
      npc(name, rawSlot) {
        const slot = rawSlot ? Number(rawSlot) - 1 : 0;
        macroCalls.push(['npc', name, slot]);
        const idx = host.V.NPCNameList.indexOf(name);
        host.V.NPCName[idx].love = 0; // simulate <<initnpc>> default reset before patch
        host.V.NPCName[idx].init = 1;
        host.V.NPCList[slot] = { fullDescription: name, description: name, intro: 1, pronoun: 'm', gender: 'm' };
        host.V.npc.push(name);
        host.V.npcnum.push(idx);
        host.V.npcrow.push(slot);
      },
      personselect(rawIdx) {
        const idx = Number(rawIdx);
        macroCalls.push(['personselect', idx]);
        host.V.index = idx;
        host.V.pronoun = host.V.NPCList[idx]?.pronoun;
      },
    },
  });
  host.setup.clothes = {
    upper: [
      { index: 87, slot: 'upper', name: 'patient gown', name_cap: 'Patient gown', variable: 'patient', set: 'patient', type: ['asylum'], integrity: 100 },
    ],
  };

  // 1. Named NPC with explicit slot 0 (e.g. Gwylan Chastity Removal Gold 3):
  // runs <<clearnpc>>, <<npc "Gwylan" 1>>, <<personselect 0>>, preserves love=5 override, and preserves variable='patient'.
  widgetTrigger.applyNpcsPreset({
    Gwylan: { init: 1, love: 5, dom: 10 },
    0: { name: 'Gwylan', pronoun: 'm', gender: 'm' },
  }, { host, vars: host.V });
  widgetTrigger.applyClothingPreset({
    worn: {
      upper: { name: 'patient gown', variable: 'patientgown', colour: 'white' },
    },
  }, { host, vars: host.V });

  assert.deepEqual(macroCalls, [
    ['clearnpc'],
    ['npc', 'Gwylan', 0],
    ['personselect', 0],
  ]);
  assert.equal(host.V.index, 0);
  assert.equal(host.V.pronoun, 'm');
  assert.equal(host.V.NPCList[0].intro, 1);
  assert.equal(host.V.NPCList[0].fullDescription, 'Gwylan');
  assert.equal(host.C.npc.Gwylan.love, 5);
  assert.equal(host.V.worn.upper.variable, 'patient');
  assert.equal(host.V.worn.upper.index, 87);
  assert.equal(host.V.worn.upper.colour, 'white');

  // 2. Named-only setup (no slot entry) must NOT invoke <<clearnpc>> / <<npc>>:
  macroCalls.length = 0;
  widgetTrigger.applyNpcsPreset({ Robin: { love: 70 } }, { host, vars: host.V });
  assert.deepEqual(macroCalls, []);
  assert.equal(host.C.npc.Robin.love, 70);

  // 3. Fallback mock host without SugarCube NPC macros still sets safe speaker & intro defaults:
  const plainHost = createSugarCubeMockHost({ passages: ['Bedroom'] });
  widgetTrigger.applyNpcsPreset({ 0: { name: 'Gwylan', pronoun: 'm', gender: 'm' } }, { host: plainHost, vars: plainHost.V });
  assert.equal(plainHost.V.index, 0);
  assert.equal(plainHost.V.pronoun, 'm');
  assert.equal(plainHost.V.NPCList[0].intro, 0);
  assert.equal(plainHost.V.NPCList[0].fullDescription, 'Gwylan');
});
