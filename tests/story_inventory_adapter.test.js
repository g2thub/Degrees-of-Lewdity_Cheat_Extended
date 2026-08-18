const test = require('node:test');
const assert = require('node:assert/strict');

const inventoryApi = require('../scripts/CE_StoryInventoryAdapter.js');

test('stall selection mirrors the host loop and chooses the last owned foodstuff', () => {
  const inventory = { apple: { amount: 2 }, bread: { amount: 0 }, pear: { amount: 1 } };
  const catalog = { apple: { plural: 'apples' }, bread: { plural: 'loaves' }, pear: { plural: 'pears' } };
  assert.deepEqual(inventoryApi.selectStallSample(inventory, catalog), {
    ok: true,
    selected: { key: 'pear', amount: 1, plural: 'pears' },
  });
});

test('stall transaction is read-only and compensation preserves the exact receipt', () => {
  const inventory = { apple: { amount: 2 }, pear: { amount: 1 } };
  const before = structuredClone(inventory);
  const transaction = inventoryApi.createStallSampleTransaction({
    readInventory: () => inventory,
    readCatalog: () => ({ apple: { plural: 'apples' }, pear: { plural: 'pears' } }),
  });
  assert.equal(transaction.ok, true);
  assert.equal(transaction.changed, false);
  assert.equal(transaction.readOnly, true);
  assert.deepEqual(transaction.writes, []);
  assert.equal(transaction.apply(), true);
  assert.equal(transaction.compensate(), true);
  assert.deepEqual(inventory, before);
});

test('empty inventory fails closed and never manufactures a sample', () => {
  const inventory = { apple: { amount: 0 } };
  const transaction = inventoryApi.createStallSampleTransaction({
    readInventory: () => inventory,
    readCatalog: () => ({ apple: { plural: 'apples' } }),
  });
  assert.equal(transaction.ok, false);
  assert.equal(transaction.diagnostics[0].code, 'foodstuff-sample-unavailable');
  assert.deepEqual(inventory, { apple: { amount: 0 } });
});

test('transaction detects inventory changes before entry or during rollback', () => {
  const inventory = { apple: { amount: 1 } };
  const transaction = inventoryApi.createStallSampleTransaction({
    readInventory: () => inventory,
    readCatalog: () => ({ apple: { plural: 'apples' } }),
  });
  inventory.apple.amount = 0;
  assert.throws(() => transaction.apply(), /inventory changed/);
  assert.throws(() => transaction.compensate(), /inventory changed/);
});

test('browser registration exposes a distinct inventory setup key', () => {
  const root = { setup: {} };
  inventoryApi.register(root);
  assert.equal(root.setup.CEStoryInventoryAdapter, inventoryApi);
});
