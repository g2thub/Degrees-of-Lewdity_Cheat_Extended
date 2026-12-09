'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { createFakeHost, createStorage, readJson } = require('./helpers/fake_host');

const ROOT = path.resolve(__dirname, '..');
const DOL_GAME_DIR = '/Users/chen/.gemini/antigravity/brain/19826756-1b7e-439b-bf38-1ad9564b5360/scratch/dol-0.5.13.8/game';
const LEDGER_REL = 'data/yanling/0.5.13.8/audit-5source-ledger.json';
const DOMAIN_BINDING_PATH = path.join(ROOT, 'data', 'yanling', '0.5.13.8', 'domains', 'D08.json');
const PRESET_MODULE_PATH = path.join(ROOT, 'scripts', 'CE_YanlingPresets_D08.js');

const NAMED_NPC_LIST = [
  'Robin', 'Whitney', 'Kylar', 'Sydney', 'Eden', 'Avery', 'Bailey',
  'Black Wolf', 'Great Hawk', 'Alex', 'Gwylan', 'Briar', 'Harper',
  'Jordan', 'Leighton', 'River', 'Doren', 'Sirris', 'Winter', 'Mason',
  'Sam', 'Charlie', 'Darryl', 'Landry', 'Morgan', 'Niki', 'Quinn',
  'Remy', 'Wren', 'Ivory Wraith', 'Zephyr', 'Night Monster',
];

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
            const title = rawHeader.replace(/\s*\[[^\]]*\]\s*$/, '').replace(/\s*\{[^}]*\}\s*$/, '').trim();
            if (title) passages.add(title);
          }
        }
      }
    }
  }
  return passages;
}

function buildNamedNpcTable() {
  const list = NAMED_NPC_LIST.map(nam => ({
    nam,
    init: 0,
    love: 0,
    lust: 0,
    dom: 0,
    rage: 0,
    trust: 0,
    jealousy: 0,
    trauma: 0,
    purity: nam === 'Sydney' ? 50 : undefined,
    corruption: nam === 'Sydney' ? 0 : undefined,
  }));
  const byName = {};
  for (const n of list) byName[n.nam] = n;
  return { list, byName };
}

function buildDay1FreshSaveVars() {
  const npcs = buildNamedNpcTable();
  return {
    vars: {
      passage: 'Bedroom',
      location: 'home',
      outside: 0,
      combat: 0,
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
      willpower: 100,
      willpowermax: 1000,
      physique: 1000,
      physiquemax: 20000,
      timeStamp: Math.floor(Date.UTC(2022, 8, 4, 7, 0, 0) / 1000),
      weather: 'clear',
      moonstate: 0,
      school: 400,
      science: 100,
      maths: 100,
      english: 100,
      history: 100,
      housekeeping: 0,
      swimmingskill: 0,
      handskill: 0,
      oralskill: 0,
      danceskill: 0,
      skulduggery: 0,
      sciencetrait: 0,
      mathstrait: 0,
      englishtrait: 0,
      historytrait: 0,
      science_exam: 0,
      maths_exam: 0,
      english_exam: 0,
      history_exam: 0,
      science_exam_difficulty: 50,
      maths_exam_difficulty: 50,
      english_exam_difficulty: 50,
      history_exam_difficulty: 50,
      science_star: 0,
      maths_star: 0,
      english_star: 0,
      history_star: 0,
      scienceprogression: 0,
      distinction_stat: 0,
      scienceproject: 'none',
      mathsproject: 'none',
      englishPlay: 'none',
      detention: 0,
      delinquency: 100,
      cool: 120,
      coolmax: 400,
      bullytimer: 50,
      bullytimeroutside: 0,
      schoolrep: { crossdress: 0, herm: 0 },
      schoolLessonsMissed: { science: 0, maths: 0, english: 0, history: 0, swimming: 0, housekeeping: 0 },
      templePromised: '',
      danceStudio: { intro: false, jobOffered: false, anger: 0, handVirginProtected: false },
      wardrobes: { temple: { unlocked: false, upper: [], lower: [] } },
      daily: {},
      weekly: {},
      monthly: {},
      worn: {
        genitals: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, integrity_max: 0 },
        upper: { name: 'school shirt', variable: 'schoolshirt', integrity: 100, integrity_max: 100 },
        lower: { name: 'school shorts', variable: 'schoolshorts', integrity: 100, integrity_max: 100 },
      },
      player: {
        virginity: { vaginal: true, penile: true, anal: true, oral: true, kiss: true, handholding: true, temple: true },
        inventory: { sextoys: { lube: [] } },
      },
      NPCName: npcs.list,
      NPCNameList: NAMED_NPC_LIST.slice(),
    },
    cNpc: npcs.byName,
  };
}

function buildD08Host(options = {}) {
  const catalog = loadFresh('scripts/CE_StoryCatalog.js');
  const Schema = loadFresh('scripts/CE_YanlingSchema.js');
  const Registry = loadFresh('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadFresh('scripts/CE_YanlingRuntime.js');
  const StoreMod = loadFresh('scripts/CE_YanlingStore.js');
  const Presets = loadFresh('scripts/CE_YanlingPresets.js');

  const playedPassages = [];
  const launchedRecipes = [];
  const fresh = buildDay1FreshSaveVars();

  const populatedDefaults = options.day1Fresh ? {} : {
    passage: 'Hallways',
    location: 'school',
    delinquency: 180,
    detention: 10,
    cool: 160,
    scienceproject: 'ongoing',
    scienceprojectdays: 4,
    mathsproject: 'ongoing',
    mathsprojectdays: 5,
    mathschance: 35,
    englishPlay: 'ongoing',
    englishPlayDays: 3,
    englishPlayReadiness: 40,
    englishPlayApproval: 45,
    englishPlayRoles: {
      Player: 'none',
      Kylar: 'none',
      Sydney: 'none',
      KylarKnown: false,
      KylarCount: 0,
      SydneyKnown: false,
      SydneyCount: 0,
    },
    studyBooks: { rented: 'none', stolen: 'none' },
    book_rent_timer: 10,
    temple_rank: 'initiate',
    grace: 65,
    temple_garden: 40,
    temple_quarters: 35,
    temple_harassed: 0,
    temple_chastity_timer: 12,
    temple_scriptorium_known: 1,
    temple_calligraphy: 4,
    confessionsTaken: 3,
    jordan_ritual_dance: 1,
    kylar_altar_research: ['library'],
    daily: {
      school: { attended: { science: true } },
      confessed: 0,
      massAttended: 0,
      templePray: 0,
      temple_calligraphy: 0,
    },
    weekly: { templeVigil: false, danceJob: 'none' },
    monthly: { soupKitchen: false },
  };

  const mergedV = Object.assign({}, fresh.vars, populatedDefaults, options.V || {});
  const host = createFakeHost({
    V: mergedV,
    Time: {
      hour: 10,
      minute: 0,
      days: 14,
      month: 9,
      monthDay: 18,
      weekDayName: 'Sunday',
      season: 'autumn',
      dayState: 'day',
      set(ts) {
        host.State.variables.timeStamp = ts;
      },
      setTime(h, m) {
        this.hour = h;
        this.minute = m;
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

  host.C = { npc: fresh.cNpc };
  host.setup.NPCNameList = NAMED_NPC_LIST.slice();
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
      launchedRecipes.push({ recipe, launchOpts });
      const targetPassage = recipe?.trigger?.passage || recipe?.trigger?.poolPassage || recipe?.trigger?.pool || recipe?.eventId;
      if (recipe?.trigger?.kind === 'pool-pin' && (recipe?.trigger?.pinId || recipe?.trigger?.poolEventId)) {
        host.State.variables.eventPoolOverride = recipe.trigger.pinId || recipe.trigger.poolEventId;
      }
      if (targetPassage) {
        host.State.variables.passage = targetPassage;
      }
      return {
        ok: true,
        mode: launchOpts.mode || recipe?.defaultMode || 'live',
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

test('D08 Slice 1: module exports valid UMD contract, boot.json registers in alphabetical order, and 5-source auditor passes 100%', () => {
  assert.ok(fs.existsSync(PRESET_MODULE_PATH), 'scripts/CE_YanlingPresets_D08.js must exist');
  assert.ok(fs.existsSync(DOMAIN_BINDING_PATH), 'data/yanling/0.5.13.8/domains/D08.json must exist');

  const d08Mod = loadFresh('scripts/CE_YanlingPresets_D08.js');
  assert.equal(d08Mod.domainId, 'D08');
  assert.ok(Array.isArray(d08Mod.presets) && d08Mod.presets.length >= 30, 'D08 should export cohesive deep gameplay presets');

  const seenIds = new Set();
  const kindsPresent = new Set();
  const execKindsPresent = new Set();
  for (const preset of d08Mod.presets) {
    assert.match(preset.id, /^yl_d08_[a-z0-9_]+$/, `preset ID "${preset.id}" must use yl_d08_ prefix`);
    assert.ok(!seenIds.has(preset.id), `duplicate preset ID "${preset.id}"`);
    seenIds.add(preset.id);
    assert.equal(preset.domainId, 'D08', `preset "${preset.id}" must declare domainId="D08"`);
    kindsPresent.add(preset.kind);
    if (preset.kind === 'action') execKindsPresent.add(preset.executionKind);
  }
  assert.ok(kindsPresent.has('action'), 'D08 must include action presets');
  assert.ok(kindsPresent.has('watcher'), 'D08 must include watcher presets');
  assert.ok(kindsPresent.has('guard'), 'D08 must include guard presets');
  assert.ok(execKindsPresent.has('instant'), 'D08 must include instant action presets');
  assert.ok(execKindsPresent.has('scene-jump'), 'D08 must include scene-jump action presets');

  // Verify boot.json placement: after CE_YanlingPresets.js, alphabetical among domain files, before CE_YanlingUI.js
  const boot = readJson('boot.json');
  const idxPresets = boot.scriptFileList.indexOf('scripts/CE_YanlingPresets.js');
  const idxD08 = boot.scriptFileList.indexOf('scripts/CE_YanlingPresets_D08.js');
  const idxUI = boot.scriptFileList.indexOf('scripts/CE_YanlingUI.js');
  assert.ok(
    idxPresets >= 0 && idxD08 > idxPresets && idxUI > idxD08,
    'boot.json must load CE_YanlingPresets_D08.js after CE_YanlingPresets.js and before CE_YanlingUI.js',
  );
  const domainScripts = boot.scriptFileList.slice(idxPresets + 1, idxUI);
  const sortedDomainScripts = domainScripts.slice().sort();
  assert.deepEqual(domainScripts, sortedDomainScripts, 'domain preset scripts in boot.json must stay in alphabetical order');

  // Verify 5-source static auditor --domain D08 passes 100%
  const auditor = loadFresh('tools/audit_yanling_5source.js');
  const ledger = readJson(LEDGER_REL);
  const auditRes = auditor.auditDomain(ledger, 'D08', { enforceOfficialCounts: true });
  assert.equal(auditRes.ok, true, `5-source audit for D08 failed: ${auditRes.errors.join('; ')}`);
  assert.equal(auditRes.uncoveredAssetIds.length, 0);
  assert.equal(auditRes.danglingPresetIds.length, 0);
  assert.equal(auditRes.ownedAssetCount, 113, 'D08 owns exactly 113 mapped ledger assets');

  // Every exported D08 preset must also be bound in D08.json (no orphan presets)
  const bindingDoc = readJson('data/yanling/0.5.13.8/domains/D08.json');
  const boundPresetIds = new Set();
  for (const entry of Object.values(bindingDoc.bindings)) {
    for (const pid of entry.presetIds) boundPresetIds.add(pid);
  }
  for (const preset of d08Mod.presets) {
    assert.ok(boundPresetIds.has(preset.id), `Exported preset "${preset.id}" is not bound in D08.json`);
  }
});

test('D08 Slice 2: every preset validates via CEYanlingSchema, registers cleanly, and clones to editable custom Yanling', () => {
  const { Schema, Registry, store, Presets } = buildD08Host();
  const d08Mod = loadFresh('scripts/CE_YanlingPresets_D08.js');

  Presets.resetToStarters();
  const regRes = Presets.registerDomain('D08', d08Mod.presets, { registry: Registry });
  assert.equal(regRes.ok, true, `registerDomain("D08") rejected: ${JSON.stringify(regRes.rejected)} dupes: ${JSON.stringify(regRes.skippedDuplicates)}`);
  assert.equal(regRes.registeredCount, d08Mod.presets.length);

  for (const preset of d08Mod.presets) {
    assert.ok(typeof preset.title === 'string' && preset.title.trim().length >= 4 && /[\u4e00-\u9fff]/.test(preset.title), `${preset.id} needs Chinese title`);
    assert.ok(preset.title.length <= 80, `${preset.id} title exceeds MAX_NAME_LENGTH (80)`);
    assert.ok(typeof preset.description === 'string' && preset.description.trim().length >= 10 && /[\u4e00-\u9fff]/.test(preset.description), `${preset.id} needs Chinese description`);
    assert.ok(preset.description.length <= 240, `${preset.id} description exceeds MAX_DESC_LENGTH (240)`);
    assert.ok(Array.isArray(preset.tags) && preset.tags.length >= 2, `${preset.id} needs searchable Chinese tags`);

    const payload = Presets.toYanlingPayload(preset);
    assert.ok(payload, `toYanlingPayload failed for ${preset.id}`);
    const check = Schema.validateYanling(payload, Registry);
    assert.equal(check.ok, true, `Schema validation failed for ${preset.id}: ${check.errors.join('; ')}`);

    const summary = Schema.summarizeYanling(check.item, Registry);
    assert.ok(typeof summary === 'string' && summary.trim().length > 0 && /[\u4e00-\u9fff]/.test(summary), `Empty/non-Chinese summary for ${preset.id}`);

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

  // Verify one-click execute/enable & sidebar pin via CEYanlingPresets public API
  const pinHostEnv = buildD08Host();
  pinHostEnv.Presets.resetToStarters();
  pinHostEnv.Presets.registerDomain('D08', d08Mod.presets, { registry: pinHostEnv.Registry });
  const execInstant = pinHostEnv.Presets.executeOrEnablePreset('yl_d08_school_academics_and_exams_max', {
    host: pinHostEnv.host,
    store: pinHostEnv.store,
    runtime: pinHostEnv.runtime,
  });
  assert.equal(execInstant.ok, true, 'executeOrEnablePreset must run D08 instant action cleanly');
  const pinAction = pinHostEnv.Presets.pinPresetToSidebar('yl_d08_school_academics_and_exams_max', {
    host: pinHostEnv.host,
    store: pinHostEnv.store,
  });
  assert.equal(pinAction.ok, true, 'pinPresetToSidebar must pin D08 action cleanly');
  assert.equal(pinAction.item.pinned, true);
  const enableWatcher = pinHostEnv.Presets.executeOrEnablePreset('yl_d08_watcher_temple_grace', {
    host: pinHostEnv.host,
    store: pinHostEnv.store,
    runtime: pinHostEnv.runtime,
  });
  assert.equal(enableWatcher.ok, true, 'executeOrEnablePreset must enable & pin D08 watcher cleanly');
  const enableGuard = pinHostEnv.Presets.executeOrEnablePreset('yl_d08_guard_school_anti_detention', {
    host: pinHostEnv.host,
    store: pinHostEnv.store,
    runtime: pinHostEnv.runtime,
  });
  assert.equal(enableGuard.ok, true, 'executeOrEnablePreset must enable D08 guard cleanly');
});

test('D08 Slice 3: every passage exists verbatim in DoL 0.5.13.8, every eventId matches CE_StoryCatalog + defaultMode, and every variable path is safe', () => {
  assert.ok(fs.existsSync(DOL_GAME_DIR), `DoL 0.5.13.8 source tree must exist at ${DOL_GAME_DIR}`);
  const dolPassages = collectAllDolPassages(DOL_GAME_DIR);
  const catalog = loadFresh('scripts/CE_StoryCatalog.js');
  const recipeSchema = loadFresh('scripts/CE_StoryRecipeSchema.js');
  const catalogById = new Map(catalog.EVENTS.map(e => [e.eventId, e]));
  const d08Mod = loadFresh('scripts/CE_YanlingPresets_D08.js');

  const FORBIDDEN_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);
  const assertSafeVarPath = (rawPath, ctxLabel) => {
    assert.equal(typeof rawPath, 'string', `${ctxLabel}: var path must be string`);
    const cleaned = rawPath.trim().replace(/^V\./, '').replace(/^\$/, '');
    assert.ok(cleaned.length > 0 && !/\s/.test(cleaned), `${ctxLabel}: invalid path "${rawPath}"`);
    const segments = cleaned.split('.');
    for (const seg of segments) {
      assert.ok(!FORBIDDEN_SEGMENTS.has(seg), `${ctxLabel}: forbidden prototype segment in "${rawPath}"`);
      assert.match(seg, /^[A-Za-z0-9_$-]+$/, `${ctxLabel}: segment "${seg}" in "${rawPath}" must match parseSafeVarPath`);
    }
  };

  for (const preset of d08Mod.presets) {
    if (preset.kind === 'watcher' && preset.metric?.metricId === 'custom_path') {
      assertSafeVarPath(preset.metric.params?.path, preset.id);
    }
    if (preset.kind === 'guard') {
      for (const cond of preset.conditions || []) {
        if (cond.metricId === 'custom_path') {
          assertSafeVarPath(cond.params?.path, `${preset.id} condition`);
        }
      }
    }
    for (const step of preset.steps || []) {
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
          `${preset.id}: trigger_event_entry mode "${step.params?.mode}" must match CE_StoryCatalog defaultMode "${entry.defaultMode}" for ${eventId}`,
        );
        const norm = recipeSchema.normalizeRecipe(entry);
        const val = recipeSchema.validateRecipe(norm);
        assert.equal(val.valid, true, `${preset.id}: catalog recipe "${eventId}" failed schema validation: ${val.errors.join('; ')}`);
      } else if (step.blockId === 'set_var' || step.blockId === 'adjust_var' || step.blockId === 'array_add_unique' || step.blockId === 'array_remove') {
        assertSafeVarPath(step.params?.path, `${preset.id}:${step.blockId}`);
      } else if (step.blockId === 'set_vars') {
        assert.ok(Array.isArray(step.params?.assignments) && step.params.assignments.length > 0, `${preset.id}: set_vars requires assignments`);
        for (const a of step.params.assignments) {
          assertSafeVarPath(a.path, `${preset.id}:set_vars`);
        }
      }
    }
  }
});

test('D08 Slice 4: every action preset executes cleanly on populated & Day-1 fresh saves, instant presets Undo cleanly, and scene-jumps enforce guardrails', () => {
  const d08Mod = loadFresh('scripts/CE_YanlingPresets_D08.js');
  const actionPresets = d08Mod.presets.filter(p => p.kind === 'action');
  assert.ok(actionPresets.length >= 25);

  for (const mode of [{ name: 'populated', day1Fresh: false }, { name: 'day1Fresh', day1Fresh: true }]) {
    for (const preset of actionPresets) {
      const env = buildD08Host({ day1Fresh: mode.day1Fresh });
      const { host, runtime, Presets, playedPassages, launchedRecipes } = env;
      const beforeSnapshot = JSON.stringify(host.State.variables);
      const payload = Presets.toYanlingPayload(preset);
      payload.id = preset.id;

      if (preset.executionKind === 'instant') {
        const res = runtime.executeAction(payload, { host });
        assert.equal(res.ok, true, `[${mode.name}] Instant action "${preset.id}" failed: ${res.error}`);
        assert.equal(res.executionKind, 'instant');
        assert.equal(res.undoable, true, `[${mode.name}] Instant action "${preset.id}" must be undoable`);

        // Verify core structured objects were NEVER corrupted
        assert.equal(typeof host.State.variables.worn, 'object');
        assert.equal(typeof host.State.variables.worn.genitals, 'object');
        assert.equal(typeof host.State.variables.player, 'object');
        assert.equal(typeof host.State.variables.player.virginity, 'object');
        assert.equal(typeof host.State.variables.wardrobes, 'object');
        assert.equal(typeof host.State.variables.wardrobes.temple, 'object');
        assert.equal(typeof host.State.variables.danceStudio, 'object');
        assert.equal(typeof host.State.variables.schoolrep, 'object');
        assert.equal(typeof host.State.variables.schoolLessonsMissed, 'object');

        // Undo must cleanly restore prior state
        const undoRes = runtime.undoLastAction(host);
        assert.equal(undoRes.ok, true, `[${mode.name}] Undo failed for "${preset.id}": ${undoRes.error}`);
        assert.equal(
          JSON.stringify(host.State.variables),
          beforeSnapshot,
          `[${mode.name}] Undo did not fully restore state for "${preset.id}"`,
        );
      } else {
        assert.equal(preset.executionKind, 'scene-jump');

        // Verify combat guardrail blocks unconfirmed scene-jump
        host.State.variables.combat = 1;
        const blocked = runtime.executeAction(payload, { host, confirmed: false });
        assert.equal(blocked.ok, false, `[${mode.name}] Scene-jump "${preset.id}" must require confirmation during combat`);
        assert.equal(blocked.needsConfirmation, true);
        assert.equal(blocked.confirmReason, 'combat');

        // Execute confirmed outside combat
        host.State.variables.combat = 0;
        const res = runtime.executeAction(payload, { host, confirmed: true });
        assert.equal(res.ok, true, `[${mode.name}] Scene-jump action "${preset.id}" failed: ${res.error}`);
        assert.equal(res.executionKind, 'scene-jump');
        assert.equal(res.undoable, false, `[${mode.name}] Scene-jump "${preset.id}" must not claim single-step Undo`);
        assert.ok(
          playedPassages.length > 0 || launchedRecipes.length > 0,
          `[${mode.name}] Scene-jump "${preset.id}" must trigger Engine.play or CEStoryRecipeRunner.launch`,
        );
      }
    }
  }

  // Dedicated behavioral checks for key D08 subsystems on Day-1 fresh save
  // 1. School academics & exams max -> Perfect Record + Distinction
  {
    const env = buildD08Host({ day1Fresh: true });
    const p = d08Mod.presets.find(x => x.id === 'yl_d08_school_academics_and_exams_max');
    const res = env.runtime.executeAction(env.Presets.toYanlingPayload(p), { host: env.host });
    assert.equal(res.ok, true);
    const V = env.host.State.variables;
    assert.equal(V.science, 1000);
    assert.equal(V.maths, 1000);
    assert.equal(V.english, 1000);
    assert.equal(V.history, 1000);
    assert.equal(V.housekeeping, 1000);
    assert.equal(V.swimmingskill, 1000);
    assert.equal(V.distinction_stat, 15);
    assert.equal(V.sciencetrait, 4);
  }

  // 2. Science Fair all 3 projects 100% (lichen, mushroom, beach phallus)
  {
    const env = buildD08Host({ day1Fresh: true });
    const p = d08Mod.presets.find(x => x.id === 'yl_d08_science_fair_all_3_projects_ready');
    const res = env.runtime.executeAction(env.Presets.toYanlingPayload(p), { host: env.host });
    assert.equal(res.ok, true);
    const V = env.host.State.variables;
    assert.equal(V.scienceproject, 'ongoing');
    assert.equal(V.scienceprojectdays, 0);
    assert.equal(V.sciencelichenparkready * 25 + V.sciencelichenlakeready * 25 + V.sciencelichendrainready * 25 + V.sciencelichentempleready * 25, 100);
    assert.equal(V.scienceshroomwolfready * 10 + V.scienceshroomheartready * 10, 100);
    assert.equal(V.sciencephallusready * 10, 100);
  }

  // 3. Temple 0.5.13 Scriptorium & Calligrapher trait (temple_calligraphy = 11)
  {
    const env = buildD08Host({ day1Fresh: true });
    const p = d08Mod.presets.find(x => x.id === 'yl_d08_temple_scriptorium_calligrapher_max');
    const res = env.runtime.executeAction(env.Presets.toYanlingPayload(p), { host: env.host });
    assert.equal(res.ok, true);
    const V = env.host.State.variables;
    assert.equal(V.temple_scriptorium_known, 2);
    assert.equal(V.temple_calligraphy, 11);
    assert.equal(V.handskill, 1000);
    assert.ok(Array.isArray(V.kylar_altar_research) && V.kylar_altar_research.includes('library') && V.kylar_altar_research.includes('temple'));
  }

  // 4. Danube Cult Investigation + Monolith passage pool-pin
  {
    const env = buildD08Host({ day1Fresh: true });
    const prep = d08Mod.presets.find(x => x.id === 'yl_d08_danube_cult_investigation_prep');
    assert.equal(env.runtime.executeAction(env.Presets.toYanlingPayload(prep), { host: env.host }).ok, true);
    assert.equal(env.host.State.variables.jordan_ritual_dance, 1);
    assert.equal(env.host.State.variables.danceStudio.jobOffered, true);
    assert.equal(env.host.C.npc.Jordan.init, 1);

    const trig = d08Mod.presets.find(x => x.id === 'yl_d08_danube_cult_monolith_passage_trigger');
    assert.equal(env.runtime.executeAction(env.Presets.toYanlingPayload(trig), { host: env.host, confirmed: true }).ok, true);
    assert.equal(env.launchedRecipes.length, 1);
    assert.equal(env.launchedRecipes[0].recipe.eventId, 'dol-0.5.13.8:pool:dance-job-stage-explore-2:dance-explore-passage');
    assert.equal(env.launchedRecipes[0].launchOpts.mode, 'live');
  }
});

test('D08 Slice 5: every watcher reads safely on populated & empty host; every guard evaluates, fires, respects sandbox & preserves manual Undo', () => {
  const d08Mod = loadFresh('scripts/CE_YanlingPresets_D08.js');
  const watchers = d08Mod.presets.filter(p => p.kind === 'watcher');
  const guards = d08Mod.presets.filter(p => p.kind === 'guard');

  assert.ok(watchers.length >= 6, 'D08 should provide meaningful state watchers');
  assert.ok(guards.length >= 3, 'D08 should provide meaningful auto-guards');

  const popEnv = buildD08Host();
  const emptyHost = createFakeHost({ V: {} });

  for (const w of watchers) {
    const rPop = popEnv.Registry.readMetric(w.metric, popEnv.host);
    assert.equal(rPop.ok, true, `Watcher "${w.id}" failed on populated host: ${rPop.error}`);
    assert.equal(rPop.missing, false, `Watcher "${w.id}" unexpectedly missing on populated host`);

    const rEmpty = popEnv.Registry.readMetric(w.metric, emptyHost);
    assert.equal(rEmpty.ok, true, `Watcher "${w.id}" threw or errored on empty host: ${rEmpty.error}`);
  }

  for (const g of guards) {
    const env = buildD08Host({
      V: {
        cool: 400,
        delinquency: 0,
        detention: 0,
        bullytimer: 0,
        science_exam: 200,
        schoolLessonsMissed: { science: 0, maths: 0, english: 0, history: 0, swimming: 0, housekeeping: 0 },
        grace: 100,
        temple_harassed: 0,
        temple_garden: 100,
        temple_quarters: 100,
        pain: 50,
      },
    });
    const payload = env.Presets.toYanlingPayload(g);
    payload.id = g.id;
    assert.equal(env.runtime.canRegisterGuard(payload, env.host), true, `Guard "${g.id}" must pass canRegisterGuard`);

    // Healthy baseline -> must NOT match
    const evalUnmet = env.runtime.evaluateGuard(payload, env.host);
    assert.equal(evalUnmet.ok, true);
    assert.equal(evalUnmet.matched, false, `Guard "${g.id}" should not match healthy baseline state`);

    // Seed manual action Undo buffer BEFORE guard fires
    const manualRes = env.runtime.executeAction({
      id: 'manual_pain_clear',
      name: '手动止痛',
      kind: 'action',
      steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
    }, { host: env.host });
    assert.equal(manualRes.ok, true);
    assert.equal(env.runtime.canUndo(), true);

    // Breach condition for each D08 guard
    if (g.id === 'yl_d08_guard_school_anti_detention') {
      env.host.State.variables.delinquency = 450;
      env.host.State.variables.detention = 20;
      env.host.State.variables.bullytimer = 80;
    } else if (g.id === 'yl_d08_guard_school_daily_attendance') {
      env.host.State.variables.schoolLessonsMissed.science = 2;
      env.host.State.variables.daily.school = { attended: {} };
    } else if (g.id === 'yl_d08_guard_school_cool_and_exam_keeper') {
      env.host.State.variables.cool = 120;
      env.host.State.variables.science_exam = 30;
    } else if (g.id === 'yl_d08_guard_temple_grace_and_grounds_keeper') {
      env.host.State.variables.grace = 40;
      env.host.State.variables.temple_harassed = 1;
      env.host.State.variables.temple_garden = 20;
    }

    // Scene Sandbox active -> paused with zero mutation
    env.host.setup.CEStorySandbox._active = true;
    const pausedRun = env.runtime.runGuards(g.trigger, { host: env.host, rules: [payload] });
    assert.equal(pausedRun.skipped, true);
    assert.equal(pausedRun.reason, 'sandbox_paused');
    assert.equal(pausedRun.fired.length, 0);

    // Outside Sandbox -> matches and fires once without clobbering manual Undo
    env.host.setup.CEStorySandbox._active = false;
    const evalMet = env.runtime.evaluateGuard(payload, env.host);
    assert.equal(evalMet.ok, true);
    assert.equal(evalMet.matched, true, `Guard "${g.id}" must match when threshold is breached`);

    const runRes = env.runtime.runGuards(g.trigger, { host: env.host, rules: [payload] });
    assert.equal(runRes.ok, true);
    assert.equal(runRes.fired.length, 1, `Guard "${g.id}" should fire once`);
    assert.equal(runRes.fired[0].ok, true, `Guard "${g.id}" steps failed: ${runRes.fired[0].error}`);

    if (g.id === 'yl_d08_guard_school_anti_detention') {
      assert.equal(env.host.State.variables.delinquency, 0);
      assert.equal(env.host.State.variables.detention, 0);
      assert.equal(env.host.State.variables.bullytimer, 0);
    } else if (g.id === 'yl_d08_guard_school_daily_attendance') {
      assert.equal(env.host.State.variables.schoolLessonsMissed.science, 0);
      assert.equal(env.host.State.variables.daily.school.attended.science, true);
      assert.equal(env.host.State.variables.daily.school.attended.maths, true);
      assert.equal(env.host.State.variables.daily.school.attended.english, true);
    } else if (g.id === 'yl_d08_guard_school_cool_and_exam_keeper') {
      assert.equal(env.host.State.variables.cool, 400);
      assert.equal(env.host.State.variables.science_exam, 200);
      assert.equal(env.host.State.variables.history_exam, 200);
    } else if (g.id === 'yl_d08_guard_temple_grace_and_grounds_keeper') {
      assert.equal(env.host.State.variables.grace, 100);
      assert.equal(env.host.State.variables.temple_harassed, 0);
      assert.equal(env.host.State.variables.temple_garden, 100);
      assert.equal(env.host.State.variables.temple_quarters, 100);
    }

    assert.equal(env.runtime.canUndo(), true, `Guard "${g.id}" must not clobber manual action Undo buffer`);
  }
});

test('D08 Slice 6: browser UMD auto-registration mounts immediately and via :storyready fallback', () => {
  const d08Mod = loadFresh('scripts/CE_YanlingPresets_D08.js');
  assert.equal(typeof d08Mod.register, 'function', 'D08 module must expose register(target) for browser mounting');

  // Immediate registration when setup.CEYanlingPresets is already ready
  const Presets = loadFresh('scripts/CE_YanlingPresets.js');
  Presets.resetToStarters();
  const immediateTarget = { setup: { CEYanlingPresets: Presets } };
  assert.equal(d08Mod.register(immediateTarget), true);
  assert.ok(Presets.byDomain('D08').some(p => p.id === 'yl_d08_temple_scriptorium_calligrapher_max'));

  // Deferred registration via :storyready.CEYanlingPresets_D08 when setup.CEYanlingPresets mounts later
  Presets.resetToStarters();
  const listeners = new Map();
  const fakeJQuery = () => ({
    off(ev) {
      listeners.delete(ev);
      return this;
    },
    on(ev, fn) {
      listeners.set(ev, fn);
      return this;
    },
  });
  const deferredTarget = { setup: {}, document: {}, jQuery: fakeJQuery };
  assert.equal(d08Mod.register(deferredTarget), false);
  assert.ok(listeners.has(':storyready.CEYanlingPresets_D08'), 'must bind :storyready.CEYanlingPresets_D08 fallback listener');

  deferredTarget.setup.CEYanlingPresets = Presets;
  listeners.get(':storyready.CEYanlingPresets_D08')();
  assert.ok(Presets.byDomain('D08').some(p => p.id === 'yl_d08_danube_cult_monolith_passage_trigger'));
  assert.equal(listeners.has(':storyready.CEYanlingPresets_D08'), false, 'must clean up :storyready listener after mount');
});
