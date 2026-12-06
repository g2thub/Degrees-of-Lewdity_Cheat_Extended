const test = require('node:test');
const assert = require('node:assert/strict');
const clothing = require('../scripts/CE_StoryClothingAdapter.js');

const naked = () => ({ name: 'naked', type: ['naked'], exposed: 2, cursed: 0 });
const garment = (name, extra = {}) => ({ name, type: [], exposed: 0, cursed: 0, ...extra });

function harness(overrides = {}) {
  const state = {
    worn: {
      over_upper: naked(), upper: naked(), under_upper: naked(),
      over_lower: naked(), lower: naked(), under_lower: naked(), feet: naked(),
    },
    wardrobe: {
      over_upper: [garment('coat')], upper: [], under_upper: [],
      over_lower: [garment('trousers')], lower: [], under_lower: [], feet: [],
    },
    store: { upper: [] }, wet: { upperwetstage: 2 }, exposed: 1, exposedRaw: 1,
  };
  const clone = value => clothing.cloneValue(value);
  let snapshot = null;
  const host = {
    readSnapshot: () => { snapshot = clone(state); return clone(state); },
    restoreSnapshot: saved => { Object.keys(state).forEach(key => delete state[key]); Object.assign(state, clone(saved)); },
    listWardrobe: slot => clone(state.wardrobe[slot] || []),
    readWorn: () => state.worn,
    wearFromWardrobe: (slot, index) => {
      const item = state.wardrobe[slot].splice(index, 1)[0];
      state.wardrobe[slot].push(state.worn[slot]);
      state.worn[slot] = { ...item, lastTaken: 'wardrobe' };
      state.wet.upperwetstage = 0;
    },
    recalculateExposure: () => {
      const upper = ['over_upper', 'upper', 'under_upper'].some(slot => state.worn[slot].exposed === 0);
      const lower = ['over_lower', 'lower', 'under_lower'].some(slot => state.worn[slot].exposed === 0);
      state.exposed = upper && lower ? 0 : 1;
      state.exposedRaw = state.exposed;
    },
    readExposure: () => ({ exposed: state.exposed, exposedRaw: state.exposedRaw }),
    ...overrides,
  };
  return { state, host, original: () => snapshot };
}

test('plans wardrobe-owned upper and lower coverage without writing derived exposure', () => {
  const { host } = harness();
  const result = clothing.createTransaction(host);
  assert.equal(result.ok, true);
  assert.equal(result.changed, true);
  assert.deepEqual(result.selections.map(item => item.slot), ['over_upper', 'over_lower']);
  assert.deepEqual(result.writes, []);
});

test('already conservative derived exposure does not require a wardrobe mutation', () => {
  let nativeCalls = 0;
  const { state, host } = harness({ wearFromWardrobe: () => { nativeCalls += 1; } });
  state.exposed = 0;
  state.exposedRaw = 0;
  const result = clothing.createTransaction(host);
  assert.equal(result.ok, true);
  assert.equal(result.changed, false);
  assert.equal(nativeCalls, 0);
});

test('native wear is reversible across worn, wardrobe, store, and wet state', () => {
  const { state, host } = harness();
  const before = clothing.cloneValue(state);
  const result = clothing.createTransaction(host);
  assert.equal(result.apply(), true);
  assert.equal(state.exposed, 0);
  assert.equal(state.exposedRaw, 0);
  assert.notDeepEqual(state, before);
  result.compensate();
  assert.deepEqual(state, before);
});

test('a failed exposure recheck immediately restores the full snapshot', () => {
  const { state, host } = harness({
    recalculateExposure: () => { state.exposed = 0; state.exposedRaw = 1; },
  });
  const before = clothing.cloneValue(state);
  const result = clothing.createTransaction(host);
  assert.throws(() => result.apply(), error => error.code === 'exposure-recheck-failed');
  assert.deepEqual(state, before);
});

test('cursed affected slots are refused before invoking the native bridge', () => {
  let nativeCalls = 0;
  const { state, host } = harness({ wearFromWardrobe: () => { nativeCalls += 1; } });
  state.worn.over_upper.cursed = 1;
  const result = clothing.createTransaction(host);
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics[0].code, 'cursed-clothing-conflict');
  assert.equal(nativeCalls, 0);
});

test('cursed companion slots of an outfit are refused', () => {
  const { state, host } = harness();
  state.wardrobe.over_upper = [garment('dress', { outfitPrimary: { over_lower: 'dress skirt' } })];
  state.wardrobe.over_lower = [];
  state.worn.over_lower.cursed = 1;
  const result = clothing.createTransaction(host);
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics[0].code, 'cursed-clothing-conflict');
});

test('missing inventory returns the typed conservative-outfit diagnostic', () => {
  const { state, host } = harness();
  state.wardrobe.over_lower = [];
  const result = clothing.createTransaction(host);
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics[0].code, 'no-reversible-conservative-outfit');
  assert.deepEqual(result.diagnostics[0].missingCoverage, ['lower']);
});

test('broken, naked, and cursed wardrobe items are never candidates', () => {
  const { state, host } = harness();
  state.wardrobe.over_lower = [
    garment('torn', { type: ['broken'] }),
    garment('curse', { cursed: 1 }),
    naked(),
  ];
  const result = clothing.createTransaction(host);
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics[0].code, 'no-reversible-conservative-outfit');
});

test('required slot predicates support native heel selection alongside coverage', () => {
  const { state, host } = harness();
  state.wardrobe.feet = [garment('court heels', { type: ['heels'] })];
  const result = clothing.createTransaction(host, {
    requiredItems: [{ id: 'heels', slot: 'feet', test: item => item?.type?.includes('heels') }],
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.selections.map(item => item.slot), ['over_upper', 'over_lower', 'feet']);
});

test('native host rejection restores ownership and reports a typed error', () => {
  const { state, host } = harness({ wearFromWardrobe: () => undefined });
  const before = clothing.cloneValue(state);
  const result = clothing.createTransaction(host);
  assert.throws(() => result.apply(), error => error.code === 'native-clothing-rejected');
  assert.deepEqual(state, before);
});

test('missing bridge operations return a typed availability diagnostic', () => {
  const result = clothing.createTransaction({});
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics[0].code, 'native-clothing-api-unavailable');
  assert.equal(result.diagnostics[0].operation, 'readSnapshot');
});

test('Slice 3 (#58): browserHost fails closed at inspect time when Wikifier or exposure() is missing', () => {
  const baseV = {
    worn: {
      over_upper: naked(), upper: naked(), under_upper: naked(),
      over_lower: naked(), lower: naked(), under_lower: naked(), feet: naked(),
    },
    wardrobe: {
      over_upper: [garment('coat')], upper: [], under_upper: [],
      over_lower: [garment('trousers')], lower: [], under_lower: [], feet: [],
    },
    exposed: 1,
    exposedRaw: 1,
  };

  // Missing Wikifier.wikifyEval -> wearFromWardrobe is null & createTransaction fails closed
  const noWikiHost = clothing.browserHost({
    V: clothing.cloneValue(baseV),
    exposure: () => {},
  });
  assert.equal(noWikiHost.wearFromWardrobe, null);
  const noWikiTx = clothing.createTransaction(noWikiHost);
  assert.equal(noWikiTx.ok, false);
  assert.equal(noWikiTx.diagnostics[0].code, 'native-clothing-api-unavailable');
  assert.equal(noWikiTx.diagnostics[0].operation, 'wearFromWardrobe');

  // Missing exposure() -> recalculateExposure is null & createTransaction fails closed with native-exposure-api-unavailable
  const noExposureHost = clothing.browserHost({
    V: clothing.cloneValue(baseV),
    Wikifier: { wikifyEval: () => {} },
  });
  assert.equal(noExposureHost.recalculateExposure, null);
  const noExpTx = clothing.createTransaction(noExposureHost);
  assert.equal(noExpTx.ok, false);
  assert.equal(noExpTx.diagnostics[0].code, 'native-exposure-api-unavailable');
  assert.equal(noExpTx.diagnostics[0].operation, 'recalculateExposure');
});

test('Phase 2A: browserHost uses <<exposure>> macro fallback for recalculateExposure and restoreSnapshot when window.exposure is absent', () => {
  const macroCalls = [];
  const baseV = {
    worn: {
      over_upper: naked(), upper: naked(), under_upper: naked(),
      over_lower: naked(), lower: naked(), under_lower: naked(), feet: naked(),
    },
    wardrobe: {
      over_upper: [], upper: [], under_upper: [],
      over_lower: [], lower: [], under_lower: [], feet: [garment('high heel ankle boots')],
    },
    exposed: 2,
    exposedRaw: 2,
  };
  const macroHost = clothing.browserHost({
    V: baseV,
    Macro: { has: name => name === 'exposure' },
    Wikifier: {
      wikifyEval(code) {
        macroCalls.push(code);
        if (code === '<<exposure>>') {
          baseV.exposed = 0;
          baseV.exposedRaw = 0;
        }
      },
    },
  });
  assert.equal(typeof macroHost.recalculateExposure, 'function');
  const snap = macroHost.readSnapshot();
  macroHost.recalculateExposure();
  assert.equal(macroCalls.includes('<<exposure>>'), true);
  assert.equal(baseV.exposed, 0);
  macroCalls.length = 0;
  assert.equal(macroHost.restoreSnapshot(snap), true);
  assert.deepEqual(macroCalls, ['<<exposure>>']);
});
