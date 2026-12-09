'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const { createFakeHost, createStorage, readJson } = require('./helpers/fake_host');

const ROOT = path.resolve(__dirname, '..');
const DOL_GAME_DIR = '/Users/chen/.gemini/antigravity/brain/19826756-1b7e-439b-bf38-1ad9564b5360/scratch/dol-0.5.13.8/game';
const LEDGER_REL = 'data/yanling/0.5.13.8/audit-5source-ledger.json';
const DOMAIN_JSON_REL = 'data/yanling/0.5.13.8/domains/D12B.json';
const PRESET_SCRIPT_REL = 'scripts/CE_YanlingPresets_D12B.js';

const ALL_32_NAMED_NPCS = Object.freeze([
  'Avery',
  'Bailey',
  'Briar',
  'Charlie',
  'Darryl',
  'Doren',
  'Eden',
  'Gwylan',
  'Harper',
  'Jordan',
  'Kylar',
  'Landry',
  'Leighton',
  'Mason',
  'Morgan',
  'River',
  'Robin',
  'Sam',
  'Sirris',
  'Whitney',
  'Winter',
  'Black Wolf',
  'Niki',
  'Quinn',
  'Remy',
  'Alex',
  'Great Hawk',
  'Wren',
  'Sydney',
  'Ivory Wraith',
  'Zephyr',
  'Night Monster',
]);

const ALL_8_PERSISTENT_NPCS = Object.freeze([
  'anxious_guard',
  'hacker',
  'manager',
  'methodical_guard',
  'relaxed_guard',
  'scarred_inmate',
  'tattooed_inmate',
  'veteran_guard',
]);

const FOODSTUFF_KEYS = Object.freeze([
  'hamburger',
  'bread',
  'sticky_toffee_pudding',
  'lemonade',
  'pizza',
  'chicken_vindaloo',
  'flapjack',
  'belgian_bun',
  'chilli_con_carne',
  'apple_crumble',
  'bakewell_tart',
  'steak',
  'souffle',
  'linguine',
  'full_english_breakfast',
  'plum_pudding',
  'valentines_chocolate',
]);

function loadFresh(relPath) {
  const fullPath = path.join(ROOT, relPath);
  delete require.cache[fullPath];
  return require(fullPath);
}

function collectAllDolPassages(dir) {
  const passages = new Set();
  const stack = [dir];
  while (stack.length > 0) {
    const cur = stack.pop();
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.name.endsWith('.twee')) {
        const text = fs.readFileSync(full, 'utf8');
        for (const line of text.split(/\r?\n/)) {
          if (line.startsWith(':: ')) {
            const rawHeader = line.slice(3).trim();
            const title = rawHeader.replace(/\s*\[[^\]]*\]\s*$/, '').trim();
            if (title) passages.add(title);
          }
        }
      }
    }
  }
  return passages;
}

function makeAllNamedNpcState() {
  const npcList = ALL_32_NAMED_NPCS.map(name => ({
    nam: name,
    description: name,
    init: 0,
    love: 0,
    lust: 0,
    dom: 0,
    rage: 0,
    trust: 0,
    jealousy: 0,
    trauma: 0,
    purity: name === 'Sydney' ? 100 : 0,
    corruption: 0,
    state: name === 'Kylar' ? 0 : 'active',
    chastity: { penis: '', vagina: '', anus: '' },
    virginity: { vaginal: true, penile: true, anal: true, oral: true, kiss: true, handholding: true },
  }));
  const cNpc = {};
  for (const npc of npcList) {
    // Intentionally separate clone to verify set_npc_flags syncs BOTH V.NPCName and C.npc
    cNpc[npc.nam] = Object.assign({}, npc);
  }
  return { npcList, cNpc };
}

function makeBaseFoodstuff() {
  const out = {};
  for (const key of FOODSTUFF_KEYS) {
    out[key] = { amount: 0 };
  }
  return out;
}

function buildDay1FreshSaveHost(options = {}) {
  const catalog = loadFresh('scripts/CE_StoryCatalog.js');
  const Schema = loadFresh('scripts/CE_YanlingSchema.js');
  const Registry = loadFresh('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadFresh('scripts/CE_YanlingRuntime.js');
  const StoreMod = loadFresh('scripts/CE_YanlingStore.js');
  const Presets = loadFresh('scripts/CE_YanlingPresets.js');

  const playedPassages = [];
  const launchedRecipes = [];
  const { npcList, cNpc } = makeAllNamedNpcState();

  const V = Object.assign({
    passage: 'Bedroom',
    location: 'home',
    outside: 0,
    inwater: 0,
    combat: 0,
    enemyno: 0,
    pain: 0,
    stress: 0,
    stressmax: 10000,
    trauma: 0,
    traumamax: 5000,
    tiredness: 0,
    arousal: 0,
    arousalmax: 10000,
    control: 1000,
    controlmax: 1000,
    purity: 1000,
    awareness: 0,
    awarelevel: 0,
    deviancy: 0,
    promiscuity: 0,
    exhibitionism: 0,
    money: 5000,
    rentMoney: 10000,
    rentTime: 7,
    timeStamp: Math.floor(Date.UTC(2022, 8, 4, 8, 0, 0) / 1000),
    weather: 'clear',
    moonstate: 0,
    NPCName: npcList,
    NPCNameList: ALL_32_NAMED_NPCS.slice(),
    per_npc: {},
    loveInterest: { primary: 'None', secondary: 'None', tertiary: 'None' },
    attitudesControl: {
      unlockLoveInterest1: false,
      unlockLoveInterest2: false,
      unlockLoveInterest3: false,
    },
    dateCount: { Total: 0, Robin: 0, Whitney: 0, Kylar: 0, Eden: 0, Avery: 0, Alex: 0, Sydney: 0 },
    robin: { timer: { hurt: 0, customer: 0 }, hurtReason: 'nothing', moneyModifier: 0 },
    robinmissing: 0,
    robinmoney: 300,
    kylar: { raped: 0, riddle: 0, timer: { halls: 0, street: 0, home: 0, love: 0 }, fameStage: 0 },
    kylarSeen: [],
    whitney_home_timer: 0,
    whitneypantiescheck: 0,
    wolfpacktrust: 0,
    wolfpackfear: 0,
    bird: {},
    wraith: { state: '', init: 0 },
    pub_hack_job: 0,
    baileydefeated: 0,
    baileydefeatedlewd: 0,
    baileydefeatedchain: 0,
    harper_appointments: { dog: 0, exam: 0, hypnosis: 0 },
    docks: { status: 0, hired: false, askedForWork: false, wage: 1200, fakeID: 'not considered' },
    foodstuff: makeBaseFoodstuff(),
    daily: { sydney: {}, gwylan: {}, avery: {}, eden: {}, robin: {}, kylar: {}, fishing: { fishingPier: { whitney: {} } } },
    weekly: {},
    settings: { hypnosisEnabled: false },
    hypnosis: 0,
    hypnosis_traits: {},
    wardrobes: {
      wardrobe: { unlocked: true, shopSend: true, transfer: true, name: 'Orphanage' },
      alexFarm: { unlocked: false, shopSend: false, transfer: false, name: "Alex's Farm" },
      avery_mansion: { unlocked: false, shopSend: false, transfer: false, name: 'Mansion Wardrobe' },
    },
    worn: {
      genitals: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, integrity_max: 0 },
      upper: { name: 'school shirt', variable: 'schoolshirt', type: ['school'], integrity: 100, integrity_max: 100 },
      lower: { name: 'school shorts', variable: 'schoolshorts', type: ['school'], integrity: 100, integrity_max: 100 },
      neck: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, integrity_max: 0 },
    },
    player: {
      virginity: {
        vaginal: false,
        penile: false,
        anal: false,
        oral: false,
        kiss: false,
        handholding: false,
        temple: false,
      },
      inventory: { sextoys: { lube: [] } },
    },
  }, options.V || {});

  const host = createFakeHost({
    V,
    passage: V.passage,
    Time: {
      hour: 8,
      minute: 0,
      days: 1,
      month: 9,
      monthDay: 4,
      weekDay: 1,
      weekDayName: 'Sunday',
      season: 'autumn',
      dayState: 'day',
      set(ts) {
        host.State.variables.timeStamp = ts;
      },
      setTime(h, m) {
        this.hour = h;
        this.minute = m;
        const dayStart = Math.floor(host.State.variables.timeStamp / 86400) * 86400;
        host.State.variables.timeStamp = dayStart + h * 3600 + m * 60;
      },
    },
    Weather: {
      name: 'clear',
      temperature: 18,
      bloodMoon: false,
      set(name) {
        this.name = name;
        host.State.variables.weather = name;
      },
    },
  });

  host.C = { npc: cNpc };
  host.setup.NPCNameList = ALL_32_NAMED_NPCS.slice();
  host.Story = {
    has(passage) {
      return typeof passage === 'string' && passage.trim().length > 0;
    },
  };
  host.Engine = {
    play(passage) {
      playedPassages.push(passage);
      host.State.variables.passage = passage;
    },
  };
  host.setup.CEStoryCatalog = catalog;
  host.setup.CEStoryRecipeRunner = {
    launch(recipe, launchOpts = {}) {
      launchedRecipes.push({
        eventId: recipe.eventId,
        mode: launchOpts.mode || 'live',
        recipe,
      });
      const targetPassage = recipe?.trigger?.passage || recipe?.trigger?.poolPassage || recipe?.trigger?.pool || recipe?.eventId;
      if (targetPassage) {
        host.State.variables.passage = targetPassage;
      }
      return {
        ok: true,
        mode: launchOpts.mode || 'live',
        targetPassage,
      };
    },
  };
  host.setup.CEStorySandbox = {
    _active: Boolean(options.sandboxActive),
    isActive() {
      return this._active;
    },
  };
  host.setup.CEYanlingSchema = Schema;
  host.setup.CEYanlingRegistry = Registry;
  const runtime = RuntimeMod.createRuntime({ host, schema: Schema, registry: Registry });
  const storage = createStorage();
  const store = StoreMod.createStore({ storage, schema: Schema, registry: Registry });
  host.setup.CEYanlingRuntime = runtime;
  host.setup.CEYanlingStore = store;
  host.setup.CEYanlingPresets = Presets;

  return {
    host,
    Schema,
    Registry,
    RuntimeMod,
    runtime,
    store,
    Presets,
    catalog,
    playedPassages,
    launchedRecipes,
  };
}

function buildPopulatedD12BHost(options = {}) {
  const env = buildDay1FreshSaveHost({
    sandboxActive: options.sandboxActive,
    V: Object.assign({
      kylar_altar_library: 45,
      kylar_altar_research: ['library'],
      managerLove: 42,
      pubfame: { status: 'ready', tasksDone: ['robin', 'gwylan'], seen: ['intro'] },
      prison: {
        guards: 50,
        inmates: 40,
        hope: 30,
        reb: 10,
        anxious: 55,
        methodical: 45,
        relaxed: 60,
        veteran: 35,
        scarred: 50,
        tattooed: 40,
        scarred_level: 1,
        tattooed_level: 1,
        attention: 10,
        attention_level: 0,
        active_punishments: [],
        punishments: ['free use', 'nude', 'blindfold'],
      },
      gwylan: {
        progress: 20,
        stage: 2,
        sea: 5,
        wary: 2,
        robin: 3,
        purged: 1,
        timer: {},
        request: {},
        requestCount: 3,
        requestDone: false,
      },
      gwylanSeen: ['talk_intro', 'yearning'],
      gwylanTalked: ['shop'],
    }, options.V || {}),
  });

  // Populate representative NPC stats for watcher/guard testing
  const setNpc = (name, props) => {
    const idx = env.host.State.variables.NPCNameList.indexOf(name);
    Object.assign(env.host.State.variables.NPCName[idx], props);
    Object.assign(env.host.C.npc[name], props);
  };
  setNpc('Kylar', { love: 40, rage: 82, state: 'active' });
  setNpc('Avery', { love: 35, rage: 68, dom: 30, state: 'active' });
  setNpc('Robin', { love: 70, dom: 40, trauma: 35, state: 'active' });
  setNpc('Sydney', { love: 65, purity: 80, corruption: 0, state: 'active' });
  setNpc('Whitney', { love: 12, dom: 14, state: 'active' });
  setNpc('Eden', { love: 60, dom: 40, state: 'active' });
  setNpc('Gwylan', { dom: 55, lust: 30, state: 'active' });
  return env;
}

function assertDay1SaveInvariants(V, presetId) {
  assert.equal(typeof V.worn, 'object', `${presetId}: V.worn must remain an object`);
  assert.equal(typeof V.worn.genitals, 'object', `${presetId}: V.worn.genitals must remain an object`);
  assert.equal(typeof V.player, 'object', `${presetId}: V.player must remain an object`);
  assert.ok(Array.isArray(V.NPCName) && V.NPCName.length === 32, `${presetId}: V.NPCName must keep all 32 entries`);

  // NEVER create broken partial objects in V.per_npc on a Day-1 save (would break <<loadNPC>>)
  assert.deepEqual(
    Object.keys(V.per_npc || {}),
    [],
    `${presetId}: must not write partial ungenerated objects into V.per_npc on Day-1 fresh save`,
  );

  // If V.avery_mansion is created, every required time.js & journal.twee subfield must exist
  if (V.avery_mansion) {
    assert.equal(typeof V.avery_mansion, 'object', `${presetId}: V.avery_mansion must be an object`);
    assert.equal(typeof V.avery_mansion.rage, 'object', `${presetId}: V.avery_mansion.rage missing`);
    assert.equal(typeof V.avery_mansion.rage.dinner_missed, 'number', `${presetId}: V.avery_mansion.rage.dinner_missed missing`);
    assert.ok(Array.isArray(V.avery_mansion.jobs), `${presetId}: V.avery_mansion.jobs must be an array`);
    assert.equal(typeof V.avery_mansion.fox, 'object', `${presetId}: V.avery_mansion.fox missing`);
    assert.equal(typeof V.avery_mansion.food, 'string', `${presetId}: V.avery_mansion.food must be a string`);
    assert.ok(
      Object.prototype.hasOwnProperty.call(V.foodstuff, V.avery_mansion.food),
      `${presetId}: V.avery_mansion.food "${V.avery_mansion.food}" must exist in V.foodstuff`,
    );
    assert.equal(typeof V.avery_mansion.party_state, 'string', `${presetId}: V.avery_mansion.party_state missing`);
    assert.equal(typeof V.avery_mansion.guest, 'string', `${presetId}: V.avery_mansion.guest missing`);
    assert.ok(Array.isArray(V.avery_mansion.recipe), `${presetId}: V.avery_mansion.recipe must be an array`);
    assert.ok(Array.isArray(V.avery_mansion.kitchen_stock?.normal), `${presetId}: V.avery_mansion.kitchen_stock.normal must be an array`);
  }

  // If V.gwylan is created, request/timer objects & Seen/Talked arrays must exist
  if (V.gwylan) {
    assert.equal(typeof V.gwylan.request, 'object', `${presetId}: V.gwylan.request missing`);
    assert.equal(typeof V.gwylan.timer, 'object', `${presetId}: V.gwylan.timer missing`);
    assert.ok(Array.isArray(V.gwylanSeen), `${presetId}: V.gwylanSeen must be an array`);
    assert.ok(Array.isArray(V.gwylanTalked), `${presetId}: V.gwylanTalked must be an array`);
  }

  // If V.farm is created (or farm_stage >= 2), milking.catchChance & beasts must exist for time.js & cheats.twee
  if (V.farm || (typeof V.farm_stage === 'number' && V.farm_stage >= 2)) {
    assert.equal(typeof V.farm, 'object', `${presetId}: V.farm must exist when farm_stage >= 2`);
    assert.equal(typeof V.farm.milking?.catchChance, 'number', `${presetId}: V.farm.milking.catchChance missing`);
    for (const beast of ['horses', 'pigs', 'cattle', 'dogs']) {
      assert.equal(typeof V.farm.beasts?.[beast], 'number', `${presetId}: V.farm.beasts.${beast} missing`);
    }
  }

  // If V.bird.clean is set, V.bird.upgrades.shelter must be numeric and firepit must not be truthy without Cooker
  if (V.bird && typeof V.bird.clean === 'number' && V.bird.clean >= 1) {
    assert.equal(typeof V.bird.upgrades?.shelter, 'number', `${presetId}: V.bird.upgrades.shelter missing when V.bird.clean >= 1`);
    assert.ok(!V.bird.upgrades?.firepit, `${presetId}: V.bird.upgrades.firepit must stay falsy without Cooker instance`);
  }

  // If V.prison is created, all 6 persistent prison NPC keys & active_punishments array must exist
  if (V.prison) {
    for (const key of ['anxious', 'methodical', 'relaxed', 'veteran', 'scarred', 'tattooed']) {
      assert.equal(typeof V.prison[key], 'number', `${presetId}: V.prison.${key} missing`);
    }
    assert.ok(Array.isArray(V.prison.active_punishments), `${presetId}: V.prison.active_punishments must be an array`);
  }
}

test('D12B Slice 1: UMD export, browser registration, boot.json order, and 5-source static auditor 100% pass', () => {
  assert.ok(fs.existsSync(path.join(ROOT, PRESET_SCRIPT_REL)), `${PRESET_SCRIPT_REL} must exist`);
  assert.ok(fs.existsSync(path.join(ROOT, DOMAIN_JSON_REL)), `${DOMAIN_JSON_REL} must exist`);

  const mod = loadFresh(PRESET_SCRIPT_REL);
  assert.equal(mod.domainId, 'D12B');
  assert.ok(Array.isArray(mod.presets) && mod.presets.length >= 35, 'D12B should export comprehensive deep gameplay presets');

  const seenIds = new Set();
  const kinds = new Set();
  for (const preset of mod.presets) {
    assert.match(preset.id, /^yl_d12b_[a-z0-9_]+$/, `preset "${preset.id}" must use yl_d12b_ prefix`);
    assert.ok(!seenIds.has(preset.id), `duplicate preset ID "${preset.id}"`);
    seenIds.add(preset.id);
    assert.equal(preset.domainId, 'D12B', `preset "${preset.id}" must declare domainId="D12B"`);
    kinds.add(preset.kind);
  }
  assert.ok(kinds.has('action'), 'D12B must include action presets');
  assert.ok(kinds.has('watcher'), 'D12B must include watcher presets');
  assert.ok(kinds.has('guard'), 'D12B must include guard presets');

  // Verify browser immediate & :storyready registration in isolated VM
  const scriptSrc = fs.readFileSync(path.join(ROOT, PRESET_SCRIPT_REL), 'utf8');
  const registered = [];
  let storyReadyHandler = null;
  const fakeWin = {
    setup: {},
    document: {},
    jQuery() {
      return {
        off() {
          return this;
        },
        on(ev, fn) {
          if (ev.startsWith(':storyready')) storyReadyHandler = fn;
          return this;
        },
      };
    },
  };
  fakeWin.window = fakeWin;
  vm.runInNewContext(scriptSrc, fakeWin);
  assert.equal(typeof storyReadyHandler, 'function', 'must attach :storyready fallback when CEYanlingPresets not mounted yet');
  fakeWin.setup.CEYanlingPresets = {
    registerDomain(domId, list) {
      registered.push({ domId, count: list.length });
    },
  };
  storyReadyHandler();
  assert.equal(registered.length, 1);
  assert.equal(registered[0].domId, 'D12B');
  assert.equal(registered[0].count, mod.presets.length);

  // Verify boot.json order: after CE_YanlingPresets.js, alphabetical, before CE_YanlingUI.js
  const boot = readJson('boot.json');
  const idxPresets = boot.scriptFileList.indexOf('scripts/CE_YanlingPresets.js');
  const idxD12B = boot.scriptFileList.indexOf(PRESET_SCRIPT_REL);
  const idxUI = boot.scriptFileList.indexOf('scripts/CE_YanlingUI.js');
  assert.ok(idxPresets >= 0 && idxD12B > idxPresets && idxUI > idxD12B, 'boot.json must load CE_YanlingPresets_D12B.js after CE_YanlingPresets.js and before CE_YanlingUI.js');

  const domainEntries = boot.scriptFileList.slice(idxPresets + 1, idxUI);
  const sortedEntries = domainEntries.slice().sort((a, b) => a.localeCompare(b, 'en'));
  assert.deepEqual(domainEntries, sortedEntries, 'domain preset files in boot.json must remain in alphabetical order');

  // Verify 5-source static auditor passes 100% for D12B (both API and CLI)
  const auditor = loadFresh('tools/audit_yanling_5source.js');
  const ledger = readJson(LEDGER_REL);
  const auditRes = auditor.auditDomain(ledger, 'D12B', { enforceOfficialCounts: true });
  assert.equal(auditRes.ok, true, `auditDomain("D12B") failed:\n${auditRes.errors.join('\n')}`);
  assert.equal(auditRes.ownedAssetCount, 192, 'D12B owns all 192 mapped ledger assets');
  assert.equal(auditRes.uncoveredAssetIds.length, 0);
  assert.equal(auditRes.danglingPresetIds.length, 0);

  const cliOut = execFileSync(process.execPath, [path.join(ROOT, 'tools/audit_yanling_5source.js'), '--domain', 'D12B'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.match(cliOut, /PASS \[domain D12B\]/);
});

test('D12B Slice 2: every preset validates via CEYanlingSchema, registers, summarizes in Chinese, and clones to custom Yanling', () => {
  const { Schema, Registry, store, Presets } = buildPopulatedD12BHost();
  const mod = loadFresh(PRESET_SCRIPT_REL);

  Presets.resetToStarters();
  const regRes = Presets.registerDomain('D12B', mod.presets, { registry: Registry });
  assert.equal(regRes.ok, true, `registerDomain("D12B") rejected: ${JSON.stringify(regRes.rejected)} dupes: ${JSON.stringify(regRes.skippedDuplicates)}`);
  assert.equal(regRes.registeredCount, mod.presets.length);

  for (const preset of mod.presets) {
    assert.ok(typeof preset.title === 'string' && preset.title.trim().length >= 4, `${preset.id} needs descriptive Chinese title`);
    assert.ok(typeof preset.description === 'string' && preset.description.trim().length >= 10, `${preset.id} needs descriptive Chinese description`);
    assert.ok(Array.isArray(preset.tags) && preset.tags.length >= 2, `${preset.id} needs searchable Chinese tags`);

    const payload = Presets.toYanlingPayload(preset);
    assert.ok(payload, `toYanlingPayload failed for ${preset.id}`);
    const check = Schema.validateYanling(payload, Registry);
    assert.equal(check.ok, true, `Schema validation failed for ${preset.id}: ${check.errors.join('; ')}`);

    const summary = Schema.summarizeYanling(check.item, Registry);
    assert.ok(typeof summary === 'string' && summary.trim().length > 0, `Empty summary for ${preset.id}`);

    const cloned = Presets.cloneToCustomYanling(preset.id, { store });
    assert.equal(cloned.ok, true, `cloneToCustomYanling failed for ${preset.id}: ${JSON.stringify(cloned.errors)}`);
    assert.equal(cloned.item.sourcePresetId, preset.id);
    if (preset.kind === 'action') {
      assert.ok(Array.isArray(cloned.item.steps) && cloned.item.steps.length >= 1);
    } else if (preset.kind === 'watcher') {
      assert.ok(cloned.item.metric && cloned.item.metric.metricId);
    } else if (preset.kind === 'guard') {
      assert.ok(Array.isArray(cloned.item.conditions) && cloned.item.conditions.length >= 1);
      assert.ok(Array.isArray(cloned.item.steps) && cloned.item.steps.length >= 1);
    }
  }
});

test('D12B Slice 3: every passage & eventId exists verbatim in DoL 0.5.13.8 & CE_StoryCatalog (matching defaultMode) and all 40 NPCs are covered', () => {
  assert.ok(fs.existsSync(DOL_GAME_DIR), `DoL 0.5.13.8 source tree must exist at ${DOL_GAME_DIR}`);
  const dolPassages = collectAllDolPassages(DOL_GAME_DIR);
  const catalog = loadFresh('scripts/CE_StoryCatalog.js');
  const recipeSchema = loadFresh('scripts/CE_StoryRecipeSchema.js');
  const catalogById = new Map(catalog.EVENTS.map(e => [e.eventId, e]));
  const mod = loadFresh(PRESET_SCRIPT_REL);

  const coveredNamedNpcs = new Set();
  const coveredPersistentNpcs = new Set();

  for (const preset of mod.presets) {
    const steps = Array.isArray(preset.steps) ? preset.steps : [];
    for (const step of steps) {
      if (step.blockId === 'play_scene_passage') {
        const passage = step.params?.passage || step.params?.poolPin?.passage;
        assert.ok(passage, `${preset.id}: play_scene_passage must specify passage`);
        assert.ok(dolPassages.has(passage), `${preset.id}: passage "${passage}" not found verbatim in DoL 0.5.13.8`);
      } else if (step.blockId === 'trigger_event_entry') {
        const eventId = step.params?.eventId;
        assert.ok(eventId, `${preset.id}: trigger_event_entry must specify eventId`);
        const entry = catalogById.get(eventId);
        assert.ok(entry, `${preset.id}: eventId "${eventId}" not found verbatim in CE_StoryCatalog.js`);
        assert.equal(
          step.params?.mode || 'live',
          entry.defaultMode,
          `${preset.id}: trigger_event_entry mode "${step.params?.mode}" must match catalog defaultMode "${entry.defaultMode}" for "${eventId}"`,
        );
        const norm = recipeSchema.normalizeRecipe(entry);
        const val = recipeSchema.validateRecipe(norm);
        assert.equal(val.valid, true, `${preset.id}: catalog recipe "${eventId}" invalid: ${val.errors.join('; ')}`);
      } else if (step.blockId === 'set_npc_flags' || step.blockId === 'npc_adjust_stat') {
        const npcName = step.params?.npc;
        if (ALL_32_NAMED_NPCS.includes(npcName)) coveredNamedNpcs.add(npcName);
        if (ALL_8_PERSISTENT_NPCS.includes(npcName)) coveredPersistentNpcs.add(npcName);
      } else if (step.blockId === 'set_vars' || step.blockId === 'set_var') {
        const paths = step.blockId === 'set_vars'
          ? (step.params?.assignments || []).map(a => String(a.path || ''))
          : [String(step.params?.path || '')];
        for (const p of paths) {
          if (p === 'V.prison.anxious') coveredPersistentNpcs.add('anxious_guard');
          if (p === 'V.prison.methodical') coveredPersistentNpcs.add('methodical_guard');
          if (p === 'V.prison.relaxed') coveredPersistentNpcs.add('relaxed_guard');
          if (p === 'V.prison.veteran') coveredPersistentNpcs.add('veteran_guard');
          if (p === 'V.prison.scarred') coveredPersistentNpcs.add('scarred_inmate');
          if (p === 'V.prison.tattooed') coveredPersistentNpcs.add('tattooed_inmate');
          if (p === 'V.managerLove') coveredPersistentNpcs.add('manager');
          if (p.startsWith('V.pubfame.') || p === 'V.pub_hack_job') coveredPersistentNpcs.add('hacker');
        }
      }
    }

    if (preset.kind === 'watcher' && preset.metric?.metricId === 'npc_stat') {
      const npcName = preset.metric.params?.npc;
      if (ALL_32_NAMED_NPCS.includes(npcName)) coveredNamedNpcs.add(npcName);
      if (ALL_8_PERSISTENT_NPCS.includes(npcName)) coveredPersistentNpcs.add(npcName);
    }
  }

  for (const name of ALL_32_NAMED_NPCS) {
    assert.ok(coveredNamedNpcs.has(name), `Missing executable preset coverage for Named NPC "${name}"`);
  }
  for (const perKey of ALL_8_PERSISTENT_NPCS) {
    assert.ok(coveredPersistentNpcs.has(perKey), `Missing executable preset coverage for Persistent NPC "${perKey}"`);
  }
  assert.equal(coveredNamedNpcs.size, 32, 'All 32 Named NPCs must be covered by executable presets');
  assert.equal(coveredPersistentNpcs.size, 8, 'All 8 Persistent NPCs must be covered by executable presets');
});

test('D12B Slice 4: every action preset executes cleanly on Day-1 fresh save AND populated host, with full Undo & scene-jump guardrails', () => {
  const mod = loadFresh(PRESET_SCRIPT_REL);
  const actionPresets = mod.presets.filter(p => p.kind === 'action');
  assert.ok(actionPresets.length >= 25);

  for (const preset of actionPresets) {
    // 1. Test on Day-1 fresh save
    const freshEnv = buildDay1FreshSaveHost();
    const { host, runtime, Presets, playedPassages, launchedRecipes } = freshEnv;
    const beforeV = JSON.stringify(host.State.variables);
    const beforeC = JSON.stringify(host.C.npc);
    const payload = Presets.toYanlingPayload(preset);
    payload.id = preset.id;

    if (preset.executionKind === 'instant') {
      const res = runtime.executeAction(payload, { host });
      assert.equal(res.ok, true, `Day-1 instant action "${preset.id}" failed: ${res.error}`);
      assert.equal(res.executionKind, 'instant');
      assert.equal(res.undoable, true, `Instant action "${preset.id}" must be undoable`);

      // Verify Day-1 invariants & V.NPCName <-> C.npc sync
      assertDay1SaveInvariants(host.State.variables, preset.id);
      for (const npc of host.State.variables.NPCName) {
        const mirror = host.C.npc[npc.nam];
        assert.equal(mirror.love, npc.love, `${preset.id}: C.npc.${npc.nam}.love out of sync with V.NPCName`);
        assert.equal(mirror.rage, npc.rage, `${preset.id}: C.npc.${npc.nam}.rage out of sync with V.NPCName`);
        assert.equal(mirror.state, npc.state, `${preset.id}: C.npc.${npc.nam}.state out of sync with V.NPCName`);
      }

      // Full Undo must restore exact Day-1 V & C.npc snapshot
      const undoRes = runtime.undoLastAction(host);
      assert.equal(undoRes.ok, true, `Day-1 Undo failed for "${preset.id}": ${undoRes.error}`);
      assert.equal(JSON.stringify(host.State.variables), beforeV, `Day-1 Undo did not restore V for "${preset.id}"`);
      assert.equal(JSON.stringify(host.C.npc), beforeC, `Day-1 Undo did not restore C.npc for "${preset.id}"`);
    } else {
      assert.equal(preset.executionKind, 'scene-jump');

      // Guardrail must require confirmation during combat
      host.State.variables.combat = 1;
      const blocked = runtime.executeAction(payload, { host, confirmed: false });
      assert.equal(blocked.ok, false, `Scene-jump "${preset.id}" must require confirmation in combat`);
      assert.equal(blocked.needsConfirmation, true);
      assert.equal(playedPassages.length, 0);
      assert.equal(launchedRecipes.length, 0);

      // Confirmed execution outside combat must reach scene/catalog cleanly
      host.State.variables.combat = 0;
      const res = runtime.executeAction(payload, { host, confirmed: true });
      assert.equal(res.ok, true, `Scene-jump "${preset.id}" failed: ${res.error}`);
      assert.equal(res.executionKind, 'scene-jump');
      assert.equal(res.undoable, false);
      assert.ok(
        playedPassages.length > 0 || launchedRecipes.length > 0,
        `Scene-jump "${preset.id}" did not invoke Engine.play or CEStoryRecipeRunner.launch`,
      );
      assertDay1SaveInvariants(host.State.variables, preset.id);
    }
  }
});

test('D12B Slice 5: every watcher reads safely on populated & empty hosts, and every guard fires, throttles, pauses in sandbox, and preserves Undo', () => {
  const mod = loadFresh(PRESET_SCRIPT_REL);
  const watchers = mod.presets.filter(p => p.kind === 'watcher');
  const guards = mod.presets.filter(p => p.kind === 'guard');
  assert.ok(watchers.length >= 6, 'D12B must include rich watcher presets');
  assert.ok(guards.length >= 4, 'D12B must include rich guard presets');

  // Watchers: populated host returns real values; empty host never throws
  const populated = buildPopulatedD12BHost();
  const emptyHost = createFakeHost({ V: {} });
  for (const watcher of watchers) {
    const popRead = populated.Registry.readMetric(watcher.metric, populated.host);
    assert.equal(popRead.ok, true, `Watcher "${watcher.id}" failed on populated host: ${popRead.error}`);
    assert.equal(popRead.missing, false, `Watcher "${watcher.id}" unexpectedly missing on populated host`);
    assert.ok(typeof popRead.display === 'string' && popRead.display.length > 0);

    const emptyRead = populated.Registry.readMetric(watcher.metric, emptyHost);
    assert.equal(emptyRead.ok, true, `Watcher "${watcher.id}" threw/errored on empty host: ${emptyRead.error}`);
    assert.equal(emptyRead.missing, true, `Watcher "${watcher.id}" should gracefully report missing on empty host`);
    assert.equal(emptyRead.display, '—');
  }

  // Guards: validate, evaluate, fire once per passage, pause in sandbox, and do not clobber manual Undo
  for (const guard of guards) {
    const env = buildPopulatedD12BHost();
    const { host, Schema, Registry, runtime, Presets } = env;
    const payload = Presets.toYanlingPayload(guard);
    payload.id = guard.id;

    assert.equal(Schema.canUseInAutoGuard(payload, Registry), true, `Guard "${guard.id}" must pass canUseInAutoGuard`);

    // Create a manual Undo snapshot first and ensure guard firing does NOT clobber it
    const manualRes = runtime.executeAction(
      {
        id: 'manual_test_money',
        name: '测试手动动作',
        kind: 'action',
        steps: [{ blockId: 'economy_money', params: { mode: 'set', pounds: 777 } }],
      },
      { host },
    );
    assert.equal(manualRes.ok, true);
    assert.equal(runtime.canUndo(), true);

    // Pause in sandbox
    host.setup.CEStorySandbox._active = true;
    const pausedRes = runtime.runGuards(payload.trigger, { host, rules: [payload] });
    assert.equal(pausedRes.skipped, true, `Guard "${guard.id}" must pause during Scene Sandbox`);
    assert.equal(pausedRes.reason, 'sandbox_paused');
    assert.equal(pausedRes.fired.length, 0);

    // Unpause & evaluate
    host.setup.CEStorySandbox._active = false;
    const evalBefore = runtime.evaluateGuard(payload, host);
    assert.equal(evalBefore.matched, true, `Guard "${guard.id}" should match populated trigger state`);

    const firedRes = runtime.runGuards(payload.trigger, { host, rules: [payload] });
    assert.equal(firedRes.ok, true);
    assert.equal(firedRes.fired.length, 1, `Guard "${guard.id}" should fire cleanly when matched`);

    // Re-running on same passage must throttle (anti-loop) for passage-triggered guards
    if (payload.trigger === 'passage') {
      const repeatRes = runtime.runGuards(payload.trigger, { host, rules: [payload] });
      assert.equal(repeatRes.fired.length, 0, `Guard "${guard.id}" must fire at most once per passage`);
    }

    // Manual Undo buffer must remain intact
    assert.equal(runtime.canUndo(), true, `Guard "${guard.id}" must not clobber manual Undo buffer`);
    const undoManual = runtime.undoLastAction(host);
    assert.equal(undoManual.ok, true);
    assert.equal(host.State.variables.money, 5000);
  }
});

test('D12B Slice 6: key domain behaviors verify DoL 0.5.13.8 questlines, all 10 LIs, banishment recovery, and persistent NPCs', () => {
  const mod = loadFresh(PRESET_SCRIPT_REL);
  const byId = new Map(mod.presets.map(p => [p.id, p]));

  // 1. Unlock all 10 LIs satisfies DoL 0.5.13.8 isPossibleLoveInterest rules for all 10 LIs
  {
    const { host, runtime, Presets } = buildDay1FreshSaveHost();
    const res = runtime.executeAction(Presets.toYanlingPayload(byId.get('yl_d12b_unlock_all_10_love_interests')), { host });
    assert.equal(res.ok, true);
    const V = host.State.variables;
    assert.equal(V.awarelevel, 3);
    assert.equal(V.loveInterest.primary, 'Robin');
    assert.equal(V.loveInterest.secondary, 'Sydney');
    assert.equal(V.loveInterest.tertiary, 'Kylar');
    assert.equal(V.robinromance, 1);
    assert.equal(V.whitneyromance, 1);
    assert.equal(V.kylarenglish, 1);
    assert.equal(V.sydneyromance, 1);
    assert.equal(V.syndromeeden, 1);
    assert.equal(V.auriga_artefact, 'Avery');
    assert.equal(V.syndromewolves, 1);
    assert.ok(V.deviancy >= 35);
    assert.equal(V.syndromebird, 1);
    assert.ok(V.farm_stage >= 7);
    assert.ok(V.gwylanSeen.includes('partners'));
  }

  // 2. 0.5.13 Kylar parents tape investigation unlocks library + temple research & manor trust
  {
    const { host, runtime, Presets } = buildDay1FreshSaveHost();
    const res = runtime.executeAction(Presets.toYanlingPayload(byId.get('yl_d12b_kylar_parents_tape_prep')), { host });
    assert.equal(res.ok, true);
    const V = host.State.variables;
    assert.equal(V.kylar_parents_trust, 100);
    assert.equal(V.kylar_altar_library, 100);
    assert.equal(V.kylar_sleep_abduction, 1);
    assert.ok(V.kylar_altar_research.includes('library'));
    assert.ok(V.kylar_altar_research.includes('temple'));
    assert.equal(host.C.npc.Kylar.rage, 0);
  }

  // 3. Banishment & imprisonment recovery restores Whitney/Kylar/Avery/Gwylan/Wren/Robin cleanly
  {
    const { host, runtime, Presets } = buildDay1FreshSaveHost({
      V: { robinmissing: 'pillory', robindebtevent: 2, avery_injury: 1, averyragerevealed: 1 },
    });
    const setNpcState = (name, state) => {
      const idx = host.State.variables.NPCNameList.indexOf(name);
      host.State.variables.NPCName[idx].state = state;
      host.C.npc[name].state = state;
    };
    setNpcState('Whitney', 'dungeon');
    setNpcState('Kylar', 'prison');
    setNpcState('Avery', 'dismissed');
    setNpcState('Gwylan', 'scorned');

    const res = runtime.executeAction(Presets.toYanlingPayload(byId.get('yl_d12b_banish_recovery_all_npcs')), { host });
    assert.equal(res.ok, true);
    for (const name of ['Whitney', 'Kylar', 'Avery', 'Gwylan', 'Wren', 'Robin']) {
      assert.equal(host.C.npc[name].state, 'active', `${name} must be restored to active`);
    }
    assert.equal(host.State.variables.robinmissing, 0);
    assert.equal(host.State.variables.avery_injury, 0);
  }

  // 4. All 8 Persistent NPCs get full stats without polluting V.per_npc on Day 1
  {
    const { host, runtime, Presets, Registry } = buildDay1FreshSaveHost();
    const r1 = runtime.executeAction(Presets.toYanlingPayload(byId.get('yl_d12b_persistent_prison_six_npcs_max')), { host });
    const r2 = runtime.executeAction(Presets.toYanlingPayload(byId.get('yl_d12b_persistent_mickey_and_manager_prep')), { host });
    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
    assert.deepEqual(Object.keys(host.State.variables.per_npc), []);
    for (const perKey of ALL_8_PERSISTENT_NPCS) {
      const reading = Registry.readMetric({ metricId: 'npc_stat', params: { npc: perKey, stat: 'love' } }, host);
      assert.equal(reading.ok, true, `Persistent NPC ${perKey} metric read failed`);
      assert.equal(reading.missing, false, `Persistent NPC ${perKey} should be readable after prep`);
    }
  }
});
