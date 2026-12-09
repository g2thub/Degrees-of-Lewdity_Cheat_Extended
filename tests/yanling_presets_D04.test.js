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

const VERIFIED_D04_PASSAGES = new Set([
  'Demon Start',
  'Hospital Parasite',
  'Hypnotist Test',
  'Possessed Fight Test',
  'Pregnancy Belly Test',
  'Wraith Test Start',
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

function createPopulatedD04State() {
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
    rage: 0,
    trust: 0,
    jealousy: 0,
    trauma: 0,
    pregnancyAvoidance: 50,
  }));
  const cNpc = {};
  for (const obj of NPCName) cNpc[obj.nam] = obj;

  const V = {
    passage: 'Bedroom',
    location: 'home',
    combat: 0,
    enemyno: 0,
    timeStamp: 12 * 3600,
    weather: 'clear',
    moonstate: 0,
    moonEvent: false,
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
    awareness: 200,
    drunk: 0,
    drugged: 0,
    hallucinogen: 0,
    oxygen: 1200,
    oxygenmax: 1200,
    milk_max: 3000,
    semen_max: 3000,
    money: 10000,
    rentMoney: 30000,
    rentTime: 5,
    controlled: 0,
    trance: 0,
    possessed: false,
    nightmares: 0,
    nightmareTimer: 3,
    nightmaresSeen: [],
    syndromebird: 0,
    asylumstatus: undefined,
    hcEndings: 0,
    mine: 0,
    sydneySeen: [],
    gwylanSeen: [],
    gwylan: { requestDone: false, request: {} },
    harper_appointments: { hypnosis: 0 },
    hypnosis: 0,
    hypnosis_traits: {},
    hypnosisTimers: {},
    physicalTransform: 0,
    specialTransform: 0,
    cat: 0,
    catbuild: 0,
    wolfgirl: 0,
    wolfbuild: 0,
    cow: 0,
    cowbuild: 0,
    harpy: 0,
    birdbuild: 0,
    birdFly: 0,
    fox: 0,
    foxbuild: 0,
    angel: 0,
    angelbuild: 0,
    fallenangel: 0,
    fallenbuild: 0,
    demon: 0,
    demonbuild: 0,
    demonFeat: false,
    brothel_show_bukkake: 0,
    brothel_show_crazed: 0,
    brothel_show_security: 0,
    transformationParts: {
      traits: { fangs: 'disabled', sharpEyes: 'disabled', mateForLife: 'disabled', chase: 'disabled', flaunting: 'disabled' },
      angel: { halo: 'disabled', wings: 'disabled' },
      fallenAngel: { halo: 'disabled', wings: 'disabled' },
      demon: { horns: 'disabled', wings: 'disabled', tail: 'disabled' },
      cat: { ears: 'disabled', tail: 'disabled', heterochromia: 'disabled' },
      cow: { horns: 'disabled', ears: 'disabled', tail: 'disabled' },
      wolf: { ears: 'disabled', tail: 'disabled', cheeks: 'disabled', pubes: 'disabled', pits: 'disabled' },
      bird: { tail: 'disabled', wings: 'disabled', eyes: 'disabled', malar: 'disabled', plumage: 'disabled', pubes: 'disabled' },
      fox: { ears: 'disabled', tail: 'disabled', cheeks: 'disabled' },
    },
    settings: {
      transformAnimalEnabled: true,
      transformDivineEnabled: true,
      playerPregnancyHumanEnabled: false,
      playerPregnancyBeastEnabled: false,
      playerPregnancyEggLayingEnabled: false,
      nnpcPregnancyEnabled: false,
      npcPregnancyEnabled: false,
      npcAnalPregnancyEnabled: false,
      analPregnancyEnabled: false,
      parasitePregnancyEnabled: false,
      parasitesEnabled: true,
      breastFeedingEnabled: false,
      fertilityCycleEnabled: true,
      hypnosisEnabled: false,
      slimesEnabled: true,
      tentaclesEnabled: false,
      plantsEnabled: false,
    },
    disableImpregnation: false,
    disableNormalImpregnation: false,
    knowsAboutDen: 0,
    pregnancies: [],
    childRecords: [],
    pendingPregnancies: { vagina: { donor: 'Robin' }, anus: null },
    cumLoads: { vagina: [{ source: 'Robin' }], anus: [] },
    pregnancyStats: {
      playerChildren: 0,
      humanChildren: 0,
      wolfChildren: 0,
      hawkChildren: 0,
      npcChildren: 0,
      humanToysUnlocked: false,
      wolfToysUnlocked: false,
      hawkToysUnlocked: false,
      orphanageMilkBottles: 0,
      parasiteBook: 0,
      parasiteDoctorEvents: 0,
      parasiteTypesSeen: [],
      parasiteVariantsSeen: [],
      morningSicknessGeneral: 1,
      morningSicknessWaking: 1,
    },
    sexStats: {
      pills: {
        pills: {
          'fertility booster': { autoTake: false, doseTaken: 0, owned: 0, overdose: 0 },
          contraceptive: { autoTake: false, doseTaken: 0, owned: 0, overdose: 0 },
          'Anti-Parasite Cream': { autoTake: false, doseTaken: 0, owned: 0, overdose: 0 },
        },
      },
      vagina: {
        menstruation: {
          running: true,
          currentState: 'recovering',
          currentDay: 2,
          currentDaysMax: 28,
          stages: [0, 4, 14, 16],
          recoveryTime: 10,
          recoveryTimeStart: 10,
          recoveryStage: 0,
        },
        pregnancy: {
          type: null,
          fetus: [],
          motherStatus: 0,
          parasiteBirthEvents: 0,
          parasiteFeltMovement: false,
          totalBirthEvents: 0,
          givenBirth: 0,
        },
      },
      anus: {
        pregnancy: {
          type: null,
          fetus: [],
          motherStatus: 0,
          parasiteBirthEvents: 0,
          parasiteFeltMovement: false,
          totalBirthEvents: 0,
          givenBirth: 0,
        },
      },
    },
    container: {
      lastLocation: 'home',
      list: ['home', 'lake', 'farm'],
      home: {
        name: 'Tiny Fish Tank',
        decorations: '',
        count: 0,
        maxCount: 1,
        daysSinceFed: 2,
        maxDaysWithoutFood: 3,
        creatures: { 0: null },
        deadCreatures: 0,
        visited: false,
        upgrades: { capacity: 0, foodStorage: 0, luxury: 0 },
      },
      lake: {
        name: 'pond',
        count: 0,
        maxCount: 3,
        daysSinceFed: 5,
        maxDaysWithoutFood: 31,
        creatures: { 0: null },
        deadCreatures: 0,
        visited: false,
        upgrades: { capacity: 0, foodStorage: 0, luxury: 0 },
      },
      farm: {
        name: 'Parasite Barn',
        count: 0,
        maxCount: 5,
        daysSinceFed: 4,
        maxDaysWithoutFood: 14,
        creatures: { 0: null },
        deadCreatures: 0,
        visited: false,
        upgrades: { capacity: 0, foodStorage: 0, luxury: 0 },
      },
      portable: { creatures: [], value: 0 },
    },
    parasite: {
      nipples: { name: 'urchin' },
      breasts: {},
      penis: { name: 'urchin' },
      clit: {},
      tummy: {},
      bottom: {},
      anus: {},
      vagina: {},
      labia: {},
      balls: {},
      face: {},
      mouth: {},
      hair: {},
      left_ear: { name: 'slime' },
      right_ear: { name: 'slime' },
      urchin: ['nipples', 'penis'],
      slime: [],
      maggot: [],
      parasite: [],
    },
    penilechastityparasite: 'worms',
    vaginalchastityparasite: 'worms',
    analchastityparasite: 'worms',
    earSlime: {
      days: 10,
      corruption: 65,
      growth: 120,
      focus: 'pregnancy',
      event: 'go commando',
      eventTimer: 2,
      eventLength: 3,
      defyCooldown: 4,
      dreamRejected: 1,
      vibration: 15,
      lastVibration: 5,
      alwaysSleepNaked: true,
      noSleep: true,
      promiscuity: 2,
      deviancy: 1,
      exhibitionism: 2,
    },
    masturbationAudience: 6,
    masturbationAudienceMutualAllowed: true,
    corruptionMasturbation: true,
    corruptionMasturbationCount: 4,
    slimeAudience: true,
    wraith: {
      init: 1,
      seen: 2,
      days: 5,
      defeated: 0,
      evaded: 0,
      nightmare: 1,
      timer: 10,
      hunt: 2,
      state: 'haunt',
      mimic: 'Robin',
      revealed: false,
      offspring: 'dead',
      will: 1500,
    },
    wraithPrison: { timer: 0, timePassed: 0, search: 0, state: '', vision: 0 },
    wraithAngerCooldown: 20,
    wraithCompoundCooldown: 10,
    wraithCompoundChance: 10,
    lakeRuin: { rune: false },
    daily: {
      demonWindowOrphan: 1,
      gwylan: { hypnosis: 1 },
      officeHoursWorked: 0,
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
  const d04Mod = loadFresh('scripts/CE_YanlingPresets_D04.js');

  const populated = customState || createPopulatedD04State();
  const launchedEvents = [];
  const validPassages = new Set([
    'Bedroom',
    'Orphanage',
    ...VERIFIED_D04_PASSAGES,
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

  const regRes = presetsApi.registerDomain('D04', d04Mod.presets, { registry });

  return {
    host,
    schema,
    registry,
    runtime,
    store,
    presetsApi,
    catalog,
    d04Mod,
    regRes,
    launchedEvents,
  };
}

test('D04 Slice 1: 5-source static auditor passes 100% for domain D04 and boot.json registers CE_YanlingPresets_D04.js in order', () => {
  const stdout = execFileSync(
    process.execPath,
    [path.join(ROOT, 'tools/audit_yanling_5source.js'), '--domain', 'D04'],
    { encoding: 'utf8' },
  );
  assert.match(stdout, /PASS \[domain D04\]: 100% coverage/);

  const boot = readJson('boot.json');
  const list = boot.scriptFileList;
  const presetsIdx = list.indexOf('scripts/CE_YanlingPresets.js');
  const d04Idx = list.indexOf('scripts/CE_YanlingPresets_D04.js');
  const uiIdx = list.indexOf('scripts/CE_YanlingUI.js');
  assert.ok(presetsIdx >= 0, 'boot.json must include scripts/CE_YanlingPresets.js');
  assert.ok(d04Idx > presetsIdx, 'scripts/CE_YanlingPresets_D04.js must load after CE_YanlingPresets.js');
  assert.ok(d04Idx < uiIdx, 'scripts/CE_YanlingPresets_D04.js must load before CE_YanlingUI.js');
});

test('D04 Slice 2: module exports, browser registration, schema validation, unique yl_d04_* IDs, and clone-to-custom work for every preset', () => {
  const { d04Mod, regRes, presetsApi, schema, registry, store, host } = createYanlingHarness();
  assert.equal(d04Mod.domainId, 'D04');
  assert.ok(Array.isArray(d04Mod.presets) && d04Mod.presets.length >= 25, 'D04 should provide cohesive full-coverage presets');
  assert.equal(regRes.ok, true, `registerDomain rejected: ${JSON.stringify(regRes)}`);
  assert.equal(regRes.registeredCount, d04Mod.presets.length);
  assert.deepEqual(regRes.rejected, []);
  assert.deepEqual(regRes.skippedDuplicates, []);

  // Verify deferred :storyready browser registration in VM sandbox
  const deferredHost = createFakeHost();
  deferredHost.runScript('scripts/CE_YanlingPresets_D04.js');
  const freshPresets = loadFresh('scripts/CE_YanlingPresets.js');
  freshPresets.register(deferredHost.context);
  deferredHost.trigger(':storyready');
  assert.equal(
    deferredHost.setup.CEYanlingPresets.byDomain('D04').length,
    d04Mod.presets.length,
    'deferred :storyready mount must register all D04 presets',
  );

  const seenIds = new Set();
  const kinds = new Set();
  for (const preset of d04Mod.presets) {
    assert.match(preset.id, /^yl_d04_[a-z0-9_]+$/, `preset id must use yl_d04_* prefix: ${preset.id}`);
    assert.equal(seenIds.has(preset.id), false, `duplicate preset id: ${preset.id}`);
    seenIds.add(preset.id);
    assert.equal(preset.domainId, 'D04');
    kinds.add(preset.kind);
    assert.ok(typeof preset.title === 'string' && preset.title.trim().length > 0, `${preset.id} needs Chinese title`);
    assert.ok(typeof preset.description === 'string' && preset.description.trim().length > 0, `${preset.id} needs description`);
    assert.ok(Array.isArray(preset.tags) && preset.tags.length > 0, `${preset.id} needs searchable Chinese tags`);

    // Validate full schema payload + clone-to-custom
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

test('D04 Slice 3: every play_scene_passage exists verbatim in DoL 0.5.13.8 and every trigger_event_entry exists in CE_StoryCatalog.js', () => {
  const { d04Mod, catalog } = createYanlingHarness();
  const catalogById = new Map(catalog.EVENTS.map(ev => [ev.eventId, ev]));
  const dolPassages = fs.existsSync(DOL_SOURCE_GAME_DIR) ? collectDolPassages(DOL_SOURCE_GAME_DIR) : null;

  let scenePassageCount = 0;
  let storyEventCount = 0;
  const referencedNightmareEvents = new Set();

  for (const preset of d04Mod.presets) {
    if (!Array.isArray(preset.steps)) continue;
    for (const step of preset.steps) {
      if (step.blockId === 'play_scene_passage') {
        scenePassageCount += 1;
        const passage = String(step.params?.passage || '').trim();
        assert.ok(passage.length > 0, `${preset.id} play_scene_passage missing passage`);
        assert.equal(VERIFIED_D04_PASSAGES.has(passage), true, `${preset.id} passage not in verified D04 allowlist: ${passage}`);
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
        if (eventId.startsWith('dol-0.5.13.8:nightmare:')) {
          referencedNightmareEvents.add(eventId);
        }
      }
    }
  }

  assert.ok(scenePassageCount >= 4, 'expected verified direct DoL 0.5.13.8 scene passages');
  assert.ok(storyEventCount >= 15, 'expected verified CE_StoryCatalog event entries');
  assert.equal(referencedNightmareEvents.size, 10, 'all 10 DoL 0.5.13.8 theme nightmares must be directly launchable');
});

test('D04 Slice 4: every instant action preset executes with 0 errors and cleanly Undoes back to prior state; every scene-jump preset triggers target cleanly', () => {
  const d04Mod = loadFresh('scripts/CE_YanlingPresets_D04.js');
  const actionPresets = d04Mod.presets.filter(p => p.kind === 'action');
  assert.ok(actionPresets.length >= 20);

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
      // Scene-jump: verify combat guardrail requires confirmation when unconfirmed, cancels on decline, and succeeds on confirm=true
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

test('D04 Slice 5: key behavioral assertions verify DoL 0.5.13.8 transformation, pregnancy/parasite notebook, ear slime, hypnosis, nightmares, and Wraith writes', () => {
  // 1. Harpy + Flight
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    const res = presetsApi.executeOrEnablePreset('yl_d04_tf_harpy_flight_full', { host: host.context, runtime });
    assert.equal(res.ok, true);
    assert.equal(host.V.harpy, 6);
    assert.equal(host.V.birdbuild, 100);
    assert.equal(host.V.birdFly, 1);
    assert.equal(host.V.transformationParts.bird.wings, 'default');
  }

  // 2. Demon redemption prep (The Path to Redemption)
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    const res = presetsApi.executeOrEnablePreset('yl_d04_tf_demon_redemption_prep', { host: host.context, runtime });
    assert.equal(res.ok, true);
    assert.equal(host.V.demon, 1);
    assert.equal(host.V.demonbuild, 0);
    assert.equal(host.V.demonFeat, true);
    assert.equal(host.V.specialTransform, 1);
  }

  // 3. Parasite Broodmother + all 14 notebook species + 2 variants
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    const res = presetsApi.executeOrEnablePreset('yl_d04_parasite_broodmother_and_notebook', { host: host.context, runtime });
    assert.equal(res.ok, true);
    assert.equal(host.V.pregnancyStats.parasiteBook, 3);
    assert.equal(host.V.pregnancyStats.parasiteTypesSeen.length, 14);
    assert.deepEqual(host.V.pregnancyStats.parasiteVariantsSeen.slice().sort(), ['Metal', 'Pale']);
    assert.equal(host.V.sexStats.anus.pregnancy.motherStatus, 2);
    assert.equal(host.V.sexStats.anus.pregnancy.type, 'parasite');
    assert.equal(host.V.sexStats.anus.pregnancy.fetus.length, 4);
    assert.equal(host.V.sexStats.anus.pregnancy.fetus.some(f => f.stats.speed < 60), true);
  }

  // 4. Ear slime purge & amalgam max
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    const purge = presetsApi.executeOrEnablePreset('yl_d04_earslime_purge_complete', { host: host.context, runtime });
    assert.equal(purge.ok, true);
    assert.equal(host.V.parasite.left_ear.name, undefined);
    assert.equal(host.V.parasite.right_ear.name, undefined);
    assert.equal(host.V.earSlime.corruption, 0);
    assert.equal(host.V.earSlime.growth, 0);

    const maxRes = presetsApi.executeOrEnablePreset('yl_d04_earslime_amalgam_max', { host: host.context, runtime });
    assert.equal(maxRes.ok, true);
    assert.equal(host.V.parasite.left_ear.name, 'slime');
    assert.equal(host.V.parasite.right_ear.name, 'slime');
    assert.equal(host.V.earSlime.corruption, 100);
    assert.equal(host.V.earSlime.growth, 200);
  }

  // 5. All 9 verified DoL 0.5.13.8 hypnosis_traits & clear
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    const setRes = presetsApi.executeOrEnablePreset('yl_d04_hypnosis_full_traits_prep', { host: host.context, runtime });
    assert.equal(setRes.ok, true);
    assert.equal(host.V.hypnosis, 5);
    for (const key of ['cover', 'deviancy', 'devotion', 'insight', 'peace', 'scream', 'silence', 'slumber', 'suggestion']) {
      assert.ok(host.V.hypnosis_traits[key] >= 1, `missing hypnosis_traits.${key}`);
    }

    const clrRes = presetsApi.executeOrEnablePreset('yl_d04_hypnosis_clear_all', { host: host.context, runtime });
    assert.equal(clrRes.ok, true);
    assert.equal(host.V.hypnosis, 0);
    assert.deepEqual(host.V.hypnosis_traits, {});
  }

  // 6. Masturbation spectators cleared
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    const res = presetsApi.executeOrEnablePreset('yl_d04_masturbation_audience_clear', { host: host.context, runtime });
    assert.equal(res.ok, true);
    assert.equal(host.V.masturbationAudience, 0);
    assert.equal(host.V.corruptionMasturbation, false);
  }

  // 7. Day-1 fresh-save safety when V.gwylan and V.wraithPrison start undefined
  {
    const { host, runtime, presetsApi } = createYanlingHarness();
    delete host.V.gwylan;
    delete host.V.wraithPrison;

    const hypRes = presetsApi.executeOrEnablePreset('yl_d04_hypnosis_full_traits_prep', { host: host.context, runtime });
    assert.equal(hypRes.ok, true);
    assert.equal(typeof host.V.gwylan.timer, 'object');
    assert.equal(typeof host.V.gwylan.request, 'object');
    assert.equal(host.V.gwylan.requestDone, true);
    assert.equal(runtime.undoLastAction(host.context).ok, true);
    assert.equal(host.V.gwylan, undefined);

    const wraithRes = presetsApi.executeOrEnablePreset('yl_d04_wraith_activate_and_schism_prep', { host: host.context, runtime });
    assert.equal(wraithRes.ok, true);
    assert.equal(host.V.wraithPrison.state, 'present');
    assert.equal(host.V.wraithPrison.vision, true);
    assert.equal(host.V.wraithPrison.possession, false);
    assert.equal(host.V.wraithPrison.timePassed, 0);
    assert.equal(runtime.undoLastAction(host.context).ok, true);
    assert.equal(host.V.wraithPrison, undefined);
  }
});

test('D04 Slice 6: every watcher reads safely on both populated and empty hosts without throwing', () => {
  const { d04Mod, registry, host } = createYanlingHarness();
  const watchers = d04Mod.presets.filter(p => p.kind === 'watcher');
  assert.ok(watchers.length >= 4, 'D04 should provide multiple state watchers');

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

test('D04 Slice 7: every auto-guard validates, fires when matched, pauses in sandbox, and never clobbers manual Undo', () => {
  const { d04Mod, runtime, presetsApi, host } = createYanlingHarness();
  const guards = d04Mod.presets.filter(p => p.kind === 'guard');
  assert.ok(guards.length >= 3, 'D04 should provide domain auto-guards');

  // Record a manual Undo entry first to prove guard firing does not clobber manual Undo
  const manualRes = presetsApi.executeOrEnablePreset('yl_d04_tf_cat_full', { host: host.context, runtime });
  assert.equal(manualRes.ok, true);
  assert.equal(runtime.canUndo(), true);

  // Trigger conditions for all D04 guards
  host.V.earSlime.defyCooldown = 5;
  host.V.earSlime.vibration = 20;
  host.V.nightmares = 1;
  host.V.wraith.nightmare = 1;
  host.V.container.home.daysSinceFed = 3;
  host.V.hypnosis = 3;
  host.V.possessed = true;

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
