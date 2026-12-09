'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const { createFakeHost, createStorage, readJson } = require('./helpers/fake_host');

const ROOT = path.resolve(__dirname, '..');
const DOL_GAME_ROOT = '/Users/chen/.gemini/antigravity/brain/19826756-1b7e-439b-bf38-1ad9564b5360/scratch/dol-0.5.13.8/game';
const PRESET_SCRIPT_REL = 'scripts/CE_YanlingPresets_D12A.js';
const DOMAIN_JSON_REL = 'data/yanling/0.5.13.8/domains/D12A.json';

function loadModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  delete require.cache[fullPath];
  return require(fullPath);
}

function loadDoLPassages() {
  if (!fs.existsSync(DOL_GAME_ROOT)) return null;
  const passages = new Set();
  const stack = [DOL_GAME_ROOT];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.name.endsWith('.twee')) {
        const text = fs.readFileSync(full, 'utf8');
        const re = /^::\s*([^\r\n\[]+?)(?:\s*\[[^\r\n]*\])?\s*$/gm;
        let match;
        while ((match = re.exec(text)) !== null) {
          passages.add(match[1].trim());
        }
      }
    }
  }
  return passages;
}

const DOL_START_EPOCH_SEC = Math.floor(Date.UTC(2022, 8, 4, 7, 0, 0) / 1000);

function daysInMonthUtc(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function seasonFromMonth(month) {
  if (month > 11 || month < 3) return 'winter';
  if (month > 8) return 'autumn';
  if (month > 5) return 'summer';
  return 'spring';
}

function dayStateFromHour(hour) {
  if (hour >= 6 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 18) return 'day';
  if (hour >= 18 && hour < 21) return 'dusk';
  return 'night';
}

function makeFakeDateTimeClass() {
  return class FakeDateTime {
    constructor(yearOrTs, month, day = 1, hour = 0, minute = 0, second = 0) {
      if (month === undefined) {
        const ts = typeof yearOrTs === 'object' && yearOrTs !== null ? yearOrTs.timeStamp : Number(yearOrTs || 0);
        this.timeStamp = Number.isFinite(ts) ? Math.trunc(ts) : DOL_START_EPOCH_SEC;
      } else {
        this.timeStamp = Math.floor(Date.UTC(yearOrTs, month - 1, day, hour, minute, second) / 1000);
      }
      const d = new Date(this.timeStamp * 1000);
      this.year = d.getUTCFullYear();
      this.month = d.getUTCMonth() + 1;
      this.day = d.getUTCDate();
      this.hour = d.getUTCHours();
      this.minute = d.getUTCMinutes();
      this.second = d.getUTCSeconds();
      this.weekDay = d.getUTCDay() + 1;
      this.lastDayOfMonth = daysInMonthUtc(this.year, this.month);
    }
  };
}

function createD12AHost(storyPassagesSet, catalogApi, { freshDay1 = false } = {}) {
  const playedPassages = [];
  const launchedEvents = [];
  let sandboxActive = false;

  const FakeDateTime = makeFakeDateTimeClass();
  const namedNpcs = ['Robin', 'Whitney', 'Kylar', 'Sydney', 'Eden', 'Avery', 'Bailey', 'Black Wolf'];
  const npcList = namedNpcs.map(name => ({
    nam: name,
    init: freshDay1 ? 0 : 1,
    love: freshDay1 ? 0 : 50,
    lust: 0,
    dom: 0,
    rage: 0,
    trust: 10,
    state: 'active',
  }));
  const cNpc = {};
  for (const npc of npcList) cNpc[npc.nam] = npc;

  const baseVars = freshDay1
    ? {
        startDate: DOL_START_EPOCH_SEC,
        timeStamp: 0,
        passage: 'Bedroom',
        location: 'home',
        bus: 'home',
        outside: 0,
        inwater: 0,
        daystate: 'dawn',
        weather: 'clear',
        moonstate: 0,
        combat: 0,
        enemyno: 0,
        stress: 100,
        stressmax: 10000,
        control: 500,
        controlmax: 1000,
        tiredness: 400,
        oxygen: 600,
        oxygenmax: 1200,
        physique: 5000,
        physiquemax: 20000,
        willpower: 300,
        willpowermax: 1000,
        handskill: 100,
        danceskill: 100,
        upperwet: 0,
        lowerwet: 0,
        underupperwet: 0,
        underlowerwet: 0,
        upperwetstage: 0,
        lowerwetstage: 0,
        underupperwetstage: 0,
        underlowerwetstage: 0,
        player: {
          bodyTemperature: 37,
          gender: 'f',
          gender_appearance: 'f',
        },
        weatherObj: {
          snow: 0,
          ice: {},
          monthlyTemperatures: [],
          keypointsArr: [],
          previousWeatherIndex: 0,
          fogKeypoints: [],
        },
        plants_known: [],
        foodstuff: {
          pumpkin: { amount: 0 },
          valentines_chocolate: { amount: 0 },
        },
        NPCName: npcList,
        NPCNameList: namedNpcs.slice(),
      }
    : {
        startDate: DOL_START_EPOCH_SEC,
        timeStamp: 3600 * 3, // 2022-09-04 10:00 UTC
        passage: 'Bedroom',
        location: 'home',
        bus: 'home',
        outside: 0,
        inwater: 0,
        daystate: 'day',
        weather: 'lightClouds',
        moonstate: 0,
        moonEvent: false,
        combat: 0,
        enemyno: 0,
        stress: 3500,
        stressmax: 10000,
        control: 450,
        controlmax: 1000,
        tiredness: 900,
        oxygen: 500,
        oxygenmax: 1200,
        physique: 6000,
        physiquemax: 20000,
        willpower: 400,
        willpowermax: 1000,
        handskill: 200,
        danceskill: 200,
        undertemp: 1,
        passout: 'cold',
        upperwet: 160,
        lowerwet: 120,
        underupperwet: 80,
        underlowerwet: 60,
        upperwetstage: 3,
        lowerwetstage: 2,
        underupperwetstage: 1,
        underlowerwetstage: 1,
        halloween: 0,
        christmas: 0,
        valentines: 0,
        pumpkin_carving: 3,
        pumpkin_carving_knowledge: [],
        laketeenspresent: 0,
        player: {
          bodyTemperature: 36.8,
          gender: 'f',
          gender_appearance: 'f',
        },
        weatherObj: {
          snow: 120,
          ice: { lake: 65, fountain: 10 },
          monthlyTemperatures: [{ m: 9, t: Array(30).fill(15) }],
          keypointsArr: [{ timestamp: DOL_START_EPOCH_SEC, value: 1 }],
          previousWeatherIndex: 1,
          fogKeypoints: [{ timestamp: DOL_START_EPOCH_SEC, fogGoal: 0.25, allDayFog: false, fogIncreaseAllowed: true, weatherId: 1 }],
        },
        plants_known: ['daisy'],
        foodstuff: {
          pumpkin: { amount: 1 },
          valentines_chocolate: { amount: 0 },
        },
        NPCName: npcList,
        NPCNameList: namedNpcs.slice(),
      };

  const host = createFakeHost({
    V: baseVars,
    passage: 'Bedroom',
  });

  const weekDayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  let currentTempC = freshDay1 ? 16 : 15;
  let currentWeatherName = baseVars.weather;

  function currentDateObj() {
    const vars = host.State.variables;
    const start = Number.isFinite(vars.startDate) ? vars.startDate : DOL_START_EPOCH_SEC;
    const rawTs = Number.isFinite(vars.timeStamp) ? vars.timeStamp : 0;
    // Handle both DoL relative offset and absolute UTC timestamp cleanly
    const epochSec = rawTs > 1_000_000_000 ? rawTs : start + rawTs;
    return new FakeDateTime(epochSec);
  }

  host.DateTime = FakeDateTime;
  host.C = { npc: cNpc };
  host.Time = {
    get date() {
      return currentDateObj();
    },
    get year() {
      return currentDateObj().year;
    },
    get month() {
      return currentDateObj().month;
    },
    get monthDay() {
      return currentDateObj().day;
    },
    get hour() {
      return currentDateObj().hour;
    },
    get minute() {
      return currentDateObj().minute;
    },
    get weekDay() {
      return currentDateObj().weekDay;
    },
    get weekDayName() {
      return weekDayNames[currentDateObj().weekDay - 1];
    },
    get lastDayOfMonth() {
      return currentDateObj().lastDayOfMonth;
    },
    get season() {
      return seasonFromMonth(currentDateObj().month);
    },
    get dayState() {
      return dayStateFromHour(currentDateObj().hour);
    },
    get days() {
      const start = Number.isFinite(host.State.variables.startDate) ? host.State.variables.startDate : DOL_START_EPOCH_SEC;
      return Math.max(0, Math.floor((currentDateObj().timeStamp - start) / 86400));
    },
    isBloodMoon(dt = currentDateObj()) {
      return (dt.day === dt.lastDayOfMonth && dt.hour >= 21) || (dt.day === 1 && dt.hour < 6);
    },
    set(ts) {
      host.State.variables.timeStamp = ts;
    },
    setDate(dt) {
      const start = Number.isFinite(host.State.variables.startDate) ? host.State.variables.startDate : DOL_START_EPOCH_SEC;
      host.State.variables.timeStamp = dt.timeStamp - start;
    },
    setTime(hour, minute = 0) {
      const cur = currentDateObj();
      const next = new FakeDateTime(cur.year, cur.month, cur.day, hour, minute, 0);
      this.setDate(next);
    },
  };

  // Authentic getter-only Weather.bloodMoon matching DoL 0.5.13.8 (01-weather.js)
  host.Weather = {
    get name() {
      return currentWeatherName || host.State.variables.weather || 'clear';
    },
    get precipitation() {
      const w = this.name;
      if (w === 'clear' || w === 'lightClouds' || w === 'heavyClouds' || w === 'overcast') return 'none';
      return currentTempC < 0 ? 'snow' : 'rain';
    },
    get temperature() {
      return currentTempC;
    },
    get isFreezing() {
      return currentTempC < 0;
    },
    get bloodMoon() {
      return host.Time.isBloodMoon();
    },
    isFrozen(key) {
      const minMap = { lake: 40, fountain: 5 };
      return (host.State.variables.weatherObj?.ice?.[key] || 0) > (minMap[key] ?? 40);
    },
    Temperature: {
      set(val) {
        currentTempC = Number(val);
      },
      updateTemperature() {},
    },
    WeatherGeneration: {
      setWeather(name) {
        currentWeatherName = name;
        host.State.variables.weather = name;
      },
      updateWeather() {},
    },
    genSettings: {
      weatherTypes: [
        { name: 'clear', value: 0 },
        { name: 'lightClouds', value: 1 },
        { name: 'heavyClouds', value: 2 },
        { name: 'lightPrecipitation', value: 3 },
        { name: 'heavyPrecipitation', value: 4 },
        { name: 'storm', value: 5 },
        { name: 'thunderstorm', value: 6 },
      ],
    },
  };

  host.setWeather = (name) => {
    currentWeatherName = name;
    host.State.variables.weather = name;
  };

  const widgetTrigger = loadModule('scripts/CE_StoryWidgetTrigger.js');
  const sandboxMod = loadModule('scripts/CE_StorySandbox.js');
  host.setup.CEStoryWidgetTrigger = {
    applyTimePreset(timeSpec, ctx) {
      return sandboxMod.resolveTimeSpec(timeSpec, ctx);
    },
    applyWeather(h, vars, weatherName) {
      return widgetTrigger.applyWeather(h, vars, weatherName);
    },
  };

  host.Story = {
    has(name) {
      if (storyPassagesSet) return storyPassagesSet.has(name);
      return typeof name === 'string' && name.trim().length > 0;
    },
  };
  host.Engine = {
    play(passage) {
      playedPassages.push(passage);
      host.State.variables.passage = passage;
    },
  };
  host.setup.CEStoryCatalog = catalogApi;
  host.setup.CEStoryRecipeRunner = {
    launch(entry, opts) {
      launchedEvents.push({ eventId: entry.eventId, mode: opts?.mode || 'live' });
      return {
        ok: true,
        targetPassage: entry?.trigger?.passage || entry?.trigger?.poolPassage || entry.eventId,
      };
    },
  };
  host.setup.CEStorySandbox = {
    isActive() {
      return sandboxActive;
    },
  };

  return {
    host,
    playedPassages,
    launchedEvents,
    getTempC: () => currentTempC,
    setSandboxActive: flag => {
      sandboxActive = Boolean(flag);
    },
  };
}

function setupYanlingApis(host) {
  const schema = loadModule('scripts/CE_YanlingSchema.js');
  const registry = loadModule('scripts/CE_YanlingRegistry.js');
  const runtimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const storeMod = loadModule('scripts/CE_YanlingStore.js');
  const presetsApi = loadModule('scripts/CE_YanlingPresets.js');
  const domainMod = loadModule(PRESET_SCRIPT_REL);

  const storage = createStorage();
  const store = storeMod.createStore({ storage, schema, registry });
  const runtime = runtimeMod.createRuntime({ host, schema, registry, store });

  host.setup.CEYanlingSchema = schema;
  host.setup.CEYanlingRegistry = registry;
  host.setup.CEYanlingStore = store;
  host.setup.CEYanlingRuntime = runtime;
  host.setup.CEYanlingPresets = presetsApi;

  const regRes = presetsApi.registerDomain(domainMod.domainId, domainMod.presets, { registry });
  return { schema, registry, runtime, store, presetsApi, domainMod, regRes };
}

test('D12A 5-source static auditor passes 100% (--domain D12A) with zero uncovered or broken refs', () => {
  const stdout = execFileSync(
    process.execPath,
    [path.join(ROOT, 'tools/audit_yanling_5source.js'), '--domain', 'D12A'],
    { encoding: 'utf8' },
  );
  assert.match(stdout, /PASS \[domain D12A\]: 100% coverage/);

  const bindingDoc = readJson(DOMAIN_JSON_REL);
  assert.equal(bindingDoc.schemaVersion, 1);
  assert.equal(bindingDoc.dolVersion, '0.5.13.8');
  assert.equal(bindingDoc.domainId, 'D12A');
  assert.equal(bindingDoc.presetFile, PRESET_SCRIPT_REL);
  assert.equal(Object.keys(bindingDoc.bindings).length, 62);
});

test('boot.json registers CE_YanlingPresets_D12A.js in alphabetical order between CE_YanlingPresets.js and CE_YanlingUI.js', () => {
  const boot = readJson('boot.json');
  const list = boot.scriptFileList;
  const presetsIdx = list.indexOf('scripts/CE_YanlingPresets.js');
  const d12aIdx = list.indexOf(PRESET_SCRIPT_REL);
  const uiIdx = list.indexOf('scripts/CE_YanlingUI.js');

  assert.ok(presetsIdx >= 0, 'CE_YanlingPresets.js must be listed in boot.json');
  assert.ok(d12aIdx > presetsIdx, 'CE_YanlingPresets_D12A.js must load after CE_YanlingPresets.js');
  assert.ok(uiIdx > d12aIdx, 'CE_YanlingPresets_D12A.js must load before CE_YanlingUI.js');

  const domainScripts = list.filter(item => /^scripts\/CE_YanlingPresets_D\d+[AB]?\.js$/.test(item));
  const sorted = domainScripts.slice().sort();
  assert.deepEqual(domainScripts, sorted, 'Domain preset scripts must be in alphabetical order');
});

test('All D12A presets have yl_d12a_* IDs, pass Schema & Preset registration, and clone cleanly to custom Yanling', () => {
  const catalogApi = loadModule('scripts/CE_StoryCatalog.js');
  const passagesSet = loadDoLPassages();
  const { host } = createD12AHost(passagesSet, catalogApi);
  const { schema, registry, store, presetsApi, domainMod, regRes } = setupYanlingApis(host);

  assert.equal(domainMod.domainId, 'D12A');
  assert.ok(Array.isArray(domainMod.presets) && domainMod.presets.length >= 25, 'D12A should define cohesive gameplay presets');
  assert.equal(regRes.ok, true, `registerDomain failed: ${JSON.stringify(regRes)}`);
  assert.equal(regRes.registeredCount, domainMod.presets.length);
  assert.equal(regRes.rejected.length, 0);
  assert.equal(regRes.skippedDuplicates.length, 0);

  const kindsSeen = new Set();
  for (const preset of domainMod.presets) {
    assert.match(preset.id, /^yl_d12a_[a-z0-9_]+$/, `Preset ID must use yl_d12a_ prefix: ${preset.id}`);
    assert.equal(preset.domainId, 'D12A');
    assert.ok(typeof preset.title === 'string' && preset.title.trim().length > 0);
    assert.ok(typeof preset.description === 'string' && preset.description.trim().length > 0);
    assert.ok(Array.isArray(preset.tags) && preset.tags.length > 0);
    kindsSeen.add(preset.kind);

    const payload = presetsApi.toYanlingPayload(preset.id);
    assert.ok(payload, `toYanlingPayload failed for ${preset.id}`);
    const validation = schema.validateYanling(payload, registry);
    assert.equal(validation.ok, true, `Schema validation failed for ${preset.id}: ${validation.errors.join('; ')}`);

    const summary = presetsApi.summarizePreset(preset, { schema, registry });
    assert.ok(typeof summary === 'string' && summary.trim().length > 0, `Empty Chinese summary for ${preset.id}`);

    const cloned = presetsApi.cloneToCustomYanling(preset.id, { host, store });
    assert.equal(cloned.ok, true, `cloneToCustomYanling failed for ${preset.id}: ${JSON.stringify(cloned.errors)}`);
    assert.equal(cloned.item.sourcePresetId, preset.id);
    assert.equal(cloned.item.kind, preset.kind);
  }

  assert.equal(kindsSeen.has('action'), true);
  assert.equal(kindsSeen.has('watcher'), true);
  assert.equal(kindsSeen.has('guard'), true);
});

test('Every D12A play_scene_passage exists verbatim in DoL 0.5.13.8 and every trigger_event_entry matches CE_StoryCatalog eventId & defaultMode', () => {
  const catalogApi = loadModule('scripts/CE_StoryCatalog.js');
  const catalogById = new Map(catalogApi.EVENTS.map(ev => [ev.eventId, ev]));
  const passagesSet = loadDoLPassages();
  const domainMod = loadModule(PRESET_SCRIPT_REL);

  const forbiddenRootOverwrites = new Set(['player', 'worn', 'weatherObj', 'foodstuff', 'NPCName', 'C', 'per_npc']);
  const safeSegRe = /^[A-Za-z0-9_$-]+$/;
  let checkedPassages = 0;
  let checkedEvents = 0;

  for (const preset of domainMod.presets) {
    for (const step of preset.steps || []) {
      if (step.blockId === 'play_scene_passage') {
        const passage = String(step.params?.passage || '').trim();
        assert.ok(passage.length > 0, `${preset.id}: play_scene_passage missing passage`);
        if (passagesSet) {
          assert.equal(passagesSet.has(passage), true, `${preset.id}: passage "${passage}" not found verbatim in DoL 0.5.13.8 source`);
        }
        checkedPassages += 1;
      }
      if (step.blockId === 'trigger_event_entry') {
        const eventId = String(step.params?.eventId || '').trim();
        const entry = catalogById.get(eventId);
        assert.ok(entry, `${preset.id}: eventId "${eventId}" not found verbatim in CE_StoryCatalog.js`);
        const expectedMode = entry.defaultMode === 'sandbox' ? 'sandbox' : 'live';
        assert.equal(
          step.params?.mode || 'live',
          expectedMode,
          `${preset.id}: trigger_event_entry mode must match catalog defaultMode ("${expectedMode}") for ${eventId}`,
        );
        checkedEvents += 1;
      }
      if (step.blockId === 'set_var' || step.blockId === 'adjust_var' || step.blockId === 'array_add_unique') {
        const cleaned = String(step.params?.path || '').replace(/^V\./, '').replace(/^\$/, '');
        const segs = cleaned.split('.');
        assert.ok(segs.every(s => safeSegRe.test(s)), `${preset.id}: unsafe var path "${step.params?.path}"`);
        assert.equal(forbiddenRootOverwrites.has(cleaned), false, `${preset.id}: must not overwrite core root object "${cleaned}"`);
      }
      if (step.blockId === 'set_vars') {
        for (const a of step.params?.assignments || []) {
          const cleaned = String(a.path || '').replace(/^V\./, '').replace(/^\$/, '');
          const segs = cleaned.split('.');
          assert.ok(segs.every(s => safeSegRe.test(s)), `${preset.id}: unsafe var path "${a.path}"`);
          assert.equal(forbiddenRootOverwrites.has(cleaned), false, `${preset.id}: must not overwrite core root object "${cleaned}"`);
        }
      }
    }
  }

  assert.ok(checkedPassages >= 1, 'Expected at least 1 play_scene_passage preset in D12A');
  assert.ok(checkedEvents >= 10, 'Expected verified CE_StoryCatalog festival/blood-moon/skating/passout event presets');
});

test('Every D12A action preset executes cleanly with expected state mutations, Undo for instant actions, and scene-jump confirmation guardrails', () => {
  const catalogApi = loadModule('scripts/CE_StoryCatalog.js');
  const passagesSet = loadDoLPassages();
  const domainMod = loadModule(PRESET_SCRIPT_REL);

  for (const preset of domainMod.presets.filter(p => p.kind === 'action')) {
    const { host, playedPassages, launchedEvents } = createD12AHost(passagesSet, catalogApi);
    const { presetsApi, runtime } = setupYanlingApis(host);
    const beforeVars = structuredClone(host.State.variables);

    if (preset.executionKind === 'scene-jump') {
      // Combat guardrail: scene-jump during combat requires explicit confirmation
      host.State.variables.combat = 1;
      const unconfirmed = presetsApi.executeOrEnablePreset(preset.id, { host, runtime, confirmed: false });
      assert.equal(unconfirmed.needsConfirmation, true, `${preset.id} must require confirmation during combat before scene-jump`);
      host.State.variables.combat = 0;

      const res = presetsApi.executeOrEnablePreset(preset.id, { host, runtime, confirmed: true });
      assert.equal(res.ok, true, `${preset.id} failed: ${res.error || res.summary}`);
      assert.equal(res.executionKind, 'scene-jump');
      assert.equal(res.undoable, false, `${preset.id} scene-jump must not be undoable`);
      assert.ok(
        playedPassages.length > 0 || launchedEvents.length > 0,
        `${preset.id} scene-jump must trigger Engine.play or CEStoryRecipeRunner.launch`,
      );
    } else {
      const res = presetsApi.executeOrEnablePreset(preset.id, { host, runtime });
      assert.equal(res.ok, true, `${preset.id} instant action failed: ${res.error || res.summary}`);
      assert.equal(res.undoable, true, `${preset.id} instant action must support Undo`);
      assert.ok(Array.isArray(res.changes) && res.changes.length > 0, `${preset.id} should report Chinese changes`);

      const undoRes = runtime.undoLastAction(host);
      assert.equal(undoRes.ok, true, `${preset.id} Undo failed: ${undoRes.error}`);
      assert.deepEqual(host.State.variables.timeStamp, beforeVars.timeStamp, `${preset.id} Undo must restore V.timeStamp`);
      assert.deepEqual(host.State.variables.weather, beforeVars.weather, `${preset.id} Undo must restore V.weather`);
      assert.deepEqual(host.State.variables.moonstate, beforeVars.moonstate, `${preset.id} Undo must restore V.moonstate`);
      assert.deepEqual(host.State.variables.halloween, beforeVars.halloween, `${preset.id} Undo must restore V.halloween`);
      assert.deepEqual(host.State.variables.christmas, beforeVars.christmas, `${preset.id} Undo must restore V.christmas`);
      assert.deepEqual(host.State.variables.valentines, beforeVars.valentines, `${preset.id} Undo must restore V.valentines`);
      assert.deepEqual(host.State.variables.player.bodyTemperature, beforeVars.player.bodyTemperature, `${preset.id} Undo must restore bodyTemperature`);
    }
  }
});

test('Key D12A gameplay mechanics verify verbatim against DoL 0.5.13.8 engine semantics (Blood Moon, Festivals, Pumpkin Carving, Lake Ice, Seasons, Fog & Body Temp)', () => {
  const catalogApi = loadModule('scripts/CE_StoryCatalog.js');
  const passagesSet = loadDoLPassages();

  // 1. Blood Moon activate & deactivate against real getter-only Weather.bloodMoon
  {
    const { host } = createD12AHost(passagesSet, catalogApi);
    const { presetsApi, runtime } = setupYanlingApis(host);
    const act = presetsApi.executeOrEnablePreset('yl_d12a_blood_moon_activate', { host, runtime });
    assert.equal(act.ok, true);
    assert.equal(host.Time.isBloodMoon(), true, 'Date/hour must satisfy DoL Time.isBloodMoon()');
    assert.equal(host.Weather.bloodMoon, true, 'Getter-only Weather.bloodMoon must become true immediately');
    assert.equal(host.State.variables.moonstate, 'evening');
    assert.equal(host.State.variables.moonEvent, true);

    const deact = presetsApi.executeOrEnablePreset('yl_d12a_blood_moon_deactivate', { host, runtime });
    assert.equal(deact.ok, true);
    assert.equal(host.Weather.bloodMoon, false, 'Deactivating blood moon must clear Weather.bloodMoon');
    assert.equal(host.State.variables.moonstate, 0);
    assert.equal(host.State.variables.moonEvent, false);
  }

  // 2. Halloween full readiness + 0.5.13 Pumpkin seed & carving mastery
  {
    const { host } = createD12AHost(passagesSet, catalogApi);
    const { presetsApi, runtime } = setupYanlingApis(host);
    const res = presetsApi.executeOrEnablePreset('yl_d12a_halloween_all_ready', { host, runtime });
    assert.equal(res.ok, true);
    assert.equal(host.Time.month, 10);
    assert.equal(host.Time.monthDay, 31);
    assert.equal(host.State.variables.halloween, 1);
    assert.equal(host.State.variables.halloween_robin, 1);
    assert.equal(host.State.variables.halloween_whitney, 1);
    assert.equal(host.State.variables.halloween_kylar, 1);
    assert.equal(host.State.variables.halloween_eden, 1);
    assert.equal(host.State.variables.halloween_lake, 1);
    assert.equal(host.State.variables.halloweenWolves, 1);
    assert.ok(host.State.variables.plants_known.includes('pumpkin'));
    assert.ok(host.State.variables.foodstuff.pumpkin.amount >= 5);
    const carvingScore = host.State.variables.pumpkin_carving + host.State.variables.pumpkin_carving_knowledge.length * 5;
    assert.ok(carvingScore >= 15, 'Pumpkin carving score must reach >=15 for 100% Pumpkin Master win chance');
  }

  // 3. Christmas full readiness (Dec 25 + snow + gifts for orphans/Robin/Eden)
  {
    const { host } = createD12AHost(passagesSet, catalogApi);
    const { presetsApi, runtime } = setupYanlingApis(host);
    const res = presetsApi.executeOrEnablePreset('yl_d12a_christmas_all_ready', { host, runtime });
    assert.equal(res.ok, true);
    assert.equal(host.Time.month, 12);
    assert.equal(host.Time.monthDay, 25);
    assert.equal(host.State.variables.christmas, 1);
    assert.equal(host.State.variables.christmas_gift, 'clothes');
    assert.equal(host.State.variables.christmas_wrap, 1);
    assert.equal(host.State.variables.christmas_gift_robin_wrapped, 1);
    assert.equal(host.State.variables.christmas_gift_eden, 1);
    assert.equal(host.State.variables.edenmeal, 1);
  }

  // 4. Valentine's Day full readiness (Feb 14 + chocolates + Avery & Eden)
  {
    const { host } = createD12AHost(passagesSet, catalogApi);
    const { presetsApi, runtime } = setupYanlingApis(host);
    const res = presetsApi.executeOrEnablePreset('yl_d12a_valentines_all_ready', { host, runtime });
    assert.equal(res.ok, true);
    assert.equal(host.Time.month, 2);
    assert.equal(host.Time.monthDay, 14);
    assert.equal(host.State.variables.valentines, 1);
    assert.equal(host.State.variables.valentines_eden, 1);
    assert.equal(host.State.variables.valentines_eden_bought, 1);
    assert.ok(host.State.variables.foodstuff.valentines_chocolate.amount >= 1);
    assert.equal(host.State.variables.avery_valentines.invite, true);
    assert.equal(host.State.variables.avery_valentines.done, false);
    assert.equal(host.State.variables.avery_valentines.chocolate, false);
  }

  // 5. Frozen lake skating readiness (Weather.isFrozen("lake") === true)
  {
    const { host } = createD12AHost(passagesSet, catalogApi);
    const { presetsApi, runtime } = setupYanlingApis(host);
    const res = presetsApi.executeOrEnablePreset('yl_d12a_lake_frozen_skating_ready', { host, runtime });
    assert.equal(res.ok, true);
    assert.equal(host.Time.season, 'winter');
    assert.equal(host.Weather.isFrozen('lake'), true);
    assert.equal(host.State.variables.laketeenspresent, 1);
  }

  // 6. Body temp comfort reset + fog & weather control
  {
    const { host } = createD12AHost(passagesSet, catalogApi);
    const { presetsApi, runtime } = setupYanlingApis(host);
    host.State.variables.player.bodyTemperature = 33.2;
    const tempRes = presetsApi.executeOrEnablePreset('yl_d12a_body_temp_comfort_reset', { host, runtime });
    assert.equal(tempRes.ok, true);
    assert.equal(host.State.variables.player.bodyTemperature, 37);
    assert.equal(host.State.variables.undertemp, 0);
    assert.equal(host.State.variables.passout, false);
    assert.equal(host.State.variables.upperwet, 0);

    const fogRes = presetsApi.executeOrEnablePreset('yl_d12a_weather_heavy_fog', { host, runtime });
    assert.equal(fogRes.ok, true);
    assert.equal(host.State.variables.weatherObj.fogKeypoints[0].fogGoal, 1);

    const clearRes = presetsApi.executeOrEnablePreset('yl_d12a_weather_clear_and_fog_off', { host, runtime });
    assert.equal(clearRes.ok, true);
    assert.equal(host.State.variables.weather, 'clear');
    assert.equal(host.State.variables.weatherObj.fogKeypoints[0].fogGoal, 0);
    assert.equal(host.State.variables.weatherObj.snow, 0);
  }
});

test('Day-1 fresh-save safety: every D12A action preset executes with 0 uncaught errors on a brand-new save', () => {
  const catalogApi = loadModule('scripts/CE_StoryCatalog.js');
  const passagesSet = loadDoLPassages();
  const domainMod = loadModule(PRESET_SCRIPT_REL);

  for (const preset of domainMod.presets.filter(p => p.kind === 'action')) {
    const { host } = createD12AHost(passagesSet, catalogApi, { freshDay1: true });
    const { presetsApi, runtime } = setupYanlingApis(host);
    const res = presetsApi.executeOrEnablePreset(preset.id, { host, runtime, confirmed: true });
    assert.equal(res.ok, true, `Day-1 fresh save failed for ${preset.id}: ${res.error || res.summary}`);
  }
});

test('Every D12A watcher reads cleanly on both populated host and empty host without throwing', () => {
  const catalogApi = loadModule('scripts/CE_StoryCatalog.js');
  const passagesSet = loadDoLPassages();
  const { host } = createD12AHost(passagesSet, catalogApi);
  const { registry, domainMod } = setupYanlingApis(host);
  const emptyHost = {};

  const watchers = domainMod.presets.filter(p => p.kind === 'watcher');
  assert.ok(watchers.length >= 6, 'Expected rich D12A state watchers');

  for (const w of watchers) {
    const populated = registry.readMetric(w.metric, host);
    assert.equal(populated.ok, true, `Watcher ${w.id} failed on populated host: ${populated.error}`);
    assert.equal(populated.missing, false, `Watcher ${w.id} should not be missing on populated D12A host`);
    assert.ok(typeof populated.display === 'string' && populated.display.length > 0);

    const empty = registry.readMetric(w.metric, emptyHost);
    assert.equal(empty.ok, true, `Watcher ${w.id} must not error on empty host`);
    assert.equal(empty.missing, true, `Watcher ${w.id} must report missing placeholder on empty host`);
  }
});

test('Every D12A guard evaluates, fires when triggered, preserves manual Undo, and pauses during Scene Sandbox', () => {
  const catalogApi = loadModule('scripts/CE_StoryCatalog.js');
  const passagesSet = loadDoLPassages();
  const domainMod = loadModule(PRESET_SCRIPT_REL);

  const guards = domainMod.presets.filter(p => p.kind === 'guard');
  assert.ok(guards.length >= 3, 'Expected hypothermia, hyperthermia, and blood moon auto-guards');

  for (const g of guards) {
    const { host, setSandboxActive } = createD12AHost(passagesSet, catalogApi);
    const { runtime, presetsApi, store } = setupYanlingApis(host);

    const enabledRes = presetsApi.executeOrEnablePreset(g.id, { host, store, runtime });
    assert.equal(enabledRes.ok, true, `Enabling guard preset ${g.id} failed: ${enabledRes.error || enabledRes.summary}`);
    const guardRule = enabledRes.item || presetsApi.toYanlingPayload(g.id);
    assert.equal(runtime.canRegisterGuard(guardRule, host), true, `Guard ${g.id} must pass canRegisterGuard`);

    // Baseline safe state: should NOT fire
    host.State.variables.player.bodyTemperature = 37;
    host.State.variables.moonstate = 0;
    const baselineEval = runtime.evaluateGuard(guardRule, host);
    assert.equal(baselineEval.ok, true);
    assert.equal(baselineEval.matched, false, `Guard ${g.id} must not match on safe baseline state`);

    // Seed manual undo snapshot first to ensure guard firing does NOT clobber manual Undo
    const manualRes = presetsApi.executeOrEnablePreset('yl_d12a_time_advance_15m', { host, runtime });
    assert.equal(manualRes.ok, true);
    assert.equal(runtime.canUndo(), true);

    // Trigger exact condition per guard
    if (g.id === 'yl_d12a_guard_body_temp_hypothermia') {
      host.State.variables.player.bodyTemperature = 33.8;
      host.State.variables.upperwet = 180;
    } else if (g.id === 'yl_d12a_guard_body_temp_hyperthermia') {
      host.State.variables.player.bodyTemperature = 40.2;
      host.State.variables.passout = 'heat';
    } else if (g.id === 'yl_d12a_guard_blood_moon_protection') {
      presetsApi.executeOrEnablePreset('yl_d12a_blood_moon_activate', { host, runtime });
      host.State.variables.stress = 6000;
      host.State.variables.control = 200;
      host.State.variables.player.bodyTemperature = 35.2;
      // Re-seed manual undo
      presetsApi.executeOrEnablePreset('yl_d12a_time_advance_15m', { host, runtime });
    }

    // Verify sandbox auto-pause blocks guard firing
    setSandboxActive(true);
    const pausedRun = runtime.runGuards(guardRule.trigger, { host, rules: [guardRule] });
    assert.equal(pausedRun.skipped, true);
    assert.equal(pausedRun.reason, 'sandbox_paused');

    // Resume and verify guard fires cleanly
    setSandboxActive(false);
    const activeRun = runtime.runGuards(guardRule.trigger, { host, rules: [guardRule] });
    assert.equal(activeRun.ok, true);
    assert.equal(activeRun.fired.length, 1, `Guard ${g.id} should fire when condition is met`);
    assert.equal(activeRun.fired[0].ok, true);
    assert.equal(runtime.canUndo(), true, `Guard ${g.id} must NOT clobber manual Undo buffer`);

    if (g.id === 'yl_d12a_guard_body_temp_hypothermia') {
      assert.equal(host.State.variables.player.bodyTemperature, 37);
      assert.equal(host.State.variables.upperwet, 0);
      assert.equal(host.State.variables.undertemp, 0);
      assert.equal(host.State.variables.passout, false);
    } else if (g.id === 'yl_d12a_guard_body_temp_hyperthermia') {
      assert.equal(host.State.variables.player.bodyTemperature, 37);
      assert.equal(host.State.variables.passout, false);
    } else if (g.id === 'yl_d12a_guard_blood_moon_protection') {
      assert.equal(host.State.variables.stress, 0);
      assert.equal(host.State.variables.control, 1000);
      assert.equal(host.State.variables.player.bodyTemperature, 37);
    }
  }
});

test('Browser script registration works both immediately and via :storyready fallback', () => {
  const scriptSrc = fs.readFileSync(path.join(ROOT, PRESET_SCRIPT_REL), 'utf8');

  // Case 1: Immediate registration when setup.CEYanlingPresets already exists
  {
    const registered = [];
    const fake = createFakeHost({
      setup: {
        CEYanlingPresets: {
          registerDomain(domainId, presets) {
            registered.push({ domainId, count: presets.length });
          },
        },
      },
    });
    vm.runInContext(scriptSrc, fake.context, { filename: PRESET_SCRIPT_REL });
    assert.equal(registered.length, 1);
    assert.equal(registered[0].domainId, 'D12A');
    assert.ok(registered[0].count >= 25);
  }

  // Case 2: Deferred registration via :storyready.CEYanlingPresets_D12A when loaded early
  {
    const registered = [];
    const fake = createFakeHost({ setup: {} });
    vm.runInContext(scriptSrc, fake.context, { filename: PRESET_SCRIPT_REL });
    assert.equal(registered.length, 0);

    fake.setup.CEYanlingPresets = {
      registerDomain(domainId, presets) {
        registered.push({ domainId, count: presets.length });
      },
    };
    fake.trigger(':storyready');
    assert.equal(registered.length, 1);
    assert.equal(registered[0].domainId, 'D12A');
    assert.ok(registered[0].count >= 25);
  }
});
