const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('Slice 1: allowCommit defaults to false, bans R3/captivity-ending commit, supports verificationMode, and centralizes resolveTriggerTarget', () => {
  const schema = require('../scripts/CE_StoryRecipeSchema.js');

  // 1) Omitted allowCommit defaults strictly to false even on low-risk R0/R1 recipes
  const omittedCommit = schema.normalizeRecipe({
    eventId: 'dol-0.5.13.8:test:omitted-commit',
    title: 'Omitted Commit',
    interactionForm: 'storyline',
    groupId: 'story:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R0',
    trigger: { kind: 'passage', passage: 'School Courtyard' },
    setup: {},
  });
  assert.equal(omittedCommit.allowCommit, false);
  assert.equal(schema.validateRecipe(omittedCommit).valid, true);

  // 2) R3 and captivity-ending force allowCommit: false even if allowCommit: true is authored
  const forcedR3 = schema.normalizeRecipe({
    eventId: 'dol-0.5.13.8:test:forced-r3',
    title: 'Forced R3',
    interactionForm: 'storyline',
    groupId: 'story:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R3',
    trigger: { kind: 'passage', passage: 'Ending' },
    setup: {},
    allowCommit: true,
  });
  assert.equal(forcedR3.allowCommit, false);

  const forcedCaptivity = schema.normalizeRecipe({
    eventId: 'dol-0.5.13.8:test:forced-captivity',
    title: 'Forced Captivity',
    interactionForm: 'captivity-ending',
    groupId: 'captivity:mines',
    tags: ['mines'],
    playabilityTier: 'L2',
    defaultMode: 'sandbox',
    riskLevel: 'R0',
    trigger: { kind: 'passage', passage: 'Mine Intro' },
    setup: {},
    allowCommit: true,
  });
  assert.equal(forcedCaptivity.allowCommit, false);
  assert.equal(forcedCaptivity.verificationMode, 'simulated-host');

  // Raw validateRecipe rejects allowCommit: true on R3 or captivity-ending
  assert.equal(schema.validateRecipe({ ...forcedR3, allowCommit: true }).valid, false);
  assert.equal(schema.validateRecipe({ ...forcedCaptivity, allowCommit: true }).valid, false);

  // 3) verificationMode constants, default on L2, and validation
  assert.deepEqual(schema.VERIFICATION_MODES, ['simulated-host', 'browser-smoke']);
  assert.equal(omittedCommit.verificationMode, undefined);
  const browserSmokeL2 = schema.normalizeRecipe({
    eventId: 'dol-0.5.13.8:test:l2-smoke',
    title: 'L2 Browser Smoke',
    interactionForm: 'occupation-activity',
    groupId: 'occupation:fishing',
    tags: [],
    playabilityTier: 'L2',
    verificationMode: 'browser-smoke',
    defaultMode: 'live',
    riskLevel: 'R1',
    trigger: { kind: 'passage', passage: 'Fishing Pier Wait' },
    setup: {},
    allowCommit: true,
  });
  assert.equal(browserSmokeL2.verificationMode, 'browser-smoke');
  assert.equal(schema.validateRecipe(browserSmokeL2).valid, true);
  assert.equal(schema.validateRecipe({ ...browserSmokeL2, verificationMode: 'invalid-mode' }).valid, false);

  // 4) resolveTriggerTarget resolves all 4 trigger kinds consistently
  assert.equal(typeof schema.resolveTriggerTarget, 'function');
  assert.deepEqual(
    schema.resolveTriggerTarget({ trigger: { kind: 'pool-pin', poolPassage: 'Fishing Pier Wait Loop', pinId: 'whitneyArrive' } }),
    {
      kind: 'pool-pin',
      pool: 'Fishing Pier Wait Loop',
      pinId: 'whitneyArrive',
      poolPassage: 'Fishing Pier Wait Loop',
      poolWidget: '',
      entryPassage: 'Fishing Pier Wait Loop',
      target: 'whitneyArrive',
    },
  );
  assert.deepEqual(
    schema.resolveTriggerTarget({ trigger: { kind: 'widget', widgetName: 'angelTransform' } }),
    {
      kind: 'widget',
      widget: 'angelTransform',
      containerPassage: '',
      followPassage: '',
      target: 'angelTransform',
    },
  );

  // 5) Entire shipped catalog has ZERO captivity-ending or R3 entries with allowCommit: true
  const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'story-events.json'), 'utf8'));
  const illegalCommit = registry.events.filter(
    e => (e.interactionForm === 'captivity-ending' || e.riskLevel === 'R3') && e.allowCommit === true,
  );
  assert.deepEqual(illegalCommit.map(e => e.eventId), []);
  const l2BadVerify = registry.events.filter(
    e => e.playabilityTier === 'L2' && !schema.VERIFICATION_MODES.includes(e.verificationMode),
  );
  assert.deepEqual(l2BadVerify.map(e => e.eventId), []);
});

test('Slice 2: canonical helpers.setByDotPath, installOneShotPassageInitHook, and resolveTimeSpec are shared across Sandbox, PoolPin, WidgetTrigger, Chastity, and Runner', () => {
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const poolPinMod = require('../scripts/CE_StoryPoolPin.js');
  const widgetMod = require('../scripts/CE_StoryWidgetTrigger.js');
  const chastityMod = require('../scripts/CE_StoryChastityOverride.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const policy = require('../scripts/CE_StoryVersionPolicy.js');

  assert.equal(typeof sandboxMod.setByDotPath, 'function');
  assert.equal(typeof sandboxMod.installOneShotPassageInitHook, 'function');
  assert.equal(typeof sandboxMod.resolveTimeSpec, 'function');

  const listeners = new Map();
  const state = {
    active: { title: 'Bedroom' },
    get passage() { return state.active.title; },
    variables: { passage: 'Bedroom', timeStamp: 0, daystate: 'day', worn: { genitals: { name: 'naked', type: ['naked'] } }, wardrobe: { genitals: [] }, player: { penisExist: false, vaginaExist: true } },
    temporary: {},
  };
  const Time = {
    hour: 7,
    minute: 0,
    date: { year: 2022, month: 9, day: 4 },
    weekDay: 1,
    dayState: 'dawn',
    set(ts) { state.variables.timeStamp = ts; },
    setDate(dt) {
      Time.date = { year: dt.year, month: dt.month, day: dt.day };
      Time.hour = dt.hour;
      Time.minute = dt.minute;
      state.variables.timeStamp = dt.timeStamp;
    },
    setTime(h, m) { Time.hour = h; Time.minute = m; },
  };
  class DateTime {
    constructor(year, month, day, hour = 0, minute = 0, second = 0) {
      this.year = year;
      this.month = month;
      this.day = day;
      this.hour = hour;
      this.minute = minute;
      this.second = second;
      this.timeStamp = Math.floor((Date.UTC(year, month - 1, day, hour, minute, second) - Date.UTC(2022, 8, 4, 7, 0, 0)) / 1000);
    }
  }
  const jQuery = () => ({
    off(evt, fn) {
      if (!fn) listeners.delete(evt);
      else if (listeners.has(evt)) listeners.set(evt, listeners.get(evt).filter(f => f !== fn));
      return this;
    },
    on(evt, fn) {
      if (!listeners.has(evt)) listeners.set(evt, []);
      listeners.get(evt).push(fn);
      return this;
    },
  });
  const emit = (evt, payload) => {
    for (const [key, list] of [...listeners.entries()]) {
      if (key === evt || key.startsWith(evt + '.')) {
        for (const fn of [...list]) fn(payload);
      }
    }
  };
  const host = {
    StartConfig: { version: '0.5.13.8' },
    document: {},
    jQuery,
    Story: { has: () => true, get: title => ({ title, text: '' }) },
    Engine: {
      play(title) {
        state.active.title = title;
        for (const k of Object.keys(state.temporary)) delete state.temporary[k];
        emit(':passageinit', { passage: { title } });
        return true;
      },
    },
    State: state,
    V: state.variables,
    T: state.temporary,
    Time,
    DateTime,
    setup: { CEStoryRecipeSchema: schema, CEStoryVersionPolicy: policy },
  };
  const sandbox = sandboxMod.createSandbox(host);
  host.setup.CEStorySandbox = sandbox;

  assert.equal(typeof sandbox.helpers.setByDotPath, 'function');
  assert.equal(typeof sandbox.helpers.installOneShotPassageInitHook, 'function');
  assert.equal(typeof sandbox.helpers.resolveTimeSpec, 'function');

  // setByDotPath shared behavior + prototype pollution guard
  const rootObj = {};
  sandbox.helpers.setByDotPath(rootObj, 'V.mine.tunnel.0.depth', 3, sandbox.helpers.cloneValue);
  assert.equal(rootObj.mine.tunnel[0].depth, 3);
  assert.throws(() => sandbox.helpers.setByDotPath(rootObj, 'V.__proto__.polluted', 1), /unsafe variable path/);
  assert.equal(poolPinMod.helpers.setByDotPath, sandbox.helpers.setByDotPath);

  // installOneShotPassageInitHook fires only once for matching targetPassage
  let firedCount = 0;
  const cleanup = sandbox.helpers.installOneShotPassageInitHook(host, 'Target', apis => {
    firedCount += 1;
    apis.temporary.seen = true;
  }, 'Slice2Test');
  assert.equal(typeof cleanup, 'function');
  emit(':passageinit', { passage: { title: 'Other' } });
  assert.equal(firedCount, 0);
  emit(':passageinit', { passage: { title: 'Target' } });
  assert.equal(firedCount, 1);
  assert.equal(state.temporary.seen, true);
  emit(':passageinit', { passage: { title: 'Target' } });
  assert.equal(firedCount, 1);

  // resolveTimeSpec handles full date/month/daystate identically in runner even with registerBuiltinPresets: false
  const bareRunner = runnerMod.createRunner(host, { sandbox, registerBuiltinPresets: false });
  const res = bareRunner.launch({
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:bare-time',
    title: 'Bare Time',
    interactionForm: 'time-weather-festival',
    groupId: 'festival:halloween',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R0',
    trigger: { kind: 'passage', passage: 'Target' },
    setup: {
      time: { month: 10, monthDay: 30, hour: 15, minute: 30, daystate: 'day' },
      chastity: { required: true, keys: { 'temple.chastityBelt': 1 } },
    },
    allowCommit: false,
  }, { confirmChastityEquip: () => true });
  assert.equal(res.ok, true);
  assert.equal(Time.date.month, 10);
  assert.equal(Time.date.day, 30);
  assert.equal(Time.hour, 15);
  assert.equal(Time.minute, 30);
  assert.equal(state.variables.temple.chastityBelt, 1);
});

test('Slice 3: CEStoryRecipeRunner.inspect computes deterministic planned writes without mutating state and includes summary in R2/R3 live confirm', () => {
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  const confirmPrompts = [];
  const state = {
    active: { title: 'Bedroom' },
    get passage() { return state.active.title; },
    variables: {
      passage: 'Bedroom',
      location: 'home',
      weather: 'clear',
      money: 500,
      worn: { genitals: { name: 'naked', type: ['naked'] } },
      wardrobe: { genitals: [] },
      player: { penisExist: false, vaginaExist: true },
    },
    temporary: {},
  };
  const host = {
    StartConfig: { version: '0.5.13.8' },
    Story: { has: () => true },
    Engine: { play: title => { state.active.title = title; return true; } },
    State: state,
    V: state.variables,
    T: state.temporary,
    confirm: msg => {
      confirmPrompts.push(msg);
      return false;
    },
    setup: { CEStoryRecipeSchema: schema, CEStoryVersionPolicy: policy },
  };
  const sandbox = sandboxMod.createSandbox(host);
  const runner = runnerMod.createRunner(host, { sandbox });

  const beforeV = sandboxMod.cloneValue(host.V);
  const beforeT = sandboxMod.cloneValue(host.T);

  const richRecipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:planned-writes',
    title: 'Planned Writes Rich Event',
    titleZhCN: '多字段预设事件',
    interactionForm: 'storyline',
    groupId: 'story:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R2',
    trigger: { kind: 'passage', passage: 'Target Passage' },
    setup: {
      location: { location: 'park', bus: 'park', outside: 1, weather: 'rain' },
      time: { month: 10, monthDay: 30, hour: 16, daystate: 'day' },
      npcs: ['Kylar'],
      items: { fishingRod: true, foodstuff: { pumpkin: 3 } },
      clothing: 'casual',
      flags: { halloween: 1 },
      variables: { money: 2000, 'T.tempFromVar': 'a' },
      temporary: { sceneStep: 2 },
      chastity: { required: true, variant: 'gold chastity belt' },
    },
  };

  const inspected = runner.inspect(richRecipe);
  assert.equal(inspected.ok, true);
  assert.equal(Object.isFrozen(inspected.writes), true);
  assert.ok(inspected.writes.length >= 10, `expected >= 10 planned writes, got ${inspected.writes.length}`);

  const paths = inspected.writes.map(w => w.path);
  for (const expectedPath of [
    'V.location',
    'V.bus',
    'V.outside',
    'V.weather',
    'V.timeStamp',
    'V.daystate',
    'V.NPCName[Kylar]',
    'V.worn.handheld',
    'V.foodstuff.pumpkin',
    'V.worn',
    'V.halloween',
    'V.money',
    'T.tempFromVar',
    'T.sceneStep',
    'V.worn.genitals',
  ]) {
    assert.equal(paths.includes(expectedPath), true, `missing planned write path: ${expectedPath}`);
  }
  // Inspect must be 100% side-effect free
  assert.deepEqual(host.V, beforeV);
  assert.deepEqual(host.T, beforeT);

  // Empty setup & chastity required: false -> writes is empty []
  const emptyInspect = runner.inspect({
    ...richRecipe,
    eventId: 'dol-0.5.13.8:test:empty-writes',
    setup: { chastity: { required: false } },
  });
  assert.deepEqual(emptyInspect.writes, []);

  // R2 live confirm prompt includes concise write summary and declines cleanly
  const declined = runner.launch(richRecipe, { mode: 'live' });
  assert.equal(declined.ok, false);
  assert.equal(declined.reason, 'confirmation-required');
  assert.equal(confirmPrompts.length, 1);
  assert.match(confirmPrompts[0], /R2/);
  assert.match(confirmPrompts[0], /V\.location/);
  assert.match(confirmPrompts[0], /V\.money/);
  assert.deepEqual(host.V, beforeV);

  // Custom confirmRisk callback receives planned writes context
  let receivedWrites = null;
  const customDeclined = runner.launch(richRecipe, {
    mode: 'live',
    confirmRisk: (_recipe, ctx) => {
      receivedWrites = ctx?.writes;
      return false;
    },
  });
  assert.equal(customDeclined.reason, 'confirmation-required');
  assert.ok(Array.isArray(receivedWrites) && receivedWrites.length === inspected.writes.length);
});

test('Slice 4: live passage launch with jQuery host defers V.* & T.* setup writes until :passageinit and rolls back on failure, while preserving immediate setup for sandbox/pool-pin/widget/headless', () => {
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  function makeLiveHost(options = {}) {
    const listeners = new Map();
    const trace = [];
    const state = {
      active: { title: 'Bedroom' },
      get passage() { return state.active.title; },
      variables: { passage: 'Bedroom', location: 'home', money: 500, worn: { genitals: { name: 'naked', type: ['naked'] } }, wardrobe: { genitals: [] } },
      temporary: { keep: 'initial' },
    };
    const emit = (evt, payload) => {
      for (const [key, list] of [...listeners.entries()]) {
        if (key === evt || key.startsWith(evt + '.')) {
          for (const fn of [...list]) fn(payload);
        }
      }
    };
    const host = {
      StartConfig: { version: '0.5.13.8' },
      document: options.headless ? undefined : {},
      jQuery: options.headless ? undefined : () => ({
        off(evt, fn) {
          if (!fn) {
            for (const key of [...listeners.keys()]) {
              if (key === evt || key.startsWith(evt + '.')) listeners.delete(key);
            }
          } else if (listeners.has(evt)) {
            listeners.set(evt, listeners.get(evt).filter(f => f !== fn));
          }
          return this;
        },
        on(evt, fn) {
          if (!listeners.has(evt)) listeners.set(evt, []);
          listeners.get(evt).push(fn);
          return this;
        },
      }),
      Story: { has: () => true, get: title => ({ title, text: '' }) },
      Engine: {
        play(title) {
          trace.push({ step: 'before-passageinit', title, location: state.variables.location, money: state.variables.money });
          if (typeof options.onBeforeInit === 'function') {
            const r = options.onBeforeInit(title, host);
            if (r === false) return false;
          }
          state.active.title = title;
          for (const k of Object.keys(state.temporary)) delete state.temporary[k];
          if (options.emitOtherFirst) {
            emit(':passageinit', { passage: { title: 'OtherPassage' } });
            trace.push({ step: 'after-other-passageinit', location: state.variables.location, money: state.variables.money });
          }
          emit(':passageinit', { passage: { title } });
          trace.push({ step: 'after-target-passageinit', title, location: state.variables.location, money: state.variables.money, tempFlag: state.temporary.liveTemp });
          return true;
        },
      },
      State: state,
      V: state.variables,
      T: state.temporary,
      setup: { CEStoryRecipeSchema: schema, CEStoryVersionPolicy: policy },
      emit,
      trace,
      listeners,
    };
    return host;
  }

  // 1) live + passage + jQuery: V.* untouched until target :passageinit fires
  const hostA = makeLiveHost({ emitOtherFirst: true });
  const runnerA = runnerMod.createRunner(hostA);
  const liveRecipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:deferred-live-passage',
    title: 'Deferred Live Passage',
    interactionForm: 'storyline',
    groupId: 'story:test',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R1',
    trigger: { kind: 'passage', passage: 'TargetScene' },
    setup: { location: 'temple', variables: { money: 999 }, temporary: { liveTemp: 42 } },
    allowCommit: false,
  };
  const resA = runnerA.launch(liveRecipe, { mode: 'live' });
  assert.equal(resA.ok, true);
  assert.equal(hostA.trace[0].location, 'home');
  assert.equal(hostA.trace[0].money, 500);
  assert.equal(hostA.trace[1].step, 'after-other-passageinit');
  assert.equal(hostA.trace[1].location, 'home');
  assert.equal(hostA.trace[1].money, 500);
  assert.equal(hostA.trace[2].step, 'after-target-passageinit');
  assert.equal(hostA.trace[2].location, 'temple');
  assert.equal(hostA.trace[2].money, 999);
  assert.equal(hostA.trace[2].tempFlag, 42);
  assert.ok(resA.writes.some(w => w.path === 'V.money' && w.value === 999));

  // Subsequent navigation to TargetScene must NOT re-apply setup (one-shot hook removed)
  hostA.V.money = 123;
  hostA.Engine.play('TargetScene');
  assert.equal(hostA.V.money, 123);

  // 2) Navigation rejected before :passageinit -> zero writes & hook cleaned up
  const hostReject = makeLiveHost({ onBeforeInit: () => false });
  const runnerReject = runnerMod.createRunner(hostReject);
  const beforeReject = sandboxMod.cloneValue(hostReject.V);
  const resReject = runnerReject.launch(liveRecipe, { mode: 'live' });
  assert.equal(resReject.ok, false);
  assert.equal(resReject.rolledBack, true);
  assert.deepEqual(hostReject.V, beforeReject);
  // Stale :passageinit manually emitted later must NOT apply writes
  hostReject.emit(':passageinit', { passage: { title: 'TargetScene' } });
  assert.deepEqual(hostReject.V, beforeReject);

  // 3) Error thrown inside :passageinit setup -> rolled back cleanly
  const hostErr = makeLiveHost();
  const runnerErr = runnerMod.createRunner(hostErr);
  const beforeErr = sandboxMod.cloneValue(hostErr.V);
  const resErr = runnerErr.launch({
    ...liveRecipe,
    setup: { location: 'temple', variables: { '__proto__.polluted': 1 } },
  }, { mode: 'live' });
  assert.equal(resErr.ok, false);
  assert.equal(resErr.rolledBack, true);
  assert.deepEqual(hostErr.V, beforeErr);

  // 4) Sandbox mode with jQuery still applies setup immediately before Engine.play
  const hostSandbox = makeLiveHost();
  const runnerSandbox = runnerMod.createRunner(hostSandbox);
  const resSandbox = runnerSandbox.launch(liveRecipe, { mode: 'sandbox' });
  assert.equal(resSandbox.ok, true);
  assert.equal(hostSandbox.trace[0].location, 'temple');
  assert.equal(hostSandbox.trace[0].money, 999);
  runnerSandbox.getSandbox().exit({ navigate: false });

  // 5) Headless live host without jQuery preserves immediate setup before Engine.play
  const hostHeadless = makeLiveHost({ headless: true });
  const runnerHeadless = runnerMod.createRunner(hostHeadless);
  const resHeadless = runnerHeadless.launch(liveRecipe, { mode: 'live' });
  assert.equal(resHeadless.ok, true);
  assert.equal(hostHeadless.trace[0].location, 'temple');
  assert.equal(hostHeadless.trace[0].money, 999);

  // 6) Redirect away from targetPassage during live/sandbox launch unconditionally cleans up one-shot :passageinit hooks
  const hostRedirect = makeLiveHost();
  hostRedirect.Engine.play = title => {
    const actual = title === 'TargetScene' ? 'RedirectedScene' : title;
    hostRedirect.State.active.title = actual;
    for (const k of Object.keys(hostRedirect.State.temporary)) delete hostRedirect.State.temporary[k];
    hostRedirect.emit(':passageinit', { passage: { title: actual } });
    return true;
  };
  const runnerRedirect = runnerMod.createRunner(hostRedirect);
  const resRedirectLive = runnerRedirect.launch(liveRecipe, { mode: 'live' });
  assert.equal(resRedirectLive.ok, true);
  assert.equal(hostRedirect.State.active.title, 'RedirectedScene');
  assert.equal(hostRedirect.V.money, 500, 'redirected live launch must not apply TargetScene setup to RedirectedScene');
  assert.equal((hostRedirect.listeners.get(':passageinit.CEStoryRecipeRunnerLiveSetup') || []).length, 0, 'live setup hook must be removed after redirect');
  assert.equal((hostRedirect.listeners.get(':passageinit.CEStoryRecipeRunnerTemp') || []).length, 0, 'temp hook must be removed after redirect');

  // Later normal visit to TargetScene must NOT trigger stale recipe setup
  hostRedirect.Engine.play('TargetScene');
  assert.equal(hostRedirect.V.money, 500);
  assert.equal(hostRedirect.V.location, 'home');
  assert.equal(hostRedirect.T.liveTemp, undefined);

  // Also verify sandbox redirect cleans up CEStoryRecipeRunnerTemp
  const resRedirectSbx = runnerRedirect.launch(liveRecipe, { mode: 'sandbox' });
  assert.equal(resRedirectSbx.ok, true);
  assert.equal((hostRedirect.listeners.get(':passageinit.CEStoryRecipeRunnerTemp') || []).length, 0, 'sandbox temp hook must be removed after redirect');
  runnerRedirect.getSandbox().exit({ navigate: false });
  hostRedirect.Engine.play('TargetScene');
  assert.equal(hostRedirect.T.liveTemp, undefined);
});

test('Slice 2 (#52): post-navigation rollback restores visible scene via Engine.show while pre-navigation failure skips navigation', () => {
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  function makeHistoryShowHost() {
    const shown = [];
    const played = [];
    const listeners = new Map();
    const history = [
      { title: 'Town', variables: { passage: 'Town', location: 'town', money: 100 } },
      { title: 'Bedroom', variables: { passage: 'Bedroom', location: 'home', money: 500 } },
    ];
    let activeIdx = 1;
    let variables = sandboxMod.cloneValue(history[activeIdx].variables);
    const temporary = {};
    const state = {
      get history() { return history; },
      get activeIndex() { return activeIdx; },
      get active() { return history[activeIdx]; },
      get passage() { return state.active?.title; },
      get variables() { return variables; },
      get temporary() { return temporary; },
      marshalForSave: () => ({ index: activeIdx, history: sandboxMod.cloneValue(history), expired: [], turns: history.length }),
      unmarshalForSave: saved => {
        history.splice(0, history.length, ...sandboxMod.cloneValue(saved.history));
        activeIdx = saved.index;
        variables = sandboxMod.cloneValue(history[activeIdx].variables);
      },
    };
    const emit = (evt, payload) => {
      for (const [k, list] of [...listeners.entries()]) {
        if (k === evt || k.startsWith(evt + '.')) {
          for (const fn of [...list]) fn(payload);
        }
      }
    };
    const host = {
      StartConfig: { version: '0.5.13.8' },
      document: {},
      jQuery: () => ({
        off(evt, fn) {
          if (!fn) {
            for (const k of [...listeners.keys()]) if (k === evt || k.startsWith(evt + '.')) listeners.delete(k);
          } else if (listeners.has(evt)) {
            listeners.set(evt, listeners.get(evt).filter(f => f !== fn));
          }
          return this;
        },
        on(evt, fn) {
          if (!listeners.has(evt)) listeners.set(evt, []);
          listeners.get(evt).push(fn);
          return this;
        },
      }),
      Story: { has: () => true, get: title => ({ title, text: '' }) },
      Engine: {
        play(title) {
          played.push(title);
          if (title === 'RejectPreNav') return false;
          history.splice(activeIdx + 1);
          variables.passage = title;
          history.push({ title, variables: sandboxMod.cloneValue(variables) });
          activeIdx = history.length - 1;
          for (const k of Object.keys(temporary)) delete temporary[k];
          emit(':passageinit', { passage: { title } });
          return true;
        },
        show() {
          shown.push(state.active?.title || null);
          return true;
        },
      },
      State: state,
      get V() { return state.variables; },
      get T() { return state.temporary; },
      setup: { CEStoryRecipeSchema: schema, CEStoryVersionPolicy: policy },
      shown,
      played,
    };
    return host;
  }

  for (const mode of ['sandbox', 'live']) {
    const host = makeHistoryShowHost();
    const runner = runnerMod.createRunner(host);
    const recipe = {
      schemaVersion: 2,
      eventId: `dol-0.5.13.8:test:post-nav-rollback-${mode}`,
      title: 'Post Nav Rollback',
      interactionForm: 'storyline',
      groupId: 'story:test',
      tags: [],
      playabilityTier: 'L1',
      defaultMode: mode,
      riskLevel: 'R1',
      trigger: { kind: 'passage', passage: 'BrokenScene' },
      setup: { location: 'alley', variables: { money: 999 } },
      allowCommit: false,
    };

    const failVerify = runner.launch(recipe, { mode, verify: () => false });
    assert.equal(failVerify.ok, false, mode);
    assert.equal(failVerify.rolledBack, true, mode);
    assert.equal(host.State.active.title, 'Bedroom', mode);
    assert.equal(host.V.money, 500, mode);
    assert.equal(host.V.location, 'home', mode);
    assert.deepEqual(host.shown, ['Bedroom'], `${mode} post-nav verify failure must restore visible scene via Engine.show`);

    // Pre-navigation rejection must NOT call Engine.show
    host.shown.length = 0;
    const preNavFail = runner.launch({ ...recipe, trigger: { kind: 'passage', passage: 'RejectPreNav' } }, { mode });
    assert.equal(preNavFail.ok, false, mode);
    assert.deepEqual(host.shown, [], `${mode} pre-nav failure should not navigate`);
  }
});

test('Slice 5: CEStoryEventsTab maps pool-pin-target-absent, fixes glossary drift, displays pinId, planned writes, L2 verification badges, confirmRisk write summary, and inline launch failure diagnostics', () => {
  const tab = require('../scripts/CE_StoryEventsTab.js');
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  class FakeElement {
    constructor(tagName) {
      this.tagName = tagName.toUpperCase();
      this.id = '';
      this.className = '';
      this.textContent = '';
      this.type = '';
      this.value = '';
      this.placeholder = '';
      this.selected = false;
      this.disabled = false;
      this.open = false;
      this.onclick = null;
      this.onchange = null;
      this.oninput = null;
      this.attributes = {};
      this.children = [];
      this.parentNode = null;
    }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null; }
    appendChild(child) {
      if (!child) return child;
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx !== -1) { this.children.splice(idx, 1); child.parentNode = null; }
      return child;
    }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    set innerHTML(value) {
      assert.equal(value, '');
      for (const child of this.children) child.parentNode = null;
      this.children = [];
    }
  }
  const findAll = (node, pred) => {
    if (!node) return [];
    const out = pred(node) ? [node] : [];
    for (const c of node.children || []) out.push(...findAll(c, pred));
    return out;
  };
  const hasClass = (node, cls) => String(node?.className || '').split(/\s+/).includes(cls);
  const collectText = node => findAll(node, () => true).map(n => n.textContent).filter(Boolean).join('\n');

  // 1) Diagnostic labels & glossary fix
  assert.ok(tab.DIAGNOSTIC_LABELS['pool-pin-target-absent']);
  assert.ok(tab.DIAGNOSTIC_LABELS['pool-pin-miss']);
  assert.equal(tab.DIAGNOSTIC_LABELS['invalid-target-weekdays'], '启动配方的目标星期无效。');
  assert.match(
    tab.diagnosticText({ code: 'pool-pin-target-absent', pinId: 'whitneyBet', availablePoolIds: ['trash', 'wait'] }),
    /池内点播未命中目标事件/,
  );

  // 2) Setup realistic SugarCube host with one pool-pin (that fails), one L2 simulated-host, one L2 browser-smoke + R2 live confirm
  const body = new FakeElement('body');
  const container = new FakeElement('div');
  container.id = 'CE_settingsDiv';
  body.appendChild(container);
  const doc = {
    body,
    createElement: tag => new FakeElement(tag),
    getElementById: id => findAll(body, n => n.id === id)[0] || null,
  };

  const listeners = new Map();
  const state = {
    active: { title: 'Bedroom' },
    get passage() { return state.active.title; },
    variables: {
      passage: 'Bedroom',
      location: 'home',
      money: 100,
      CE_storyEventsUI: tab.normalizeUiState({
        interactionForm: 'all',
        expandedForms: ['named-npc', 'occupation-activity'],
        expandedGroups: ['npc:whitney', 'occupation:fishing'],
      }),
    },
    temporary: {},
  };
  const emit = (evt, payload) => {
    for (const [key, list] of [...listeners.entries()]) {
      if (key === evt || key.startsWith(evt + '.')) {
        for (const fn of [...list]) fn(payload);
      }
    }
  };
  const macros = new Map([
    ['cleareventpool', { handler() { state.temporary.eventpool = []; } }],
    ['addinlineevent', { handler(name, weight, content) { state.temporary.eventpool.push({ name, weight, content }); } }],
    ['runeventpool', {
      handler() {
        const pool = state.temporary.eventpool || [];
        const pick = state.variables.eventPoolOverride ? pool.find(e => e.name === state.variables.eventPoolOverride) : pool[0];
        delete state.variables.eventPoolOverride;
        if (!pick) throw new Error('empty');
      },
    }],
    ['fishingPierPool', {
      handler() {
        macros.get('cleareventpool').handler();
        macros.get('addinlineevent').handler('trash', 1, 'trash');
        macros.get('runeventpool').handler();
      },
    }],
  ]);
  const confirmPrompts = [];
  let confirmAnswer = false;
  const host = {
    StartConfig: { version: '0.5.13.8' },
    document: doc,
    jQuery: () => ({
      off(evt, fn) {
        if (!fn) {
          for (const k of [...listeners.keys()]) if (k === evt || k.startsWith(evt + '.')) listeners.delete(k);
        } else if (listeners.has(evt)) {
          listeners.set(evt, listeners.get(evt).filter(f => f !== fn));
        }
        return this;
      },
      on(evt, fn) {
        if (!listeners.has(evt)) listeners.set(evt, []);
        listeners.get(evt).push(fn);
        return this;
      },
    }),
    Story: {
      has: title => ['Bedroom', 'Fishing Pier Wait Loop', 'Fishing Pier Wait', 'Bait Shop'].includes(title),
      get: title => (title === 'Fishing Pier Wait Loop' ? { title, text: '<<fishingPierPool>>' } : { title, text: '' }),
    },
    Engine: {
      play(title) {
        state.active.title = title;
        for (const k of Object.keys(state.temporary)) delete state.temporary[k];
        emit(':passageinit', { passage: { title } });
        return true;
      },
    },
    Macro: { has: name => macros.has(name), get: name => macros.get(name) || null },
    Wikifier: function Wikifier(_out, text) {
      if (text === '<<fishingPierPool>>') macros.get('fishingPierPool').handler();
    },
    State: state,
    V: state.variables,
    T: state.temporary,
    confirm: msg => {
      confirmPrompts.push(msg);
      return confirmAnswer;
    },
    setup: {
      CEStoryVersionPolicy: policy,
      CEStoryRecipeSchema: schema,
      CEStoryCatalog: {
        EVENTS: [
          {
            schemaVersion: 2,
            eventId: 'dol-0.5.13.8:pool:pier:whitney-bet',
            title: 'Whitney Pier Bet',
            titleZhCN: 'Whitney 码头打赌',
            interactionForm: 'named-npc',
            groupId: 'npc:whitney',
            groupTitleZhCN: 'Whitney',
            tags: ['fishing'],
            playabilityTier: 'L2',
            defaultMode: 'sandbox',
            riskLevel: 'R1',
            gameVersion: '0.5.13.8',
            trigger: { kind: 'pool-pin', poolPassage: 'Fishing Pier Wait Loop', pinId: 'whitneyBet' },
            setup: { location: 'pier', variables: { money: 888 } },
          },
          {
            schemaVersion: 2,
            eventId: 'dol-0.5.13.8:passage:bait-shop-smoke',
            title: 'Bait Shop',
            titleZhCN: '渔具店实机验证',
            interactionForm: 'occupation-activity',
            groupId: 'occupation:fishing',
            groupTitleZhCN: '钓鱼系统',
            tags: ['fishing'],
            playabilityTier: 'L2',
            verificationMode: 'browser-smoke',
            defaultMode: 'live',
            riskLevel: 'R2',
            gameVersion: '0.5.13.8',
            trigger: { kind: 'passage', passage: 'Bait Shop' },
            setup: { location: 'baitshop', variables: { money: 777 } },
          },
        ],
      },
    },
  };
  host.SugarCube = { Story: host.Story, Engine: host.Engine, State: state, Macro: host.Macro, Wikifier: host.Wikifier };
  const sandbox = sandboxMod.createSandbox(host);
  host.setup.CEStorySandbox = sandbox;
  host.setup.CEStoryRecipeRunner = runnerMod.createRunner(host, { sandbox });

  const facade = tab.createBrowserFacade(host);
  assert.equal(facade.render(container), true);

  const whitneyCard = findAll(container, n => hasClass(n, 'CE-story-event') && n.getAttribute('data-event-id') === 'dol-0.5.13.8:pool:pier:whitney-bet')[0];
  const baitCard = findAll(container, n => hasClass(n, 'CE-story-event') && n.getAttribute('data-event-id') === 'dol-0.5.13.8:passage:bait-shop-smoke')[0];
  assert.ok(whitneyCard && baitCard);

  const whitneyText = collectText(whitneyCard);
  const baitText = collectText(baitCard);

  // pool-pin displays pinId cleanly without undefined
  assert.match(whitneyText, /池内点播：Fishing Pier Wait Loop -> whitneyBet/);
  assert.equal(whitneyText.includes('undefined'), false);
  // L2 verification mode badges
  assert.match(whitneyText, /模拟宿主多步测试/);
  assert.match(baitText, /实机浏览器冒烟/);
  // Planned writes displayed on inspected card
  assert.match(whitneyText, /V\.location -> "pier"/);
  assert.match(whitneyText, /V\.money -> 888/);

  // Clicking pool-pin launch when target is absent surfaces visible failure diagnostic in UI
  const whitneyLaunchBtn = findAll(whitneyCard, n => hasClass(n, 'CE-story-launch'))[0];
  const failRes = whitneyLaunchBtn.onclick();
  assert.equal(failRes.ok, false);
  assert.equal(failRes.detailReason, 'pool-pin-target-absent');

  const renderedAfterFail = collectText(container);
  assert.match(renderedAfterFail, /池内点播未命中目标事件/);
  assert.match(renderedAfterFail, /whitneyBet/);
  const cardFailureEl = findAll(container, n => hasClass(n, 'CE-story-launch-error'));
  assert.ok(cardFailureEl.length >= 1);

  // Live R2 facade confirmRisk includes concise planned write summary, and successful click clears failure notice
  const baitCardAfter = findAll(container, n => hasClass(n, 'CE-story-event') && n.getAttribute('data-event-id') === 'dol-0.5.13.8:passage:bait-shop-smoke')[0];
  const baitLaunchBtn = findAll(baitCardAfter, n => hasClass(n, 'CE-story-launch'))[0];
  confirmAnswer = false;
  const declinedBait = baitLaunchBtn.onclick();
  assert.equal(declinedBait.ok, false);
  assert.equal(declinedBait.reason, 'confirmation-required');
  assert.match(confirmPrompts[0], /V\.location/);
  assert.match(confirmPrompts[0], /V\.money/);

  confirmAnswer = true;
  const baitCardAfterConfirmDecline = findAll(container, n => hasClass(n, 'CE-story-event') && n.getAttribute('data-event-id') === 'dol-0.5.13.8:passage:bait-shop-smoke')[0];
  const acceptedBait = findAll(baitCardAfterConfirmDecline, n => hasClass(n, 'CE-story-launch'))[0].onclick();
  assert.equal(acceptedBait.ok, true);
  assert.equal(findAll(container, n => hasClass(n, 'CE-story-launch-error')).length, 0);
});
