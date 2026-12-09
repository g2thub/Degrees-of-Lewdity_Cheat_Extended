'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { createFakeHost, createStorage } = require('./helpers/fake_host');

const ROOT = path.resolve(__dirname, '..');
const DOL_GAME_DIR = '/Users/chen/.gemini/antigravity/brain/19826756-1b7e-439b-bf38-1ad9564b5360/scratch/dol-0.5.13.8/game';

function loadModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  delete require.cache[fullPath];
  return require(fullPath);
}

function loadOfficialDolD06GroundTruth() {
  if (!fs.existsSync(DOL_GAME_DIR)) return null;
  const foodCtx = { setup: {}, window: {} };
  vm.runInNewContext(
    fs.readFileSync(path.join(DOL_GAME_DIR, '04-Variables/foodstuff.js'), 'utf8') + '\ninitFoodstuff(); finalizefoodstuff();',
    foodCtx,
  );
  const fishCtx = { setup: {}, window: {} };
  vm.runInNewContext(
    fs.readFileSync(path.join(DOL_GAME_DIR, 'special-fishing/fish-config.js'), 'utf8') + '\ninitFishingFishConfig();',
    fishCtx,
  );
  const foodstuff = foodCtx.setup.foodstuff;
  const fishTable = fishCtx.setup.fishing.lootTables.fish;
  const allFoodKeys = Object.keys(foodstuff);
  return {
    allFoodKeys,
    seedKeys: allFoodKeys.filter(k => foodstuff[k].tending?.has_seeds),
    recipeKeys: allFoodKeys.filter(k => foodstuff[k].recipe?.ingredients?.length >= 1),
    supermarketKeys: allFoodKeys.filter(k => foodstuff[k].shop?.available_in?.includes('supermarket')),
    baitKeys: allFoodKeys.filter(k => foodstuff[k].is_fishing_bait),
    fishTable,
    fishKeys: Object.keys(fishTable),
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

const ALL_FOOD_FALLBACK_KEYS = [
  'apple', 'apple_crumble', 'apple_strudel', 'arancini', 'baby_bottle_of_breast_milk',
  'bacon', 'bait_worm', 'baitfish', 'bakewell_tart', 'banana', 'banana_bread',
  'bangers_and_mash', 'bass', 'beef', 'beef_wellington', 'belgian_bun', 'bird_egg',
  'blackberry', 'blood_lemon', 'bottle_of_breast_milk', 'bottle_of_milk', 'bottle_of_semen',
  'bread', 'broccoli', 'brownie', 'butter', 'cabbage', 'carbonara', 'carnation',
  'carrot_cake', 'cauliflower', 'cauliflower_cheese', 'cheese', 'cheese_and_crackers',
  'cheese_topped_trout', 'cheeseburger', 'chelsea_bun', 'cherry', 'chicken', 'chicken_egg',
  'chicken_tikka_masala', 'chicken_vindaloo', 'chilli_con_carne', 'chilli_pepper', 'chips',
  'choc_chip_cookie', 'chocolate', 'chub', 'clam', 'clam_chowder', 'cocoa_powder', 'cod',
  'cream', 'creme_brulee', 'crumpet', 'daisy', 'date', 'eel', 'fish_and_chips', 'flapjack',
  'flounder', 'flour', 'full_english_breakfast', 'garlic_bulb', 'ghostbrew', 'ghostshroom',
  'grayling', 'haddock', 'hamburger', 'herring', 'honey', 'honeyed_pork', 'jam',
  'jammie_dodger', 'kedgeree', 'lasagne', 'lemon', 'lemon_meringue_pie', 'lemonade', 'lily',
  'lime', 'linguine', 'lotus', 'macaroni_cheese', 'mackerel', 'melting_moment', 'mince_pie',
  'mushroom', 'naan_bread', 'oats', 'omelette', 'onion', 'onion_bhaji', 'orange',
  'orange_juice', 'orchid', 'oyster_pearl', 'pasta', 'pastry', 'peach', 'peach_panzanella',
  'pear', 'pepper', 'perch', 'pike', 'pink_rose', 'pizza', 'plum', 'plum_pudding',
  'plumeria', 'poached_pear', 'poppy', 'pork', 'porridge', 'potato', 'potato_pancake',
  'prawn', 'prawn_bisque', 'pumpkin', 'pumpkin_drink', 'pumpkin_pie', 'pumpkin_spice',
  'quiche', 'red_rose', 'red_wine', 'rice', 'rich_biscuit', 'roach', 'roast_dinner', 'salad',
  'salmon', 'salmon_wellington', 'salt', 'samosa', 'sausage', 'sausage_roll', 'scone',
  'shortbread', 'souffle', 'spaghetti_bolognese', 'spinach', 'sponge_cake', 'steak',
  'sticky_toffee_pudding', 'strange_flower', 'strawberry', 'stuffed_pumpkin', 'stuffing',
  'sugar', 'sunflower', 'sweet_and_sour_chicken', 'swiss_roll', 'tart', 'tomato', 'trout',
  'truffle', 'tulip', 'turnip', 'turnip_soup', 'valentines_chocolate', 'vegetable_oil',
  'wheat', 'white_rose', 'white_wine', 'whiting', 'wild_carrot', 'wild_honeycomb',
  'wolfbrew', 'wolfshroom', 'yorkshire_pudding',
];

function createPopulatedDolD06Vars() {
  const foodstuff = {};
  for (const key of ALL_FOOD_FALLBACK_KEYS) {
    foodstuff[key] = { amount: 1 };
  }
  foodstuff.bread.knownFavorite = ['Robin'];

  return {
    passage: 'Farmland',
    location: 'farm',
    combat: 0,
    timeStamp: Math.floor(Date.UTC(2022, 8, 12, 14, 0, 0) / 1000),
    money: 25000,
    tending: 200,
    athletics: 300,
    thighskill: 250,
    lactating: 0,
    milk_volume: 100,
    milk_amount: 40,
    semen_volume: 100,
    semen_amount: 40,
    backgroundTraits: [],
    plants_known: ['daisy', 'potato'],
    fertiliser: { current: 2, used: 3 },
    alex_greenhouse: 0,
    alex_greenhouse_timer: 0,
    robin: { autoWater: false },
    options: { ingredientsAutoManage: false },
    settings: { tendingYieldModifier: 1 },
    plots: {
      garden: [
        { plant: 'daisy', stage: 2, days: 3, water: 0, till: 1, bed: 'earth', quality: 1, size: 'small' },
        { plant: 'none', stage: 0, days: 0, water: 0, till: 0, bed: 'earth', quality: 1, size: 'small' },
        { plant: 'none', stage: 0, days: 0, water: 0, till: 0, bed: 'earth', quality: 1, size: 'small' },
        { plant: 'none', stage: 0, days: 0, water: 0, till: 0, bed: 'water', quality: 1, size: 'small' },
      ],
      farm: [
        { plant: 'potato', stage: 1, days: 1, water: 0, till: 1, bed: 'earth', quality: 3, size: 'large' },
      ],
      wolf: [],
      eden: [],
      asylum: [],
    },
    foodstuff,
    fishing: {
      locationsFound: ['fishingPier'],
      record: {
        herring: { numCaught: 2, largest: 28, foundIn: ['fishingPier'] },
      },
      autoRebait: false,
      currentBait: 'bait_worm',
      baitShopIntro: 'halfIntro',
      baitShopRequestsCompleted: 0,
      waitsSinceLastCatch: 1,
    },
    fishingMinigame: {
      fishName: 'haddock',
      behavior: 'runner',
      maxStamina: 6,
      fishStamina: 5,
      fishDistance: 7,
      fishEscapeTimer: 4,
      fishAction: 'run',
      armFatigue: 4,
      armFatigueDifficulty: 2000,
    },
    lake_fishing_ice_broken: 0,
    daily: {
      fishing: {
        baitShopRequest: 'requested',
        baitShopRequestFish: 'salmon',
        fishingPier: { fishPopulation: 'normal' },
        fishingBeach: { fishPopulation: 'quiet' },
        fishingCoastPath: { fishPopulation: 'normal' },
        fishingForestLake: { fishPopulation: 'normal' },
        fishingMoor: { fishPopulation: 'normal' },
      },
    },
    bird: {
      upgrades: { firepit: 1, rack: 1 },
      materials: { wood: 2, sticks: 3, lurkers: 0 },
      firepit: {
        lastsUntil: Math.floor(Date.UTC(2022, 8, 12, 15, 0, 0) / 1000),
        maxItems: 2,
        cookMult: 2,
        maxBurnTime: 21600,
        cookTime: { lurker: 86400 },
        items: [],
      },
    },
    laketeensfire: 0,
    farm_stage: 5,
    farm_attack_timer: 1,
    farm_shift: 120,
    fields_damaged: [0],
    phials_held: 0,
    cottage_nursery_prep: 0,
    farm: {
      wage: 15,
      clearing: 60,
      aggro: 55,
      wall: 1,
      tower: 0,
      woodland: 0,
      kennel: 0,
      stable: 0,
      barn: 0,
      coop: 0,
      irrigation: 0,
      parasitebarn: 0,
      build: 'wall 2',
      build_timer: 5,
      build_finished: [],
      tower_guard_skill: 200,
      tower_guard_wage: 50000,
      tower_guard_unpaid: 2,
      tower_guard_patience: 1,
      beasts: { horses: 5, pigs: 4, cattle: 6, dogs: 3 },
      stock: { truffles: 1, milk: 2, eggs: 3, cream: 1 },
      milking: { caught: false, alexNightEvent: false, catchChance: 0, dayMilking: false },
    },
    farm_work: {
      fence_damage: 35,
      recent_shift: 120,
      horses_panic: 1,
      cattle_panic: 1,
      pigs_panic: 1,
      dogs_panic: 1,
      chickens_panic: 1,
    },
    produce_sold: 25,
    fame: { business: 120 },
    farmersProduce: {
      selling: {},
      toSell: {},
      money: 5000,
      sold: 25,
      totalSold: 100,
    },
    ridingschoolintro: 1,
    livestock: {
      milk: 100,
      semen: 100,
      pride: 0,
    },
  };
}

test('Slice 1: D06 module exports valid yl_d06_* presets, registers immediately or on :storyready, and clones to editable custom Yanling', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const Presets = loadModule('scripts/CE_YanlingPresets.js');
  const StoreMod = loadModule('scripts/CE_YanlingStore.js');
  const D06 = loadModule('scripts/CE_YanlingPresets_D06.js');

  assert.equal(D06.domainId, 'D06', 'module must export domainId === "D06"');
  assert.ok(Array.isArray(D06.presets) && D06.presets.length >= 25, 'D06 must export a substantive preset array');

  Presets.resetToStarters();
  const regRes = Presets.registerDomain('D06', D06.presets, { registry: Registry });
  assert.equal(regRes.ok, true, `registerDomain("D06") failed: ${JSON.stringify(regRes)}`);
  assert.equal(regRes.registeredCount, D06.presets.length);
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

  for (const preset of D06.presets) {
    assert.ok(
      typeof preset.id === 'string' && preset.id.startsWith('yl_d06_'),
      `preset id must start with yl_d06_: ${preset.id}`,
    );
    assert.ok(!seenIds.has(preset.id), `duplicate preset id: ${preset.id}`);
    seenIds.add(preset.id);
    assert.equal(preset.domainId, 'D06', `preset ${preset.id} must declare domainId "D06"`);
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

  assert.ok(kinds.has('action') && kinds.has('watcher') && kinds.has('guard'), 'D06 must cover action, watcher, and guard');
  assert.ok(execKinds.has('instant') && execKinds.has('scene-jump'), 'D06 must cover both instant and scene-jump presets');

  // Verify browser VM immediate registration & deferred :storyready registration
  const immediateHost = createFakeHost();
  immediateHost.runScript('scripts/CE_YanlingSchema.js');
  immediateHost.runScript('scripts/CE_YanlingRegistry.js');
  immediateHost.runScript('scripts/CE_YanlingPresets.js');
  immediateHost.runScript('scripts/CE_YanlingPresets_D06.js');
  const registeredImmediate = immediateHost.setup.CEYanlingPresets.byDomain('D06').filter(p => p.id.startsWith('yl_d06_'));
  assert.equal(registeredImmediate.length, D06.presets.length, 'immediate browser mount must register all D06 presets');

  const deferredHost = createFakeHost();
  deferredHost.runScript('scripts/CE_YanlingPresets_D06.js');
  deferredHost.runScript('scripts/CE_YanlingSchema.js');
  deferredHost.runScript('scripts/CE_YanlingRegistry.js');
  deferredHost.runScript('scripts/CE_YanlingPresets.js');
  deferredHost.trigger(':storyready');
  const registeredDeferred = deferredHost.setup.CEYanlingPresets.byDomain('D06').filter(p => p.id.startsWith('yl_d06_'));
  assert.equal(registeredDeferred.length, D06.presets.length, 'deferred :storyready mount must register all D06 presets');
});

test('Slice 2: Every D06 action preset executes cleanly, instant actions Undo identically, and every passage/eventId/catalog key matches DoL 0.5.13.8 ground truth', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const Presets = loadModule('scripts/CE_YanlingPresets.js');
  const StoryCatalog = loadModule('scripts/CE_StoryCatalog.js');
  const D06 = loadModule('scripts/CE_YanlingPresets_D06.js');

  const catalogById = new Map(StoryCatalog.EVENTS.map(ev => [ev.eventId, ev]));
  const hasDolSource = fs.existsSync(DOL_GAME_DIR);
  const dolPassages = hasDolSource ? collectDolPassages(DOL_GAME_DIR) : null;
  const groundTruth = loadOfficialDolD06GroundTruth();

  Presets.resetToStarters();
  Presets.registerDomain('D06', D06.presets, { registry: Registry });

  const actionPresets = D06.presets.filter(p => p.kind === 'action');
  assert.ok(actionPresets.length >= 25, 'expected comprehensive D06 action presets');

  const allowedPassages = [
    'Garden',
    'Kitchen',
    'Supermarket',
    'Farmland',
    'Pub Guard',
    'Farmers Centre',
  ];

  for (const preset of actionPresets) {
    const initialV = createPopulatedDolD06Vars();
    const snapshotBefore = structuredClone(initialV);
    const launchedEvents = [];

    const host = createFakeHost({
      V: initialV,
      passages: allowedPassages,
      Time: {
        days: 40,
        month: 9,
        monthDay: 12,
        weekDayName: 'Monday',
        hour: 14,
        minute: 0,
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
            if (opts.mode === 'live' && entry.allowCommit === false) {
              return { ok: false, reason: 'live-not-allowed' };
            }
            launchedEvents.push({ eventId: entry.eventId, mode: opts.mode });
            const targetPassage = entry.trigger?.passage || entry.trigger?.poolPassage || entry.trigger?.target || entry.eventId;
            initialV.passage = targetPassage;
            return { ok: true, targetPassage };
          },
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
        const entry = catalogById.get(eventId);
        assert.ok(entry, `${preset.id} references eventId "${eventId}" not found verbatim in CE_StoryCatalog.js`);
        const reqMode = step.params?.mode === 'sandbox' ? 'sandbox' : 'live';
        if (reqMode === 'live') {
          assert.notEqual(
            entry.allowCommit,
            false,
            `${preset.id} uses mode="live" on sandbox-only catalog entry "${eventId}"`,
          );
        }
      }
    }

    const runtime = RuntimeMod.createRuntime({ host, schema: Schema, registry: Registry });
    const execRes = Presets.executeOrEnablePreset(preset.id, { host, runtime, confirmed: true });
    assert.equal(execRes.ok, true, `Action preset "${preset.id}" failed: ${execRes.error || execRes.summary}`);

    // Protect DoL core structured containers from ever being corrupted into primitives or broken shapes
    assert.equal(typeof host.V.plots, 'object');
    assert.equal(typeof host.V.foodstuff, 'object');
    assert.equal(typeof host.V.fishing, 'object');
    assert.equal(typeof host.V.farm, 'object');
    assert.equal(typeof host.V.farm.beasts, 'object');
    assert.equal(typeof host.V.farm.milking, 'object', `${preset.id} must preserve V.farm.milking intact`);
    assert.equal(typeof host.V.farm_work, 'object');
    assert.equal(typeof host.V.farmersProduce, 'object');
    assert.deepEqual(host.V.foodstuff.bread.knownFavorite, ['Robin'], `${preset.id} must preserve existing foodstuff.knownFavorite`);

    if (preset.executionKind === 'instant') {
      assert.equal(execRes.undoable, true, `instant preset "${preset.id}" must support single-step Undo`);
      const undoRes = runtime.undoLastAction(host);
      assert.equal(undoRes.ok, true, `Undo failed for "${preset.id}": ${undoRes.error}`);
      assert.deepEqual(
        host.V,
        snapshotBefore,
        `Undo for "${preset.id}" did not restore exact pre-execution state`,
      );

      // Also verify execution succeeds on a fresh minimal Day-1 save without throwing
      const freshV = {
        timeStamp: Math.floor(Date.UTC(2022, 8, 4, 8, 0, 0) / 1000),
        money: 1000,
        plots: { garden: [], farm: [], wolf: [], eden: [], asylum: [] },
        plants_known: [],
        foodstuff: {},
        fishing: { locationsFound: [], record: {}, autoRebait: false, baitShopRequestsCompleted: 0, waitsSinceLastCatch: 0 },
      };
      const freshHost = createFakeHost({
        V: freshV,
        Time: { setTime(h, m) { freshV.timeStamp = (h * 3600) + (m * 60); } },
        setup: { CEYanlingSchema: Schema, CEYanlingRegistry: Registry, CEYanlingPresets: Presets },
      });
      const freshRuntime = RuntimeMod.createRuntime({ host: freshHost, schema: Schema, registry: Registry });
      const freshRes = Presets.executeOrEnablePreset(preset.id, { host: freshHost, runtime: freshRuntime });
      assert.equal(freshRes.ok, true, `Fresh-save execution of "${preset.id}" failed: ${freshRes.error}`);
    } else {
      assert.equal(execRes.executionKind, 'scene-jump');
      assert.equal(execRes.undoable, false);
      assert.ok(
        host.playedPassages.length > 0 || launchedEvents.length > 0,
        `scene-jump preset "${preset.id}" must play a passage or launch a Story Catalog event`,
      );
    }
  }

  // Independent ground-truth assertions against official DoL 0.5.13.8 data
  const runSingle = presetId => {
    const V = createPopulatedDolD06Vars();
    const host = createFakeHost({
      V,
      Time: { setTime(h, m) { V.timeStamp = (h * 3600) + (m * 60); } },
      setup: { CEYanlingSchema: Schema, CEYanlingRegistry: Registry, CEYanlingPresets: Presets },
    });
    const runtime = RuntimeMod.createRuntime({ host, schema: Schema, registry: Registry });
    const res = Presets.executeOrEnablePreset(presetId, { host, runtime });
    assert.equal(res.ok, true, `${presetId} failed: ${res.error}`);
    return host.V;
  };

  // 1. All 28 canonical seeds unlocked + blood lemon & sunflower stocked (Seedy / Breedy)
  const afterSeeds = runSingle('yl_d06_seeds_unlock_all_28');
  assert.equal(afterSeeds.plants_known.length, 28, 'must unlock exact 28 DoL 0.5.13.8 seeds');
  assert.ok(afterSeeds.plants_known.includes('sunflower'));
  assert.ok(afterSeeds.plants_known.includes('strange_flower'));
  assert.ok(afterSeeds.plants_known.includes('lotus'));
  assert.equal(afterSeeds.foodstuff.blood_lemon.amount, 20);
  if (groundTruth) {
    assert.deepEqual([...afterSeeds.plants_known].sort(), [...groundTruth.seedKeys].sort());
  }

  // 2. All 5 gardens initialized with valid canonical plot objects at stage 5, quality 4, watered
  const afterGardens = runSingle('yl_d06_gardens_five_plots_all_mature');
  assert.equal(afterGardens.plots.garden.length, 4);
  assert.equal(afterGardens.plots.garden[3].bed, 'water');
  assert.equal(afterGardens.plots.garden[3].plant, 'lotus');
  assert.equal(afterGardens.plots.farm.length, 9);
  assert.equal(afterGardens.plots.wolf.length, 3);
  assert.equal(afterGardens.plots.eden.length, 3);
  assert.equal(afterGardens.plots.asylum.length, 1);
  for (const loc of ['garden', 'farm', 'wolf', 'eden', 'asylum']) {
    for (const p of afterGardens.plots[loc]) {
      assert.equal(p.stage, 5);
      assert.equal(p.water, 1);
      assert.equal(p.till, 1);
      assert.equal(p.quality, 4);
      if (groundTruth) {
        assert.ok(groundTruth.allFoodKeys.includes(p.plant), `invalid plot plant "${p.plant}" in ${loc}`);
      }
    }
  }

  // 3. All 84 recipes learned (Chef de Tournant / Chef de Partie / Sous Chef)
  const afterRecipes = runSingle('yl_d06_kitchen_learn_all_84_recipes');
  const learnedCount = Object.values(afterRecipes.foodstuff).filter(x => x && x.knows_recipe === true).length;
  assert.equal(learnedCount, 84, 'must unlock all 84 DoL 0.5.13.8 cookable recipes');
  if (groundTruth) {
    for (const rKey of groundTruth.recipeKeys) {
      assert.equal(afterRecipes.foodstuff[rKey]?.knows_recipe, true, `missing recipe "${rKey}"`);
    }
  }

  // 4. All 170 foodstuffs given 20 each
  const afterFood20 = runSingle('yl_d06_foodstuff_give_20_all_170');
  if (groundTruth) {
    assert.equal(groundTruth.allFoodKeys.length, 170);
    for (const fKey of groundTruth.allFoodKeys) {
      assert.equal(afterFood20.foodstuff[fKey]?.amount, 20, `foodstuff "${fKey}" must be 20`);
    }
  }

  // 5. All 23 supermarket items restocked to 30
  const afterSuper = runSingle('yl_d06_supermarket_pantry_restock');
  if (groundTruth) {
    assert.equal(groundTruth.supermarketKeys.length, 23);
    for (const sKey of groundTruth.supermarketKeys) {
      assert.equal(afterSuper.foodstuff[sKey]?.amount, 30, `supermarket item "${sKey}" must be 30`);
    }
  }

  // 6. Complete fishing journal covers all 5 spots + all 16 fish at exact official maxSize (Wet Rod / Master Baiter / Nice Bass)
  const afterFishJournal = runSingle('yl_d06_fishing_complete_journal_all_16');
  assert.equal(afterFishJournal.fishing.locationsFound.length, 5);
  assert.equal(Object.keys(afterFishJournal.fishing.record).length, 16);
  if (groundTruth) {
    assert.equal(groundTruth.fishKeys.length, 16);
    for (const fishKey of groundTruth.fishKeys) {
      const rec = afterFishJournal.fishing.record[fishKey];
      const spec = groundTruth.fishTable[fishKey];
      assert.ok(rec && rec.numCaught >= 1, `missing fish record for ${fishKey}`);
      assert.equal(rec.largest, spec.maxSize, `${fishKey} largest must equal official maxSize ${spec.maxSize}`);
      assert.ok(Array.isArray(rec.foundIn) && rec.foundIn.length >= 1);
      for (const spot of rec.foundIn) {
        assert.ok(spec.locations[spot] > 0, `${fishKey} foundIn contains invalid spot "${spot}"`);
      }
    }
  }

  // 7. All 29 baits + teeming fish populations across all 5 spots
  const afterBaits = runSingle('yl_d06_fishing_baits_and_teeming_waters');
  assert.equal(afterBaits.fishing.currentBait, 'baitfish');
  assert.equal(afterBaits.fishing.autoRebait, true);
  assert.equal(afterBaits.foodstuff.bait_worm.amount, 100);
  assert.equal(afterBaits.foodstuff.baitfish.amount, 50);
  if (groundTruth) {
    assert.equal(groundTruth.baitKeys.length, 29);
    for (const bKey of groundTruth.baitKeys) {
      assert.ok(afterBaits.foodstuff[bKey].amount >= 20, `bait "${bKey}" must be >= 20`);
    }
  }
  for (const loc of ['fishingPier', 'fishingBeach', 'fishingCoastPath', 'fishingForestLake', 'fishingMoor']) {
    assert.equal(afterBaits.daily.fishing[loc].fishPopulation, 'teeming');
  }

  // 8. Farm Stage 12 + 9 fields + All 16 farm upgrades satisfy _upgrade_count === 8 (The Rival Farm & The Rival Estate)
  const afterUpgrades = runSingle('yl_d06_farm_max_all_16_upgrades');
  assert.equal(afterUpgrades.farm_stage, 12);
  assert.equal(afterUpgrades.farm.wall, 4);
  assert.equal(afterUpgrades.farm.tower, 2);
  assert.equal(afterUpgrades.farm.woodland, 3);
  assert.equal(afterUpgrades.farm.kennel, 1);
  assert.equal(afterUpgrades.farm.stable, 1);
  assert.equal(afterUpgrades.farm.barn, 2);
  assert.equal(afterUpgrades.farm.coop, 2);
  assert.equal(afterUpgrades.farm.irrigation, 9);
  assert.equal(afterUpgrades.farm.parasitebarn, 2);
  assert.equal(afterUpgrades.farm.build, 0);
  assert.deepEqual(afterUpgrades.farm.build_finished, []);

  // 9. Farm beasts max respect + stock + shift 660 + phials (Animal Tender / Dawn to Dusk / Dealing)
  const afterBeasts = runSingle('yl_d06_farm_beasts_respect_and_stock');
  assert.equal(afterBeasts.farm.beasts.horses, 30);
  assert.equal(afterBeasts.farm.beasts.pigs, 30);
  assert.equal(afterBeasts.farm.beasts.cattle, 30);
  assert.equal(afterBeasts.farm.beasts.dogs, 30);
  assert.ok(afterBeasts.farm_work.recent_shift >= 660);
  assert.ok(afterBeasts.phials_held >= 5);

  // 10. Market tycoon & Riding school / Livestock Pride
  const afterMarket = runSingle('yl_d06_market_and_farmers_centre_tycoon');
  assert.equal(afterMarket.produce_sold, 5000);
  assert.equal(afterMarket.fame.business, 2000);
  assert.equal(afterMarket.farmersProduce.money, 500000);

  const afterRiding = runSingle('yl_d06_riding_school_and_livestock_pride');
  assert.equal(afterRiding.thighskill, 1000);
  assert.ok(afterRiding.livestock.milk + afterRiding.livestock.semen >= 3500);
});

test('Slice 3: Every D06 watcher reads safely on populated and empty hosts, and every D06 guard evaluates, fires, respects sandbox pause, and never clobbers manual Undo', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const Presets = loadModule('scripts/CE_YanlingPresets.js');
  const D06 = loadModule('scripts/CE_YanlingPresets_D06.js');

  Presets.resetToStarters();
  Presets.registerDomain('D06', D06.presets, { registry: Registry });

  const watchers = D06.presets.filter(p => p.kind === 'watcher');
  const guards = D06.presets.filter(p => p.kind === 'guard');
  assert.ok(watchers.length >= 6, 'D06 must provide substantive state watchers');
  assert.ok(guards.length >= 4, 'D06 must provide substantive auto-guards');

  const populatedHost = createFakeHost({
    V: createPopulatedDolD06Vars(),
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
    const V = createPopulatedDolD06Vars();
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
    assert.equal(evalRes.matched, true, `Guard "${guard.id}" should match populated fixture`);

    // Verify guard evaluates safely without matching on an empty host
    const emptyEval = runtime.evaluateGuard(rule, emptyHost);
    assert.equal(emptyEval.ok, true, `Guard "${guard.id}" errored on empty host`);
    assert.equal(emptyEval.matched, false, `Guard "${guard.id}" should not fire on empty host`);

    // Seed manual Undo buffer first, then verify guard firing does NOT clobber Undo!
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

    // Post-fire re-evaluation must resolve its own trigger condition (no infinite loop!)
    const reEval = runtime.evaluateGuard(rule, host);
    assert.equal(reEval.matched, false, `Guard "${guard.id}" should resolve its own trigger condition after firing`);
  }
});

test('Slice 4: 5-source static auditor --domain D06 passes 100% coverage and boot.json loads CE_YanlingPresets_D06.js in canonical order', () => {
  const childProcess = require('node:child_process');
  const auditor = loadModule('tools/audit_yanling_5source.js');
  const ledger = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'data/yanling/0.5.13.8/audit-5source-ledger.json'), 'utf8'),
  );

  const res = auditor.auditDomain(ledger, 'D06', { enforceOfficialCounts: true });
  assert.equal(res.ok, true, `auditDomain(D06) failed:\n${res.errors.join('\n')}`);
  assert.equal(res.ownedAssetCount, 150, 'D06 owns 150 mapped assets in DoL 0.5.13.8 5-source ledger');
  assert.deepEqual(res.uncoveredAssetIds, []);
  assert.deepEqual(res.danglingPresetIds, []);

  // Verify binding file schema and notes quality
  const bindingDoc = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'data/yanling/0.5.13.8/domains/D06.json'), 'utf8'),
  );
  assert.equal(bindingDoc.schemaVersion, 1);
  assert.equal(bindingDoc.dolVersion, '0.5.13.8');
  assert.equal(bindingDoc.domainId, 'D06');
  assert.equal(bindingDoc.presetFile, 'scripts/CE_YanlingPresets_D06.js');
  for (const [assetId, binding] of Object.entries(bindingDoc.bindings)) {
    assert.ok(Array.isArray(binding.presetIds) && binding.presetIds.length >= 1, `${assetId} must bind >= 1 preset`);
    assert.ok(typeof binding.notes === 'string' && binding.notes.trim().length >= 4, `${assetId} must include notes`);
  }

  // Verify CLI execution passes with exit code 0
  const cliOut = childProcess.execFileSync(
    process.execPath,
    [path.join(ROOT, 'tools/audit_yanling_5source.js'), '--domain', 'D06'],
    { encoding: 'utf8' },
  );
  assert.match(cliOut, /PASS \[domain D06\]: 100% coverage/);

  // Verify boot.json scriptFileList ordering
  const boot = JSON.parse(fs.readFileSync(path.join(ROOT, 'boot.json'), 'utf8'));
  const scripts = boot.scriptFileList || [];
  const idxPresets = scripts.indexOf('scripts/CE_YanlingPresets.js');
  const idxD06 = scripts.indexOf('scripts/CE_YanlingPresets_D06.js');
  const idxUi = scripts.indexOf('scripts/CE_YanlingUI.js');
  assert.ok(idxPresets >= 0, 'boot.json missing scripts/CE_YanlingPresets.js');
  assert.ok(idxD06 >= 0, 'boot.json missing scripts/CE_YanlingPresets_D06.js');
  assert.ok(idxUi >= 0, 'boot.json missing scripts/CE_YanlingUI.js');
  assert.ok(idxPresets < idxD06 && idxD06 < idxUi, 'CE_YanlingPresets_D06.js must load after CE_YanlingPresets.js and before CE_YanlingUI.js');
});
