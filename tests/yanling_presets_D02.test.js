'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { createFakeHost, createStorage, readJson } = require('./helpers/fake_host');

const ROOT = path.resolve(__dirname, '..');

function loadModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  delete require.cache[fullPath];
  return require(fullPath);
}

test('Slice 1: D02 preset module exports valid yl_d02_* presets, registers cleanly via boot.json order, and passes Schema v1 validation', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const Presets = loadModule('scripts/CE_YanlingPresets.js');
  const D02 = loadModule('scripts/CE_YanlingPresets_D02.js');

  assert.equal(D02.domainId, 'D02');
  assert.ok(Array.isArray(D02.presets) && D02.presets.length >= 15, 'D02 must export a rich set of cohesive presets');

  // Verify boot.json scriptFileList placement: after CE_YanlingPresets.js and before CE_YanlingUI.js
  const boot = readJson('boot.json');
  const scripts = boot.scriptFileList;
  const presetsIdx = scripts.indexOf('scripts/CE_YanlingPresets.js');
  const d02Idx = scripts.indexOf('scripts/CE_YanlingPresets_D02.js');
  const uiIdx = scripts.indexOf('scripts/CE_YanlingUI.js');
  assert.ok(presetsIdx >= 0 && d02Idx > presetsIdx && d02Idx < uiIdx, 'CE_YanlingPresets_D02.js must load after CE_YanlingPresets.js and before CE_YanlingUI.js');

  // Verify domain registration succeeds with zero duplicates or rejections
  Presets.resetToStarters();
  const regRes = Presets.registerDomain('D02', D02.presets, { registry: Registry });
  assert.equal(regRes.ok, true, `registerDomain failed: ${JSON.stringify(regRes.rejected)}`);
  assert.equal(regRes.registeredCount, D02.presets.length);
  assert.deepEqual(regRes.skippedDuplicates, []);
  assert.deepEqual(regRes.rejected, []);

  // Verify every preset follows yl_d02_ prefix, has Chinese title/description/tags, and passes Schema v1
  const kindsSeen = new Set();
  for (const preset of D02.presets) {
    assert.match(preset.id, /^yl_d02_[a-z0-9_]+$/, `Preset ID must use yl_d02_ prefix: ${preset.id}`);
    assert.equal(preset.domainId, 'D02');
    assert.ok(/[\u4e00-\u9fff]/.test(preset.title), `Preset title must contain Chinese: ${preset.id}`);
    assert.ok(/[\u4e00-\u9fff]/.test(preset.description), `Preset description must contain Chinese: ${preset.id}`);
    assert.ok(Array.isArray(preset.tags) && preset.tags.length >= 2, `Preset must have searchable tags: ${preset.id}`);
    kindsSeen.add(preset.kind);

    const payload = Presets.toYanlingPayload(preset.id);
    assert.ok(payload, `toYanlingPayload returned null for ${preset.id}`);
    const check = Schema.validateYanling(payload, Registry);
    assert.equal(check.ok, true, `Schema validation failed for ${preset.id}: ${check.errors.join('; ')}`);

    // Verify declared executionKind matches Schema classification
    const computedExecKind = Schema.getExecutionKind(payload, Registry);
    assert.equal(preset.executionKind, computedExecKind, `executionKind mismatch on ${preset.id}`);
  }

  assert.equal(kindsSeen.has('action'), true, 'D02 must implement action presets');
  assert.equal(kindsSeen.has('watcher'), true, 'D02 must implement watcher presets');
  assert.equal(kindsSeen.has('guard'), true, 'D02 must implement guard presets');
});

test('Slice 2: 5-source audit --domain D02 passes 100% with 0 uncovered assets, 0 dangling IDs, and all D02 presets bound', () => {
  const auditor = loadModule('tools/audit_yanling_5source.js');
  const ledger = readJson('data/yanling/0.5.13.8/audit-5source-ledger.json');
  const D02 = loadModule('scripts/CE_YanlingPresets_D02.js');

  const res = auditor.auditDomain(ledger, 'D02', { enforceOfficialCounts: true });
  assert.equal(res.ok, true, `auditDomain(D02) failed:\n${res.errors.slice(0, 20).join('\n')}`);
  assert.equal(res.ownedAssetCount, 219);
  assert.deepEqual(res.uncoveredAssetIds, []);
  assert.deepEqual(res.danglingPresetIds, []);
  assert.deepEqual(res.errors, []);

  // Also ensure every exported D02 preset is referenced by at least one binding (zero orphan presets)
  const bindingDoc = readJson('data/yanling/0.5.13.8/domains/D02.json');
  assert.equal(bindingDoc.dolVersion, '0.5.13.8');
  assert.equal(bindingDoc.presetFile, 'scripts/CE_YanlingPresets_D02.js');
  const referenced = new Set();
  for (const entry of Object.values(bindingDoc.bindings)) {
    const ids = Array.isArray(entry) ? entry : entry.presetIds;
    for (const id of ids) referenced.add(id);
  }
  for (const preset of D02.presets) {
    assert.equal(referenced.has(preset.id), true, `Preset ${preset.id} is not bound in data/yanling/0.5.13.8/domains/D02.json`);
  }
});

function createD02FakeHost(overrides = {}) {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const Catalog = loadModule('scripts/CE_StoryCatalog.js');
  const Presets = loadModule('scripts/CE_YanlingPresets.js');
  const StoreMod = loadModule('scripts/CE_YanlingStore.js');

  const beastTypes = [
    'dog', 'cat', 'pig', 'wolf', 'dolphin', 'lizard', 'bear',
    'boar', 'horse', 'fox', 'hawk', 'cow', 'spider', 'snake',
  ];
  const beastSettings = {};
  for (const t of beastTypes) {
    beastSettings[t] = {
      maleChance: 50,
      maleChanceMale: 50,
      maleChanceFemale: 50,
      monsterChance: 20,
      hallucinationsOnly: false,
      bestiality: true,
    };
  }

  const V = {
    // Academic & life skills
    science: 100, maths: 120, english: 140, history: 80, school: 440,
    sciencetrait: 0, mathstrait: 0, englishtrait: 0, historytrait: 0, schooltrait: 0,
    skulduggery: 50, skulduggeryday: 0, danceskill: 60, swimmingskill: 70,
    athletics: 80, tending: 40, housekeeping: 30,
    // Sex skills & stats
    seductionskill: 50, oralskill: 40, vaginalskill: 30, penileskill: 20,
    analskill: 10, handskill: 25, feetskill: 15, bottomskill: 35,
    thighskill: 45, chestskill: 55,
    stat_sex: {
      oral: 1, vaginal: 1, penile: 1, anal: 1, hand: 1, feet: 1, bottom: 1, thigh: 1, chest: 1,
      orgasmcount: 0, ejacstat: 0, swallowstat: 0, moleststat: 0, rapestat: 0,
      beastrapestat: 0, tentaclerapestat: 0, vorestat: 0,
    },
    // Core combat & defense
    physique: 5000, physiquemax: 20000, willpower: 200, willpowermax: 1000,
    infinitespray: 0, spray: 1, spraymax: 3, angelBanish: 0, angelBanishMax: 1,
    fame: { scrap: 10, sex: 5, exhibitionism: 5 },
    // Lewdness, traits, attitudes, allure
    promiscuity: 15, exhibitionism: 25, deviancy: 10,
    attitudesControl: {
      unlockExhibitionismUnderwear: false,
      unlockExhibitionismNude: false,
      unlockLewd: false,
      unlockDefaultActions: false,
    },
    uncomfortable: { underwear: true, nude: true, lewd: true },
    orgasmtrait: 0, ejactrait: 0, molesttrait: 0, rapetrait: 0,
    bestialitytrait: 0, tentacletrait: 0, voretrait: 0, milkdranktrait: 0, choketrait: 0,
    backgroundTraits: [],
    specialClothesEffects: { bimbo: { total: 0 } },
    crossdressingTrait: 0, nectar_addiction: 0, nectar_timer: 0,
    submissive: 1000, speech_attitude: 'neutral', assertiveaction: 'submissive',
    masochism: 50, masochism_level: 0, sadism: 50, sadism_level: 0, grace: 0,
    alluretest: 0, dontHide: false, baseAllure: 1200, allure: 1500, outside: 0,
    // School uniform & discipline
    worn: {
      upper: { name: 't-shirt', type: ['normal'] },
      lower: { name: 'jeans', type: ['normal'] },
    },
    delinquency: 400, detention: 120,
    daily: {
      sydney: { clothesWarn: 1 },
      ex: { road: 0, cream: 0, flyover: 0, lorries: 0 },
    },
    // Exhibitionism & masturbation
    exhibitionismrun: '', exhibitionismrunon: 0,
    corruptionMasturbation: true, corruptionMasturbationCount: 4,
    earSlime: { event: 'masturbate', defyCooldown: 5 },
    timer: 10, finish: 0,
    // Combat, stalk, machine, vore, tentacles, swarm, struggle
    combat: 0, enemyno: 2, enemyhealth: 200, enemyhealthmax: 200,
    enemyarousal: 150, enemyarousalmax: 500, enemytrust: 0, enemyanger: 50,
    consensual: 0, position: 'missionary', alarm: 0, rescue: 0,
    leftarm: 'bound', rightarm: 'bound', suffocating: 0, pain: 20, stress: 100, control: 800, controlmax: 1000,
    oxygen: 1200, oxygenmax: 1200,
    NPCList: [
      { lefthand: 'arms', righthand: 'neck', distance: 1 },
      { lefthand: 0, righthand: 0, distance: 2 },
    ],
    stalk_end: '',
    machine: { number: 2, speed: 3 },
    vorestage: 3, vorestomach: 2, vorecreature: 'whale', vorestruggle: 1,
    tentacles: { active: 4 },
    swimdistance: 15,
    struggle: { done: 0, number: 2 },
    // Beast settings
    settings: {
      beastSettings,
      namedBeasts: {
        blackwolf: { monsterChance: 0, hallucinationsOnly: false },
        greathawk: { monsterChance: 0, hallucinationsOnly: false },
        nightmonster: { monsterChance: 0, hallucinationsOnly: false },
      },
    },
    genericBeastSettings: {
      beastMaleChance: 50,
      beastMaleChanceMale: 50,
      beastMaleChanceFemale: 50,
      monsterChance: 20,
      monsterHallucinationsOnly: false,
    },
    location: 'town', bus: 'high', inwater: 0,
    ...(overrides.vars || {}),
  };

  const playedPassages = [];
  const launchedEvents = [];
  let sandboxActive = Boolean(overrides.sandboxActive);
  let endCombatCalls = 0;

  const storage = createStorage();
  const store = StoreMod.createStore({ storage, schema: Schema, registry: Registry });

  const host = createFakeHost({
    V: Object.assign({ passage: 'High Street' }, V),
    setup: {
      CEYanlingSchema: Schema,
      CEYanlingRegistry: Registry,
      CEYanlingStore: store,
      CEYanlingPresets: Presets,
      CEStoryCatalog: Catalog,
      CEStorySandbox: {
        isActive: () => sandboxActive,
      },
      CEStoryRecipeRunner: {
        launch(entry, opts) {
          launchedEvents.push({ eventId: entry?.eventId, mode: opts?.mode, entry });
          return { ok: true, targetPassage: entry?.trigger?.passage || entry?.eventId };
        },
      },
    },
  });

  host.Story = {
    has(name) {
      return typeof name === 'string' && name.trim().length > 0;
    },
  };
  host.Engine = {
    play(passage) {
      playedPassages.push(passage);
      host.State.variables.passage = passage;
    },
  };
  host.endcombat = () => {
    endCombatCalls += 1;
    host.State.variables.combat = 0;
  };

  return {
    host,
    store,
    Schema,
    Registry,
    Presets,
    Catalog,
    playedPassages,
    launchedEvents,
    setSandboxActive(flag) {
      sandboxActive = Boolean(flag);
    },
    getEndCombatCalls: () => endCombatCalls,
  };
}

test('Slice 3: Browser registration supports immediate mount and :storyready fallback; every preset clones to editable custom Yanling with Chinese summary', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const Presets = loadModule('scripts/CE_YanlingPresets.js');
  const D02 = loadModule('scripts/CE_YanlingPresets_D02.js');
  const StoreMod = loadModule('scripts/CE_YanlingStore.js');

  // 1) Immediate browser registration when setup.CEYanlingPresets already exists
  Presets.resetToStarters();
  const immediateWin = { setup: { CEYanlingPresets: Presets } };
  const mountedNow = D02.register(immediateWin);
  assert.equal(mountedNow, true);
  assert.equal(Presets.byDomain('D02').length, D02.presets.length);

  // 2) Deferred :storyready.CEYanlingPresets_D02 fallback when CEYanlingPresets arrives later
  Presets.resetToStarters();
  const handlers = new Map();
  const fakeDoc = {};
  const deferredWin = {
    document: fakeDoc,
    setup: {},
    jQuery(target) {
      assert.equal(target, fakeDoc);
      return {
        off(evName, fn) {
          if (!fn) handlers.delete(evName);
          else if (handlers.get(evName) === fn) handlers.delete(evName);
          return this;
        },
        on(evName, fn) {
          handlers.set(evName, fn);
          return this;
        },
      };
    },
  };
  assert.equal(D02.register(deferredWin), false);
  assert.equal(handlers.has(':storyready.CEYanlingPresets_D02'), true);

  // Simulate CEYanlingPresets mounting before :storyready fires
  deferredWin.setup.CEYanlingPresets = Presets;
  handlers.get(':storyready.CEYanlingPresets_D02')();
  assert.equal(Presets.byDomain('D02').length, D02.presets.length);
  assert.equal(handlers.has(':storyready.CEYanlingPresets_D02'), false, 'Fallback handler should unsubscribe after mounting');

  // 3) Every D02 preset clones cleanly to an editable custom Yanling with Chinese summary
  const store = StoreMod.createStore({ storage: createStorage(), schema: Schema, registry: Registry });
  for (const preset of D02.presets) {
    const cloneRes = Presets.cloneToCustomYanling(preset.id, { store });
    assert.equal(cloneRes.ok, true, `cloneToCustomYanling failed for ${preset.id}: ${JSON.stringify(cloneRes.errors)}`);
    assert.equal(cloneRes.item.sourcePresetId, preset.id);
    assert.equal(cloneRes.item.kind, preset.kind);

    const validated = Schema.validateYanling(cloneRes.item, Registry);
    assert.equal(validated.ok, true, `Cloned Yanling invalid for ${preset.id}: ${validated.errors.join('; ')}`);

    const summary = Schema.summarizeYanling(cloneRes.item, Registry);
    assert.ok(typeof summary === 'string' && summary.trim().length > 0, `Empty summary for ${preset.id}`);
    assert.ok(/[\u4e00-\u9fff]/.test(summary), `Summary must be human-readable Chinese for ${preset.id}: ${summary}`);
  }
});

test('Slice 4: Every D02 action preset executes cleanly on fake DoL host (instant presets support 100% lossless Undo; scene-jump presets verify guardrails & targets)', () => {
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const D02 = loadModule('scripts/CE_YanlingPresets_D02.js');

  const actionPresets = D02.presets.filter(p => p.kind === 'action');
  const instantActions = actionPresets.filter(p => p.executionKind === 'instant');
  const sceneJumpActions = actionPresets.filter(p => p.executionKind === 'scene-jump');
  assert.ok(instantActions.length >= 20, 'Expected rich set of instant D02 actions');
  assert.ok(sceneJumpActions.length >= 10, 'Expected rich set of scene-jump D02 actions');

  // 1) Execute every instant action preset + verify concrete mutation + verify 100% exact single-step Undo restoration
  for (const preset of instantActions) {
    const ctx = createD02FakeHost();
    ctx.Presets.resetToStarters();
    ctx.Presets.registerDomain('D02', D02.presets, { registry: ctx.Registry });
    const runtime = RuntimeMod.createRuntime({ host: ctx.host, schema: ctx.Schema, registry: ctx.Registry, store: ctx.store });

    const beforeSnapshot = JSON.parse(JSON.stringify(ctx.host.State.variables));
    const payload = ctx.Presets.toYanlingPayload(preset.id);
    payload.id = preset.id;

    const execRes = runtime.executeAction(payload, { host: ctx.host });
    assert.equal(execRes.ok, true, `Instant preset ${preset.id} failed: ${execRes.error}`);
    assert.equal(execRes.executionKind, 'instant');
    assert.equal(execRes.undoable, true, `Instant preset ${preset.id} must be undoable`);
    assert.ok(Array.isArray(execRes.changes) && execRes.changes.length >= 1, `Instant preset ${preset.id} must report changes`);

    // Spot-check key domain behaviors against DoL 0.5.13.8 source semantics
    const V = ctx.host.State.variables;
    if (preset.id === 'yl_d02_school_uniform_compliance') {
      assert.deepEqual(V.worn.upper.type, ['normal', 'school']);
      assert.deepEqual(V.worn.lower.type, ['normal', 'school']);
      assert.equal(V.delinquency, 0);
      assert.equal(V.detention, 0);
      assert.equal(V.daily.sydney.clothesWarn, 0);
    } else if (preset.id === 'yl_d02_beasts_all_monster_people') {
      assert.equal(V.settings.beastSettings.wolf.monsterChance, 100);
      assert.equal(V.settings.beastSettings.snake.monsterChance, 100);
      assert.equal(V.settings.namedBeasts.blackwolf.monsterChance, 100);
      assert.equal(V.genericBeastSettings.monsterChance, 100);
    } else if (preset.id === 'yl_d02_beasts_all_male') {
      assert.equal(V.settings.beastSettings.dog.maleChance, 100);
      assert.equal(V.settings.beastSettings.horse.maleChanceFemale, 100);
      assert.equal(V.genericBeastSettings.beastMaleChance, 100);
    } else if (preset.id === 'yl_d02_beasts_all_female') {
      assert.equal(V.settings.beastSettings.cow.maleChance, 0);
      assert.equal(V.settings.beastSettings.fox.maleChanceMale, 0);
      assert.equal(V.genericBeastSettings.beastMaleChance, 0);
    } else if (preset.id === 'yl_d02_combat_instant_win_escape') {
      assert.equal(V.enemyhealth, 0);
      assert.equal(V.finish, 1);
      assert.equal(V.alarm, 1);
      assert.equal(V.rescue, 1);
      assert.equal(V.leftarm, 0);
      assert.equal(V.rightarm, 0);
      assert.equal(V.NPCList[0].lefthand, 0);
      assert.equal(V.NPCList[0].righthand, 0);
    } else if (preset.id === 'yl_d02_combat_instant_enemy_climax') {
      assert.equal(V.enemyarousal, 10000);
    } else if (preset.id === 'yl_d02_combat_pacify_consensual') {
      assert.equal(V.consensual, 1);
      assert.equal(V.enemytrust, 2000);
      assert.equal(V.enemyanger, 0);
      assert.equal(V.position, 'missionary');
    } else if (preset.id === 'yl_d02_combat_escalate_doggy') {
      assert.equal(V.consensual, 0);
      assert.equal(V.position, 'doggy');
    } else if (preset.id === 'yl_d02_stalk_instant_escape') {
      assert.equal(V.stalk_end, 'escaped');
      assert.equal(V.NPCList[0].distance, 10);
    } else if (preset.id === 'yl_d02_machine_shutdown_escape') {
      assert.equal(V.machine.number, 0);
      assert.equal(V.machine.speed, 0);
      assert.equal(V.finish, 1);
    } else if (preset.id === 'yl_d02_vore_instant_escape') {
      assert.equal(V.vorestage, 0);
      assert.equal(V.vorestomach, 0);
      assert.equal(V.finish, 1);
    } else if (preset.id === 'yl_d02_tentacle_swarm_struggle_escape') {
      assert.equal(V.tentacles.active, 0);
      assert.equal(V.swimdistance, 0);
      assert.equal(V.timer, 0);
      assert.equal(V.struggle.done, 20);
      assert.equal(V.finish, 1);
    } else if (preset.id === 'yl_d02_masturbation_slime_release') {
      assert.equal(V.corruptionMasturbation, false);
      assert.equal(V.corruptionMasturbationCount, 0);
      assert.equal(V.earSlime.event, '');
      assert.equal(V.finish, 1);
    } else if (preset.id === 'yl_d02_exhibition_challenge_ready') {
      assert.equal(V.daily.ex.road, 1);
      assert.equal(V.daily.ex.cream, 1);
      assert.equal(V.daily.ex.flyover, 1);
    } else if (preset.id === 'yl_d02_allure_boost_flaunt') {
      assert.equal(V.alluretest, 1);
      assert.equal(V.dontHide, true);
      assert.ok(V.allure >= 7000);
    } else if (preset.id === 'yl_d02_all_special_traits_unlock') {
      assert.equal(V.orgasmtrait, 1);
      assert.equal(V.choketrait, 1);
      assert.ok(V.backgroundTraits.includes('lustful'));
      assert.ok(V.backgroundTraits.includes('plantlover'));
    }

    // Single-step Undo must restore state 100% identically
    assert.equal(runtime.canUndo(), true, `canUndo() must be true after ${preset.id}`);
    const undoRes = runtime.undoLastAction(ctx.host);
    assert.equal(undoRes.ok, true, `Undo failed for ${preset.id}: ${undoRes.error}`);
    assert.deepEqual(ctx.host.State.variables, beforeSnapshot, `Undo did not restore exact state for ${preset.id}`);
  }

  // 2) Execute every scene-jump action preset + verify guardrails & dispatch targets
  for (const preset of sceneJumpActions) {
    const ctx = createD02FakeHost();
    ctx.Presets.resetToStarters();
    ctx.Presets.registerDomain('D02', D02.presets, { registry: ctx.Registry });
    const runtime = RuntimeMod.createRuntime({ host: ctx.host, schema: ctx.Schema, registry: ctx.Registry, store: ctx.store });

    const payload = ctx.Presets.toYanlingPayload(preset.id);
    payload.id = preset.id;

    // Guardrail check: in combat without confirmation must block cleanly
    ctx.host.State.variables.combat = 1;
    const blockedCombat = runtime.executeAction(payload, { host: ctx.host });
    assert.equal(blockedCombat.ok, false, `Scene-jump ${preset.id} must require confirmation in combat`);
    assert.equal(blockedCombat.needsConfirmation, true);
    assert.equal(ctx.playedPassages.length, 0);
    assert.equal(ctx.launchedEvents.length, 0);

    // Guardrail check: in active sandbox without confirmation must block cleanly
    ctx.host.State.variables.combat = 0;
    ctx.setSandboxActive(true);
    const blockedSandbox = runtime.executeAction(payload, { host: ctx.host });
    assert.equal(blockedSandbox.ok, false, `Scene-jump ${preset.id} must require confirmation in sandbox`);
    assert.equal(blockedSandbox.needsConfirmation, true);
    ctx.setSandboxActive(false);

    // Confirmed execution must dispatch cleanly to Engine.play or CEStoryRecipeRunner.launch
    const execRes = runtime.executeAction(payload, { host: ctx.host, confirmed: true });
    assert.equal(execRes.ok, true, `Confirmed scene-jump ${preset.id} failed: ${execRes.error}`);
    assert.equal(execRes.executionKind, 'scene-jump');
    assert.equal(execRes.undoable, false);

    const lastStep = preset.steps[preset.steps.length - 1];
    if (lastStep.blockId === 'play_scene_passage') {
      assert.deepEqual(ctx.playedPassages, [lastStep.params.passage], `Expected Engine.play("${lastStep.params.passage}") for ${preset.id}`);
      if (preset.id === 'yl_d02_trigger_sea_whale_vore') {
        assert.equal(ctx.host.State.variables.vorecreature, 'whale');
        assert.equal(ctx.host.State.variables.bus, 'seabeach');
        assert.equal(ctx.host.State.variables.inwater, 1);
      }
    } else if (lastStep.blockId === 'trigger_event_entry') {
      assert.equal(ctx.launchedEvents.length, 1, `Expected CEStoryRecipeRunner.launch once for ${preset.id}`);
      assert.equal(ctx.launchedEvents[0].eventId, lastStep.params.eventId);
    } else {
      assert.fail(`Unexpected scene-jump blockId ${lastStep.blockId} in ${preset.id}`);
    }
  }
});

test('Slice 5: All D02 watcher presets read populated & empty hosts safely; all D02 guard presets evaluate, fire, pause in sandbox, and preserve manual Undo', () => {
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const D02 = loadModule('scripts/CE_YanlingPresets_D02.js');

  const watchers = D02.presets.filter(p => p.kind === 'watcher');
  const guards = D02.presets.filter(p => p.kind === 'guard');
  assert.equal(watchers.length, 5);
  assert.equal(guards.length, 4);

  // 1) Watchers on populated & empty host
  const popCtx = createD02FakeHost();
  const emptyHost = createFakeHost({ V: {} });
  for (const w of watchers) {
    const readPop = popCtx.Registry.readMetric(w.metric, popCtx.host);
    assert.equal(readPop.ok, true, `Watcher ${w.id} failed on populated host`);
    assert.equal(readPop.missing, false, `Watcher ${w.id} should not be missing on populated host`);
    assert.ok(typeof readPop.display === 'string' && readPop.display.length > 0 && readPop.display !== '—');

    const readEmpty = popCtx.Registry.readMetric(w.metric, emptyHost);
    assert.equal(readEmpty.ok, true, `Watcher ${w.id} threw or failed on empty host`);
    assert.equal(readEmpty.missing, true, `Watcher ${w.id} must report missing=true on empty host`);
    assert.equal(readEmpty.display, '—');
  }

  // 2) Guards: schema check, safe baseline non-match, triggered match + fire + manual Undo preservation + sandbox pause
  const guardScenarios = {
    yl_d02_guard_combat_choke_pain_rescue: {
      safe: { combat: 0, oxygen: 1200, suffocating: 0, pain: 10 },
      triggered: { combat: 1, oxygen: 250, suffocating: 1, pain: 185 },
      verifyAfter(V) {
        assert.equal(V.oxygen, 1200);
        assert.equal(V.pain, 0);
        assert.equal(V.suffocating, 0);
      },
    },
    yl_d02_guard_vore_auto_escape: {
      safe: { vorestage: 0, vorestomach: 0 },
      triggered: { vorestage: 4, vorestomach: 3, finish: 0 },
      verifyAfter(V) {
        assert.equal(V.vorestage, 0);
        assert.equal(V.vorestomach, 0);
        assert.equal(V.finish, 1);
      },
    },
    yl_d02_guard_machine_auto_shutdown: {
      safe: { machine: { number: 0, speed: 0 }, stress: 100 },
      triggered: { machine: { number: 2, speed: 3 }, stress: 7500, finish: 0 },
      verifyAfter(V) {
        assert.equal(V.machine.number, 0);
        assert.equal(V.machine.speed, 0);
        assert.equal(V.stress, 0);
        assert.equal(V.finish, 1);
      },
    },
    yl_d02_guard_school_delinquency_clear: {
      safe: { delinquency: 0, detention: 0 },
      triggered: { delinquency: 500, detention: 180 },
      verifyAfter(V) {
        assert.equal(V.delinquency, 0);
        assert.equal(V.detention, 0);
      },
    },
  };

  for (const g of guards) {
    const scenario = guardScenarios[g.id];
    assert.ok(scenario, `Missing guard test scenario for ${g.id}`);

    const ctx = createD02FakeHost({ vars: scenario.safe });
    ctx.Presets.resetToStarters();
    ctx.Presets.registerDomain('D02', D02.presets, { registry: ctx.Registry });
    const runtime = RuntimeMod.createRuntime({ host: ctx.host, schema: ctx.Schema, registry: ctx.Registry, store: ctx.store });

    const payload = ctx.Presets.toYanlingPayload(g.id);
    payload.id = g.id;
    assert.equal(ctx.Schema.canUseInAutoGuard(payload, ctx.Registry), true, `Guard ${g.id} must be Auto-Guard eligible`);

    // Safe state should NOT match
    const safeEval = runtime.evaluateGuard(payload, ctx.host);
    assert.equal(safeEval.ok, true);
    assert.equal(safeEval.matched, false, `Guard ${g.id} should not match safe baseline`);

    // Execute a manual instant action first to populate the manual Undo buffer
    const manualPayload = ctx.Presets.toYanlingPayload('yl_d02_academic_skills_max');
    manualPayload.id = 'yl_d02_academic_skills_max';
    assert.equal(runtime.executeAction(manualPayload, { host: ctx.host }).ok, true);
    assert.equal(runtime.canUndo(), true);

    // Apply triggered state
    Object.assign(ctx.host.State.variables, JSON.parse(JSON.stringify(scenario.triggered)));

    // Sandbox active -> guard must pause cleanly with ZERO mutations
    ctx.setSandboxActive(true);
    const pausedRes = runtime.runGuards(g.trigger, { host: ctx.host, rules: [payload] });
    assert.equal(pausedRes.skipped, true);
    assert.equal(pausedRes.reason, 'sandbox_paused');
    assert.equal(pausedRes.fired.length, 0);
    ctx.setSandboxActive(false);

    // Active run -> guard evaluates true, fires cleanly, mutates target vars, and preserves manual Undo!
    const trigEval = runtime.evaluateGuard(payload, ctx.host);
    assert.equal(trigEval.ok, true);
    assert.equal(trigEval.matched, true, `Guard ${g.id} must match triggered state`);

    const runRes = runtime.runGuards(g.trigger, { host: ctx.host, rules: [payload] });
    assert.equal(runRes.ok, true);
    assert.equal(runRes.skipped, false);
    assert.equal(runRes.fired.length, 1, `Guard ${g.id} failed to fire`);
    assert.equal(runRes.fired[0].ok, true, `Guard ${g.id} execution errored: ${runRes.fired[0].error}`);
    scenario.verifyAfter(ctx.host.State.variables);

    // Manual Undo buffer MUST remain untouched after Auto-Guard fires!
    assert.equal(runtime.canUndo(), true, `Auto-Guard ${g.id} must NOT overwrite manual Undo buffer`);
    assert.equal(runtime.getUndoMeta().actionId, 'yl_d02_academic_skills_max');
  }
});

test('Slice 6: Every trigger_event_entry eventId exists verbatim in CE_StoryCatalog.js and every play_scene_passage exists verbatim in DoL 0.5.13.8 source', () => {
  const D02 = loadModule('scripts/CE_YanlingPresets_D02.js');
  const Catalog = loadModule('scripts/CE_StoryCatalog.js');
  const catalogEventIds = new Set((Catalog.EVENTS || []).map(ev => ev.eventId));

  const checkedEventIds = [];
  const checkedPassages = [];
  for (const preset of D02.presets) {
    for (const step of preset.steps || []) {
      if (step.blockId === 'trigger_event_entry') {
        const eid = step.params?.eventId;
        assert.ok(catalogEventIds.has(eid), `Preset ${preset.id} references unknown StoryCatalog eventId: ${eid}`);
        checkedEventIds.push(eid);
      } else if (step.blockId === 'play_scene_passage') {
        const passage = step.params?.passage;
        assert.ok(typeof passage === 'string' && passage.trim().length > 0, `Preset ${preset.id} missing passage name`);
        checkedPassages.push({ presetId: preset.id, passage: passage.trim() });
      }
    }
  }
  assert.ok(checkedEventIds.length >= 10, 'Expected D02 to link verified CE_StoryCatalog eventIds');
  assert.ok(checkedPassages.length >= 3, 'Expected D02 to link verified play_scene_passage targets');

  // Verify every play_scene_passage verbatim against official DoL 0.5.13.8 .twee tree when present
  const dolGameDir = '/Users/chen/.gemini/antigravity/brain/19826756-1b7e-439b-bf38-1ad9564b5360/scratch/dol-0.5.13.8/game';
  if (fs.existsSync(dolGameDir)) {
    const passageNames = new Set();
    const walk = dir => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.twee')) {
          const text = fs.readFileSync(full, 'utf8');
          for (const line of text.split(/\r?\n/)) {
            if (line.startsWith(':: ')) {
              const name = line.slice(3).replace(/\s+\[[^\]]*\]\s*$/, '').trim();
              if (name) passageNames.add(name);
            }
          }
        }
      }
    };
    walk(dolGameDir);

    for (const { presetId, passage } of checkedPassages) {
      assert.ok(passageNames.has(passage), `Preset ${presetId} play_scene_passage "${passage}" not found verbatim in DoL 0.5.13.8 source`);
    }
  }
});
