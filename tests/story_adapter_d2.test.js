const test = require('node:test');
const assert = require('node:assert/strict');

const runtimeApi = require('../scripts/CE_StoryRuntime.js');
const planner = require('../scripts/CE_StoryPlanner_D2_StallRent.js');
const d2 = require('../scripts/CE_StoryAdapter_D2_StallRent.js');
const inventoryApi = require('../scripts/CE_StoryInventoryAdapter.js');

function fixture(changes = {}) {
  const V = {
    money: 1500, exposed: 0, daily: { stallRented: 0 },
    foodstuff: { apple: { amount: 1 } }, ...changes,
  };
  const time = { year: 2026, month: 8, day: 12, hour: 7, minute: 25, second: 30 };
  let follows = 0;
  const adapter = {
    getV: () => V,
    dayState: () => time.hour >= 6 && time.hour < 9 ? 'dawn' : 'day',
    gagged: () => false,
    armsBothBound: () => false,
    hasFoodstuff: () => Object.values(V.foodstuff).some(item => item.amount >= 1),
    inventoryTransaction: () => inventoryApi.createStallSampleTransaction({
      readInventory: () => V.foodstuff,
      readCatalog: () => ({ apple: { plural: 'apples' } }),
    }),
    sourcePriorityClear: () => true,
    chargeMoney(amount) { V.money += amount; },
    followPassageLink(passage) {
      assert.equal(passage, 'Stall Rent');
      follows += 1;
      V.money -= 1500;
      V.daily.stallRented = 1;
      V.stall_money = 0;
      V.stall_stats = {};
      return true;
    },
  };
  const handlers = new Map();
  const runtime = runtimeApi.createRuntime({
    roots: { V: () => V, T: () => ({}) },
    gameVersion: () => '0.5.10.12',
    passageExists: passage => ['Connudatus Street', 'Stall Rent'].includes(passage),
    play() {},
    passageTitle: value => value,
    on(event, handler) { handlers.set(event, handler); },
    off(event, handler) { if (handlers.get(event) === handler) handlers.delete(event); },
  });
  return { V, time, adapter, runtime, follows: () => follows, emit: (event, passage) => handlers.get(event)?.(passage) };
}

test('D2 resolves only dawn and exposure through reversible native transactions', () => {
  const timeTransaction = { ok: true, changed: true, apply() {}, compensate() {} };
  const clothingTransaction = { ok: true, changed: true, apply() {}, compensate() {} };
  const result = d2.resolvePlan({
    dayState: 'day', stallRented: 0, exposed: 1, gagged: false,
    armsBothBound: false, money: 1200, hasFoodstuff: true, sourcePriorityClear: true,
  }, { timeTransaction: () => timeTransaction, clothingTransaction: () => clothingTransaction });
  assert.equal(result.ok, true);
  assert.equal(result.timeTransaction, timeTransaction);
  assert.equal(result.clothingTransaction, clothingTransaction);
  assert.deepEqual(result.writes, [{ path: 'V.money', value: 1500, requirementId: 'money' }]);
});

test('D2 keeps inventory and restraint failures blocked when native remedies exist', () => {
  const result = d2.resolvePlan({
    dayState: 'day', stallRented: 0, exposed: 1, gagged: true,
    armsBothBound: true, money: 1500, hasFoodstuff: false, sourcePriorityClear: true,
  }, {
    timeTransaction: () => ({ ok: true, changed: true, apply() {}, compensate() {} }),
    clothingTransaction: () => ({ ok: true, changed: true, apply() {}, compensate() {} }),
  });
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics.some(item => item.code === 'inventory-adapter-required'), true);
  assert.equal(result.diagnostics.some(item => item.code === 'gag-removal-required'), true);
  assert.equal(result.diagnostics.some(item => item.code === 'arm-restraint-removal-required'), true);
});

test('D2 resolves the sample gate only through a read-only owned-food transaction', () => {
  const inventory = { apple: { amount: 1 } };
  const transaction = inventoryApi.createStallSampleTransaction({
    readInventory: () => inventory,
    readCatalog: () => ({ apple: { plural: 'apples' } }),
  });
  const result = d2.resolvePlan({
    dayState: 'dawn', stallRented: 0, exposed: 0, gagged: false,
    armsBothBound: false, money: 1500, hasFoodstuff: true, sourcePriorityClear: true,
  }, { inventoryTransaction: () => transaction });
  assert.equal(result.ok, true);
  assert.equal(result.inventoryTransaction.selected.key, 'apple');
  assert.equal(result.inventoryTransaction.readOnly, true);
  assert.deepEqual(inventory, { apple: { amount: 1 } });
});

test('D2 reports an empty inventory without creating foodstuff', () => {
  const inventory = { apple: { amount: 0 } };
  const result = d2.resolvePlan({
    dayState: 'dawn', stallRented: 0, exposed: 0, gagged: false,
    armsBothBound: false, money: 1500, hasFoodstuff: false, sourcePriorityClear: true,
  }, {
    inventoryTransaction: () => inventoryApi.createStallSampleTransaction({
      readInventory: () => inventory,
      readCatalog: () => ({ apple: { plural: 'apples' } }),
    }),
  });
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics.some(item => item.code === 'foodstuff-sample-unavailable'), true);
  assert.equal(result.diagnostics.some(item => item.code === 'inventory-adapter-required'), false);
  assert.deepEqual(inventory, { apple: { amount: 0 } });
});

test('D2 dawn transaction targets the same morning or next day and restores exactly', () => {
  assert.deepEqual(d2.nextDawnTarget({ year: 2026, month: 8, day: 12, hour: 5, minute: 30, second: 4 }).target,
    { year: 2026, month: 8, day: 12, hour: 6, minute: 0, second: 0 });
  assert.deepEqual(d2.nextDawnTarget({ year: 2026, month: 8, day: 31, hour: 9, minute: 0, second: 0 }).target,
    { year: 2026, month: 9, day: 1, hour: 6, minute: 0, second: 0 });
  const observed = { year: 2026, month: 8, day: 31, hour: 23, minute: 5, second: 2 };
  const calls = [];
  const transaction = d2.createDawnTransaction({
    readTime: () => ({ ...observed }),
    travelAbsolute: target => calls.push(['apply', { ...target }]),
    restoreAbsolute: target => calls.push(['restore', { ...target }]),
  });
  transaction.apply();
  transaction.compensate();
  assert.deepEqual(calls, [
    ['apply', { year: 2026, month: 9, day: 1, hour: 6, minute: 0, second: 0 }],
    ['restore', observed],
  ]);
});

test('D2 follows the native source link and retains its four success side effects on commit', () => {
  const value = fixture();
  assert.equal(d2.launch({ runtime: value.runtime, adapter: value.adapter }).ok, true);
  value.emit(':passageinit', 'Connudatus Street');
  value.emit(':passagestart', 'Connudatus Street');
  assert.equal(value.emit(':passagedisplay', 'Connudatus Street').status, 'triggered');
  assert.equal(value.follows(), 1);
  assert.deepEqual({
    money: value.V.money, stallRented: value.V.daily.stallRented,
    stallMoney: value.V.stall_money, stallStats: value.V.stall_stats,
  }, { money: 0, stallRented: 1, stallMoney: 0, stallStats: {} });
  assert.equal(value.emit(':passagedisplay', 'Stall Rent').status, 'committed');
});

test('D2 allows DoL 0.5.13.8 stall_lewdity initialization and rolls it back on cancel', () => {
  const value = fixture({ money: 1500 });
  const before = structuredClone(value.V);
  const baseFollow = value.adapter.followPassageLink;
  value.adapter.followPassageLink = passage => {
    baseFollow(passage);
    value.V.daily.stall_lewdity = 0;
    return true;
  };
  assert.equal(d2.launch({ runtime: value.runtime, adapter: value.adapter }).ok, true);
  value.emit(':passageinit', 'Connudatus Street');
  value.emit(':passagestart', 'Connudatus Street');
  assert.equal(value.emit(':passagedisplay', 'Connudatus Street').status, 'triggered');
  assert.equal(value.V.daily.stall_lewdity, 0);
  assert.equal(value.emit(':passagedisplay', 'Stall Rent').status, 'committed');

  const rollbackFixture = fixture({ money: 1200 });
  const beforeRollback = structuredClone(rollbackFixture.V);
  const baseRollbackFollow = rollbackFixture.adapter.followPassageLink;
  rollbackFixture.adapter.followPassageLink = passage => {
    baseRollbackFollow(passage);
    rollbackFixture.V.daily.stall_lewdity = 0;
    return true;
  };
  assert.equal(d2.launch({ runtime: rollbackFixture.runtime, adapter: rollbackFixture.adapter }).ok, true);
  rollbackFixture.emit(':passageinit', 'Connudatus Street');
  rollbackFixture.emit(':passagestart', 'Connudatus Street');
  assert.equal(rollbackFixture.emit(':passagedisplay', 'Connudatus Street').status, 'triggered');
  rollbackFixture.runtime.cancel('target-not-reached');
  assert.deepEqual(rollbackFixture.V, beforeRollback);
  assert.equal(before.daily.stall_lewdity, undefined);
});

test('D2 compensates money, daily and stall initialization when storyStart is not reached', () => {
  const value = fixture({ money: 1200 });
  const before = structuredClone(value.V);
  assert.equal(d2.launch({ runtime: value.runtime, adapter: value.adapter }).ok, true);
  value.emit(':passageinit', 'Connudatus Street');
  value.emit(':passagestart', 'Connudatus Street');
  value.emit(':passagedisplay', 'Connudatus Street');
  assert.equal(value.V.money, 0);
  value.runtime.cancel('target-not-reached');
  assert.deepEqual(value.V, before);
});

test('D2 rolls back dawn, clothing and money if the exact source link is unavailable', () => {
  const value = fixture({ money: 1200, exposed: 1 });
  value.time.hour = 14;
  const beforeV = structuredClone(value.V);
  const beforeTime = { ...value.time };
  value.adapter.timeTransaction = () => ({
    ok: true, changed: true,
    apply() { value.time.hour = 6; value.time.minute = 0; },
    compensate() { Object.assign(value.time, beforeTime); },
  });
  value.adapter.clothingTransaction = () => ({
    ok: true, changed: true,
    apply() { value.V.exposed = 0; },
    compensate() { value.V.exposed = 1; },
  });
  value.adapter.followPassageLink = () => { throw new Error('expected exactly one source link; found 0'); };
  assert.equal(d2.launch({ runtime: value.runtime, adapter: value.adapter }).ok, true);
  value.emit(':passageinit', 'Connudatus Street');
  value.emit(':passagestart', 'Connudatus Street');
  const result = value.emit(':passagedisplay', 'Connudatus Street');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'lifecycle-error');
  assert.deepEqual(value.V, beforeV);
  assert.deepEqual(value.time, beforeTime);
});

test('D2 planner and browser facade use distinct setup keys', () => {
  const root = { setup: {} };
  planner.register(root);
  d2.register(root);
  assert.equal(root.setup.CEStoryPlannerD2StallRent, planner);
  assert.equal(typeof root.setup.CEStoryD2StallRent.inspect, 'function');
  assert.equal(typeof root.setup.CEStoryD2StallRent.launch, 'function');
});

test('D2 browser source priority check preserves deterministic enclosing diversions', () => {
  const root = {
    V: {
      stress: 100, stressmax: 100, possessed: 0, bartend_info: 0,
      per_npc: {}, eventforced: 0, eventskip: 0, worn: { face: { type: [] } },
      foodstuff: { apple: { amount: 1 } },
    },
    C: { npc: { Darryl: { love: 0 } } },
  };
  assert.equal(d2.browserAdapter(root).sourcePriorityClear(), false);
  root.V.stress = 0;
  assert.equal(d2.browserAdapter(root).sourcePriorityClear(), true);
  root.V.eventforced = 1;
  assert.equal(d2.browserAdapter(root).sourcePriorityClear(), false);
});

test('D2 browser restraint checks mirror host includes semantics and fail closed without APIs', () => {
  const root = { V: { worn: { face: { type: 'cloth_gag' } }, foodstuff: {} } };
  let adapter = d2.browserAdapter(root);
  assert.equal(adapter.gagged(), true);
  assert.equal(adapter.armsBothBound(), null);
  root.V.worn.face.type = ['mask', 'gag'];
  root.pcAreArmsBound = side => side === 'both';
  adapter = d2.browserAdapter(root);
  assert.equal(adapter.gagged(), true);
  assert.equal(adapter.armsBothBound(), true);
});
