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

const VERIFIED_D10_PASSAGES = new Set([
  'Police Back Office',
  'Town Hall Computer',
  'Elk Compound',
  'Rocks',
  'Bus Station',
  'Sewers Algae',
  'Docks Sneak Start',
  'Connudatus Street Thievery',
  'Domus House Lock',
  'Flats Lock',
]);

const ALL_10_CRIME_TYPES = [
  'thievery',
  'petty',
  'assault',
  'prostitution',
  'exposure',
  'resisting',
  'trespassing',
  'destruction',
  'coercion',
  'obstruction',
];

const ALL_13_FAME_TYPES = [
  'sex',
  'prostitution',
  'rape',
  'bestiality',
  'exhibitionism',
  'pregnancy',
  'impreg',
  'scrap',
  'good',
  'business',
  'pimp',
  'social',
  'model',
];

const ALL_12_MICKEY_FAVOR_TASKS = [
  'river',
  'gwylan',
  'temple',
  'office',
  'wren',
  'hospital',
  'morgan',
  'niki',
  'bailey',
  'briar',
  'remy',
  'compound',
];

const ALL_15_SHOP_REGISTER_KEYS = [
  'danceStudio',
  'oceanBreeze',
  'stripClub',
  'clothingShop',
  'furnitureShop',
  'cosmeticsShop',
  'hairDressers',
  'tailor',
  'petShop',
  'toyShop',
  'tattooParlour',
  'ridingSchool',
  'spa',
  'schoolLibraryMoney',
  'supermarket',
];

const ALL_9_DOCK_SECTORS = ['NW', 'N', 'NE', 'W', 'M', 'E', 'SW', 'S', 'SE'];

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

function createPopulatedD10State() {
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
    state: 'active',
    love: 20,
    lust: 10,
    dom: 0,
    rage: 0,
    trust: 0,
    jealousy: 0,
    trauma: 0,
  }));
  const cNpc = {};
  for (const obj of NPCName) cNpc[obj.nam] = obj;

  const crime = { events: { debug: 1 } };
  for (const c of ALL_10_CRIME_TYPES) {
    crime[c] = { current: 250, history: 500, daily: 50, count: 1, countHistory: 2 };
  }

  const fame = {};
  for (const f of ALL_13_FAME_TYPES) {
    fame[f] = 450;
  }

  const theft = {};
  for (const shop of ALL_15_SHOP_REGISTER_KEYS) {
    theft[shop] = true;
  }

  const skulDock = {};
  for (const sec of ALL_9_DOCK_SECTORS) {
    skulDock[sec] = { contents: 'none', state: 'empty' };
  }

  const V = {
    passage: 'Barb Street',
    location: 'town',
    bus: 'barb',
    combat: 0,
    enemyno: 0,
    timeStamp: 12 * 3600,
    weather: 'clear',
    pain: 10,
    stress: 500,
    stressmax: 10000,
    trauma: 100,
    traumamax: 5000,
    tiredness: 100,
    arousal: 100,
    arousalmax: 10000,
    control: 500,
    controlmax: 1000,
    purity: 800,
    awareness: 100,
    skulduggery: 200,
    athletics: 200,
    danceskill: 200,
    physique: 5000,
    tending: 200,
    handskill: 200,
    money: 50000,
    blackmoney: 350,
    rentMoney: 30000,
    rentTime: 5,
    baileyRefusedToPay: 1,
    baileyRefusedToPayTotal: 30000,
    baileydefeatedchain: 0,
    robinpaid: 0,
    robinromance: 0,
    robinfirstrentfight: 0,
    robindebtknown: 0,
    robindebtevent: 0,
    robinmissing: 0,
    robinPillory: { locks: 3, danger: 0, distractions: [], known: 0 },
    temple_bailey_known: 1,
    rentThug: {
      anger: 3,
      angerCountdown: 1,
      traps: [{ location: 'high', endTime: 999999 }],
    },
    crime,
    fame,
    fameDecay: { sex: 10 },
    fameDecayTimer: { sex: 10 },
    worn: {
      neck: { name: 'collar', collaredpolice: 1, cursed: 0 },
    },
    stat_police: { pillory: 0, community: 1, prison: 0 },
    community_service: 3,
    community_service_done: 0,
    police_graffiti: 1,
    police_access_card: 0,
    police_intro: 0,
    police_hack: 0,
    police_delete: 4,
    headdrive: 0,
    headpolice: 0,
    framed: 'whitney',
    pillory: {
      tenant: {
        person: { fullDescription: 'Whitney', pronoun: 'm' },
        exists: 1,
        duration: 12,
        served: 0,
        startTime: 1000,
        endTime: 999999,
        crowd: 2,
        special: { name: 'Whitney', desc: 'bully' },
      },
    },
    clothingShop: {
      ban: 7,
      banExtension: true,
      spotted: true,
      stolenClothes: 2,
      totalStolenClothes: 5,
    },
    pubintro: 0,
    pubtask: 0,
    pubtask2: 0,
    pub_task_stat: 0,
    pub_hack_job: 0,
    pubwhore: 5,
    pubattack: 0,
    mickeyPub: 0,
    hacker_tasks: [],
    pubfame: {
      seen: [],
      tasksDone: ['river'],
      status: 'finished',
      timer: 2,
      detail: 0,
      declined: true,
      hospital: { active: 0 },
      niki: { hair: 'brown' },
      compound: { cameras: [] },
      bailey: { fight: 'none' },
      remy: { password: ['field', 'at', 'sunset'], attempts: 0 },
    },
    per_npc: {
      hacker: { name: 'Mickey', fullDescription: 'Mickey', pronoun: 't' },
    },
    photo_known: 0,
    brothelknown: 0,
    sewersintro: 0,
    soup_kitchen_known: 0,
    asylumkeycard: 0,
    farm_manors_usb: 0,
    fake_artefact: undefined,
    hookah_plot: 0,
    wren_intro: undefined,
    wrenHeist: false,
    wrenHeistMissed: false,
    wrenHeistMonthly: 15,
    wrenHeistCricketBall: false,
    wrenHeistDance: { attended: false, profits: '70/30' },
    estate_fence: 'quest',
    estate: {
      chaos: 20,
      security: 2,
      entrance: 'gate',
      cards_done: true,
      cards: {
        lust: 0,
        daring: 0,
        wren_top: 1,
        wren_bottoms: 1,
        wren_under_top: 1,
        wren_under_bottoms: 1,
        wren_exposed_text: 0,
        pc_exposed_text: 0,
        pc_exposed_walk: 0,
        cheatPeeking: false,
        suggestedRaisingStakesToday: true,
        gameResults: [],
        confiscatedClothes: [],
        fire: 0,
        cattle: 0,
      },
    },
    estatePersistent: {
      suspicion: 65,
      newDeckTimer: 1,
      stakesRaised: false,
      suggestedRaisingStakes: false,
      playerRejectedRaisingStakes: true,
      winStreak: 2,
      winStreakHighScore: 2,
      lossStreak: 1,
      lossStreakHighScore: 1,
    },
    compound: {
      alarm: 2,
      bluff: true,
      card: false,
      discovered: false,
      allowed: false,
      interrogation: {},
      theft: { centre: true, smoke: true, pipes: true },
      symbol: [],
    },
    phials_held: 0,
    smuggler_location: 'sewer',
    smuggler_timer: 4,
    smuggler_known: 0,
    smuggler_stolen_stat: 6,
    weekly: { theft },
    skul_dock_init: 1,
    dock_security: 3,
    skul_dock: skulDock,
    flats_alarm_fabric: 0,
    flats_alarm_time: 5,
    mathsproject: 'none',
    stimdealerknown: 0,
    mathsstim: 0,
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
  const d10Mod = loadFresh('scripts/CE_YanlingPresets_D10.js');

  const populated = customState || createPopulatedD10State();
  const launchedEvents = [];
  const validPassages = new Set([
    'Bedroom',
    'Orphanage',
    'Barb Street',
    ...VERIFIED_D10_PASSAGES,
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

  const regRes = presetsApi.registerDomain('D10', d10Mod.presets, { registry });

  return {
    host,
    schema,
    registry,
    runtime,
    store,
    presetsApi,
    catalog,
    d10Mod,
    regRes,
    launchedEvents,
  };
}

test('D10 Slice 1: 5-source static auditor passes 100% for domain D10 and boot.json registers CE_YanlingPresets_D10.js in alphabetical order', () => {
  const stdout = execFileSync(
    process.execPath,
    [path.join(ROOT, 'tools/audit_yanling_5source.js'), '--domain', 'D10'],
    { encoding: 'utf8' },
  );
  assert.match(stdout, /PASS \[domain D10\]: 100% coverage/);

  const boot = readJson('boot.json');
  const list = boot.scriptFileList;
  const presetsIdx = list.indexOf('scripts/CE_YanlingPresets.js');
  const d10Idx = list.indexOf('scripts/CE_YanlingPresets_D10.js');
  const uiIdx = list.indexOf('scripts/CE_YanlingUI.js');
  assert.ok(presetsIdx >= 0, 'boot.json must include scripts/CE_YanlingPresets.js');
  assert.ok(d10Idx > presetsIdx, 'scripts/CE_YanlingPresets_D10.js must load after CE_YanlingPresets.js');
  assert.ok(d10Idx < uiIdx, 'scripts/CE_YanlingPresets_D10.js must load before CE_YanlingUI.js');

  const domainScripts = list.filter(item => /^scripts\/CE_YanlingPresets_D\d+[A-Z]?\.js$/.test(item));
  const sortedDomainScripts = domainScripts.slice().sort();
  assert.deepEqual(domainScripts, sortedDomainScripts, 'Domain preset scripts in boot.json must stay in alphabetical order');
});

test('D10 Slice 2: module exports, browser registration, schema validation, unique yl_d10_* IDs, and clone-to-custom work for every preset', () => {
  const { d10Mod, regRes, presetsApi, schema, registry, store, host } = createYanlingHarness();
  assert.equal(d10Mod.domainId, 'D10');
  assert.ok(Array.isArray(d10Mod.presets) && d10Mod.presets.length >= 35, 'D10 should provide cohesive full-coverage presets');
  assert.equal(regRes.ok, true, `registerDomain rejected: ${JSON.stringify(regRes)}`);
  assert.equal(regRes.registeredCount, d10Mod.presets.length);
  assert.deepEqual(regRes.rejected, []);
  assert.deepEqual(regRes.skippedDuplicates, []);

  // Verify deferred :storyready browser registration in VM sandbox
  const deferredHost = createFakeHost();
  deferredHost.runScript('scripts/CE_YanlingPresets_D10.js');
  const freshPresets = loadFresh('scripts/CE_YanlingPresets.js');
  freshPresets.register(deferredHost.context);
  deferredHost.trigger(':storyready');
  assert.equal(
    deferredHost.setup.CEYanlingPresets.byDomain('D10').length,
    d10Mod.presets.length,
    'deferred :storyready mount must register all D10 presets',
  );

  const seenIds = new Set();
  const kinds = new Set();
  for (const preset of d10Mod.presets) {
    assert.match(preset.id, /^yl_d10_[a-z0-9_]+$/, `preset id must use yl_d10_* prefix: ${preset.id}`);
    assert.equal(seenIds.has(preset.id), false, `duplicate preset id: ${preset.id}`);
    seenIds.add(preset.id);
    assert.equal(preset.domainId, 'D10');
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

test('D10 Slice 3: every play_scene_passage exists verbatim in DoL 0.5.13.8 and every trigger_event_entry exists in CE_StoryCatalog.js with matching defaultMode', () => {
  const { d10Mod, catalog } = createYanlingHarness();
  const catalogById = new Map(catalog.EVENTS.map(ev => [ev.eventId, ev]));
  const dolPassages = fs.existsSync(DOL_SOURCE_GAME_DIR) ? collectDolPassages(DOL_SOURCE_GAME_DIR) : null;

  let scenePassageCount = 0;
  let storyEventCount = 0;

  for (const preset of d10Mod.presets) {
    if (!Array.isArray(preset.steps)) continue;
    for (const step of preset.steps) {
      if (step.blockId === 'play_scene_passage') {
        scenePassageCount += 1;
        const passage = String(step.params?.passage || '').trim();
        assert.ok(passage.length > 0, `${preset.id} play_scene_passage missing passage`);
        assert.equal(VERIFIED_D10_PASSAGES.has(passage), true, `${preset.id} passage not in verified D10 allowlist: ${passage}`);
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

  assert.ok(scenePassageCount >= 5, 'expected verified direct DoL 0.5.13.8 scene passages');
  assert.ok(storyEventCount >= 15, 'expected verified CE_StoryCatalog event entries');
});

test('D10 Slice 4: every instant action executes cleanly and Undoes back to prior state; every scene-jump guards combat and triggers target cleanly', () => {
  const d10Mod = loadFresh('scripts/CE_YanlingPresets_D10.js');
  const actionPresets = d10Mod.presets.filter(p => p.kind === 'action');
  assert.ok(actionPresets.length >= 25);

  for (const preset of actionPresets) {
    const { host, runtime, presetsApi, launchedEvents } = createYanlingHarness();
    const beforeV = structuredClone(host.V);

    if (preset.executionKind === 'instant') {
      const execRes = presetsApi.executeOrEnablePreset(preset.id, { host: host.context, runtime });
      assert.equal(execRes.ok, true, `instant preset ${preset.id} failed: ${execRes.error}`);
      assert.equal(execRes.executionKind, 'instant');
      assert.equal(execRes.undoable, true, `instant preset ${preset.id} must be undoable`);

      const undoRes = runtime.undoLastAction(host.context);
      assert.equal(undoRes.ok, true, `Undo failed for ${preset.id}: ${undoRes.error}`);
      assert.deepEqual(host.V, beforeV, `Undo must cleanly restore prior V state for ${preset.id}`);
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

test('D10 Slice 5: domain behavioral assertions verify all 10 crimes, pillory, Mickey 13 fames & 12 favors, estate, Wren heist, compound, 4 smuggler routes, 15 shop registers, docks gold, Bailey thugs, and Day-1 fresh-save safety', () => {
  // 1. All 10 crime categories cleared + clothingShop ban cleared
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    const res = presetsApi.executeOrEnablePreset('yl_d10_crime_clear_all', { host: host.context, runtime });
    assert.equal(res.ok, true);
    for (const c of ALL_10_CRIME_TYPES) {
      assert.equal(host.V.crime[c].current, 0, `crime.${c}.current should be 0`);
      assert.equal(host.V.crime[c].daily, 0, `crime.${c}.daily should be 0`);
      assert.equal(host.V.crime[c].count, 0, `crime.${c}.count should be 0`);
    }
    assert.deepEqual(host.V.crime.events, {});
    assert.equal(host.V.framed, 0);
    assert.equal(host.V.clothingShop.ban, 0);
  }

  // 2. All 13 fame categories: cleanse 7 risky fames + boost 6 prestige fames
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    const r1 = presetsApi.executeOrEnablePreset('yl_d10_fame_all_13_cleanse_negative', { host: host.context, runtime });
    assert.equal(r1.ok, true);
    for (const f of ['sex', 'prostitution', 'rape', 'bestiality', 'exhibitionism', 'pregnancy', 'impreg']) {
      assert.equal(host.V.fame[f], 0, `fame.${f} should be cleared to 0`);
    }
    const r2 = presetsApi.executeOrEnablePreset('yl_d10_fame_all_13_boost_positive', { host: host.context, runtime });
    assert.equal(r2.ok, true);
    for (const f of ['good', 'scrap', 'business', 'social', 'model', 'pimp']) {
      assert.equal(host.V.fame[f], 2000, `fame.${f} should be boosted to 2000`);
    }
    assert.equal(host.V.photo_known, 2);
  }

  // 3. Mickey all 12 verified pubfame favor tasks recorded & ready to report
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    const res = presetsApi.executeOrEnablePreset('yl_d10_mickey_all_favors_complete_ready', { host: host.context, runtime });
    assert.equal(res.ok, true);
    assert.equal(host.V.pubfame.status, 'done');
    assert.equal(host.V.pubfame.task, 'compound');
    assert.equal(host.V.pubfame.compound.cameras.length, 4);
    for (const task of ALL_12_MICKEY_FAVOR_TASKS) {
      assert.equal(host.V.pubfame.tasksDone.includes(task), true, `missing Mickey favor task: ${task}`);
    }
  }

  // 4. Pillory framing & clearing
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    assert.equal(presetsApi.executeOrEnablePreset('yl_d10_pillory_frame_whitney', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.framed, 'whitney');
    assert.equal(presetsApi.executeOrEnablePreset('yl_d10_pillory_frame_leighton', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.framed, 'leighton');
    assert.equal(host.V.headpolice, 1);
    assert.equal(presetsApi.executeOrEnablePreset('yl_d10_pillory_clear_all', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.pillory.tenant.exists, 0);
    assert.equal(host.V.pillory.tenant.special.name, '');
    assert.equal(host.V.framed, 0);
  }

  // 5. All 15 night shop registers reset & docks 9 sectors gold known
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    assert.equal(presetsApi.executeOrEnablePreset('yl_d10_skul_shops_reset_all_registers', { host: host.context, runtime }).ok, true);
    for (const shop of ALL_15_SHOP_REGISTER_KEYS) {
      assert.equal(host.V.weekly.theft[shop], false, `weekly.theft.${shop} should be reset to false`);
    }
    assert.equal(presetsApi.executeOrEnablePreset('yl_d10_docks_gold_shipment_prep', { host: host.context, runtime }).ok, true);
    assert.equal(host.V.skul_dock_init, 1);
    for (const sec of ALL_9_DOCK_SECTORS) {
      assert.equal(host.V.skul_dock[sec].contents, 'gold');
      assert.equal(host.V.skul_dock[sec].state, 'known');
    }
  }

  // 6. Day-1 fresh-save safety when V.pubfame, V.rentThug, V.estatePersistent, V.estate, V.wrenHeistDance, V.skul_dock, V.fameDecay start undefined
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    delete host.V.pubfame;
    delete host.V.fameDecay;
    delete host.V.fameDecayTimer;
    delete host.V.rentThug;
    delete host.V.estatePersistent;
    delete host.V.estate;
    delete host.V.wrenHeistDance;
    delete host.V.skul_dock;
    delete host.V.skul_dock_init;

    // 6a. Bailey rentThug must always create traps array (prevent time.js V.rentThug?.traps.length crash!)
    const thugRes = presetsApi.executeOrEnablePreset('yl_d10_bailey_make_rent_due_and_max_thug', { host: host.context, runtime });
    assert.equal(thugRes.ok, true);
    assert.equal(host.V.rentTime, -1);
    assert.equal(host.V.rentThug.anger, 5);
    assert.equal(host.V.rentThug.angerCountdown, 0);
    assert.ok(Array.isArray(host.V.rentThug.traps), 'V.rentThug.traps must be an array on Day-1 save');
    assert.equal(runtime.undoLastAction(host.context).ok, true);
    assert.equal(host.V.rentThug, undefined);

    // 6b. Mickey unlock must create V.fameDecay & V.fameDecayTimer & V.pubfame.seen & tasksDone (prevent time.js crash!)
    const mickeyRes = presetsApi.executeOrEnablePreset('yl_d10_mickey_unlock_and_ready', { host: host.context, runtime });
    assert.equal(mickeyRes.ok, true);
    assert.equal(host.V.pubfame.status, 'ready');
    assert.ok(Array.isArray(host.V.pubfame.seen));
    assert.ok(Array.isArray(host.V.pubfame.tasksDone));
    assert.equal(typeof host.V.fameDecay, 'object');
    assert.equal(typeof host.V.fameDecayTimer, 'object');
    assert.equal(runtime.undoLastAction(host.context).ok, true);
    assert.equal(host.V.pubfame, undefined);
    assert.equal(host.V.fameDecay, undefined);

    // 6c. Wren heist must initialize V.wrenHeistDance.attended (prevent questmarkers.js crash!)
    const wrenRes = presetsApi.executeOrEnablePreset('yl_d10_wren_danube_heist_prep', { host: host.context, runtime });
    assert.equal(wrenRes.ok, true);
    assert.equal(host.V.wrenHeist, true);
    assert.equal(host.V.wrenHeistDance.attended, false);
    assert.equal(host.V.wrenHeistDance.profits, '50/50');
    assert.equal(runtime.undoLastAction(host.context).ok, true);
    assert.equal(host.V.wrenHeistDance, undefined);

    // 6d. Estate blackjack must set newDeckTimer = 3 so cards.twee short-circuits markedCards safely
    const bjRes = presetsApi.executeOrEnablePreset('yl_d10_estate_blackjack_master_prep', { host: host.context, runtime });
    assert.equal(bjRes.ok, true);
    assert.equal(host.V.estatePersistent.winStreak, 4);
    assert.equal(host.V.estatePersistent.newDeckTimer, 3);
    assert.equal(host.V.estatePersistent.suspicion, 0);
    assert.equal(runtime.undoLastAction(host.context).ok, true);
    assert.equal(host.V.estatePersistent, undefined);

    // 6e. Estate chaos prep must initialize full estate.cards subfields cleanly
    const estateRes = presetsApi.executeOrEnablePreset('yl_d10_estate_chaos_sabotage_prep', { host: host.context, runtime });
    assert.equal(estateRes.ok, true);
    assert.equal(host.V.estate.chaos, 100);
    assert.equal(host.V.estate.cards.fire, 1);
    assert.equal(host.V.estate.cards.cattle, 1);
    assert.equal(runtime.undoLastAction(host.context).ok, true);
    assert.equal(host.V.estate, undefined);

    // 6f. Docks gold shipment must populate all 9 sectors when skul_dock starts undefined
    const dockRes = presetsApi.executeOrEnablePreset('yl_d10_docks_gold_shipment_prep', { host: host.context, runtime });
    assert.equal(dockRes.ok, true);
    assert.equal(Object.keys(host.V.skul_dock).length, 9);
    assert.equal(runtime.undoLastAction(host.context).ok, true);
    assert.equal(host.V.skul_dock, undefined);
  }
});

test('D10 Slice 6: every watcher reads safely on both populated and empty hosts without throwing', () => {
  const { d10Mod, registry, host } = createYanlingHarness();
  const watchers = d10Mod.presets.filter(p => p.kind === 'watcher');
  assert.ok(watchers.length >= 6, 'D10 should provide multiple state watchers');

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

test('D10 Slice 7: every auto-guard validates, fires when matched, pauses in sandbox, clears its trigger, and never clobbers manual Undo', () => {
  const { d10Mod, runtime, presetsApi, host } = createYanlingHarness();
  const guards = d10Mod.presets.filter(p => p.kind === 'guard');
  assert.ok(guards.length >= 4, 'D10 should provide domain auto-guards');

  // Record a manual Undo entry first to prove guard firing does not clobber manual Undo
  const manualRes = presetsApi.executeOrEnablePreset('yl_d10_crime_raise_wanted', { host: host.context, runtime });
  assert.equal(manualRes.ok, true);
  assert.equal(runtime.canUndo(), true);

  // Ensure trigger conditions are active for all D10 guards
  host.V.crime.thievery.current = 1200;
  host.V.rentThug.anger = 4;
  host.V.compound.alarm = 2;
  host.V.estatePersistent.suspicion = 75;
  host.V.community_service = 3;
  host.V.fame.rape = 600;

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
