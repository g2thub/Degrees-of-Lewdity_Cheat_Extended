'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { createFakeHost } = require('./helpers/fake_host');

const ROOT = path.resolve(__dirname, '..');

function loadFresh(relPath) {
  const fullPath = path.join(ROOT, relPath);
  delete require.cache[fullPath];
  return require(fullPath);
}

test('Bug #1: CE_StoryPoolPin preflight probe and wikifyText restore Wikifier.stopWikify after <<exitAll>> (including failed rollback and exceptions)', () => {
  const StoryPoolPin = loadFresh('scripts/CE_StoryPoolPin.js');
  const StoryRecipeRunner = loadFresh('scripts/CE_StoryRecipeRunner.js');

  const V = { passage: 'Bedroom' };
  const T = {};
  const passages = {
    'School Girl Changing Room': {
      title: 'School Girl Changing Room',
      text: '<<exitAll>><<runeventpool>>',
    },
    Bedroom: {
      title: 'Bedroom',
      text: 'Home',
    },
  };

  let wikifyBlockedCalls = 0;
  let wikifyExecutedCalls = 0;
  function FakeWikifier(outputEl, text) {
    // Emulate SugarCube 2 Wikifier.prototype.subWikify: immediately aborts while Wikifier.stopWikify is truthy
    if (FakeWikifier.stopWikify) {
      wikifyBlockedCalls += 1;
      return;
    }
    wikifyExecutedCalls += 1;
    if (String(text).includes('<<exitAll>>')) {
      FakeWikifier.stopWikify = 2;
      return;
    }
    if (String(text).includes('<<throwAfterExitAll>>')) {
      FakeWikifier.stopWikify = 2;
      throw new Error('simulated macro boom');
    }
    if (outputEl && typeof outputEl.textContent === 'string') {
      outputEl.textContent += String(text);
    }
  }
  FakeWikifier.stopWikify = false;

  const host = {
    V,
    T,
    setup: {},
    document: {
      createElement(tag) {
        return { tagName: String(tag).toUpperCase(), textContent: '', children: [], appendChild() {}, removeChild() {} };
      },
    },
    SugarCube: {
      State: { variables: V, temporary: T, passage: 'Bedroom' },
      Story: {
        has: title => Object.prototype.hasOwnProperty.call(passages, title),
        get: title => passages[title] || null,
      },
      Engine: {
        play(title) {
          host.SugarCube.State.passage = title;
          V.passage = title;
        },
      },
      Macro: {
        get: name => (name === 'runeventpool' ? { handler() {} } : null),
        has: name => name === 'runeventpool',
      },
      Wikifier: FakeWikifier,
    },
  };
  StoryRecipeRunner.register(host);
  StoryPoolPin.register(host);

  const handler = StoryPoolPin.createHandler(host);
  const res = handler.execute({
    host,
    recipe: {
      schemaVersion: 2,
      eventId: 'dol-0.5.13.8:pool:changing-room-missing',
      trigger: {
        kind: 'pool-pin',
        poolPassage: 'School Girl Changing Room',
        pinId: 'nonexistent_pool_entry',
      },
    },
  });

  assert.equal(res.ok, false);
  assert.equal(res.reason, 'pool-pin-target-absent');
  assert.ok(
    FakeWikifier.stopWikify === false || FakeWikifier.stopWikify === 0,
    `expected Wikifier.stopWikify restored to false/0 after <<exitAll>> probe rollback, got: ${FakeWikifier.stopWikify}`,
  );

  // Subsequent normal Wikifier call (e.g. CEiconClicked -> <<CEoverlayReplace "CEcheatMenu">>) must NOT be silently killed
  const out = host.document.createElement('div');
  new FakeWikifier(out, '<<CEoverlayReplace "CEcheatMenu">>');
  assert.equal(wikifyBlockedCalls, 0, 'subsequent Wikifier calls must not be blocked by leaked stopWikify');
  assert.ok(out.textContent.includes('CEcheatMenu'));

  // Exception path inside wikifyText must ALSO restore stopWikify
  FakeWikifier.stopWikify = 0;
  assert.throws(() => StoryPoolPin.helpers.wikifyText(host, '<<throwAfterExitAll>>', out), /simulated macro boom/);
  assert.equal(FakeWikifier.stopWikify, 0, 'wikifyText must restore stopWikify even when wikifying throws');

  // wikifyEval-only host (without constructor) with initially undefined stopWikify must also restore to 0
  const evalOnlyWikifier = {
    wikifyEval(text) {
      if (evalOnlyWikifier.stopWikify) return null;
      if (String(text).includes('<<exitAll>>')) evalOnlyWikifier.stopWikify = 2;
      return null;
    },
  };
  const evalHost = { SugarCube: { Wikifier: evalOnlyWikifier } };
  StoryPoolPin.helpers.wikifyText(evalHost, '<<exitAll>>', null);
  assert.equal(evalOnlyWikifier.stopWikify, 0, 'wikifyEval path must restore stopWikify to 0 after <<exitAll>>');
  assert.ok(wikifyExecutedCalls >= 2);
});

test('Bug #1: CE_YanlingCodeRunner restores Wikifier.stopWikify after offscreen <<exitAll>> (and offscreen link click / throw)', () => {
  const CodeRunner = loadFresh('scripts/CE_YanlingCodeRunner.js');

  function createStopWikifyHost({ useSugarCubeNamespace }) {
    const fakeHost = createFakeHost({
      V: { passage: 'Bedroom', money: 100 },
      passages: ['Bedroom'],
    });
    const doc = fakeHost.context.document;

    function FakeWikifier(container, source) {
      if (FakeWikifier.stopWikify) return;
      if (String(source).includes('<<exitAll>>')) {
        FakeWikifier.stopWikify = 2;
        return;
      }
      if (String(source).includes('<<clickExitAll>>')) {
        const link = doc.createElement('a');
        link.className = 'macro-link';
        link.click = () => {
          FakeWikifier.stopWikify = 2;
        };
        container.appendChild(link);
        return;
      }
      if (String(source).includes('<<boomAfterStop>>')) {
        FakeWikifier.stopWikify = 2;
        throw new Error('offscreen boom');
      }
    }
    FakeWikifier.stopWikify = false;

    if (useSugarCubeNamespace) {
      delete fakeHost.context.Wikifier;
      fakeHost.context.SugarCube = {
        Wikifier: FakeWikifier,
        State: fakeHost.context.State,
        Engine: fakeHost.context.Engine,
        Story: fakeHost.context.Story,
      };
    } else {
      fakeHost.context.Wikifier = FakeWikifier;
    }

    return { host: fakeHost.context, FakeWikifier };
  }

  for (const useSugarCubeNamespace of [false, true]) {
    const { host, FakeWikifier } = createStopWikifyHost({ useSugarCubeNamespace });

    const r1 = CodeRunner.executeSugarCubeCompat('<<exitAll>>', host);
    assert.equal(r1.ok, true, `offscreen <<exitAll>> should succeed (ns=${useSugarCubeNamespace})`);
    assert.ok(
      FakeWikifier.stopWikify === false || FakeWikifier.stopWikify === 0,
      `stopWikify must be restored after <<exitAll>> (ns=${useSugarCubeNamespace}), got ${FakeWikifier.stopWikify}`,
    );

    FakeWikifier.stopWikify = 0;
    const r2 = CodeRunner.executeSugarCubeCompat('<<clickExitAll>>', host);
    assert.equal(r2.ok, true);
    assert.equal(r2.clickedOffscreenLink, true);
    assert.equal(FakeWikifier.stopWikify, 0, `stopWikify must be restored after offscreen link click (ns=${useSugarCubeNamespace})`);

    FakeWikifier.stopWikify = 0;
    const r3 = CodeRunner.executeSugarCubeCompat('<<boomAfterStop>>', host);
    assert.equal(r3.ok, false);
    assert.equal(FakeWikifier.stopWikify, 0, `stopWikify must be restored even when offscreen Wikifier throws (ns=${useSugarCubeNamespace})`);
  }
});

test('Bug #2: CE_YanlingRegistry, CE_YanlingRuntime, and CE_YanlingCodeRunner resolve SugarCube.{Engine,Story,State,Wikifier} when top-level aliases are absent', () => {
  const Registry = loadFresh('scripts/CE_YanlingRegistry.js');
  const Schema = loadFresh('scripts/CE_YanlingSchema.js');
  const Runtime = loadFresh('scripts/CE_YanlingRuntime.js');
  const CodeRunner = loadFresh('scripts/CE_YanlingCodeRunner.js');

  const V = {
    passage: 'Domus Street',
    money: 1000,
    pain: 80,
    stress: 500,
    cccheat: ['[[回卧室|Bedroom]]'],
    cccheat_name: ['回卧室'],
  };
  const T = { scratch: 1 };
  const played = [];
  const wikifiedSources = [];
  const knownPassages = new Set(['Domus Street', 'Bedroom', 'Lake Shore', 'Kitchen']);

  function ScWikifier(container, src) {
    wikifiedSources.push(src);
    if (String(src).includes('<<heal>>')) {
      V.pain = 0;
    }
  }
  ScWikifier.stopWikify = false;

  // Strictly match real DoL 0.5.13.8 + ModLoader: SugarCube APIs live ONLY under host.SugarCube.*
  const host = {
    // Intentionally undefined top-level Engine, Story, State, Wikifier, V, T!
    Engine: undefined,
    Story: undefined,
    State: undefined,
    Wikifier: undefined,
    V: undefined,
    T: undefined,
    setup: {},
    document: {
      createElement(tag) {
        return {
          tagName: String(tag).toUpperCase(),
          className: '',
          textContent: '',
          children: [],
          parentNode: null,
          appendChild(child) {
            child.parentNode = this;
            this.children.push(child);
            return child;
          },
          removeChild(child) {
            const idx = this.children.indexOf(child);
            if (idx >= 0) this.children.splice(idx, 1);
            child.parentNode = null;
            return child;
          },
        };
      },
    },
    SugarCube: {
      State: {
        variables: V,
        temporary: T,
        passage: 'Domus Street',
      },
      Story: {
        has: title => knownPassages.has(title),
      },
      Engine: {
        play(title) {
          played.push(title);
          host.SugarCube.State.passage = title;
          V.passage = title;
        },
      },
      Wikifier: ScWikifier,
      Macro: { has: () => true },
    },
  };

  Registry.register(host);
  Schema.register(host);
  CodeRunner.register(host);

  // 1. play_scene_passage works via host.SugarCube.{Story,Engine}
  const playBlock = Registry.getActionBlock('play_scene_passage');
  const tpBlock = Registry.getActionBlock('teleport_safe_location');

  const playRes = playBlock.execute(
    { blockId: 'play_scene_passage', params: { passage: 'Kitchen', label: '孤儿院厨房' } },
    host,
  );
  assert.equal(playRes.ok, true, `play_scene_passage failed on SugarCube-only host: ${playRes.error}`);
  assert.equal(playRes.jumpedTo, 'Kitchen');
  assert.equal(played.at(-1), 'Kitchen');

  // Non-existent passage must be caught via host.SugarCube.Story.has
  const badPlayRes = playBlock.execute(
    { blockId: 'play_scene_passage', params: { passage: 'No Such Passage' } },
    host,
  );
  assert.equal(badPlayRes.ok, false);
  assert.ok(String(badPlayRes.error).includes('不存在'), `expected passage missing error, got: ${badPlayRes.error}`);

  // ADR-0001 fail-closed Pool Pin: must abort WITHOUT setting V.eventPoolOverride or calling Engine.play when CEStoryPoolPin/CEStoryRecipeRunner are absent
  const playedBeforePin = played.length;
  const poolAbortRes = playBlock.execute(
    {
      blockId: 'play_scene_passage',
      params: { passage: 'Lake Shore', poolPin: { targetId: 'lake_sample_event' } },
    },
    host,
  );
  assert.equal(poolAbortRes.ok, false, 'poolPin without CEStoryPoolPin/CEStoryRecipeRunner must abort fail-closed');
  assert.match(poolAbortRes.error, /CEStoryPoolPin|CEStoryRecipeRunner/);
  assert.equal(played.length, playedBeforePin, 'fail-closed poolPin abort must NOT call Engine.play');
  assert.equal(V.eventPoolOverride, undefined, 'fail-closed poolPin abort must NOT set V.eventPoolOverride');

  // When CEStoryPoolPin IS mounted, poolPin succeeds cleanly via CEStoryPoolPin
  const pinnedCalls = [];
  host.setup.CEStoryPoolPin = {
    createHandler() {
      return {
        execute({ recipe }) {
          pinnedCalls.push(recipe.trigger.pinId);
          host.SugarCube.Engine.play(recipe.trigger.poolPassage);
          return { ok: true, targetPassage: recipe.trigger.poolPassage };
        },
      };
    },
  };
  const poolOkRes = playBlock.execute(
    {
      blockId: 'play_scene_passage',
      params: { passage: 'Lake Shore', poolPin: { targetId: 'lake_sample_event' } },
    },
    host,
  );
  assert.equal(poolOkRes.ok, true, `poolPin via CEStoryPoolPin failed on SugarCube-only host: ${poolOkRes.error}`);
  assert.deepEqual(pinnedCalls, ['lake_sample_event']);
  assert.equal(played.at(-1), 'Lake Shore');
  delete host.setup.CEStoryPoolPin;

  // 2. teleport_safe_location works via host.SugarCube.{Story,Engine}
  const tpRes = tpBlock.execute(
    { blockId: 'teleport_safe_location', params: { passage: 'Bedroom' } },
    host,
  );
  assert.equal(tpRes.ok, true, `teleport_safe_location failed on SugarCube-only host: ${tpRes.error}`);
  assert.equal(tpRes.jumpedTo, 'Bedroom');
  assert.equal(played.at(-1), 'Bedroom');

  // 3. scene_passage metric reads host.SugarCube.State.passage even if V.passage differs
  host.SugarCube.State.passage = 'Kitchen';
  V.passage = '';
  const passageMetric = Registry.readMetric('scene_passage', host);
  assert.equal(passageMetric.ok, true);
  assert.equal(passageMetric.missing, false);
  assert.equal(passageMetric.value, 'Kitchen');

  // 4. CE_YanlingRuntime reads/writes/undoes via host.SugarCube.State.variables
  const rt = Runtime.createRuntime({ host, registry: Registry, schema: Schema, codeRunner: CodeRunner });
  const runRes = rt.executeAction(
    {
      id: 'yl_sc_test',
      name: 'SC Test',
      kind: 'action',
      executionKind: 'instant',
      steps: [{ blockId: 'set_var', params: { path: 'V.money', value: 7777 } }],
    },
    { host },
  );
  assert.equal(runRes.ok, true, `Runtime failed on SugarCube-only host: ${runRes.error}`);
  assert.equal(V.money, 7777);
  const undoRes = rt.undoLastAction(host);
  assert.equal(undoRes.ok, true);
  assert.equal(V.money, 1000);

  // 5. CE_YanlingCodeRunner Strategy A (wikilink), Strategy B (offscreen Wikifier), JS snippet, and legacy detection
  const linkRes = CodeRunner.executeSugarCubeCompat('[[回卧室|Bedroom][$money += 500]]', host);
  assert.equal(linkRes.ok, true, `CodeRunner wikilink failed on SugarCube-only host: ${linkRes.error}`);
  assert.equal(V.money, 1500);
  assert.equal(played.at(-1), 'Bedroom');

  const macroRes = CodeRunner.executeSugarCubeCompat('<<heal>>', host);
  assert.equal(macroRes.ok, true, `CodeRunner offscreen Wikifier failed on SugarCube-only host: ${macroRes.error}`);
  assert.equal(macroRes.strategy, 'offscreen-wikifier');
  assert.equal(V.pain, 0);
  assert.deepEqual(wikifiedSources, ['<<heal>>']);

  const jsRes = CodeRunner.executeJsSnippet(
    'if (Story && Story.has("Lake Shore")) { Engine.play("Lake Shore"); } return State && State.passage;',
    host,
  );
  assert.equal(jsRes.ok, true, `CodeRunner JS failed on SugarCube-only host: ${jsRes.error}`);
  assert.equal(jsRes.result, 'Lake Shore');

  const legacy = CodeRunner.detectLegacyEntries(host);
  assert.equal(legacy.length, 1, 'detectLegacyEntries must read V from host.SugarCube.State.variables');
  assert.equal(legacy[0].name, '回卧室');
});

const ALL_DOMAIN_FILES = [
  'scripts/CE_YanlingPresets_D01.js',
  'scripts/CE_YanlingPresets_D02.js',
  'scripts/CE_YanlingPresets_D03.js',
  'scripts/CE_YanlingPresets_D04.js',
  'scripts/CE_YanlingPresets_D05.js',
  'scripts/CE_YanlingPresets_D06.js',
  'scripts/CE_YanlingPresets_D07.js',
  'scripts/CE_YanlingPresets_D08.js',
  'scripts/CE_YanlingPresets_D09.js',
  'scripts/CE_YanlingPresets_D10.js',
  'scripts/CE_YanlingPresets_D11.js',
  'scripts/CE_YanlingPresets_D12A.js',
  'scripts/CE_YanlingPresets_D12B.js',
];

function createDay1SaveHost(extraV = {}) {
  const Registry = loadFresh('scripts/CE_YanlingRegistry.js');
  const Schema = loadFresh('scripts/CE_YanlingSchema.js');
  const Runtime = loadFresh('scripts/CE_YanlingRuntime.js');

  const npcNames = Registry.NAMED_NPC_OPTIONS.map(o => o.value);
  const npcList = npcNames.map(nam => ({ nam, init: 0, love: 0, lust: 0, dom: 0, rage: 0, state: '' }));
  const cNpc = {};
  for (const npc of npcList) cNpc[npc.nam] = npc;

  const V = Object.assign(
    {
      passage: 'Bedroom',
      location: 'home',
      timeStamp: Math.floor(Date.UTC(2022, 8, 4, 7, 0, 0) / 1000),
      money: 500,
      rentMoney: 10000,
      rentTime: 7,
      bird: {},
      daily: { school: { attended: {} } },
      harper_appointments: {},
      brothelshowdata: { type: 'none', intro: 0, done: false },
      foodstuff: {},
      NPCName: npcList,
      NPCNameList: npcNames,
    },
    extraV,
  );
  const host = createFakeHost({
    V,
    globals: { C: { npc: cNpc } },
    passages: ['Bedroom', 'Domus Street', 'Kitchen', 'Lake Shore', 'Bird Tower'],
  });
  Registry.register(host.context);
  Schema.register(host.context);
  const runtime = Runtime.createRuntime({ host: host.context, registry: Registry, schema: Schema });
  return { host: host.context, V: host.V, Registry, Schema, runtime };
}

function executePresetStepsForAudit(preset, runtime, host) {
  if (!preset || !Array.isArray(preset.steps)) return null;
  // Execute only instant/non-scene-jump steps so state mutations are inspected on Day-1 save
  const instantSteps = preset.steps.filter(s => s && s.blockId !== 'play_scene_passage' && s.blockId !== 'trigger_event_entry' && s.blockId !== 'teleport_safe_location');
  if (instantSteps.length === 0) return null;
  return runtime.executeAction(
    {
      id: preset.id,
      name: preset.title || preset.id,
      kind: 'action',
      executionKind: 'instant',
      steps: instantSteps,
    },
    { host },
  );
}

test('Bug #3: yl_d06_firepit_campfire_cooking_prep and every preset across all 13 domains keep V.bird.firepit Cooker-valid for DoL <<pass 15>> and weather-bindings', () => {
  // Exact DoL 0.5.13.8 Cooker.getBurnTime + getBirdBurnTime + weather-bindings.js:114 + time.js:846 invariant
  function assertDoLFirepitPassInvariant(V, label) {
    if (!V.bird || V.bird.firepit === undefined) return;
    const c = V.bird.firepit;
    assert.ok(c && typeof c === 'object', `${label}: V.bird.firepit must be an object when defined`);
    assert.ok(
      c.lastsUntil != null && typeof c.lastsUntil === 'number' && Number.isFinite(c.lastsUntil),
      `${label}: V.bird.firepit.lastsUntil is ${c.lastsUntil} — DoL Cooker.getBurnTime would call Errors.report("No cooker provided to getBurnTime")`,
    );
    assert.ok(Array.isArray(c.items), `${label}: V.bird.firepit.items must be an array`);
    assert.ok(typeof c.maxBurnTime === 'number' && c.maxBurnTime > 0, `${label}: V.bird.firepit.maxBurnTime must be > 0`);
    assert.ok(typeof c.maxItems === 'number' && c.maxItems > 0, `${label}: V.bird.firepit.maxItems must be > 0`);
    assert.ok(typeof c.cookMult === 'number' && c.cookMult > 0, `${label}: V.bird.firepit.cookMult must be > 0`);
    assert.ok(typeof c.cookTime?.lurker === 'number' && c.cookTime.lurker > 0, `${label}: V.bird.firepit.cookTime.lurker must be > 0`);

    // Simulate DoL Cooker.getBurnTime + weather-bindings.js:114 + time.js:846
    const burnSeconds = Math.max(c.lastsUntil - V.timeStamp, 0);
    const birdBurnMinutes = Math.floor(burnSeconds / 60);
    const step = c.maxBurnTime / 60 / 5;
    assert.ok(Number.isFinite(Math.round(birdBurnMinutes / step) * step));
  }

  // Targeted check on yl_d06_firepit_campfire_cooking_prep on a brand-new Day-1 save
  const d06 = loadFresh('scripts/CE_YanlingPresets_D06.js');
  const firepitPreset = d06.presets.find(p => p.id === 'yl_d06_firepit_campfire_cooking_prep');
  assert.ok(firepitPreset, 'yl_d06_firepit_campfire_cooking_prep must exist');
  {
    const { host, V, runtime } = createDay1SaveHost();
    const res = executePresetStepsForAudit(firepitPreset, runtime, host);
    assert.equal(res.ok, true, `yl_d06_firepit_campfire_cooking_prep must succeed on Day-1 save: ${res.error}`);
    assertDoLFirepitPassInvariant(V, firepitPreset.id);
    // Verify Undo cleanly removes newly created V.bird.firepit back to Day-1 state
    const undoRes = runtime.undoLastAction(host);
    assert.equal(undoRes.ok, true);
    assert.equal(V.bird.firepit, undefined);
  }

  // Exhaustive cross-domain sweep across all 13 domains
  for (const rel of ALL_DOMAIN_FILES) {
    const mod = loadFresh(rel);
    for (const preset of mod.presets) {
      if (preset.kind === 'watcher') continue;
      const { host, V, runtime } = createDay1SaveHost();
      executePresetStepsForAudit(preset, runtime, host);
      assertDoLFirepitPassInvariant(V, `${mod.domainId}/${preset.id}`);
    }
  }
});

test('Bug #4: yl_d07_bailey_rent_peace, yl_d07_guard_bailey_rent_auto_extend, and every preset across all 13 domains never leave partial V.rentThug missing traps[] for DoL time.js:1213', () => {
  function assertDoLRentThugPassInvariant(V, label) {
    // Exact DoL 0.5.13.8 time.js:1213 statement:
    //   for (let i = 0; i < V.rentThug?.traps.length; i++) { ... }
    assert.doesNotThrow(() => {
      for (let i = 0; i < V.rentThug?.traps.length; i++) {
        // loop body only executes when traps has items
      }
    }, `${label}: DoL time.js:1213 threw on V.rentThug?.traps.length (V.rentThug=${JSON.stringify(V.rentThug)})`);

    if (V.rentThug !== undefined) {
      assert.ok(Array.isArray(V.rentThug.traps), `${label}: V.rentThug.traps must be an array`);
      assert.equal(typeof V.rentThug.anger, 'number', `${label}: V.rentThug.anger must be a number`);
      assert.equal(typeof V.rentThug.angerCountdown, 'number', `${label}: V.rentThug.angerCountdown must be a number`);
    }
  }

  // Targeted checks on yl_d07_bailey_rent_peace and yl_d07_guard_bailey_rent_auto_extend
  const d07 = loadFresh('scripts/CE_YanlingPresets_D07.js');
  for (const id of ['yl_d07_bailey_rent_peace', 'yl_d07_guard_bailey_rent_auto_extend']) {
    const preset = d07.presets.find(p => p.id === id);
    assert.ok(preset, `${id} must exist`);
    const { host, V, runtime } = createDay1SaveHost();
    assert.equal(V.rentThug, undefined);
    const res = executePresetStepsForAudit(preset, runtime, host);
    assert.equal(res.ok, true, `${id} must succeed on Day-1 save: ${res.error}`);
    assertDoLRentThugPassInvariant(V, id);
  }

  // Exhaustive cross-domain sweep across all 13 domains
  for (const rel of ALL_DOMAIN_FILES) {
    const mod = loadFresh(rel);
    for (const preset of mod.presets) {
      if (preset.kind === 'watcher') continue;
      const { host, V, runtime } = createDay1SaveHost();
      executePresetStepsForAudit(preset, runtime, host);
      assertDoLRentThugPassInvariant(V, `${mod.domainId}/${preset.id}`);
    }
  }
});

test('Bug #5: yl_d12b_underworld_antagonists_quests_prep and every preset across all 13 domains satisfy all 18 DoL 0.5.13.8 questmarkers.js conditions without throwing', () => {
  // Exact 18 condition predicates from DoL 0.5.13.8 game/base-system/questmarkers.js
  function assertDoLQuestMarkersInvariant(V, label) {
    const Time = {
      schoolDay: true,
      hour: 7,
      weekDay: 6, // Friday (triggers Harper & Brothel Show checks too!)
      month: 2,
      monthDay: 14, // Valentine's Day (triggers Avery Valentine check too!)
      tomorrow: {},
      isSchoolDay: () => true,
    };
    class DateTime {
      constructor(ts) {
        const d = new Date((Number(ts) || 0) * 1000);
        this.day = d.getUTCDate();
        this.hour = d.getUTCHours();
      }
    }

    const questMarkerChecks = [
      ['school day', () => Time.schoolDay && (Object.keys(V.daily.school.attended).length < 5 || Time.hour < 15)],
      ['tomorrow', () => Time.isSchoolDay(Time.tomorrow) && (!Time.schoolDay || Time.hour > 14)],
      ['no school', () => true],
      ['avery date', () => V.avery_mansion?.schedule !== 'away' && V.averydate === 1 && V.averydatedone !== 1 && V.averydateattended !== 1 && Time.weekDay === 7],
      ['avery valentines date', () => V.avery_valentines?.invite && !V.avery_valentines.done && Time.month === 2 && Time.monthDay === 14],
      ['community service', () => V.community_service >= 1 && V.community_service_done !== 1],
      ['harper appointment', () => (V.harper_appointments.enabled || V.schoolPsych === 1) && Time.weekDay === 6 && V.daily.harperVisit !== 1],
      ['brothel show', () => V.brothelshowdata.type !== 'none' && V.brothelshowdata.intro && Time.weekDay === 6 && !V.brothelshowdata.done],
      ['escort job', () => {
        const job = V.brothel_escortjob;
        if (!job) return false;
        if (job.done || job.escape || job.missed || !job.accept) return false;
        return Time.monthDay === new DateTime(job.date).day;
      }],
      ['wren heist', () => V.wrenHeist === true && V.wrenHeistDance.attended !== true],
      ['smugglers', () => V.smuggler_known === 1 && V.smuggler_timer === 0],
      ['remy attacc', () => V.farm_stage >= 7 && V.farm_attack_timer === 0],
      ['adult shop help', () => (
        V.adultshopprogress < 22
        && V.adultshopintro === 1
        && V.adultshopunlocked === undefined
        && !V.daily.dilapidatedShopHelp
        && Time.weekDay === 6
        && (Time.hour <= 15 || V.adultshopstate === 'sydney')
      )],
      ['science fair', () => V.scienceproject === 'ongoing' && V.scienceprojectdays === 0],
      ['science fair tomorrow', () => V.scienceprojectdays === 1],
      ['maths competition', () => V.mathsprojectdays === 0 && V.mathsproject === 'ongoing'],
      ['maths competition tomorrow', () => V.mathsprojectdays === 1],
      ['english play', () => V.englishPlayDays === 0 && V.englishPlay === 'ongoing'],
      ['english play tomorrow', () => V.englishPlayDays === 1],
    ];

    for (const [markerName, cond] of questMarkerChecks) {
      assert.doesNotThrow(
        () => cond(),
        `${label}: <<questmarker>> condition "${markerName}" threw on Day-1 Bedroom render`,
      );
    }

    // Also verify time.js:1648 midnight check when V.wrenHeist is truthy
    if (V.wrenHeist) {
      assert.ok(
        V.wrenHeistDance && typeof V.wrenHeistDance === 'object',
        `${label}: V.wrenHeistDance must be an object whenever V.wrenHeist is truthy`,
      );
      assert.equal(typeof V.wrenHeistDance.attended, 'boolean', `${label}: V.wrenHeistDance.attended must be a boolean`);
    }
  }

  // Targeted check on yl_d12b_underworld_antagonists_quests_prep
  const d12b = loadFresh('scripts/CE_YanlingPresets_D12B.js');
  const underworldPreset = d12b.presets.find(p => p.id === 'yl_d12b_underworld_antagonists_quests_prep');
  assert.ok(underworldPreset, 'yl_d12b_underworld_antagonists_quests_prep must exist');
  {
    const { host, V, runtime } = createDay1SaveHost();
    const res = executePresetStepsForAudit(underworldPreset, runtime, host);
    assert.equal(res.ok, true, `yl_d12b_underworld_antagonists_quests_prep must succeed on Day-1 save: ${res.error}`);
    assertDoLQuestMarkersInvariant(V, underworldPreset.id);
    assert.equal(V.wrenHeist, true);
    assert.equal(V.wrenHeistDance.attended, false);
  }

  // Exhaustive cross-domain sweep across all 13 domains
  for (const rel of ALL_DOMAIN_FILES) {
    const mod = loadFresh(rel);
    for (const preset of mod.presets) {
      if (preset.kind === 'watcher') continue;
      const { host, V, runtime } = createDay1SaveHost();
      executePresetStepsForAudit(preset, runtime, host);
      assertDoLQuestMarkersInvariant(V, `${mod.domainId}/${preset.id}`);
    }
  }
});

test('Deep multi-step scene-jump regressions: D07 Flats Hookah, D08 Temple Confessor Intro 2 ($sydneySeen), and D10 Docks Sneak ($bus="S")', () => {
  // 1. D07 yl_d07_scene_flats_hookah must NOT force V.hookah_state = 3 before sandbox launch on Day-1 saves lacking $per_npc.hookah
  const d07 = loadFresh('scripts/CE_YanlingPresets_D07.js');
  const hookahPreset = d07.presets.find(p => p.id === 'yl_d07_scene_flats_hookah');
  assert.ok(hookahPreset, 'yl_d07_scene_flats_hookah must exist');
  const hookahTrigger = hookahPreset.steps.find(s => s.blockId === 'trigger_event_entry');
  assert.ok(hookahTrigger, 'yl_d07_scene_flats_hookah must trigger flats-hookah');
  assert.equal(hookahTrigger.params.eventId, 'dol-0.5.13.8:passage:flats-hookah');
  assert.equal(hookahTrigger.params.mode, 'sandbox');
  assert.equal(
    hookahPreset.steps.some(s => s.blockId === 'set_vars'),
    false,
    'yl_d07_scene_flats_hookah must not prematurely set V.hookah_state = 3 without $per_npc.hookah',
  );

  // 2. D08 yl_d08_temple_bishop_confession_truth_trigger must initialize V.sydneySeen as array for Temple Confessor Intro 2
  const d08 = loadFresh('scripts/CE_YanlingPresets_D08.js');
  const confessorPreset = d08.presets.find(p => p.id === 'yl_d08_temple_bishop_confession_truth_trigger');
  assert.ok(confessorPreset, 'yl_d08_temple_bishop_confession_truth_trigger must exist');
  {
    const { host, V, runtime } = createDay1SaveHost();
    host.SugarCube = { Story: { has: () => true }, Engine: { play: () => {} }, State: { variables: V, temporary: {}, passage: 'Bedroom' } };
    const res = runtime.executeAction(
      { id: confessorPreset.id, name: confessorPreset.title, kind: 'action', steps: confessorPreset.steps },
      { host, confirmed: true },
    );
    assert.equal(res.ok, true, `D08 confessor trigger failed: ${res.error}`);
    assert.ok(Array.isArray(V.sydneySeen), 'V.sydneySeen must be an Array so Temple Confessor Intro 2 $sydneySeen.includes("corruptroom") succeeds');
    assert.doesNotThrow(() => V.sydneySeen.includes('corruptroom'));
  }

  // 3. Every preset targeting "Docks Sneak Start" across all 13 domains must set V.bus = "S" (valid dock sector for Docks Sneak $skul_dock[$bus].state)
  let docksSneakCount = 0;
  for (const rel of ALL_DOMAIN_FILES) {
    const mod = loadFresh(rel);
    for (const preset of mod.presets) {
      for (const step of preset.steps || []) {
        if (step.blockId === 'play_scene_passage' && step.params?.passage === 'Docks Sneak Start') {
          docksSneakCount += 1;
          assert.equal(
            step.params?.preSetup?.vars?.['V.bus'] ?? step.params?.preSetup?.vars?.bus,
            'S',
            `${mod.domainId}/${preset.id}: Docks Sneak Start requires V.bus === "S" per DoL 0.5.13.8 loc-docks/main.twee:77`,
          );
        }
      }
    }
  }
  assert.ok(docksSneakCount >= 2, 'Expected both D09 and D10 Docks Sneak Start presets to be guarded');
});

test('play_scene_passage initializes V.index = 0 when undefined/null and V.NPCList is an Array (Domus House Dog <<He>> crash guard)', () => {
  const Registry = loadFresh('scripts/CE_YanlingRegistry.js');
  const playBlock = Registry.getActionBlock('play_scene_passage');

  // 1. Fresh Day-1 save: V.NPCList is Array, V.index is undefined (vanilla DoL 0.5.13.8 variables-start.twee omits $index)
  {
    const V = { NPCList: [{ intro: 1, pronoun: 'i' }], location: 'home' };
    let indexAtPlay = 'UNSET';
    const host = {
      setup: {},
      SugarCube: {
        State: { variables: V, temporary: {}, passage: 'Bedroom' },
        Story: { has: name => name === 'Domus House Lock' },
        Engine: {
          play(title) {
            indexAtPlay = V.index;
            host.SugarCube.State.passage = title;
          },
        },
      },
    };
    const res = playBlock.execute(
      { blockId: 'play_scene_passage', params: { passage: 'Domus House Lock', preSetup: { location: 'town' } } },
      host,
    );
    assert.equal(res.ok, true, `play_scene_passage failed: ${res.error}`);
    assert.equal(indexAtPlay, 0, 'V.index must be initialized to 0 BEFORE Engine.play so <<beastNEWinit>> + <<stateman>> <<He>> never reads $NPCList[undefined].intro');
    assert.equal(V.index, 0);
  }

  // 2. Existing numeric V.index must be preserved untouched
  {
    const V = { NPCList: [{ intro: 0 }, { intro: 0 }, { intro: 1 }], index: 2 };
    const host = {
      setup: {},
      SugarCube: {
        State: { variables: V, temporary: {}, passage: 'Bedroom' },
        Story: { has: () => true },
        Engine: { play() {} },
      },
    };
    const res = playBlock.execute(
      { blockId: 'play_scene_passage', params: { passage: 'Domus House Lock' } },
      host,
    );
    assert.equal(res.ok, true);
    assert.equal(V.index, 2, 'Existing numeric V.index must not be overwritten');
  }

  // 3. Minimal host without V.NPCList Array leaves V.index untouched
  {
    const V = { location: 'home' };
    const host = {
      setup: {},
      SugarCube: {
        State: { variables: V, temporary: {}, passage: 'Bedroom' },
        Story: { has: () => true },
        Engine: { play() {} },
      },
    };
    const res = playBlock.execute(
      { blockId: 'play_scene_passage', params: { passage: 'Domus House Lock' } },
      host,
    );
    assert.equal(res.ok, true);
    assert.equal(V.index, undefined);
  }
});
