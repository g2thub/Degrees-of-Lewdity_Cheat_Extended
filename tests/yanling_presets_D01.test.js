'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { createFakeHost, createStorage } = require('./helpers/fake_host');

const ROOT = path.resolve(__dirname, '..');

function loadModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  delete require.cache[fullPath];
  return require(fullPath);
}

test('Slice 1: D01 module exports valid yl_d01_* presets, registers immediately or on :storyready, and clones to editable custom Yanling', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const Presets = loadModule('scripts/CE_YanlingPresets.js');
  const StoreMod = loadModule('scripts/CE_YanlingStore.js');
  const D01 = loadModule('scripts/CE_YanlingPresets_D01.js');

  assert.equal(D01.domainId, 'D01', 'module must export domainId === "D01"');
  assert.ok(Array.isArray(D01.presets) && D01.presets.length >= 15, 'D01 must export a substantive preset array');

  Presets.resetToStarters();
  const regRes = Presets.registerDomain('D01', D01.presets, { registry: Registry });
  assert.equal(regRes.ok, true, `registerDomain("D01") failed: ${JSON.stringify(regRes)}`);
  assert.equal(regRes.registeredCount, D01.presets.length);
  assert.deepEqual(regRes.skippedDuplicates, []);
  assert.deepEqual(regRes.rejected, []);

  const kinds = new Set();
  const execKinds = new Set();
  const seenIds = new Set();
  const store = StoreMod.createStore({ storage: createStorage(), schema: Schema, registry: Registry });
  const host = createFakeHost({
    setup: {
      CEYanlingSchema: Schema,
      CEYanlingRegistry: Registry,
      CEYanlingPresets: Presets,
      CEYanlingStore: store,
    },
  });

  for (const preset of D01.presets) {
    assert.ok(
      typeof preset.id === 'string' && preset.id.startsWith('yl_d01_'),
      `preset id must start with yl_d01_: ${preset.id}`,
    );
    assert.ok(!seenIds.has(preset.id), `duplicate preset id: ${preset.id}`);
    seenIds.add(preset.id);
    assert.equal(preset.domainId, 'D01', `preset ${preset.id} must declare domainId "D01"`);
    assert.ok(/[\u4e00-\u9fff]/.test(preset.title), `preset ${preset.id} must have Simplified Chinese title`);
    assert.ok(/[\u4e00-\u9fff]/.test(preset.description), `preset ${preset.id} must have Simplified Chinese description`);
    assert.ok(Array.isArray(preset.tags) && preset.tags.length >= 2, `preset ${preset.id} must include searchable tags`);

    kinds.add(preset.kind);
    execKinds.add(preset.executionKind);

    const payload = Presets.toYanlingPayload(preset.id);
    assert.ok(payload, `toYanlingPayload failed for ${preset.id}`);
    const check = Schema.validateYanling(payload, Registry);
    assert.equal(check.ok, true, `Schema validation failed for ${preset.id}: ${check.errors.join('; ')}`);

    const summary = Presets.summarizePreset(preset, { schema: Schema, registry: Registry });
    assert.ok(
      typeof summary === 'string' && summary.trim().length >= 4 && /[\u4e00-\u9fff]/.test(summary),
      `preset ${preset.id} must produce a readable Chinese summary, got: ${summary}`,
    );

    const cloned = Presets.cloneToCustomYanling(preset.id, { host, store });
    assert.equal(cloned.ok, true, `cloneToCustomYanling failed for ${preset.id}: ${JSON.stringify(cloned.errors)}`);
    assert.equal(cloned.item.sourcePresetId, preset.id);
    assert.equal(cloned.item.kind, preset.kind);
    if (preset.kind === 'action' || preset.kind === 'guard') {
      assert.ok(Array.isArray(cloned.item.steps) && cloned.item.steps.length >= 1);
    }
    if (preset.kind === 'watcher') {
      assert.ok(cloned.item.metric && cloned.item.metric.metricId);
    }
    if (preset.kind === 'guard') {
      assert.ok(Array.isArray(cloned.item.conditions) && cloned.item.conditions.length >= 1);
    }
  }

  assert.ok(kinds.has('action') && kinds.has('watcher') && kinds.has('guard'), 'D01 must cover action, watcher, and guard');
  assert.ok(execKinds.has('instant') && execKinds.has('scene-jump'), 'D01 must cover both instant and scene-jump presets');

  // Verify browser VM immediate registration & deferred :storyready registration
  const immediateHost = createFakeHost();
  immediateHost.runScript('scripts/CE_YanlingSchema.js');
  immediateHost.runScript('scripts/CE_YanlingRegistry.js');
  immediateHost.runScript('scripts/CE_YanlingPresets.js');
  immediateHost.runScript('scripts/CE_YanlingPresets_D01.js');
  const registeredImmediate = immediateHost.setup.CEYanlingPresets.byDomain('D01').filter(p => p.id.startsWith('yl_d01_'));
  assert.equal(registeredImmediate.length, D01.presets.length, 'immediate browser mount must register all D01 presets');

  const deferredHost = createFakeHost();
  deferredHost.runScript('scripts/CE_YanlingPresets_D01.js');
  deferredHost.runScript('scripts/CE_YanlingSchema.js');
  deferredHost.runScript('scripts/CE_YanlingRegistry.js');
  deferredHost.runScript('scripts/CE_YanlingPresets.js');
  deferredHost.trigger(':storyready');
  const registeredDeferred = deferredHost.setup.CEYanlingPresets.byDomain('D01').filter(p => p.id.startsWith('yl_d01_'));
  assert.equal(registeredDeferred.length, D01.presets.length, 'deferred :storyready mount must register all D01 presets');
});

const BODY_LIQUID_PARTS = [
  'neck', 'rightarm', 'leftarm', 'thigh', 'bottom', 'tummy', 'chest', 'face',
  'hair', 'feet', 'vaginaoutside', 'vagina', 'penis', 'anus', 'mouth',
];

const ALL_PILL_NAMES = [
  'bottom reduction', 'bottom growth', 'bottom blocker',
  'breast reduction', 'breast growth', 'breast blocker',
  'penis reduction', 'penis growth', 'penis blocker',
  'fertility booster', 'contraceptive', 'Anti-Parasite Cream',
  "asylum's prescription", "Dr Harper's prescription", 'Hair Growth Formula',
];

function createPopulatedDolD01Vars() {
  const bodyliquid = {};
  for (const part of BODY_LIQUID_PARTS) {
    bodyliquid[part] = { goo: 2, semen: 1, nectar: 1 };
  }
  const pills = {};
  for (const name of ALL_PILL_NAMES) {
    pills[name] = { autoTake: false, doseTaken: 0, owned: 2, overdose: 1 };
  }
  return {
    passage: 'Domus Street',
    location: 'town',
    combat: 0,
    timeStamp: Math.floor(Date.UTC(2022, 8, 10, 14, 30, 0) / 1000),
    pain: 95,
    stress: 9200,
    stressmax: 10000,
    trauma: 4300,
    traumamax: 5000,
    tiredness: 1500,
    arousal: 6200,
    arousalmax: 10000,
    control: 180,
    controlmax: 1000,
    purity: 750,
    awareness: 120,
    awarelevel: 0,
    drunk: 500,
    drunkmax: 1000,
    drugged: 450,
    hallucinogen: 350,
    oxygen: 400,
    oxygenmax: 1200,
    beauty: 3500,
    beautymax: 10000,
    physique: 5000,
    physiquemax: 20000,
    willpower: 450,
    willpowermax: 1000,
    facebruise: 40,
    chestbruise: 25,
    tummybruise: 0,
    vaginabruise: 0,
    penisbruise: 0,
    anusbruise: 0,
    bottombruise: 15,
    thighbruise: 0,
    neckbruise: 10,
    upperwet: 150,
    upperwetstage: 2,
    lowerwet: 120,
    lowerwetstage: 2,
    underupperwet: 110,
    underupperwetstage: 2,
    underlowerwet: 130,
    underlowerwetstage: 2,
    overupperwet: 160,
    overupperwetstage: 2,
    overlowerwet: 140,
    overlowerwetstage: 2,
    orgasmcount: 4,
    orgasmdown: 2,
    sleephour: 6,
    passout: 'cold',
    passoutstat: 3,
    hygiene: 1400,
    goooutsidecount: 24,
    semenoutsidecount: 12,
    nectaroutsidecount: 12,
    liquidoutsidecount: 48,
    goocount: 42,
    semencount: 21,
    nectarcount: 21,
    liquidcount: 84,
    lactating: 0,
    lactation_pressure: 10,
    milk_volume: 100,
    milk_amount: 40,
    semen_volume: 100,
    semen_amount: 40,
    money: 50000,
    tipmod: 1,
    rentMoney: 10000,
    rentTime: 2,
    spray: 1,
    spraymax: 3,
    infinitespray: 0,
    condoms: 2,
    pregnancyTest: 1,
    milkshake: 0,
    popcorn: 0,
    timer: 90,
    alluretest: 0,
    medicated: 1,
    asylummedicated: 1,
    pillsConsumed: 5,
    breastgrowthtimer: 450,
    bottomgrowthtimer: 450,
    penisgrowthtimer: 450,
    gamemode: 'normal',
    ironmanmode: false,
    CE_featBypass: false,
    feats: {
      locked: true,
      soft: true,
      allSaves: { points: 20 },
      currentSave: {},
      filter: 'All',
    },
    featsBoosts: {
      pointsUsed: 0,
      upgrades: {},
    },
    pubfame: {
      task: '',
      status: 'ready',
    },
    harper_appointments: {
      enabled: false,
      dog: 0,
      exam: 0,
      hypnosis: 0,
    },
    daily: {
      harperVisit: 1,
      pharm: { closed: 1 },
    },
    player: {
      sex: 'f',
      gender: 'f',
      bodyTemperature: 33.8,
      bodyliquid,
      virginity: {
        vaginal: false,
        penile: false,
        anal: false,
        oral: false,
        kiss: false,
        handholding: false,
        temple: false,
      },
      inventory: {
        sextoys: {
          lube: [],
        },
      },
    },
    sexStats: {
      pills: {
        boughtOnce: false,
        lastTaken: { bottom: '', breast: '', penis: '', pregnancy: '' },
        mostTaken: { bottom: '', breast: '', penis: '', pregnancy: '' },
        pills,
      },
    },
    worn: {
      over_upper: { name: 'coat', variable: 'coat', integrity: 25, integrity_max: 200 },
      upper: { name: 'shirt', variable: 'shirt', integrity: 30, integrity_max: 120 },
      lower: { name: 'jeans', variable: 'jeans', integrity: 50, integrity_max: 150 },
      under_upper: { name: 'bra', variable: 'bra', integrity: 20, integrity_max: 100 },
      under_lower: { name: 'panties', variable: 'panties', integrity: 15, integrity_max: 80 },
      genitals: { name: 'naked', variable: 'naked', integrity: 0, integrity_max: 0 },
    },
  };
}

function collectDolPassages(gameDir) {
  const passages = new Set();
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith('.twee')) {
        const text = fs.readFileSync(full, 'utf8');
        for (const line of text.split(/\r?\n/)) {
          const m = line.match(/^::\s*([^\[{\r\n]+?)\s*(?:\[[^\]]*\])?\s*(?:\{[^}]*\})?\s*$/);
          if (m && m[1]) passages.add(m[1].trim());
        }
      }
    }
  };
  walk(gameDir);
  return passages;
}

test('Slice 2: Every D01 action preset executes cleanly, instant actions Undo identically, and every passage/eventId exists verbatim in DoL 0.5.13.8 & CE_StoryCatalog', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const Presets = loadModule('scripts/CE_YanlingPresets.js');
  const StoryCatalog = loadModule('scripts/CE_StoryCatalog.js');
  const D01 = loadModule('scripts/CE_YanlingPresets_D01.js');

  const catalogById = new Map(StoryCatalog.EVENTS.map(ev => [ev.eventId, ev]));
  const dolGameDir = '/Users/chen/.gemini/antigravity/brain/19826756-1b7e-439b-bf38-1ad9564b5360/scratch/dol-0.5.13.8/game';
  const hasDolSource = fs.existsSync(dolGameDir);
  const dolPassages = hasDolSource ? collectDolPassages(dolGameDir) : null;

  Presets.resetToStarters();
  Presets.registerDomain('D01', D01.presets, { registry: Registry });

  const actionPresets = D01.presets.filter(p => p.kind === 'action');
  assert.ok(actionPresets.length >= 25, 'expected comprehensive D01 action presets');

  for (const preset of actionPresets) {
    const initialV = createPopulatedDolD01Vars();
    const snapshotBefore = structuredClone(initialV);
    const launchedEvents = [];
    const allowedPassages = new Set([
      'Bedroom',
      'PillCollection',
      'Pharmacy',
      'Ambulance rescue',
      'Hospital Foyer',
      'Hospital Bed',
      "Doctor Harper's Office",
    ]);

    const host = createFakeHost({
      V: initialV,
      passages: [...allowedPassages],
      Time: {
        days: 60,
        month: 10,
        monthDay: 15,
        weekDayName: 'Friday',
        hour: 14,
        minute: 30,
        dayState: 'day',
        season: 'autumn',
        set(ts) { initialV.timeStamp = ts; },
        setTime(h, m) { initialV.timeStamp = (h * 3600) + (m * 60); },
      },
      setup: {
        CEYanlingSchema: Schema,
        CEYanlingRegistry: Registry,
        CEYanlingPresets: Presets,
        CEStoryCatalog: StoryCatalog,
        CEStoryRecipeRunner: {
          launch(entry, opts) {
            launchedEvents.push({ eventId: entry.eventId, mode: opts.mode });
            const targetPassage = entry.trigger?.passage || entry.trigger?.poolPassage || entry.eventId;
            initialV.passage = targetPassage;
            return { ok: true, targetPassage };
          },
        },
        clothes: {
          over_upper: [{ variable: 'coat', integrity_max: 200 }],
          upper: [{ variable: 'shirt', integrity_max: 120 }],
          lower: [{ variable: 'jeans', integrity_max: 150 }],
          under_upper: [{ variable: 'bra', integrity_max: 100 }],
          under_lower: [{ variable: 'panties', integrity_max: 80 }],
        },
      },
    });

    // Verify all referenced passages and eventIds verbatim before executing
    for (const step of preset.steps) {
      if (step.blockId === 'play_scene_passage' || step.blockId === 'teleport_safe_location') {
        const passage = String(step.params?.passage || '').trim();
        assert.ok(passage, `${preset.id} must specify non-empty passage`);
        if (dolPassages) {
          assert.ok(
            dolPassages.has(passage),
            `${preset.id} references passage "${passage}" not found verbatim in DoL 0.5.13.8 source`,
          );
        }
      }
      if (step.blockId === 'trigger_event_entry') {
        const eventId = String(step.params?.eventId || '').trim();
        assert.ok(
          catalogById.has(eventId),
          `${preset.id} references eventId "${eventId}" not found verbatim in CE_StoryCatalog.js`,
        );
      }
    }

    const runtime = RuntimeMod.createRuntime({ host, schema: Schema, registry: Registry });
    const execRes = Presets.executeOrEnablePreset(preset.id, { host, runtime, confirmed: true });
    assert.equal(execRes.ok, true, `Action preset "${preset.id}" failed: ${execRes.error || execRes.summary}`);

    // Protect DoL core structured containers from ever being corrupted into primitives or broken shapes
    assert.equal(typeof host.V.player, 'object');
    assert.equal(typeof host.V.player.bodyliquid, 'object');
    assert.equal(typeof host.V.worn, 'object');
    assert.equal(typeof host.V.sexStats.pills.pills, 'object');
    for (const pillName of ALL_PILL_NAMES) {
      const pObj = host.V.sexStats.pills.pills[pillName];
      assert.ok(pObj && typeof pObj === 'object', `${preset.id} corrupted pill entry "${pillName}"`);
      assert.equal(typeof pObj.owned, 'number');
      assert.equal(typeof pObj.doseTaken, 'number');
      assert.equal(typeof pObj.autoTake, 'boolean');
      assert.equal(typeof pObj.overdose, 'number');
    }

    if (preset.executionKind === 'instant') {
      assert.equal(execRes.undoable, true, `instant preset "${preset.id}" must support single-step Undo`);
      const undoRes = runtime.undoLastAction(host);
      assert.equal(undoRes.ok, true, `Undo failed for "${preset.id}": ${undoRes.error}`);
      assert.deepEqual(
        host.V,
        snapshotBefore,
        `Undo for "${preset.id}" did not restore exact pre-execution state`,
      );
    } else {
      assert.equal(execRes.executionKind, 'scene-jump');
      assert.equal(execRes.undoable, false);
      assert.ok(
        host.playedPassages.length > 0 || launchedEvents.length > 0,
        `scene-jump preset "${preset.id}" must play a passage or launch a Story Catalog event`,
      );
    }
  }

  // Spot-check critical D01 gameplay state mutations independently against DoL 0.5.13.8 ground truth
  const runSingle = presetId => {
    const V = createPopulatedDolD01Vars();
    const host = createFakeHost({
      V,
      setup: {
        CEYanlingSchema: Schema,
        CEYanlingRegistry: Registry,
        CEYanlingPresets: Presets,
        clothes: {
          over_upper: [{ variable: 'coat', integrity_max: 200 }],
          upper: [{ variable: 'shirt', integrity_max: 120 }],
          lower: [{ variable: 'jeans', integrity_max: 150 }],
          under_upper: [{ variable: 'bra', integrity_max: 100 }],
          under_lower: [{ variable: 'panties', integrity_max: 80 }],
        },
      },
    });
    const runtime = RuntimeMod.createRuntime({ host, schema: Schema, registry: Registry });
    const res = Presets.executeOrEnablePreset(presetId, { host, runtime });
    assert.equal(res.ok, true, `${presetId} failed: ${res.error}`);
    return host.V;
  };

  // 1. Emergency recovery resets core vitals + temperature + passout
  const afterEmergency = runSingle('yl_d01_full_emergency_recovery');
  assert.equal(afterEmergency.pain, 0);
  assert.equal(afterEmergency.stress, 0);
  assert.equal(afterEmergency.trauma, 0);
  assert.equal(afterEmergency.control, 1000);
  assert.equal(afterEmergency.oxygen, 1200);
  assert.equal(afterEmergency.player.bodyTemperature, 37);
  assert.equal(afterEmergency.passout, false);

  // 2. Wash clears all 15 bodyliquid parts and hygiene
  const afterWash = runSingle('yl_d01_wash_body_liquids_all');
  assert.equal(afterWash.hygiene, 0);
  assert.equal(afterWash.liquidoutsidecount, 0);
  for (const part of BODY_LIQUID_PARTS) {
    assert.deepEqual(afterWash.player.bodyliquid[part], { goo: 0, semen: 0, nectar: 0 });
  }

  // 3. Drench max satisfies Fully Covered feat threshold (>= 100 outside + >= 5 inner)
  const afterDrench = runSingle('yl_d01_drench_body_liquids_max');
  assert.ok(afterDrench.liquidoutsidecount >= 100);
  assert.equal(afterDrench.player.bodyliquid.anus.goo + afterDrench.player.bodyliquid.anus.semen, 10);
  assert.equal(afterDrench.player.bodyliquid.vagina.goo + afterDrench.player.bodyliquid.vagina.semen, 10);
  assert.equal(afterDrench.player.bodyliquid.mouth.goo + afterDrench.player.bodyliquid.mouth.semen, 10);

  // 4. Unlock all 15 bedroom pills sets owned = 14 on every canonical pill key
  const afterPills = runSingle('yl_d01_pills_unlock_all_15');
  assert.equal(afterPills.sexStats.pills.boughtOnce, true);
  for (const pillName of ALL_PILL_NAMES) {
    assert.equal(afterPills.sexStats.pills.pills[pillName].owned, 14, `pill "${pillName}" must have owned === 14`);
  }

  // 5. Contraceptive + Anti-Parasite Cream shield
  const afterShield = runSingle('yl_d01_pills_contraceptive_parasite_shield');
  assert.equal(afterShield.sexStats.pills.pills.contraceptive.autoTake, true);
  assert.equal(afterShield.sexStats.pills.pills.contraceptive.doseTaken, 1);
  assert.equal(afterShield.sexStats.pills.pills['Anti-Parasite Cream'].doseTaken, 14);

  // 6. Spray max + infinite satisfies Max Those Shots feat (>= 8)
  const afterSpray = runSingle('yl_d01_spray_max_and_infinite');
  assert.equal(afterSpray.spraymax, 8);
  assert.equal(afterSpray.spray, 8);
  assert.equal(afterSpray.infinitespray, 1);

  // 7. Millionaire fund sets £1,000,000 (100_000_000 pence) & tipmod
  const afterMillion = runSingle('yl_d01_money_millionaire_fund');
  assert.equal(afterMillion.money, 100000000);
  assert.equal(afterMillion.tipmod, 10);

  // 8. Lactation & fluids full satisfies Feeling Full feat (>= 2000 & full)
  const afterFluids = runSingle('yl_d01_fluids_lactation_full');
  assert.equal(afterFluids.lactating, 1);
  assert.equal(afterFluids.milk_volume, 3000);
  assert.equal(afterFluids.milk_amount, 3000);
  assert.equal(afterFluids.semen_volume, 3000);
  assert.equal(afterFluids.semen_amount, 3000);

  // 9. Dry and repair all clothes clears overwear wetness too and restores integrity
  const afterDryRepair = runSingle('yl_d01_dry_and_repair_all_clothes');
  assert.equal(afterDryRepair.upperwet, 0);
  assert.equal(afterDryRepair.overupperwet, 0);
  assert.equal(afterDryRepair.overlowerwet, 0);
  assert.equal(afterDryRepair.worn.over_upper.integrity, 200);
  assert.equal(afterDryRepair.worn.upper.integrity, 120);
  assert.equal(afterDryRepair.worn.under_lower.integrity, 80);

  // 10. Most Aware / Most Innocent set exact DoL 0.5.13.8 awarelevel
  const afterAware = runSingle('yl_d01_awareness_most_aware');
  assert.equal(afterAware.awareness, 600);
  assert.equal(afterAware.awarelevel, 4);
  const afterInnocent = runSingle('yl_d01_awareness_most_innocent');
  assert.equal(afterInnocent.awareness, -200);
  assert.equal(afterInnocent.awarelevel, -1);
});

test('Slice 3: Every D01 watcher reads safely on populated and empty hosts, and every D01 guard evaluates, fires, respects sandbox pause, and never clobbers manual Undo', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const Presets = loadModule('scripts/CE_YanlingPresets.js');
  const D01 = loadModule('scripts/CE_YanlingPresets_D01.js');

  Presets.resetToStarters();
  Presets.registerDomain('D01', D01.presets, { registry: Registry });

  const watchers = D01.presets.filter(p => p.kind === 'watcher');
  const guards = D01.presets.filter(p => p.kind === 'guard');
  assert.ok(watchers.length >= 8, 'D01 must provide substantive state watchers');
  assert.ok(guards.length >= 4, 'D01 must provide substantive auto-guards');

  const populatedV = createPopulatedDolD01Vars();
  const populatedHost = createFakeHost({
    V: populatedV,
    Time: {
      days: 60,
      month: 10,
      monthDay: 15,
      weekDayName: 'Friday',
      hour: 14,
      minute: 30,
      dayState: 'day',
      season: 'autumn',
    },
    setup: { CEYanlingSchema: Schema, CEYanlingRegistry: Registry },
  });
  const emptyHost = createFakeHost({
    V: {},
    Time: {},
    setup: { CEYanlingSchema: Schema, CEYanlingRegistry: Registry },
  });

  for (const watcher of watchers) {
    const popRead = Registry.readMetric(watcher.metric, populatedHost);
    assert.equal(popRead.ok, true, `Watcher "${watcher.id}" failed on populated host: ${popRead.error}`);
    assert.equal(popRead.missing, false, `Watcher "${watcher.id}" unexpectedly missing on populated host`);
    assert.ok(typeof popRead.display === 'string' && popRead.display.length > 0);

    const emptyRead = Registry.readMetric(watcher.metric, emptyHost);
    assert.equal(emptyRead.ok, true, `Watcher "${watcher.id}" threw/errored on empty host: ${emptyRead.error}`);
  }

  for (const guard of guards) {
    const V = createPopulatedDolD01Vars();
    let sandboxActive = false;
    const host = createFakeHost({
      V,
      setup: {
        CEYanlingSchema: Schema,
        CEYanlingRegistry: Registry,
        CEStorySandbox: { isActive: () => sandboxActive },
        clothes: {
          over_upper: [{ variable: 'coat', integrity_max: 200 }],
          upper: [{ variable: 'shirt', integrity_max: 120 }],
          lower: [{ variable: 'jeans', integrity_max: 150 }],
          under_upper: [{ variable: 'bra', integrity_max: 100 }],
          under_lower: [{ variable: 'panties', integrity_max: 80 }],
        },
      },
    });
    const runtime = RuntimeMod.createRuntime({ host, schema: Schema, registry: Registry });
    const rule = Presets.toYanlingPayload(guard.id);
    rule.id = guard.id;

    assert.equal(Schema.canUseInAutoGuard(rule, Registry), true, `Guard "${guard.id}" violates auto-guard schema`);
    assert.equal(runtime.canRegisterGuard(rule, host), true, `Guard "${guard.id}" rejected by runtime`);

    const evalRes = runtime.evaluateGuard(rule, host);
    assert.equal(evalRes.ok, true, `evaluateGuard failed for "${guard.id}"`);
    assert.equal(evalRes.matched, true, `Guard "${guard.id}" should match populated emergency fixture`);

    // Execute a manual instant action first to seed Undo buffer, then verify guard firing does NOT clobber Undo!
    const manualRes = runtime.executeAction({
      id: 'manual_seed_undo',
      name: '手动改钱',
      kind: 'action',
      steps: [{ blockId: 'economy_money', params: { mode: 'add', pounds: 100 } }],
    }, { host });
    assert.equal(manualRes.ok, true);
    assert.equal(runtime.canUndo(), true);

    // Sandbox active => guard MUST pause with zero mutations
    sandboxActive = true;
    const pausedRun = runtime.runGuards(rule.trigger, { host, rules: [rule] });
    assert.equal(pausedRun.skipped, true);
    assert.equal(pausedRun.reason, 'sandbox_paused');
    assert.equal(pausedRun.fired.length, 0);

    // Sandbox inactive => guard fires cleanly and keeps manual Undo intact
    sandboxActive = false;
    const activeRun = runtime.runGuards(rule.trigger, { host, rules: [rule] });
    assert.equal(activeRun.ok, true);
    assert.equal(activeRun.fired.length, 1, `Guard "${guard.id}" must fire cleanly`);
    assert.equal(activeRun.fired[0].ok, true, `Guard "${guard.id}" step execution failed: ${activeRun.fired[0].error}`);
    assert.equal(runtime.canUndo(), true, `Guard "${guard.id}" must NOT clobber manual Undo buffer`);

    // Post-fire re-evaluation should now be resolved (no infinite re-fire loop!)
    const reEval = runtime.evaluateGuard(rule, host);
    assert.equal(reEval.matched, false, `Guard "${guard.id}" should resolve its own trigger condition after firing`);
  }
});

test('Slice 4: 5-source static auditor --domain D01 passes 100% coverage and boot.json loads CE_YanlingPresets_D01.js in canonical order', () => {
  const childProcess = require('node:child_process');
  const auditor = loadModule('tools/audit_yanling_5source.js');
  const ledger = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'data/yanling/0.5.13.8/audit-5source-ledger.json'), 'utf8'),
  );

  const res = auditor.auditDomain(ledger, 'D01', { enforceOfficialCounts: true });
  assert.equal(res.ok, true, `auditDomain(D01) failed:\n${res.errors.join('\n')}`);
  assert.equal(res.ownedAssetCount, 92, 'D01 owns 92 mapped assets in DoL 0.5.13.8 5-source ledger');
  assert.deepEqual(res.uncoveredAssetIds, []);
  assert.deepEqual(res.danglingPresetIds, []);

  // Verify binding file schema and notes quality
  const bindingDoc = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'data/yanling/0.5.13.8/domains/D01.json'), 'utf8'),
  );
  assert.equal(bindingDoc.schemaVersion, 1);
  assert.equal(bindingDoc.dolVersion, '0.5.13.8');
  assert.equal(bindingDoc.domainId, 'D01');
  assert.equal(bindingDoc.presetFile, 'scripts/CE_YanlingPresets_D01.js');
  for (const [assetId, binding] of Object.entries(bindingDoc.bindings)) {
    assert.ok(Array.isArray(binding.presetIds) && binding.presetIds.length >= 1, `${assetId} must bind >= 1 preset`);
    assert.ok(typeof binding.notes === 'string' && binding.notes.trim().length >= 4, `${assetId} must include notes`);
  }

  // Verify CLI execution passes with exit code 0
  const cliOut = childProcess.execFileSync(
    process.execPath,
    [path.join(ROOT, 'tools/audit_yanling_5source.js'), '--domain', 'D01'],
    { encoding: 'utf8' },
  );
  assert.match(cliOut, /PASS \[domain D01\]: 100% coverage/);

  // Verify boot.json scriptFileList ordering
  const boot = JSON.parse(fs.readFileSync(path.join(ROOT, 'boot.json'), 'utf8'));
  const scripts = boot.scriptFileList || [];
  const idxPresets = scripts.indexOf('scripts/CE_YanlingPresets.js');
  const idxD01 = scripts.indexOf('scripts/CE_YanlingPresets_D01.js');
  const idxUi = scripts.indexOf('scripts/CE_YanlingUI.js');
  assert.ok(idxPresets >= 0, 'boot.json missing scripts/CE_YanlingPresets.js');
  assert.ok(idxD01 >= 0, 'boot.json missing scripts/CE_YanlingPresets_D01.js');
  assert.ok(idxUi >= 0, 'boot.json missing scripts/CE_YanlingUI.js');
  assert.ok(idxPresets < idxD01 && idxD01 < idxUi, 'CE_YanlingPresets_D01.js must load after CE_YanlingPresets.js and before CE_YanlingUI.js');
});
