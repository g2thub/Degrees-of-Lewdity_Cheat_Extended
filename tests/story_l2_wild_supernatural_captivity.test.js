const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const REGISTRY_PATH = path.join(ROOT, 'story-events.json');
const RECIPE_FILE_PATH = path.join(ROOT, 'data', 'story', '0.5.13.8', 'recipes', 'l2-wild-supernatural-captivity.json');

const schemaMod = require('../scripts/CE_StoryRecipeSchema.js');
const sandboxMod = require('../scripts/CE_StorySandbox.js');
const poolPinMod = require('../scripts/CE_StoryPoolPin.js');
const widgetTriggerMod = require('../scripts/CE_StoryWidgetTrigger.js');
const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
const versionPolicyMod = require('../scripts/CE_StoryVersionPolicy.js');
const chastityMod = require('../scripts/CE_StoryChastityOverride.js');

class FakeElement {
  constructor(tagName) {
    this.tagName = String(tagName || 'div').toUpperCase();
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

  get firstChild() {
    return this.children[0] || null;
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
}

function findAll(node, predicate) {
  if (!node) return [];
  const hits = predicate(node) ? [node] : [];
  for (const child of node.children || []) {
    hits.push(...findAll(child, predicate));
  }
  return hits;
}

function loadCatalogMap() {
  const registry = JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8'));
  return {
    registry,
    byId: new Map(registry.events.map(event => [event.eventId, event])),
  };
}

function createDolMockHost(overrides = {}) {
  const passages = new Map();
  for (const entry of overrides.passages || ['Bedroom']) {
    if (typeof entry === 'string') passages.set(entry, { title: entry, text: '' });
    else passages.set(entry.title, { title: entry.title, text: entry.text || '' });
  }

  const played = [];
  const listeners = new Map();
  const linkOverrides = new Map();
  const storageMap = new Map(Object.entries(overrides.localStorageEntries || {}));

  const body = new FakeElement('body');
  const passagesRoot = new FakeElement('div');
  passagesRoot.id = 'passages';
  const passageInner = new FakeElement('div');
  passageInner.className = 'passage';
  passagesRoot.appendChild(passageInner);
  body.appendChild(passagesRoot);

  const document = {
    body,
    head: { appendChild() {} },
    createElement: tag => new FakeElement(tag),
    getElementById: id => findAll(body, n => n.id === id)[0] || null,
  };

  const npcNames = [
    'Robin', 'Whitney', 'Kylar', 'Sydney', 'Avery', 'Gwylan',
    'Eden', 'Alex', 'Black Wolf', 'Great Hawk', 'Harper', 'Remy', 'Zephyr', 'Winter',
    'Ivory Wraith', 'Wren',
  ];
  const defaultVars = {
    passage: 'Bedroom',
    location: 'home',
    bus: 'bedroom',
    weather: 'clear',
    outside: 0,
    inwater: 0,
    timeStamp: 36000,
    daystate: 'day',
    money: 1000,
    trauma: 0,
    stress: 0,
    willpower: 700,
    control: 1000,
    pain: 0,
    arousal: 0,
    nightmares: 0,
    controlled: 0,
    nightmareTimer: 0,
    nightmaresSeen: [],
    timeMessages: [],
    settings: {
      transformDivineEnabled: false,
      transformAnimalEnabled: false,
      pubicHairEnabled: true,
      tentaclesEnabled: true,
      npcPregnancyEnabled: true,
      nnpcPregnancyEnabled: true,
      analEnabled: true,
      parasitePregnancyEnabled: true,
    },
    player: {
      gender: 'f',
      sex: 'f',
      penisExist: false,
      vaginaExist: true,
      virginity: { vaginal: true, penile: true, anal: true, oral: true, temple: true },
    },
    worn: {
      upper: { name: 't-shirt', type: ['normal'], integrity: 150, exposed: 0 },
      lower: { name: 'jeans', type: ['normal'], integrity: 150, exposed: 0 },
      under_upper: { name: 'naked', type: ['naked'], integrity: 0, exposed: 1 },
      under_lower: { name: 'plain panties', type: ['normal'], integrity: 100, exposed: 0 },
      genitals: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, integrity_max: 0, cursed: 0 },
      neck: { name: 'naked', type: ['naked'], collared: 0, cursed: 0 },
      feet: { name: 'naked', type: ['naked'] },
      handheld: { name: 'naked', type: ['naked'] },
    },
    wardrobe: { upper: [], lower: [], under_upper: [], under_lower: [], genitals: [] },
    wardrobes: { edensCabin: { unlocked: false }, asylum: { unlocked: false } },
    NPCNameList: npcNames,
    NPCName: npcNames.map(nam => ({ nam, description: nam, init: 0, love: 0, dom: 0, lust: 0, trust: 0, rage: 0 })),
    NPCList: [],
    loveInterest: { primary: 'None', secondary: 'None', tertiary: 'None' },
    parasite: { left_ear: {}, right_ear: {} },
    earSlime: { corruption: 0, growth: 0, exhibitionism: 0, promiscuity: 0, deviancy: 0, defyCooldown: 0, eventTimer: 0, startedThreats: false, focus: 'none', event: '' },
    daily: {},
    weekly: {},
    feats: { locked: false, currentSave: {}, allSaves: {} },
    ...(overrides.V || {}),
  };

  const variables = sandboxMod.cloneValue(defaultVars);
  const temporary = sandboxMod.cloneValue(overrides.T || {});
  const C = { npc: {} };
  for (const row of variables.NPCName) C.npc[row.nam] = row;

  const state = {
    active: { title: variables.passage },
    get passage() { return state.active.title; },
    variables,
    temporary,
  };

  let timeHour = 10;
  let timeMinute = 0;
  let timeYear = 2022;
  let timeMonth = 9;
  let timeDay = 4;
  let timeWeekDay = 1;

  const Time = {
    get hour() { return timeHour; },
    get minute() { return timeMinute; },
    get year() { return timeYear; },
    get month() { return timeMonth; },
    get monthDay() { return timeDay; },
    get weekDay() { return timeWeekDay; },
    get dayState() {
      if (timeHour < 6) return 'night';
      if (timeHour < 9) return 'dawn';
      if (timeHour < 18) return 'day';
      if (timeHour < 21) return 'dusk';
      return 'night';
    },
    set(ts = variables.timeStamp) {
      variables.timeStamp = ts;
      const d = new Date(Date.UTC(2022, 8, 4, 7, 0, 0) + (Number(ts || 0) * 1000));
      timeYear = d.getUTCFullYear();
      timeMonth = d.getUTCMonth() + 1;
      timeDay = d.getUTCDate();
      timeHour = d.getUTCHours();
      timeMinute = d.getUTCMinutes();
      timeWeekDay = ((d.getUTCDay() + 1) % 7) || 7;
    },
    setTime(h, m = 0) {
      timeHour = h;
      timeMinute = m;
    },
    setDate(dt) {
      timeYear = dt.year;
      timeMonth = dt.month;
      timeDay = dt.day;
      timeHour = dt.hour;
      timeMinute = dt.minute;
    },
  };

  class DateTime {
    constructor(year, month, day, hour = 0, minute = 0, second = 0) {
      this.year = year;
      this.month = month;
      this.day = day;
      this.hour = hour;
      this.minute = minute;
      this.second = second;
    }
  }

  function emit(eventName, payload) {
    for (const [key, handlers] of [...listeners.entries()]) {
      if (key === eventName || key.startsWith(`${eventName}.`)) {
        for (const fn of [...handlers]) fn(payload);
      }
    }
  }

  const widgets = new Map();
  const macroApi = {
    has: name => widgets.has(name),
    get: name => widgets.get(name) || null,
  };

  function registerWidget(name, handler) {
    widgets.set(name, { handler });
  }

  registerWidget('cleareventpool', () => {
    temporary.eventpool = [];
  });
  registerWidget('runeventpool', () => {
    const pool = Array.isArray(temporary.eventpool) ? temporary.eventpool : [];
    const override = variables.eventPoolOverride;
    if (override !== undefined) {
      delete variables.eventPoolOverride;
      const pick = pool.find(item => item && item.name === override);
      if (pick) return pick.handler ? pick.handler() : undefined;
    }
    const rolled = host.rollWeightedRandomFromArray(pool);
    return rolled && rolled.handler ? rolled.handler() : undefined;
  });
  for (const [wName, wFn] of Object.entries(overrides.widgets || {})) {
    registerWidget(wName, wFn);
  }

  function runWikifier(text, outputEl) {
    const matches = [...String(text || '').matchAll(/<<([A-Za-z0-9_]+)(?:\s+([^>]*))?>>/g)];
    for (const m of matches) {
      const name = m[1];
      const rawArgs = m[2] ? m[2].trim() : '';
      const tokens = rawArgs ? (rawArgs.match(/"[^"]*"|'[^']*'|\S+/g) || []) : [];
      const args = tokens.map(tok => {
        try { return JSON.parse(tok); } catch { return tok.replace(/^'|'$/g, ''); }
      });
      const macroDef = widgets.get(name);
      if (!macroDef || typeof macroDef.handler !== 'function') {
        throw new Error(`missing widget: ${name}`);
      }
      macroDef.handler.apply({ output: outputEl, args }, args);
    }
  }

  function Wikifier(outputEl, text) {
    runWikifier(text, outputEl);
  }
  Wikifier.wikifyEval = text => {
    const frag = document.createElement('div');
    runWikifier(text, frag);
    return frag;
  };

  const jQuery = () => ({
    on(evt, fn) {
      if (!listeners.has(evt)) listeners.set(evt, []);
      listeners.get(evt).push(fn);
      return this;
    },
    off(evt, fn) {
      if (!fn) listeners.delete(evt);
      else if (listeners.has(evt)) listeners.set(evt, listeners.get(evt).filter(f => f !== fn));
      return this;
    },
  });

  const localStorage = {
    getItem: key => (storageMap.has(key) ? storageMap.get(key) : null),
    setItem: (key, val) => storageMap.set(key, String(val)),
    removeItem: key => storageMap.delete(key),
  };

  const host = {
    StartConfig: { version: '0.5.13.8' },
    V: variables,
    T: temporary,
    C,
    Time,
    DateTime,
    localStorage,
    document,
    jQuery,
    Wikifier,
    confirm: overrides.confirm || (() => true),
    rollWeightedRandomFromArray: items => (Array.isArray(items) && items.length > 0 ? items[0] : null),
    General: {
      linkOverride(map) {
        for (const [from, to] of Object.entries(map || {})) linkOverrides.set(from, to);
      },
    },
    Story: {
      has: title => passages.has(title),
      get: title => passages.get(title) || null,
    },
    State: state,
    Macro: macroApi,
    Engine: {
      play(title) {
        const resolvedTitle = linkOverrides.has(title) ? linkOverrides.get(title) : title;
        if (linkOverrides.has(title)) linkOverrides.delete(title);
        if (!passages.has(resolvedTitle)) return false;
        for (const k of Object.keys(temporary)) delete temporary[k];
        emit(':passageinit', { passage: { title: resolvedTitle } });
        state.active.title = resolvedTitle;
        variables.passage = resolvedTitle;
        played.push(resolvedTitle);
        if (typeof overrides.onPlay === 'function') {
          overrides.onPlay(resolvedTitle, host);
        }
        emit(':passagedisplay', { passage: { title: resolvedTitle } });
        return true;
      },
    },
    setup: {
      CEStoryVersionPolicy: versionPolicyMod,
      CEStoryRecipeSchema: schemaMod,
      CEStorySandbox: null,
      CEStoryPoolPin: poolPinMod,
      CEStoryWidgetTrigger: widgetTriggerMod,
      CEStoryChastityOverride: chastityMod,
    },
    played,
    storageMap,
  };

  host.setup.CEStorySandbox = sandboxMod.createSandbox(host);
  const runner = runnerMod.createRunner(host);
  return { host, runner, registerWidget };
}

function advancePassage(host, nextPassage) {
  const ok = host.Engine.play(nextPassage);
  assert.equal(ok, true, `expected passage ${nextPassage} to exist and advance cleanly`);
}

test('Slice 1: Group 1 (4 Wilderness/Farm Love Interests: Eden, Alex, Black Wolf, Great Hawk) upgrades core entries to L2, preserves T8/T9 boundaries, runs multi-step hub/escape flows, and restores sandbox cleanly', () => {
  assert.equal(fs.existsSync(RECIPE_FILE_PATH), true, 'l2-wild-supernatural-captivity.json must exist');
  const overlay = JSON.parse(fs.readFileSync(RECIPE_FILE_PATH, 'utf8'));
  const t12Ids = new Set([
    ...Object.keys(overlay.overrides || {}),
    ...(overlay.events || []).map(ev => ev.eventId),
  ]);
  const { byId } = loadCatalogMap();

  // Boundary guard: T12 recipe must never touch T8 fishing, T9 mines/mine-birth, or T7 chastity IDs
  assert.equal(t12Ids.has('dol-0.5.13.8:passage:fishing-moor-hawk-hunt'), false);
  assert.equal(t12Ids.has('dol-0.5.13.8:passage:mine-birth'), false);
  for (const id of t12Ids) {
    assert.equal(id.includes(':chastity:') || id.includes('fishing') || id.includes(':mines'), false, `unexpected boundary overlap in T12: ${id}`);
  }

  const expectedL2Ids = [
    'dol-0.5.13.8:passage:eden-cabin',
    'dol-0.5.13.8:passage:eden-asylum-rescue',
    'dol-0.5.13.8:passage:eden-fence-rescue',
    'dol-0.5.13.8:passage:eden-caged',
    'dol-0.5.13.8:passage:eden-supplies',
    'dol-0.5.13.8:passage:eden-passout-rescue',
    'dol-0.5.13.8:passage:farm-intro',
    'dol-0.5.13.8:passage:farm-work',
    'dol-0.5.13.8:passage:farm-woodland',
    'dol-0.5.13.8:passage:street-alex-cafe',
    'dol-0.5.13.8:pool:farm-tending-alex-events:farm-tending-alex-general-1',
    'dol-0.5.13.8:passage:wolf-cave',
    'dol-0.5.13.8:passage:wolf-patrol-intro',
    'dol-0.5.13.8:passage:wolf-cave-hurt-pup',
    'dol-0.5.13.8:pool:wolfcaveevent:wolf-cave-black-kiss',
    'dol-0.5.13.8:passage:bird-capture',
    'dol-0.5.13.8:passage:bird-tower',
    'dol-0.5.13.8:passage:bird-tower-casual-flight',
    'dol-0.5.13.8:passage:bird-hunt-start',
    'dol-0.5.13.8:pool:bird-hunt-event:bird-hunt-animals-1',
  ];
  for (const id of expectedL2Ids) {
    const recipe = byId.get(id);
    assert.ok(recipe, `missing Group 1 recipe: ${id}`);
    assert.equal(recipe.playabilityTier, 'L2', `${id} must be L2`);
  }

  // Multi-step runtime checks across all 4 Wilderness/Farm LIs
  const { host, runner, registerWidget } = createDolMockHost({
    passages: [
      'Bedroom',
      'Eden Cabin', 'Forest',
      'Eden Asylum Rescue', 'Asylum',
      'Eden Fence Rescue', 'Livestock Eden Go', 'Livestock Eden Escape',
      'Farm Work', 'Farmland', 'Farm Woodland', 'Street Alex Cafe', 'Town Street',
      'Wolf Cave', 'Wolf Cave Clearing',
      'Bird Tower', 'Bird Tower Casual Flight', 'Bird Tower Casual Flight 2', 'Moor',
    ],
    onPlay(title, h) {
      if (title === 'Eden Asylum Rescue') {
        assert.equal(h.V.eden_asylum_window, 1);
        assert.equal(h.C.npc.Eden.init, 1);
        h.V.eden_asylum_window = 2;
      } else if (title === 'Livestock Eden Escape') {
        h.V.location = 'forest';
      } else if (title === 'Farm Work') {
        assert.ok(h.V.farm_stage >= 7);
        assert.ok(h.V.farm && typeof h.V.farm.clearing === 'number');
        assert.ok(h.V.farm_work && h.V.farm_work.alex);
      } else if (title === 'Bird Tower Casual Flight') {
        assert.equal(h.V.syndromebird, 1);
        assert.equal(h.V.birdFly, 1);
        assert.equal(h.V.bird.state, 'home');
      }
    },
    widgets: {
      farm_tending_alex_events() {
        registerWidget('__unused__', () => {});
        const macroClear = host.Macro.get('cleareventpool');
        const macroRun = host.Macro.get('runeventpool');
        macroClear.handler();
        host.T.eventpool.push({
          name: 'farm_tending_alex_general_1',
          weight: 1,
          handler() {
            assert.ok(host.V.farm_stage >= 2);
            assert.equal(host.C.npc.Alex.init, 1);
            host.V.alexEventRan = true;
          },
        });
        macroRun.handler();
      },
      wolfcaveevent() {
        host.Macro.get('cleareventpool').handler();
        if (host.V.wolfpackharmony >= 20) {
          host.T.eventpool.push({
            name: 'wolf_cave_black_kiss',
            weight: 1,
            handler() {
              host.V.wolfKissRan = true;
            },
          });
        }
        host.Macro.get('runeventpool').handler();
      },
    },
  });

  // 1. Eden Fence Rescue -> Livestock Eden Go -> Livestock Eden Escape -> Forest (Sandbox + zero leak)
  const beforeVars = sandboxMod.cloneValue(host.V);
  const edenFenceRes = runner.launch(byId.get('dol-0.5.13.8:passage:eden-fence-rescue'), { mode: 'sandbox' });
  assert.equal(edenFenceRes.ok, true);
  assert.equal(host.C.npc.Eden.init, 1);
  assert.equal(host.V.syndromeeden, 1);
  advancePassage(host, 'Livestock Eden Go');
  advancePassage(host, 'Livestock Eden Escape');
  advancePassage(host, 'Forest');
  assert.equal(host.V.location, 'forest');
  assert.equal(runner.getSandbox().exit().ok, true);
  assert.deepEqual(host.V, beforeVars);

  // 2. Alex Farm Work -> Farm Woodland -> Farmland (Sandbox) + Pool-pin farm_tending_alex_general_1 (Live)
  const farmRes = runner.launch(byId.get('dol-0.5.13.8:passage:farm-work'), { mode: 'sandbox' });
  assert.equal(farmRes.ok, true);
  advancePassage(host, 'Farm Woodland');
  advancePassage(host, 'Farmland');
  assert.equal(runner.getSandbox().exit().ok, true);
  assert.deepEqual(host.V, beforeVars);

  const alexPinRes = runner.launch(byId.get('dol-0.5.13.8:pool:farm-tending-alex-events:farm-tending-alex-general-1'), { mode: 'live' });
  assert.equal(alexPinRes.ok, true);
  assert.equal(host.V.alexEventRan, true);
  assert.equal(host.V.eventPoolOverride, undefined);

  // 3. Black Wolf wolf_cave_black_kiss requires wolfpackharmony >= 20 -> verify pool-pin hits cleanly in sandbox
  const wolfPinRes = runner.launch(byId.get('dol-0.5.13.8:pool:wolfcaveevent:wolf-cave-black-kiss'), { mode: 'sandbox' });
  assert.equal(wolfPinRes.ok, true);
  assert.equal(host.V.wolfKissRan, true);
  assert.equal(host.V.eventPoolOverride, undefined);
  assert.equal(runner.getSandbox().exit().ok, true);

  // 4. Great Hawk Bird Tower Casual Flight -> Bird Tower Casual Flight 2 -> Bird Tower -> Moor
  const hawkRes = runner.launch(byId.get('dol-0.5.13.8:passage:bird-tower-casual-flight'), { mode: 'sandbox' });
  assert.equal(hawkRes.ok, true);
  advancePassage(host, 'Bird Tower Casual Flight 2');
  advancePassage(host, 'Bird Tower');
  advancePassage(host, 'Moor');
  assert.equal(runner.getSandbox().exit().ok, true);
});

test('Slice 2: Group 2 (Transformations, Pregnancy/Birth & Harpy Eggs, Nightmares + nested $frozenValues safety, Ear Slime) upgrades to L2 and enforces T9 boundary', () => {
  const { byId } = loadCatalogMap();

  const tfIds = [
    'dol-0.5.13.8:widget:angeltransform',
    'dol-0.5.13.8:widget:fallentransform',
    'dol-0.5.13.8:widget:demontransform',
    'dol-0.5.13.8:widget:wolftransform',
    'dol-0.5.13.8:widget:cattransform',
    'dol-0.5.13.8:widget:cowtransform',
    'dol-0.5.13.8:widget:harpytransform',
    'dol-0.5.13.8:widget:foxtransform',
  ];
  const pregnancyIds = [
    'dol-0.5.13.8:passage:children-activity-events',
    'dol-0.5.13.8:passage:childrens-home',
    'dol-0.5.13.8:passage:farm-cottage-nighttime-nursery',
    'dol-0.5.13.8:passage:givebirth',
    'dol-0.5.13.8:passage:pregnancy-birth-forest-shop',
    'dol-0.5.13.8:passage:pregnancy-birth-hospital',
    'dol-0.5.13.8:passage:pregnancy-birth-hospital-alex',
    'dol-0.5.13.8:passage:pregnancy-birth-wolf-rescue',
    'dol-0.5.13.8:passage:pregnancy-introduction',
    'dol-0.5.13.8:passage:pregnancy-ultrasound',
    'dol-0.5.13.8:pool:childrenevents:wolfcavemultiple',
    'dol-0.5.13.8:passage:farm-alex-birth',
    'dol-0.5.13.8:passage:farm-alex-forgotten-birth',
    'dol-0.5.13.8:passage:farm-alex-missed-birth',
    'dol-0.5.13.8:passage:farm-pc-birth',
    'dol-0.5.13.8:passage:pregnancy-birth-prison',
    'dol-0.5.13.8:passage:pregnancy-birth-asylum',
    'dol-0.5.13.8:passage:pregnancy-birth-livestock',
    'dol-0.5.13.8:passage:bird-tower-player-egg-laying',
  ];
  const nightmareIds = [
    'dol-0.5.13.8:widget:nightmarecheck',
    'dol-0.5.13.8:nightmare:nightmare-alex',
    'dol-0.5.13.8:nightmare:nightmare-bird',
    'dol-0.5.13.8:nightmare:nightmare-corrupt-sydney',
    'dol-0.5.13.8:nightmare:nightmare-eden',
    'dol-0.5.13.8:nightmare:nightmare-gwylan',
    'dol-0.5.13.8:nightmare:nightmare-harper',
    'dol-0.5.13.8:nightmare:nightmare-mine',
    'dol-0.5.13.8:nightmare:nightmare-office',
    'dol-0.5.13.8:nightmare:nightmare-witch',
    'dol-0.5.13.8:nightmare:nightmare-wraith',
  ];
  const slimeIds = [
    'dol-0.5.13.8:passage:school-lesson-slime',
    'dol-0.5.13.8:passage:sleepslimeeventdefy',
    'dol-0.5.13.8:passage:sleepslimeeventobey',
    'dol-0.5.13.8:widget:classroomearslime',
    'dol-0.5.13.8:widget:setslimesleepevents',
    'dol-0.5.13.8:widget:slimewakealleyway',
    'dol-0.5.13.8:widget:slimewakebodyliquid',
    'dol-0.5.13.8:widget:slimewakemasturbation',
    'dol-0.5.13.8:widget:earslimepregnancy',
  ];

  for (const id of [...tfIds, ...pregnancyIds, ...nightmareIds, ...slimeIds]) {
    assert.equal(byId.get(id)?.playabilityTier, 'L2', `${id} must be L2`);
  }

  // Enforce T9 boundary: T12 recipe must not override mine-birth
  const overlay = JSON.parse(fs.readFileSync(RECIPE_FILE_PATH, 'utf8'));
  assert.equal(Object.prototype.hasOwnProperty.call(overlay.overrides || {}, 'dol-0.5.13.8:passage:mine-birth'), false);

  // Nightmares + captivity births must strictly lock into sandbox without live commit
  for (const id of [
    ...nightmareIds,
    'dol-0.5.13.8:passage:pregnancy-birth-prison',
    'dol-0.5.13.8:passage:pregnancy-birth-asylum',
    'dol-0.5.13.8:passage:pregnancy-birth-livestock',
  ]) {
    const rec = byId.get(id);
    assert.equal(rec.defaultMode, 'sandbox', `${id} must default to sandbox`);
    assert.equal(rec.allowCommit, false, `${id} must disable allowCommit`);
  }

  // Fail-closed check when widget is missing in host
  const { runner: bareRunner } = createDolMockHost({ passages: ['Bed'] });
  const badNightmareCheck = bareRunner.inspect(byId.get('dol-0.5.13.8:widget:nightmarecheck'));
  assert.equal(badNightmareCheck.ok, false);

  const preFrozen = { stress: 120, nested: { trauma: 50 } };
  const { host, runner, registerWidget } = createDolMockHost({
    V: {
      angel: 0,
      angelbuild: 0,
      fallenangel: 0,
      fallenbuild: 0,
      demon: 0,
      demonbuild: 0,
      wolfgirl: 0,
      wolfbuild: 0,
      cat: 0,
      catbuild: 0,
      cow: 0,
      cowbuild: 0,
      harpy: 0,
      birdbuild: 0,
      fox: 0,
      foxbuild: 0,
      frozenValues: { stress: 120, nested: { trauma: 50 } },
    },
    passages: [
      'Bedroom',
      'Bed',
      'Maths Classroom',
      'SleepSlimeEventObey',
      'SleepSlimeEventDefy',
      'School Lesson Slime',
      'Pregnancy Birth Hospital',
      'Pregnancy Birth Hospital 2',
      'Hospital Foyer',
      'Pregnancy Birth Hospital Alex',
      'Farm Alex Birth',
      'Pregnancy Birth Wolf Rescue',
      'Pregnancy Birth Forest Shop Rescue',
      'Pregnancy Birth Forest Shop',
      'Pregnancy Introduction',
      'Pregnancy ultrasound',
      'GiveBirth',
      'Children Activity Events',
      'Widgets children',
      'Childrens Home',
      'Farm Cottage Nighttime Nursery',
      'Farm Alex Forgotten Birth',
      'Farm Alex Missed Birth',
      'Farm PC Birth',
      'Pregnancy Birth Prison',
      'Pregnancy Birth Asylum',
      'Pregnancy Birth Livestock',
      'Bird Tower Player Egg Laying',
      'Bird Tower',
      'Wolf Cave',
      'Nightmare Alex',
      'Nightmare Bird',
      'Nightmare Corrupt Sydney',
      'Nightmare Eden',
      'Nightmare Gwylan',
      'Nightmare Harper',
      'Nightmare Harper Wake',
      'Nightmare Mine',
      'Nightmare Office',
      'Nightmare Witch',
      'Nightmare Wraith',
    ],
    onPlay(title, h) {
      if (title === 'Nightmare Harper') {
        // Simulate DoL <<nightmareStart>> nested $frozenValues mutation
        h.V.activeNightmare = 'harper';
        h.V.nightmareTimer = 4;
        h.V.frozenValues.stress = 999;
        h.V.frozenValues.nested.trauma = 888;
        h.V.frozenValues.temporaryInner = true;
      } else if (title === 'Nightmare Harper Wake') {
        // Simulate <<nightmareEnd>> deleting frozenValues inside sandbox
        delete h.V.frozenValues;
        delete h.V.activeNightmare;
      } else if (title === 'Pregnancy Birth Hospital 2') {
        h.V.hospitalStage = 2;
      } else if (title === 'Bird Tower Player Egg Laying') {
        assert.ok(h.V.eggLayNumber >= 1);
        h.V.eggsLaidRan = true;
      }
    },
  });

  // Register all 8 Transformation widgets checking DoL settings & build counters
  registerWidget('angelTransform', () => {
    assert.equal(host.V.settings.transformDivineEnabled, true);
    assert.ok(host.V.angelbuild >= 50);
    assert.ok(Array.isArray(host.V.timeMessages));
    host.V.angel = 6;
    host.V.specialTransform = 1;
    host.V.tfRan = 'angel';
  });
  registerWidget('fallenTransform', () => {
    assert.equal(host.V.settings.transformDivineEnabled, true);
    assert.ok(host.V.angel >= 6);
    assert.equal(host.V.fallenangel, 0);
    assert.ok(host.V.fallenbuild >= 30);
    host.V.angel = 0;
    host.V.fallenangel = 2;
    host.V.tfRan = 'fallen';
  });
  for (const [wName, buildVar, settingKey, stateVar, tag] of [
    ['demonTransform', 'demonbuild', 'transformDivineEnabled', 'demon', 'demon'],
    ['wolfTransform', 'wolfbuild', 'transformAnimalEnabled', 'wolfgirl', 'wolf'],
    ['catTransform', 'catbuild', 'transformAnimalEnabled', 'cat', 'cat'],
    ['cowTransform', 'cowbuild', 'transformAnimalEnabled', 'cow', 'cow'],
    ['harpyTransform', 'birdbuild', 'transformAnimalEnabled', 'harpy', 'harpy'],
    ['foxTransform', 'foxbuild', 'transformAnimalEnabled', 'fox', 'fox'],
  ]) {
    registerWidget(wName, () => {
      assert.equal(host.V.settings[settingKey], true);
      assert.ok(host.V[buildVar] >= 30);
      assert.ok(Array.isArray(host.V.timeMessages));
      host.V[stateVar] = 6;
      host.V.tfRan = tag;
    });
  }

  // Register nightmareCheck & Ear Slime widgets verifying exact args and prerequisites
  registerWidget('nightmareCheck', nextPassage => {
    assert.ok(host.V.nightmares > 0);
    assert.equal(host.V.controlled, 0);
    assert.equal(host.V.nightmareTimer, 0);
    assert.notEqual(host.V.location, 'asylum');
    assert.notEqual(host.V.asylumstatus, undefined);
    host.V.nightmareNext = 'Nightmare Harper';
    host.V.nightmareRedirect = nextPassage;
    host.V.nightmareExit = host.V.passage;
    host.General.linkOverride({ [nextPassage]: host.V.nightmareNext });
  });
  registerWidget('setSlimeSleepEvents', () => {
    assert.ok(host.V.earSlime.corruption >= 50);
    host.V.earSlime.event = 'go commando';
    host.V.slimeSleepSet = true;
  });
  registerWidget('slimeWakeAlleyway', () => {
    assert.ok(host.V.earSlime.growth >= 1);
    host.V.slimeWakeAlleyRan = true;
  });
  registerWidget('slimeWakeBodyliquid', liquid => {
    assert.ok(['semen', 'goo'].includes(liquid));
    host.V.slimeLiquidApplied = liquid;
  });
  registerWidget('slimeWakeMasturbation', () => {
    assert.ok(host.V.earSlime.corruption >= 50);
    host.V.slimeMasturbateRan = true;
  });
  registerWidget('classRoomEarSlime', lesson => {
    assert.equal(lesson, 'maths');
    assert.equal(host.V.justEntered, 1);
    assert.ok(host.V.earSlime.corruption >= 50);
    host.V.classSlimeRan = lesson;
  });
  registerWidget('childrenEvents', (loc, pass) => {
    assert.equal(loc, 'wolf_cave');
    assert.equal(pass, 'Wolf Cave');
    host.T.eventpool.push({
      name: 'wolfCaveSingles 0',
      weight: 1,
      handler() {
        assert.equal(host.V.syndromewolves, 1);
        host.V.wolfMultipleRan = true;
      },
    });
  });
  registerWidget('wolfcaveevent', () => {
    host.Macro.get('cleareventpool').handler();
    host.Macro.get('childrenEvents').handler('wolf_cave', host.V.passage || 'Wolf Cave');
    host.Macro.get('runeventpool').handler();
  });
  registerWidget('earSlimePregnancy', (kind, plural) => {
    assert.ok(['human', 'wolf'].includes(kind));
    assert.ok(host.V.earSlime.corruption >= 80);
    host.V.earSlimePregRan = `${kind}:${Boolean(plural)}`;
  });

  // 1. All 8 transformations run and cleanly restore
  for (const id of tfIds) {
    const res = runner.launch(byId.get(id), { mode: 'sandbox' });
    assert.equal(res.ok, true, `${id} launch failed`);
    assert.ok(host.V.tfRan, `${id} must set tfRan`);
    assert.equal(runner.getSandbox().exit().ok, true);
    assert.equal(host.V.angel, 0);
    assert.equal(host.V.fallenangel, 0);
  }

  // 2. NightmareCheck followOverride + nested $frozenValues mutation & deletion -> clean restore
  const nmCheckRes = runner.launch(byId.get('dol-0.5.13.8:widget:nightmarecheck'), { mode: 'sandbox' });
  assert.equal(nmCheckRes.ok, true);
  assert.equal(host.State.passage, 'Nightmare Harper');
  assert.equal(host.V.frozenValues.stress, 999);
  assert.equal(host.V.frozenValues.nested.trauma, 888);
  advancePassage(host, 'Nightmare Harper Wake');
  assert.equal(host.V.frozenValues, undefined);
  assert.equal(runner.getSandbox().exit().ok, true);
  assert.deepEqual(host.V.frozenValues, preFrozen);

  // Direct nightmare launch also enters cleanly and restores
  const nmAlexRes = runner.launch(byId.get('dol-0.5.13.8:nightmare:nightmare-alex'), { mode: 'sandbox' });
  assert.equal(nmAlexRes.ok, true);
  assert.equal(host.State.passage, 'Nightmare Alex');
  assert.equal(runner.getSandbox().exit().ok, true);
  assert.deepEqual(host.V.frozenValues, preFrozen);

  // 3. Pregnancy & Birth + Harpy Egg Laying + wolfCaveMultiple pool-pin
  const hospBirth = runner.launch(byId.get('dol-0.5.13.8:passage:pregnancy-birth-hospital'), { mode: 'sandbox' });
  assert.equal(hospBirth.ok, true);
  advancePassage(host, 'Pregnancy Birth Hospital 2');
  advancePassage(host, 'Hospital Foyer');
  assert.equal(runner.getSandbox().exit().ok, true);

  const eggRes = runner.launch(byId.get('dol-0.5.13.8:passage:bird-tower-player-egg-laying'), { mode: 'sandbox' });
  assert.equal(eggRes.ok, true);
  assert.equal(host.V.eggsLaidRan, true);
  advancePassage(host, 'Bird Tower');
  assert.equal(runner.getSandbox().exit().ok, true);

  const wolfMultRes = runner.launch(byId.get('dol-0.5.13.8:pool:childrenevents:wolfcavemultiple'), { mode: 'sandbox' });
  assert.equal(wolfMultRes.ok, true);
  assert.equal(host.V.wolfMultipleRan, true);
  assert.equal(runner.getSandbox().exit().ok, true);

  // 4. Core Ear Slime triggers
  for (const [id, checkFn] of [
    ['dol-0.5.13.8:widget:setslimesleepevents', () => assert.equal(host.V.slimeSleepSet, true)],
    ['dol-0.5.13.8:widget:slimewakealleyway', () => assert.equal(host.V.slimeWakeAlleyRan, true)],
    ['dol-0.5.13.8:widget:slimewakebodyliquid', () => assert.equal(host.V.slimeLiquidApplied, 'semen')],
    ['dol-0.5.13.8:widget:slimewakemasturbation', () => assert.equal(host.V.slimeMasturbateRan, true)],
    ['dol-0.5.13.8:widget:classroomearslime', () => assert.equal(host.V.classSlimeRan, 'maths')],
    ['dol-0.5.13.8:widget:earslimepregnancy', () => assert.equal(host.V.earSlimePregRan, 'human:false')],
  ]) {
    const res = runner.launch(byId.get(id), { mode: 'sandbox' });
    assert.equal(res.ok, true, `${id} failed`);
    checkFn();
    assert.equal(runner.getSandbox().exit().ok, true);
  }
});

test('Slice 3: Group 3 (Major Captivity Loops: Prison, Asylum & Depths, Underground, Livestock, Pirates, Island, Tentacle World) enforces sandbox-only L2 with allowCommit: false', () => {
  const { registry, byId } = loadCatalogMap();
  const captivityGroups = [
    'captivity:prison',
    'captivity:asylum',
    'captivity:underground',
    'captivity:livestock',
    'captivity:pirates',
    'captivity:island',
    'captivity:monster-tentacle',
  ];

  // Confirm new Asylum Depths entry exists
  const depthsEntry = byId.get('dol-0.5.13.8:passage:asylum-depths');
  assert.ok(depthsEntry, 'dol-0.5.13.8:passage:asylum-depths must exist');
  assert.equal(depthsEntry.groupId, 'captivity:asylum');

  // Every entry across all 7 captivity areas must be L2, default sandbox, allowCommit: false
  const captivityEntries = registry.events.filter(ev => captivityGroups.includes(ev.groupId));
  assert.ok(captivityEntries.length >= 170, `expected >= 170 captivity entries, got ${captivityEntries.length}`);
  for (const ev of captivityEntries) {
    assert.equal(ev.playabilityTier, 'L2', `${ev.eventId} must be L2`);
    assert.equal(ev.defaultMode, 'sandbox', `${ev.eventId} must default to sandbox`);
    assert.equal(ev.allowCommit, false, `${ev.eventId} must forbid allowCommit`);
  }

  const { host, runner, registerWidget } = createDolMockHost({
    V: {
      location: 'home',
      bus: 'bedroom',
      frozenValues: { trauma: 10, inner: { flag: 'clean' } },
    },
    passages: [
      'Bedroom', 'Forest', 'Farmland', 'Domus Street', 'Docks',
      'Prison Intro', 'Prison Yard', 'Prison Beach Escape 2', 'Prison Escape',
      'Asylum Intro', 'Asylum', 'Asylum Depths',
      'Underground Intro', 'Underground Cell Dig', 'Underground Escape',
      'Livestock Field', 'Livestock Escape',
      'Pirate Intro', 'Pirate Deck', 'Pirate Bilge',
      'Island', 'Island Build Raft', 'Island Sail', 'Island Explore',
      'Tentacle World Intro', 'Tentacle Plains', 'Tentacle Escape',
    ],
    onPlay(title, h) {
      if (title === 'Asylum Depths') {
        assert.notEqual(h.V.asylumstate, 'sleep');
        h.V.depthsVisited = true;
      } else if (title === 'Island Explore') {
        h.Macro.get('cleareventpool').handler();
        h.T.eventpool.push({
          name: 'island_events_cat',
          weight: 1,
          handler: () => { h.V.islandCatRan = true; },
        });
        h.Macro.get('runeventpool').handler();
      } else if (title === 'Tentacle World Intro') {
        h.V.tentnorth = 0;
        h.V.tenteast = 0;
        h.V.frozenValues.trauma = 777;
      }
    },
  });

  registerWidget('asylumtreatments', () => {
    host.Macro.get('cleareventpool').handler();
    host.T.eventpool.push({
      name: 'asylum_treatment_1',
      weight: 1,
      handler: () => { host.V.asylumTreatmentRan = true; },
    });
    host.Macro.get('runeventpool').handler();
  });

  registerWidget('events_pirate_bilge', () => {
    host.Macro.get('cleareventpool').handler();
    host.T.eventpool.push({
      name: 'pirate_scum_bilge_1',
      weight: 1,
      handler: () => { host.V.pirateBilgeRan = true; },
    });
    host.Macro.get('runeventpool').handler();
  });

  const beforeVars = JSON.parse(JSON.stringify(host.V));

  // Verify each of the 7 captivity areas runs in default sandbox mode, blocks commit, and restores state
  const checks = [
    {
      id: 'dol-0.5.13.8:passage:prison-intro',
      run: () => {
        advancePassage(host, 'Prison Yard');
      },
    },
    {
      id: 'dol-0.5.13.8:passage:prison-escape',
      run: () => {
        assert.equal(host.State.passage, 'Prison Escape');
        advancePassage(host, 'Domus Street');
      },
    },
    {
      id: 'dol-0.5.13.8:passage:asylum-depths',
      run: () => {
        assert.equal(host.V.depthsVisited, true);
        advancePassage(host, 'Asylum');
      },
    },
    {
      id: 'dol-0.5.13.8:pool:asylumtreatments:asylum-treatment-1',
      run: () => {
        assert.equal(host.V.asylumTreatmentRan, true);
      },
    },
    {
      id: 'dol-0.5.13.8:passage:underground-intro',
      run: () => {
        advancePassage(host, 'Underground Escape');
        advancePassage(host, 'Forest');
      },
    },
    {
      id: 'dol-0.5.13.8:passage:livestock-field',
      run: () => {
        advancePassage(host, 'Livestock Escape');
        advancePassage(host, 'Farmland');
      },
    },
    {
      id: 'dol-0.5.13.8:passage:pirate-intro',
      run: () => {
        advancePassage(host, 'Pirate Deck');
      },
    },
    {
      id: 'dol-0.5.13.8:pool:events-pirate-bilge:pirate-scum-bilge-1',
      run: () => {
        assert.equal(host.V.pirateBilgeRan, true);
      },
    },
    {
      id: 'dol-0.5.13.8:passage:island',
      run: () => {
        advancePassage(host, 'Island Sail');
        advancePassage(host, 'Docks');
      },
    },
    {
      id: 'dol-0.5.13.8:pool:island-explore:island-events-cat',
      run: () => {
        assert.equal(host.V.islandCatRan, true);
      },
    },
    {
      id: 'dol-0.5.13.8:passage:tentacle-world-intro',
      run: () => {
        assert.equal(host.V.frozenValues.trauma, 777);
        advancePassage(host, 'Tentacle Plains');
        advancePassage(host, 'Tentacle Escape');
        advancePassage(host, 'Forest');
      },
    },
  ];

  for (const item of checks) {
    const res = runner.launch(byId.get(item.id));
    assert.equal(res.ok, true, `${item.id} launch failed`);
    assert.equal(res.mode, 'sandbox', `${item.id} must run in sandbox mode`);

    const commitAttempt = runner.getSandbox().commit({ confirmed: true });
    assert.equal(commitAttempt.ok, false);
    assert.equal(commitAttempt.reason, 'commit-not-allowed');

    item.run();
    assert.equal(runner.getSandbox().exit().ok, true);
    assert.deepEqual(host.V, beforeVars);
  }
});

test('Slice 4: Group 4 (All 27 Hopeless Cycle [ending] entries) upgrades to sandbox-only L2, forbids commit, and restores nested $frozenValues, $hcChallenge, $hcChallengesCompleted, and feats cleanly', () => {
  const { registry, byId } = loadCatalogMap();

  const expectedEndingIds = [
    'dol-0.5.13.8:ending:hopeless-cycle-ending-f',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-e',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-e-2',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-d',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-d-2',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-c',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-c-2',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-c-3',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-b',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-b-2',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-b-3',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-b-4',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-b-forest',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-b-5',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-a',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-a-2',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-a-3',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-a-4',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-a-5',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-a-6',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-s',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-s-2',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-s-3',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-s-4',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-s-5',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-s-6',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-s-7',
  ];

  const hcEntries = registry.events.filter(ev => ev.groupId === 'ending:hopeless-cycle');
  assert.equal(hcEntries.length, 27);
  for (const id of expectedEndingIds) {
    const rec = byId.get(id);
    assert.ok(rec, `missing ${id}`);
    assert.equal(rec.playabilityTier, 'L2', `${id} must be L2`);
    assert.equal(rec.defaultMode, 'sandbox', `${id} must default to sandbox`);
    assert.equal(rec.allowCommit, false, `${id} must forbid allowCommit`);
    assert.equal(rec.trigger.kind, 'passage');
    assert.ok(rec.trigger.passage.startsWith('Hopeless Cycle Ending'));
  }

  const preFrozen = { nightmareInner: { level: 3 }, stress: 40 };
  const preHcChallenge = { prisonerClean: false, faithBanish: false };
  const preHcCompleted = { prisonerClean: 'B' };
  const preHcEndings = ['F'];
  const preFeats = { locked: false, currentSave: { 'Existing Feat': true }, allSaves: { 'Existing Feat': true } };

  const { host, runner } = createDolMockHost({
    V: {
      location: 'home',
      frozenValues: { nightmareInner: { level: 3 }, stress: 40 },
      hcChallenge: { prisonerClean: false, faithBanish: false },
      hcChallengesCompleted: { prisonerClean: 'B' },
      hcEndings: ['F'],
      feats: { locked: false, currentSave: { 'Existing Feat': true }, allSaves: { 'Existing Feat': true } },
    },
    localStorageEntries: {
      dolFeats: '{"Existing Feat":true}',
    },
    passages: [
      'Bedroom', 'Museum', 'Hopeless Cycle End',
      ...expectedEndingIds.map(id => byId.get(id).trigger.passage),
    ],
    onPlay(title, h) {
      if (title.startsWith('Hopeless Cycle Ending')) {
        assert.ok(h.V.prisoner && typeof h.V.prisoner.name === 'string');
        assert.ok(Array.isArray(h.V.prisonerEvents));
        assert.ok(h.V.hc && typeof h.V.hc === 'object');
        assert.ok(Array.isArray(h.V.hcEndings));
        assert.ok(h.V.hcChallenge && typeof h.V.hcChallenge === 'object');
        assert.ok(h.V.hcChallengesCompleted && typeof h.V.hcChallengesCompleted === 'object');
        // Host code mutates nested frozenValues, hcChallenge, hcChallengesCompleted, feats, and localStorage
        h.V.frozenValues = { nightmareInner: { level: 999 }, stress: 999, transient: true };
        h.V.hc.ending = title.includes('S') ? 'S' : 'F';
        h.V.hcChallenge.prisonerClean = true;
        h.V.hcChallengesCompleted.prisonerClean = 'S';
        h.V.feats.currentSave['The Hopeless Cycle'] = true;
        h.localStorage.setItem('dolFeats', '{"Existing Feat":true,"The Hopeless Cycle":true}');
      } else if (title === 'Hopeless Cycle End') {
        // Simulate <<hopelessCycleEnd>> calling <<unfreezePlayerStats>> and deleting $frozenValues
        if (!h.V.hcEndings.includes(h.V.hc.ending)) h.V.hcEndings.push(h.V.hc.ending);
        delete h.V.frozenValues;
        delete h.V.hc;
        delete h.V.prisoner;
      }
    },
  });

  const beforeVars = JSON.parse(JSON.stringify(host.V));

  for (const id of [
    'dol-0.5.13.8:ending:hopeless-cycle-ending-f',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-e',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-d-2',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-c',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-b-forest',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-a',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-s',
    'dol-0.5.13.8:ending:hopeless-cycle-ending-s-7',
  ]) {
    const res = runner.launch(byId.get(id));
    assert.equal(res.ok, true, `${id} launch failed`);
    assert.equal(res.mode, 'sandbox');

    const commitAttempt = runner.getSandbox().commit({ confirmed: true });
    assert.equal(commitAttempt.ok, false);
    assert.equal(commitAttempt.reason, 'commit-not-allowed');

    advancePassage(host, 'Hopeless Cycle End');
    assert.equal(host.V.frozenValues, undefined);
    advancePassage(host, 'Museum');

    const exitRes = runner.getSandbox().exit();
    assert.equal(exitRes.ok, true);
    assert.equal(host.State.passage, 'Bedroom');
    assert.deepEqual(host.V.frozenValues, preFrozen);
    assert.deepEqual(host.V.hcChallenge, preHcChallenge);
    assert.deepEqual(host.V.hcChallengesCompleted, preHcCompleted);
    assert.deepEqual(host.V.hcEndings, preHcEndings);
    assert.deepEqual(host.V.feats, preFeats);
    assert.equal(host.localStorage.getItem('dolFeats'), '{"Existing Feat":true}');
    assert.deepEqual(host.V, beforeVars);
  }
});
