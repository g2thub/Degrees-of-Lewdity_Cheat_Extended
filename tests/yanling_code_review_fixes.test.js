'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { createFakeHost, createStorage } = require('./helpers/fake_host');

const ROOT = path.resolve(__dirname, '..');

function loadModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  delete require.cache[fullPath];
  return require(fullPath);
}

function createStrictDom() {
  class StrictEl {
    constructor(tagName) {
      this.tagName = String(tagName || 'div').toUpperCase();
      this.id = '';
      this.className = '';
      this.type = '';
      this.placeholder = '';
      this.value = '';
      this.checked = false;
      this.disabled = false;
      this.title = '';
      this.style = {};
      this.children = [];
      this.parentNode = null;
      this.attributes = new Map();
      this._listeners = new Map();
      this._text = '';
      this.onclick = null;
      this.oninput = null;
      this.onchange = null;
    }

    get firstChild() {
      return this.children.length > 0 ? this.children[0] : null;
    }

    get textContent() {
      if (this.children.length === 0) return this._text;
      return this._text + this.children.map(c => c.textContent).join('');
    }

    set textContent(val) {
      for (const c of this.children) c.parentNode = null;
      this.children = [];
      this._text = val === null || val === undefined ? '' : String(val);
    }

    set innerHTML(val) {
      if (val !== '' && val !== null && val !== undefined) {
        throw new Error(`XSS violation: non-empty innerHTML assignment forbidden: ${String(val)}`);
      }
      for (const c of this.children) c.parentNode = null;
      this.children = [];
      this._text = '';
    }

    setAttribute(k, v) {
      const key = String(k);
      const strVal = String(v);
      this.attributes.set(key, strVal);
      if (key === 'id') this.id = strVal;
      if (key === 'class') this.className = strVal;
    }

    getAttribute(k) {
      const key = String(k);
      if (key === 'id' && this.id) return this.id;
      if (key === 'class' && this.className) return this.className;
      return this.attributes.has(key) ? this.attributes.get(key) : null;
    }

    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.children.push(child);
      return child;
    }

    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx !== -1) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }

    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, []);
      this._listeners.get(type).push(fn);
    }

    dispatchEvent(ev) {
      const event = Object.assign({ target: this, currentTarget: this, preventDefault() {} }, ev);
      const list = this._listeners.get(event.type) || [];
      for (const fn of list.slice()) fn(event);
      const prop = this[`on${event.type}`];
      if (typeof prop === 'function') prop(event);
    }

    click() {
      if (this.disabled) return;
      this.dispatchEvent({ type: 'click' });
    }

    setInput(val) {
      this.value = String(val);
      this.dispatchEvent({ type: 'input' });
    }

    setChange(val) {
      this.value = String(val);
      this.dispatchEvent({ type: 'change' });
    }

    setChecked(flag) {
      this.checked = Boolean(flag);
      this.dispatchEvent({ type: 'change' });
    }

    matches(selector) {
      const sel = String(selector || '').trim();
      const parts = sel.match(/^(?:[a-zA-Z0-9_-]+)?(?:#[a-zA-Z0-9_-]+|\.[a-zA-Z0-9_-]+|\[[^\]]+\])*$/);
      if (!parts) return false;
      const withoutAttrs = sel.replace(/\[[^\]]+\]/g, '');
      const tagMatch = withoutAttrs.match(/^([a-zA-Z0-9_-]+)/);
      if (tagMatch && this.tagName !== tagMatch[1].toUpperCase()) return false;
      const idMatch = withoutAttrs.match(/#([a-zA-Z0-9_-]+)/);
      if (idMatch && this.id !== idMatch[1]) return false;
      const clsMatches = [...withoutAttrs.matchAll(/\.([a-zA-Z0-9_-]+)/g)];
      const classSet = new Set(String(this.className || '').split(/\s+/).filter(Boolean));
      for (const m of clsMatches) {
        if (!classSet.has(m[1])) return false;
      }
      const attrMatches = [...sel.matchAll(/\[([^\]=]+)(?:="([^"]*)")?\]/g)];
      for (const m of attrMatches) {
        const attrVal = this.getAttribute(m[1]);
        if (m[2] !== undefined) {
          if (attrVal !== m[2]) return false;
        } else if (attrVal === null) {
          return false;
        }
      }
      return true;
    }

    querySelectorAll(selector) {
      const chain = String(selector || '').trim().split(/\s+/).filter(Boolean);
      if (chain.length === 0) return [];
      const findMatching = (roots, singleSel) => {
        const found = [];
        const seen = new Set();
        const walk = node => {
          for (const child of node.children) {
            if (child.matches(singleSel) && !seen.has(child)) {
              seen.add(child);
              found.push(child);
            }
            walk(child);
          }
        };
        for (const r of roots) walk(r);
        return found;
      };
      let current = [this];
      for (const part of chain) {
        current = findMatching(current, part);
      }
      return current;
    }

    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    }
  }

  const body = new StrictEl('body');
  return {
    StrictEl,
    document: {
      body,
      createElement: tag => new StrictEl(tag),
      getElementById: id => body.querySelector(`#${id}`),
      querySelector: sel => body.querySelector(sel),
      querySelectorAll: sel => body.querySelectorAll(sel),
    },
  };
}

test('Slice 1 (ADR-0002 / DEVELOPMENT_SPEC): live trigger_event_entry & play_scene_passage enforce risk & chastity confirmation without bypass, propagate inline UI confirm, and allow sandbox/confirmed execution', () => {
  const { document: doc } = createStrictDom();
  const storage = createStorage();
  let nativeConfirmCalls = 0;
  let overlayClosedCalls = 0;

  const r2LiveEvent = {
    schemaVersion: 2,
    eventId: 'test:live-r2-event',
    title: 'High Risk Live Event',
    titleZhCN: '高风险就地事件',
    interactionForm: 'storyline',
    groupId: 'test:r2',
    tags: [],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R2',
    gameVersion: '0.5.13.8',
    allowCommit: true,
    trigger: { kind: 'passage', passage: 'High Risk Scene' },
    setup: { variables: { money: 9999 } },
  };

  const chastityLiveEvent = {
    schemaVersion: 2,
    eventId: 'test:live-chastity-event',
    title: 'Chastity Belt Live Scene',
    titleZhCN: '贞操带就地专属场景',
    interactionForm: 'storyline',
    groupId: 'test:chastity',
    tags: ['chastity'],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    allowCommit: true,
    trigger: { kind: 'passage', passage: 'Chastity Scene' },
    setup: { chastity: { required: true, variant: 'gold chastity belt' } },
  };

  const host = createFakeHost({
    document: doc,
    localStorage: storage,
    V: {
      passage: 'Bedroom',
      pain: 80,
      money: 500,
      combat: 0,
      worn: {
        genitals: { index: 0, name: 'naked', variable: 'naked', type: ['naked'] },
      },
      wardrobe: { genitals: [] },
      player: { vaginaExist: true, penisExist: false },
    },
    passages: ['Bedroom', 'High Risk Scene', 'Chastity Scene', 'Lake Ruin Box'],
    globals: {
      StartConfig: { version: '0.5.13.8' },
      confirm() {
        nativeConfirmCalls += 1;
        return true;
      },
      closeOverlay() {
        overlayClosedCalls += 1;
      },
    },
  });

  const origPlay = host.context.Engine.play;
  host.context.Engine.play = title => {
    origPlay(title);
    host.trigger(':passageinit');
  };

  // Load real Story Event Launcher runtime stack + real Yanling runtime & UI
  for (const rel of [
    'scripts/CE_StoryVersionPolicy.js',
    'scripts/CE_StoryRecipeSchema.js',
    'scripts/CE_StorySandbox.js',
    'scripts/CE_StoryChastityOverride.js',
    'scripts/CE_StoryRecipeRunner.js',
    'scripts/CE_YanlingSchema.js',
    'scripts/CE_YanlingRegistry.js',
    'scripts/CE_YanlingRuntime.js',
    'scripts/CE_YanlingStore.js',
    'scripts/CE_YanlingPresets.js',
    'scripts/CE_YanlingUI.js',
  ]) {
    host.runScript(rel);
  }

  host.setup.CEStoryCatalog = { EVENTS: [r2LiveEvent, chastityLiveEvent] };

  const runtime = host.setup.CEYanlingRuntime;
  const store = host.setup.CEYanlingStore;
  const UI = host.setup.CEYanlingUI;

  // 1a. Live R2 event via multi-step action WITHOUT confirmed -> returns needsConfirmation (live_risk), rolls back instant pre-step, never navigates or closes overlay or calls native confirm
  const r2Action = store.create({
    name: '高风险实档联动',
    kind: 'action',
    steps: [
      { blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } },
      { blockId: 'trigger_event_entry', params: { eventId: r2LiveEvent.eventId, mode: 'live' } },
    ],
  }).item;

  const r2Blocked = runtime.executeAction(r2Action, { host: host.context });
  assert.equal(r2Blocked.ok, false, 'unconfirmed live R2 event must NOT bypass risk confirmation');
  assert.equal(r2Blocked.needsConfirmation, true);
  assert.equal(r2Blocked.confirmReason, 'live_risk');
  assert.ok(typeof r2Blocked.confirmMessage === 'string' && r2Blocked.confirmMessage.length > 0);
  assert.equal(host.V.passage, 'Bedroom', 'must NOT navigate before confirmation');
  assert.equal(host.V.pain, 80, 'instant pre-step must be rolled back before confirmation');
  assert.equal(nativeConfirmCalls, 0, 'must never invoke native window.confirm');
  assert.equal(overlayClosedCalls, 0, 'must NOT close overlay when confirmation is needed');

  // 1b. Confirming via UI inline banner executes cleanly with confirmed: true
  const panelRoot = doc.createElement('div');
  panelRoot.id = 'CE-yanling-panel-root';
  doc.body.appendChild(panelRoot);
  UI.renderMainPanel(panelRoot, host.context);

  const r2Card = panelRoot.querySelector(`.CE-yanling-card[data-yanling-id="${r2Action.id}"]`);
  assert.ok(r2Card);
  r2Card.querySelector('button[data-action="execute"]').click();

  const banner = panelRoot.querySelector('[data-role="scene-jump-confirm"]');
  assert.ok(banner, 'UI must display inline confirmation banner for live_risk');
  assert.equal(banner.getAttribute('data-confirm-reason'), 'live_risk');
  assert.equal(host.V.passage, 'Bedroom');
  assert.equal(nativeConfirmCalls, 0);

  banner.querySelector('button[data-action="confirm-scene-jump"]').click();
  assert.equal(host.V.passage, 'High Risk Scene', 'clicking inline confirm must re-run with confirmed: true and launch');
  assert.equal(host.V.pain, 0);
  assert.equal(overlayClosedCalls, 1);

  // 2a. Live chastity event WITHOUT equipped chastity & WITHOUT confirmed -> returns needsConfirmation (live_chastity), zero chastity equipped
  host.V.passage = 'Bedroom';
  host.V.pain = 60;
  overlayClosedCalls = 0;

  const chastityAction = store.create({
    name: '贞操带实档联动',
    kind: 'action',
    steps: [
      { blockId: 'trigger_event_entry', params: { eventId: chastityLiveEvent.eventId, mode: 'live' } },
    ],
  }).item;

  const chBlocked = runtime.executeAction(chastityAction, { host: host.context });
  assert.equal(chBlocked.ok, false, 'unconfirmed live chastity event must NOT silently equip chastity');
  assert.equal(chBlocked.needsConfirmation, true);
  assert.equal(chBlocked.confirmReason, 'live_chastity');
  assert.ok(chBlocked.confirmMessage.includes('贞操'));
  assert.equal(host.V.worn.genitals.name, 'naked', 'must NOT equip chastity before confirmation');
  assert.equal(host.V.passage, 'Bedroom');
  assert.equal(nativeConfirmCalls, 0);

  // 2b. Re-running with confirmed: true equips chastity and launches cleanly
  const chConfirmed = runtime.executeAction(chastityAction, { host: host.context, confirmed: true });
  assert.equal(chConfirmed.ok, true, chConfirmed.error);
  assert.equal(host.V.passage, 'Chastity Scene');
  assert.equal(host.V.worn.genitals.name, 'gold chastity belt');

  // 3. Sandbox mode bypasses live confirmation prompts cleanly
  host.V.passage = 'Bedroom';
  host.V.worn.genitals = { index: 0, name: 'naked', variable: 'naked', type: ['naked'] };
  const sandboxAction = {
    name: '沙盒高风险联动',
    kind: 'action',
    steps: [
      { blockId: 'trigger_event_entry', params: { eventId: r2LiveEvent.eventId, mode: 'sandbox' } },
    ],
  };
  const sandboxRes = runtime.executeAction(sandboxAction, { host: host.context });
  assert.equal(sandboxRes.ok, true, sandboxRes.error);
  assert.equal(host.V.passage, 'High Risk Scene');
  host.setup.CEStorySandbox.exit({ navigate: false });
  host.V.passage = 'Bedroom';

  // 4. play_scene_passage poolPin via CEStoryRecipeRunner also respects execOpts.confirmed (passes () => false when unconfirmed, () => true when confirmed)
  const poolRunnerCalls = [];
  host.setup.CEStoryRecipeRunner = {
    launch(recipe, opts) {
      poolRunnerCalls.push({ recipe, opts });
      if (opts.confirmChastityEquip?.({ title: recipe.titleZhCN, itemName: 'gold chastity belt' }) !== true) {
        return { ok: false, reason: 'chastity-confirmation-required' };
      }
      return { ok: true, targetPassage: recipe.trigger.poolPassage };
    },
  };
  const poolAction = {
    name: '池内点播贞操确认',
    kind: 'action',
    steps: [
      {
        blockId: 'play_scene_passage',
        params: {
          passage: 'Lake Ruin Box',
          label: '湖底遗迹金贞操带',
          poolPin: { targetId: 'gold chastity belt', passage: 'Lake Ruin Box' },
        },
      },
    ],
  };
  const poolBlocked = runtime.executeAction(poolAction, { host: host.context });
  assert.equal(poolBlocked.ok, false);
  assert.equal(poolBlocked.needsConfirmation, true);
  assert.equal(poolBlocked.confirmReason, 'live_chastity');
  assert.equal(poolRunnerCalls[0].opts.confirmRisk(), false);
  assert.equal(poolRunnerCalls[0].opts.confirmChastityEquip(), false);

  const poolConfirmed = runtime.executeAction(poolAction, { host: host.context, confirmed: true });
  assert.equal(poolConfirmed.ok, true, poolConfirmed.error);
  assert.equal(poolRunnerCalls[1].opts.confirmRisk(), true);
  assert.equal(poolRunnerCalls[1].opts.confirmChastityEquip(), true);

  // 5. Fallback CEStoryEvents.launch path also honors confirmRisk / confirmChastityEquip (never bypasses or calls native confirm)
  const facadeHost = createFakeHost({
    V: { passage: 'Bedroom', combat: 0 },
    passages: ['Bedroom', 'High Risk Scene'],
    globals: {
      StartConfig: { version: '0.5.13.8' },
      confirm() {
        nativeConfirmCalls += 1;
        return true;
      },
    },
  });
  for (const rel of [
    'scripts/CE_StoryVersionPolicy.js',
    'scripts/CE_StoryRecipeSchema.js',
    'scripts/CE_StorySandbox.js',
    'scripts/CE_StoryChastityOverride.js',
    'scripts/CE_StoryRecipeRunner.js',
    'scripts/CE_StoryEventsTab.js',
    'scripts/CE_YanlingSchema.js',
    'scripts/CE_YanlingRegistry.js',
    'scripts/CE_YanlingRuntime.js',
  ]) {
    facadeHost.runScript(rel);
  }
  facadeHost.setup.CEStoryCatalog = { EVENTS: [r2LiveEvent] };
  // Remove direct CEStoryRecipeRunner ref on setup ONLY after CEStoryEvents facade captured it?
  // Actually test CEStoryEvents.launch directly by making entryDef unresolvable via runner (delete CEStoryRecipeRunner and use facade with its own runner ref)
  const realFacade = facadeHost.setup.CEStoryEvents;
  const savedRunner = facadeHost.setup.CEStoryRecipeRunner;
  facadeHost.setup.CEStoryRecipeRunner = null;
  facadeHost.setup.CEStoryEvents = {
    launch(eventId, opts) {
      // Restore runner temporarily for facade's internal lookup
      facadeHost.setup.CEStoryRecipeRunner = savedRunner;
      try {
        return realFacade.launch(eventId, opts);
      } finally {
        facadeHost.setup.CEStoryRecipeRunner = null;
      }
    },
  };
  const facadeBlocked = facadeHost.setup.CEYanlingRuntime.executeAction(
    {
      name: 'Facade 高风险实档',
      kind: 'action',
      steps: [{ blockId: 'trigger_event_entry', params: { eventId: r2LiveEvent.eventId, mode: 'live' } }],
    },
    { host: facadeHost.context },
  );
  assert.equal(facadeBlocked.ok, false);
  assert.equal(facadeBlocked.needsConfirmation, true);
  assert.equal(facadeBlocked.confirmReason, 'live_risk');
  assert.equal(nativeConfirmCalls, 0);

  const facadeOk = facadeHost.setup.CEYanlingRuntime.executeAction(
    {
      name: 'Facade 高风险实档',
      kind: 'action',
      steps: [{ blockId: 'trigger_event_entry', params: { eventId: r2LiveEvent.eventId, mode: 'live' } }],
    },
    { host: facadeHost.context, confirmed: true },
  );
  assert.equal(facadeOk.ok, true, facadeOk.error);
  assert.equal(facadeHost.V.passage, 'High Risk Scene');
});

test('Slice 2 (ADR-0001 Fail-Closed Pool Pin): play_scene_passage aborts cleanly with zero mutation when poolPin runtime is absent, and succeeds when CEStoryPoolPin is mounted', () => {
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const playBlock = Registry.getActionBlock('play_scene_passage');
  assert.ok(playBlock);

  const played = [];
  const V = { passage: 'Lake Shore', location: 'lake', eventPoolOverride: undefined, customFlag: 0 };
  const host = {
    V,
    setup: {},
    SugarCube: {
      State: { variables: V, passage: 'Lake Shore' },
      Story: { has: name => name === 'Lake Ruin Box' || name === 'Lake Shore' },
      Engine: {
        play(title) {
          played.push(title);
          V.passage = title;
        },
      },
    },
  };

  // 1. Neither CEStoryPoolPin nor CEStoryRecipeRunner present -> MUST abort fail-closed!
  const aborted = playBlock.execute(
    {
      blockId: 'play_scene_passage',
      params: {
        passage: 'Lake Ruin Box',
        label: '湖底遗迹金贞操带',
        preSetup: {
          location: { location: 'lake_ruin', outside: 0 },
          eventPoolOverride: 'gold chastity belt',
          vars: { 'V.customFlag': 99 },
        },
        poolPin: { targetId: 'gold chastity belt', passage: 'Lake Ruin Box' },
      },
    },
    host,
  );
  assert.equal(aborted.ok, false, 'poolPin without CEStoryPoolPin/CEStoryRecipeRunner MUST abort fail-closed');
  assert.match(aborted.error, /CEStoryPoolPin|CEStoryRecipeRunner|池内点播运行时未就绪/);
  assert.equal(V.eventPoolOverride, undefined, 'must NOT set V.eventPoolOverride on fail-closed abort');
  assert.equal(V.location, 'lake', 'must NOT mutate preSetup location on fail-closed abort');
  assert.equal(V.customFlag, 0, 'must NOT mutate preSetup vars on fail-closed abort');
  assert.equal(played.length, 0, 'must NOT call Engine.play on fail-closed abort');

  // 2. When CEStoryPoolPin IS present -> succeeds cleanly and delegates to CEStoryPoolPin
  const pinCalls = [];
  host.setup.CEStoryPoolPin = {
    createHandler() {
      return {
        execute({ recipe }) {
          pinCalls.push(recipe);
          V.passage = recipe.trigger.poolPassage;
          return { ok: true, targetPassage: recipe.trigger.poolPassage };
        },
      };
    },
  };
  const pinnedOk = playBlock.execute(
    {
      blockId: 'play_scene_passage',
      params: {
        passage: 'Lake Ruin Box',
        label: '湖底遗迹金贞操带',
        preSetup: {
          location: { location: 'lake_ruin', outside: 0 },
          vars: { 'V.customFlag': 99 },
        },
        poolPin: { targetId: 'gold chastity belt', passage: 'Lake Ruin Box' },
      },
    },
    host,
  );
  assert.equal(pinnedOk.ok, true, pinnedOk.error);
  assert.equal(pinCalls.length, 1);
  assert.equal(pinCalls[0].trigger.kind, 'pool-pin');
  assert.equal(pinCalls[0].trigger.pinId, 'gold chastity belt');
  assert.equal(V.location, 'lake_ruin');
  assert.equal(V.customFlag, 99);
  assert.equal(V.passage, 'Lake Ruin Box');
});

test('Slice 3 (Starter presets & E2E default coverage): all 6 starter presets validate, execute/enable, pin, and clone cleanly; starter_d07 uses rent_time; starter_d05 sets full DoL 0.5.13.8 preconditions; e2e runner defaults includeStarters=true with --no-starters/--exclude-starters', async () => {
  const { pathToFileURL } = require('node:url');
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const RuntimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const StoreMod = loadModule('scripts/CE_YanlingStore.js');
  const Presets = loadModule('scripts/CE_YanlingPresets.js');
  Presets.resetToStarters();

  const starters = Presets.getAll();
  assert.equal(starters.length, 6, 'expected 6 canonical starter presets');

  // 1. starter_d07_watcher_bailey_rent must reference registered metric "rent_time"
  const rentWatcher = Presets.getById('starter_d07_watcher_bailey_rent');
  assert.ok(rentWatcher);
  assert.equal(rentWatcher.metric.metricId, 'rent_time');
  assert.ok(Registry.getMetric('rent_time'), 'rent_time must be registered in CEYanlingRegistry');

  // 2. Validate, execute/enable, pin, and clone ALL 6 starter presets on a Day-1 style fake host
  const pinnedCalls = [];
  const host = createFakeHost({
    localStorage: createStorage(),
    V: {
      passage: 'Bedroom',
      location: 'home',
      outside: 1,
      inwater: 0,
      pain: 90,
      stress: 2000,
      stressmax: 10000,
      trauma: 100,
      traumamax: 5000,
      tiredness: 500,
      arousal: 1000,
      arousalmax: 10000,
      oxygen: 300,
      oxygenmax: 1200,
      upperwet: 150,
      lowerwet: 120,
      underlowerwet: 80,
      underupperwet: 80,
      upperwetstage: 2,
      lowerwetstage: 2,
      underlowerwetstage: 1,
      underupperwetstage: 1,
      rentTime: 3,
      timeStamp: Math.floor(Date.UTC(2022, 8, 4, 10, 0, 0) / 1000),
      combat: 0,
      worn: {
        upper: { variable: 'hoodie', name: 'hoodie', integrity: 50, integrity_max: 150 },
      },
    },
    passages: ['Bedroom', 'Lake Ruin Box'],
    setup: {
      CEYanlingSchema: Schema,
      CEYanlingRegistry: Registry,
      CEStoryPoolPin: {
        createHandler() {
          return {
            execute({ recipe }) {
              pinnedCalls.push(recipe);
              host.V.passage = recipe.trigger.poolPassage;
              return { ok: true, targetPassage: recipe.trigger.poolPassage };
            },
          };
        },
      },
    },
    globals: { Weather: { bloodMoon: false } },
  });

  const store = StoreMod.createStore({ host: host.context, storage: createStorage(), schema: Schema, registry: Registry });
  const runtime = RuntimeMod.createRuntime({ host: host.context, schema: Schema, registry: Registry, store });

  for (const starter of starters) {
    const payload = Presets.toYanlingPayload(starter);
    const val = Schema.validateYanling(payload, Registry);
    assert.equal(val.ok, true, `starter ${starter.id} failed validation: ${val.errors.join('; ')}`);

    if (starter.kind === 'watcher') {
      const read = Registry.readMetric(starter.metric, host.context);
      assert.equal(read.ok, true, `starter watcher ${starter.id} failed readMetric: ${read.error}`);
      assert.equal(read.missing, false, `starter watcher ${starter.id} unexpectedly missing`);
    }

    const execRes = Presets.executeOrEnablePreset(starter.id, { host: host.context, store, runtime, confirmed: true });
    assert.equal(execRes.ok, true, `starter ${starter.id} failed executeOrEnablePreset: ${execRes.error}`);

    const pinRes = Presets.pinPresetToSidebar(starter.id, { host: host.context, store });
    assert.equal(pinRes.ok, true, `starter ${starter.id} failed pinPresetToSidebar: ${pinRes.error}`);

    const cloneRes = Presets.cloneToCustomYanling(starter.id, { host: host.context, store });
    assert.equal(cloneRes.ok, true, `starter ${starter.id} failed cloneToCustomYanling: ${cloneRes.error}`);
  }

  // 3. Verify starter_d05_lake_ruin_gold_chastity_box sets all verified DoL 0.5.13.8 preconditions
  assert.equal(host.V.oxygen, 1200);
  assert.equal(host.V.skulduggerydifficulty, 0);
  assert.equal(host.V.temple_burden, 0);
  assert.equal(host.V.underwater, 1);
  assert.equal(host.V.underwatercheck, 1);
  assert.equal(host.V.lakeRuin?.goldChastityAttempts, 198);
  assert.equal(host.V.location, 'lake_ruin');
  assert.equal(host.V.outside, 0);
  assert.equal(host.V.inwater, 1);
  assert.equal(pinnedCalls.length, 1);
  assert.equal(pinnedCalls[0].trigger.pinId, 'gold chastity belt');

  // 4. Verify e2e_yanling_presets_all.mjs defaults includeStarters=true (all 784 presets) and supports --no-starters / --exclude-starters
  const runnerUrl = pathToFileURL(path.join(ROOT, 'tools', 'e2e_yanling_presets_all.mjs')).href;
  const e2eRunner = await import(runnerUrl);
  const baseArgs = ['--host-html', '/tmp/h.html', '--maplebirch-zip', '/tmp/m.zip', '--ce-root', ROOT, '--output-dir', '/tmp/o'];

  assert.equal(e2eRunner.parseArgs(baseArgs).includeStarters, true, 'E2E runner must default includeStarters=true');
  assert.equal(e2eRunner.parseArgs([...baseArgs, '--no-starters']).includeStarters, false);
  assert.equal(e2eRunner.parseArgs([...baseArgs, '--exclude-starters']).includeStarters, false);
  assert.equal(e2eRunner.parseArgs([...baseArgs, '--include-starters', 'false']).includeStarters, false);
  assert.equal(e2eRunner.parseArgs([...baseArgs, '--include-starters', 'true']).includeStarters, true);

  Presets.loadRegisteredDomainsFromDisk({ scriptsDir: path.join(ROOT, 'scripts') });
  assert.equal(Presets.getAll().length, 784, '778 domain presets + 6 starter presets = 784 total UI presets');
  Presets.resetToStarters();
});

test('Slice 4 (Onboarding Hero cap): getRecommendedStarterPresets(limit=6) and empty-state onboarding hero stay capped <= 6 curated cards even with all 13 domains loaded', () => {
  const { document: doc } = createStrictDom();
  const host = createFakeHost({
    document: doc,
    localStorage: createStorage(),
    V: { passage: 'Bedroom', pain: 20, stress: 500, stressmax: 10000, combat: 0 },
  });

  for (const rel of [
    'scripts/CE_YanlingSchema.js',
    'scripts/CE_YanlingRegistry.js',
    'scripts/CE_YanlingRuntime.js',
    'scripts/CE_YanlingStore.js',
    'scripts/CE_YanlingPresets.js',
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
    'scripts/CE_YanlingUI.js',
  ]) {
    host.runScript(rel);
  }

  const Presets = host.setup.CEYanlingPresets;
  const UI = host.setup.CEYanlingUI;
  assert.equal(Presets.getAll().length, 784, 'all 13 domains + 6 starters must be loaded');

  const recommended = Presets.getRecommendedStarterPresets();
  assert.ok(recommended.length >= 4 && recommended.length <= 6, `expected 4..6 curated onboarding cards, got ${recommended.length}`);
  assert.ok(recommended.some(p => p.kind === 'action' && p.executionKind === 'instant'));
  assert.ok(recommended.some(p => p.kind === 'action' && p.executionKind === 'scene-jump'));
  assert.ok(recommended.some(p => p.kind === 'watcher'));
  assert.ok(recommended.some(p => p.kind === 'guard'));

  // Explicit custom limit respected
  assert.equal(Presets.getRecommendedStarterPresets(3).length, 3);

  // Empty-state onboarding hero DOM renders <= 6 cards and includes canonical smoke check 4k starters
  const panelRoot = doc.createElement('div');
  panelRoot.id = 'CE-yanling-panel-root';
  doc.body.appendChild(panelRoot);
  UI.renderMainPanel(panelRoot, host.context);

  const hero = panelRoot.querySelector('[data-role="onboarding-hero"]');
  assert.ok(hero, 'onboarding hero must render on empty store');
  const heroCards = hero.querySelectorAll('.CE-yanling-onboarding-card');
  assert.ok(heroCards.length >= 4 && heroCards.length <= 6, `onboarding hero must render <= 6 cards even with all 13 domains loaded, got ${heroCards.length}`);
  assert.ok(hero.querySelector('[data-starter-id="starter_d01_full_emergency_prep"]'));
  assert.ok(hero.querySelector('[data-starter-id="starter_d05_lake_ruin_gold_chastity_box"]'));
  assert.ok(hero.querySelector('[data-starter-id="starter_d01_watcher_core_stress"]'));
  assert.ok(hero.querySelector('[data-starter-id="starter_d01_guard_pain_wet_rescue"]'));
});

test('Slice 5 (Spec #32 & #8): builder category and Preset Library filters persist across store/panel reload with safe validation, and deep_primitives are clearly separated from default beginner browse while still selectable, searchable, and editable', () => {
  const sharedStorage = createStorage();

  function mountHost() {
    const { document: doc } = createStrictDom();
    const host = createFakeHost({
      document: doc,
      localStorage: sharedStorage,
      V: { passage: 'Bedroom', pain: 50, stress: 1000, stressmax: 10000, combat: 0 },
    });
    for (const rel of [
      'scripts/CE_YanlingSchema.js',
      'scripts/CE_YanlingRegistry.js',
      'scripts/CE_YanlingRuntime.js',
      'scripts/CE_YanlingStore.js',
      'scripts/CE_YanlingPresets.js',
      'scripts/CE_YanlingPresets_D05.js',
      'scripts/CE_YanlingUI.js',
    ]) {
      host.runScript(rel);
    }
    const panelRoot = doc.createElement('div');
    panelRoot.id = 'CE-yanling-panel-root';
    doc.body.appendChild(panelRoot);
    host.setup.CEYanlingUI.renderMainPanel(panelRoot, host.context);
    return { host, doc, panelRoot };
  }

  // Session 1: fresh localStorage defaults all filter prefs to "all"
  const s1 = mountHost();
  const store1 = s1.host.setup.CEYanlingStore;
  assert.deepEqual({ ...store1.getPrefs() }, {
    activeView: 'mine',
    globalGuardPaused: false,
    builderCategory: 'all',
    presetDomainId: 'all',
    presetKind: 'all',
    presetExecutionKind: 'all',
    presetTag: 'all',
  });

  // Builder 6-category clarity: default "all" empty-query browse hides raw deep_primitives (e.g., set_var)
  s1.panelRoot.querySelector('button[data-action="new-action"]').click();
  const catSel1 = s1.panelRoot.querySelector('select[data-role="block-category"]');
  assert.ok(catSel1);
  assert.equal(catSel1.value, 'all');
  assert.equal(
    s1.panelRoot.querySelector('button[data-action="add-step"][data-block-id="set_var"]'),
    null,
    'default "all" empty-query browse should hide raw deep_primitives from beginners',
  );
  assert.ok(
    s1.panelRoot.querySelector('button[data-action="add-step"][data-block-id="core_set_stat"]'),
    'core 6-category blocks must appear in default "all" browse',
  );

  // Dropdown clearly distinguishes deep_primitives for preset editing
  const deepOpt = catSel1.children.find(o => o.value === 'deep_primitives');
  assert.ok(deepOpt && deepOpt.textContent.includes('预设编辑'), `expected deep_primitives option label to mention 预设编辑, got: ${deepOpt?.textContent}`);

  // Typing a search query reveals matching deep_primitives even when category is "all"
  const blockSearch1 = s1.panelRoot.querySelector('input[data-role="block-search"]');
  blockSearch1.setInput('古董');
  assert.ok(
    s1.panelRoot.querySelector('button[data-action="add-step"][data-block-id="unlock_antique"]'),
    'searching by keyword should still find deep_primitives blocks',
  );
  blockSearch1.setInput('');

  // Explicitly selecting deep_primitives shows set_var AND persists builderCategory!
  catSel1.setChange('deep_primitives');
  assert.ok(s1.panelRoot.querySelector('button[data-action="add-step"][data-block-id="set_var"]'));
  assert.equal(store1.getPrefs().builderCategory, 'deep_primitives');

  // Switch to core category "npc_relations" -> persists builderCategory="npc_relations"
  catSel1.setChange('npc_relations');
  assert.equal(store1.getPrefs().builderCategory, 'npc_relations');
  s1.panelRoot.querySelector('button[data-action="cancel-builder"]').click();

  // Guard builder also hides raw deep_primitives from default "all" empty-query browse
  s1.panelRoot.querySelector('button[data-action="new-guard"]').click();
  assert.equal(
    s1.panelRoot.querySelector('button[data-action="guard-add-step"][data-block-id="set_var"]'),
    null,
    'Guard builder default "all" empty-query browse should hide raw deep_primitives',
  );
  s1.panelRoot.querySelector('button[data-action="cancel-guard-builder"]').click();

  // Switch to Preset Library and select domain D05 + kind action + executionKind scene-jump + tag 湖底遗迹
  s1.panelRoot.querySelector('button[data-view="presets"]').click();
  s1.panelRoot.querySelector('button.CE-yanling-preset-domain-btn[data-domain-id="D05"]').click();
  s1.panelRoot.querySelector('select[data-role="preset-kind-filter"]').setChange('action');
  s1.panelRoot.querySelector('select[data-role="preset-exec-filter"]').setChange('scene-jump');
  const tagBtn = s1.panelRoot.querySelector('button.CE-yanling-preset-tag-chip[data-tag="湖底遗迹"]');
  assert.ok(tagBtn, 'D05 should expose 湖底遗迹 tag chip');
  tagBtn.click();

  assert.equal(store1.getPrefs().presetDomainId, 'D05');
  assert.equal(store1.getPrefs().presetKind, 'action');
  assert.equal(store1.getPrefs().presetExecutionKind, 'scene-jump');
  assert.equal(store1.getPrefs().presetTag, '湖底遗迹');

  // Session 2 (fresh host / save reload with same localStorage): restores ALL persisted classification & filter prefs!
  const s2 = mountHost();
  const store2 = s2.host.setup.CEYanlingStore;
  assert.equal(store2.getPrefs().builderCategory, 'npc_relations');
  assert.equal(store2.getPrefs().presetDomainId, 'D05');
  assert.equal(store2.getPrefs().presetKind, 'action');
  assert.equal(store2.getPrefs().presetExecutionKind, 'scene-jump');
  assert.equal(store2.getPrefs().presetTag, '湖底遗迹');

  // Presets view opens immediately with persisted filters active
  assert.equal(s2.panelRoot.querySelector('select[data-role="preset-kind-filter"]')?.value, 'action');
  assert.equal(s2.panelRoot.querySelector('select[data-role="preset-exec-filter"]')?.value, 'scene-jump');
  const activeDomBtn = s2.panelRoot.querySelector('button.CE-yanling-preset-domain-btn.active');
  assert.equal(activeDomBtn?.getAttribute('data-domain-id'), 'D05');
  const activeTagChip = s2.panelRoot.querySelector('button.CE-yanling-preset-tag-chip.active');
  assert.equal(activeTagChip?.getAttribute('data-tag'), '湖底遗迹');

  // Cloning a deep preset still opens all deep_primitives steps cleanly for editing
  const cloneBtn = s2.panelRoot.querySelector('button[data-action="preset-clone"][data-preset-id="yl_d05_lake_ruin_gold_chastity_box"]');
  assert.ok(cloneBtn, 'filtered D05 scene-jump 湖底遗迹 list must include yl_d05_lake_ruin_gold_chastity_box');
  cloneBtn.click();
  assert.equal(s2.panelRoot.querySelectorAll('.CE-yanling-step-card').length, 3, 'cloned deep preset must expand all 3 steps');
  assert.equal(s2.panelRoot.querySelector('select[data-role="block-category"]')?.value, 'npc_relations', 'builder category must be restored from persisted prefs');

  // Corrupted/invalid pref values in localStorage sanitize safely back to "all"
  const raw = JSON.parse(sharedStorage.getItem('CE_Yanling_v1'));
  raw.prefs.presetKind = 'invalid_kind';
  raw.prefs.presetExecutionKind = 'bogus';
  raw.prefs.builderCategory = '   ';
  sharedStorage.setItem('CE_Yanling_v1', JSON.stringify(raw));
  store2.reload();
  assert.equal(store2.getPrefs().presetKind, 'all');
  assert.equal(store2.getPrefs().presetExecutionKind, 'all');
  assert.equal(store2.getPrefs().builderCategory, 'all');
});

test('Slice 6 (Standards smells cleanup): D05/D08/D09/D12B call registerDomain strictly once on load, CE_YanlingShare installs zero getter/setter traps on setup.CEYanlingUI in both load orders, and CE_YanlingRegistry deduplicates FORBIDDEN_KEYS', () => {
  const fs = require('node:fs');

  // 1. D05, D08, D09, D12B must invoke registerDomain strictly ONCE on browser load (no double mount())
  for (const domId of ['D05', 'D08', 'D09', 'D12B']) {
    let calls = 0;
    const host = createFakeHost({
      setup: {
        CEYanlingPresets: {
          registerDomain(id, presets) {
            assert.equal(id, domId);
            assert.ok(Array.isArray(presets) && presets.length > 0);
            calls += 1;
            return { ok: true, registeredCount: presets.length };
          },
        },
      },
    });
    host.runScript(`scripts/CE_YanlingPresets_${domId}.js`);
    assert.equal(calls, 1, `CE_YanlingPresets_${domId}.js must call registerDomain strictly once, got ${calls}`);
  }

  // 2. CE_YanlingShare must NOT install a getter/setter trap on setup.CEYanlingUI, yet must attach cleanly in both load orders
  // 2a. Forward order: Share -> UI
  {
    const { document: doc } = createStrictDom();
    const host = createFakeHost({ document: doc, localStorage: createStorage(), V: { passage: 'Bedroom' } });
    for (const rel of [
      'scripts/CE_YanlingSchema.js',
      'scripts/CE_YanlingRegistry.js',
      'scripts/CE_YanlingCodeRunner.js',
      'scripts/CE_YanlingRuntime.js',
      'scripts/CE_YanlingStore.js',
      'scripts/CE_YanlingShare.js',
    ]) {
      host.runScript(rel);
    }

    const descBeforeUi = Object.getOwnPropertyDescriptor(host.setup, 'CEYanlingUI');
    assert.equal(descBeforeUi, undefined, 'CE_YanlingShare must NOT install a getter/setter trap on setup.CEYanlingUI');

    host.runScript('scripts/CE_YanlingUI.js');
    const descAfterUi = Object.getOwnPropertyDescriptor(host.setup, 'CEYanlingUI');
    assert.ok(descAfterUi && typeof descAfterUi.get === 'undefined' && typeof descAfterUi.set === 'undefined', 'setup.CEYanlingUI must be a plain data property');

    const panel = doc.createElement('div');
    doc.body.appendChild(panel);
    host.setup.CEYanlingUI.renderMainPanel(panel, host.context);
    panel.querySelector('button[data-view="share"]').click();
    assert.ok(panel.querySelector('.CE-yanling-share-view'), 'Share view must mount cleanly in Share -> UI load order');
  }

  // 2b. Reverse order: UI -> Share
  {
    const { document: doc } = createStrictDom();
    const host = createFakeHost({ document: doc, localStorage: createStorage(), V: { passage: 'Bedroom' } });
    for (const rel of [
      'scripts/CE_YanlingSchema.js',
      'scripts/CE_YanlingRegistry.js',
      'scripts/CE_YanlingCodeRunner.js',
      'scripts/CE_YanlingRuntime.js',
      'scripts/CE_YanlingStore.js',
      'scripts/CE_YanlingUI.js',
      'scripts/CE_YanlingShare.js',
    ]) {
      host.runScript(rel);
    }
    const desc = Object.getOwnPropertyDescriptor(host.setup, 'CEYanlingUI');
    assert.ok(desc && typeof desc.get === 'undefined' && typeof desc.set === 'undefined');

    const panel = doc.createElement('div');
    doc.body.appendChild(panel);
    host.setup.CEYanlingUI.renderMainPanel(panel, host.context);
    panel.querySelector('button[data-view="share"]').click();
    assert.ok(panel.querySelector('.CE-yanling-share-view'), 'Share view must mount cleanly in UI -> Share load order');
  }

  // 2c. Deferred :storyready mount (setup absent at script eval time)
  {
    const { document: doc } = createStrictDom();
    const host = createFakeHost({ document: doc, localStorage: createStorage(), setup: undefined, V: { passage: 'Bedroom' } });
    for (const rel of [
      'scripts/CE_YanlingSchema.js',
      'scripts/CE_YanlingRegistry.js',
      'scripts/CE_YanlingCodeRunner.js',
      'scripts/CE_YanlingRuntime.js',
      'scripts/CE_YanlingStore.js',
      'scripts/CE_YanlingShare.js',
      'scripts/CE_YanlingUI.js',
    ]) {
      host.runScript(rel);
    }
    host.context.setup = {};
    host.trigger(':storyready');
    const desc = Object.getOwnPropertyDescriptor(host.context.setup, 'CEYanlingUI');
    assert.ok(desc && typeof desc.get === 'undefined' && typeof desc.set === 'undefined');
    const panel = doc.createElement('div');
    doc.body.appendChild(panel);
    host.context.setup.CEYanlingUI.renderMainPanel(panel, host.context);
    panel.querySelector('button[data-view="share"]').click();
    assert.ok(panel.querySelector('.CE-yanling-share-view'), 'Share view must mount cleanly after deferred :storyready');
  }

  // 3. CE_YanlingRegistry has a single forbidden-key Set (no duplicate FORBIDDEN_PATH_SEGMENTS) and guards both set_var and custom_path metric
  const registrySrc = fs.readFileSync(path.join(ROOT, 'scripts', 'CE_YanlingRegistry.js'), 'utf8');
  assert.equal(registrySrc.includes('FORBIDDEN_PATH_SEGMENTS'), false, 'duplicate FORBIDDEN_PATH_SEGMENTS set must be removed');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const readBad = Registry.readMetric({ metricId: 'custom_path', params: { path: 'V.__proto__.polluted' } }, { V: {} });
  assert.equal(readBad.ok, false, 'custom_path metric must still reject prototype-chain paths');
});
