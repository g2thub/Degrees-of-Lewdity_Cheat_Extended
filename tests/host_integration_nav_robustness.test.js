const test = require('node:test');
const assert = require('node:assert/strict');
const { createFakeHost, FakeElement, readText, readJson } = require('./helpers/fake_host.js');

function countElements(node, predicate) {
  let count = predicate(node) ? 1 : 0;
  for (const child of node?.children || []) {
    count += countElements(child, predicate);
  }
  return count;
}

function patchFakeEl(el) {
  el.dataset = el.dataset || {};
  el.click = () => el.onclick?.();
  el.append = (...items) => {
    for (const item of items) {
      if (item && typeof item === 'object') el.appendChild(item);
    }
  };
  return el;
}

function createSideBarHost(overrides = {}) {
  const hostOpts = {
    V: overrides.V ?? {},
    globals: {
      Dialog: overrides.Dialog ?? {
        setup() {},
        wiki() {},
        body: () => patchFakeEl(new FakeElement('div')),
        open() {},
        close() {},
      },
      requestAnimationFrame: cb => cb(),
      setTimeout: fn => { fn(); return 0; },
      modUtils: overrides.modUtils,
      ...(overrides.globals || {}),
    },
  };
  if ('Macro' in overrides) hostOpts.Macro = overrides.Macro;
  if ('Save' in overrides) hostOpts.Save = overrides.Save;
  if ('T' in overrides) hostOpts.T = overrides.T;
  const host = createFakeHost(hostOpts);
  const origCreate = host.document.createElement;
  host.document.createElement = tag => patchFakeEl(origCreate(tag));
  return host;
}

test('Slice 1a: CE_CheatExtendedVersion reuses singleton #CE-cheatExtended-version node and guards missing mod metadata', () => {
  // 1. Missing modUtils does not throw and still creates singleton node
  const bareHost = createSideBarHost({ modUtils: undefined });
  bareHost.runScript('scripts/CE_sideBarIcon.js');
  assert.doesNotThrow(() => bareHost.invokeMacro('CE_CheatExtendedVersion'));
  const badge1 = bareHost.document.getElementById('CE-cheatExtended-version');
  assert.ok(badge1, 'version badge should be created when modUtils is missing');
  assert.equal(badge1.textContent.includes('CE'), true);

  // 2. Repeated passage transitions reuse the exact same singleton DOM node
  const modHost = createSideBarHost({
    modUtils: {
      getMod: name => (name === 'cheat extended' ? { name: 'cheat extended', version: '1.22.8' } : undefined),
      getAnyModByNameNoAlias: () => undefined,
      getLogger: () => ({ log() {}, warn() {}, error() {} }),
    },
  });
  modHost.runScript('scripts/CE_sideBarIcon.js');

  modHost.invokeMacro('CE_CheatExtendedVersion');
  const firstBadge = modHost.document.getElementById('CE-cheatExtended-version');
  assert.ok(firstBadge);
  assert.equal(firstBadge.textContent, 'CE v1.22.8');

  for (let i = 0; i < 4; i += 1) {
    modHost.invokeMacro('CE_CheatExtendedVersion');
  }
  assert.equal(
    countElements(modHost.document.body, n => n.id === 'CE-cheatExtended-version'),
    1,
    'repeated scene transitions must keep exactly one #CE-cheatExtended-version node',
  );
  assert.equal(modHost.document.getElementById('CE-cheatExtended-version'), firstBadge);
});

test('Slice 1b: CE_sideBarIcon dynamically updates CE_SFflag across SF->MapleBirch migration, keeps tabSort non-sticky, and routes brothelReward to brothelBasementManager', async () => {
  // 1. Simple Frameworks -> MapleBirch migration: CERegist uses HintMobile and CEiconSFdetect clears stale V.CE_SFflag
  let hooks = null;
  const mbZones = [];
  const mbMod = { name: 'maplebirch', version: '5.6.3' };
  const sfMod = { name: 'Simple Frameworks', version: '2.0.5' };
  const storyCaption = readText('addon-replace/StoryCaption.txt');

  // Verify CERegist registers HintMobile once on MapleBirch
  const regHost = createSideBarHost({
    modUtils: {
      getMod: name => (name === 'maplebirch' || name === 'Simple Frameworks' ? mbMod : undefined),
      getAnyModByNameNoAlias: name => (name === 'maplebirch' ? mbMod : undefined),
      getLogger: () => ({ log() {}, warn() {}, error() {} }),
    },
    globals: {
      modSC2DataManager: {
        getModLoadController: () => ({
          addLifeTimeCircleHook: (_n, h) => { hooks = h; },
        }),
      },
      maplebirch: {
        modList: [],
        tool: { addTo: (zone, widget) => mbZones.push([zone, widget]) },
      },
    },
  });
  regHost.runScript('scriptEarly/CERegist.js');
  await hooks.afterRegisterMod2Addon();
  assert.equal(mbZones.filter(([z, w]) => z === 'HintMobile' && w === 'CE_sideBarIcon').length, 1);

  // Load CE_sideBarIcon in MapleBirch host with a stale Simple Frameworks save (CE_SFflag: true)
  const settingsDiv = new FakeElement('div');
  settingsDiv.id = 'CE_settingsDiv';
  const renderedWidgets = [];
  let sortOpens = 0;

  const host = createSideBarHost({
    V: {
      CE_SFflag: true,
      CE_menuSortEnable: true,
      CE_LastTab: 'tabSort',
      CE_TabHidden: {},
      CE_TabFavorite: {},
    },
    modUtils: {
      // MapleBirch aliases Simple Frameworks in getMod, only getAnyModByNameNoAlias distinguishes
      getMod: name => (name === 'maplebirch' || name === 'Simple Frameworks' ? mbMod : undefined),
      getAnyModByNameNoAlias: name => (name === 'maplebirch' ? mbMod : undefined),
      getLogger: () => ({ log() {}, warn() {}, error() {} }),
    },
    Dialog: {
      setup() { sortOpens += 1; },
      wiki() {},
      body: () => patchFakeEl(new FakeElement('div')),
      open() {},
      close() {},
    },
    globals: {
      Wikifier: function MockWikifier(_target, wiki) {
        renderedWidgets.push(wiki);
      },
    },
  });
  host.document.body.appendChild(settingsDiv);
  host.runScript('scripts/CE_sideBarIcon.js');

  // After initial detection under MapleBirch, CE_SFflag must be false
  assert.equal(host.V.CE_SFflag, false);

  // Simulate loading a legacy Simple Frameworks save where CE_SFflag = true in save payload & State.variables
  const incomingSaveVars = { CE_SFflag: true, CE_LastTab: 'tabSort', CE_menuSortEnable: true };
  const fakeSave = { state: { index: 0, history: [{ variables: incomingSaveVars }] } };
  host.State.variables = incomingSaveVars;
  for (const fn of host.onLoadHandlers) fn(fakeSave);
  host.trigger(':passageinit');

  assert.equal(incomingSaveVars.CE_SFflag, false);
  // Count rendered sidebar icons across HintMobile + StoryCaption guard
  const storyCaptionRendersIcon = storyCaption.includes('<<if $CE_SFflag is true>>') && incomingSaveVars.CE_SFflag === true;
  const renderedIconCount = (mbZones.some(([z, w]) => z === 'HintMobile' && w === 'CE_sideBarIcon') ? 1 : 0)
    + (storyCaptionRendersIcon ? 1 : 0);
  assert.equal(renderedIconCount, 1, 'migrated save under MapleBirch must render exactly one sidebar icon');

  // When running under Simple Frameworks (without MapleBirch), CE_SFflag dynamically becomes true
  const sfHost = createSideBarHost({
    V: { CE_SFflag: false },
    modUtils: {
      getMod: name => (name === 'Simple Frameworks' ? sfMod : undefined),
      getAnyModByNameNoAlias: name => (name === 'Simple Frameworks' ? sfMod : undefined),
      getLogger: () => ({ log() {}, warn() {}, error() {} }),
    },
  });
  sfHost.runScript('scripts/CE_sideBarIcon.js');
  assert.equal(sfHost.V.CE_SFflag, true);

  // 2. tabSort must have rememberTab: false and never cause restore() popup loop
  const tabSort = host.context.CE_TabManager.tabs.find(t => t.id === 'tabSort');
  assert.ok(tabSort);
  assert.equal(tabSort.rememberTab, false);

  const tabContainer = new FakeElement('div');
  // Patch FakeElement with dataset & click support on buttons via host DOM
  const origCreate = host.document.createElement;
  host.document.createElement = tag => {
    const el = origCreate(tag);
    el.dataset = {};
    el.click = () => el.onclick?.();
    return el;
  };
  host.context.CE_TabManager.render(tabContainer);

  // Legacy save had CE_LastTab = 'tabSort': restore() must clear it and NOT open sort Dialog
  sortOpens = 0;
  host.context.CE_TabManager.restore();
  assert.equal(sortOpens, 0, 'restore() must not auto-open tabSort dialog');
  assert.notEqual(incomingSaveVars.CE_LastTab, 'tabSort');

  // Clicking tabSort opens Dialog once without writing CE_LastTab = 'tabSort'
  const prevLastTab = incomingSaveVars.CE_LastTab;
  host.context.CE_TabManager._btnMap.tabSort.click();
  assert.equal(sortOpens, 1);
  assert.equal(incomingSaveVars.CE_LastTab, prevLastTab);

  // 3. brothelReward routes to repaired <<brothelBasementManager>> widget/macro
  const brothelTab = host.context.CE_TabManager.tabs.find(t => t.id === 'brothelReward');
  assert.ok(brothelTab);
  renderedWidgets.length = 0;
  brothelTab.onClick();
  assert.deepEqual(renderedWidgets, ['<<brothelBasementManager>>']);
  assert.equal(readText('scripts/CE_brothelBasementManager.js').includes('Macro.add("brothelBasementManager"'), true);
});

test('Slice 2: CE_fullMapTeleport records recent before cloning Engine.play and validates shop/missing origin before teleportHome mutates state', async () => {
  const alerts = [];
  const host = createFakeHost({
    cloneOnPlay: true,
    passages: ['Bedroom', 'Orphanage', 'Clothing Shop', 'Forest Shop', 'School Library Shop', 'Adult Shop Store', 'Lake Ruin Prison', 'Tentacle Plains'],
    setup: { majorAreas: ['Bedroom', 'Orphanage'] },
    V: {
      passage: 'Bedroom',
      outside: 1,
      location: 'town',
      bus: 'domus',
    },
    globals: {
      modSweetAlert2Mod: {
        async fire(cfg) {
          alerts.push(cfg);
          return { isConfirmed: true };
        },
      },
    },
  });

  host.runScript('scripts/CE_hostLocationCatalog.js');
  host.runScript('scripts/CE_locationLabelsZhCN.js');
  host.runScript('scripts/CE_fullMapTeleport.js');

  const api = host.setup.CEFullMapTeleport;
  assert.ok(api);

  // 1. teleportTo pushes recent BEFORE Engine.play clones State.variables
  const res1 = await api.teleportTo('Orphanage');
  assert.equal(res1.ok, true);
  assert.deepEqual(host.playedPassages, ['Orphanage']);
  assert.equal(host.V.passage, 'Orphanage');
  assert.equal(host.V.CE_fullMapTeleport.recent[0]?.passage, 'Orphanage');

  // 2. teleportHome inside clothing shops blocks BEFORE mutating location/outside/wraith/tent vars
  for (const shop of ['Clothing Shop', 'Forest Shop', 'School Library Shop', 'Adult Shop Store']) {
    host.V.passage = shop;
    host.V.outside = 1;
    host.V.location = 'shop_loc';
    host.V.bus = 'shop_bus';
    delete host.V.wraith;
    delete host.V.wraithPrison;
    delete host.V.tentnorth;
    delete host.V.phase;

    const playedBefore = host.playedPassages.length;
    const alertsBefore = alerts.length;
    const blockedPrison = await api.teleportHome('ivoryPrison');
    assert.equal(blockedPrison.ok, false);
    assert.equal(blockedPrison.reason, 'block');
    assert.equal(host.playedPassages.length, playedBefore);
    assert.equal(alerts.length, alertsBefore + 1);
    assert.equal(host.V.outside, 1);
    assert.equal(host.V.location, 'shop_loc');
    assert.equal(host.V.bus, 'shop_bus');
    assert.equal(host.V.wraith, undefined);
    assert.equal(host.V.wraithPrison, undefined);

    const blockedPlains = await api.teleportHome('tentaclePlains');
    assert.equal(blockedPlains.ok, false);
    assert.equal(blockedPlains.reason, 'block');
    assert.equal(host.playedPassages.length, playedBefore);
    assert.equal(host.V.outside, 1);
    assert.equal(host.V.location, 'shop_loc');
    assert.equal(host.V.tentnorth, undefined);
    assert.equal(host.V.phase, undefined);
  }

  // 3. teleportHome from safe passage succeeds, sets special home state, and records recent across cloneOnPlay
  host.V.passage = 'Bedroom';
  const homeRes = await api.teleportHome('ivoryPrison');
  assert.equal(homeRes.ok, true);
  assert.equal(host.V.passage, 'Lake Ruin Prison');
  assert.equal(host.V.location, 'lake_ruin');
  assert.equal(host.V.outside, 0);
  assert.equal(host.V.CE_fullMapTeleport.recent[0]?.passage, 'Lake Ruin Prison');
});

test('Slice 2b: CE_fullMapTeleport guards DP Test NPC gender during Engine.play and restores settings on :passagedisplay', async () => {
  const host = createFakeHost({
    cloneOnPlay: true,
    passages: ['Bedroom', 'DP Test'],
    setup: {
      majorAreas: ['Bedroom'],
      debugMenu: {
        eventList: {
          encounters: [
            { link: ['DP Test', 'DP Test'], widgets: ['<<endcombat>>', '<<set $molestationstart to 1>>'] },
          ],
        },
      },
    },
    V: {
      passage: 'Bedroom',
      settings: { maleChanceSplit: true, maleChance: 50, maleNPCVaginaChance: 15 },
    },
  });

  host.runScript('scripts/CE_hostLocationCatalog.js');
  host.runScript('scripts/CE_locationLabelsZhCN.js');
  host.runScript('scripts/CE_fullMapTeleport.js');

  const api = host.setup.CEFullMapTeleport;
  const res = await api.teleportTo('DP Test', { skipConfirmation: true });
  assert.equal(res.ok, true);
  assert.equal(host.V.passage, 'DP Test');
  assert.equal(host.V.settings.maleChanceSplit, false);
  assert.equal(host.V.settings.maleChance, 100);
  assert.equal(host.V.settings.maleNPCVaginaChance, 0);

  host.trigger(':passagedisplay');
  assert.deepEqual(host.V.settings, { maleChanceSplit: true, maleChance: 50, maleNPCVaginaChance: 15 });

  // Case where maleNPCVaginaChance was not originally an own property
  const hostAbsent = createFakeHost({
    cloneOnPlay: true,
    passages: ['Bedroom', 'DP Test'],
    setup: { majorAreas: ['Bedroom'] },
    V: {
      passage: 'Bedroom',
      settings: { maleChanceSplit: true, maleChance: 25 },
    },
  });
  hostAbsent.runScript('scripts/CE_hostLocationCatalog.js');
  hostAbsent.runScript('scripts/CE_locationLabelsZhCN.js');
  hostAbsent.runScript('scripts/CE_fullMapTeleport.js');

  await hostAbsent.setup.CEFullMapTeleport.teleportTo('DP Test', { skipConfirmation: true });
  assert.equal(hostAbsent.V.settings.maleChance, 100);
  hostAbsent.trigger(':passagedisplay');
  assert.equal(hostAbsent.V.settings.maleChanceSplit, true);
  assert.equal(hostAbsent.V.settings.maleChance, 25);
  assert.equal(Object.prototype.hasOwnProperty.call(hostAbsent.V.settings, 'maleNPCVaginaChance'), false);
});

test('Slice 3: CE_TimeTravelPlus guards undeclared globals, validates numbers, handles addSeconds/mixed offsets/month-end dates, and skips reload when API is none', () => {
  // 1. Bare host with undeclared maplebirch / TimeHandle / modUtils must NOT throw and must NOT reload passage
  const bareHost = createFakeHost({
    V: { passage: 'Bedroom' },
    Time: { year: 2024, month: 1, monthDay: 31, hour: 12, minute: 0, second: 0 },
    globals: {
      requestAnimationFrame: cb => cb(),
    },
  });
  assert.doesNotThrow(() => bareHost.runScript('scripts/CE_TimeTravelPlus.js'));
  assert.doesNotThrow(() => bareHost.context.jumpToDay(1));
  assert.doesNotThrow(() => bareHost.context.addRelativeTime({ addSeconds: 30 }));
  assert.deepEqual(bareHost.playedPassages, [], 'must not call Engine.play when time travel API is "none"');

  // 2. MapleBirch host: validates finite numeric inputs, preserves addSeconds, clamps month-end dates, handles jumpToDay
  const mbCalls = [];
  const mbHost = createFakeHost({
    V: { passage: 'Bedroom' },
    Time: { year: 2024, month: 2, monthDay: 28, hour: 10, minute: 15, second: 30 },
    globals: {
      requestAnimationFrame: cb => cb(),
      modUtils: {
        getAnyModByNameNoAlias: name => (name === 'maplebirch' ? { name: 'maplebirch', version: '5.6.3' } : undefined),
      },
      maplebirch: {
        dynamic: {
          timeTravel: payload => mbCalls.push(payload),
        },
      },
    },
  });
  mbHost.runScript('scripts/CE_TimeTravelPlus.js');

  const toPlain = obj => JSON.parse(JSON.stringify(obj));

  // Leap year jumpToDay(1) from 2024-02-28 -> 2024-02-29
  mbHost.context.jumpToDay(1);
  assert.deepEqual(toPlain(mbCalls.at(-1)), { year: 2024, month: 2, day: 29, hour: 10, minute: 15, second: 30 });
  assert.equal(mbHost.playedPassages.length, 1);

  // Multi-day negative offset across leap Feb: 2024-03-02 - 5 days -> 2024-02-26
  mbHost.Time.year = 2024;
  mbHost.Time.month = 3;
  mbHost.Time.monthDay = 2;
  mbHost.context.jumpToDay(-5);
  assert.deepEqual(toPlain(mbCalls.at(-1)), { year: 2024, month: 2, day: 26, hour: 10, minute: 15, second: 30 });

  // Non-leap year jumpToDay(1) from 2023-02-28 -> 2023-03-01
  mbHost.Time.year = 2023;
  mbHost.Time.month = 2;
  mbHost.Time.monthDay = 28;
  mbHost.context.jumpToDay(1);
  assert.deepEqual(toPlain(mbCalls.at(-1)), { year: 2023, month: 3, day: 1, hour: 10, minute: 15, second: 30 });

  // Year boundary jumpToDay(-1) from 2025-01-01 -> 2024-12-31
  mbHost.Time.year = 2025;
  mbHost.Time.month = 1;
  mbHost.Time.monthDay = 1;
  mbHost.context.jumpToDay(-1);
  assert.deepEqual(toPlain(mbCalls.at(-1)), { year: 2024, month: 12, day: 31, hour: 10, minute: 15, second: 30 });

  // Reject NaN / invalid inputs in jumpToExactTime / travelAbsolute / travelRelative without calling timeTravel or Engine.play
  const countBeforeInvalid = mbCalls.length;
  const playsBeforeInvalid = mbHost.playedPassages.length;
  mbHost.context.jumpToExactTime(2024, NaN, 15, 10, 0, 0);
  mbHost.context.jumpToExactTime(2024, 13, 15, 10, 0, 0);
  mbHost.context.jumpToExactTime(2024, 2, 'abc', 10, 0, 0);
  mbHost.context.addRelativeTime({ addDays: NaN });
  mbHost.context.addRelativeTime({ addSeconds: '12abc' });
  mbHost.context.jumpToDay(NaN);
  mbHost.context.jumpToHour(99);
  assert.equal(mbCalls.length, countBeforeInvalid);
  assert.equal(mbHost.playedPassages.length, playsBeforeInvalid);

  // Month-end date clamped in absolute call: 2024-02-31 clamps to 2024-02-29 instead of overflowing to March 2
  mbHost.context.jumpToExactTime(2024, 2, 31, 14, 0, 0);
  assert.deepEqual(toPlain(mbCalls.at(-1)), { year: 2024, month: 2, day: 29, hour: 14, minute: 0, second: 0 });

  // 3. Simple Frameworks host: addSeconds preserved, mixed +/- relative offsets, and month-end diff without overflow
  const sfCalls = [];
  const sfHost = createFakeHost({
    V: { passage: 'Bedroom' },
    Time: { year: 2024, month: 1, monthDay: 31, hour: 12, minute: 0, second: 0 },
    globals: {
      requestAnimationFrame: cb => cb(),
      modUtils: {
        getAnyModByNameNoAlias: name => (name === 'Simple Frameworks' ? { name: 'Simple Frameworks', version: '2.0.5' } : undefined),
      },
      TimeHandle: {
        timeTravel: (payload, backward) => sfCalls.push({ payload, backward }),
      },
    },
  });
  sfHost.runScript('scripts/CE_TimeTravelPlus.js');

  // Preserve addSeconds
  sfHost.context.addRelativeTime({ addSeconds: 45 });
  assert.deepEqual(toPlain(sfCalls.at(-1)), {
    payload: { year: 0, month: 0, day: 0, hour: 0, min: 0, sec: 45 },
    backward: false,
  });

  // Mixed +/- offsets: +1 day, -2 hours, +30 seconds = net forward +22h 0m 30s
  sfHost.context.addRelativeTime({ addDays: 1, addHours: -2, addSeconds: 30 });
  assert.deepEqual(toPlain(sfCalls.at(-1)), {
    payload: { year: 0, month: 0, day: 0, hour: 22, min: 0, sec: 30 },
    backward: false,
  });

  // Mixed +/- offsets net backward: -1 day, +2 hours = net backward 22h
  sfHost.context.addRelativeTime({ addDays: -1, addHours: 2 });
  assert.deepEqual(toPlain(sfCalls.at(-1)), {
    payload: { year: 0, month: 0, day: 0, hour: 22, min: 0, sec: 0 },
    backward: true,
  });

  // Month-end travelAbsolute: Jan 31 -> Feb 29 (1 month, 0 days)
  sfHost.context.jumpToExactTime(2024, 2, 29, 12, 0, 0);
  assert.deepEqual(toPlain(sfCalls.at(-1)), {
    payload: { year: 0, month: 1, day: 0, hour: 0, min: 0, sec: 0 },
    backward: false,
  });

  // Month-end travelAbsolute: Jan 31 -> Mar 3 (1 month from Feb 29 + 3 days, NOT Feb 31 -> Mar 2 + 1 day)
  sfHost.context.jumpToExactTime(2024, 3, 3, 12, 0, 0);
  assert.deepEqual(toPlain(sfCalls.at(-1)), {
    payload: { year: 0, month: 1, day: 3, hour: 0, min: 0, sec: 0 },
    backward: false,
  });

  // Month-end travelAbsolute: Jan 31 -> Mar 31 (2 months, 0 days)
  sfHost.context.jumpToExactTime(2024, 3, 31, 12, 0, 0);
  assert.deepEqual(toPlain(sfCalls.at(-1)), {
    payload: { year: 0, month: 2, day: 0, hour: 0, min: 0, sec: 0 },
    backward: false,
  });

  // 4. Macro UI validation: rejects bad/NaN text inputs and submits addSeconds cleanly
  const out = new FakeElement('div');
  sfHost.invokeMacro('CE_TimeTravelPlus', [], { output: out });
  sfHost.document.body.appendChild(out);

  const findById = (node, id) => {
    if (node.id === id) return node;
    for (const c of node.children || []) {
      const hit = findById(c, id);
      if (hit) return hit;
    }
    return null;
  };
  const findByText = (node, text) => {
    if (node.textContent === text) return node;
    for (const c of node.children || []) {
      const hit = findByText(c, text);
      if (hit) return hit;
    }
    return null;
  };

  const btnJump = findByText(out, '跳轉到指定時間');
  const btnRel = findByText(out, '增減時間');
  const ttMonth = findById(out, 'tt-month');
  const addSec = findById(out, 'addSeconds');
  assert.ok(btnJump && btnRel && ttMonth && addSec);

  const callsBeforeUiInvalid = sfCalls.length;
  ttMonth.value = '';
  btnJump.onclick();
  addSec.value = 'abc';
  btnRel.onclick();
  assert.equal(sfCalls.length, callsBeforeUiInvalid);

  addSec.value = '15';
  btnRel.onclick();
  assert.deepEqual(toPlain(sfCalls.at(-1)), {
    payload: { year: 0, month: 0, day: 0, hour: 0, min: 0, sec: 15 },
    backward: false,
  });
});

test('Slice 4: CE_hideUiBarToggle does not force-show vanilla hidden HUD elements when disabled', () => {
  const listeners = new Map();
  const toggleCalls = [];
  const elements = {
    'ui-bar-toggle': { id: 'ui-bar-toggle', style: { display: '' } },
    characterTemperature: { id: 'characterTemperature', style: { display: 'none' } },
    'pepper-sprays': { id: 'pepper-sprays', style: { display: 'none' } },
    'condoms-sidebar': { id: 'condoms-sidebar', style: { display: 'none' } },
    'condoms-sidebar-text': { id: 'condoms-sidebar-text', style: { display: 'none' } },
    CE_Toggle: { id: 'CE_Toggle', style: { display: '' } },
    CEstatebox: { id: 'CEstatebox', style: { display: '' } },
  };

  function makeJqCollection(matched) {
    const col = {
      length: matched.length,
      each(cb) {
        matched.forEach((el, idx) => cb.call(el, idx, el));
        return col;
      },
      toggle(show) {
        for (const el of matched) {
          toggleCalls.push([el.id, show]);
          el.style.display = show ? '' : 'none';
        }
        return col;
      },
      hide() {
        return col.toggle(false);
      },
      show() {
        return col.toggle(true);
      },
    };
    matched.forEach((el, idx) => { col[idx] = el; });
    return col;
  }

  const fakeDoc = {
    getElementById: id => elements[id] || null,
  };
  const fakeJq = target => {
    if (typeof target === 'string') {
      const matched = target
        .split(',')
        .map(s => s.trim())
        .filter(s => s.startsWith('#'))
        .map(s => elements[s.slice(1)])
        .filter(Boolean);
      return makeJqCollection(matched);
    }
    if (target && typeof target === 'object' && 'id' in target) {
      return makeJqCollection([target]);
    }
    return {
      on(ev, fn) {
        const type = String(ev).split('.')[0];
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
        return this;
      },
      off() {
        return this;
      },
    };
  };

  const V = {
    CE_hideUiBarToggleEnable: false,
    CE_hideCEToggleDisable: false,
  };

  const host = createFakeHost({
    V,
    document: fakeDoc,
    $: fakeJq,
    jQuery: fakeJq,
    globals: {
      setTimeout: fn => { fn(); return 0; },
    },
  });

  host.runScript('scripts/CE_hideUiBarToggle.js');

  const emit = type => {
    for (const fn of listeners.get(type) || []) fn({ type });
  };

  // 1. Toggle disabled: must NEVER call toggle(true) / show() on vanilla HUD elements
  emit(':passagedisplay');
  assert.equal(toggleCalls.length, 0, 'disabled toggle must not call toggle/show on HUD elements');
  assert.equal(elements.characterTemperature.style.display, 'none');
  assert.equal(elements['pepper-sprays'].style.display, 'none');
  assert.equal(elements['condoms-sidebar'].style.display, 'none');
  assert.equal(elements['condoms-sidebar-text'].style.display, 'none');
  assert.equal(elements['ui-bar-toggle'].style.display, '');

  // 2. Enable hide toggle -> hides visible #ui-bar-toggle, keeps vanilla-hidden elements hidden
  V.CE_hideUiBarToggleEnable = true;
  emit(':passagedisplay');
  assert.equal(elements['ui-bar-toggle'].style.display, 'none');
  assert.equal(elements['pepper-sprays'].style.display, 'none');

  // 3. Disable hide toggle -> restores only #ui-bar-toggle (which CE hid), never force-shows vanilla-hidden HUD elements
  toggleCalls.length = 0;
  V.CE_hideUiBarToggleEnable = false;
  emit(':passagedisplay');
  assert.equal(elements['ui-bar-toggle'].style.display, '');
  assert.equal(elements.characterTemperature.style.display, 'none');
  assert.equal(elements['pepper-sprays'].style.display, 'none');
  assert.equal(elements['condoms-sidebar'].style.display, 'none');
  assert.equal(elements['condoms-sidebar-text'].style.display, 'none');
  assert.equal(
    toggleCalls.some(([id, show]) => id !== 'ui-bar-toggle' && show === true),
    false,
    'vanilla hidden HUD elements must never be shown when disabling toggle',
  );

  // 4. Unready V survives cleanly
  const unreadyHost = createFakeHost({ V: undefined, State: undefined, $: undefined, jQuery: undefined });
  assert.doesNotThrow(() => unreadyHost.runScript('scripts/CE_hideUiBarToggle.js'));
});

function extractCssSelectors(cssText) {
  // Strip block comments cleanly (even if unclosed at EOF)
  const stripped = cssText.replace(/\/\*[\s\S]*?\*\//g, '');
  const selectors = [];

  function walk(block) {
    let i = 0;
    while (i < block.length) {
      const openIdx = block.indexOf('{', i);
      if (openIdx === -1) break;
      const header = block.slice(i, openIdx).trim();
      let depth = 1;
      let j = openIdx + 1;
      while (j < block.length && depth > 0) {
        if (block[j] === '{') depth += 1;
        else if (block[j] === '}') depth -= 1;
        j += 1;
      }
      const body = block.slice(openIdx + 1, j - 1);
      if (header.startsWith('@media') || header.startsWith('@supports')) {
        walk(body);
      } else if (header && !header.startsWith('@')) {
        // Split top-level commas outside () and []
        let cur = '';
        let paren = 0;
        let bracket = 0;
        for (const ch of header) {
          if (ch === '(') paren += 1;
          else if (ch === ')' && paren > 0) paren -= 1;
          else if (ch === '[') bracket += 1;
          else if (ch === ']' && bracket > 0) bracket -= 1;
          if (ch === ',' && paren === 0 && bracket === 0) {
            if (cur.trim()) selectors.push(cur.trim());
            cur = '';
          } else {
            cur += ch;
          }
        }
        if (cur.trim()) selectors.push(cur.trim());
      }
      i = j;
    }
  }

  walk(stripped);
  return selectors;
}

test('Slice 5: css/CE_CSS.css scopes all form rules strictly inside CE containers and preserves portable wardrobe contracts', () => {
  const css = readText('css/CE_CSS.css');
  const selectors = extractCssSelectors(css);
  assert.ok(selectors.length > 0);

  const ceRootPattern = /^(?:\.dol-|\.CE|\.ce-|#CE|#ce-|#mobileStats\s*>|button\.active\.ce-tab-favorite|#customOverlay\[data-overlay="CE)/;
  const unscoped = selectors.filter(sel => !ceRootPattern.test(sel));
  assert.deepEqual(
    unscoped,
    [],
    `Found unscoped CSS selectors in css/CE_CSS.css that leak into DoL vanilla theme: ${unscoped.join(' | ')}`,
  );

  // Required CE scoped form rules exist
  for (const requiredPrefix of [
    '.dol-settings select',
    '.dol-settings input[type="text"]',
    '.dol-settings textarea',
    '#CEstatebox select',
    '#CEstatebox input[type="text"]',
    '#CEstatebox textarea',
    '#CE_settingsDiv select',
    '.CEDISPLAY select',
    '.CE-story-events select',
    '#CE-story-sandbox-bar select',
    '.CE-tab-sorter select',
  ]) {
    assert.equal(selectors.includes(requiredPrefix), true, `missing scoped selector: ${requiredPrefix}`);
  }

  // Existing contracts preserved
  assert.equal(css.includes('.CE-portable-wardrobe-close-btn'), true);
  assert.equal(css.includes('.CE-portable-wardrobe-notice'), true);
  assert.equal(css.includes('.CE-portable-wardrobe-actions'), true);
});

function transpileTwine(expr) {
  let out = '';
  let i = 0;
  let quote = null;
  while (i < expr.length) {
    const ch = expr[i];
    if (quote) {
      out += ch;
      if (ch === '\\' && i + 1 < expr.length) {
        out += expr[i + 1];
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
      i += 1;
      continue;
    }
    const rest = expr.slice(i);
    const varMatch = rest.match(/^(\$|_)([A-Za-z_][A-Za-z0-9_]*)/);
    if (varMatch && (i === 0 || !/[A-Za-z0-9_$]/.test(expr[i - 1]))) {
      const prefix = varMatch[1] === '$' ? '__V' : '__T';
      out += `${prefix}.${varMatch[2]}`;
      i += varMatch[0].length;
      continue;
    }
    const opMatch = rest.match(/^(isnot|is|lte|gte|lt|gt|and|or|not|to)\b/);
    if (opMatch && (i === 0 || !/[A-Za-z0-9_$.]/.test(expr[i - 1]))) {
      const map = {
        isnot: '!==',
        is: '===',
        lte: '<=',
        gte: '>=',
        lt: '<',
        gt: '>',
        and: '&&',
        or: '||',
        not: '!',
        to: '=',
      };
      out += map[opMatch[1]];
      i += opMatch[0].length;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

function evalWidgetLines(source, V, T, extraGlobals = {}) {
  const vm = require('node:vm');
  const ctx = vm.createContext({ __V: V, __T: T, Number, Math, Array, Object, ...extraGlobals });
  const lines = source.split(/\r?\n/);
  const stack = [{ active: true, satisfied: true }];
  const isExecuting = () => stack.every(frame => frame.active);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('<<widget') || line === '<</widget>>') continue;
    const ifMatch = line.match(/^<<if\s+([\s\S]+)>>$/);
    if (ifMatch) {
      const parentActive = isExecuting();
      const cond = parentActive ? Boolean(vm.runInContext(transpileTwine(ifMatch[1]), ctx)) : false;
      stack.push({ active: parentActive && cond, satisfied: cond });
      continue;
    }
    const elseifMatch = line.match(/^<<elseif\s+([\s\S]+)>>$/);
    if (elseifMatch) {
      const top = stack[stack.length - 1];
      const parentActive = stack.slice(0, -1).every(f => f.active);
      if (!parentActive || top.satisfied) {
        top.active = false;
      } else {
        const cond = Boolean(vm.runInContext(transpileTwine(elseifMatch[1]), ctx));
        top.active = cond;
        top.satisfied = cond;
      }
      continue;
    }
    if (line === '<<else>>') {
      const top = stack[stack.length - 1];
      const parentActive = stack.slice(0, -1).every(f => f.active);
      top.active = parentActive && !top.satisfied;
      top.satisfied = true;
      continue;
    }
    if (line === '<</if>>') {
      stack.pop();
      continue;
    }
    if (!isExecuting()) continue;
    const setMatch = line.match(/^<<set\s+([\s\S]+)>>$/);
    if (setMatch) {
      vm.runInContext(transpileTwine(setMatch[1]), ctx);
      continue;
    }
    const npcDmgMatch = line.match(/^<<npcdamage\s+([\s\S]+)>>$/);
    if (npcDmgMatch) {
      const idx = vm.runInContext(transpileTwine(npcDmgMatch[1]), ctx);
      if (V.NPCList?.[idx]) {
        V.NPCList[idx].health -= T.thedamage;
      }
    }
  }
}

test('Slice 6: Widgets_3..Widgets_6 protect user multipliers, prevent negative HP enemy healing, avoid NaN, and preserve vanilla temp vars', () => {
  const boot = readJson('boot.json');
  const tr = boot.addonPlugin.find(p => p.modName === 'TweeReplacer').params;
  const w3Rule = tr.find(r => r.replaceFile === 'addon-replace/Widgets_3.txt');
  const w4Rule = tr.find(r => r.replaceFile === 'addon-replace/Widgets_4.txt');
  const w5Rule = tr.find(r => r.replaceFile === 'addon-replace/Widgets_5.txt');
  const w6Rule = tr.find(r => r.replaceFile === 'addon-replace/Widgets_6.txt');
  assert.ok(w3Rule && w4Rule && w5Rule && w6Rule);

  const w3 = readText('addon-replace/Widgets_3.txt');
  const w4 = readText('addon-replace/Widgets_4.txt');
  const w5 = readText('addon-replace/Widgets_5.txt');
  const w6 = readText('addon-replace/Widgets_6.txt');

  // 1. Widgets_3 & Widgets_4: preserve vanilla _pain, support 0 multiplier, avoid NaN on invalid multiplier
  for (const [label, patch] of [['Widgets_3', w3], ['Widgets_4', w4]]) {
    const V = {
      pain: 10,
      masochism: 0,
      sciencetrait: 0,
      CE_violenceEnabled: true,
      CE_violenceMultiplier: 0.5,
    };
    const T = { violence: 20, painMod: 1, possessMod: 1, clothesMod: 1, pain: 77 };
    evalWidgetLines(patch, V, T);
    assert.equal(V.pain, 20, `${label}: 0.5x of 20 should add 10`);
    assert.equal(T.pain, 77, `${label}: must NOT overwrite vanilla _pain`);

    // 0 multiplier -> 0 added pain
    V.pain = 10;
    V.CE_violenceMultiplier = 0;
    evalWidgetLines(patch, V, T);
    assert.equal(V.pain, 10, `${label}: 0x multiplier must add 0`);

    // Missing / NaN / negative multiplier falls back to 1x (never NaN)
    for (const badMult of [undefined, NaN, 'abc', -2]) {
      V.pain = 10;
      V.CE_violenceMultiplier = badMult;
      evalWidgetLines(patch, V, T);
      assert.equal(Number.isFinite(V.pain), true, `${label}: bad multiplier ${String(badMult)} must not produce NaN`);
      assert.equal(V.pain, 30, `${label}: bad multiplier ${String(badMult)} must fall back to 1x`);
    }

    // Disabled keeps user multiplier intact
    V.pain = 10;
    V.CE_violenceEnabled = false;
    V.CE_violenceMultiplier = 0.2;
    evalWidgetLines(patch, V, T);
    assert.equal(V.pain, 30);
    assert.equal(V.CE_violenceMultiplier, 0.2);
  }

  // 2. Widgets_5 & Widgets_6: coexistence with MapleBirch, multiplier preservation, negative HP no-heal, _d preserved
  const baseDefiance = [
    '<<widget "defiance">>',
    '\t<<if _args[0]>>',
    `\t\t${w5Rule.findString.trim()}`,
    '\t\t<<if $enemyno gte 2>>',
    '\t\t\t<<npcdamage _args[1]>>',
    '\t\t<</if>>',
    `\t\t${w6Rule.findString.trim()}`,
    '\t<</if>>',
    '<</widget>>',
  ].join('\n');

  const mbRegex = /<<widget "defiance">>(?:(?!<<\/widget>>)[\s\S])*?^[\t ]*<<set _thedamage to [^\r\n]*>>[\t ]*$/m;
  const mbAfter = '\n\t\t<<set _thedamage to maplebirch.combat.companions.damage(_thedamage)>>';
  const applyCE = src => src.replace(w5Rule.findString, w5).replace(w6Rule.findString, w6);
  const applyMB = src => src.replace(mbRegex, m => m + mbAfter);

  for (const patched of [applyCE(baseDefiance), applyMB(applyCE(baseDefiance)), applyCE(applyMB(baseDefiance))]) {
    const mbGlobal = { maplebirch: { combat: { companions: { damage: d => d } } } };

    // A) Disabled switch MUST NOT overwrite user's configured $CE_damageMultiplier
    const vOff = {
      physique: 4000,
      enemyno: 1,
      enemyhealth: 100,
      NPCList: [{ health: 100 }],
      CE_damageEnabled: false,
      CE_damageMultiplier: 25,
    };
    const tOff = { args: [1, 0], defiance: 5, d: 'vanilla_d' };
    evalWidgetLines(patched, vOff, tOff, mbGlobal);
    assert.equal(vOff.CE_damageMultiplier, 25, 'disabled switch must preserve user CE_damageMultiplier');
    assert.equal(vOff.enemyhealth, 90, 'base 2 * 5 * 1 = 10 damage when disabled');
    assert.equal(vOff.NPCList[0].health, 90);
    assert.equal(tOff.d, 'vanilla_d', 'must not overwrite vanilla _d temp variable');

    // B) Enabled with undefined/NaN multiplier falls back to 1x (never NaN)
    for (const badMult of [undefined, NaN, 'bad', -3]) {
      const vBad = {
        physique: 4000,
        enemyno: 1,
        enemyhealth: 100,
        NPCList: [{ health: 100 }],
        CE_damageEnabled: true,
        CE_damageMultiplier: badMult,
      };
      evalWidgetLines(patched, vBad, { args: [1, 0], defiance: 5 }, mbGlobal);
      assert.equal(Number.isFinite(vBad.enemyhealth), true);
      assert.equal(vBad.enemyhealth, 90);
    }

    // C) Multi-enemy: negative stored NPC HP must NOT heal $enemyhealth!
    const vNeg = {
      physique: 4000,
      enemyno: 2,
      enemyhealth: 50,
      NPCList: [{ health: 65 }, { health: -15 }],
      CE_damageEnabled: true,
      CE_damageMultiplier: 2,
    };
    evalWidgetLines(patched, vNeg, { args: [1, 1], defiance: 5 }, mbGlobal);
    assert.equal(vNeg.enemyhealth <= 50, true, `negative stored HP must never heal enemy (got ${vNeg.enemyhealth})`);
    assert.equal(vNeg.enemyhealth, 50);

    // D) Multi-enemy: positive stored NPC HP smaller than damage caps enemyhealth loss at NPC's remaining HP
    const vCap = {
      physique: 4000,
      enemyno: 2,
      enemyhealth: 50,
      NPCList: [{ health: 40 }, { health: 10 }],
      CE_damageEnabled: true,
      CE_damageMultiplier: 4,
    };
    evalWidgetLines(patched, vCap, { args: [1, 1], defiance: 5 }, mbGlobal);
    assert.equal(vCap.enemyhealth, 40);
  }
});

test('Slice 7: CE_portableWardrobe aligns clothing shop blocking with CE_fullMapTeleport and checks typeof modSweetAlert2Mod.fire === function', async () => {
  const createPwHost = ({ passage = 'Clothing Shop', swal, combat = 0, withTeleportApi = true } = {}) => {
    const swalCalls = [];
    const V = {
      passage,
      combat,
      wardrobe_location: 'shop_wardrobe',
      safePassage: 'Bedroom',
      CE_LastTab: 'portableWardrobe',
    };
    const host = createFakeHost({
      V,
      passages: ['Bedroom', 'Clothing Shop', 'Forest Shop', 'School Library Shop', 'Adult Shop Store', 'Molestation'],
      setup: { majorAreas: ['Bedroom'] },
      globals: {
        closeOverlay() {},
        updateMoment() {},
        modSweetAlert2Mod: swal !== undefined ? swal : {
          async fire(cfg) {
            swalCalls.push(cfg);
            return { isConfirmed: true };
          },
        },
      },
    });
    host.State.passage = passage;
    if (withTeleportApi) {
      host.runScript('scripts/CE_hostLocationCatalog.js');
      host.runScript('scripts/CE_fullMapTeleport.js');
    }
    host.runScript('scripts/CE_portableWardrobe.js');
    return { host, swalCalls, V };
  };

  // 1. All 4 clothing shops (aligned with CE_fullMapTeleport) are hard-blocked without opening overlay, navigating, or mutating wardrobe_location
  for (const shop of ['Clothing Shop', 'Forest Shop', 'School Library Shop', 'Adult Shop Store']) {
    const { host, swalCalls, V } = createPwHost({ passage: shop });
    await host.setup.CEPortableWardrobe.open({ entry: 'ce' });

    assert.equal(host.setup.CEPortableWardrobe.active, false, `${shop} must not open portable wardrobe`);
    assert.equal(V.wardrobe_location, 'shop_wardrobe', `${shop} must not mutate wardrobe_location`);
    assert.equal(V.CE_LastTab, undefined, `${shop} must clear remembered portableWardrobe tab`);
    assert.deepEqual(host.playedPassages, [], `${shop} must never teleport out`);
    assert.deepEqual(host.wikified, [], `${shop} must never render wardrobe overlay`);
    assert.equal(swalCalls.length, 1);
    assert.equal(swalCalls[0].icon, 'error');
  }

  // 2. Uses shared CEFullMapTeleport.isClothingShop / catalog blacklist when present (e.g. custom shop passage)
  const customHost = createPwHost({ passage: 'Boutique Custom Shop' });
  const origIsClothingShop = customHost.host.setup.CEFullMapTeleport.isClothingShop;
  customHost.host.setup.CEFullMapTeleport.isClothingShop = p => p === 'Boutique Custom Shop' || origIsClothingShop(p);
  await customHost.host.setup.CEPortableWardrobe.open();
  assert.equal(customHost.host.setup.CEPortableWardrobe.active, false);
  assert.equal(customHost.V.wardrobe_location, 'shop_wardrobe');
  assert.equal(customHost.swalCalls.length, 1);
  assert.equal(customHost.swalCalls[0].icon, 'error');

  // 3. Truthy modSweetAlert2Mod without callable .fire does NOT throw TypeError in clothing shop OR restricted passage
  for (const badSwal of [{}, { fire: 'not-a-function' }, { fire: null }]) {
    const shopNoFire = createPwHost({ passage: 'Clothing Shop', swal: badSwal, withTeleportApi: false });
    await assert.doesNotReject(() => shopNoFire.host.setup.CEPortableWardrobe.open());
    assert.equal(shopNoFire.host.setup.CEPortableWardrobe.active, false);
    assert.equal(shopNoFire.V.wardrobe_location, 'shop_wardrobe');

    const molNoFire = createPwHost({ passage: 'Molestation', combat: 1, swal: badSwal });
    await assert.doesNotReject(() => molNoFire.host.setup.CEPortableWardrobe.open());
    assert.equal(molNoFire.host.setup.CEPortableWardrobe.active, true);
  }
});

test('Widgets Dance Audience and Widgets Market patches respect enable switches, avoid NaN, and stay idempotent across re-renders', () => {
  const dancePatch = readText('addon-replace/Widgets Dance Audience.txt');
  const market1Patch = readText('addon-replace/Widgets Market_1.txt');
  const market2Patch = readText('addon-replace/Widgets Market_2.txt');

  // 1. Dance Audience: disabled switch must not multiply $dancetip or reset $dancetip_FIX
  const vDanceOff = { dancetip: 100, mathstrait: 4, dance_reward_swich: 0, dancetip_FIX: 5 };
  evalWidgetLines(dancePatch, vDanceOff, {});
  assert.equal(vDanceOff.dancetip, 200);
  assert.equal(vDanceOff.dancetip_FIX, 5);

  // Enabled with undefined / NaN multiplier falls back safely to 1x
  for (const badFix of [undefined, Number.NaN, 'bad', -2]) {
    const vDanceBad = { dancetip: 100, mathstrait: 4, dance_reward_swich: 1, dancetip_FIX: badFix };
    evalWidgetLines(dancePatch, vDanceBad, {});
    assert.equal(vDanceBad.dancetip, 200);
  }

  // Enabled with valid multiplier scales once
  const vDanceOn = { dancetip: 100, mathstrait: 4, dance_reward_swich: 1, dancetip_FIX: 3 };
  evalWidgetLines(dancePatch, vDanceOn, {});
  assert.equal(vDanceOn.dancetip, 600);

  // 2. Market_1: disabled switch must not multiply $stall_cost or reset $stall_cost_FIX
  const vMarketOff = { stall_cost: 120, black_storeswich: 0, stall_cost_FIX: 4 };
  evalWidgetLines(market1Patch, vMarketOff, {});
  assert.equal(vMarketOff.stall_cost, 120);
  assert.equal(vMarketOff.stall_cost_FIX, 4);

  // Enabled: repeated widget re-renders must NOT compound $stall_cost (100 * 3 = 300, not 900/2700!)
  const vMarketOn = { stall_cost: 100, black_storeswich: 1, stall_cost_FIX: 3 };
  evalWidgetLines(market1Patch, vMarketOn, {});
  assert.equal(vMarketOn.stall_cost, 300);
  evalWidgetLines(market1Patch, vMarketOn, {});
  evalWidgetLines(market1Patch, vMarketOn, {});
  assert.equal(vMarketOn.stall_cost, 300);

  // Adjusting $stall_cost_FIX recomputes from base cost without compounding
  vMarketOn.stall_cost_FIX = 5;
  evalWidgetLines(market1Patch, vMarketOn, {});
  assert.equal(vMarketOn.stall_cost, 500);

  // Turning black store switch off restores base cost cleanly
  vMarketOn.black_storeswich = 0;
  evalWidgetLines(market1Patch, vMarketOn, {});
  assert.equal(vMarketOn.stall_cost, 100);

  // New customer sale with new base cost scales cleanly, and invalid $stall_cost_FIX falls back to 1
  vMarketOn.black_storeswich = 1;
  vMarketOn.stall_cost_FIX = 3;
  vMarketOn.stall_cost = 250;
  evalWidgetLines(market1Patch, vMarketOn, {});
  assert.equal(vMarketOn.stall_cost, 750);

  const vMarketBad = { stall_cost: 100, black_storeswich: 1, stall_cost_FIX: Number.NaN };
  evalWidgetLines(market1Patch, vMarketBad, {});
  assert.equal(vMarketBad.stall_cost, 100);

  // 3. Market_2: falls back to [11, 30] when enabled before UI init ($black_store_FIX_MIN/MAX undefined)
  const randomCalls = [];
  const vMarket2 = {
    black_storeswich: 1,
    stall_amount: 1,
    stall_foodstuff: 'apple',
    foodstuff: { apple: { amount: 5 } },
  };
  evalWidgetLines(market2Patch, vMarket2, {}, {
    random: (min, max) => {
      randomCalls.push([min, max]);
      return min;
    },
  });
  assert.deepEqual(randomCalls, [[11, 30]]);
  assert.equal(vMarket2.stall_amount, 11);
});

test('CE_Time_Event guards NaN/missing body temperature and never pulls V.control downward above 1000', () => {
  const registered = new Map();
  let tempReading = Number.NaN;
  const setCalls = [];
  const mbMod = { name: 'maplebirch', version: '5.6.3' };

  const V = {
    swich_auto_clothes_Warmth: 1,
    swich_extraStatusRestore: true,
    pain: 100,
    arousal: -10,
    tiredness: Number.NaN,
    stress: Infinity,
    trauma: 0,
    control: 1500,
    drunk: 50,
    drugged: 0,
    hallucinogen: 0,
  };

  const host = createFakeHost({
    V,
    globals: {
      modUtils: {
        getLogger: () => ({ log() {}, warn() {}, error() {} }),
        getAnyModByNameNoAlias: name => (name === 'maplebirch' ? mbMod : undefined),
      },
      maplebirch: {
        dynamic: {
          regTimeEvent: (_type, name, cfg) => registered.set(name, cfg.action),
        },
      },
      Weather: {
        BodyTemperature: {
          get: () => tempReading,
          set: val => setCalls.push(val),
        },
      },
    },
  });

  host.runScript('scripts/CE_Time_Event.js');
  const thermo = registered.get('CE_自動調溫');
  const restore = registered.get('CE_額外狀態恢復');
  assert.equal(typeof thermo, 'function');
  assert.equal(typeof restore, 'function');

  // 1. Auto-thermo ignores NaN / undefined / Infinity and missing Weather without throwing or calling set(NaN)
  for (const badTemp of [Number.NaN, undefined, null, Infinity, 'bad']) {
    tempReading = badTemp;
    assert.doesNotThrow(() => thermo());
  }
  assert.deepEqual(setCalls, []);

  tempReading = 35.0;
  thermo();
  tempReading = 39.2;
  thermo();
  assert.deepEqual(setCalls, [36.5, 37.5]);

  const savedWeather = host.context.Weather;
  host.context.Weather = undefined;
  assert.doesNotThrow(() => thermo());
  host.context.Weather = savedWeather;

  // 2. Extra status restore keeps control >= 1000 untouched, leaves NaN/Infinity untouched, and restores normal stats
  restore();
  assert.equal(V.control, 1500, 'control already above 1000 must NOT be pulled downward');
  assert.equal(V.pain, 50);
  assert.equal(V.arousal, -10, 'negative arousal must not be pulled upward');
  assert.equal(Number.isNaN(V.tiredness), true);
  assert.equal(V.stress, Infinity);
  assert.equal(V.drunk, 25);

  // Control below 1000 still restores upward toward 1000
  V.control = 400;
  restore();
  assert.equal(V.control, 700);
});
