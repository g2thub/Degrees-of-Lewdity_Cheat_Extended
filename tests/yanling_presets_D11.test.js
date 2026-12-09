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

const VERIFIED_D11_PASSAGES = new Set([
  'Mine Diamond',
]);

function loadFresh(relPath) {
  const full = path.join(ROOT, relPath);
  delete require.cache[full];
  return require(full);
}

function collectDolPassages(gameDir) {
  const passages = new Set();
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith('.twee')) {
        const text = fs.readFileSync(full, 'utf8');
        for (const line of text.split(/\r?\n/)) {
          if (!line.startsWith('::')) continue;
          const raw = line.slice(2).trim();
          if (!raw) continue;
          const bracketIdx = raw.indexOf('[');
          const name = (bracketIdx >= 0 ? raw.slice(0, bracketIdx) : raw).trim();
          if (name) passages.add(name);
        }
      }
    }
  };
  walk(gameDir);
  return passages;
}

function createPopulatedD11State() {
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
    init: 1,
    love: 20,
    lust: 10,
    dom: 0,
    rage: 15,
    trust: 10,
    jealousy: 10,
    trauma: 0,
  }));
  const cNpc = {};
  for (const obj of NPCName) cNpc[obj.nam] = obj;

  const V = {
    passage: 'Bedroom',
    location: 'home',
    combat: 0,
    enemyno: 0,
    timeStamp: Math.floor(Date.UTC(2022, 8, 4, 12, 0, 0) / 1000),
    weather: 'clear',
    moonstate: 0,
    moonEvent: false,
    pain: 10,
    stress: 500,
    stressmax: 10000,
    trauma: 400,
    traumamax: 5000,
    tiredness: 100,
    arousal: 200,
    arousalmax: 10000,
    control: 500,
    controlmax: 1000,
    purity: 800,
    awareness: 200,
    drunk: 0,
    drugged: 0,
    hallucinogen: 0,
    oxygen: 1200,
    oxygenmax: 1200,
    hunger: 300,
    money: 10000,
    prof: { pickaxe: 0 },
    wardrobes: {
      edensCabin: { unlocked: false },
      avery_mansion: { unlocked: false },
    },
    museumAntiques: {
      antiques: {
        antiquegoldcompass: 'notFound',
        antiquepurplediamond: 'notFound',
      },
      paintings: {
        paintingsnake: 'notFound',
        paintingward: 'notFound',
      },
      museumCount: 0,
      maxCount: 67,
    },
    museum_paintings_intro: false,
    hcEndings: [],
    per_npc: {
      relaxed_guard: { name: 'Alex', name_known: 0 },
      anxious_guard: { name: 'Sam', name_known: 0 },
      veteran_guard: { name: 'Pat', name_known: 0 },
      methodical_guard: { name: 'Morgan', name_known: 0 },
      scarred_inmate: { name: 'Riley', name_known: 0 },
      tattooed_inmate: { name: 'Casey', name_known: 0 },
    },
    prison_intro: 0,
    prison_wren_intro: 0,
    prison_wren_boat_intro: 0,
    prison: {
      guards: 40,
      inmates: 15,
      hope: 10,
      reb: 10,
      cell_trouble: 2,
      prayer_trouble: 0,
      relaxed: 10,
      anxious: 10,
      veteran: 10,
      methodical: 10,
      scarred: 10,
      tattooed: 10,
      punishments: ['free use', 'nude', 'blindfold', 'topless', 'leash', 'underwear', 'cuffs', 'bottomless', 'gag', 'bindings', 'rut'],
      active_punishments: ['cuffs'],
      punishment_intro: 0,
      attention: 25,
      attention_level: 1,
      scarred_level: 0,
      tattooed_level: 0,
      job: 'laundry',
      shock: 1,
      teeth: 5,
      pills: 0,
      medical_intro: 0,
      spire_intro: 0,
      hours_worked: 3,
      work_check: 1,
      kylar: 0,
      morning: 1,
      time: 14,
      tunnel: 0,
      poster: '',
      hammer: 0,
      rope: 0,
      watchers_friend: 0,
      protection: 0,
    },
    asylumstatus: 30,
    suspicion: 40,
    asylumsuspicion: 40,
    asylumkeycard: 0,
    asylumbound: 1,
    asylumdistracted: 0,
    asylummedicated: 1,
    asylum_office: 1,
    asylum_garden: 1,
    asylum_tunnels: 1,
    asylum_mirror: 1,
    asylum_mirror_small: 0,
    asylum_mirror_medium: 0,
    asylum_mirror_large: 1,
    undergroundbrothel: {
      active: true,
      time: 2,
      timepass: true,
      water: 10,
      escape: 4,
      robin: false,
      robinSpoke: true,
      robinTalk: 0,
      robinTopics: { cold: 'undiscussed', lonely: 'undiscussed', dark: 'undiscussed', scared: 'undiscussed', touch: 'undiscussed' },
    },
    livestock: {
      intro: true,
      obey: 35,
      muzzle: true,
      noise: true,
      pride: 0,
      seen: [],
      dig: { fence: 2, barn: 1 },
      horse: {},
      jobs: {},
      lock: { intro: false, keys: false, unlocked: false, cooldown: 1 },
      winter: { active: false, exam: false, trigger: 0 },
    },
    farm: {
      aggro: 10,
      beasts: { horses: 5, pigs: 5, cattle: 5, dogs: 5 },
    },
    moor_hunt: 0,
    mine: {
      hope: 10,
      bomb: { parts: 1, progress: 2 },
      job: { list: ['mining', 'minecarts', 'cleaning'], mining: { shackle: 8 }, cleaning: {} },
      favor: { job: {}, night: 0 },
      distraction: { minecarts: 3, mining: 3, night: 3 },
      setup: { map: 0, weapons: 0, lantern: 0, dust: 0 },
      tunnel: { intro: 0, collapse: 0, diamond: 0 },
      gemPool: [],
      song: 0,
    },
    sewersintro: 0,
    sewerschased: 0,
    sewerschasedstep: 0,
    sewersevent: 2,
    smuggler_pub_known: 0,
    pirate_intro: 0,
    pirate_rank: 0,
    pirate_status: 25,
    pirate_watch: 40,
    pirate_journey: 7,
    island: {
      home: 'rocky_hillock',
      rocky_hillock: { space: 1, space_used: 0 },
      waterfall: { space: 3, space_used: 0 },
      gulch: { space: 5, space_used: 0 },
      walnut: 2,
      walnut_dried: 0,
      explore_count: 1,
      explore_locations: ['shore'],
      wood: 3,
      tide: 1,
      tide_distance: 0,
      hide: 1,
      explore: 'none',
      raft: 10,
    },
    islander_mask: 10,
    islander_language: 10,
    spear_vessel: '',
    wolfpacktrust: 10,
    wolfpackfear: 5,
    wolfpackharmony: 8,
    wolfpackferocity: 6,
    wolfpackleader: 0,
    syndromewolves: 0,
    wolfpackpoisoned: 0,
    syndromebird: 0,
    birdFly: 0,
    bird: {
      lock: 1,
      rope: 0,
      clean: 5,
      lurkersEaten: 0,
      loot: { lurker: 100, trash: 0, valuables: 0, food: 0, clothes: 0 },
      state: 'hunting',
      timer: 20,
      syndrome: 10,
      injured: 0,
      hunts: { unlocked: false, lurkers: false, materials: false, valuables: false, estate: false },
      materials: { wood: 0, fabric: 0, sticks: 0, leaves: 0, junk: 0, lurkers: 0, leather: 0, feathers: 0, valuables: {} },
      upgrades: { mirror: 0, tools: 0, tarp: 0, telescope: 0, shelter: 1, nest: 0, firepit: 0, pot: 0, rack: 0, snare: 0, decor: 0, wardrobe: 0 },
    },
    pound: {
      status: 20,
      sneak: 0,
      progress: 1,
      door: 0,
      tasks: [],
    },
    stray_happiness: 30,
    tentnorth: 3,
    tenteast: -2,
    tentportalnorth: -5,
    tentportaleast: 4,
    tentacle_forest_time: 30,
    tentacle_forest_lurker: [],
    possessed: false,
    wraith: { init: 1, state: 'haunt', hunt: 2, timer: 5 },
    wraithPrison: { timer: 10, timePassed: 10, search: 0, state: 'present', possession: true, masturbation: false, vision: false },
    monsterTowerSleep: 50,
    monsterTowerView: 0,
    monsterTowerSheet: 2,
    syndromeeden: 0,
    edenfreedom: 0,
    edendays: 3,
    edenCagedEscape: true,
    edenPreyEscaped: true,
    edenCaged: { escape: 1, days: 0 },
    edengarden: 0,
    edenshrooms: 0,
    edenspring: 0,
    edenroof: 0,
    edencollarremove: 0,
    kylar_abduction_binds: 80,
    kylar_abduction_grass: 1,
    kylar_abduction_knife: 2,
    avery_mansion: {
      version: 5,
      pool: 0, kitchen: 0, lounge: 0, display: 0, bedroom: 0,
      bathroom: 0, dining: 0, garden: 0, study: 0, garage: 0,
      jobs: [],
      schedule: 'away',
      state: 'normal',
      days: 0,
      days_absent: 0,
      walk_cycle: 0,
      display_antiques: 0,
      food: 'hamburger',
      food_last: 'none',
      date_ready: false,
      date_seen: false,
      party_state: 'waiting',
      guest: 'Bailey',
      landry: 0,
      vault_progress: 10,
      study_secret: 0,
      rage: { work: true, apologetic: true, dinner_missed: 2, dinner_done: 0, dinner_wrong: false, assess: 0, timer: 0 },
      fox: { progress: 0, known: false },
      kitchen_stock: { normal: ['salt'], requested: [] },
      kitchen_made: 0,
      recipe: [],
      attend: {},
    },
    avery_dungeon: { tool: 'whip', timer: 30 },
    avery_tower: { progress: 25, effects: ['theft'], stage: 0, intro: 0 },
    daily: {
      avery: {
        housekeeping_events: {},
        morning_bath: 'done',
        talk: { ignore: false, limit: false, flirt: false, seduce: false, annoyed: 0, chat: 0, chat_limit: 3 },
        ask: { science: false, maths: false, play: false },
      },
    },
    NPCName,
    NPCNameList: namedNpcs.slice(),
  };

  return { V, namedNpcs, cNpc };
}

function createYanlingHarness(customState) {
  const schema = loadFresh('scripts/CE_YanlingSchema.js');
  const registry = loadFresh('scripts/CE_YanlingRegistry.js');
  const runtimeApi = loadFresh('scripts/CE_YanlingRuntime.js');
  const storeApi = loadFresh('scripts/CE_YanlingStore.js');
  const presetsApi = loadFresh('scripts/CE_YanlingPresets.js');
  const catalog = loadFresh('scripts/CE_StoryCatalog.js');
  const d11Mod = loadFresh('scripts/CE_YanlingPresets_D11.js');

  const populated = customState || createPopulatedD11State();
  const launchedEvents = [];
  const validPassages = new Set([
    'Bedroom',
    'Orphanage',
    ...VERIFIED_D11_PASSAGES,
  ]);
  for (const ev of catalog.EVENTS) {
    if (ev.trigger?.passage) validPassages.add(ev.trigger.passage);
    if (ev.trigger?.poolPassage) validPassages.add(ev.trigger.poolPassage);
  }

  const host = createFakeHost({
    V: populated.V,
    passages: Array.from(validPassages),
    globals: {
      C: { npc: populated.cNpc },
      Weather: { bloodMoon: false, name: 'clear', temperature: 18 },
    },
  });

  host.setup.NPCNameList = populated.namedNpcs.slice();
  host.setup.CEStoryCatalog = catalog;
  host.setup.CEStoryRecipeRunner = {
    launch(recipe, opts) {
      launchedEvents.push({ eventId: recipe.eventId, mode: opts?.mode || 'live', trigger: recipe.trigger });
      return { ok: true, targetPassage: recipe.trigger?.passage || recipe.trigger?.poolPassage || recipe.eventId };
    },
  };
  host.setup.CEStorySandbox = {
    active: false,
    isActive() {
      return this.active;
    },
  };

  schema.register(host.context);
  registry.register(host.context);
  presetsApi.register(host.context);
  const store = storeApi.createStore({
    storage: createStorage(),
    schema,
    registry,
  });
  host.setup.CEYanlingStore = store;
  const runtime = runtimeApi.createRuntime({
    host: host.context,
    schema,
    registry,
    store,
  });
  host.setup.CEYanlingRuntime = runtime;

  const regRes = presetsApi.registerDomain('D11', d11Mod.presets, { registry });

  return {
    host,
    schema,
    registry,
    runtime,
    store,
    presetsApi,
    catalog,
    d11Mod,
    regRes,
    launchedEvents,
  };
}

test('D11 Slice 1: 5-source static auditor passes 100% for domain D11 and boot.json registers CE_YanlingPresets_D11.js in alphabetical order', () => {
  const stdout = execFileSync(
    process.execPath,
    [path.join(ROOT, 'tools/audit_yanling_5source.js'), '--domain', 'D11'],
    { encoding: 'utf8' },
  );
  assert.match(stdout, /PASS \[domain D11\]: 100% coverage/);

  const boot = readJson('boot.json');
  const list = boot.scriptFileList;
  const presetsIdx = list.indexOf('scripts/CE_YanlingPresets.js');
  const d11Idx = list.indexOf('scripts/CE_YanlingPresets_D11.js');
  const uiIdx = list.indexOf('scripts/CE_YanlingUI.js');
  assert.ok(presetsIdx >= 0, 'boot.json must include scripts/CE_YanlingPresets.js');
  assert.ok(d11Idx > presetsIdx, 'scripts/CE_YanlingPresets_D11.js must load after CE_YanlingPresets.js');
  assert.ok(d11Idx < uiIdx, 'scripts/CE_YanlingPresets_D11.js must load before CE_YanlingUI.js');

  const domainPresetScripts = list.filter(f => /^scripts\/CE_YanlingPresets_D\d+[A-Z]?\.js$/.test(f));
  const sortedDomainScripts = domainPresetScripts.slice().sort();
  assert.deepEqual(domainPresetScripts, sortedDomainScripts, 'domain preset scripts in boot.json must remain sorted');
});

test('D11 Slice 2: module exports, deferred :storyready registration, schema validation, unique yl_d11_* IDs, and clone-to-custom work for every preset', () => {
  const { d11Mod, regRes, presetsApi, schema, registry, store, host } = createYanlingHarness();
  assert.equal(d11Mod.domainId, 'D11');
  assert.ok(Array.isArray(d11Mod.presets) && d11Mod.presets.length >= 40, 'D11 should cover all 12 captivity loops, character captivities, and endgames');
  assert.equal(regRes.ok, true, `registerDomain rejected: ${JSON.stringify(regRes)}`);
  assert.equal(regRes.registeredCount, d11Mod.presets.length);
  assert.deepEqual(regRes.rejected, []);
  assert.deepEqual(regRes.skippedDuplicates, []);

  // Verify deferred :storyready browser registration in VM sandbox
  const deferredHost = createFakeHost();
  deferredHost.runScript('scripts/CE_YanlingPresets_D11.js');
  const freshPresets = loadFresh('scripts/CE_YanlingPresets.js');
  freshPresets.register(deferredHost.context);
  deferredHost.trigger(':storyready');
  assert.equal(
    deferredHost.setup.CEYanlingPresets.byDomain('D11').length,
    d11Mod.presets.length,
    'deferred :storyready mount must register all D11 presets',
  );

  const seenIds = new Set();
  const kinds = new Set();
  for (const preset of d11Mod.presets) {
    assert.match(preset.id, /^yl_d11_[a-z0-9_]+$/, `preset id must use yl_d11_* prefix: ${preset.id}`);
    assert.equal(seenIds.has(preset.id), false, `duplicate preset id: ${preset.id}`);
    seenIds.add(preset.id);
    assert.equal(preset.domainId, 'D11');
    kinds.add(preset.kind);
    assert.ok(typeof preset.title === 'string' && preset.title.trim().length > 0, `${preset.id} needs Chinese title`);
    assert.ok(typeof preset.description === 'string' && preset.description.trim().length > 0, `${preset.id} needs description`);
    assert.ok(Array.isArray(preset.tags) && preset.tags.length > 0, `${preset.id} needs searchable Chinese tags`);

    const payload = presetsApi.toYanlingPayload(preset);
    const valRes = schema.validateYanling(payload, registry);
    assert.equal(valRes.ok, true, `schema validation failed for ${preset.id}: ${valRes.errors.join('; ')}`);

    const summary = presetsApi.summarizePreset(preset, { schema, registry });
    assert.ok(typeof summary === 'string' && summary.trim().length >= 4, `empty summary for ${preset.id}`);

    const cloned = presetsApi.cloneToCustomYanling(preset.id, { host: host.context, store });
    assert.equal(cloned.ok, true, `cloneToCustomYanling failed for ${preset.id}: ${JSON.stringify(cloned.errors)}`);
    assert.equal(cloned.item.sourcePresetId, preset.id);
    assert.equal(cloned.item.kind, preset.kind);
  }
  assert.equal(kinds.has('action'), true);
  assert.equal(kinds.has('watcher'), true);
  assert.equal(kinds.has('guard'), true);
});

test('D11 Slice 3: every play_scene_passage exists verbatim in DoL 0.5.13.8 and every trigger_event_entry matches CE_StoryCatalog verified defaultMode', () => {
  const { d11Mod, catalog } = createYanlingHarness();
  const catalogById = new Map(catalog.EVENTS.map(ev => [ev.eventId, ev]));
  const dolPassages = fs.existsSync(DOL_SOURCE_GAME_DIR) ? collectDolPassages(DOL_SOURCE_GAME_DIR) : null;

  let scenePassageCount = 0;
  let storyEventCount = 0;

  for (const preset of d11Mod.presets) {
    if (!Array.isArray(preset.steps)) continue;
    for (const step of preset.steps) {
      if (step.blockId === 'play_scene_passage') {
        scenePassageCount += 1;
        const passage = String(step.params?.passage || '').trim();
        assert.ok(passage.length > 0, `${preset.id} play_scene_passage missing passage`);
        assert.equal(VERIFIED_D11_PASSAGES.has(passage), true, `${preset.id} passage not in verified D11 allowlist: ${passage}`);
        if (dolPassages) {
          assert.equal(dolPassages.has(passage), true, `${preset.id} passage not found verbatim in DoL 0.5.13.8: ${passage}`);
        }
      } else if (step.blockId === 'trigger_event_entry') {
        storyEventCount += 1;
        const eventId = String(step.params?.eventId || '').trim();
        const entry = catalogById.get(eventId);
        assert.ok(entry, `${preset.id} references unknown CE_StoryCatalog eventId: ${eventId}`);
        assert.equal(
          step.params?.mode,
          entry.defaultMode,
          `${preset.id} mode (${step.params?.mode}) must match CE_StoryCatalog verified defaultMode (${entry.defaultMode}) for ${eventId}`,
        );
      }
    }
  }

  assert.ok(scenePassageCount >= 1, 'expected verified direct DoL 0.5.13.8 scene passage (Mine Diamond)');
  assert.ok(storyEventCount >= 20, 'expected verified CE_StoryCatalog event entries across all captivity loops & endgames');
});

test('D11 Slice 4: every instant action preset executes cleanly and Undoes back to prior state; every scene-jump enforces combat guardrail and triggers cleanly', () => {
  const d11Mod = loadFresh('scripts/CE_YanlingPresets_D11.js');
  const actionPresets = d11Mod.presets.filter(p => p.kind === 'action');
  assert.ok(actionPresets.length >= 30);

  for (const preset of actionPresets) {
    const { host, runtime, presetsApi, launchedEvents } = createYanlingHarness();
    const beforeV = structuredClone(host.V);
    const beforeBloodMoon = host.context.Weather.bloodMoon;

    if (preset.executionKind === 'instant') {
      const execRes = presetsApi.executeOrEnablePreset(preset.id, { host: host.context, runtime });
      assert.equal(execRes.ok, true, `instant preset ${preset.id} failed: ${execRes.error}`);
      assert.equal(execRes.executionKind, 'instant');
      assert.equal(execRes.undoable, true, `instant preset ${preset.id} must be undoable`);

      const undoRes = runtime.undoLastAction(host.context);
      assert.equal(undoRes.ok, true, `Undo failed for ${preset.id}: ${undoRes.error}`);
      assert.deepEqual(host.V, beforeV, `Undo must cleanly restore prior V state for ${preset.id}`);
      assert.equal(host.context.Weather.bloodMoon, beforeBloodMoon, `Undo must restore Weather.bloodMoon for ${preset.id}`);
    } else {
      host.V.combat = 1;
      const blocked = presetsApi.executeOrEnablePreset(preset.id, { host: host.context, runtime, confirmed: false });
      assert.equal(blocked.ok, false, `scene-jump preset ${preset.id} must guard against unconfirmed combat jump`);
      assert.equal(blocked.needsConfirmation, true, `scene-jump preset ${preset.id} must set needsConfirmation`);
      assert.equal(blocked.confirmReason, 'combat');

      const declined = presetsApi.executeOrEnablePreset(preset.id, {
        host: host.context,
        runtime,
        confirmed: false,
        confirmSceneJump: () => false,
      });
      assert.equal(declined.ok, false);
      assert.equal(declined.cancelled, true);

      host.V.combat = 0;
      const execRes = presetsApi.executeOrEnablePreset(preset.id, { host: host.context, runtime, confirmed: true });
      assert.equal(execRes.ok, true, `scene-jump preset ${preset.id} failed: ${execRes.error}`);
      assert.equal(execRes.executionKind, 'scene-jump');
      assert.equal(execRes.undoable, false);
      assert.ok(
        launchedEvents.length > 0 || host.playedPassages.length > 0,
        `scene-jump preset ${preset.id} must launch a catalog event or play a verified passage`,
      );
    }
  }
});

test('D11 Slice 5: behavioral verification of DoL 0.5.13.8 captivity loops, reworked mines, character captivities, endgames, and Day-1 fresh-save safety', () => {
  // 1. Prison breakout + 5 names
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    const repRes = presetsApi.executeOrEnablePreset('yl_d11_prison_reputation_and_names', { host: host.context, runtime });
    assert.equal(repRes.ok, true);
    assert.equal(host.V.prison.guards, 100);
    assert.equal(host.V.prison.inmates, 100);
    assert.equal(host.V.per_npc.scarred_inmate.name_known, 1);
    assert.equal(host.V.per_npc.veteran_guard.name_known, 1);

    const brkRes = presetsApi.executeOrEnablePreset('yl_d11_prison_breakout_and_sentence_prep', { host: host.context, runtime });
    assert.equal(brkRes.ok, true);
    assert.equal(host.V.prison.shock, 0);
    assert.equal(host.V.prison.tunnel, 120);
    assert.equal(host.V.prison.watchers_friend, 2);
    assert.equal(host.V.prison.teeth, 100);
    assert.equal(host.V.prison.time, 1);
  }

  // 2. Asylum full prep (both $suspicion and $asylumsuspicion synced + depths flags)
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    const res = presetsApi.executeOrEnablePreset('yl_d11_asylum_status_and_escape_prep', { host: host.context, runtime });
    assert.equal(res.ok, true);
    assert.equal(host.V.asylumstatus, 100);
    assert.equal(host.V.suspicion, 0);
    assert.equal(host.V.asylumsuspicion, 0);
    assert.equal(host.V.asylumkeycard, 1);
    assert.equal(host.V.asylum_office, 5);
    assert.equal(host.V.asylum_garden, 5);
    assert.equal(host.V.asylum_tunnels, 5);
    assert.equal(host.V.asylum_mirror, 4);
  }

  // 3. Reworked 0.5.13.8 Mines revolt + Rock Bottom tunnel
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    const res = presetsApi.executeOrEnablePreset('yl_d11_mines_revolt_and_deep_prep', { host: host.context, runtime });
    assert.equal(res.ok, true);
    assert.equal(host.V.mine.hope, 50);
    assert.equal(host.V.mine.bomb.progress, 10);
    assert.equal(host.V.mine.setup.map, 1);
    assert.equal(host.V.mine.setup.weapons, 1);
    assert.equal(host.V.mine.setup.lantern, 1);
    assert.equal(host.V.mine.tunnel.intro, 1);
    assert.equal(host.V.mine.tunnel.collapse, 11);
    assert.equal(host.V.mine.tunnel.diamond, 0);
  }

  // 4. Mysterious Island full exploration, throne, mask, gilded spear, raft
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    const res = presetsApi.executeOrEnablePreset('yl_d11_island_full_survival_and_escape_prep', { host: host.context, runtime });
    assert.equal(res.ok, true);
    assert.equal(host.V.island.explore_locations.length, 6);
    assert.equal(host.V.island.gulch.chair, 'advanced');
    assert.equal(host.V.islander_mask, 100);
    assert.equal(host.V.islander_language, 100);
    assert.equal(host.V.island.raft, 100);
    assert.equal(host.V.spear_vessel, 'held');
  }

  // 5. Hopeless Cycle painting + all 7 endings + Avery Skyscraper blood moon endgame
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    const hcRes = presetsApi.executeOrEnablePreset('yl_d11_endgame_hopeless_cycle_all_endings_prep', { host: host.context, runtime });
    assert.equal(hcRes.ok, true);
    assert.equal(host.V.museumAntiques.paintings.paintingsnake, 'museum');
    assert.deepEqual(host.V.hcEndings.slice().sort(), ['A', 'B', 'C', 'D', 'E', 'F', 'S']);

    const skyRes = presetsApi.executeOrEnablePreset('yl_d11_endgame_avery_skyscraper_prep', { host: host.context, runtime });
    assert.equal(skyRes.ok, true);
    assert.equal(host.V.avery_tower.progress, 100);
    assert.equal(host.V.avery_tower.stage, 3);
    assert.equal(host.V.moonEvent, true);
  }

  // 5b. Underground Brothel + Robin, Livestock + Equine Rescue, Sewers + Morgan, Pirates + Compass,
  //     Wolf Cave, Bird Tower, Dog Pound, Tentacle World, Ivory Prison, Monster Tower, Eden, Kylar, Avery Dungeon
  {
    const { host, runtime, presetsApi } = createYanlingHarness();

    assert.equal(presetsApi.executeOrEnablePreset('yl_d11_underground_dig_and_robin_prep', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.undergroundbrothel.escape, 19);
    assert.equal(host.V.undergroundbrothel.robin, true);

    assert.equal(presetsApi.executeOrEnablePreset('yl_d11_livestock_escape_and_horse_prep', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.livestock.obey, 100);
    assert.equal(host.V.livestock.lock.unlocked, true);
    assert.equal(host.V.livestock.dig.fence, 25);
    assert.equal(host.V.livestock.dig.barn, 25);
    assert.equal(host.V.farm.beasts.horses, 30);

    assert.equal(presetsApi.executeOrEnablePreset('yl_d11_sewers_morgan_escape_prep', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.sewerschased, 0);
    assert.equal(host.V.smuggler_pub_known, 1);

    assert.equal(presetsApi.executeOrEnablePreset('yl_d11_pirates_mate_and_compass_prep', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.pirate_rank, 1);
    assert.equal(host.V.pirate_status, 100);
    assert.equal(host.V.museumAntiques.antiques.antiquegoldcompass, 'found');

    assert.equal(presetsApi.executeOrEnablePreset('yl_d11_wolfpack_alpha_leader_prep', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.wolfpackleader, 1);
    assert.equal(host.V.wolfpackharmony, 20);
    assert.equal(host.V.wolfpackferocity, 20);

    assert.equal(presetsApi.executeOrEnablePreset('yl_d11_bird_tower_full_nest_and_escape_prep', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.syndromebird, 1);
    assert.equal(host.V.bird.lock, 0);
    assert.equal(host.V.bird.upgrades.decor, 5);
    assert.equal(host.V.bird.hunts.estate, 'unlocked');

    assert.equal(presetsApi.executeOrEnablePreset('yl_d11_pound_alpha_and_liberator_prep', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.pound.status, 100);
    assert.equal(host.V.pound.progress, 4);
    assert.equal(host.V.pound.door, 120000);

    assert.equal(presetsApi.executeOrEnablePreset('yl_d11_pound_runt_prep', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.pound.status, 0);

    assert.equal(presetsApi.executeOrEnablePreset('yl_d11_tentacle_world_portal_and_lurker_prep', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.tentnorth, 0);
    assert.equal(host.V.tentportalnorth, 0);
    assert.equal(host.V.tentacle_forest_lurker.includes('defeated'), true);

    assert.equal(presetsApi.executeOrEnablePreset('yl_d11_ivory_prison_escape_prep', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.wraithPrison.state, 'gone');
    assert.equal(host.V.possessed, false);

    assert.equal(presetsApi.executeOrEnablePreset('yl_d11_monster_tower_escape_prep', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.monsterTowerSleep, 110);
    assert.equal(host.V.monsterTowerSheet, 12);

    assert.equal(presetsApi.executeOrEnablePreset('yl_d11_eden_cabin_freedom_and_cage_prep', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.edenfreedom, 2);
    assert.equal(host.V.edenCagedEscape, false);
    assert.equal(host.context.C.npc.Eden.trust, 100);

    assert.equal(presetsApi.executeOrEnablePreset('yl_d11_kylar_abduction_escape_prep', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.kylar_abduction_binds, 0);
    assert.equal(host.V.kylar_abduction_grass, 2);

    assert.equal(presetsApi.executeOrEnablePreset('yl_d11_avery_dungeon_and_vault_prep', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.avery_mansion.study_secret, 1);
    assert.equal(host.V.avery_mansion.vault_progress, 100);
    assert.equal(host.V.avery_dungeon.tool, 'tickler');
  }

  // 6. Day-1 fresh-save safety when optional captivity objects start undefined (and Undo restores them to undefined)
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    const freshUndefinedKeys = [
      'prison', 'mine', 'island', 'pound', 'undergroundbrothel',
      'avery_mansion', 'avery_tower', 'avery_dungeon', 'wraithPrison', 'edenCaged',
    ];
    for (const k of freshUndefinedKeys) delete host.V[k];

    const freshCheckPresets = [
      'yl_d11_prison_breakout_and_sentence_prep',
      'yl_d11_mines_revolt_and_deep_prep',
      'yl_d11_island_full_survival_and_escape_prep',
      'yl_d11_pound_alpha_and_liberator_prep',
      'yl_d11_underground_dig_and_robin_prep',
      'yl_d11_avery_dungeon_and_vault_prep',
      'yl_d11_endgame_avery_skyscraper_prep',
      'yl_d11_ivory_prison_escape_prep',
      'yl_d11_eden_cabin_freedom_and_cage_prep',
    ];

    for (const pid of freshCheckPresets) {
      const execRes = presetsApi.executeOrEnablePreset(pid, { host: host.context, runtime });
      assert.equal(execRes.ok, true, `Day-1 fresh-save execution failed for ${pid}: ${execRes.error}`);
      // Verify schema-complete nested objects on fresh save
      if (pid === 'yl_d11_prison_breakout_and_sentence_prep') {
        assert.ok(Array.isArray(host.V.prison.punishments) && host.V.prison.punishments.length > 0);
        assert.ok(Array.isArray(host.V.prison.active_punishments));
      } else if (pid === 'yl_d11_mines_revolt_and_deep_prep') {
        assert.ok(Array.isArray(host.V.mine.job.list));
        assert.ok(Array.isArray(host.V.mine.gemPool));
      } else if (pid === 'yl_d11_island_full_survival_and_escape_prep') {
        assert.equal(typeof host.V.island.rocky_hillock.space, 'number');
        assert.equal(typeof host.V.island.waterfall.space, 'number');
        assert.equal(typeof host.V.island.gulch.space, 'number');
      } else if (pid === 'yl_d11_avery_dungeon_and_vault_prep') {
        assert.equal(typeof host.V.avery_mansion.rage, 'object');
        assert.equal(typeof host.V.avery_mansion.fox, 'object');
        assert.ok(Array.isArray(host.V.avery_mansion.jobs));
      }
      const undoRes = runtime.undoLastAction(host.context);
      assert.equal(undoRes.ok, true, `Day-1 fresh-save Undo failed for ${pid}: ${undoRes.error}`);
      for (const k of freshUndefinedKeys) {
        assert.equal(host.V[k], undefined, `Undo must restore ${k} back to undefined after ${pid}`);
      }
    }
  }
});

test('D11 Slice 6: every watcher reads safely on both populated and empty hosts without throwing', () => {
  const { d11Mod, registry, host } = createYanlingHarness();
  const watchers = d11Mod.presets.filter(p => p.kind === 'watcher');
  assert.ok(watchers.length >= 6, 'D11 should provide multiple state watchers across captivity loops & endgames');

  const emptyHost = createFakeHost({ V: {} });
  for (const w of watchers) {
    const populatedReading = registry.readMetric(w.metric, host.context);
    assert.equal(populatedReading.ok, true, `watcher ${w.id} failed on populated host: ${populatedReading.error}`);
    assert.equal(populatedReading.missing, false, `watcher ${w.id} should find data on populated host`);
    assert.ok(typeof populatedReading.display === 'string' && populatedReading.display.length > 0);

    const emptyReading = registry.readMetric(w.metric, emptyHost.context);
    assert.equal(emptyReading.ok, true, `watcher ${w.id} must not error on empty host: ${emptyReading.error}`);
    assert.equal(typeof emptyReading.display, 'string');
  }
});

test('D11 Slice 7: every auto-guard validates, fires when matched, pauses in sandbox, clears trigger condition, and preserves manual Undo', () => {
  const { d11Mod, runtime, presetsApi, host } = createYanlingHarness();
  const guards = d11Mod.presets.filter(p => p.kind === 'guard');
  assert.ok(guards.length >= 4, 'D11 should provide domain auto-guards');

  // Record a manual Undo entry first to prove guard firing never clobbers manual Undo
  const manualRes = presetsApi.executeOrEnablePreset('yl_d11_wolfpack_alpha_leader_prep', { host: host.context, runtime });
  assert.equal(manualRes.ok, true);
  assert.equal(runtime.canUndo(), true);

  // Trigger danger conditions for all D11 guards
  host.V.trauma = 4600;
  host.V.suspicion = 85;
  host.V.asylumsuspicion = 85;
  host.V.prison.attention = 80;
  host.V.prison.shock = 1;
  host.V.moor_hunt = 5;
  host.V.sewerschased = 1;
  host.V.sewerschasedstep = 3;
  host.V.hunger = 1600;
  host.V.island.tide = 4;
  host.V.edendays = 6;
  host.V.monsterTowerSleep = 20;

  for (const g of guards) {
    const rule = presetsApi.toYanlingPayload(g);
    rule.id = g.id;
    assert.equal(runtime.canRegisterGuard(rule, host.context), true, `guard ${g.id} must pass canRegisterGuard`);

    const evalRes = runtime.evaluateGuard(rule, host.context);
    assert.equal(evalRes.ok, true, `guard ${g.id} evaluateGuard failed`);
    assert.equal(evalRes.matched, true, `guard ${g.id} should match active danger state`);

    // Sandbox pause check
    host.setup.CEStorySandbox.active = true;
    const pausedRun = runtime.runGuards(rule.trigger, { host: host.context, rules: [rule] });
    assert.equal(pausedRun.skipped, true);
    assert.equal(pausedRun.reason, 'sandbox_paused');
    host.setup.CEStorySandbox.active = false;

    // Live fire
    runtime.resetPassageGuardState();
    const runRes = runtime.runGuards(rule.trigger, { host: host.context, rules: [rule] });
    assert.equal(runRes.ok, true);
    assert.equal(runRes.fired.length, 1, `guard ${g.id} should fire once`);
    assert.equal(runRes.fired[0].ok, true, `guard ${g.id} execution failed: ${runRes.fired[0].error}`);

    // Re-evaluate after guard acted -> condition should now be cleared!
    const afterEval = runtime.evaluateGuard(rule, host.context);
    assert.equal(afterEval.matched, false, `guard ${g.id} should clear its own trigger condition`);
  }

  // Manual Undo from before guard runs must STILL be intact!
  assert.equal(runtime.canUndo(), true, 'auto-guards must never clobber manual action Undo buffer');
});
