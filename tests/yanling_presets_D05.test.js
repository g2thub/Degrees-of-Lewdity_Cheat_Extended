'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { createFakeHost, createStorage, readJson } = require('./helpers/fake_host');

const ROOT = path.resolve(__dirname, '..');
const DOL_GAME_DIR = '/Users/chen/.gemini/antigravity/brain/19826756-1b7e-439b-bf38-1ad9564b5360/scratch/dol-0.5.13.8/game';
const LEDGER_REL = 'data/yanling/0.5.13.8/audit-5source-ledger.json';
const LEDGER_PATH = path.join(ROOT, LEDGER_REL);
const DOMAIN_BINDING_PATH = path.join(ROOT, 'data', 'yanling', '0.5.13.8', 'domains', 'D05.json');
const PRESET_MODULE_PATH = path.join(ROOT, 'scripts', 'CE_YanlingPresets_D05.js');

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
            // Strip SugarCube passage tags like [widget] or [exitCheckBypass]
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

function buildPopulatedD05Host(options = {}) {
  const catalog = loadFresh('scripts/CE_StoryCatalog.js');
  const Schema = loadFresh('scripts/CE_YanlingSchema.js');
  const Registry = loadFresh('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadFresh('scripts/CE_YanlingRuntime.js');
  const StoreMod = loadFresh('scripts/CE_YanlingStore.js');
  const Presets = loadFresh('scripts/CE_YanlingPresets.js');

  const playedPassages = [];
  const launchedRecipes = [];
  const ledger = readJson(LEDGER_REL);
  const allAntiqueIds = ledger.sources.characters_and_antiques.antiques.map(a => a.antiqueId || a.assetId.replace('s5:antique:', ''));
  const allPaintingIds = ledger.sources.characters_and_antiques.paintings.map(p => p.paintingId || p.assetId.replace('s5:painting:', ''));

  const antiquesMap = {};
  for (const aid of allAntiqueIds) antiquesMap[aid] = 'notFound';
  const paintingsMap = {};
  for (const pid of allPaintingIds) paintingsMap[pid] = 'notFound';

  const host = createFakeHost({
    V: Object.assign({
      passage: 'Oxford Street',
      location: 'town',
      outside: 1,
      inwater: 0,
      combat: 0,
      pain: 0,
      stress: 100,
      stressmax: 10000,
      trauma: 0,
      traumamax: 5000,
      tiredness: 0,
      arousal: 0,
      arousalmax: 10000,
      control: 1000,
      controlmax: 1000,
      oxygen: 1200,
      oxygenmax: 1200,
      willpower: 500,
      willpowermax: 1000,
      tending: 100,
      skulduggery: 100,
      swimmingskill: 100,
      timeStamp: Math.floor(Date.UTC(2022, 8, 4, 14, 0, 0) / 1000),
      weather: 'clear',
      moonstate: 0,
      museumintro: 0,
      museuminterest: 0,
      antiquemoney: 0,
      museumAntiques: {
        antiques: antiquesMap,
        paintings: paintingsMap,
        museumCount: 0,
        maxCount: allAntiqueIds.length,
      },
      hcEndings: [],
      lakeRuin: { goldChastityAttempts: 12, key: 0 },
      catacombs_torch: 85,
      moor: 20,
      moor_hunt: 0,
      quicksand: 0,
      treasure_map: 0,
      forest: 10,
      foresthunt: 0,
      bogProgress: 0,
      bogdepth: 4,
      bogwater: 0,
      trash: 0,
      trash_key: 0,
      trash_unlocked: 0,
      brothel_machine_repair: 0,
      sea: 0,
      cave: 0,
      pursuit: 0,
      smuggler_pub_known: 0,
      sewersintro: 0,
      sewerschased: 0,
      sewersevent: 3,
      plants_known: ['daisy'],
      balloonStand: {
        open: false,
        owner: 'friendly',
        freeDrink: false,
        robin: { status: 'unaffected', talked: false, knows: false },
      },
      daily: { winterStoryTime: false },
      weekly: { beachCaveCompass: false },
      settings: { beesEnabled: true, tentaclesEnabled: true },
      worn: {
        genitals: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, integrity_max: 0 },
        upper: { name: 't-shirt', variable: 'tshirt', integrity: 100, integrity_max: 100 },
        lower: { name: 'shorts', variable: 'shorts', integrity: 100, integrity_max: 100 },
      },
      player: {
        virginity: { vaginal: true, penile: true, anal: true, oral: true, kiss: true, handholding: true, temple: true },
        inventory: { sextoys: { lube: [] } },
      },
      NPCName: [{ nam: 'Winter', init: 1, love: 10, dom: 0 }],
      NPCNameList: ['Winter'],
    }, options.V || {}),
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
    allAntiqueIds,
    allPaintingIds,
  };
}

test('D05 Slice 1: module exports valid UMD contract, boot.json registers in order, and 5-source auditor passes 100%', () => {
  assert.ok(fs.existsSync(PRESET_MODULE_PATH), 'scripts/CE_YanlingPresets_D05.js must exist');
  assert.ok(fs.existsSync(DOMAIN_BINDING_PATH), 'data/yanling/0.5.13.8/domains/D05.json must exist');

  const d05Mod = loadFresh('scripts/CE_YanlingPresets_D05.js');
  assert.equal(d05Mod.domainId, 'D05');
  assert.ok(Array.isArray(d05Mod.presets) && d05Mod.presets.length >= 25, 'D05 should export cohesive deep gameplay presets');

  // Every preset ID must start with yl_d05_ and be unique
  const seenIds = new Set();
  const kindsPresent = new Set();
  for (const preset of d05Mod.presets) {
    assert.match(preset.id, /^yl_d05_[a-z0-9_]+$/, `preset ID "${preset.id}" must use yl_d05_ prefix`);
    assert.ok(!seenIds.has(preset.id), `duplicate preset ID "${preset.id}"`);
    seenIds.add(preset.id);
    assert.equal(preset.domainId, 'D05', `preset "${preset.id}" must declare domainId="D05"`);
    kindsPresent.add(preset.kind);
  }
  assert.ok(kindsPresent.has('action'), 'D05 must include action presets');
  assert.ok(kindsPresent.has('watcher'), 'D05 must include watcher presets');
  assert.ok(kindsPresent.has('guard'), 'D05 must include guard presets');

  // Verify boot.json placement: after CE_YanlingPresets.js and before CE_YanlingUI.js
  const boot = readJson('boot.json');
  const idxPresets = boot.scriptFileList.indexOf('scripts/CE_YanlingPresets.js');
  const idxD05 = boot.scriptFileList.indexOf('scripts/CE_YanlingPresets_D05.js');
  const idxUI = boot.scriptFileList.indexOf('scripts/CE_YanlingUI.js');
  assert.ok(idxPresets >= 0 && idxD05 > idxPresets && idxUI > idxD05, 'boot.json must load CE_YanlingPresets_D05.js after CE_YanlingPresets.js and before CE_YanlingUI.js');

  // Verify 5-source static auditor --domain D05 passes 100%
  const auditor = loadFresh('tools/audit_yanling_5source.js');
  const ledger = readJson(LEDGER_REL);
  const auditRes = auditor.auditDomain(ledger, 'D05', { enforceOfficialCounts: true });
  assert.equal(auditRes.ok, true, `5-source audit for D05 failed: ${auditRes.errors.join('; ')}`);
  assert.equal(auditRes.uncoveredAssetIds.length, 0);
  assert.equal(auditRes.danglingPresetIds.length, 0);
  assert.equal(auditRes.ownedAssetCount, 161, 'D05 owns exactly 161 mapped ledger assets');
});

test('D05 Slice 2: every preset validates via CEYanlingSchema, registers into CEYanlingPresets, and clones to editable custom Yanling', () => {
  const { Schema, Registry, store, Presets } = buildPopulatedD05Host();
  const d05Mod = loadFresh('scripts/CE_YanlingPresets_D05.js');

  Presets.resetToStarters();
  const regRes = Presets.registerDomain('D05', d05Mod.presets, { registry: Registry });
  assert.equal(regRes.ok, true, `registerDomain("D05") rejected: ${JSON.stringify(regRes.rejected)} dupes: ${JSON.stringify(regRes.skippedDuplicates)}`);
  assert.equal(regRes.registeredCount, d05Mod.presets.length);

  for (const preset of d05Mod.presets) {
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

test('D05 Slice 3: every passage, eventId, and all 67 antiques + 2 paintings exist verbatim in DoL 0.5.13.8 & CE_StoryCatalog', () => {
  assert.ok(fs.existsSync(DOL_GAME_DIR), `DoL 0.5.13.8 source tree must exist at ${DOL_GAME_DIR}`);
  const dolPassages = collectAllDolPassages(DOL_GAME_DIR);
  const catalog = loadFresh('scripts/CE_StoryCatalog.js');
  const recipeSchema = loadFresh('scripts/CE_StoryRecipeSchema.js');
  const catalogById = new Map(catalog.EVENTS.map(e => [e.eventId, e]));
  const ledger = readJson(LEDGER_REL);
  const canonicalAntiques = new Set(ledger.sources.characters_and_antiques.antiques.map(a => a.antiqueId || a.assetId.replace('s5:antique:', '')));
  const canonicalPaintings = new Set(ledger.sources.characters_and_antiques.paintings.map(p => p.paintingId || p.assetId.replace('s5:painting:', '')));

  assert.equal(canonicalAntiques.size, 67, 'Official DoL 0.5.13.8 has 67 antiques');
  assert.equal(canonicalPaintings.size, 2, 'Official DoL 0.5.13.8 has 2 paintings');

  const d05Mod = loadFresh('scripts/CE_YanlingPresets_D05.js');
  const unlockedAntiquesAcrossPresets = new Set();
  const unlockedPaintingsAcrossPresets = new Set();

  for (const preset of d05Mod.presets) {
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
        const norm = recipeSchema.normalizeRecipe(entry);
        const val = recipeSchema.validateRecipe(norm);
        assert.equal(val.valid, true, `${preset.id}: catalog recipe "${eventId}" failed schema validation: ${val.errors.join('; ')}`);
      } else if (step.blockId === 'unlock_antique') {
        const ids = [];
        if (Array.isArray(step.params?.antiqueIds)) ids.push(...step.params.antiqueIds);
        if (step.params?.antiqueId) ids.push(step.params.antiqueId);
        assert.ok(ids.length > 0, `${preset.id}: unlock_antique must list at least one antique/painting ID`);
        for (const id of ids) {
          if (id.startsWith('painting')) {
            assert.ok(canonicalPaintings.has(id), `${preset.id}: unknown painting ID "${id}"`);
            unlockedPaintingsAcrossPresets.add(id);
          } else {
            assert.ok(canonicalAntiques.has(id), `${preset.id}: unknown antique ID "${id}"`);
            unlockedAntiquesAcrossPresets.add(id);
          }
        }
      }
    }
  }

  // Every single one of the 67 antiques and 2 paintings must be unlockable by D05 presets
  for (const aid of canonicalAntiques) {
    assert.ok(unlockedAntiquesAcrossPresets.has(aid), `Missing unlock_antique coverage for antique "${aid}"`);
  }
  for (const pid of canonicalPaintings) {
    assert.ok(unlockedPaintingsAcrossPresets.has(pid), `Missing unlock_antique coverage for painting "${pid}"`);
  }
});

test('D05 Slice 4: every action preset executes cleanly in fake host, instant presets support full Undo, and scene-jump presets enforce guardrail + pool-pin', () => {
  const d05Mod = loadFresh('scripts/CE_YanlingPresets_D05.js');
  const actionPresets = d05Mod.presets.filter(p => p.kind === 'action');
  assert.ok(actionPresets.length >= 20);

  for (const preset of actionPresets) {
    const env = buildPopulatedD05Host();
    const { host, runtime, Presets, playedPassages, launchedRecipes } = env;
    const beforeSnapshot = JSON.stringify(host.State.variables);
    const payload = Presets.toYanlingPayload(preset);
    payload.id = preset.id;

    if (preset.executionKind === 'instant') {
      const res = runtime.executeAction(payload, { host });
      assert.equal(res.ok, true, `Instant action "${preset.id}" failed: ${res.error}`);
      assert.equal(res.executionKind, 'instant');
      assert.equal(res.undoable, true, `Instant action "${preset.id}" must be undoable`);

      // Verify core structured objects were NOT corrupted to primitives
      assert.equal(typeof host.State.variables.worn, 'object');
      assert.equal(typeof host.State.variables.worn.genitals, 'object');
      assert.equal(typeof host.State.variables.player, 'object');
      assert.equal(typeof host.State.variables.museumAntiques, 'object');
      assert.equal(typeof host.State.variables.balloonStand, 'object');
      assert.equal(typeof host.State.variables.balloonStand.robin, 'object');

      // Undo must cleanly restore prior state
      const undoRes = runtime.undoLastAction(host);
      assert.equal(undoRes.ok, true, `Undo failed for "${preset.id}": ${undoRes.error}`);
      assert.equal(JSON.stringify(host.State.variables), beforeSnapshot, `Undo did not fully restore state for "${preset.id}"`);
    } else {
      assert.equal(preset.executionKind, 'scene-jump');

      // Verify combat guardrail blocks unconfirmed scene-jump
      host.State.variables.combat = 1;
      const blocked = runtime.executeAction(payload, { host, confirmed: false });
      assert.equal(blocked.ok, false, `Scene-jump "${preset.id}" must require confirmation during combat`);
      assert.equal(blocked.needsConfirmation, true);
      assert.equal(blocked.confirmReason, 'combat');

      // Execute confirmed outside combat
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

  // Dedicated behavioral check: Lake Ruin Gold Chastity Box uses strict pool-pin + guarantees lockpick success
  const lakeEnv = buildPopulatedD05Host();
  const lakePreset = d05Mod.presets.find(p => p.id === 'yl_d05_lake_ruin_gold_chastity_box');
  assert.ok(lakePreset, 'yl_d05_lake_ruin_gold_chastity_box must exist');
  const lakePayload = lakeEnv.Presets.toYanlingPayload(lakePreset);
  const lakeRes = lakeEnv.runtime.executeAction(lakePayload, { host: lakeEnv.host, confirmed: true });
  assert.equal(lakeRes.ok, true);
  assert.equal(lakeEnv.host.State.variables.oxygen, 1200);
  assert.equal(lakeEnv.host.State.variables.skulduggerydifficulty, 0);
  assert.equal(lakeEnv.host.State.variables.temple_burden, 0);
  assert.equal(lakeEnv.host.State.variables.eventPoolOverride, 'gold chastity belt');
  assert.equal(lakeEnv.launchedRecipes.length, 1);
  assert.equal(lakeEnv.launchedRecipes[0].recipe.trigger.kind, 'pool-pin');
  assert.equal(lakeEnv.launchedRecipes[0].recipe.trigger.pinId, 'gold chastity belt');
  assert.equal(lakeEnv.launchedRecipes[0].recipe.trigger.poolPassage, 'Lake Ruin Box');

  // Dedicated behavioral check: All 67 antiques collection reaches museumCount === 67 and Undoes cleanly
  const musEnv = buildPopulatedD05Host();
  const musPreset = d05Mod.presets.find(p => p.id === 'yl_d05_museum_all_67_antiques_collect');
  assert.ok(musPreset, 'yl_d05_museum_all_67_antiques_collect must exist');
  const musRes = musEnv.runtime.executeAction(musEnv.Presets.toYanlingPayload(musPreset), { host: musEnv.host });
  assert.equal(musRes.ok, true);
  assert.equal(musEnv.host.State.variables.museumAntiques.museumCount, 67);
  for (const aid of musEnv.allAntiqueIds) {
    assert.equal(musEnv.host.State.variables.museumAntiques.antiques[aid], 'museum', `Antique ${aid} must be set to museum`);
  }
  assert.equal(musEnv.runtime.undoLastAction(musEnv.host).ok, true);
  assert.equal(musEnv.host.State.variables.museumAntiques.museumCount, 0);
});

test('D05 Slice 5: every watcher reads safely on populated & empty host; every guard evaluates, fires, respects sandbox & preserves manual Undo', () => {
  const d05Mod = loadFresh('scripts/CE_YanlingPresets_D05.js');
  const watchers = d05Mod.presets.filter(p => p.kind === 'watcher');
  const guards = d05Mod.presets.filter(p => p.kind === 'guard');

  assert.ok(watchers.length >= 4, 'D05 should provide meaningful state watchers');
  assert.ok(guards.length >= 2, 'D05 should provide meaningful auto-guards');

  // Test Watchers on populated AND empty hosts
  const popEnv = buildPopulatedD05Host({
    V: {
      museumAntiques: { antiques: {}, paintings: {}, museumCount: 42, maxCount: 67 },
      hcEndings: ['A', 'B', 'S'],
      lakeRuin: { goldChastityAttempts: 88 },
      catacombs_torch: 65,
      moor: 75,
      oxygen: 900,
    },
  });
  const emptyHost = createFakeHost({ V: {} });

  for (const w of watchers) {
    const rPop = popEnv.Registry.readMetric(w.metric, popEnv.host);
    assert.equal(rPop.ok, true, `Watcher "${w.id}" failed on populated host: ${rPop.error}`);
    assert.equal(rPop.missing, false, `Watcher "${w.id}" unexpectedly missing on populated host`);

    const rEmpty = popEnv.Registry.readMetric(w.metric, emptyHost);
    assert.equal(rEmpty.ok, true, `Watcher "${w.id}" threw or errored on empty host: ${rEmpty.error}`);
  }

  // Test Guards: unmet -> false, met -> fires, sandbox -> paused, manual Undo preserved
  for (const g of guards) {
    const env = buildPopulatedD05Host({
      V: {
        oxygen: 1200,
        moor_hunt: 0,
        foresthunt: 0,
        catacombs_torch: 100,
        pain: 50,
      },
    });
    const payload = env.Presets.toYanlingPayload(g);
    payload.id = g.id;
    assert.equal(env.runtime.canRegisterGuard(payload, env.host), true, `Guard "${g.id}" must pass canRegisterGuard`);

    // Unmet condition -> does not fire
    const evalUnmet = env.runtime.evaluateGuard(payload, env.host);
    assert.equal(evalUnmet.ok, true);
    assert.equal(evalUnmet.matched, false, `Guard "${g.id}" should not match healthy baseline state`);

    // Create manual action Undo buffer BEFORE guard runs
    const manualRes = env.runtime.executeAction({
      id: 'manual_pain_clear',
      name: '手动止痛',
      kind: 'action',
      steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
    }, { host: env.host });
    assert.equal(manualRes.ok, true);
    assert.equal(env.runtime.canUndo(), true);

    // Trigger threshold for each D05 guard
    if (g.id === 'yl_d05_guard_underwater_oxygen_refill') {
      env.host.State.variables.oxygen = 250;
    } else if (g.id === 'yl_d05_guard_moor_forest_hunt_clear') {
      env.host.State.variables.moor_hunt = 3;
      env.host.State.variables.quicksand = 1;
    } else if (g.id === 'yl_d05_guard_catacombs_torch_keeper') {
      env.host.State.variables.catacombs_torch = 15;
    }

    // In Scene Sandbox -> auto-paused, zero mutation
    env.host.setup.CEStorySandbox._active = true;
    const pausedRun = env.runtime.runGuards(g.trigger, { host: env.host, rules: [payload] });
    assert.equal(pausedRun.skipped, true);
    assert.equal(pausedRun.reason, 'sandbox_paused');
    assert.equal(pausedRun.fired.length, 0);

    // Outside Sandbox -> fires cleanly once per passage, and does NOT clobber manual Undo
    env.host.setup.CEStorySandbox._active = false;
    const evalMet = env.runtime.evaluateGuard(payload, env.host);
    assert.equal(evalMet.ok, true);
    assert.equal(evalMet.matched, true, `Guard "${g.id}" must match when threshold is met`);

    const runRes = env.runtime.runGuards(g.trigger, { host: env.host, rules: [payload] });
    assert.equal(runRes.ok, true);
    assert.equal(runRes.fired.length, 1, `Guard "${g.id}" should fire once`);
    assert.equal(runRes.fired[0].ok, true, `Guard "${g.id}" steps failed: ${runRes.fired[0].error}`);

    if (g.id === 'yl_d05_guard_underwater_oxygen_refill') {
      assert.equal(env.host.State.variables.oxygen, 1200);
    } else if (g.id === 'yl_d05_guard_moor_forest_hunt_clear') {
      assert.equal(env.host.State.variables.moor_hunt, 0);
      assert.equal(env.host.State.variables.foresthunt, 0);
      assert.equal(env.host.State.variables.quicksand, 5);
    } else if (g.id === 'yl_d05_guard_catacombs_torch_keeper') {
      assert.equal(env.host.State.variables.catacombs_torch, 100);
    }

    // Manual Undo buffer MUST remain intact after Auto-Guard ran
    assert.equal(env.runtime.canUndo(), true, `Guard "${g.id}" must not clobber manual action Undo buffer`);
  }
});

test('D05 Slice 6: browser UMD auto-registration mounts immediately and via :storyready fallback', () => {
  const d05Mod = loadFresh('scripts/CE_YanlingPresets_D05.js');
  assert.equal(typeof d05Mod.register, 'function', 'D05 module must expose register(target) for browser mounting');

  // Immediate registration when setup.CEYanlingPresets is already ready
  const Presets = loadFresh('scripts/CE_YanlingPresets.js');
  Presets.resetToStarters();
  const immediateTarget = { setup: { CEYanlingPresets: Presets } };
  assert.equal(d05Mod.register(immediateTarget), true);
  assert.ok(Presets.byDomain('D05').some(p => p.id === 'yl_d05_lake_ruin_gold_chastity_box'));

  // Deferred registration via :storyready.CEYanlingPresets_D05 when setup.CEYanlingPresets mounts later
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
  assert.equal(d05Mod.register(deferredTarget), false);
  assert.ok(listeners.has(':storyready.CEYanlingPresets_D05'), 'must bind :storyready.CEYanlingPresets_D05 fallback listener');

  deferredTarget.setup.CEYanlingPresets = Presets;
  listeners.get(':storyready.CEYanlingPresets_D05')();
  assert.ok(Presets.byDomain('D05').some(p => p.id === 'yl_d05_museum_all_67_antiques_collect'));
  assert.equal(listeners.has(':storyready.CEYanlingPresets_D05'), false, 'must clean up :storyready listener after mount');
});
