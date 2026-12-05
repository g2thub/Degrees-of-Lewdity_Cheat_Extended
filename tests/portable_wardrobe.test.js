const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function createClassList(initial = []) {
  const set = new Set(initial);
  return {
    add(...cls) {
      for (const c of cls) set.add(c);
    },
    remove(...cls) {
      for (const c of cls) set.delete(c);
    },
    contains(c) {
      return set.has(c);
    },
    toArray() {
      return [...set];
    },
  };
}

function createPortableWardrobeHarness(options = {}) {
  const listeners = new Map();
  const calls = {
    swalCalls: [],
    wikifyCalls: [],
    enginePlayCalls: [],
    originalCloseCalls: 0,
    updateMomentCalls: 0,
    warnings: [],
    observerDisconnects: 0,
  };

  let observerInstances = [];
  class FakeMutationObserver {
    constructor(cb) {
      this._cb = cb;
      this._observing = false;
      observerInstances.push(this);
    }
    observe(_target, _opts) {
      this._observing = true;
    }
    disconnect() {
      this._observing = false;
      calls.observerDisconnects += 1;
    }
    trigger() {
      if (this._observing) this._cb([]);
    }
  }

  const overlay = {
    id: 'customOverlay',
    classList: createClassList(['hidden']),
    parentElement: { classList: createClassList(['hidden']) },
    attrs: new Map(),
    getAttribute(name) {
      return this.attrs.has(name) ? this.attrs.get(name) : null;
    },
    setAttribute(name, val) {
      this.attrs.set(name, String(val));
      if (options.autoNotifyObserver) {
        queueMicrotask(() => {
          for (const obs of observerInstances) obs.trigger();
        });
      }
    },
  };

  const doc = {
    getElementById(id) {
      return id === 'customOverlay' ? overlay : null;
    },
  };

  function parseEvent(eventSpec) {
    const dotIdx = eventSpec.indexOf('.');
    return {
      type: dotIdx >= 0 ? eventSpec.slice(0, dotIdx) : eventSpec,
      ns: dotIdx >= 0 ? eventSpec.slice(dotIdx + 1) : '',
    };
  }

  const jq = target => ({
    on(eventSpec, handler) {
      const { type, ns } = parseEvent(eventSpec);
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push({ target, ns, handler, once: false });
      return this;
    },
    one(eventSpec, handler) {
      const { type, ns } = parseEvent(eventSpec);
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push({ target, ns, handler, once: true });
      return this;
    },
    off(eventSpec) {
      const { type, ns } = parseEvent(eventSpec);
      for (const [evType, list] of listeners.entries()) {
        if (type && evType !== type) continue;
        listeners.set(
          evType,
          list.filter(entry => !(entry.target === target && (!ns || entry.ns === ns))),
        );
      }
      return this;
    },
    trigger(eventType) {
      const list = listeners.get(eventType) || [];
      const toRun = list.filter(entry => entry.target === target);
      listeners.set(
        eventType,
        list.filter(entry => !(entry.target === target && entry.once)),
      );
      for (const entry of toRun) {
        entry.handler({ type: eventType });
      }
    },
  });

  const variables = {
    passage: 'Molestation',
    combat: 1,
    wardrobe_location: 'wardrobe',
    safePassage: 'Bedroom',
    ...(options.variables || {}),
  };

  const validPassages = new Set(options.passages || ['Bedroom', 'Orphanage', 'Molestation']);

  const T = { currentOverlay: null, buttons: { reset() {} }, ...(options.T || {}) };
  const sandbox = {
    console: {
      log() {},
      warn: (...args) => calls.warnings.push(args.join(' ')),
      error: (...args) => calls.warnings.push(args.join(' ')),
    },
    document: doc,
    $: jq,
    jQuery: jq,
    MutationObserver: options.withMutationObserver === false ? undefined : FakeMutationObserver,
    Dynamic: options.Dynamic ?? {
      liveIds: { wardrobeLinks: '<<wardrobeLinks>>', wardrobeList: '<<wardrobeContents>>' },
    },
    T,
    V: variables,
    State: {
      passage: options.statePassage ?? variables.passage,
      variables,
    },
    setup: options.setup ?? { majorAreas: ['Bedroom', 'Orphanage'] },
    Story: options.story ?? {
      has: name => validPassages.has(name),
    },
    Engine: options.engine ?? {
      play(target) {
        calls.enginePlayCalls.push(target);
        sandbox.State.passage = target;
        variables.passage = target;
        if (options.autoEmitPassageEnd) {
          jq(doc).trigger(':passageend');
        }
      },
    },
    Wikifier: {
      wikifyEval(text) {
        calls.wikifyCalls.push(text);
        if (text === '<<endcombat>>') {
          variables.combat = 0;
        } else if (text.includes('CEoverlayReplace')) {
          const match = text.match(/CEoverlayReplace\s+"([^"]+)"/);
          if (match) {
            const key = match[1];
            if (T.currentOverlay === key) {
              sandbox.closeOverlay();
              return;
            }
            T.currentOverlay = key;
            overlay.classList.remove('hidden');
            overlay.parentElement.classList.remove('hidden');
            overlay.setAttribute('data-overlay', key);
          }
        }
      },
    },
    closeOverlay() {
      calls.originalCloseCalls += 1;
      T.buttons.reset();
      T.currentOverlay = null;
      overlay.classList.add('hidden');
      overlay.parentElement.classList.add('hidden');
    },
    updateMoment() {
      calls.updateMomentCalls += 1;
    },
    modSweetAlert2Mod:
      'swal' in options
        ? options.swal
        : {
            async fire(cfg) {
              calls.swalCalls.push(cfg);
              if (options.onSwalFire) return options.onSwalFire(cfg, sandbox);
              return { isConfirmed: false, dismiss: 'cancel' };
            },
          },
  };

  const context = vm.createContext(sandbox);
  context.window = context;
  context.globalThis = context;
  new vm.Script(readText('scripts/CE_portableWardrobe.js'), {
    filename: 'scripts/CE_portableWardrobe.js',
  }).runInContext(context);

  return {
    context,
    variables,
    overlay,
    calls,
    listeners,
    flushObservers() {
      for (const obs of observerInstances) obs.trigger();
    },
    simulateOverlayReplace(key) {
      T.currentOverlay = key;
      overlay.classList.remove('hidden');
      overlay.parentElement.classList.remove('hidden');
      overlay.setAttribute('data-overlay', key);
    },
    triggerDocEvent(ev) {
      jq(doc).trigger(ev);
    },
  };
}

test('CEoverlayReplace.twee and CE_CSS.css satisfy combat portable wardrobe rendering contracts', () => {
  const twee = readText('game/CEoverlayReplace.twee');
  const css = readText('css/CE_CSS.css');

  // Renders directly into live #customOverlayContent with Dynamic SugarCubeRender buffering
  assert.equal(twee.includes('<<replace #customOverlayContent>><<CE_portableWardrobe>><</replace>>'), false);
  assert.equal(twee.includes('dyn.stage = dyn.Stage.SugarCubeRender'), true);
  assert.equal(twee.includes('new Wikifier(contentEl, "<<CE_portableWardrobe>>")'), true);
  assert.equal(twee.includes('dyn.processTasks()'), true);
  assert.equal(twee.includes('new Wikifier(linksEl, "<<wardrobeLinks>>")'), true);
  assert.equal(twee.includes('new Wikifier(listEl, "<<wardrobeContents>>")'), true);

  // Title widget exposes consistent top-right close button
  assert.equal(twee.includes('<<replace #customOverlayTitle>><<title_portableWardrobe>><</replace>>'), true);
  assert.equal(twee.includes('<<widget "title_portableWardrobe">>'), true);
  assert.equal(twee.includes('CE-portable-wardrobe-close-btn'), true);
  assert.equal(twee.includes('window.closeOverlay?.()'), true);

  // Bound-state non-blocking notice banner
  assert.equal(
    twee.includes('<<if $leftarm is "bound" or $rightarm is "bound" or $feetuse is "bound">>'),
    true,
  );
  assert.equal(twee.includes('class="CE-portable-wardrobe-notice"'), true);

  // CSS rules exist cleanly
  assert.equal(css.includes('.CE-portable-wardrobe-close-btn'), true);
  assert.equal(css.includes('.CE-portable-wardrobe-notice'), true);
});

test('combat inside setup.majorAreas still prompts with combat warning', async () => {
  const h = createPortableWardrobeHarness({
    statePassage: 'Bedroom',
    variables: {
      passage: 'Bedroom',
      combat: 1,
      safePassage: 'Bedroom',
      wardrobe_location: 'edensCabin',
    },
    onSwalFire: () => ({ isConfirmed: false, dismiss: 'cancel' }),
  });

  await h.context.setup.CEPortableWardrobe.open();

  assert.equal(h.calls.swalCalls.length, 1);
  assert.equal(h.calls.swalCalls[0].html.includes('此操作将结束当前战斗'), true);
  assert.equal(h.calls.swalCalls[0].html.includes('你正處於戰鬥中'), true);
  assert.equal(h.context.setup.CEPortableWardrobe.active, true);
  assert.equal(h.variables.wardrobe_location, 'wardrobe');
});

test('invalid safePassage falls back cleanly to Bedroom, or opens in place without leaked :passageend listener', async () => {
  // Case A: invalid $safePassage falls back to Bedroom when Story.has('Bedroom')
  const h1 = createPortableWardrobeHarness({
    statePassage: 'Molestation',
    variables: { passage: 'Molestation', combat: 1, safePassage: '__NoSuchPassage__' },
    passages: ['Bedroom', 'Molestation'],
    autoEmitPassageEnd: true,
    onSwalFire: () => ({ isConfirmed: true }),
  });

  await h1.context.setup.CEPortableWardrobe.open();
  assert.deepEqual(h1.calls.enginePlayCalls, ['Bedroom']);
  assert.equal(h1.variables.combat, 0);
  assert.equal(h1.context.setup.CEPortableWardrobe.active, true);

  // Case B: neither $safePassage nor Bedroom exists -> opens in place, does NOT end combat
  const h2 = createPortableWardrobeHarness({
    statePassage: 'Molestation',
    variables: { passage: 'Molestation', combat: 1, safePassage: '__Missing__' },
    passages: ['Molestation'],
    onSwalFire: () => ({ isConfirmed: true }),
  });

  await h2.context.setup.CEPortableWardrobe.open();
  assert.deepEqual(h2.calls.enginePlayCalls, []);
  assert.equal(h2.variables.combat, 1);
  assert.equal(h2.context.setup.CEPortableWardrobe.active, true);

  // Case C: Engine.play throws synchronously -> :passageend teleport listener must not leak
  const h3 = createPortableWardrobeHarness({
    statePassage: 'Molestation',
    variables: { passage: 'Molestation', combat: 1, safePassage: 'Bedroom' },
    passages: ['Bedroom', 'Molestation', 'Orphanage'],
    engine: {
      play() {
        throw new Error('simulated Engine.play failure');
      },
    },
    onSwalFire: () => ({ isConfirmed: true }),
  });

  await h3.context.setup.CEPortableWardrobe.open();
  assert.equal(h3.context.setup.CEPortableWardrobe.active, true);
  h3.context.setup.CEPortableWardrobe.close();
  assert.equal(h3.context.setup.CEPortableWardrobe.active, false);

  // A subsequent :passageend from normal navigation must not re-open portable wardrobe
  h3.triggerDocEvent(':passageend');
  assert.equal(h3.context.setup.CEPortableWardrobe.active, false);
});

test('cross-overlay switch (characteristics / outfitEditor) abandons portable wardrobe state and avoids CEcheatMenu bounce', async () => {
  // Verify with MutationObserver disabled too so synchronous guards work standalone
  for (const withObserver of [true, false]) {
    const h = createPortableWardrobeHarness({
      withMutationObserver: withObserver,
      variables: {
        passage: 'Molestation',
        combat: 1,
        wardrobe_location: 'edensCabin',
      },
      onSwalFire: () => ({ isConfirmed: false, dismiss: 'cancel' }),
    });

    await h.context.setup.CEPortableWardrobe.open({ entry: 'ce' });
    assert.equal(h.context.setup.CEPortableWardrobe.active, true);
    assert.equal(h.variables.wardrobe_location, 'wardrobe');

    // Simulate <<overlayReplace "characteristics">> or "Edit all sets" -> outfitEditor
    h.simulateOverlayReplace('outfitEditor');
    if (withObserver) h.flushObservers();

    // active getter and state immediately self-heal and restore $wardrobe_location
    assert.equal(h.context.setup.CEPortableWardrobe.active, false);
    assert.equal(h.variables.wardrobe_location, 'edensCabin');

    // Calling window.closeOverlay() closes the new overlay directly without bouncing to CEcheatMenu
    const wikifyCountBeforeClose = h.calls.wikifyCalls.length;
    h.context.closeOverlay();
    assert.equal(h.calls.originalCloseCalls, 1);
    assert.equal(h.calls.wikifyCalls.length, wikifyCountBeforeClose);
    assert.equal(h.overlay.classList.contains('hidden'), true);
  }
});

test('entry "ce" distinguishes bottom close button vs top-right closeOverlay and cleans CE_LastTab on ESC', async () => {
  // 1) Bottom button setup.CEPortableWardrobe.close() returns to CEcheatMenu
  const hBtn = createPortableWardrobeHarness({
    variables: {
      passage: 'Molestation',
      combat: 1,
      wardrobe_location: 'edensCabin',
      CE_LastTab: 'portableWardrobe',
    },
    onSwalFire: () => ({ isConfirmed: false, dismiss: 'cancel' }),
  });
  await hBtn.context.setup.CEPortableWardrobe.open({ entry: 'ce' });
  hBtn.context.setup.CEPortableWardrobe.close();
  assert.equal(hBtn.context.setup.CEPortableWardrobe.active, false);
  assert.equal(hBtn.variables.wardrobe_location, 'edensCabin');
  assert.equal(hBtn.variables.CE_LastTab, undefined);
  assert.equal(hBtn.calls.wikifyCalls.at(-1), '<<CEoverlayReplace "CEcheatMenu">>');
  assert.equal(hBtn.calls.originalCloseCalls, 0);

  // 2) Top-right X button (window.closeOverlay()) closes overlay directly without returning to CEcheatMenu
  const hX = createPortableWardrobeHarness({
    variables: {
      passage: 'Molestation',
      combat: 1,
      wardrobe_location: 'edensCabin',
      CE_LastTab: 'portableWardrobe',
    },
    onSwalFire: () => ({ isConfirmed: false, dismiss: 'cancel' }),
  });
  await hX.context.setup.CEPortableWardrobe.open({ entry: 'ce' });
  hX.context.closeOverlay();
  assert.equal(hX.context.setup.CEPortableWardrobe.active, false);
  assert.equal(hX.variables.wardrobe_location, 'edensCabin');
  assert.equal(hX.variables.CE_LastTab, undefined);
  assert.equal(hX.calls.originalCloseCalls, 1);
  assert.equal(hX.overlay.classList.contains('hidden'), true);

  // 3) ESC dismiss cleans CE_LastTab if present and keeps overlay closed
  const hEsc = createPortableWardrobeHarness({
    variables: {
      passage: 'Molestation',
      combat: 1,
      wardrobe_location: 'edensCabin',
      CE_LastTab: 'portableWardrobe',
    },
    onSwalFire: () => ({ isConfirmed: false, dismiss: 'esc' }),
  });
  await hEsc.context.setup.CEPortableWardrobe.open({ entry: 'ce' });
  assert.equal(hEsc.context.setup.CEPortableWardrobe.active, false);
  assert.equal(hEsc.variables.CE_LastTab, undefined);
});

test(':passagestart cleans up runtime state, Dynamic.liveIds, and hides orphaned overlay even when T.buttons is undefined', async () => {
  const h = createPortableWardrobeHarness({
    variables: {
      passage: 'Molestation',
      combat: 1,
      wardrobe_location: 'asylum',
      tempDisable: true,
    },
    onSwalFire: () => ({ isConfirmed: false, dismiss: 'cancel' }),
  });

  await h.context.setup.CEPortableWardrobe.open({ entry: 'ce' });
  assert.equal(h.context.setup.CEPortableWardrobe.active, true);
  assert.equal(h.overlay.classList.contains('hidden'), false);
  assert.equal(Boolean(h.context.Dynamic.liveIds.wardrobeLinks), true);

  // Simulate SugarCube clearing State.temporary (T.buttons undefined) on :passagestart
  delete h.context.T.buttons;
  h.triggerDocEvent(':passagestart');

  assert.equal(h.context.setup.CEPortableWardrobe.active, false);
  assert.equal(h.variables.wardrobe_location, 'asylum');
  assert.equal(h.overlay.classList.contains('hidden'), true);
  assert.equal(h.context.T.currentOverlay, undefined);
  assert.equal('tempDisable' in h.variables, false);
  assert.equal(h.context.Dynamic.liveIds.wardrobeLinks, undefined);
  assert.equal(h.context.Dynamic.liveIds.wardrobeList, undefined);
});

test('stale state.prompting recovers on :passagestart and when SweetAlert2 reports isVisible() === false', async () => {
  let resolveHungPrompt;
  let visible = true;
  let fireCount = 0;

  const h = createPortableWardrobeHarness({
    variables: {
      passage: 'Molestation',
      combat: 1,
    },
    swal: {
      isVisible: () => visible,
      fire() {
        fireCount += 1;
        if (fireCount === 1) {
          return new Promise(resolve => {
            resolveHungPrompt = resolve;
          });
        }
        return Promise.resolve({ isConfirmed: false, dismiss: 'cancel' });
      },
    },
  });

  // 1) Launch first prompt that never resolves, then close DOM externally (isVisible = false)
  const firstOpen = h.context.setup.CEPortableWardrobe.open();
  visible = false;
  await h.context.setup.CEPortableWardrobe.open();
  assert.equal(fireCount, 2);
  assert.equal(h.context.setup.CEPortableWardrobe.active, true);
  h.context.setup.CEPortableWardrobe.close();

  // Resolving the stale first prompt afterwards must be ignored
  resolveHungPrompt({ isConfirmed: false, dismiss: 'cancel' });
  await firstOpen;
  assert.equal(h.context.setup.CEPortableWardrobe.active, false);

  // 2) :passagestart also resets state.prompting and invalidates previous prompt token
  fireCount = 0;
  let resolveSecondHung;
  const h2 = createPortableWardrobeHarness({
    variables: { passage: 'Molestation', combat: 1 },
    swal: {
      isVisible: () => true,
      fire() {
        fireCount += 1;
        if (fireCount === 1) {
          return new Promise(resolve => {
            resolveSecondHung = resolve;
          });
        }
        return Promise.resolve({ isConfirmed: false, dismiss: 'cancel' });
      },
    },
  });
  const hungOpen = h2.context.setup.CEPortableWardrobe.open();
  h2.triggerDocEvent(':passagestart');
  await h2.context.setup.CEPortableWardrobe.open();
  assert.equal(fireCount, 2);
  assert.equal(h2.context.setup.CEPortableWardrobe.active, true);
  h2.context.setup.CEPortableWardrobe.close();
  resolveSecondHung({ isConfirmed: true });
  await hungOpen;
  assert.equal(h2.context.setup.CEPortableWardrobe.active, false);
});

test('non-extensible window.setup exits cleanly without throwing', () => {
  const nonExtensibleSetup = Object.freeze({ majorAreas: ['Bedroom'] });
  const h = createPortableWardrobeHarness({ setup: nonExtensibleSetup });
  assert.equal(h.context.setup.CEPortableWardrobe, undefined);
});

test('CE_TabManager marks portableWardrobe rememberTab:false and skips sticky restoration', () => {
  const clickedTabs = [];
  const variables = {
    CE_TabOrder: ['portableWardrobe', 'quickTab', 'teleport'],
    CE_TabHidden: {},
    CE_TabFavorite: {},
    CE_LastTab: 'portableWardrobe', // simulate legacy save
    player: { penisExist: true },
    debug: 0,
  };

  function makeElement(tagName) {
    return {
      tagName: tagName.toUpperCase(),
      dataset: {},
      style: {},
      textContent: '',
      className: '',
      children: [],
      onclick: null,
      appendChild(child) {
        this.children.push(child);
        return child;
      },
      set innerHTML(_val) {
        this.children = [];
      },
      click() {
        this.onclick?.();
      },
    };
  }

  const settingsDiv = makeElement('div');
  settingsDiv.id = 'CE_settingsDiv';

  const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    V: variables,
    document: {
      createElement: makeElement,
      getElementById: id => (id === 'CE_settingsDiv' ? settingsDiv : null),
    },
    modUtils: {
      getAnyModByNameNoAlias: () => null,
      getLogger: () => ({ warn() {}, log() {} }),
    },
    Macro: {
      add() {},
    },
    Dialog: {},
    setup: {
      CEPortableWardrobe: {
        open(opts) {
          clickedTabs.push(['portableWardrobe', opts]);
        },
      },
    },
    Wikifier: function MockWikifier(target, widget) {
      assert.equal(target, settingsDiv);
      clickedTabs.push(['render', widget]);
    },
  };

  const context = vm.createContext(sandbox);
  context.window = context;
  context.globalThis = context;
  new vm.Script(readText('scripts/CE_sideBarIcon.js'), {
    filename: 'scripts/CE_sideBarIcon.js',
  }).runInContext(context);

  const pwTab = context.CE_TabManager.tabs.find(t => t.id === 'portableWardrobe');
  assert.ok(pwTab);
  assert.equal(pwTab.rememberTab, false);

  const container = makeElement('div');
  context.CE_TabManager.render(container);

  // Even when portableWardrobe is first in CE_TabOrder and CE_LastTab is legacy 'portableWardrobe',
  // restore() clears CE_LastTab and falls back to the first rememberable tab (quickTab).
  context.CE_TabManager.restore();
  assert.equal(variables.CE_LastTab, 'quickTab');
  assert.deepEqual(JSON.parse(JSON.stringify(clickedTabs)), [['render', '<<swich>>']]);

  // Explicitly clicking portableWardrobe fires open({ entry: 'ce' }) WITHOUT overwriting CE_LastTab.
  context.CE_TabManager._btnMap.portableWardrobe.click();
  assert.equal(variables.CE_LastTab, 'quickTab');
  assert.deepEqual(JSON.parse(JSON.stringify(clickedTabs[1])), ['portableWardrobe', { entry: 'ce' }]);
});
