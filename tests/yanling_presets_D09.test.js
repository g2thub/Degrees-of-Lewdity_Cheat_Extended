'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const { createFakeHost, createStorage, readJson } = require('./helpers/fake_host');

const ROOT = path.resolve(__dirname, '..');
const DOL_SOURCE_GAME_DIR = process.env.DOL_SOURCE_DIR
  || '/Users/chen/.gemini/antigravity/brain/19826756-1b7e-439b-bf38-1ad9564b5360/scratch/dol-0.5.13.8/game';
const LEDGER_REL = 'data/yanling/0.5.13.8/audit-5source-ledger.json';
const DOMAIN_BINDING_PATH = path.join(ROOT, 'data', 'yanling', '0.5.13.8', 'domains', 'D09.json');
const PRESET_MODULE_PATH = path.join(ROOT, 'scripts', 'CE_YanlingPresets_D09.js');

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

function createPopulatedD09State(overrides = {}) {
  const namedNpcs = [
    'Robin', 'Whitney', 'Kylar', 'Sydney', 'Eden', 'Avery', 'Bailey',
    'Black Wolf', 'Great Hawk', 'Alex', 'Gwylan', 'Briar', 'Harper',
    'Jordan', 'Leighton', 'River', 'Doren', 'Sirris', 'Winter', 'Mason',
    'Sam', 'Charlie', 'Darryl', 'Landry', 'Morgan', 'Niki', 'Quinn',
    'Remy', 'Wren', 'Ivory Wraith', 'Zephyr', 'Night Monster',
  ];
  const NPCName = namedNpcs.map(nam => ({
    nam,
    description: nam,
    init: 0,
    love: 0,
    lust: 0,
    dom: 0,
    rage: 0,
    trust: 0,
  }));
  const cNpc = {};
  for (const obj of NPCName) cNpc[obj.nam] = obj;

  const base = {
    passage: 'High Street',
    location: 'town',
    outside: 1,
    inwater: 0,
    combat: 0,
    enemyno: 0,
    timeStamp: Math.floor(Date.UTC(2022, 8, 4, 14, 0, 0) / 1000),
    weather: 'clear',
    moonstate: 0,
    moonEvent: false,
    pain: 0,
    stress: 200,
    stressmax: 10000,
    trauma: 0,
    traumamax: 5000,
    tiredness: 100,
    arousal: 0,
    arousalmax: 10000,
    control: 1000,
    controlmax: 1000,
    hallucinogen: 0,
    money: 5000,
    cool: 50,
    id: 0,
    rng: 50,
    promiscuity: 0,
    skulduggery: 100,
    skulduggerydifficulty: 400,
    housekeeping: 100,
    danceskill: 100,
    tipmod: 1,
    audiencemod: 1,
    audienceexcitement: 0,
    dance_stage_cum: 0,
    oceanbreezejob: 0,
    oceanbreezejoboffer: 0,
    chef_state: 0,
    chef_rework: 0,
    chef_sus: 0,
    bunstat: 0,
    bun_value: 5000,
    bun_cut: 0.2,
    brothelknown: 0,
    brothelintro: 0,
    brotheljob: 0,
    brothel_basement_intro: undefined,
    brothel_basement_price: 500,
    brothel_machine_repair: 0,
    brothel_machine_science: 0,
    brothelshowdata: {
      counts: { agreed: 0, done: 0 },
      type: 'none',
      intro: 0,
      done: false,
      missed: false,
    },
    brothelVending: {
      status: 'set',
      products: 3,
      condoms: 180,
      lube: 180,
      condomsSold: 0,
      lubeSold: 0,
      condomsToRefill: 20,
      lubeToRefill: 20,
      weeksRent: 0,
      weeksEmpty: 0,
    },
    briarPunishment: 0,
    stripclubintro: 0,
    stripclubmanagementintro: 0,
    stripclubdancingintro: 0,
    stripclubbartendingintro: 0,
    stripclubfailed: 0,
    danceStudio: {
      intro: false,
      jobOffered: false,
      anger: 0,
      handVirginProtected: false,
    },
    photo_known: 0,
    photo: {
      refused: 0,
      audienceSize: 1,
      timesWithThisAudienceSize: 0,
      shoot: 0,
      blackmail: 0,
    },
    photo_flyers: 0,
    photo_interest: 0,
    photo_heat: 0,
    nikiSeen: [],
    officejobintro: 0,
    officecomplaints: 0,
    officelastcomplaintday: 0,
    managerLove: 0,
    managerGift: 0,
    officeFloor: 4,
    docks: {
      askedForWork: false,
      hired: false,
      wage: 1500,
      status: 30,
      firstDay: true,
      dayType: 'normal',
      suspicion: 0,
      fakeID: 'not considered',
      dailyHours: {
        shift: { total: 0, workedHard: 0, slacked: 0, unpaid: 0 },
        overtime: { total: 0, workedHard: 0, slacked: 0, unpaid: 0 },
      },
      slave: { seen: false, money: 0 },
      pub: { count: 0, cooldown: 0 },
      quiz: { bet: 'nothing', home: 0, away: 0 },
    },
    dock_security: 1,
    spa_job: 0,
    averySpaBanWeeks: 0,
    chaletsintro: 0,
    chalets_bags: 0,
    tenyclusPlayCount: 0,
    danube_housekeeping: 0,
    danubecathappiness: 0,
    flats_progress: 0,
    pubwhore: 0,
    adultshopintro: 0,
    adultshopprogress: 0,
    adultshopunlocked: undefined,
    adultshopclerk: 0,
    adultShop: { ban: 0, spotted: false, rng: 50 },
    pound: { status: 0, sneak: 0, progress: 0, tasks: [], money: 5 },
    fame: { prostitution: 0, model: 0, social: 0, sex: 0, exhibitionism: 0 },
    daily: {
      chef_sus: false,
      photo: false,
      officeHoursWorked: 0,
      spaEvent: '',
      tenyclusPlayed: 0,
      domusLoft: 0,
    },
    weekly: {
      escortjob: 0,
      brothelVMCollect: false,
      danceJob: 0,
      theft: { spa: 0 },
      domusLoft: 0,
    },
    wardrobes: {
      brothel: { name: 'Brothel', unlocked: false, space: 10 },
      stripClub: { name: 'Strip Club', unlocked: false, space: 10 },
      officeBuilding: { name: 'Office agency changing room', unlocked: false, space: 5 },
    },
    worn: {
      genitals: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, integrity_max: 0 },
      upper: { name: 't-shirt', variable: 'tshirt', integrity: 100, integrity_max: 100 },
      lower: { name: 'shorts', variable: 'shorts', integrity: 100, integrity_max: 100 },
    },
    player: {
      virginity: { vaginal: true, penile: true, anal: true, oral: true, kiss: true, handholding: true, temple: true },
      inventory: { sextoys: { lube: [] } },
    },
    per_npc: {},
    NPCName,
    NPCNameList: namedNpcs.slice(),
  };

  const V = Object.assign(base, overrides);
  return { V, cNpc };
}

function buildD09Harness(options = {}) {
  const catalog = loadFresh('scripts/CE_StoryCatalog.js');
  const Schema = loadFresh('scripts/CE_YanlingSchema.js');
  const Registry = loadFresh('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadFresh('scripts/CE_YanlingRuntime.js');
  const StoreMod = loadFresh('scripts/CE_YanlingStore.js');
  const Presets = loadFresh('scripts/CE_YanlingPresets.js');
  const d09Mod = loadFresh('scripts/CE_YanlingPresets_D09.js');

  const { V, cNpc } = createPopulatedD09State(options.V || {});
  const playedPassages = [];
  const launchedRecipes = [];

  const host = createFakeHost({
    V,
    C: { npc: cNpc },
    Time: {
      hour: 14,
      minute: 0,
      days: 10,
      month: 9,
      monthDay: 4,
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

  host.C = { npc: cNpc };
  if (host.context) host.context.C = host.C;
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
      if (recipe?.trigger?.kind === 'pool-pin' && recipe?.trigger?.pinId) {
        host.State.variables.eventPoolOverride = recipe.trigger.pinId;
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

  Presets.resetToStarters();
  const regRes = Presets.registerDomain('D09', d09Mod.presets, { registry: Registry });

  return {
    host,
    Schema,
    Registry,
    RuntimeMod,
    runtime,
    store,
    Presets,
    catalog,
    d09Mod,
    regRes,
    playedPassages,
    launchedRecipes,
  };
}

test('D09 Slice 1: module exports valid UMD contract, boot.json registers in alphabetical order, and 5-source auditor passes 100%', () => {
  assert.ok(fs.existsSync(PRESET_MODULE_PATH), 'scripts/CE_YanlingPresets_D09.js must exist');
  assert.ok(fs.existsSync(DOMAIN_BINDING_PATH), 'data/yanling/0.5.13.8/domains/D09.json must exist');

  const d09Mod = loadFresh('scripts/CE_YanlingPresets_D09.js');
  assert.equal(d09Mod.domainId, 'D09');
  assert.ok(Array.isArray(d09Mod.presets) && d09Mod.presets.length >= 30, 'D09 should export cohesive deep gameplay presets covering all 12 job careers');

  const seenIds = new Set();
  const kindsPresent = new Set();
  for (const preset of d09Mod.presets) {
    assert.match(preset.id, /^yl_d09_[a-z0-9_]+$/, `preset ID "${preset.id}" must use yl_d09_ prefix`);
    assert.ok(!seenIds.has(preset.id), `duplicate preset ID "${preset.id}"`);
    seenIds.add(preset.id);
    assert.equal(preset.domainId, 'D09', `preset "${preset.id}" must declare domainId="D09"`);
    kindsPresent.add(preset.kind);
  }
  assert.ok(kindsPresent.has('action'), 'D09 must include action presets');
  assert.ok(kindsPresent.has('watcher'), 'D09 must include watcher presets');
  assert.ok(kindsPresent.has('guard'), 'D09 must include guard presets');

  // Verify boot.json placement: after CE_YanlingPresets.js, in alphabetical domain order, and before CE_YanlingUI.js
  const boot = readJson('boot.json');
  const list = boot.scriptFileList;
  const idxPresets = list.indexOf('scripts/CE_YanlingPresets.js');
  const idxD09 = list.indexOf('scripts/CE_YanlingPresets_D09.js');
  const idxUI = list.indexOf('scripts/CE_YanlingUI.js');
  assert.ok(idxPresets >= 0 && idxD09 > idxPresets && idxUI > idxD09, 'boot.json must load CE_YanlingPresets_D09.js after CE_YanlingPresets.js and before CE_YanlingUI.js');

  const domainEntries = list.filter(s => /^scripts\/CE_YanlingPresets_D[0-9A-Z]+\.js$/.test(s));
  const sortedEntries = domainEntries.slice().sort();
  assert.deepEqual(domainEntries, sortedEntries, 'domain preset files in boot.json must stay in alphabetical order');

  // Verify 5-source static auditor --domain D09 passes 100%
  const auditor = loadFresh('tools/audit_yanling_5source.js');
  const ledger = readJson(LEDGER_REL);
  const auditRes = auditor.auditDomain(ledger, 'D09', { enforceOfficialCounts: true });
  assert.equal(auditRes.ok, true, `5-source audit for D09 failed: ${auditRes.errors.join('; ')}`);
  assert.equal(auditRes.uncoveredAssetIds.length, 0);
  assert.equal(auditRes.danglingPresetIds.length, 0);
  assert.equal(auditRes.ownedAssetCount, 83, 'D09 owns exactly 83 mapped ledger assets');

  const stdout = execFileSync(
    process.execPath,
    [path.join(ROOT, 'tools/audit_yanling_5source.js'), '--domain', 'D09'],
    { encoding: 'utf8' },
  );
  assert.match(stdout, /PASS \[domain D09\]: 100% coverage/);
});

test('D09 Slice 2: every preset validates via CEYanlingSchema, registers cleanly, mounts via :storyready fallback, and clones to custom Yanling', () => {
  const { Schema, Registry, store, Presets, d09Mod, regRes } = buildD09Harness();
  assert.equal(regRes.ok, true, `registerDomain("D09") rejected: ${JSON.stringify(regRes.rejected)} dupes: ${JSON.stringify(regRes.skippedDuplicates)}`);
  assert.equal(regRes.registeredCount, d09Mod.presets.length);
  assert.deepEqual(regRes.rejected, []);
  assert.deepEqual(regRes.skippedDuplicates, []);

  for (const preset of d09Mod.presets) {
    assert.ok(typeof preset.title === 'string' && preset.title.trim().length >= 4, `${preset.id} needs Chinese title`);
    assert.ok(typeof preset.description === 'string' && preset.description.trim().length >= 10, `${preset.id} needs Chinese description`);
    assert.ok(Array.isArray(preset.tags) && preset.tags.length >= 2, `${preset.id} needs searchable Chinese tags`);

    const payload = Presets.toYanlingPayload(preset);
    assert.ok(payload, `toYanlingPayload failed for ${preset.id}`);
    const check = Schema.validateYanling(payload, Registry);
    assert.equal(check.ok, true, `Schema validation failed for ${preset.id}: ${check.errors.join('; ')}`);

    const summary = Schema.summarizeYanling(check.item, Registry);
    assert.ok(typeof summary === 'string' && summary.trim().length > 0, `Empty human-readable summary for ${preset.id}`);

    const cloned = Presets.cloneToCustomYanling(preset.id, { store });
    assert.equal(cloned.ok, true, `cloneToCustomYanling failed for ${preset.id}: ${JSON.stringify(cloned.errors)}`);
    assert.equal(cloned.item.sourcePresetId, preset.id);
    assert.equal(cloned.item.kind, preset.kind);

    if (preset.kind === 'action') {
      assert.ok(Array.isArray(cloned.item.steps) && cloned.item.steps.length >= 1);
    } else if (preset.kind === 'watcher') {
      assert.ok(cloned.item.metric && cloned.item.metric.metricId);
    } else if (preset.kind === 'guard') {
      assert.ok(Array.isArray(cloned.item.conditions) && cloned.item.conditions.length >= 1);
      assert.ok(Array.isArray(cloned.item.steps) && cloned.item.steps.length >= 1);
    }
  }

  // Verify browser UMD auto-registration: immediate AND deferred :storyready.CEYanlingPresets_D09
  assert.equal(typeof d09Mod.register, 'function', 'D09 module must expose register(target)');
  const freshPresets = loadFresh('scripts/CE_YanlingPresets.js');
  freshPresets.resetToStarters();
  const immediateTarget = { setup: { CEYanlingPresets: freshPresets } };
  assert.equal(d09Mod.register(immediateTarget), true);
  assert.equal(freshPresets.byDomain('D09').length, d09Mod.presets.length);

  freshPresets.resetToStarters();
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
  assert.equal(d09Mod.register(deferredTarget), false);
  assert.ok(listeners.has(':storyready.CEYanlingPresets_D09'), 'must bind :storyready.CEYanlingPresets_D09 fallback listener');

  deferredTarget.setup.CEYanlingPresets = freshPresets;
  listeners.get(':storyready.CEYanlingPresets_D09')();
  assert.equal(freshPresets.byDomain('D09').length, d09Mod.presets.length);
  assert.equal(listeners.has(':storyready.CEYanlingPresets_D09'), false, 'must clean up :storyready listener after mount');
});

test('D09 Slice 3: every play_scene_passage exists verbatim in DoL 0.5.13.8 and every trigger_event_entry matches CE_StoryCatalog eventId & verified defaultMode', () => {
  assert.ok(fs.existsSync(DOL_SOURCE_GAME_DIR), `DoL 0.5.13.8 source tree must exist at ${DOL_SOURCE_GAME_DIR}`);
  const dolPassages = collectAllDolPassages(DOL_SOURCE_GAME_DIR);
  const catalog = loadFresh('scripts/CE_StoryCatalog.js');
  const recipeSchema = loadFresh('scripts/CE_StoryRecipeSchema.js');
  const catalogById = new Map(catalog.EVENTS.map(e => [e.eventId, e]));
  const d09Mod = loadFresh('scripts/CE_YanlingPresets_D09.js');

  let directPassageCount = 0;
  let catalogEventCount = 0;

  for (const preset of d09Mod.presets) {
    const steps = Array.isArray(preset.steps) ? preset.steps : [];
    for (const step of steps) {
      if (step.blockId === 'play_scene_passage') {
        directPassageCount += 1;
        const passage = step.params?.passage || step.params?.poolPin?.passage;
        assert.ok(passage, `${preset.id}: play_scene_passage must specify passage`);
        assert.ok(dolPassages.has(passage), `${preset.id}: passage "${passage}" not found verbatim in DoL 0.5.13.8`);
      } else if (step.blockId === 'trigger_event_entry') {
        catalogEventCount += 1;
        const eventId = step.params?.eventId;
        assert.ok(eventId, `${preset.id}: trigger_event_entry must specify eventId`);
        const entry = catalogById.get(eventId);
        assert.ok(entry, `${preset.id}: eventId "${eventId}" not found verbatim in CE_StoryCatalog.js`);
        assert.equal(
          step.params?.mode,
          entry.defaultMode,
          `${preset.id}: trigger_event_entry mode "${step.params?.mode}" must match CE_StoryCatalog verified defaultMode "${entry.defaultMode}" for "${eventId}"`,
        );
        const norm = recipeSchema.normalizeRecipe(entry);
        const val = recipeSchema.validateRecipe(norm);
        assert.equal(val.valid, true, `${preset.id}: catalog recipe "${eventId}" failed schema validation: ${val.errors.join('; ')}`);
      }
    }
  }

  assert.ok(directPassageCount >= 8, 'D09 should include verified direct DoL 0.5.13.8 passages');
  assert.ok(catalogEventCount >= 25, 'D09 should include verified CE_StoryCatalog event entries across all 12 careers');
});

test('D09 Slice 4: every action preset executes cleanly in fake host, instant presets cleanly Undo, and scene-jump presets enforce combat guardrail', () => {
  const d09Mod = loadFresh('scripts/CE_YanlingPresets_D09.js');
  const actionPresets = d09Mod.presets.filter(p => p.kind === 'action');
  assert.ok(actionPresets.length >= 40);

  for (const preset of actionPresets) {
    const env = buildD09Harness();
    const { host, runtime, Presets, playedPassages, launchedRecipes } = env;
    const beforeSnapshot = JSON.stringify(host.State.variables);
    const payload = Presets.toYanlingPayload(preset);
    payload.id = preset.id;

    if (preset.executionKind === 'instant') {
      const res = runtime.executeAction(payload, { host });
      assert.equal(res.ok, true, `Instant action "${preset.id}" failed: ${res.error}`);
      assert.equal(res.executionKind, 'instant');
      assert.equal(res.undoable, true, `Instant action "${preset.id}" must be undoable`);

      // Verify DoL core structured objects were NEVER corrupted
      assert.equal(typeof host.State.variables.docks, 'object');
      assert.equal(typeof host.State.variables.docks.dailyHours, 'object');
      assert.equal(typeof host.State.variables.brothelshowdata, 'object');
      assert.equal(typeof host.State.variables.brothelshowdata.counts, 'object');
      assert.equal(typeof host.State.variables.danceStudio, 'object');
      assert.equal(typeof host.State.variables.wardrobes, 'object');
      assert.equal(typeof host.State.variables.worn, 'object');
      assert.equal(typeof host.State.variables.player, 'object');

      const undoRes = runtime.undoLastAction(host);
      assert.equal(undoRes.ok, true, `Undo failed for "${preset.id}": ${undoRes.error}`);
      assert.equal(JSON.stringify(host.State.variables), beforeSnapshot, `Undo did not fully restore state for "${preset.id}"`);
    } else {
      assert.equal(preset.executionKind, 'scene-jump');

      // Combat guardrail blocks unconfirmed jump
      host.State.variables.combat = 1;
      const blocked = runtime.executeAction(payload, { host, confirmed: false });
      assert.equal(blocked.ok, false, `Scene-jump "${preset.id}" must require confirmation during combat`);
      assert.equal(blocked.needsConfirmation, true);
      assert.equal(blocked.confirmReason, 'combat');

      // Confirmed execution outside combat
      host.State.variables.combat = 0;
      const res = runtime.executeAction(payload, { host, confirmed: true });
      assert.equal(res.ok, true, `Scene-jump action "${preset.id}" failed: ${res.error}`);
      assert.equal(res.executionKind, 'scene-jump');
      assert.equal(res.undoable, false, `Scene-jump "${preset.id}" must not claim single-step Undo`);
      assert.ok(
        playedPassages.length > 0 || launchedRecipes.length > 0,
        `Scene-jump "${preset.id}" must trigger Engine.play or CEStoryRecipeRunner.launch`,
      );
    }
  }
});

test('D09 Slice 5: deep behavioral checks and Day-1 fresh-save safety when brothelVending, photo, pound, and per_npc.manager start undefined', () => {
  // 1. Day-1 fresh-save safety for brothelVending, photo, and pound (start undefined -> clean init -> clean Undo back to undefined)
  {
    const env = buildD09Harness();
    const { host, runtime, Presets } = env;
    delete host.State.variables.brothelVending;
    delete host.State.variables.photo;
    delete host.State.variables.pound;
    delete host.State.variables.brothel_escortjob;

    // Brothel machine + vending
    const vmRes = Presets.executeOrEnablePreset('yl_d09_brothel_machine_and_vending_max', { host, runtime });
    assert.equal(vmRes.ok, true);
    assert.equal(host.State.variables.brothel_machine_repair, 3);
    assert.equal(host.State.variables.brothelVending.status, 'set');
    assert.equal(host.State.variables.brothelVending.products, 3);
    assert.equal(host.State.variables.brothelVending.condoms, 200);
    assert.equal(host.State.variables.brothelVending.lube, 200);
    assert.equal(host.State.variables.brothelVending.weeksEmpty, 0);
    assert.equal(host.State.variables.brothel_escortjob, undefined, 'must never synthesize partial brothel_escortjob without DateTime');
    assert.equal(runtime.undoLastAction(host).ok, true);
    assert.equal(host.State.variables.brothelVending, undefined);

    // Photography studio + 250 flyers
    const phRes = Presets.executeOrEnablePreset('yl_d09_photo_studio_and_flyers_prep', { host, runtime });
    assert.equal(phRes.ok, true);
    assert.equal(host.State.variables.photo_known, 2);
    assert.equal(host.State.variables.photo.audienceSize, 1);
    assert.equal(host.State.variables.photo_flyers, 250);
    assert.ok(host.State.variables.nikiSeen.includes('photo'));
    assert.equal(runtime.undoLastAction(host).ok, true);
    assert.equal(host.State.variables.photo, undefined);

    // Pound Alpha & liberation
    const pdRes = Presets.executeOrEnablePreset('yl_d09_pound_alpha_and_liberation_prep', { host, runtime });
    assert.equal(pdRes.ok, true);
    assert.equal(host.State.variables.pound.status, 100);
    assert.equal(host.State.variables.pound.progress, 4);
    assert.deepEqual(host.State.variables.pound.tasks, ['sweep', 'feed', 'brush', 'walk']);
    assert.equal(runtime.undoLastAction(host).ok, true);
    assert.equal(host.State.variables.pound, undefined);
  }

  // 2. Cafe chef renovation readiness & Sam NPC sync
  {
    const { host, runtime, Presets } = buildD09Harness();
    const res = Presets.executeOrEnablePreset('yl_d09_cafe_waiter_and_chef_unlock', { host, runtime });
    assert.equal(res.ok, true);
    assert.equal(host.State.variables.oceanbreezejob, 1);
    assert.equal(host.State.variables.chef_state, 8);
    assert.equal(host.State.variables.bun_value, 10000);
    assert.equal(host.State.variables.bun_cut, 0.3);
    assert.equal(host.State.variables.chef_sus, 0);
    assert.equal(host.C.npc.Sam.init, 1);
    assert.equal(host.C.npc.Sam.love, 35);
  }

  // 3. Docks career preserves dailyHours structure + sets regional rep 6 to 100 + Pub Crawl quiz trigger
  {
    const { host, runtime, Presets, playedPassages } = buildD09Harness();
    const prepRes = Presets.executeOrEnablePreset('yl_d09_docks_career_rep_and_heist_prep', { host, runtime });
    assert.equal(prepRes.ok, true);
    assert.equal(host.State.variables.docks.hired, true);
    assert.equal(host.State.variables.docks.status, 100);
    assert.equal(host.State.variables.docks.wage, 2500);
    assert.equal(host.State.variables.docks.fakeID, 'shown');
    assert.equal(host.State.variables.docks.dailyHours.shift.total, 0);

    const quizRes = Presets.executeOrEnablePreset('yl_d09_docks_pub_crawl_quiz_direct', { host, runtime, confirmed: true });
    assert.equal(quizRes.ok, true);
    assert.equal(host.State.variables.rng, 95);
    assert.equal(playedPassages.at(-1), 'Docks Pub Crawl');
  }

  // 4. Spa tired client uses strict pool-pin for Idle Hands feat
  {
    const { host, runtime, Presets, launchedRecipes } = buildD09Harness();
    const spaRes = Presets.executeOrEnablePreset('yl_d09_spa_work_tired_client_direct', { host, runtime, confirmed: true });
    assert.equal(spaRes.ok, true);
    assert.equal(host.State.variables.skulduggerydifficulty, 0);
    assert.equal(host.State.variables.eventPoolOverride, 'spa_tired');
    assert.equal(launchedRecipes.length, 1);
    assert.equal(launchedRecipes[0].recipe.trigger.kind, 'pool-pin');
    assert.equal(launchedRecipes[0].recipe.trigger.pinId, 'spa_tired');
    assert.equal(launchedRecipes[0].recipe.trigger.poolPassage, 'Spa Work Start');
  }

  // 5. Office prep leaves per_npc.manager untouched on Day 1 + unlocks officeBuilding wardrobe
  {
    const { host, runtime, Presets } = buildD09Harness();
    const offRes = Presets.executeOrEnablePreset('yl_d09_office_temp_agency_master_prep', { host, runtime });
    assert.equal(offRes.ok, true);
    assert.equal(host.State.variables.officejobintro, 1);
    assert.equal(host.State.variables.officecomplaints, 0);
    assert.equal(host.State.variables.managerLove, 120);
    assert.equal(host.State.variables.wardrobes.officeBuilding.unlocked, true);
    assert.equal(host.State.variables.per_npc.manager, undefined, 'must not fabricate broken partial per_npc.manager');
  }
});

test('D09 Slice 6: every watcher reads safely on populated and empty hosts without throwing', () => {
  const { d09Mod, Registry, host } = buildD09Harness({
    V: {
      docks: { status: 85, suspicion: 0, pub: { count: 1, cooldown: 0 }, quiz: { bet: 'money', home: 0, away: 0 }, dailyHours: { shift: {}, overtime: {} }, slave: {} },
      chef_sus: 25,
      brothelshowdata: { counts: { agreed: 1, done: 1 }, type: 'swarm', intro: 2, done: false, missed: false },
      brothelVending: { status: 'set', products: 3, condoms: 140, lube: 120, condomsSold: 5, lubeSold: 3, condomsToRefill: 60, lubeToRefill: 80, weeksRent: 1, weeksEmpty: 0 },
      officecomplaints: 2,
      photo_flyers: 160,
      danceskill: 850,
    },
  });
  const watchers = d09Mod.presets.filter(p => p.kind === 'watcher');
  assert.ok(watchers.length >= 6, 'D09 should provide meaningful career state watchers');

  const emptyHost = createFakeHost({ V: {} });
  for (const w of watchers) {
    const rPop = Registry.readMetric(w.metric, host);
    assert.equal(rPop.ok, true, `Watcher "${w.id}" failed on populated host: ${rPop.error}`);
    assert.equal(rPop.missing, false, `Watcher "${w.id}" unexpectedly missing on populated host`);

    const rEmpty = Registry.readMetric(w.metric, emptyHost);
    assert.equal(rEmpty.ok, true, `Watcher "${w.id}" threw or errored on empty host: ${rEmpty.error}`);
  }
});

test('D09 Slice 7: every auto-guard validates, ignores healthy/Day-1 state, pauses in sandbox, fires cleanly, clears trigger, and preserves manual Undo', () => {
  const { d09Mod } = buildD09Harness();
  const guards = d09Mod.presets.filter(p => p.kind === 'guard');
  assert.ok(guards.length >= 4, 'D09 should provide career auto-guards');

  // Day-1 check: brothelVending undefined must NOT trigger auto-restock guard
  {
    const day1 = buildD09Harness();
    delete day1.host.State.variables.brothelVending;
    const vmGuard = d09Mod.presets.find(p => p.id === 'yl_d09_guard_brothel_vending_auto_restock');
    const rule = day1.Presets.toYanlingPayload(vmGuard);
    rule.id = vmGuard.id;
    const evalDay1 = day1.runtime.evaluateGuard(rule, day1.host);
    assert.equal(evalDay1.ok, true);
    assert.equal(evalDay1.matched, false, 'vending restock guard must not fire on Day-1 before vending machine exists');
  }

  for (const g of guards) {
    const env = buildD09Harness();
    const { host, runtime, Presets } = env;
    const rule = Presets.toYanlingPayload(g);
    rule.id = g.id;
    assert.equal(runtime.canRegisterGuard(rule, host), true, `Guard "${g.id}" must pass canRegisterGuard`);

    // Healthy baseline -> must NOT match
    const evalUnmet = runtime.evaluateGuard(rule, host);
    assert.equal(evalUnmet.ok, true);
    assert.equal(evalUnmet.matched, false, `Guard "${g.id}" should not match healthy baseline state`);

    // Record manual Undo entry BEFORE guard runs
    const manualRes = Presets.executeOrEnablePreset('yl_d09_spa_masseur_and_steal_prep', { host, runtime });
    assert.equal(manualRes.ok, true);
    assert.equal(runtime.canUndo(), true);

    // Trigger hazard state for this guard
    if (g.id === 'yl_d09_guard_briar_punishment_clear') {
      host.State.variables.briarPunishment = 3;
      host.State.variables.brothelshowdata.missed = true;
    } else if (g.id === 'yl_d09_guard_office_complaints_and_docks_suspicion_clear') {
      host.State.variables.officecomplaints = 4;
      host.State.variables.docks.suspicion = 5;
      host.State.variables.dock_security = 4;
    } else if (g.id === 'yl_d09_guard_cafe_chef_suspicion_clear') {
      host.State.variables.chef_sus = 45;
      host.State.variables.daily.chef_sus = true;
    } else if (g.id === 'yl_d09_guard_brothel_vending_auto_restock') {
      host.State.variables.brothelVending.condoms = 10;
      host.State.variables.brothelVending.lube = 5;
      host.State.variables.brothelVending.weeksEmpty = 2;
    }

    // Scene Sandbox active -> must auto-pause with zero mutation
    host.setup.CEStorySandbox._active = true;
    const pausedRun = runtime.runGuards(g.trigger, { host, rules: [rule] });
    assert.equal(pausedRun.skipped, true);
    assert.equal(pausedRun.reason, 'sandbox_paused');
    assert.equal(pausedRun.fired.length, 0);

    // Outside Sandbox -> matches and fires cleanly
    host.setup.CEStorySandbox._active = false;
    const evalMet = runtime.evaluateGuard(rule, host);
    assert.equal(evalMet.ok, true);
    assert.equal(evalMet.matched, true, `Guard "${g.id}" must match triggered hazard state`);

    runtime.resetPassageGuardState();
    const runRes = runtime.runGuards(g.trigger, { host, rules: [rule] });
    assert.equal(runRes.ok, true);
    assert.equal(runRes.fired.length, 1, `Guard "${g.id}" should fire once`);
    assert.equal(runRes.fired[0].ok, true, `Guard "${g.id}" execution failed: ${runRes.fired[0].error}`);

    // Re-evaluate after guard fired -> condition cleared!
    const afterEval = runtime.evaluateGuard(rule, host);
    assert.equal(afterEval.matched, false, `Guard "${g.id}" must clear its own trigger condition`);

    // Manual Undo buffer MUST remain intact
    assert.equal(runtime.canUndo(), true, `Guard "${g.id}" must never clobber manual action Undo buffer`);
  }
});
