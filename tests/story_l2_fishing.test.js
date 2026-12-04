const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const schema = require('../scripts/CE_StoryRecipeSchema.js');
const sandboxMod = require('../scripts/CE_StorySandbox.js');
const poolPinMod = require('../scripts/CE_StoryPoolPin.js');
const widgetTriggerMod = require('../scripts/CE_StoryWidgetTrigger.js');
const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
const versionPolicy = require('../scripts/CE_StoryVersionPolicy.js');
const eventsTabMod = require('../scripts/CE_StoryEventsTab.js');

function loadCatalogFresh() {
  delete require.cache[require.resolve('../scripts/CE_StoryCatalog.js')];
  return require('../scripts/CE_StoryCatalog.js');
}

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.id = '';
    this.className = '';
    this.textContent = '';
    this.type = '';
    this.disabled = false;
    this.onclick = null;
    this.children = [];
    this.parentNode = null;
    this.attributes = {};
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  appendChild(child) {
    if (!child) return child;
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
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  querySelector(selector) {
    const match = node => {
      if (selector === '.passage') return String(node.className || '').split(/\s+/).includes('passage');
      if (selector.startsWith('#')) return node.id === selector.slice(1);
      return false;
    };
    const stack = [...this.children];
    while (stack.length) {
      const node = stack.shift();
      if (match(node)) return node;
      stack.push(...(node.children || []));
    }
    return null;
  }
}

function createFishingMockHost(options = {}) {
  const storageMap = new Map(Object.entries(options.storage || { dolFeats: '{"existingFeat":true}' }));
  const localStorage = {
    getItem: key => (storageMap.has(key) ? storageMap.get(key) : null),
    setItem: (key, val) => storageMap.set(key, String(val)),
    removeItem: key => storageMap.delete(key),
    _dump: () => Object.fromEntries(storageMap.entries()),
  };

  const baseNpcNames = [
    'Avery', 'Bailey', 'Briar', 'Charlie', 'Darryl', 'Doren', 'Eden', 'Gwylan',
    'Harper', 'Jordan', 'Kylar', 'Landry', 'Leighton', 'Mason', 'Morgan', 'River',
    'Robin', 'Sam', 'Sirris', 'Whitney', 'Winter', 'Black Wolf', 'Niki', 'Quinn',
    'Remy', 'Alex', 'Great Hawk', 'Wren', 'Sydney', 'Ivory Wraith', 'Zephyr', 'Night Monster',
  ];

  // Hostile non-fishing starting state so L2 setup presets are genuinely exercised.
  const variables = structuredClone(options.V || {
    passage: 'Bedroom',
    location: 'home',
    bus: 'home',
    outside: 0,
    inwater: 0,
    weather: 'heavyClouds',
    weatherObj: { ice: { lake: 0 } },
    timeStamp: 72000, // 03:00 on day 1 (nighttime, Bait Shop closed)
    daystate: 'night',
    money: 200,
    exposed: 0,
    leftarm: 'bound',
    rightarm: 0,
    moor: 0,
    moor_hunt: 0,
    hallucinations: 0,
    backgroundTraits: [],
    whitneyromance: 0,
    settings: {
      swarmsEnabled: false,
      lurkersEnabled: false,
      plantsEnabled: false,
      tentaclesEnabled: false,
    },
    player: { penisExist: false, vaginaExist: true },
    worn: {
      upper: { name: 't-shirt', type: ['normal'], integrity: 100, exposed: 0 },
      lower: { name: 'jeans', type: ['normal'], integrity: 100, exposed: 0 },
      under_upper: { name: 'naked', type: ['naked'], integrity: 0, exposed: 1 },
      under_lower: { name: 'plain panties', type: ['normal'], integrity: 100, exposed: 0 },
      handheld: { name: 'umbrella', variable: 'umbrella', type: ['rainproof'], integrity: 100 },
      genitals: { name: 'naked', type: ['naked'], integrity: 0 },
    },
    wardrobe: { upper: [], lower: [], handheld: [], genitals: [] },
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
    })),
    NPCList: [],
    per_npc: {},
    foodstuff: { apple: { name: 'apple', amount: 1 } },
    plants_known: [],
    recipes: [],
    fishing: {
      currentBait: undefined,
      autoRebait: false,
      baitShopRequestsCompleted: 0,
      locationsFound: [],
      record: {},
      waitsSinceLastCatch: 0,
    },
    daily: {},
    weekly: {},
    feats: { locked: false, currentSave: {}, allSaves: {} },
  });

  const temporary = structuredClone(options.T || { keepTemp: 'original' });
  const state = {
    active: { title: variables.passage || 'Bedroom' },
    get passage() { return state.active.title; },
    variables,
    temporary,
  };

  const C = { npc: {} };
  for (let i = 0; i < baseNpcNames.length; i += 1) {
    Object.defineProperty(C.npc, baseNpcNames[i], {
      enumerable: true,
      get: () => state.variables.NPCName[i],
      set: val => { state.variables.NPCName[i] = val; },
    });
  }

  class DateTime {
    constructor(year = 2022, month = 9, day = 4, hour = 0, minute = 0, second = 0) {
      const base = Date.UTC(2022, 8, 4, 7, 0, 0);
      if (arguments.length === 1) {
        const ts = typeof year === 'number' ? year : year.timeStamp;
        const d = new Date(base + ts * 1000);
        this.year = d.getUTCFullYear();
        this.month = d.getUTCMonth() + 1;
        this.day = d.getUTCDate();
        this.hour = d.getUTCHours();
        this.minute = d.getUTCMinutes();
        this.second = d.getUTCSeconds();
        this.timeStamp = ts;
      } else {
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
    get weekDay() { return new Date(Date.UTC(this.year, this.month - 1, this.day)).getUTCDay() + 1; }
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
    get daystate() { return currentDate.dayState; },
    get schoolDay() { return Time.weekDay >= 2 && Time.weekDay <= 6; },
    get schoolTime() { return Time.schoolDay && Time.hour >= 8 && Time.hour < 15; },
    set(ts = state.variables.timeStamp) {
      if (ts instanceof DateTime) {
        state.variables.timeStamp = ts.timeStamp;
        currentDate = ts;
      } else {
        state.variables.timeStamp = ts;
        currentDate = new DateTime(ts);
      }
    },
    setDate(dt) { Time.set(dt); },
    setTime(hour, minute = 0) {
      Time.setDate(new DateTime(currentDate.year, currentDate.month, currentDate.day, hour, minute, 0));
    },
    pass(seconds) {
      Time.set((state.variables.timeStamp || 0) + seconds);
    },
  };
  Time.set(variables.timeStamp);

  const Weather = {
    get name() { return state.variables.weather || 'clear'; },
    get precipitation() {
      return ['lightPrecipitation', 'heavyPrecipitation', 'storm', 'thunderstorm'].includes(Weather.name)
        ? 'rain'
        : 'none';
    },
    get dayState() { return Time.dayState; },
    isFrozen(key) { return (state.variables.weatherObj?.ice?.[key] ?? 0) > 40; },
    WeatherGeneration: {
      setWeather(name) { state.variables.weather = name; },
    },
  };

  function pcAreArmsBound(arm = 'any') {
    if (arm === 'any') return state.variables.leftarm === 'bound' || state.variables.rightarm === 'bound';
    if (arm === 'both') return state.variables.leftarm === 'bound' && state.variables.rightarm === 'bound';
    return state.variables[arm + 'arm'] === 'bound';
  }
  function canStartFishing() {
    return Boolean(state.variables.debug) || (!pcAreArmsBound('any') && Boolean(state.variables.worn?.handheld?.type?.includes('fishing_rod')));
  }
  function baitShopOpen() {
    return Time.hour >= 6 && Time.hour < 19;
  }
  function numberOfFishCaught() {
    return Object.values(state.variables.fishing?.record || {}).reduce((sum, r) => sum + (r.numCaught || 0), 0);
  }
  function fishingMinutesIntoSession(minutes) {
    const start = state.variables.daily?.fishing?.[state.variables.bus]?.sessionStartTime;
    return start !== undefined && (Time.date.timeStamp - start) >= minutes * 60;
  }
  function fishingHasMinutesPassedSinceNpcArrival(minutes) {
    const arrival = state.variables.daily?.fishing?.eventArrivalTime;
    return arrival !== undefined && (Time.date.timeStamp - arrival) >= minutes * 60;
  }
  function isPlayerFishingAlone() {
    switch (state.variables.bus) {
      case 'fishingBeach':
        return [undefined, 'finished'].includes(state.variables.daily?.fishing?.fishingBeach?.fisher?.phase);
      case 'fishingPier':
        return [undefined, 'finished'].includes(state.variables.daily?.fishing?.fishingPier?.fisher?.phase)
          && [undefined, 'finished'].includes(state.variables.daily?.fishing?.fishingPier?.whitney?.phase);
      case 'fishingMoor':
        return [undefined, 'finished'].includes(state.variables.daily?.fishing?.fishingMoor?.hikers?.phase)
          && [undefined, 'finished'].includes(state.variables.daily?.fishing?.fishingMoor?.fox?.phase);
      case 'fishingCoastPath':
      case 'fishingForestLake':
        return true;
      default:
        throw new Error(`isPlayerFishingAlone: unknown bus "${state.variables.bus}"`);
    }
  }
  function isInPark(name) {
    if (name.toLowerCase() !== 'whitney') return false;
    return ['active', 'rescued'].includes(C.npc.Whitney.state)
      && C.npc.Whitney.init === 1
      && Weather.precipitation !== 'none'
      && Time.dayState === 'day'
      && !Time.schoolTime;
  }
  function initFishingSpot(bus, extra = {}) {
    state.variables.bus = bus;
    state.variables.daily.fishing ??= {};
    state.variables.daily.fishing.trashCaught ??= 0;
    state.variables.daily.fishing[bus] ??= {};
    state.variables.daily.fishing[bus].sessionStartTime ??= Time.date.timeStamp;
    Object.assign(state.variables.daily.fishing[bus], extra);
  }
  function updateFishRecord(fishKey, fishSize, bus) {
    state.variables.fishing.record ??= {};
    state.variables.fishing.record[fishKey] ??= { numCaught: 0, largest: fishSize, foundIn: [] };
    state.variables.fishing.waitsSinceLastCatch = 0;
    const rec = state.variables.fishing.record[fishKey];
    rec.numCaught += 1;
    rec.largest = Math.max(rec.largest, fishSize);
    if (!rec.foundIn.includes(bus)) rec.foundIn.push(bus);
    if (fishKey === 'bass' && rec.numCaught === 1) {
      host.Macro.get('earnFeat').handler('Nice Bass');
    }
  }

  const body = new FakeElement('body');
  const passagesEl = new FakeElement('div');
  passagesEl.id = 'passages';
  const activePassageEl = new FakeElement('div');
  activePassageEl.className = 'passage';
  passagesEl.appendChild(activePassageEl);
  body.appendChild(passagesEl);

  const document = {
    body,
    head: new FakeElement('head'),
    createElement: tag => new FakeElement(tag),
    getElementById: id => {
      const stack = [body, document.head];
      while (stack.length) {
        const node = stack.shift();
        if (node.id === id) return node;
        stack.push(...(node.children || []));
      }
      return null;
    },
  };

  const listeners = new Map();
  const oneListeners = new Map();
  const jQuery = () => ({
    off(event, handler) {
      if (!handler) {
        for (const k of [...listeners.keys()]) if (k === event || k.startsWith(event + '.')) listeners.delete(k);
        for (const k of [...oneListeners.keys()]) if (k === event || k.startsWith(event + '.')) oneListeners.delete(k);
      } else {
        listeners.set(event, (listeners.get(event) || []).filter(fn => fn !== handler));
        oneListeners.set(event, (oneListeners.get(event) || []).filter(fn => fn !== handler));
      }
      return this;
    },
    on(event, handler) {
      const arr = listeners.get(event) || [];
      arr.push(handler);
      listeners.set(event, arr);
      return this;
    },
    one(event, handler) {
      const arr = oneListeners.get(event) || [];
      arr.push(handler);
      oneListeners.set(event, arr);
      return this;
    },
  });
  const emit = (event, payload) => {
    const evt = { type: event, ...(payload && typeof payload === 'object' ? payload : {}) };
    for (const [k, list] of [...listeners.entries()]) {
      if (k === event || k.startsWith(event + '.')) for (const fn of [...list]) fn(evt, payload);
    }
    for (const [k, list] of [...oneListeners.entries()]) {
      if (k === event || k.startsWith(event + '.')) {
        oneListeners.delete(k);
        for (const fn of [...list]) fn(evt, payload);
      }
    }
  };

  const executedEvents = [];
  const errorsReported = [];
  let fallbackRollCount = 0;

  function rollWeightedRandomFromArray(items) {
    fallbackRollCount += 1;
    return items.find(item => item && Number(item.weight) > 0) || null;
  }

  const macros = new Map();
  macros.set('earnFeat', {
    name: 'earnFeat',
    handler(featName) {
      if (!featName || state.variables.feats.locked || state.variables.statFreeze) return;
      state.variables.feats.currentSave[featName] = '2026-12-04';
      state.variables.feats.allSaves[featName] = '2026-12-04';
      localStorage.setItem('dolFeats', JSON.stringify(state.variables.feats.allSaves));
    },
  });
  macros.set('cleareventpool', {
    name: 'cleareventpool',
    handler() { state.temporary.eventpool = []; },
  });
  macros.set('addinlineevent', {
    name: 'addinlineevent',
    handler(name, weight = 1, content = '') {
      state.temporary.eventpool.push({ name, weight, content });
    },
  });
  macros.set('runeventpool', {
    name: 'runeventpool',
    handler() {
      let pick = null;
      if (state.variables.eventPoolOverride !== undefined) {
        pick = state.temporary.eventpool.find(e => e.name === state.variables.eventPoolOverride) || null;
        delete state.variables.eventPoolOverride;
      }
      if (!pick) pick = host.rollWeightedRandomFromArray(state.temporary.eventpool);
      if (!pick) throw new Error('Event pool is empty');
      executedEvents.push({ passage: state.passage, name: pick.name, content: pick.content });
      if (typeof pick.onRun === 'function') pick.onRun();
    },
  });

  function assertLoadNpc(key) {
    if (!state.variables.per_npc?.[key]) {
      errorsReported.push(`loadNPC called with an undefined NPC name (${key})`);
      throw new Error(`loadNPC missing: ${key}`);
    }
  }

  const passageHandlers = new Map([
    ['Bedroom', { title: 'Bedroom', text: '' }],
    ['Mer Pier', { title: 'Mer Pier', text: '' }],
    ['Beach', { title: 'Beach', text: '' }],
    ['Coast Path', { title: 'Coast Path', text: '' }],
    ['Lake Fishing Rock', { title: 'Lake Fishing Rock', text: '' }],
    ['Moor', { title: 'Moor', text: '' }],
    ['Docks', { title: 'Docks', text: '' }],
    ['Sea Docks', { title: 'Sea Docks', text: '' }],
    ['Fishing Pier Wait', {
      title: 'Fishing Pier Wait',
      text: '<<runFishingPierWait>>',
      run() {
        state.variables.outside = 0;
        initFishingSpot('fishingPier', {
          fisher: state.variables.daily?.fishing?.fishingPier?.fisher || {},
          whitney: state.variables.daily?.fishing?.fishingPier?.whitney || {},
        });
        assert.equal(canStartFishing(), true, 'Pier Wait requires rod + unlocked arms');
      },
    }],
    ['Fishing Beach Wait', {
      title: 'Fishing Beach Wait',
      text: '<<runFishingBeachWait>>',
      run() {
        initFishingSpot('fishingBeach', {
          fisher: state.variables.daily?.fishing?.fishingBeach?.fisher || {},
        });
        assert.equal(canStartFishing(), true, 'Beach Wait requires rod + unlocked arms');
        const ex = Weather.dayState === 'night' || state.variables.exposed === 0;
        assert.equal(ex, true, 'Beach Wait exhibitionism check');
      },
    }],
    ['Fishing Coast Path Approach Down', {
      title: 'Fishing Coast Path Approach Down',
      text: '<<runCoastDown>>',
      run() {
        assert.equal(state.variables.fishing.locationsFound.includes('fishingCoastPath'), true);
        state.variables.bus = 'fishingCoastPathApproach';
      },
    }],
    ['Fishing Coast Path Approach', {
      title: 'Fishing Coast Path Approach',
      text: '',
      run() {
        assert.equal(canStartFishing(), true);
      },
    }],
    ['Fishing Coast Path Wait', {
      title: 'Fishing Coast Path Wait',
      text: '<<runFishingCoastPathWait>>',
      run() {
        initFishingSpot('fishingCoastPath');
        assert.equal(canStartFishing(), true);
        assert.equal(state.variables.fishing.locationsFound.includes('fishingCoastPath'), true);
      },
    }],
    ['Fishing Forest Lake Wait', {
      title: 'Fishing Forest Lake Wait',
      text: '<<runFishingForestLakeWait>>',
      run() {
        state.variables.fishing.fishingForestLake ??= { event: 'none', eventDanger: 0 };
        initFishingSpot('fishingForestLake');
        assert.equal(canStartFishing(), true);
      },
    }],
    ['Fishing Moor Wait', {
      title: 'Fishing Moor Wait',
      text: '<<runFishingMoorWait>>',
      run() {
        state.variables.fishing.fishingMoor ??= { event: 'none', eventDanger: 0 };
        initFishingSpot('fishingMoor', {
          fox: state.variables.daily?.fishing?.fishingMoor?.fox || {},
          hikers: state.variables.daily?.fishing?.fishingMoor?.hikers || {},
        });
        assert.equal(canStartFishing(), true);
      },
    }],
  ]);

  if (options.extraMacros) {
    for (const [k, def] of Object.entries(options.extraMacros)) {
      macros.set(k, typeof def === 'function' ? { name: k, handler: def } : def);
    }
  }
  if (options.extraPassages) {
    for (const [k, v] of Object.entries(options.extraPassages)) passageHandlers.set(k, v);
  }

  const played = [];
  const host = {
    StartConfig: { version: '0.5.13.8' },
    setup: {
      clothes: {
        handheld: [
          { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0 },
          { name: 'fishing rod', variable: 'fishingrod', type: ['fishing_rod'], integrity: 100, integrity_max: 100 },
        ],
      },
      foodstuff: {
        bait_worm: { name: 'bait_worm', is_fishing_bait: true },
        bread: { name: 'bread', is_fishing_bait: true },
        baitfish: { name: 'baitfish', is_fishing_bait: true },
        haddock: { name: 'haddock', shop: { sell_price: 20 } },
      },
      CEStoryVersionPolicy: versionPolicy,
      CEStoryRecipeSchema: schema,
      CEStoryPoolPin: poolPinMod,
      CEStoryWidgetTrigger: widgetTriggerMod,
    },
    SugarCube: {
      Story: {
        has: title => passageHandlers.has(title),
        get: title => passageHandlers.get(title) || null,
      },
      Engine: {
        play(title) {
          if (!passageHandlers.has(title)) return false;
          played.push(title);
          state.active.title = title;
          state.variables.passage = title;
          state.temporary = {};
          emit(':passageinit', { passage: { title } });
          const p = passageHandlers.get(title);
          if (typeof p.run === 'function') p.run();
          if (p.text && host.Wikifier) new host.Wikifier(activePassageEl, p.text);
          emit(':passagedisplay', { passage: { title } });
          return true;
        },
      },
      State: state,
      Macro: {
        has: name => macros.has(name),
        get: name => macros.get(name) || null,
      },
    },
    Time,
    DateTime,
    Weather,
    C,
    localStorage,
    document,
    jQuery,
    rollWeightedRandomFromArray,
    canStartFishing,
    baitShopOpen,
    numberOfFishCaught,
    fishingMinutesIntoSession,
    fishingHasMinutesPassedSinceNpcArrival,
    isPlayerFishingAlone,
    isInPark,
    updateFishRecord,
    assertLoadNpc,
    get V() { return state.variables; },
    get T() { return state.temporary; },
    get executedEvents() { return executedEvents; },
    get played() { return played; },
    get errorsReported() { return errorsReported; },
    get fallbackRollCount() { return fallbackRollCount; },
    Wikifier: class MockWikifier {
      constructor(output, text) {
        const matches = [...String(text || '').matchAll(/<<([A-Za-z0-9_]+)>>/g)];
        for (const m of matches) {
          const macro = host.SugarCube.Macro.get(m[1]);
          if (macro) macro.handler.call({ output });
        }
      }
    },
    registerPassages(map) {
      for (const [k, v] of Object.entries(map)) passageHandlers.set(k, v);
    },
  };
  host.Story = host.SugarCube.Story;
  host.Engine = host.SugarCube.Engine;
  host.State = host.SugarCube.State;
  host.Macro = host.SugarCube.Macro;
  const sandbox = sandboxMod.createSandbox(host);
  host.setup.CEStorySandbox = sandbox;
  return host;
}

test('Slice 1: all 5 fishing spots (Pier, Beach, Coast Path Approach/Wait, Forest Lake, Moor) launch L2 in sandbox, run catch loop, and restore zero leaks', () => {
  const catalog = loadCatalogFresh();
  const byId = new Map(catalog.EVENTS.map(e => [e.eventId, e]));

  const spotSpecs = [
    {
      eventId: 'dol-0.5.13.8:passage:fishing-pier-wait',
      startPassage: 'Fishing Pier Wait',
      expectedLocation: 'mer_pier',
      expectedBus: 'fishingPier',
      exitHub: 'Mer Pier',
    },
    {
      eventId: 'dol-0.5.13.8:passage:fishing-beach-wait',
      startPassage: 'Fishing Beach Wait',
      expectedLocation: 'beach',
      expectedBus: 'fishingBeach',
      exitHub: 'Beach',
    },
    {
      eventId: 'dol-0.5.13.8:passage:fishing-coast-path-approach-down',
      startPassage: 'Fishing Coast Path Approach Down',
      expectedLocation: 'coastpath',
      expectedBus: 'fishingCoastPathApproach',
      viaPassages: ['Fishing Coast Path Approach', 'Fishing Coast Path Wait'],
      exitHub: 'Coast Path',
    },
    {
      eventId: 'dol-0.5.13.8:passage:fishing-coast-path-wait',
      startPassage: 'Fishing Coast Path Wait',
      expectedLocation: 'coastpath',
      expectedBus: 'fishingCoastPath',
      exitHub: 'Coast Path',
    },
    {
      eventId: 'dol-0.5.13.8:passage:fishing-forest-lake-wait',
      startPassage: 'Fishing Forest Lake Wait',
      expectedLocation: 'lake',
      expectedBus: 'fishingForestLake',
      exitHub: 'Lake Fishing Rock',
    },
    {
      eventId: 'dol-0.5.13.8:passage:fishing-moor-wait',
      startPassage: 'Fishing Moor Wait',
      expectedLocation: 'moor',
      expectedBus: 'fishingMoor',
      exitHub: 'Moor',
    },
  ];

  for (const spec of spotSpecs) {
    const recipe = byId.get(spec.eventId);
    assert.ok(recipe, `missing catalog entry: ${spec.eventId}`);
    assert.equal(recipe.playabilityTier, 'L2', `${spec.eventId} must be L2`);
    assert.equal(schema.validateRecipe(recipe).valid, true, spec.eventId);

    const host = createFishingMockHost();
    const beforeV = sandboxMod.cloneValue(host.V);
    const beforeT = sandboxMod.cloneValue(host.T);
    const beforeStorage = host.localStorage._dump();
    const runner = runnerMod.createRunner(host);

    const launchRes = runner.launch(recipe, { mode: 'sandbox' });
    assert.equal(launchRes.ok, true, `${spec.eventId}: ${JSON.stringify(launchRes)}`);
    assert.equal(host.State.passage, spec.startPassage);
    assert.equal(host.V.location, spec.expectedLocation);
    assert.equal(host.V.bus, spec.expectedBus);
    assert.equal(host.canStartFishing(), true, `${spec.eventId} must equip rod + unlock arms`);
    assert.ok(host.V.fishing.currentBait, `${spec.eventId} must equip bait`);

    if (spec.viaPassages) {
      for (const nextP of spec.viaPassages) {
        assert.equal(host.Engine.play(nextP), true);
      }
    }

    // Catch a bass in sandbox (triggers earnFeat "Nice Bass", which sandbox must suppress!)
    host.updateFishRecord('bass', 55, host.V.bus);
    host.Time.pass(300);
    assert.equal(host.V.feats.currentSave['Nice Bass'], undefined);
    assert.equal(host.Engine.play(spec.exitHub), true);

    const exitRes = runner.getSandbox().exit();
    assert.equal(exitRes.ok, true);
    assert.deepEqual(host.V, beforeV, `${spec.eventId} V leaked`);
    assert.deepEqual(host.T, beforeT, `${spec.eventId} T leaked`);
    assert.equal(host.State.passage, 'Bedroom');
    assert.deepEqual(host.localStorage._dump(), beforeStorage, `${spec.eventId} storage leaked`);
  }
});

test('Slice 2: Bait Shop request loop (Bait Shop, Bait Shop Request, Bait Shop Give Fish, Pier shackOwnerBreak) executes end-to-end in sandbox and restores cleanly', () => {
  const catalog = loadCatalogFresh();
  const byId = new Map(catalog.EVENTS.map(e => [e.eventId, e]));

  for (const id of [
    'dol-0.5.13.8:passage:bait-shop',
    'dol-0.5.13.8:passage:bait-shop-request',
    'dol-0.5.13.8:passage:bait-shop-give-fish',
    'dol-0.5.13.8:pool:fishing-pier-wait-loop:shackownerbreak',
  ]) {
    const recipe = byId.get(id);
    assert.ok(recipe, `missing ${id}`);
    assert.equal(recipe.playabilityTier, 'L2', `${id} must be L2`);
  }

  // 2A. Bait Shop Request -> Accept -> Catch haddock -> Ready -> Bait Shop -> Give Fish -> Teach Dish -> Restore
  const hostA = createFishingMockHost({
    extraPassages: {
      'Bait Shop': {
        title: 'Bait Shop',
        text: '',
        run() {
          assert.equal(hostA.baitShopOpen(), true, 'Bait Shop must open within 6..18');
          hostA.V.outside = 0;
          hostA.V.location = 'mer_pier';
          hostA.V.bus = 'baitShop';
          hostA.V.per_npc.bait_shop_owner ??= { name: 'Shopkeeper', pronoun: 'm', type: 'human', pronouns: { he: 'he', his: 'his', him: 'him' } };
        },
      },
      'Bait Shop Request': {
        title: 'Bait Shop Request',
        text: '',
        run() {
          assert.equal(hostA.baitShopOpen(), true, 'Bait Shop Request requires open hours');
          hostA.assertLoadNpc('bait_shop_owner');
          hostA.numberOfFishCaught();
          hostA.V.daily.fishing.baitShopRequestFish = 'haddock';
        },
      },
      'Bait Shop Owner Fish Request Response': {
        title: 'Bait Shop Owner Fish Request Response',
        text: '',
        run() {
          hostA.assertLoadNpc('bait_shop_owner');
          hostA.V.daily.fishing.baitShopRequest = 'requested';
        },
      },
      'Bait Shop Give Fish': {
        title: 'Bait Shop Give Fish',
        text: '',
        run() {
          const fish = hostA.V.daily.fishing.baitShopRequestFish;
          assert.equal(hostA.V.daily.fishing.baitShopRequest, 'ready');
          assert.ok(hostA.V.foodstuff[fish]?.amount >= 1, 'requested fish must be in inventory');
          assert.ok(hostA.V.NPCList[0] || hostA.V.per_npc.bait_shop_owner, 'shopkeeper NPC must be loaded');
          const pay = hostA.setup.foodstuff[fish].shop.sell_price * 15;
          hostA.V.foodstuff[fish].amount -= 1;
          hostA.V.daily.fishing.baitShopRequest = 'delivered';
          hostA.V.fishing.baitShopRequestsCompleted += 1;
          hostA.V.money += pay;
          hostA.V.baitShopTeachRecipe = 'fish_and_chips';
        },
      },
      'Bait Shop Teach Dish': {
        title: 'Bait Shop Teach Dish',
        text: '',
      },
      'Bait Shop Teach Dish Accept': {
        title: 'Bait Shop Teach Dish Accept',
        text: '',
        run() {
          hostA.V.recipes.push(hostA.V.baitShopTeachRecipe);
          delete hostA.V.baitShopTeachRecipe;
        },
      },
    },
  });
  const beforeVarsA = sandboxMod.cloneValue(hostA.V);
  const runnerA = runnerMod.createRunner(hostA);

  assert.equal(runnerA.launch(byId.get('dol-0.5.13.8:passage:bait-shop-request'), { mode: 'sandbox' }).ok, true);
  assert.equal(hostA.Engine.play('Bait Shop Owner Fish Request Response'), true);
  assert.equal(hostA.V.daily.fishing.baitShopRequest, 'requested');
  assert.equal(hostA.Engine.play('Mer Pier'), true);

  // Simulate catching & stowing the requested haddock
  hostA.V.foodstuff.haddock = { name: 'haddock', amount: 1 };
  if (hostA.V.daily.fishing.baitShopRequest === 'requested' && hostA.V.daily.fishing.baitShopRequestFish === 'haddock' && hostA.baitShopOpen()) {
    hostA.V.daily.fishing.baitShopRequest = 'ready';
  }
  assert.equal(hostA.Engine.play('Bait Shop'), true);
  assert.equal(hostA.Engine.play('Bait Shop Give Fish'), true);
  assert.equal(hostA.V.daily.fishing.baitShopRequest, 'delivered');
  assert.equal(hostA.V.fishing.baitShopRequestsCompleted, 1);
  assert.equal(hostA.V.money, 500);
  assert.equal(hostA.Engine.play('Bait Shop Teach Dish'), true);
  assert.equal(hostA.Engine.play('Bait Shop Teach Dish Accept'), true);
  assert.equal(hostA.Engine.play('Bait Shop'), true);
  assert.equal(runnerA.getSandbox().exit().ok, true);
  assert.deepEqual(hostA.V, beforeVarsA);

  // 2B. Direct launch of Bait Shop & Bait Shop Give Fish preserves live money on Bait Shop and delivers cleanly on Give Fish
  const beforeVarsB = sandboxMod.cloneValue(hostA.V);
  assert.equal(runnerA.launch(byId.get('dol-0.5.13.8:passage:bait-shop'), { mode: 'sandbox' }).ok, true);
  assert.equal(hostA.V.money, beforeVarsB.money);
  assert.equal(runnerA.getSandbox().exit().ok, true);
  assert.deepEqual(hostA.V, beforeVarsB);

  assert.equal(runnerA.launch(byId.get('dol-0.5.13.8:passage:bait-shop-give-fish'), { mode: 'sandbox' }).ok, true);
  assert.equal(hostA.V.daily.fishing.baitShopRequest, 'delivered');
  assert.equal(hostA.V.fishing.baitShopRequestsCompleted, 1);
  assert.equal(runnerA.getSandbox().exit().ok, true);
  assert.deepEqual(hostA.V, beforeVarsB);

  // 2C. Pier pool-pin: shackOwnerBreak (lunch hour 12-13, baitShopIntro set, baitShopRequest === 'willRequest')
  const hostC = createFishingMockHost({
    extraPassages: {
      'Fishing Pier Shack Owner Break': {
        title: 'Fishing Pier Shack Owner Break',
        text: '',
        run() {
          hostC.assertLoadNpc('bait_shop_owner');
          hostC.V.daily.fishing.baitShopRequestFish = 'haddock';
          hostC.V.daily.fishing.baitShopRequest = 'requested';
        },
      },
      'Fishing Pier Wait Loop': {
        title: 'Fishing Pier Wait Loop',
        text: '<<buildPierPool>><<runeventpool>>',
      },
    },
    extraMacros: {
      buildPierPool() {
        hostC.Macro.get('cleareventpool').handler();
        const v = hostC.V;
        if (v.fishing?.baitShopIntro !== undefined
          && hostC.baitShopOpen()
          && (hostC.Time.hour === 12 || hostC.Time.hour === 13)
          && [undefined, 'finished'].includes(v.daily?.fishing?.fishingPier?.whitney?.phase)
          && v.daily?.fishing?.baitShopRequest === 'willRequest') {
          hostC.T.eventpool.push({
            name: 'shackOwnerBreak',
            weight: 100,
            content: '',
            onRun() { hostC.Engine.play('Fishing Pier Shack Owner Break'); },
          });
        }
        hostC.T.eventpool.push({ name: 'wait', weight: 40, content: '' });
      },
    },
  });

  const beforeVarsC = sandboxMod.cloneValue(hostC.V);
  const runnerC = runnerMod.createRunner(hostC);
  const pinRes = runnerC.launch(byId.get('dol-0.5.13.8:pool:fishing-pier-wait-loop:shackownerbreak'), { mode: 'sandbox' });
  assert.equal(pinRes.ok, true, JSON.stringify(pinRes));
  assert.equal(hostC.executedEvents.at(-1).name, 'shackOwnerBreak');
  assert.equal(hostC.V.daily.fishing.baitShopRequest, 'requested');
  assert.equal(hostC.fallbackRollCount, 0);
  assert.equal(hostC.V.eventPoolOverride, undefined);
  assert.equal(runnerC.getSandbox().exit().ok, true);
  assert.deepEqual(hostC.V, beforeVarsC);
});

function buildWhitneyAndHawkPassages(host, overrides = {}) {
  const whitneyPassages = {
    'Fishing Pier Whitney Arrive': {
      title: 'Fishing Pier Whitney Arrive',
      text: '',
      run() {
        host.V.daily.fishing.fishingPier.whitney.phase = 'idle';
        host.V.daily.fishing.fishingPier.whitney.age = 0;
        host.V.daily.fishing.eventArrivalTime = host.Time.date.timeStamp;
        host.V.whitneyFishingSeen = true;
      },
    },
    'Fishing Pier Whitney Bully Fisher': {
      title: 'Fishing Pier Whitney Bully Fisher',
      text: '',
      run() {
        host.assertLoadNpc('fishing_pier_npc_fisher');
        host.V.daily.fishing.fishingPier.fisher.phase = 'finished';
        host.V.daily.fishing.fishingPier.whitney.phase = 'idle';
        host.V.daily.fishing.fishingPier.whitney.age = 0;
        host.V.daily.fishing.eventArrivalTime = host.Time.date.timeStamp;
      },
    },
    'Fishing Whitney Drink Offer': {
      title: 'Fishing Whitney Drink Offer',
      text: '',
      run() {
        assert.equal(host.V.whitneyromance, 1);
      },
    },
    'Fishing Whitney Pier Bet': {
      title: 'Fishing Whitney Pier Bet',
      text: '',
      run() {
        assert.equal(host.C.npc.Whitney.init, 1);
        host.V.daily.fishing.fishingPier.whitney.phase = 'bet';
        host.V.fishing.whitney.betFails = 0;
        host.V.weekly.fishing.whitneyBet = true;
      },
    },
    'Fishing Whitney Decline Game No Fight': {
      title: 'Fishing Whitney Decline Game No Fight',
      text: '',
      run() {
        assert.equal(host.V.whitneyromance, 1);
        host.C.npc.Whitney.dom -= 1;
        host.V.daily.fishing.fishingPier.whitney.phase = 'idle';
      },
    },
    'Fishing Whitney Decline Game': {
      title: 'Fishing Whitney Decline Game',
      text: '',
      run() {
        host.C.npc.Whitney.dom -= 1;
      },
    },
    'Fishing Pier Catch': {
      title: 'Fishing Pier Catch',
      text: '',
      run() {
        if (host.V.daily?.fishing?.fishingPier?.whitney?.phase === 'bet') {
          const fish = host.V.fishingHookedFish;
          assert.ok(fish && typeof fish.size === 'number');
          host.V.lastBetWinner = fish.size > 60 ? 'whitney' : 'friend';
        }
      },
    },
    'Fishing Whitney Pier Bet Fail 1': { title: 'Fishing Whitney Pier Bet Fail 1', text: '' },
    'Fishing Whitney Pier Bet Fail 2': { title: 'Fishing Whitney Pier Bet Fail 2', text: '' },
    'Fishing Pier Whitney Idle Leave': {
      title: 'Fishing Pier Whitney Idle Leave',
      text: '',
      run() { host.V.daily.fishing.fishingPier.whitney.phase = 'finished'; },
    },
    'Fishing Pier Whitney Leave Night': {
      title: 'Fishing Pier Whitney Leave Night',
      text: '',
      run() { host.V.daily.fishing.fishingPier.whitney.phase = 'finished'; },
    },
    'Fishing Pier Whitney Bet Leave Night': {
      title: 'Fishing Pier Whitney Bet Leave Night',
      text: '',
      run() { host.V.daily.fishing.fishingPier.whitney.phase = 'finished'; },
    },
    'Fishing Pier Wait Loop': {
      title: 'Fishing Pier Wait Loop',
      text: '<<buildPierWhitneyPool>><<runeventpool>>',
    },
    'Fishing Moor Hawk Hunt': {
      title: 'Fishing Moor Hawk Hunt',
      text: '',
      run() {
        host.C.npc['Great Hawk'].init = 1;
      },
    },
    'Fishing Moor Wait Loop': {
      title: 'Fishing Moor Wait Loop',
      text: '<<buildMoorHawkPool>><<runeventpool>>',
    },
    ...overrides,
  };
  return whitneyPassages;
}

test('Slice 3: Whitney Pier Bet loop (win/friend-win/2x-fail/decline), Whitney pier pool-pins, and Great Hawk moor hunt validate, execute deterministically, and restore cleanly', () => {
  const catalog = loadCatalogFresh();
  const byId = new Map(catalog.EVENTS.map(e => [e.eventId, e]));

  const targetIds = [
    'dol-0.5.13.8:passage:fishing-whitney-pier-bet',
    'dol-0.5.13.8:pool:fishing-pier-wait-loop:whitneyarrive',
    'dol-0.5.13.8:pool:fishing-pier-wait-loop:whitneybullyfisher',
    'dol-0.5.13.8:pool:fishing-pier-wait-loop:whitneycideroffer',
    'dol-0.5.13.8:pool:fishing-pier-wait-loop:whitneybet',
    'dol-0.5.13.8:pool:fishing-pier-wait-loop:whitneyidleleave',
    'dol-0.5.13.8:pool:fishing-pier-wait-loop:whitneyidleleavenight',
    'dol-0.5.13.8:pool:fishing-pier-wait-loop:whitneybetleavenight',
    'dol-0.5.13.8:passage:fishing-moor-hawk-hunt',
    'dol-0.5.13.8:pool:fishing-moor-wait-loop:hawkhunt',
  ];

  for (const id of targetIds) {
    const recipe = byId.get(id);
    assert.ok(recipe, `missing ${id}`);
    assert.equal(recipe.playabilityTier, 'L2', `${id} must be L2`);
  }
  assert.equal(byId.get('dol-0.5.13.8:pool:fishing-pier-wait-loop:whitneycideroffer').defaultMode, 'sandbox');

  const host = createFishingMockHost({
    extraMacros: {
      buildPierWhitneyPool() {
        host.Macro.get('cleareventpool').handler();
        const v = host.V;
        const w = v.daily?.fishing?.fishingPier?.whitney || {};
        const f = v.daily?.fishing?.fishingPier?.fisher || {};
        const okWeather = !['heavyPrecipitation', 'storm', 'thunderstorm'].includes(host.Weather.name);
        if (w.phase === undefined && host.C.npc.Whitney.init === 1 && !['dungeon', 'pillory'].includes(host.C.npc.Whitney.state)
          && !host.Time.schoolTime && !host.isInPark('whitney') && host.Time.hour >= (host.Time.schoolDay ? 15 : 7) && host.Time.hour < 20 && okWeather) {
          if (f.phase === 'fishing') {
            host.T.eventpool.push({ name: 'whitneyBullyFisher', weight: 0.6, onRun() { host.Engine.play('Fishing Pier Whitney Bully Fisher'); } });
          }
          if ([undefined, 'finished'].includes(f.phase)) {
            host.T.eventpool.push({ name: 'whitneyArrive', weight: 0.6, onRun() { host.Engine.play('Fishing Pier Whitney Arrive'); } });
          }
        }
        if (w.phase === 'idle' && host.fishingHasMinutesPassedSinceNpcArrival(30) && v.whitneyromance === 1 && w.pcCider === 0 && w.pcCiderTotal < 3) {
          host.T.eventpool.push({ name: 'whitneyCiderOffer', weight: 2, onRun() { host.Engine.play('Fishing Whitney Drink Offer'); } });
        }
        if (w.phase === 'idle' && host.fishingHasMinutesPassedSinceNpcArrival(60) && !w.betComplete && !v.weekly?.fishing?.whitneyBet) {
          host.T.eventpool.push({ name: 'whitneyBet', weight: 1, onRun() { host.Engine.play('Fishing Whitney Pier Bet'); } });
        }
        if (w.phase === 'idle') {
          if (host.Time.hour >= 20) {
            host.T.eventpool.push({ name: 'whitneyIdleLeaveNight', weight: 10, onRun() { host.Engine.play('Fishing Pier Whitney Leave Night'); } });
          } else if (w.age > 12) {
            host.T.eventpool.push({ name: 'whitneyIdleLeave', weight: 10, onRun() { host.Engine.play('Fishing Pier Whitney Idle Leave'); } });
          }
          if (host.Time.hour >= 22) v.eventPoolOverride = 'whitneyIdleLeaveNight';
        } else if (w.phase === 'bet') {
          if (host.Time.hour >= 20) {
            host.T.eventpool.push({ name: 'whitneyBetLeaveNight', weight: 10, onRun() { host.Engine.play('Fishing Pier Whitney Bet Leave Night'); } });
          }
          if (host.Time.hour >= 22) v.eventPoolOverride = 'whitneyBetLeaveNight';
        }
        host.T.eventpool.push({ name: 'bite', weight: 10, onRun() {} });
      },
      buildMoorHawkPool() {
        host.Macro.get('cleareventpool').handler();
        if (host.V.moor_hunt >= 10) {
          host.T.eventpool.push({ name: 'hawkHunt', weight: 100, onRun() { host.Engine.play('Fishing Moor Hawk Hunt'); } });
        }
        host.T.eventpool.push({ name: 'bite', weight: 10, onRun() {} });
      },
    },
  });
  host.registerPassages(buildWhitneyAndHawkPassages(host));

  const beforeVars = sandboxMod.cloneValue(host.V);
  const runner = runnerMod.createRunner(host);

  // 3A. Whitney Bet accept -> Whitney won (>60) & Friend won (<=60) & Fail 2x
  const betRes = runner.launch(byId.get('dol-0.5.13.8:passage:fishing-whitney-pier-bet'), { mode: 'sandbox' });
  assert.equal(betRes.ok, true, JSON.stringify(betRes));
  assert.equal(host.V.weekly.fishing.whitneyBet, true);
  assert.equal(host.V.daily.fishing.fishingPier.whitney.phase, 'bet');
  assert.equal(host.V.fishing.whitney.betFails, 0);

  host.C.npc.Whitney.dom += 1;
  assert.equal(host.Engine.play('Fishing Pier Wait'), true);
  host.V.fishingHookedFish = { type: 'cod', size: 65 };
  assert.equal(host.Engine.play('Fishing Pier Catch'), true);
  assert.equal(host.V.lastBetWinner, 'whitney');

  host.V.fishingHookedFish = { type: 'herring', size: 35 };
  assert.equal(host.Engine.play('Fishing Pier Catch'), true);
  assert.equal(host.V.lastBetWinner, 'friend');

  for (const expectedFailCount of [1, 2]) {
    host.V.fishing.whitney.betFails = host.V.fishing.whitney.betFails <= 0 ? 1 : 2;
    assert.equal(host.V.fishing.whitney.betFails, expectedFailCount);
    assert.equal(host.Engine.play(`Fishing Whitney Pier Bet Fail ${expectedFailCount}`), true);
  }
  assert.equal(runner.getSandbox().exit().ok, true);
  assert.deepEqual(host.V, beforeVars);

  // 3B. Whitney Bet decline with romance path
  assert.equal(runner.launch(byId.get('dol-0.5.13.8:passage:fishing-whitney-pier-bet'), { mode: 'sandbox' }).ok, true);
  host.V.whitneyromance = 1;
  assert.equal(host.Engine.play('Fishing Whitney Decline Game No Fight'), true);
  assert.equal(host.V.daily.fishing.fishingPier.whitney.phase, 'idle');
  assert.equal(runner.getSandbox().exit().ok, true);
  assert.deepEqual(host.V, beforeVars);

  // 3C. All 7 Whitney pool-pins + Great Hawk passage & pool-pin
  const pinChecks = [
    ['dol-0.5.13.8:pool:fishing-pier-wait-loop:whitneyarrive', 'whitneyArrive'],
    ['dol-0.5.13.8:pool:fishing-pier-wait-loop:whitneybullyfisher', 'whitneyBullyFisher'],
    ['dol-0.5.13.8:pool:fishing-pier-wait-loop:whitneycideroffer', 'whitneyCiderOffer'],
    ['dol-0.5.13.8:pool:fishing-pier-wait-loop:whitneybet', 'whitneyBet'],
    ['dol-0.5.13.8:pool:fishing-pier-wait-loop:whitneyidleleave', 'whitneyIdleLeave'],
    ['dol-0.5.13.8:pool:fishing-pier-wait-loop:whitneyidleleavenight', 'whitneyIdleLeaveNight'],
    ['dol-0.5.13.8:pool:fishing-pier-wait-loop:whitneybetleavenight', 'whitneyBetLeaveNight'],
    ['dol-0.5.13.8:pool:fishing-moor-wait-loop:hawkhunt', 'hawkHunt'],
  ];
  for (const [id, pinName] of pinChecks) {
    const res = runner.launch(byId.get(id), { mode: 'sandbox' });
    assert.equal(res.ok, true, `${id} failed: ${JSON.stringify(res)}`);
    assert.equal(host.executedEvents.at(-1).name, pinName);
    assert.equal(host.fallbackRollCount, 0);
    assert.equal(host.V.eventPoolOverride, undefined);
    assert.equal(runner.getSandbox().exit().ok, true);
    assert.deepEqual(host.V, beforeVars);
  }

  // Direct passage launch of Great Hawk Moor Hunt
  const hawkRes = runner.launch(byId.get('dol-0.5.13.8:passage:fishing-moor-hawk-hunt'), { mode: 'sandbox' });
  assert.equal(hawkRes.ok, true, JSON.stringify(hawkRes));
  assert.equal(host.C.npc['Great Hawk'].init, 1);
  assert.equal(runner.getSandbox().exit().ok, true);
  assert.deepEqual(host.V, beforeVars);
});

test('Slice 4: all remaining fishing encounter pool-pins across Pier/Beach/Coast/Lake/Moor hit deterministically in sandbox, restore cleanly, and fail closed when unmet', () => {
  const catalog = loadCatalogFresh();
  const byId = new Map(catalog.EVENTS.map(e => [e.eventId, e]));

  const poolHost = createFishingMockHost({
    extraMacros: {
      buildFullPierPool() {
        poolHost.Macro.get('cleareventpool').handler();
        const v = poolHost.V;
        const pier = v.daily?.fishing?.fishingPier || {};
        const w = pier.whitney || {};
        const f = pier.fisher || {};
        poolHost.T.eventpool.push({ name: 'bite', weight: 10, onRun() { poolHost.V.lastPoolAction = 'pier:bite'; } });
        if ([undefined, 'finished'].includes(w.phase) && f.phase === undefined && poolHost.fishingMinutesIntoSession(30)
          && poolHost.Time.hour >= 6 && poolHost.Time.hour < 20 && !['heavyPrecipitation', 'storm', 'thunderstorm'].includes(poolHost.Weather.name)) {
          poolHost.T.eventpool.push({ name: 'fisherArrive', weight: 1, onRun() {} });
        }
        if (f.phase === 'fishing' && poolHost.numberOfFishCaught() >= 50 && !v.fishing.locationsFound.includes('fishingCoastPath')) {
          poolHost.T.eventpool.push({ name: 'fisherCliffTipOffer', weight: 10, onRun() { poolHost.assertLoadNpc('fishing_pier_npc_fisher'); } });
        }
        if (f.phase === 'fishing' && poolHost.Time.hour >= 20) {
          poolHost.T.eventpool.push({ name: 'fisherLeaveNight', weight: 10, onRun() {} });
          if (poolHost.Time.hour >= 22) v.eventPoolOverride = 'fisherLeaveNight';
        }
        if (f.phase === 'fishing' && poolHost.fishingHasMinutesPassedSinceNpcArrival(60) && v.exposed >= 1 && (pier.fisherOgle || 0) > 0) {
          poolHost.T.eventpool.push({ name: 'fisherExposedAttack', weight: pier.fisherOgle, onRun() { poolHost.assertLoadNpc('fishing_pier_npc_fisher'); } });
        }
        if ([undefined, 'finished'].includes(w.phase)) {
          poolHost.T.eventpool.push({ name: 'tentacles', weight: 0.25, onRun() {} });
        }
        if (['storm', 'thunderstorm'].includes(poolHost.Weather.name)) {
          poolHost.T.eventpool.push({ name: 'wind', weight: 1, onRun() {} });
        }
        if (poolHost.isPlayerFishingAlone()) {
          poolHost.T.eventpool.push({ name: 'pierWave', weight: 0.5, onRun() {} });
        }
        if (v.settings.swarmsEnabled && w.phase !== 'bet') {
          poolHost.T.eventpool.push({ name: 'pierSwarm', weight: 0.25, onRun() {} });
        }
        poolHost.T.eventpool.push({ name: 'wait', weight: 40, onRun() {} });
      },
      buildFullBeachPool() {
        poolHost.Macro.get('cleareventpool').handler();
        const v = poolHost.V;
        const beach = v.daily?.fishing?.fishingBeach || {};
        const f = beach.fisher || {};
        const isStorm = ['heavyPrecipitation', 'storm', 'thunderstorm'].includes(poolHost.Weather.name);
        poolHost.T.eventpool.push({ name: 'bite', weight: 10, onRun() { poolHost.V.lastPoolAction = 'beach:bite'; } });
        if (f.phase === undefined && poolHost.fishingMinutesIntoSession(30) && poolHost.Time.hour >= 6 && poolHost.Time.hour < 20 && !isStorm) {
          poolHost.T.eventpool.push({ name: 'fisherArrive', weight: 0.5, onRun() {} });
        }
        if (f.phase === 'fishing' && poolHost.numberOfFishCaught() >= 50 && !v.fishing.locationsFound.includes('fishingCoastPath')) {
          poolHost.T.eventpool.push({ name: 'fisherCliffTipOffer', weight: 10, onRun() { poolHost.assertLoadNpc('fishing_beach_npc_fisher'); } });
        }
        if (f.phase === 'fishing') {
          if (poolHost.Time.hour >= 20) {
            poolHost.T.eventpool.push({ name: 'fisherLeaveNight', weight: 10, onRun() { poolHost.assertLoadNpc('fishing_beach_npc_fisher'); } });
          } else if (isStorm) {
            poolHost.T.eventpool.push({ name: 'fisherLeaveWeather', weight: 10, onRun() { poolHost.assertLoadNpc('fishing_beach_npc_fisher'); } });
          }
          if (poolHost.Time.hour >= 22) v.eventPoolOverride = 'fisherLeaveNight';
        }
        if (f.phase === 'fishing' && poolHost.fishingHasMinutesPassedSinceNpcArrival(60) && v.exposed >= 1 && (beach.fisherOgle || 0) > 0) {
          poolHost.T.eventpool.push({ name: 'fisherExposedAttack', weight: beach.fisherOgle, onRun() { poolHost.assertLoadNpc('fishing_beach_npc_fisher'); } });
        }
        if (v.exposed >= 1 && poolHost.Weather.dayState === 'day') {
          poolHost.T.eventpool.push({ name: 'exposedNoticed', weight: 1, onRun() {} });
          poolHost.T.eventpool.push({ name: 'exposedMolestation', weight: 1, onRun() {} });
        }
        poolHost.T.eventpool.push({ name: 'beachWind', weight: 0.2, onRun() {} });
        if (poolHost.isPlayerFishingAlone()) {
          poolHost.T.eventpool.push({ name: 'beachWave', weight: 0.2, onRun() {} });
        }
        if ([undefined, 'finished'].includes(f.phase) && !v.worn.lower.type.includes('naked')) {
          poolHost.T.eventpool.push({ name: 'beachDog', weight: 0.75, onRun() {} });
        }
        if (poolHost.Weather.dayState === 'day') {
          if ([undefined, 'finished'].includes(f.phase)) {
            poolHost.T.eventpool.push({ name: 'beachMolestation', weight: 0.75, onRun() {} });
          }
          poolHost.T.eventpool.push({ name: 'beachParent', weight: 1, onRun() {} });
          poolHost.T.eventpool.push({ name: 'beachClassmates', weight: 1, onRun() {} });
        }
        if (poolHost.Weather.dayState === 'night') {
          poolHost.T.eventpool.push({ name: 'nightDog', weight: 0.75, onRun() {} });
          poolHost.T.eventpool.push({ name: 'beachNightTentacles', weight: 0.75, onRun() {} });
        }
        poolHost.T.eventpool.push({ name: 'wait', weight: 40, onRun() {} });
      },
      buildFullCoastPool() {
        poolHost.Macro.get('cleareventpool').handler();
        poolHost.T.eventpool.push({ name: 'bite', weight: 8, onRun() { poolHost.V.lastPoolAction = 'coast:bite'; } });
        poolHost.T.eventpool.push({ name: 'trash', weight: 0.2, onRun() {} });
        poolHost.T.eventpool.push({ name: 'clothing', weight: 0.2, onRun() { poolHost.V.lastPoolAction = 'coast:clothing'; } });
        poolHost.T.eventpool.push({ name: 'wait', weight: 40, onRun() {} });
      },
      buildFullLakePool() {
        poolHost.Macro.get('cleareventpool').handler();
        const v = poolHost.V;
        const lake = v.fishing.fishingForestLake || {};
        poolHost.T.eventpool.push({ name: 'bite', weight: 10, onRun() { poolHost.V.lastPoolAction = 'lake:bite'; } });
        if (lake.event === 'none') {
          poolHost.T.eventpool.push({ name: 'wolfStart', weight: 0.75, onRun() {} });
          poolHost.T.eventpool.push({ name: 'bearStart', weight: 0.75, onRun() {} });
          poolHost.T.eventpool.push({ name: 'boarStart', weight: 0.75, onRun() {} });
        } else if (lake.event === 'wolf' && Math.max(0, (lake.eventDanger || 0) - 1) > 0) {
          poolHost.T.eventpool.push({ name: 'wolfAttack', weight: lake.eventDanger - 1, onRun() {} });
        } else if (lake.event === 'bear' && Math.max(0, (lake.eventDanger || 0) - 1) > 0) {
          poolHost.T.eventpool.push({ name: 'bearAttack', weight: lake.eventDanger - 1, onRun() {} });
        } else if (lake.event === 'boar' && Math.max(0, (lake.eventDanger || 0) - 1) > 0) {
          poolHost.T.eventpool.push({ name: 'boarAttack', weight: lake.eventDanger - 1, onRun() {} });
        }
        if (v.settings.plantsEnabled && (v.hallucinations >= 2 || v.backgroundTraits.includes('plantlover'))) {
          if (lake.event === 'none') poolHost.T.eventpool.push({ name: 'plantPersonStart', weight: 0.75, onRun() {} });
          else if (lake.event === 'plantPerson' && Math.max(0, (lake.eventDanger || 0) - 1) > 0) {
            poolHost.T.eventpool.push({ name: 'plantPersonEncounter', weight: lake.eventDanger - 1, onRun() {} });
          }
        }
        if (v.settings.tentaclesEnabled && (v.hallucinations >= 2 || v.backgroundTraits.includes('plantlover'))) {
          if (lake.event === 'none') poolHost.T.eventpool.push({ name: 'plantStart', weight: 0.75, onRun() {} });
          else if (lake.event === 'plant' && Math.max(0, (lake.eventDanger || 0) - 1) > 0) {
            poolHost.T.eventpool.push({ name: 'plantAttack', weight: lake.eventDanger - 1, onRun() {} });
          }
        }
        if (v.settings.swarmsEnabled) {
          poolHost.T.eventpool.push({ name: 'lakeSwarm', weight: 0.75, onRun() {} });
        }
        if (poolHost.Weather.isFrozen('lake') && v.lake_fishing_ice_broken === undefined) {
          poolHost.T.eventpool.push({ name: 'fishingHoleFrozen', weight: 50, onRun() {} });
        }
        poolHost.T.eventpool.push({ name: 'wait', weight: 40, onRun() {} });
      },
      buildFullMoorPool() {
        poolHost.Macro.get('cleareventpool').handler();
        const v = poolHost.V;
        const moor = v.fishing.fishingMoor || {};
        const dMoor = v.daily?.fishing?.fishingMoor || {};
        const hikers = dMoor.hikers || {};
        const fox = dMoor.fox || {};
        poolHost.T.eventpool.push({ name: 'bite', weight: 10, onRun() { poolHost.V.lastPoolAction = 'moor:bite'; } });
        if (v.moor_hunt >= 10) {
          poolHost.T.eventpool.push({ name: 'hawkHunt', weight: 100, onRun() {} });
        }
        if (v.settings.lurkersEnabled) {
          if (moor.event === 'none') poolHost.T.eventpool.push({ name: 'lurkerStart', weight: 0.75, onRun() {} });
          else if (moor.event === 'lurker' && Math.max(0, (moor.eventDanger || 0) - 1) > 0) {
            poolHost.T.eventpool.push({ name: 'lurkerAttack', weight: moor.eventDanger - 1, onRun() {} });
          }
        }
        if (moor.event === 'none') {
          poolHost.T.eventpool.push({ name: 'catStart', weight: 0.75, onRun() {} });
        } else if (moor.event === 'cat' && Math.max(0, (moor.eventDanger || 0) - 1) > 0) {
          poolHost.T.eventpool.push({ name: 'catAttack', weight: moor.eventDanger - 1, onRun() {} });
        }
        if (moor.event === 'none' && !(v.moor_hunt >= 1) && poolHost.fishingMinutesIntoSession(30)) {
          poolHost.T.eventpool.push({ name: 'moorHikersStart', weight: 1.25, onRun() {} });
        } else if (moor.event === 'moorHikers') {
          const prob = Math.max(0, (moor.eventDanger || 0) - 1);
          if (prob > 0) poolHost.T.eventpool.push({ name: 'moorHikersAttack', weight: prob, onRun() {} });
          if (poolHost.Time.hour >= 6 && !['storm', 'thunderstorm', 'lightPrecipitation', 'heavyPrecipitation', 'heavyClouds'].includes(poolHost.Weather.name)
            && !['dusk', 'night'].includes(poolHost.Weather.dayState) && v.exposed < 1) {
            poolHost.T.eventpool.push({ name: 'moorHikersArrive', weight: prob + 1.5, onRun() {} });
          }
        }
        if (['sit', 'campfire'].includes(hikers.phase)) {
          const loadHikers = () => { poolHost.assertLoadNpc('moor_hiker_1'); poolHost.assertLoadNpc('moor_hiker_2'); };
          if (!hikers.drinkOffered && (hikers.drinkCount || 0) <= 0 && poolHost.fishingHasMinutesPassedSinceNpcArrival(60)) {
            poolHost.T.eventpool.push({ name: 'hikerDrinkOffer', weight: 1, onRun: loadHikers });
          }
          if (['storm', 'thunderstorm', 'lightPrecipitation', 'heavyPrecipitation'].includes(poolHost.Weather.name)) {
            poolHost.T.eventpool.push({ name: 'hikerLeaveWeather', weight: 10, onRun: loadHikers });
          }
          if (hikers.phase === 'sit' && poolHost.Weather.dayState === 'dusk') {
            poolHost.T.eventpool.push({ name: 'hikerLeaveDusk', weight: 10, onRun: loadHikers });
          } else if (poolHost.Time.hour >= 20) {
            poolHost.T.eventpool.push({ name: 'hikerLeaveNight', weight: 10, onRun: loadHikers });
            if (poolHost.Time.hour >= 22) v.eventPoolOverride = 'hikerLeaveNight';
          }
          if ((hikers.leaveChance || 0) > 0) {
            poolHost.T.eventpool.push({ name: 'hikerLeave', weight: hikers.leaveChance, onRun: loadHikers });
          }
          if (v.exposed >= 1 && (dMoor.hikersOgle || 0) > 0) {
            poolHost.T.eventpool.push({ name: 'hikersExposedAttack', weight: dMoor.hikersOgle, onRun: loadHikers });
          }
        }
        if (fox.phase === undefined && moor.event === 'none' && [undefined, 'finished'].includes(hikers.phase)) {
          poolHost.T.eventpool.push({ name: 'foxArrive', weight: 5, onRun() {} });
        }
        poolHost.T.eventpool.push({ name: 'wait', weight: 40, onRun() {} });
      },
    },
    extraPassages: {
      'Fishing Pier Wait Loop': { title: 'Fishing Pier Wait Loop', text: '<<buildFullPierPool>><<runeventpool>>' },
      'Fishing Beach Wait Loop': { title: 'Fishing Beach Wait Loop', text: '<<buildFullBeachPool>><<runeventpool>>' },
      'Fishing Coast Path Wait Loop': { title: 'Fishing Coast Path Wait Loop', text: '<<buildFullCoastPool>><<runeventpool>>' },
      'Fishing Forest Lake Wait Loop': { title: 'Fishing Forest Lake Wait Loop', text: '<<buildFullLakePool>><<runeventpool>>' },
      'Fishing Moor Wait Loop': { title: 'Fishing Moor Wait Loop', text: '<<buildFullMoorPool>><<runeventpool>>' },
    },
  });

  const allPoolCases = [
    // Pier remaining (8 overrides + 1 new)
    ['dol-0.5.13.8:pool:fishing-pier-wait-loop:bite', 'bite'],
    ['dol-0.5.13.8:pool:fishing-pier-wait-loop:fisherarrive', 'fisherArrive'],
    ['dol-0.5.13.8:pool:fishing-pier-wait-loop:fisherclifftipoffer', 'fisherCliffTipOffer'],
    ['dol-0.5.13.8:pool:fishing-pier-wait-loop:fisherexposedattack', 'fisherExposedAttack'],
    ['dol-0.5.13.8:pool:fishing-pier-wait-loop:fisherleavenight', 'fisherLeaveNight'],
    ['dol-0.5.13.8:pool:fishing-pier-wait-loop:pierswarm', 'pierSwarm'],
    ['dol-0.5.13.8:pool:fishing-pier-wait-loop:pierwave', 'pierWave'],
    ['dol-0.5.13.8:pool:fishing-pier-wait-loop:tentacles', 'tentacles'],
    ['dol-0.5.13.8:pool:fishing-pier-wait-loop:wind', 'wind'],
    // Beach (15 overrides + 1 new)
    ['dol-0.5.13.8:pool:fishing-beach-wait-loop:bite', 'bite'],
    ['dol-0.5.13.8:pool:fishing-beach-wait-loop:beachclassmates', 'beachClassmates'],
    ['dol-0.5.13.8:pool:fishing-beach-wait-loop:beachdog', 'beachDog'],
    ['dol-0.5.13.8:pool:fishing-beach-wait-loop:beachmolestation', 'beachMolestation'],
    ['dol-0.5.13.8:pool:fishing-beach-wait-loop:beachnighttentacles', 'beachNightTentacles'],
    ['dol-0.5.13.8:pool:fishing-beach-wait-loop:beachparent', 'beachParent'],
    ['dol-0.5.13.8:pool:fishing-beach-wait-loop:beachwave', 'beachWave'],
    ['dol-0.5.13.8:pool:fishing-beach-wait-loop:beachwind', 'beachWind'],
    ['dol-0.5.13.8:pool:fishing-beach-wait-loop:exposedmolestation', 'exposedMolestation'],
    ['dol-0.5.13.8:pool:fishing-beach-wait-loop:exposednoticed', 'exposedNoticed'],
    ['dol-0.5.13.8:pool:fishing-beach-wait-loop:fisherarrive', 'fisherArrive'],
    ['dol-0.5.13.8:pool:fishing-beach-wait-loop:fisherclifftipoffer', 'fisherCliffTipOffer'],
    ['dol-0.5.13.8:pool:fishing-beach-wait-loop:fisherexposedattack', 'fisherExposedAttack'],
    ['dol-0.5.13.8:pool:fishing-beach-wait-loop:fisherleavenight', 'fisherLeaveNight'],
    ['dol-0.5.13.8:pool:fishing-beach-wait-loop:fisherleaveweather', 'fisherLeaveWeather'],
    ['dol-0.5.13.8:pool:fishing-beach-wait-loop:nightdog', 'nightDog'],
    // Coast Path (2 new)
    ['dol-0.5.13.8:pool:fishing-coast-path-wait-loop:bite', 'bite'],
    ['dol-0.5.13.8:pool:fishing-coast-path-wait-loop:clothing', 'clothing'],
    // Forest Lake (12 overrides + 1 new)
    ['dol-0.5.13.8:pool:fishing-forest-lake-wait-loop:bite', 'bite'],
    ['dol-0.5.13.8:pool:fishing-forest-lake-wait-loop:bearattack', 'bearAttack'],
    ['dol-0.5.13.8:pool:fishing-forest-lake-wait-loop:bearstart', 'bearStart'],
    ['dol-0.5.13.8:pool:fishing-forest-lake-wait-loop:boarattack', 'boarAttack'],
    ['dol-0.5.13.8:pool:fishing-forest-lake-wait-loop:boarstart', 'boarStart'],
    ['dol-0.5.13.8:pool:fishing-forest-lake-wait-loop:fishingholefrozen', 'fishingHoleFrozen'],
    ['dol-0.5.13.8:pool:fishing-forest-lake-wait-loop:lakeswarm', 'lakeSwarm'],
    ['dol-0.5.13.8:pool:fishing-forest-lake-wait-loop:plantattack', 'plantAttack'],
    ['dol-0.5.13.8:pool:fishing-forest-lake-wait-loop:plantpersonencounter', 'plantPersonEncounter'],
    ['dol-0.5.13.8:pool:fishing-forest-lake-wait-loop:plantpersonstart', 'plantPersonStart'],
    ['dol-0.5.13.8:pool:fishing-forest-lake-wait-loop:plantstart', 'plantStart'],
    ['dol-0.5.13.8:pool:fishing-forest-lake-wait-loop:wolfattack', 'wolfAttack'],
    ['dol-0.5.13.8:pool:fishing-forest-lake-wait-loop:wolfstart', 'wolfStart'],
    // Moor remaining (14 overrides + 1 new)
    ['dol-0.5.13.8:pool:fishing-moor-wait-loop:bite', 'bite'],
    ['dol-0.5.13.8:pool:fishing-moor-wait-loop:catattack', 'catAttack'],
    ['dol-0.5.13.8:pool:fishing-moor-wait-loop:catstart', 'catStart'],
    ['dol-0.5.13.8:pool:fishing-moor-wait-loop:foxarrive', 'foxArrive'],
    ['dol-0.5.13.8:pool:fishing-moor-wait-loop:hikerdrinkoffer', 'hikerDrinkOffer'],
    ['dol-0.5.13.8:pool:fishing-moor-wait-loop:hikerleave', 'hikerLeave'],
    ['dol-0.5.13.8:pool:fishing-moor-wait-loop:hikerleavedusk', 'hikerLeaveDusk'],
    ['dol-0.5.13.8:pool:fishing-moor-wait-loop:hikerleavenight', 'hikerLeaveNight'],
    ['dol-0.5.13.8:pool:fishing-moor-wait-loop:hikerleaveweather', 'hikerLeaveWeather'],
    ['dol-0.5.13.8:pool:fishing-moor-wait-loop:hikersexposedattack', 'hikersExposedAttack'],
    ['dol-0.5.13.8:pool:fishing-moor-wait-loop:lurkerattack', 'lurkerAttack'],
    ['dol-0.5.13.8:pool:fishing-moor-wait-loop:lurkerstart', 'lurkerStart'],
    ['dol-0.5.13.8:pool:fishing-moor-wait-loop:moorhikersarrive', 'moorHikersArrive'],
    ['dol-0.5.13.8:pool:fishing-moor-wait-loop:moorhikersattack', 'moorHikersAttack'],
    ['dol-0.5.13.8:pool:fishing-moor-wait-loop:moorhikersstart', 'moorHikersStart'],
  ];

  const beforeVars = sandboxMod.cloneValue(poolHost.V);
  const runner = runnerMod.createRunner(poolHost);

  for (const [id, pinName] of allPoolCases) {
    const recipe = byId.get(id);
    assert.ok(recipe, `missing ${id}`);
    assert.equal(recipe.playabilityTier, 'L2', `${id} must be L2`);
    const res = runner.launch(recipe, { mode: 'sandbox' });
    assert.equal(res.ok, true, `${id} failed: ${JSON.stringify(res)}`);
    assert.equal(poolHost.executedEvents.at(-1).name, pinName, `${id} wrong executed event`);
    assert.equal(poolHost.fallbackRollCount, 0, `${id} triggered fallback random roll`);
    assert.equal(poolHost.V.eventPoolOverride, undefined, `${id} leaked eventPoolOverride`);
    assert.deepEqual(poolHost.errorsReported, [], `${id} reported errors: ${poolHost.errorsReported}`);
    assert.equal(runner.getSandbox().exit().ok, true);
    assert.deepEqual(poolHost.V, beforeVars, `${id} leaked state on sandbox exit`);
  }

  // Negative fail-closed test: violate prerequisite (moor_hunt = 0) on hawkHunt -> pool-pin-target-absent + clean rollback
  const brokenHawk = sandboxMod.cloneValue(byId.get('dol-0.5.13.8:pool:fishing-moor-wait-loop:hawkhunt'));
  brokenHawk.setup.variables.moor_hunt = 0;
  const failRes = runner.launch(brokenHawk, { mode: 'sandbox' });
  assert.equal(failRes.ok, false);
  assert.equal(failRes.detailReason, 'pool-pin-target-absent');
  assert.equal(failRes.rolledBack, true);
  assert.equal(poolHost.fallbackRollCount, 0);
  assert.equal(poolHost.V.eventPoolOverride, undefined);
  assert.deepEqual(poolHost.V, beforeVars);
});

test('Slice 5: CE_StoryCatalog schema/purity contract and CE_StoryEventsTab UI facade L2 filtering + sandbox roundtrip', () => {
  const catalog = loadCatalogFresh();
  const byId = new Map(catalog.EVENTS.map(e => [e.eventId, e]));

  const l2FishingRaw = fs.readFileSync(path.join(ROOT, 'data/story/0.5.13.8/recipes/l2-fishing.json'), 'utf8');
  assert.equal(l2FishingRaw.toLowerCase().includes('e2e'), false, 'l2-fishing.json must not contain e2e');
  const l2FishingJson = JSON.parse(l2FishingRaw);
  const chastityJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/0.5.13.8/recipes/chastity-override.json'), 'utf8'));

  const overrideIds = Object.keys(l2FishingJson.overrides || {});
  const addedIds = (l2FishingJson.events || []).map(e => e.eventId);
  assert.equal(overrideIds.length, 67, 'must upgrade all 67 existing fishing eventIds');
  assert.equal(addedIds.length, 8, 'must add exactly 8 missing fishing eventIds');

  const chastityIds = new Set(Object.keys(chastityJson.overrides || {}));
  const allT8Ids = [...overrideIds, ...addedIds];
  assert.equal(allT8Ids.includes('dol-0.5.13.8:pool:mine-explore:tentacles'), false, 'mine-explore tentacles belongs to T9');

  for (const id of allT8Ids) {
    assert.equal(chastityIds.has(id), false, `T8 must not collide with chastity-override: ${id}`);
    const recipe = byId.get(id);
    assert.ok(recipe, `catalog missing ${id}`);
    assert.equal(recipe.playabilityTier, 'L2', `${id} must be L2 in catalog`);
    const vRes = schema.validateRecipe(recipe);
    assert.equal(vRes.valid, true, `${id} invalid schema: ${vRes.errors.join('; ')}`);
  }

  const host = createFishingMockHost({
    extraMacros: {
      buildMoorBitePool() {
        host.Macro.get('cleareventpool').handler();
        host.T.eventpool.push({ name: 'bite', weight: 10, onRun() { host.V.facadeHit = 'moor:bite'; } });
        host.T.eventpool.push({ name: 'wait', weight: 40, onRun() {} });
      },
    },
    extraPassages: {
      'Fishing Moor Wait Loop': { title: 'Fishing Moor Wait Loop', text: '<<buildMoorBitePool>><<runeventpool>>' },
    },
  });
  host.setup.CEStoryCatalog = catalog;
  host.setup.CEStoryRecipeRunner = runnerMod.createRunner(host);

  const beforeVars = sandboxMod.cloneValue(host.V);
  const facade = eventsTabMod.createBrowserFacade(host);
  const items = facade.list();
  const l2Items = eventsTabMod.filterItems(items, { playabilityTier: 'L2' }, {
    events: catalog.EVENTS,
    recipeRunner: host.setup.CEStoryRecipeRunner,
  });
  const surfacedL2Ids = new Set(l2Items.map(item => item.definition.eventId));
  for (const id of allT8Ids) {
    assert.equal(surfacedL2Ids.has(id), true, `UI facade L2 filter missing ${id}`);
  }

  // Launch a spot passage and a pool-pin through UI facade in sandbox mode and restore
  const spotLaunch = facade.launch('dol-0.5.13.8:passage:fishing-pier-wait', { mode: 'sandbox' });
  assert.equal(spotLaunch.ok, true, JSON.stringify(spotLaunch));
  assert.equal(host.V.bus, 'fishingPier');
  assert.equal(host.setup.CEStorySandbox.exit().ok, true);
  assert.deepEqual(host.V, beforeVars);

  const pinLaunch = facade.launch('dol-0.5.13.8:pool:fishing-moor-wait-loop:bite', { mode: 'sandbox' });
  assert.equal(pinLaunch.ok, true, JSON.stringify(pinLaunch));
  assert.equal(host.V.facadeHit, 'moor:bite');
  assert.equal(host.setup.CEStorySandbox.exit().ok, true);
  assert.deepEqual(host.V, beforeVars);
});
