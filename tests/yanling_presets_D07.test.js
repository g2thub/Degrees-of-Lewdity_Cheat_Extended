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

test('Slice 1: D07 module exports valid yl_d07_* presets, registers immediately or on :storyready, and clones to editable custom Yanling', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const Presets = loadModule('scripts/CE_YanlingPresets.js');
  const StoreMod = loadModule('scripts/CE_YanlingStore.js');
  const D07 = loadModule('scripts/CE_YanlingPresets_D07.js');

  assert.equal(D07.domainId, 'D07', 'module must export domainId === "D07"');
  assert.ok(Array.isArray(D07.presets) && D07.presets.length >= 25, 'D07 must export a substantive preset array');

  Presets.resetToStarters();
  const regRes = Presets.registerDomain('D07', D07.presets, { registry: Registry });
  assert.equal(regRes.ok, true, `registerDomain("D07") failed: ${JSON.stringify(regRes)}`);
  assert.equal(regRes.registeredCount, D07.presets.length);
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

  for (const preset of D07.presets) {
    assert.ok(
      typeof preset.id === 'string' && preset.id.startsWith('yl_d07_'),
      `preset id must start with yl_d07_: ${preset.id}`,
    );
    assert.ok(!seenIds.has(preset.id), `duplicate preset id: ${preset.id}`);
    seenIds.add(preset.id);
    assert.equal(preset.domainId, 'D07', `preset ${preset.id} must declare domainId "D07"`);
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

  assert.ok(kinds.has('action') && kinds.has('watcher') && kinds.has('guard'), 'D07 must cover action, watcher, and guard');
  assert.ok(execKinds.has('instant') && execKinds.has('scene-jump'), 'D07 must cover both instant and scene-jump presets');

  // Verify browser VM immediate registration & deferred :storyready registration
  const immediateHost = createFakeHost();
  immediateHost.runScript('scripts/CE_YanlingSchema.js');
  immediateHost.runScript('scripts/CE_YanlingRegistry.js');
  immediateHost.runScript('scripts/CE_YanlingPresets.js');
  immediateHost.runScript('scripts/CE_YanlingPresets_D07.js');
  const registeredImmediate = immediateHost.setup.CEYanlingPresets.byDomain('D07').filter(p => p.id.startsWith('yl_d07_'));
  assert.equal(registeredImmediate.length, D07.presets.length, 'immediate browser mount must register all D07 presets');

  const deferredHost = createFakeHost();
  deferredHost.runScript('scripts/CE_YanlingPresets_D07.js');
  deferredHost.runScript('scripts/CE_YanlingSchema.js');
  deferredHost.runScript('scripts/CE_YanlingRegistry.js');
  deferredHost.runScript('scripts/CE_YanlingPresets.js');
  deferredHost.trigger(':storyready');
  const registeredDeferred = deferredHost.setup.CEYanlingPresets.byDomain('D07').filter(p => p.id.startsWith('yl_d07_'));
  assert.equal(registeredDeferred.length, D07.presets.length, 'deferred :storyready mount must register all D07 presets');
});

const TOWN_PROJECT_KEYS = ['bridge', 'road', 'diving', 'thicket', 'green'];
const NEGATIVE_FAME_KEYS = ['sex', 'prostitution', 'rape', 'bestiality', 'exhibitionism', 'pregnancy', 'impreg'];
const POSITIVE_FAME_KEYS = ['scrap', 'good', 'business', 'social', 'model'];
const ALL_13_FAME_KEYS = [...NEGATIVE_FAME_KEYS, ...POSITIVE_FAME_KEYS, 'pimp'];

function createPopulatedDolD07Vars() {
  return {
    passage: 'Domus Street',
    location: 'town',
    bus: 'domus',
    outside: 1,
    combat: 0,
    eventskip: 0,
    stress: 8600,
    stressmax: 10000,
    arousal: 9300,
    arousalmax: 10000,
    awareness: 120,
    physique: 4000,
    money: 50000,
    rentMoney: 30000,
    rentTime: 1,
    babyRent: 10000,
    baileyRefusedToPay: 2,
    baileyRefusedToPayTotal: 20000,
    baileydefeatedchain: 2,
    bailey_confiscation_lost: 1,
    rentThug: { anger: 3 },
    hoursGoneFromHome: 180,
    orphan_hope: 5,
    orphan_reb: 10,
    loft_known: 0,
    loft_upgrade: 0,
    loft_kylar: 0,
    loft_river: 0,
    loft_doren: 0,
    loft_gh: 0,
    loft_sam: 0,
    loft_wren: 0,
    loft_spray: 1,
    loftIngredients: {},
    ward_unlocked: 0,
    mason_pond: 1,
    mason_pond_timer: 5,
    alex_greenhouse: 1,
    alex_greenhouse_timer: 4,
    town_projects: {
      bridge: 1,
      road: 1,
      diving: 1,
      thicket: 1,
      green: 1,
    },
    flats_progress: 0,
    flats_window_init: 0,
    flats_superintendent: 0,
    flats_vents_init: 0,
    flats_canal: 45,
    hookah_state: 1,
    hookah_plot: 1,
    hookah: {
      juice: 3,
      lurkers: 1,
    },
    soup_kitchen_known: 0,
    park_fame: 65,
    park_run_seen_by: ['whitney', 'bailey'],
    sciencelichenknown: 0,
    sciencelichenpark: 1,
    balloonStand: {
      open: false,
      owner: 'friendly',
      freeDrink: false,
      robin: { status: 'unaffected', talked: false, knows: false },
    },
    chef_rework: 20,
    weekly: {
      policeHigh: true,
    },
    daily: {
      hookah: 1,
      harperVisit: 1,
      pharm: { closed: 1 },
      ex: { high: 1 },
    },
    harper_appointments: {
      enabled: false,
      dog: 0,
      exam: 0,
      hypnosis: 0,
    },
    pubfame: {
      task: 'hospital',
      status: 'accepted',
    },
    crime: {
      trespassing: { current: 0, history: 0, count: 0, daily: 0, countHistory: 0 },
    },
    fame: {
      sex: 450,
      prostitution: 300,
      rape: 200,
      bestiality: 150,
      exhibitionism: 500,
      pregnancy: 100,
      impreg: 80,
      scrap: 100,
      good: 150,
      business: 200,
      pimp: 90,
      social: 180,
      model: 120,
    },
    internet: {
      photos: ['park_flash', 'high_street'],
      videos: ['flats_clip'],
    },
    farm_stage: 5,
    farm: {
      aggro: 55,
      beasts: { horses: 5, pigs: 4, cattle: 3, dogs: 2 },
      milking: { caught: true, alexNightEvent: false, catchChance: 20, dayMilking: false },
      build_finished: [],
    },
    wolfpacktrust: 8,
    wolfpackfear: 5,
    wolfpackharmony: 6,
    wolfpackferocity: 4,
    cool: 80,
    coolmax: 400,
    delinquency: 420,
    detention: 50,
    schoolrep: { crossdress: 3, herm: 2 },
    asylumstatus: 35,
    asylumsuspicion: 65,
    prison: {
      guards: 25,
      inmates: 30,
      hope: 40,
      reb: 50,
      attention: 60,
    },
    docks: {
      askedForWork: true,
      hired: true,
      wage: 1500,
      status: 30,
      firstDay: false,
      dayType: 'normal',
      suspicion: 15,
      fakeID: 'not considered',
    },
    pirate_status: 20,
    pirate_rank: 0,
    pound: {
      status: 15,
      sneak: 2,
      progress: 1,
      tasks: ['clean'],
    },
    stray_happiness: 25,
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

test('Slice 2: Every D07 action preset executes cleanly, instant actions Undo identically, and every passage/eventId exists verbatim in DoL 0.5.13.8 & CE_StoryCatalog', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const Presets = loadModule('scripts/CE_YanlingPresets.js');
  const StoryCatalog = loadModule('scripts/CE_StoryCatalog.js');
  const D07 = loadModule('scripts/CE_YanlingPresets_D07.js');

  const catalogById = new Map(StoryCatalog.EVENTS.map(ev => [ev.eventId, ev]));
  const dolGameDir = '/Users/chen/.gemini/antigravity/brain/19826756-1b7e-439b-bf38-1ad9564b5360/scratch/dol-0.5.13.8/game';
  const hasDolSource = fs.existsSync(dolGameDir);
  const dolPassages = hasDolSource ? collectDolPassages(dolGameDir) : null;

  Presets.resetToStarters();
  Presets.registerDomain('D07', D07.presets, { registry: Registry });

  const actionPresets = D07.presets.filter(p => p.kind === 'action');
  assert.ok(actionPresets.length >= 30, 'expected comprehensive D07 action presets');

  const allowedPassages = new Set([
    'Town Hall',
    'Town Hall Computer',
    'Orphanage Loft',
    'Orphanage Ward',
    'Garden',
    'Bailey Rent Reclaim',
    'Flats',
    'Flats Hookah',
    'Flats Canal',
    'Flats Auction',
    'Flats Sneak',
    'Park',
    'Soup Kitchen',
    'Bus',
    'Bus Station',
    'Balloon Stand',
    'Tanning',
    'Arcade',
    'Spa',
    'School Library',
    'Museum',
    'Hospital Foyer',
    'High Street',
    'Connudatus Street',
    'Barb Street',
    'Domus Street',
    'Danube Street',
    'Residential Alleyways',
  ]);

  for (const preset of actionPresets) {
    const initialV = createPopulatedDolD07Vars();
    const snapshotBefore = structuredClone(initialV);
    const launchedEvents = [];

    const host = createFakeHost({
      V: initialV,
      passages: [...allowedPassages],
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
      },
    });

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

    // Protect DoL core structured containers from ever being corrupted
    assert.equal(typeof host.V.town_projects, 'object');
    assert.equal(typeof host.V.fame, 'object');
    assert.equal(typeof host.V.internet, 'object');
    assert.ok(Array.isArray(host.V.internet.photos));
    assert.ok(Array.isArray(host.V.internet.videos));
    assert.equal(typeof host.V.docks, 'object');
    assert.equal(host.V.docks.wage, 1500, `${preset.id} must NOT overwrite unrelated $docks fields`);
    assert.equal(typeof host.V.farm, 'object');
    assert.equal(typeof host.V.farm.milking, 'object', `${preset.id} must preserve $farm.milking for time.js:821`);
    assert.equal(typeof host.V.prison, 'object');
    assert.equal(typeof host.V.pound, 'object');
    assert.equal(typeof host.V.hookah, 'object');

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

  // Spot-check critical D07 gameplay state mutations independently against DoL 0.5.13.8 ground truth
  const runSingle = (presetId, customV) => {
    const V = customV ? structuredClone(customV) : createPopulatedDolD07Vars();
    const host = createFakeHost({
      V,
      setup: {
        CEYanlingSchema: Schema,
        CEYanlingRegistry: Registry,
        CEYanlingPresets: Presets,
      },
    });
    const runtime = RuntimeMod.createRuntime({ host, schema: Schema, registry: Registry });
    const res = Presets.executeOrEnablePreset(presetId, { host, runtime });
    assert.equal(res.ok, true, `${presetId} failed: ${res.error}`);
    return host.V;
  };

  // 1. Town Hall 5 projects complete all => stage 4
  const afterProjects = runSingle('yl_d07_town_projects_complete_all');
  for (const k of TOWN_PROJECT_KEYS) {
    assert.equal(afterProjects.town_projects[k], 4, `town_projects.${k} must be 4`);
  }

  // 2. Town Hall 5 projects ready for feats => stage 3
  const afterFeatProjects = runSingle('yl_d07_town_projects_ready_for_feats');
  for (const k of TOWN_PROJECT_KEYS) {
    assert.equal(afterFeatProjects.town_projects[k], 3, `town_projects.${k} must be 3`);
  }

  // 3. Town Hall 5 projects propose + £80,000 exact sum (8,000,000 pence)
  const afterPropose = runSingle('yl_d07_town_projects_propose_fund');
  for (const k of TOWN_PROJECT_KEYS) {
    assert.equal(afterPropose.town_projects[k], 2, `town_projects.${k} must be 2`);
  }
  assert.equal(afterPropose.money, 50000 + 8000000);

  // 4. Orphanage hope/reb max + hoursGoneFromHome reset
  const afterOrphRep = runSingle('yl_d07_orphanage_hope_reb_max');
  assert.equal(afterOrphRep.orphan_hope, 50);
  assert.equal(afterOrphRep.orphan_reb, 50);
  assert.equal(afterOrphRep.hoursGoneFromHome, 0);

  // 5. Orphanage full facilities unlock (also safe on Day-1 save without loftIngredients!)
  const afterFacilities = runSingle('yl_d07_orphanage_facilities_unlock_all', { passage: 'Orphanage' });
  assert.equal(afterFacilities.loft_known, 1);
  assert.equal(afterFacilities.loft_upgrade, 6);
  assert.equal(afterFacilities.loft_kylar, 1);
  assert.equal(afterFacilities.loft_river, 1);
  assert.equal(afterFacilities.loft_doren, 1);
  assert.equal(afterFacilities.loft_gh, 3);
  assert.equal(afterFacilities.loft_sam, 1);
  assert.equal(afterFacilities.loft_wren, 2);
  assert.equal(afterFacilities.ward_unlocked, 1);
  assert.equal(afterFacilities.mason_pond, 5);
  assert.equal(afterFacilities.alex_greenhouse, 3);
  assert.equal(typeof afterFacilities.loftIngredients, 'object');
  assert.ok(Object.keys(afterFacilities.loftIngredients).includes('potato'));

  // 6. Bailey rent peace clears rent, sets 7 days, resets thugs & refusal
  const afterRentPeace = runSingle('yl_d07_bailey_rent_peace');
  assert.equal(afterRentPeace.rentMoney, 0);
  assert.equal(afterRentPeace.rentTime, 7);
  assert.equal(afterRentPeace.baileyRefusedToPay, 0);
  assert.equal(afterRentPeace.baileydefeatedchain, 0);
  assert.equal(afterRentPeace.rentThug.anger, 0);

  // 7. Flats work + inherited Hookah Parlour full stock + canal zero hostility
  const afterFlats = runSingle('yl_d07_flats_unlock_work_and_hookah');
  assert.equal(afterFlats.flats_progress, 2);
  assert.equal(afterFlats.flats_window_init, 2);
  assert.equal(afterFlats.flats_superintendent, 1);
  assert.equal(afterFlats.flats_vents_init, 1);
  assert.equal(afterFlats.flats_canal, 0);
  assert.equal(afterFlats.hookah_state, 3);
  assert.equal(afterFlats.hookah.juice, 50);
  assert.equal(afterFlats.hookah.lurkers, 5);

  // 8. Shining Reputation exact feats.js:2534-2548 condition + Internet cleanup
  const afterShining = runSingle('yl_d07_fame_shining_reputation');
  for (const k of POSITIVE_FAME_KEYS) {
    assert.equal(afterShining.fame[k], 2000, `positive fame.${k} must be 2000`);
  }
  for (const k of NEGATIVE_FAME_KEYS) {
    assert.equal(afterShining.fame[k], 0, `negative fame.${k} must be 0`);
  }
  assert.equal(afterShining.fame.pimp, 0);
  assert.deepEqual(afterShining.internet.photos, []);
  assert.deepEqual(afterShining.internet.videos, []);

  // 9. All Fame Up (+1000 clamped 0..2000 across all 13 fames) & Fame Sex Up (=2000)
  const afterAllFame = runSingle('yl_d07_fame_all_boost_debug');
  for (const k of ALL_13_FAME_KEYS) {
    assert.ok(afterAllFame.fame[k] >= 1000 && afterAllFame.fame[k] <= 2000, `fame.${k} must be boosted`);
  }
  const afterSexFame = runSingle('yl_d07_fame_sex_max_debug');
  assert.equal(afterSexFame.fame.sex, 2000);

  // 10. All 9 regional reputations max — EVEN on a clean Day-1 save without farm/prison/pound!
  const afterAll9Day1 = runSingle('yl_d07_rep_all_9_regions_max', { passage: 'Bedroom', docks: { wage: 1500, status: 30 } });
  assert.equal(afterAll9Day1.farm.beasts.horses, 30);
  assert.equal(afterAll9Day1.farm.beasts.pigs, 30);
  assert.equal(afterAll9Day1.farm.beasts.cattle, 30);
  assert.equal(afterAll9Day1.farm.beasts.dogs, 30);
  assert.equal(afterAll9Day1.farm.aggro, 0);
  assert.equal(afterAll9Day1.farm.milking.catchChance, 0, 'Day-1 farm rep write must keep time.js:821 milking object valid');
  assert.equal(afterAll9Day1.wolfpacktrust, 30);
  assert.equal(afterAll9Day1.wolfpackharmony, 20);
  assert.equal(afterAll9Day1.cool, 400);
  assert.equal(afterAll9Day1.delinquency, 0);
  assert.equal(afterAll9Day1.schoolrep.crossdress, 0);
  assert.equal(afterAll9Day1.schoolrep.herm, 0);
  assert.equal(afterAll9Day1.asylumstatus, 100);
  assert.equal(afterAll9Day1.asylumsuspicion, 0);
  assert.equal(afterAll9Day1.prison.guards, 100);
  assert.equal(afterAll9Day1.prison.inmates, 100);
  assert.equal(afterAll9Day1.prison.hope, 100);
  assert.equal(afterAll9Day1.prison.reb, 0);
  assert.equal(afterAll9Day1.docks.status, 100);
  assert.equal(afterAll9Day1.docks.wage, 1500, 'docks.status write must preserve existing docks fields');
  assert.equal(afterAll9Day1.pirate_status, 100);
  assert.equal(afterAll9Day1.pirate_rank, 1);
  assert.equal(afterAll9Day1.pound.status, 100);
  assert.equal(afterAll9Day1.stray_happiness, 100);
  assert.equal(afterAll9Day1.orphan_hope, 50);
  assert.equal(afterAll9Day1.orphan_reb, 50);
});

test('Slice 3: Every D07 watcher reads safely on populated and empty hosts (incl. all 9 regional reputations), and every D07 guard evaluates, fires, pauses in sandbox, and never clobbers manual Undo', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const Presets = loadModule('scripts/CE_YanlingPresets.js');
  const D07 = loadModule('scripts/CE_YanlingPresets_D07.js');

  Presets.resetToStarters();
  Presets.registerDomain('D07', D07.presets, { registry: Registry });

  const watchers = D07.presets.filter(p => p.kind === 'watcher');
  const guards = D07.presets.filter(p => p.kind === 'guard');
  assert.ok(watchers.length >= 15, 'D07 must provide substantive watchers including all 9 regional reputations');
  assert.ok(guards.length >= 4, 'D07 must provide substantive auto-guards');

  // Verify ALL 9 regional reputation metrics are watched in D07!
  const watchedMetricIds = new Set(watchers.map(w => w.metric?.metricId));
  for (const repMetric of [
    'rep_farm', 'rep_wolfpack', 'rep_school', 'rep_asylum', 'rep_prison',
    'rep_docks', 'rep_pirates', 'rep_pound', 'rep_orphanage',
  ]) {
    assert.ok(watchedMetricIds.has(repMetric), `D07 watchers must cover regional reputation metric "${repMetric}"`);
  }

  const populatedV = createPopulatedDolD07Vars();
  const populatedHost = createFakeHost({
    V: populatedV,
    setup: { CEYanlingSchema: Schema, CEYanlingRegistry: Registry },
  });
  const emptyHost = createFakeHost({
    V: {},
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
    const V = createPopulatedDolD07Vars();
    let sandboxActive = false;
    const host = createFakeHost({
      V,
      setup: {
        CEYanlingSchema: Schema,
        CEYanlingRegistry: Registry,
        CEStorySandbox: { isActive: () => sandboxActive },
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

    // Seed Undo buffer with a manual instant action first; guard firing must NOT clobber Undo!
    const manualRes = runtime.executeAction({
      id: 'manual_seed_undo',
      name: '手动改钱',
      kind: 'action',
      steps: [{ blockId: 'economy_money', params: { mode: 'add', pounds: 100 } }],
    }, { host });
    assert.equal(manualRes.ok, true);
    assert.equal(runtime.canUndo(), true);

    // Sandbox active => guard MUST pause cleanly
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

    // Post-fire re-evaluation must resolve its trigger condition (preventing infinite loop)
    const reEval = runtime.evaluateGuard(rule, host);
    assert.equal(reEval.matched, false, `Guard "${guard.id}" should resolve its own trigger condition after firing`);
  }
});

test('Slice 4: 5-source static auditor --domain D07 passes 100% coverage (73 assets) and boot.json loads CE_YanlingPresets_D07.js in canonical order', () => {
  const childProcess = require('node:child_process');
  const auditor = loadModule('tools/audit_yanling_5source.js');
  const ledger = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'data/yanling/0.5.13.8/audit-5source-ledger.json'), 'utf8'),
  );

  const res = auditor.auditDomain(ledger, 'D07', { enforceOfficialCounts: true });
  assert.equal(res.ok, true, `auditDomain(D07) failed:\n${res.errors.join('\n')}`);
  assert.equal(res.ownedAssetCount, 73, 'D07 owns 73 mapped assets in DoL 0.5.13.8 5-source ledger');
  assert.deepEqual(res.uncoveredAssetIds, []);
  assert.deepEqual(res.danglingPresetIds, []);

  // Verify binding file schema and notes quality
  const bindingDoc = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'data/yanling/0.5.13.8/domains/D07.json'), 'utf8'),
  );
  assert.equal(bindingDoc.schemaVersion, 1);
  assert.equal(bindingDoc.dolVersion, '0.5.13.8');
  assert.equal(bindingDoc.domainId, 'D07');
  assert.equal(bindingDoc.presetFile, 'scripts/CE_YanlingPresets_D07.js');
  for (const [assetId, binding] of Object.entries(bindingDoc.bindings)) {
    assert.ok(Array.isArray(binding.presetIds) && binding.presetIds.length >= 1, `${assetId} must bind >= 1 preset`);
    assert.ok(typeof binding.notes === 'string' && binding.notes.trim().length >= 4, `${assetId} must include notes`);
  }

  // Verify CLI execution passes with exit code 0
  const cliOut = childProcess.execFileSync(
    process.execPath,
    [path.join(ROOT, 'tools/audit_yanling_5source.js'), '--domain', 'D07'],
    { encoding: 'utf8' },
  );
  assert.match(cliOut, /PASS \[domain D07\]: 100% coverage/);

  // Verify boot.json scriptFileList ordering
  const boot = JSON.parse(fs.readFileSync(path.join(ROOT, 'boot.json'), 'utf8'));
  const scripts = boot.scriptFileList || [];
  const idxPresets = scripts.indexOf('scripts/CE_YanlingPresets.js');
  const idxD07 = scripts.indexOf('scripts/CE_YanlingPresets_D07.js');
  const idxUi = scripts.indexOf('scripts/CE_YanlingUI.js');
  assert.ok(idxPresets >= 0, 'boot.json missing scripts/CE_YanlingPresets.js');
  assert.ok(idxD07 >= 0, 'boot.json missing scripts/CE_YanlingPresets_D07.js');
  assert.ok(idxUi >= 0, 'boot.json missing scripts/CE_YanlingUI.js');
  assert.ok(idxPresets < idxD07 && idxD07 < idxUi, 'CE_YanlingPresets_D07.js must load after CE_YanlingPresets.js and before CE_YanlingUI.js');
});
