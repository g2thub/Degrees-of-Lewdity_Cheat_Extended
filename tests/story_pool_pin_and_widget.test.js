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
    this._text = '';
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

  querySelectorAll(selector) {
    if (selector.startsWith('.')) {
      const cls = selector.slice(1);
      return findAll(this, node => hasClass(node, cls));
    }
    if (selector.startsWith('#')) {
      const targetId = selector.slice(1);
      return findAll(this, node => node.id === targetId);
    }
    const tag = String(selector || '').toUpperCase();
    return findAll(this, node => node.tagName === tag);
  }

  get textContent() {
    return this._text + this.children.map(child => child.textContent).join('');
  }

  set textContent(value) {
    this._text = value == null ? '' : String(value);
  }

  set innerHTML(value) {
    assert.equal(value, '');
    this._text = '';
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

test('Regression (#46): chain recipe synchronous navigation rollback propagates failure and rolls back Live Launch and Scene Sandbox', () => {
  const runtimeMod = require('../scripts/CE_StoryRuntime.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  for (const mode of ['sandbox', 'live']) {
    const host = createSugarCubeMockHost({
      passages: ['Bedroom', 'Chain Entry', 'Chain Start'],
    });
    host.setTimeout = setTimeout;
    host.clearTimeout = clearTimeout;
    const runtime = runtimeMod.createRuntime(runtimeMod.browserEnvironment(host));
    host.setup.CEStoryRuntime = runtime;
    host.setup.TestChainAdapter = {
      inspect() {
        return { ok: true, diagnostics: [] };
      },
      launch() {
        return runtime.begin({
          eventId: 'dol-0.5.10.12:test:sync-chain',
          gameVersion: '0.5.10.12',
          entryPassage: 'Chain Entry',
          storyStart: 'Chain Start',
          allowedPaths: ['V.chainStep'],
          writes: [{ path: 'V.chainStep', value: 1 }],
          onPassageStart: () => false,
        });
      },
    };

    const runner = runnerMod.createRunner(host);
    const beforeVars = sandboxMod.cloneValue(host.V);
    const res = runner.launch({
      schemaVersion: 2,
      eventId: 'dol-0.5.10.12:test:sync-chain',
      title: 'Sync Chain Rollback',
      interactionForm: 'storyline',
      groupId: 'story:test',
      tags: [],
      playabilityTier: 'L2',
      verificationMode: 'simulated-host',
      defaultMode: mode,
      riskLevel: 'R1',
      gameVersion: '0.5.10.12',
      trigger: {
        kind: 'chain',
        adapterKey: 'TestChainAdapter',
        entryPassage: 'Chain Entry',
        storyStart: 'Chain Start',
      },
      setup: { location: 'town', variables: { money: 999 } },
      allowCommit: true,
    }, { mode });

    assert.equal(res.ok, false, mode);
    assert.equal(res.reason, 'launch-failed', mode);
    assert.equal(res.detailReason, 'entry-trigger-rejected', mode);
    assert.equal(res.rolledBack, true, mode);
    assert.equal(runner.getSandbox().isActive(), false, mode);
    assert.equal(runtime.getPending(), null, mode);
    assert.deepEqual(host.V, beforeVars, mode);
  }
});

test('Regression (#46): pool-pin releases interception immediately on match so nested <<runeventpool>> inside matched event runs normally', () => {
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
  const host = createSugarCubeMockHost({
    passages: [
      'Bedroom',
      { title: 'Outer Pool Passage', text: '<<outerPoolWidget>>' },
    ],
    widgets: {
      outerPoolWidget() {
        host.Macro.get('cleareventpool').handler.call(this);
        host.Macro.get('addinlineevent').handler.call(this, 'outerNoise', 5, 'Outer Noise');
        host.Macro.get('addinlineevent').handler.call(this, 'outerPin', 1, '<<nestedSubPool>>');
        host.Macro.get('runeventpool').handler.call(this);
      },
      nestedSubPool() {
        host.Macro.get('cleareventpool').handler.call(this);
        host.Macro.get('addinlineevent').handler.call(this, 'innerVariantA', 2, 'Inner Variant A');
        host.Macro.get('addinlineevent').handler.call(this, 'innerVariantB', 1, 'Inner Variant B');
        host.Macro.get('runeventpool').handler.call(this);
      },
    },
  });

  const runner = runnerMod.createRunner(host);
  const res = runner.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:nested-pool-pin',
    title: 'Nested Pool Pin',
    interactionForm: 'random-encounter',
    groupId: 'loc:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', poolPassage: 'Outer Pool Passage', pinId: 'outerPin' },
    setup: {},
    allowCommit: true,
  });

  assert.equal(res.ok, true);
  assert.deepEqual(host.executedEvents, ['outerPin', 'innerVariantA']);
  assert.equal(host.randomFallbackCalls, 1);
  assert.equal(Object.hasOwn(host.V, 'eventPoolOverride'), false);
  assert.match(findAll(host.document.getElementById('passages'), () => true).map(n => n.textContent).join(' '), /Inner Variant A/);
});

test('Regression (#46): rollWeightedRandomFromArray guard is scoped strictly to <<runeventpool>> and does not break pre-pool passage or widget setup', () => {
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  for (const mode of ['passage', 'widget']) {
    const setupPicks = [];
    const host = createSugarCubeMockHost({
      passages: [
        'Bedroom',
        { title: 'Beach Pool Passage', text: '<<beachPreSetupAndPool>>' },
      ],
      widgets: {
        beachPreSetupAndPool() {
          const mood = host.rollWeightedRandomFromArray([
            { name: 'breeze', weight: 2 },
            { name: 'calm', weight: 1 },
          ]);
          assert.ok(mood && mood.name === 'breeze', `${mode}: pre-pool rollWeightedRandomFromArray must return setup item`);
          setupPicks.push(mood.name);
          host.V.beachMood = mood.name;
          host.Macro.get('cleareventpool').handler.call(this);
          host.Macro.get('addinlineevent').handler.call(this, 'otherBeachEvent', 5, 'Other Beach');
          host.Macro.get('addinlineevent').handler.call(this, 'pinnedBeachEvent', 1, `Pinned Beach (${mood.name})`);
          host.Macro.get('runeventpool').handler.call(this);
        },
      },
    });

    const runner = runnerMod.createRunner(host);
    const trigger = mode === 'passage'
      ? { kind: 'pool-pin', poolPassage: 'Beach Pool Passage', pinId: 'pinnedBeachEvent' }
      : { kind: 'pool-pin', poolWidget: 'beachPreSetupAndPool', pinId: 'pinnedBeachEvent' };
    const res = runner.launch({
      schemaVersion: 2,
      eventId: `dol-0.5.13.8:test:pre-pool-roll-${mode}`,
      title: 'Pre-Pool Roll',
      interactionForm: 'random-encounter',
      groupId: 'loc:beach',
      tags: [],
      playabilityTier: 'L1',
      defaultMode: 'sandbox',
      riskLevel: 'R1',
      gameVersion: '0.5.13.8',
      trigger,
      setup: {},
      allowCommit: true,
    });

    assert.equal(res.ok, true, mode);
    assert.deepEqual(host.executedEvents, ['pinnedBeachEvent'], mode);
    assert.equal(host.V.beachMood, 'breeze', mode);
    assert.equal(setupPicks.length, mode === 'passage' ? 2 : 1, mode);
    assert.match(findAll(host.document.getElementById('passages'), () => true).map(n => n.textContent).join(' '), /Pinned Beach \(breeze\)/);
  }
});

test('Regression (#46): strict widget identifier and argument validation blocks whitespace, parens, backticks, dangerous macros, and expression injection', () => {
  const poolPinMod = require('../scripts/CE_StoryPoolPin.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  const host = createSugarCubeMockHost({
    passages: ['Bedroom'],
    widgets: {
      safeWidget() {},
      // Even if a host somehow registers a dangerous macro name, CE must refuse to invoke it.
      script() { throw new Error('script macro must never execute'); },
      run() { throw new Error('run macro must never execute'); },
      set() { throw new Error('set macro must never execute'); },
      eval() { throw new Error('eval macro must never execute'); },
    },
  });
  const runner = runnerMod.createRunner(host);

  // 1) formatWidgetCall rejects unsafe widget names & args directly
  for (const badName of [
    '', '   ', 'safeWidget ', ' safeWidget', 'bad widget', 'bad\nwidget',
    'evil()', 'foo(1)', '`evil`', 'a`b', 'a<b>c', '$evil',
    'script', 'SCRIPT', 'run', 'set', 'eval', 'print', 'goto', 'include', 'widget',
  ]) {
    assert.throws(() => poolPinMod.helpers.formatWidgetCall(badName), /invalid pool widget name/, `name: ${JSON.stringify(badName)}`);
  }

  for (const badArgs of [
    '   ', 'foo bar', 'alert(1)', '(window.x=1)', '`alert(1)`', '$V.money = 999', 'a;b', 'a<b>c', 'a\nb',
    ['`alert(1)`'], ['alert(1)'], ['x>><<script>>'], ['line1\nline2'], ['${evil}'], [{ evil: 1 }], [NaN], [Infinity],
    { notAnArray: true }, 123,
  ]) {
    assert.throws(() => poolPinMod.helpers.formatWidgetCall('safeWidget', badArgs), /unsafe widget args/, `args: ${JSON.stringify(badArgs)}`);
  }

  // Valid calls remain accepted
  assert.equal(poolPinMod.helpers.formatWidgetCall('man-stalk', []), '<<man-stalk>>');
  assert.equal(poolPinMod.helpers.formatWidgetCall('earSlimePregnancy', ['human', false]), '<<earSlimePregnancy "human" false>>');
  assert.equal(poolPinMod.helpers.formatWidgetCall('childrenEvents', ['wolf_cave', 'Wolf Cave']), '<<childrenEvents "wolf_cave" "Wolf Cave">>');
  assert.equal(poolPinMod.helpers.formatWidgetCall('nightmareCheck', 'Sleep'), '<<nightmareCheck "Sleep">>');

  // 2) CEStoryWidgetTrigger inspect & execute reject unsafe widget names, args, and preWidgets
  const baseWidgetRecipe = trigger => ({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:unsafe-widget',
    title: 'Unsafe Widget',
    interactionForm: 'physiology-supernatural',
    groupId: 'state:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'widget', ...trigger },
    setup: {},
    allowCommit: false,
  });

  for (const badTrigger of [
    { widgetName: 'safeWidget ' },
    { widgetName: 'bad widget' },
    { widgetName: 'evil()' },
    { widgetName: '`evil`' },
    { widgetName: 'script' },
    { widgetName: 'RUN' },
    { widgetName: 'set', widgetArgs: ['$money = 99999'] },
    { widgetName: 'eval', widgetArgs: ['alert(1)'] },
    { widgetName: 'safeWidget', widgetArgs: '`alert(1)`' },
    { widgetName: 'safeWidget', widgetArgs: 'foo()' },
    { widgetName: 'safeWidget', widgetArgs: ['`evil`'] },
    { widgetName: 'safeWidget', widgetArgs: ['foo()'] },
    { widgetName: 'safeWidget', preWidgets: ['script'] },
    { widgetName: 'safeWidget', preWidgets: ['bad()'] },
    { widgetName: 'safeWidget', preWidgets: [{ widgetName: 'safeWidget', widgetArgs: '`1+1`' }] },
  ]) {
    const inspected = runner.inspect(baseWidgetRecipe(badTrigger));
    assert.equal(inspected.ok, false, `widget inspect must reject: ${JSON.stringify(badTrigger)}`);
    assert.ok(
      inspected.diagnostics.some(d => d.code === 'invalid-widget-name' || d.code === 'invalid-widget-args'),
      `expected invalid-widget-* diagnostic for ${JSON.stringify(badTrigger)}, got ${JSON.stringify(inspected.diagnostics)}`
    );
    const launched = runner.launch(baseWidgetRecipe(badTrigger));
    assert.equal(launched.ok, false, `widget launch must fail: ${JSON.stringify(badTrigger)}`);
  }

  // Direct handler.execute() bypass check on WidgetTrigger & PoolPin
  const widgetHandler = require('../scripts/CE_StoryWidgetTrigger.js').createHandler(host);
  assert.throws(() => widgetHandler.execute({
    recipe: baseWidgetRecipe({ widgetName: 'script' }),
    host,
  }), /invalid pool widget name/);
  assert.throws(() => widgetHandler.execute({
    recipe: baseWidgetRecipe({ widgetName: 'safeWidget', widgetArgs: '`alert(1)`' }),
    host,
  }), /unsafe widget args/);

  // 3) CEStoryPoolPin inspect & execute reject unsafe poolWidget & widgetArgs
  const basePoolRecipe = trigger => ({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:unsafe-pool-widget',
    title: 'Unsafe Pool Widget',
    interactionForm: 'random-encounter',
    groupId: 'loc:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', pinId: 'p1', ...trigger },
    setup: {},
    allowCommit: false,
  });

  for (const badPoolTrigger of [
    { poolWidget: 'script' },
    { poolWidget: 'evil()' },
    { poolWidget: '`evil`' },
    { poolWidget: 'safeWidget ' },
    { poolWidget: 'safeWidget', widgetArgs: '`alert(1)`' },
    { poolWidget: 'safeWidget', widgetArgs: ['foo()'] },
  ]) {
    const inspected = runner.inspect(basePoolRecipe(badPoolTrigger));
    assert.equal(inspected.ok, false, `pool inspect must reject: ${JSON.stringify(badPoolTrigger)}`);
    assert.ok(
      inspected.diagnostics.some(d => d.code === 'invalid-widget-name' || d.code === 'invalid-widget-args'),
      `expected invalid-widget-* diagnostic for ${JSON.stringify(badPoolTrigger)}, got ${JSON.stringify(inspected.diagnostics)}`
    );
  }

  const poolHandler = poolPinMod.createHandler(host);
  assert.throws(() => poolHandler.execute({
    recipe: basePoolRecipe({ poolWidget: 'script' }),
    host,
  }), /invalid pool widget name/);
  assert.equal(host.V.passage, 'Bedroom');
});

test('Regression (#46): merge and preset helpers filter __proto__, prototype, and constructor across CEStoryWidgetTrigger and CEStoryPoolPin', () => {
  const poolPinMod = require('../scripts/CE_StoryPoolPin.js');
  const widgetMod = require('../scripts/CE_StoryWidgetTrigger.js');

  const host = createSugarCubeMockHost({ passages: ['Bedroom'] });
  const vars = host.V;

  // 1) applyFlagsPreset (top-level, nested, new nested, dot-path, transformations)
  const maliciousFlags = JSON.parse(
    '{"__proto__":{"pollutedFromFlags":true},"constructor":{"prototype":{"pollutedCtor":true}},"prototype":{"pollutedProto":true},"rentThug":{"__proto__":{"pollutedNested":true},"anger":5},"newNested":{"__proto__":{"pollutedNewNested":true},"ok":1},"__proto__.pollutedDot":1,"constructor.prototype.pollutedDot2":1,"mine.hope":25,"transformations":{"__proto__":{"pollutedTf":true},"constructor":{"pollutedTf2":true},"toString":{"level":1},"cat":4},"grace":40}'
  );
  const flagWrites = widgetMod.applyFlagsPreset(maliciousFlags, { host, vars });

  // 2) applyNpcsPreset (object form, slot form, array form)
  const maliciousNpcsObj = JSON.parse(
    '{"__proto__":{"pollutedNpc":true},"constructor":{"pollutedNpc2":true},"prototype":{"pollutedNpc3":true},"Robin":{"__proto__":{"pollutedRobin":true},"love":55},"0":{"__proto__":{"pollutedSlot":true},"name":"Thug"}}'
  );
  widgetMod.applyNpcsPreset(maliciousNpcsObj, { host, vars });
  widgetMod.applyNpcsPreset([
    JSON.parse('{"name":"__proto__","polluted":true}'),
    JSON.parse('{"name":"Kylar","__proto__":{"pollutedArr":true},"love":40}'),
  ], { host, vars });

  // 3) applyItemsPreset (foodstuff, bait, keys object & array)
  const maliciousItems = JSON.parse(
    '{"foodstuff":{"__proto__":{"pollutedFood":true},"constructor":{"amount":9},"apple":3},"bait":{"type":"__proto__","amount":9},"keys":{"__proto__.pollutedKey":1,"__proto__":{"pollutedObj":1},"prison.yard_key":1}}'
  );
  widgetMod.applyItemsPreset(maliciousItems, { host, vars });
  widgetMod.applyItemsPreset({ keys: ['__proto__.pollutedArrKey', 'constructor.bad', 'prison.cell_key'] }, { host, vars });

  // 4) applyClothingPreset (worn, wardrobe, outfits, preset lookup)
  const maliciousClothing = JSON.parse(
    '{"preset":"constructor","worn":{"__proto__":{"pollutedWorn":true},"upper":{"name":"school shirt","__proto__":{"pollutedShirt":true}}},"wardrobe":{"__proto__":["evil"],"upper":["school shirt"]},"outfits":[{"name":"uniform","__proto__":{"pollutedOutfit":true}}]}'
  );
  widgetMod.applyClothingPreset(maliciousClothing, { host, vars });

  // Verify Object.prototype was never polluted anywhere
  const probe = {};
  for (const key of [
    'pollutedFromFlags', 'pollutedCtor', 'pollutedProto', 'pollutedNested',
    'pollutedNewNested', 'pollutedDot', 'pollutedDot2', 'pollutedTf', 'pollutedTf2',
    'pollutedNpc', 'pollutedNpc2', 'pollutedNpc3', 'pollutedRobin', 'pollutedSlot',
    'pollutedArr', 'pollutedFood', 'pollutedKey', 'pollutedObj', 'pollutedArrKey',
    'pollutedWorn', 'pollutedShirt', 'pollutedOutfit', 'amount', 'undefined',
  ]) {
    assert.equal(Object.hasOwn(Object.prototype, key), false, `Object.prototype leaked ${key}`);
    assert.equal(probe[key], undefined, `({}).${key} leaked`);
  }
  assert.equal(Object.hasOwn(vars, 'undefined'), false);
  assert.equal(Object.hasOwn(vars, 'toString'), false);

  // Verify legitimate sibling presets still applied cleanly
  assert.equal(vars.grace, 40);
  assert.equal(vars.rentThug.anger, 5);
  assert.equal(vars.newNested.ok, 1);
  assert.equal(Object.hasOwn(vars.newNested, '__proto__'), false);
  assert.equal(vars.mine.hope, 25);
  assert.equal(vars.cat, 4);
  assert.equal(host.C.npc.Robin.love, 55);
  assert.equal(host.C.npc.Kylar.love, 40);
  assert.equal(vars.NPCList[0].name, 'Thug');
  assert.equal(Object.hasOwn(vars.NPCList[0], '__proto__'), false);
  assert.equal(vars.foodstuff.apple.amount, 3);
  assert.equal(vars.prison.yard_key, 1);
  assert.equal(vars.prison.cell_key, 1);
  assert.equal(vars.worn.upper.name, 'school shirt');
  assert.equal(Object.hasOwn(vars.worn.upper, '__proto__'), false);
  assert.equal(Object.hasOwn(vars.wardrobe, '__proto__'), false);
  assert.equal(flagWrites.some(w => w.path.includes('__proto__') || w.path.includes('constructor') || w.path.includes('prototype')), false);

  // 5) CEStoryPoolPin setByDotPath & fallback helpers reject forbidden keys
  for (const unsafePath of ['V.__proto__.polluted', 'T.constructor.x', 'V.a.prototype.b']) {
    assert.throws(() => poolPinMod.helpers.setByDotPath({}, unsafePath, 1), /unsafe variable path/);
  }
  const fallbackHelpers = poolPinMod.helpers.resolveHelpers({});
  assert.equal(typeof fallbackHelpers.setByDotPath, 'function');
  for (const unsafePath of ['V.__proto__.polluted', 'T.constructor.x', 'V.a.prototype.b']) {
    assert.throws(() => fallbackHelpers.setByDotPath({}, unsafePath, 1), /unsafe variable path/);
  }
  const cloned = fallbackHelpers.cloneValue(JSON.parse('{"__proto__":{"polluted":true},"safe":{"ok":1}}'));
  assert.equal(Object.hasOwn(cloned, '__proto__'), false);
  assert.equal(cloned.safe.ok, 1);
  assert.equal(({}).polluted, undefined);
});

test('Slice 3 (#52): pool-pin preflight probing binds target passage context and isolates time, feats, stale T.*, and redirects', () => {
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  // Case A: probe context + stale T.* cleared + <<pass>> / Time / earnFeat suppressed during probe
  let seenProbeContext = null;
  let seenProbeStale = 'unset';
  let seenProbeSeed = null;
  let realRuns = 0;
  let earnFeatCalls = 0;
  const storageMap = new Map([['dolFeats', '["InitialFeat"]']]);

  const host = createSugarCubeMockHost({
    T: { staleVar: 'dirty-before-launch', eventpool: [{ name: 'stale' }] },
    passages: [
      'Bedroom',
      { title: 'Town Pool Passage', text: '<<runTownPool>>' },
    ],
    onPlay(title) {
      host.V.passage = title;
    },
    widgets: {
      pass(minutes) {
        const mins = Number(minutes) || 0;
        host.V.timeStamp += mins * 60;
        host.Time.set(host.V.timeStamp);
      },
      runTownPool() {
        const snapshotCtx = {
          vPassage: host.V.passage,
          statePassage: host.State.passage,
          activeTitle: host.State.active.title,
        };
        if (host.T.probeSeed !== undefined) seenProbeSeed = host.T.probeSeed;
        if (seenProbeContext === null) {
          seenProbeContext = snapshotCtx;
          seenProbeStale = host.T.staleVar;
        } else {
          realRuns += 1;
        }
        host.Macro.get('pass').handler.call(this, '30');
        host.earnFeat('Pool Achievement');
        host.Macro.get('cleareventpool').handler.call(this);
        if (
          snapshotCtx.vPassage === 'Town Pool Passage'
          && snapshotCtx.statePassage === 'Town Pool Passage'
          && snapshotCtx.activeTitle === 'Town Pool Passage'
        ) {
          host.Macro.get('addinlineevent').handler.call(this, 'targetPin', 1, 'Pinned pool content');
        }
        host.Macro.get('addinlineevent').handler.call(this, 'absentPinCandidate', 1, 'Other content');
        host.Macro.get('runeventpool').handler.call(this);
      },
    },
  });
  host.localStorage = {
    getItem: key => (storageMap.has(key) ? storageMap.get(key) : null),
    setItem: (key, val) => { storageMap.set(key, String(val)); },
    removeItem: key => { storageMap.delete(key); },
  };
  host.earnFeat = featName => {
    earnFeatCalls += 1;
    const list = JSON.parse(host.localStorage.getItem('dolFeats') || '[]');
    list.push(featName);
    host.localStorage.setItem('dolFeats', JSON.stringify(list));
  };

  const runner = runnerMod.createRunner(host);
  const startTs = host.V.timeStamp;

  // First: absent pin -> probe runs and rejects without advancing time or granting feats
  const absentRes = runner.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:pool-pin-probe-absent',
    title: 'Absent Pin Probe Isolation',
    interactionForm: 'random-encounter',
    groupId: 'town:pool',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: {
      kind: 'pool-pin',
      poolPassage: 'Town Pool Passage',
      pinId: 'missingPin',
    },
    setup: {
      temporary: { probeSeed: 'from-recipe' },
    },
    allowCommit: true,
  });
  assert.equal(absentRes.ok, false);
  assert.deepEqual(seenProbeContext, {
    vPassage: 'Town Pool Passage',
    statePassage: 'Town Pool Passage',
    activeTitle: 'Town Pool Passage',
  });
  assert.equal(seenProbeStale, undefined);
  assert.equal(seenProbeSeed, 'from-recipe');
  assert.equal(earnFeatCalls, 0);
  assert.equal(host.localStorage.getItem('dolFeats'), '["InitialFeat"]');
  assert.equal(host.V.timeStamp, startTs);
  assert.equal(host.V.passage, 'Bedroom');
  assert.equal(host.State.passage, 'Bedroom');
  assert.equal(host.played.length, 0);

  // Second: valid pin in live mode -> total time advance + feat grant happen ONCE (real play), not doubled
  seenProbeContext = null;
  const okRes = runner.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:pool-pin-probe-present',
    title: 'Present Pin Probe Isolation',
    interactionForm: 'random-encounter',
    groupId: 'town:pool',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: {
      kind: 'pool-pin',
      poolPassage: 'Town Pool Passage',
      pinId: 'targetPin',
    },
    setup: {
      temporary: { probeSeed: 'from-recipe' },
    },
    allowCommit: true,
  });
  assert.equal(okRes.ok, true);
  assert.equal(realRuns, 1);
  assert.equal(earnFeatCalls, 1);
  assert.equal(host.V.timeStamp, startTs + 1800);
  assert.deepEqual(JSON.parse(host.localStorage.getItem('dolFeats')), ['InitialFeat', 'Pool Achievement']);

  // Case B: unexpected redirect during preflight probe does not navigate host
  const redirHost = createSugarCubeMockHost({
    passages: [
      'Bedroom',
      { title: 'Redirecting Pool', text: '<<redirPoolWidget>>' },
      { title: 'RedirectedElsewhere', text: 'Should never probe-navigate here' },
    ],
    widgets: {
      goto(target) {
        redirHost.Engine.play(target);
      },
      redirPoolWidget() {
        redirHost.Macro.get('cleareventpool').handler.call(this);
        redirHost.Macro.get('goto').handler.call(this, 'RedirectedElsewhere');
      },
    },
  });
  const redirRunner = runnerMod.createRunner(redirHost);
  const redirRes = redirRunner.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:pool-pin-probe-redirect',
    title: 'Redirect Probe Isolation',
    interactionForm: 'random-encounter',
    groupId: 'town:pool',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: {
      kind: 'pool-pin',
      poolPassage: 'Redirecting Pool',
      pinId: 'targetPin',
    },
    allowCommit: true,
  });
  assert.equal(redirRes.ok, false);
  assert.deepEqual(redirHost.played, []);
  assert.equal(redirHost.State.passage, 'Bedroom');
});

test('Slice 3 (#52): widget and widget-mode pool-pin clear stale T.* and skip container overwrite on self-navigation', () => {
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  // Case A: widget-mode pool-pin clears stale T.* and keeps self-navigated DOM
  let staleInPoolMode = 'unset';
  let seedInPoolMode = null;
  const poolHost = createSugarCubeMockHost({
    T: { staleLeaked: 'dirty-pool', eventpool: [{ name: 'staleEntry' }] },
    passages: [
      'Bedroom',
      { title: 'NextScene', text: 'Arrived in NextScene' },
    ],
    onPlay(title) {
      poolHost.V.passage = title;
    },
    widgets: {
      selfNavPool() {
        staleInPoolMode = poolHost.T.staleLeaked;
        seedInPoolMode = poolHost.T.freshArg;
        poolHost.Macro.get('cleareventpool').handler.call(this);
        poolHost.Macro.get('addevent').handler.call(this, 'navEvent', 1);
        poolHost.Macro.get('runeventpool').handler.call(this);
      },
      navEvent() {
        const el = poolHost.document.createElement('p');
        el.textContent = 'Pre-nav fragment';
        this.output.appendChild(el);
        poolHost.Engine.play('NextScene');
      },
    },
  });
  const poolRunner = runnerMod.createRunner(poolHost);
  const poolRes = poolRunner.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:pool-pin-widget-self-nav',
    title: 'Widget Pool Self-Nav',
    interactionForm: 'random-encounter',
    groupId: 'town:pool',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: {
      kind: 'pool-pin',
      poolWidget: 'selfNavPool',
      pinId: 'navEvent',
      entryPassage: 'TownSquare',
    },
    setup: {
      temporary: { freshArg: 'from-recipe' },
    },
    allowCommit: true,
  });
  assert.equal(poolRes.ok, true);
  assert.equal(staleInPoolMode, undefined);
  assert.equal(seedInPoolMode, 'from-recipe');
  assert.equal(poolHost.State.passage, 'NextScene');
  assert.match(
    findAll(poolHost.document.getElementById('passages'), () => true).map(n => n.textContent).join(' '),
    /Arrived in NextScene/,
  );

  // Case B: widget trigger clears stale T.* and keeps self-navigated DOM when navigateContainer is false
  let staleInWidget = 'unset';
  let seedInWidget = null;
  const widgetHost = createSugarCubeMockHost({
    T: { staleWidgetTemp: 'dirty-widget' },
    passages: [
      'Bedroom',
      'TownSquare',
      { title: 'WidgetNextScene', text: 'Widget arrived in WidgetNextScene' },
    ],
    onPlay(title) {
      widgetHost.V.passage = title;
    },
    widgets: {
      selfNavWidget() {
        staleInWidget = widgetHost.T.staleWidgetTemp;
        seedInWidget = widgetHost.T.seedTemp;
        const el = widgetHost.document.createElement('p');
        el.textContent = 'Old widget pre-nav';
        this.output.appendChild(el);
        widgetHost.Engine.play('WidgetNextScene');
      },
    },
  });
  const widgetRunner = runnerMod.createRunner(widgetHost);
  const widgetRes = widgetRunner.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:widget-self-nav',
    title: 'Widget Self-Nav',
    interactionForm: 'random-encounter',
    groupId: 'town:widget',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: {
      kind: 'widget',
      widgetName: 'selfNavWidget',
      containerPassage: 'TownSquare',
      navigateContainer: false,
    },
    setup: {
      temporary: { seedTemp: 'fresh' },
    },
    allowCommit: true,
  });
  assert.equal(widgetRes.ok, true);
  assert.equal(staleInWidget, undefined);
  assert.equal(seedInWidget, 'fresh');
  assert.equal(widgetHost.State.passage, 'WidgetNextScene');
  assert.match(
    findAll(widgetHost.document.getElementById('passages'), () => true).map(n => n.textContent).join(' '),
    /Widget arrived in WidgetNextScene/,
  );
});

test('Slice 3 (#58): PoolPin and WidgetTrigger inspect fail closed when Engine.play or Macro system is unavailable', () => {
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  // 1) PoolPin passage mode with Story.get + Wikifier present, but Engine.play missing -> must fail closed at inspect
  const noPlayPoolHost = createSugarCubeMockHost({
    passages: ['Bedroom', { title: 'Town Pool Passage', text: '<<pool>>' }],
  });
  delete noPlayPoolHost.Engine;
  delete noPlayPoolHost.SugarCube.Engine;
  const poolRunner = runnerMod.createRunner(noPlayPoolHost);
  const poolInspect = poolRunner.inspect({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:pool-no-engine',
    title: 'Pool No Engine',
    interactionForm: 'random-encounter',
    groupId: 'loc:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', poolPassage: 'Town Pool Passage', pinId: 'p1' },
    setup: {},
    allowCommit: true,
  });
  assert.equal(poolInspect.ok, false);
  assert.equal(poolInspect.diagnostics.some(d => d.code === 'native-navigation-unavailable'), true);

  // 2) WidgetTrigger and PoolPin widget mode with Macro missing -> must fail closed at inspect with macro-api-unavailable
  const noMacroHost = createSugarCubeMockHost({
    passages: ['Bedroom', 'Sleep', 'NextScene'],
  });
  delete noMacroHost.Macro;
  delete noMacroHost.SugarCube.Macro;
  const noMacroRunner = runnerMod.createRunner(noMacroHost);

  const widgetNoMacro = noMacroRunner.inspect({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:widget-no-macro',
    title: 'Widget No Macro',
    interactionForm: 'physiology-supernatural',
    groupId: 'state:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'widget', preWidgets: ['setSlimeSleepEvents'], widgetName: 'slimeSleepEvents' },
    setup: {},
    allowCommit: false,
  });
  assert.equal(widgetNoMacro.ok, false);
  assert.equal(widgetNoMacro.diagnostics.some(d => d.code === 'macro-api-unavailable'), true);

  const poolWidgetNoMacro = noMacroRunner.inspect({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:pool-widget-no-macro',
    title: 'Pool Widget No Macro',
    interactionForm: 'random-encounter',
    groupId: 'loc:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', poolWidget: 'eventsstreet', pinId: 'thugAmbush' },
    setup: {},
    allowCommit: false,
  });
  assert.equal(poolWidgetNoMacro.ok, false);
  assert.equal(poolWidgetNoMacro.diagnostics.some(d => d.code === 'macro-api-unavailable'), true);

  // 3) WidgetTrigger with followPassage / followOverride and missing Engine.play -> fails closed at inspect
  const noPlayWidgetHost = createSugarCubeMockHost({
    passages: ['Bedroom', 'NextScene'],
    widgets: { myWidget() {} },
  });
  delete noPlayWidgetHost.Engine;
  delete noPlayWidgetHost.SugarCube.Engine;
  const noPlayWidgetRunner = runnerMod.createRunner(noPlayWidgetHost);
  const followInspect = noPlayWidgetRunner.inspect({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:widget-follow-no-engine',
    title: 'Widget Follow No Engine',
    interactionForm: 'storyline',
    groupId: 'story:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'widget', widgetName: 'myWidget', followPassage: 'NextScene' },
    setup: {},
    allowCommit: false,
  });
  assert.equal(followInspect.ok, false);
  assert.equal(followInspect.diagnostics.some(d => d.code === 'native-navigation-unavailable'), true);
});

test('Slice 4 (#58): applyClothingPreset syncs exposure state and applyNpcsPreset keeps multi-NPC auxiliary arrays index-aligned', () => {
  const widgetTrigger = require('../scripts/CE_StoryWidgetTrigger.js');

  // 1) applyClothingPreset calls host.exposure() when V.worn changes (string preset, object.preset, object.worn)
  let exposureCalls = 0;
  const hostWithExposure = createSugarCubeMockHost({ passages: ['Bedroom'] });
  hostWithExposure.exposure = () => {
    exposureCalls += 1;
    const upperCovered = ['over_upper', 'upper', 'under_upper'].some(s => hostWithExposure.V.worn[s]?.name !== 'naked' && hostWithExposure.V.worn[s]?.exposed === 0);
    const lowerCovered = ['over_lower', 'lower', 'under_lower'].some(s => hostWithExposure.V.worn[s]?.name !== 'naked' && hostWithExposure.V.worn[s]?.exposed === 0);
    hostWithExposure.V.exposed = upperCovered && lowerCovered ? 0 : 2;
    hostWithExposure.V.exposedRaw = hostWithExposure.V.exposed;
  };

  widgetTrigger.applyClothingPreset('naked', { host: hostWithExposure, vars: hostWithExposure.V });
  assert.equal(exposureCalls, 1);
  assert.equal(hostWithExposure.V.exposed, 2);
  assert.equal(hostWithExposure.V.exposedRaw, 2);

  widgetTrigger.applyClothingPreset({ preset: 'school' }, { host: hostWithExposure, vars: hostWithExposure.V });
  assert.equal(exposureCalls, 2);
  assert.equal(hostWithExposure.V.exposed, 0);
  assert.equal(hostWithExposure.V.exposedRaw, 0);

  widgetTrigger.applyClothingPreset({ worn: { upper: { name: 'naked', type: ['naked'], exposed: 2 } } }, { host: hostWithExposure, vars: hostWithExposure.V });
  assert.equal(exposureCalls, 3);
  assert.equal(hostWithExposure.V.exposed, 2);

  // Wardrobe-only edit does not mutate worn or call exposure()
  widgetTrigger.applyClothingPreset({ wardrobe: { upper: ['school shirt'] } }, { host: hostWithExposure, vars: hostWithExposure.V });
  assert.equal(exposureCalls, 3);

  // Headless fallback without host.exposure() still updates V.exposed for naked / casual presets
  const headlessHost = createSugarCubeMockHost({ passages: ['Bedroom'] });
  assert.equal(headlessHost.exposure, undefined);
  widgetTrigger.applyClothingPreset('naked', { host: headlessHost, vars: headlessHost.V });
  assert.ok(headlessHost.V.exposed >= 1);
  widgetTrigger.applyClothingPreset('casual', { host: headlessHost, vars: headlessHost.V });
  assert.equal(headlessHost.V.exposed, 0);

  // 2) Multi-NPC auxiliary arrays stay aligned even when pre-populated or partially stale
  const npcHost = createSugarCubeMockHost({ passages: ['Bedroom'] });
  npcHost.V.npcrow = [2];
  npcHost.V.npc = ['Whitney'];
  npcHost.V.npcnum = [npcHost.V.NPCNameList.indexOf('Whitney')];

  widgetTrigger.applyNpcsPreset({
    0: { name: 'Robin', gender: 'f', pronoun: 'f' },
    1: { name: 'Whitney', gender: 'm', pronoun: 'm' },
  }, { host: npcHost, vars: npcHost.V });

  assert.equal(npcHost.V.npcrow.length, npcHost.V.npc.length);
  assert.equal(npcHost.V.npcrow.length, npcHost.V.npcnum.length);
  assert.equal(npcHost.V.npcrow.length, 2);
  for (let i = 0; i < npcHost.V.npcrow.length; i += 1) {
    const slotIdx = npcHost.V.npcrow[i];
    const npcName = npcHost.V.npc[i];
    const listIdx = npcHost.V.npcnum[i];
    assert.equal(npcHost.V.NPCList[slotIdx].fullDescription, npcName);
    assert.equal(npcHost.V.NPCNameList[listIdx], npcName);
  }

  // Partially mismatched pre-existing arrays (npc non-empty while npcrow/npcnum empty) also align cleanly
  const skewedHost = createSugarCubeMockHost({ passages: ['Bedroom'] });
  skewedHost.V.npc = ['Whitney'];
  skewedHost.V.npcrow = [];
  skewedHost.V.npcnum = [];
  widgetTrigger.applyNpcsPreset([
    { slot: 0, name: 'Robin' },
    { slot: 2, name: 'Whitney' },
  ], { host: skewedHost, vars: skewedHost.V });

  assert.deepEqual(skewedHost.V.npcrow, [0, 2]);
  assert.deepEqual(skewedHost.V.npc, ['Robin', 'Whitney']);
  assert.deepEqual(skewedHost.V.npcnum, [
    skewedHost.V.NPCNameList.indexOf('Robin'),
    skewedHost.V.NPCNameList.indexOf('Whitney'),
  ]);
});

test('Phase 2A: nested pinPath, RNG pool probe, saved NPCs, store/worn normalization, npcClothes guard, and widget continue link', () => {
  const poolPin = require('../scripts/CE_StoryPoolPin.js');
  const widgetTrigger = require('../scripts/CE_StoryWidgetTrigger.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  // 1) 3-level nested pool-pin via trigger.pinPath + RNG-gated outer/inner pool
  const host = createSugarCubeMockHost({
    passages: ['Bedroom', { title: 'Nested Courtyard', text: '<<nestedCourtyardPool>>' }],
    widgets: {
      nestedCourtyardPool() {
        const rng = host.Macro.get('rng');
        rng?.handler?.call({ args: [100] });
        host.Macro.get('cleareventpool').handler.call(this);
        host.Macro.get('addinlineevent').handler.call(this, 'outer_other', 5, 'Outer Other');
        if (Math.random() > 0.7) {
          host.Macro.get('addinlineevent').handler.call(this, 'courtyard_minor_events', 1, '<<nestedLevel2>>');
        }
        host.Macro.get('runeventpool').handler.call(this);
      },
      nestedLevel2() {
        host.Macro.get('cleareventpool').handler.call(this);
        host.Macro.get('addinlineevent').handler.call(this, 'courtyard_bullying', 1, '<<nestedLevel3>>');
        host.Macro.get('runeventpool').handler.call(this);
      },
      nestedLevel3() {
        host.Macro.get('cleareventpool').handler.call(this);
        host.Macro.get('addinlineevent').handler.call(this, 'courtyard_bullying_bra', 1, 'Pinned 3-level content');
        host.Macro.get('runeventpool').handler.call(this);
      },
    },
  });
  const runner = runnerMod.createRunner(host);
  const nestedRes = runner.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:pool:test:nested-3-level',
    title: 'Nested 3-level Pool',
    interactionForm: 'random-encounter',
    groupId: 'school:courtyard',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: {
      kind: 'pool-pin',
      poolPassage: 'Nested Courtyard',
      pinId: 'courtyard_bullying_bra',
      pinPath: ['courtyard_minor_events', 'courtyard_bullying', 'courtyard_bullying_bra'],
    },
    setup: {},
    allowCommit: true,
  });
  assert.equal(nestedRes.ok, true);
  assert.deepEqual(host.executedEvents.slice(-3), ['courtyard_minor_events', 'courtyard_bullying', 'courtyard_bullying_bra']);

  // 2) setup.npcs.saved initializes V.per_npc cleanly in fallback & wikifier modes
  const savedHost = createSugarCubeMockHost({ passages: ['Bedroom'] });
  widgetTrigger.applyNpcsPreset({ saved: { bait_shop_owner: { name: 'Shopkeeper' } } }, { host: savedHost, vars: savedHost.V });
  assert.equal(savedHost.V.per_npc.bait_shop_owner.name, 'Shopkeeper');

  // 3) normalizeStoreClothing populates canonical index/variable on store.* AND incomplete worn.*
  const clothHost = createSugarCubeMockHost({ passages: ['Bedroom'] });
  clothHost.setup.clothes = {
    upper: [{ index: 1, slot: 'upper', name: 't-shirt', name_cap: 'T-shirt', variable: 'tshirt', word: 'a', plural: 0, type: ['normal'], integrity: 200 }],
    neck: [{ index: 0, slot: 'neck', name: 'naked', name_cap: 'Naked', variable: 'naked', word: 'a', plural: 0, type: ['naked'], integrity: 10 }],
  };
  clothHost.V.store = { upper: [{ name: 't-shirt', location: 'gwylanChastity' }] };
  clothHost.V.worn = { neck: { name: 'naked', type: ['naked'], cursed: 0 } };
  widgetTrigger.normalizeStoreClothing(clothHost, clothHost.V);
  assert.equal(clothHost.V.store.upper[0].index, 1);
  assert.equal(clothHost.V.store.upper[0].variable, 'tshirt');
  assert.equal(clothHost.V.store.upper[0].location, 'gwylanChastity');
  assert.equal(clothHost.V.worn.neck.variable, 'naked');
  assert.equal(clothHost.V.worn.neck.index, 0);

  // 4) installNpcClothesCompatGuard fixes case-mismatched npcClothesSets & initnpc speaker slot
  let initSawIntro = null;
  let nnpcHost = null;
  const initNpcMacro = {
    handler() {
      initSawIntro = nnpcHost.V.NPCList[nnpcHost.V.index]?.intro;
    },
  };
  nnpcHost = {
    V: { NPCList: [], index: undefined },
    setup: { npcClothesSets: [{ type: 'Zephyr', upper: 'coat' }] },
    npcClothes(npc, type) {
      const hit = this.setup.npcClothesSets.find(s => s.type === type);
      if (hit) npc.clothes = { set: hit.type };
    },
    Macro: {
      get: name => name === 'initnpc' ? initNpcMacro : null,
    },
  };
  widgetTrigger.installNpcClothesCompatGuard(nnpcHost);
  const npcObj = {};
  nnpcHost.npcClothes(npcObj, 'zephyr');
  assert.equal(npcObj.clothes.set, 'Zephyr');
  nnpcHost.Macro.get('initnpc').handler.call({ args: ['Zephyr'] });
  assert.equal(initSawIntro, 0);
  assert.equal(nnpcHost.V.NPCList.length, 0);

  // 5) Zero-link non-empty inline widget gets safe return link appended
  const widgetHost = createSugarCubeMockHost({
    passages: ['Bedroom'],
    widgets: {
      proseOnlyWidget() {
        const el = this.output;
        if (el) {
          const p = widgetHost.document.createElement('p');
          p.textContent = 'Slime glow.';
          el.appendChild(p);
        }
      },
      link(label) {
        const el = this.output;
        if (el) {
          const a = widgetHost.document.createElement('a');
          a.textContent = String(label || '');
          el.appendChild(a);
        }
      },
    },
  });
  const widgetRunner = runnerMod.createRunner(widgetHost);
  const wRes = widgetRunner.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:widget:prose-only-test',
    title: 'Prose Only Widget',
    interactionForm: 'physiology-supernatural',
    groupId: 'widget:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'widget', widget: 'proseOnlyWidget', containerPassage: 'Bedroom' },
    setup: {},
    allowCommit: true,
  });
  assert.equal(wRes.ok, true);
  assert.ok(findAll(widgetHost.document.getElementById('passages'), n => n.tagName === 'A').length >= 1);
  assert.equal(typeof poolPin.helpers.withDeterministicRng, 'function');

  // 6) applyWeather maps legacy "rain"/"snow" aliases to DoL weatherTypes while keeping V.weather intact & setting temperature
  const weatherCalls = [];
  const tempCalls = [];
  const wHost = {
    V: { weather: 'clear', weatherObj: { snow: 0, keypointsArr: [{ timestamp: 0, value: 0 }], monthlyTemperatures: [{ m: 1, t: [0, 0] }] } },
    Time: { date: { month: 1, day: 1, timeStamp: 0 }, month: 1 },
    DateTime: function FakeDateTime(ts) { return { month: 1, day: Math.floor(ts / 86400) + 1, timeStamp: ts }; },
    setWeather(name, instant) { weatherCalls.push([name, instant]); },
    Weather: {
      genSettings: { weatherTypes: [{ name: 'clear' }, { name: 'lightPrecipitation' }, { name: 'heavyClouds' }] },
      Temperature: {
        updateCalled: 0,
        updateTemperature() { this.updateCalled += 1; },
        set(temp, dt) { tempCalls.push([temp, dt?.day ?? null]); },
      },
    },
  };
  widgetTrigger.applyWeather(wHost, wHost.V, 'rain');
  assert.equal(wHost.V.weather, 'rain');
  assert.deepEqual(weatherCalls.at(-1), ['lightPrecipitation', true]);
  assert.equal(tempCalls[0][0], 20);
  assert.equal(tempCalls.at(-1)[0], 20);

  tempCalls.length = 0;
  widgetTrigger.applyWeather(wHost, wHost.V, 'snow');
  assert.equal(wHost.V.weather, 'snow');
  assert.deepEqual(weatherCalls.at(-1), ['lightPrecipitation', true]);
  assert.equal(tempCalls[0][0], -10);
  assert.equal(tempCalls.at(-1)[0], -10);
  assert.ok(wHost.V.weatherObj.snow >= 200);
});

test('Phase 2B: frozen State/PRNG uses prngPull probing, rng macro override, and sandbox prng.pull snapshot restore', () => {
  const poolPin = require('../scripts/CE_StoryPoolPin.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');

  let currentPull = 10;
  const seq = Array.from({ length: 160 }, (_, idx) => (idx === 55 ? 0.04 : 0.85));
  const prng = {
    isEnabled: () => true,
    random() {
      const val = seq[currentPull % seq.length];
      currentPull += 1;
      return val;
    },
    peek(depth = 120) {
      return Array.from({ length: depth }, (_, k) => seq[(currentPull + k) % seq.length]);
    },
  };
  Object.defineProperty(prng, 'pull', {
    enumerable: true,
    get() { return currentPull; },
    set(val) { currentPull = val; },
  });
  Object.freeze(prng);

  const host = createSugarCubeMockHost({
    passages: [
      'Bedroom',
      { title: 'Frozen Prng Pool', text: '<<frozen_prng_gate>>' },
    ],
    widgets: {
      rng(min, max) {
        host.V.rng = 99;
      },
      frozen_prng_gate() {
        const roll = host.State.random();
        host.Macro.get('cleareventpool').handler.call(this);
        if (roll < 0.09) {
          host.Macro.get('addinlineevent').handler.call(this, 'frozen_pin_evt', 1, 'Pinned Frozen PRNG Event!');
        } else {
          host.Macro.get('addinlineevent').handler.call(this, 'miss_evt', 1, 'Missed Gate');
        }
        host.Macro.get('runeventpool').handler.call(this);
      },
    },
  });
  Object.defineProperty(host.State, 'prng', { value: prng, enumerable: true });
  Object.defineProperty(host.State, 'random', { value: () => prng.random(), enumerable: true });
  Object.freeze(host.State);

  // 1) Macro.get('rng').handler override under numeric rolls & V.debug + V.rngOverride
  poolPin.helpers.withDeterministicRng(host, 0.0, () => {
    host.Macro.get('rng').handler.call({ args: [1, 10] });
    assert.equal(host.V.rng, 1);
  });
  poolPin.helpers.withDeterministicRng(host, 0.99, () => {
    host.Macro.get('rng').handler.call({ args: [1, 10] });
    assert.equal(host.V.rng, 10);
  });
  host.V.debug = 1;
  host.V.rngOverride = 7;
  poolPin.helpers.withDeterministicRng(host, 0.0, () => {
    host.Macro.get('rng').handler.call({ args: [1, 10] });
    assert.equal(host.V.rng, 7);
  });
  delete host.V.debug;
  delete host.V.rngOverride;
  host.Macro.get('rng').handler.call({ args: [1, 10] });
  assert.equal(host.V.rng, 99);

  // 2) buildPrngPullProfiles discovers index 55 via peek(120) and launch in sandbox pins + restores pull
  assert.equal(Boolean(poolPin.helpers.resolveActivePrng(host)), true);
  assert.equal(poolPin.helpers.buildPrngPullProfiles(host, false).some(p => p.prngPull === 55), true);

  currentPull = 12;
  const runner = runnerMod.createRunner(host);
  const res = runner.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:frozen-prng-pin',
    title: 'Frozen PRNG Pin',
    interactionForm: 'random-encounter',
    groupId: 'encounter:frozen',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', poolPassage: 'Frozen Prng Pool', pinId: 'frozen_pin_evt' },
    setup: {},
    allowCommit: true,
  });
  assert.equal(res.ok, true);
  assert.deepEqual(host.executedEvents, ['frozen_pin_evt']);
  assert.match(findAll(host.document.getElementById('passages'), () => true).map(n => n.textContent).join(' '), /Pinned Frozen PRNG Event!/);

  // Sandbox mutated prng.pull while playing; exiting sandbox must restore pull back to 12
  assert.notEqual(host.State.prng.pull, 12);
  const exitRes = runner.getSandbox().exit();
  assert.equal(exitRes.ok, true);
  assert.equal(host.State.prng.pull, 12);

  // Also test captureStateSnapshot / restoreStateSnapshot directly with frozen State.prng
  currentPull = 23;
  const snap = sandboxMod.captureStateSnapshot(host);
  assert.equal(snap.prngPull, 23);
  currentPull = 99;
  sandboxMod.restoreStateSnapshot(host, snap);
  assert.equal(host.State.prng.pull, 23);
});

test('Phase 2B: CE_StoryRecipeRunner passageHandler injects empty-passage continue link only when zero links and zero errors exist', () => {
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  function makeFallbackTestHost(passageTitle, passageMode) {
    const host = createSugarCubeMockHost({
      passages: [
        'Bedroom',
        'Follow Dest',
        { title: passageTitle, text: '<<render_mode>>' },
      ],
      widgets: {
        link(label, dest) {
          const a = host.document.createElement('a');
          a.textContent = String(label || '');
          a.setAttribute('data-passage', String(dest || ''));
          this.output?.appendChild?.(a);
        },
        render_mode() {
          const el = this.output;
          if (!el) return;
          if (passageMode === 'prose-only') {
            const p = host.document.createElement('p');
            p.textContent = 'Empty prose passage.';
            el.appendChild(p);
          } else if (passageMode === 'with-link') {
            const a = host.document.createElement('a');
            a.textContent = 'Continue';
            el.appendChild(a);
          } else if (passageMode === 'with-error') {
            const err = host.document.createElement('div');
            err.className = 'error-view';
            err.textContent = 'Error: macro failed';
            el.appendChild(err);
          }
        },
      },
    });

    const matchesToken = (node, token) => {
      if (token.startsWith('.')) return hasClass(node, token.slice(1));
      if (token.startsWith('#')) return node.id === token.slice(1);
      if (token === 'input[type="button"]') return node.tagName === 'INPUT' && node.attributes?.type === 'button';
      if (token === 'input[type="submit"]') return node.tagName === 'INPUT' && node.attributes?.type === 'submit';
      return node.tagName === token.toUpperCase();
    };
    const queryNodeAll = (root, selector) => {
      const s = String(selector || '').trim();
      if (s === '#passages .passage:last-child') {
        const passages = host.document.getElementById('passages');
        const list = findAll(passages, n => hasClass(n, 'passage'));
        return list.length ? [list[list.length - 1]] : [];
      }
      if (s === '#passages .passage') {
        return findAll(host.document.getElementById('passages'), n => hasClass(n, 'passage'));
      }
      const parts = s.split(',').map(x => x.trim()).filter(Boolean);
      const out = [];
      for (const part of parts) {
        for (const match of findAll(root, n => matchesToken(n, part))) {
          if (!out.includes(match)) out.push(match);
        }
      }
      return out;
    };
    const attachElQueries = node => {
      node.querySelector = sel => queryNodeAll(node, sel)[0] || null;
      node.querySelectorAll = sel => queryNodeAll(node, sel);
    };
    for (const existing of findAll(host.document.body, () => true)) {
      attachElQueries(existing);
    }
    const origCreate = host.document.createElement;
    host.document.createElement = tag => {
      const el = origCreate(tag);
      attachElQueries(el);
      return el;
    };
    host.document.querySelector = sel => queryNodeAll(host.document.body, sel)[0] || null;
    host.document.querySelectorAll = sel => queryNodeAll(host.document.body, sel);
    return host;
  }

  // 1) Prose-only passage with followPassage -> appends .ce-empty-passage-continue link to Follow Dest
  const h1 = makeFallbackTestHost('Empty With Follow', 'prose-only');
  const r1 = runnerMod.createRunner(h1);
  assert.equal(r1.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:empty-follow',
    title: 'Empty Follow',
    interactionForm: 'named-npc',
    groupId: 'npc:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Empty With Follow', followPassage: 'Follow Dest' },
    setup: {},
    allowCommit: true,
  }).ok, true);
  const wraps1 = findAll(h1.document.getElementById('passages'), n => hasClass(n, 'ce-empty-passage-continue'));
  assert.equal(wraps1.length, 1);
  const links1 = findAll(wraps1[0], n => n.tagName === 'A');
  assert.equal(links1.length, 1);
  assert.equal(links1[0].attributes['data-passage'], 'Follow Dest');

  // 2) Prose-only passage without followPassage -> falls back to Bedroom
  const h2 = makeFallbackTestHost('Empty No Follow', 'prose-only');
  const r2 = runnerMod.createRunner(h2);
  assert.equal(r2.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:empty-bedroom',
    title: 'Empty Bedroom',
    interactionForm: 'named-npc',
    groupId: 'npc:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Empty No Follow' },
    setup: {},
    allowCommit: true,
  }).ok, true);
  const wraps2 = findAll(h2.document.getElementById('passages'), n => hasClass(n, 'ce-empty-passage-continue'));
  assert.equal(wraps2.length, 1);
  assert.equal(findAll(wraps2[0], n => n.tagName === 'A')[0].attributes['data-passage'], 'Bedroom');

  // 3) Passage with existing link -> untouched (no .ce-empty-passage-continue)
  const h3 = makeFallbackTestHost('Has Existing Link', 'with-link');
  assert.equal(runnerMod.createRunner(h3).launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:has-link',
    title: 'Has Link',
    interactionForm: 'named-npc',
    groupId: 'npc:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Has Existing Link', followPassage: 'Follow Dest' },
    setup: {},
    allowCommit: true,
  }).ok, true);
  assert.equal(findAll(h3.document.getElementById('passages'), n => hasClass(n, 'ce-empty-passage-continue')).length, 0);

  // 4) Passage with error node -> untouched (never mask errors)
  const h4 = makeFallbackTestHost('Has Error View', 'with-error');
  assert.equal(runnerMod.createRunner(h4).launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:has-error',
    title: 'Has Error',
    interactionForm: 'named-npc',
    groupId: 'npc:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Has Error View', followPassage: 'Follow Dest' },
    setup: {},
    allowCommit: true,
  }).ok, true);
  assert.equal(findAll(h4.document.getElementById('passages'), n => hasClass(n, 'ce-empty-passage-continue')).length, 0);
});

test('Phase 2C: probeProfilesForPin ignores unexecuted runeventpool passages until PRNG pull matches, and post-exec fallback reads fresh State.temporary', () => {
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  // Part A: passage populates T.eventpool on every roll, but only executes <<runeventpool>> when State.random() < 0.09
  let currentPull = 10;
  const seq = Array.from({ length: 160 }, (_, idx) => (idx === 55 ? 0.04 : 0.85));
  const prng = {
    isEnabled: () => true,
    random() {
      const val = seq[currentPull % seq.length];
      currentPull += 1;
      return val;
    },
    peek(depth = 120) {
      return Array.from({ length: depth }, (_, k) => seq[(currentPull + k) % seq.length]);
    },
  };
  Object.defineProperty(prng, 'pull', {
    enumerable: true,
    get() { return currentPull; },
    set(val) { currentPull = val; },
  });
  Object.freeze(prng);

  const hostA = createSugarCubeMockHost({
    passages: [
      'Bedroom',
      { title: 'Conditional Pool Passage', text: '<<fill_and_maybe_run>><<runeventpool>>' },
    ],
    onWiki(outputEl, text, h) {
      if (!String(text || '').includes('<<fill_and_maybe_run>>')) return false;
      h.Macro.get('cleareventpool').handler.call({ output: outputEl });
      h.Macro.get('addinlineevent').handler.call({ output: outputEl }, 'target_evt', 1, 'Pinned Conditional RunEventPool!');
      h.Macro.get('addinlineevent').handler.call({ output: outputEl }, 'other_evt', 1, 'Other Event');
      if (h.State.random() < 0.09) {
        h.Macro.get('runeventpool').handler.call({ output: outputEl });
      }
      return true;
    },
  });
  Object.defineProperty(hostA.State, 'prng', { value: prng, enumerable: true });
  Object.defineProperty(hostA.State, 'random', { value: () => prng.random(), enumerable: true });
  Object.freeze(hostA.State);

  currentPull = 10;
  const resA = runnerMod.createRunner(hostA).launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:conditional-runeventpool',
    title: 'Conditional RunEventPool',
    interactionForm: 'random-encounter',
    groupId: 'encounter:park',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', pool: 'Conditional Pool Passage', poolEventId: 'target_evt' },
    setup: {},
    allowCommit: true,
  });
  assert.equal(resA.ok, true);
  assert.deepEqual(hostA.executedEvents, ['target_evt']);
  assert.match(findAll(hostA.document.getElementById('passages'), () => true).map(n => n.textContent).join(' '), /Pinned Conditional RunEventPool!/);

  // Part B: post-navigation fallback reads fresh State.temporary after Engine.play replaces State.temporary reference
  let liveTemp = { stale: true };
  let playedCount = 0;
  const stateVars = { passage: 'Bedroom', location: 'home' };
  const stateObj = {
    active: { title: 'Bedroom' },
    get passage() { return this.active.title; },
    variables: stateVars,
    get temporary() { return liveTemp; },
    set temporary(val) { liveTemp = val; },
  };
  const macrosB = new Map();
  const listenersB = new Map();
  const passagesB = new Map([
    ['Bedroom', { title: 'Bedroom', text: '' }],
    ['Fresh Temp Subpool', { title: 'Fresh Temp Subpool', text: '<<fill_no_run>>' }],
  ]);
  const docEl = { tagName: 'DIV', className: 'passage', textContent: '', children: [], appendChild(c) { this.children.push(c); return c; }, querySelector: () => null, querySelectorAll: () => [] };
  const hostB = {
    StartConfig: { version: '0.5.13.8' },
    setup: {},
    document: {
      body: docEl,
      createElement: t => ({ tagName: t.toUpperCase(), className: '', textContent: '', children: [], style: {}, attributes: {}, setAttribute(k, v) { this.attributes[k] = v; }, appendChild(c) { this.children.push(c); return c; } }),
      getElementById: () => docEl,
      querySelector: () => docEl,
      querySelectorAll: () => [docEl],
    },
    jQuery: () => ({
      on(ev, fn) { const arr = listenersB.get(ev) || []; arr.push(fn); listenersB.set(ev, arr); return this; },
      one(ev, fn) { const arr = listenersB.get(ev) || []; arr.push(fn); listenersB.set(ev, arr); return this; },
      off(ev) { for (const k of [...listenersB.keys()]) if (k === ev || k.endsWith(ev)) listenersB.delete(k); return this; },
    }),
    Story: { has: t => passagesB.has(t), get: t => passagesB.get(t) },
    Macro: { has: n => macrosB.has(n), get: n => macrosB.get(n) || null },
    Engine: {
      play(t) {
        playedCount += 1;
        stateObj.active.title = t;
        // SugarCube replaces State.temporary with a brand new {} object on navigation
        liveTemp = {};
        if (t === 'Fresh Temp Subpool') {
          liveTemp.eventpool = [{ name: 'sub_evt', weight: 1, content: 'Sub' }];
        }
        return undefined;
      },
    },
    State: stateObj,
    V: stateVars,
    get T() { return liveTemp; },
  };
  macrosB.set('cleareventpool', { name: 'cleareventpool', handler() { liveTemp.eventpool = []; } });
  macrosB.set('runeventpool', { name: 'runeventpool', handler() {} });
  hostB.SugarCube = { Story: hostB.Story, Engine: hostB.Engine, State: stateObj, Macro: hostB.Macro };

  const resB = runnerMod.createRunner(hostB).launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:fresh-temp-fallback',
    title: 'Fresh Temp Fallback',
    interactionForm: 'random-encounter',
    groupId: 'encounter:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'pool-pin', pool: 'Fresh Temp Subpool', poolEventId: 'sub_evt' },
    setup: {},
    allowCommit: true,
  });
  assert.equal(resB.ok, true);
  assert.equal(playedCount, 1);
});
