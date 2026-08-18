const test = require('node:test');
const assert = require('node:assert/strict');
const adapter = require('../scripts/CE_StoryHighRiskAdapter.js');

function fixture() {
  const state = {
    pregnancyStats: { weeks: 39, active: true },
    children: [{ name: 'before' }],
    babyCount: 1,
  };
  const nativeCalls = [];
  let guardCalls = 0;
  return {
    state,
    nativeCalls,
    get guardCalls() { return guardCalls; },
    readState: path => structuredClone(state[path]),
    writeState: (path, value) => { state[path] = structuredClone(value); },
    runWithExternalWritesBlocked: callback => { guardCalls += 1; return callback(); },
    executeNative: trigger => {
      nativeCalls.push(trigger);
      if (trigger === 'Birth Event') {
        state.pregnancyStats = { weeks: 0, active: false };
        state.children.push({ name: 'after' });
        state.babyCount += 1;
      }
      return trigger;
    },
  };
}

test('pure narrative endings run only behind an external-write guard', () => {
  const host = fixture();
  const tx = adapter.createTransaction(host, {
    kind: 'narrative-ending', nativeTrigger: 'Robin Marriage', terminal: false,
    statePaths: [], externalWrites: [],
  });
  assert.equal(tx.ok, true);
  assert.equal(tx.apply(), 'Robin Marriage');
  assert.equal(host.guardCalls, 1);
  assert.deepEqual(host.nativeCalls, ['Robin Marriage']);
  assert.equal(tx.compensate(), true);
  assert.equal(tx.compensate(), false);
});

test('pregnancy event restores the complete declared state atomically', () => {
  const host = fixture();
  const before = structuredClone(host.state);
  const tx = adapter.createTransaction(host, {
    kind: 'pregnancy-event', nativeTrigger: 'Birth Event', terminal: false,
    statePaths: ['pregnancyStats', 'children', 'babyCount'], externalWrites: [],
  });
  assert.equal(tx.ok, true);
  tx.apply();
  assert.equal(host.state.babyCount, 2);
  assert.equal(tx.compensate(), true);
  assert.deepEqual(host.state, before);
});

for (const [profile, weeks, children] of [
  ['new', 0, []],
  ['early', 8, []],
  ['mid', 20, [{ name: 'older' }]],
  ['late', 39, [{ name: 'older' }, { name: 'younger' }]],
]) {
  test(`pregnancy rollback is exact for ${profile} fixture`, () => {
    const host = fixture();
    host.state.pregnancyStats = { weeks, active: weeks > 0 };
    host.state.children = structuredClone(children);
    host.state.babyCount = children.length;
    const before = structuredClone(host.state);
    const tx = adapter.createTransaction(host, {
      kind: 'pregnancy-event', nativeTrigger: 'Birth Event', terminal: false,
      statePaths: ['pregnancyStats', 'children', 'babyCount'], externalWrites: [],
    });
    assert.equal(tx.ok, true);
    tx.apply();
    assert.equal(tx.compensate(), true);
    assert.deepEqual(host.state, before);
  });
}

test('terminal endings and every declared external write fail closed', () => {
  const host = fixture();
  const tx = adapter.createTransaction(host, {
    kind: 'narrative-ending', nativeTrigger: 'Terminal Ending', terminal: true,
    statePaths: [], externalWrites: ['localStorage:ending'],
  });
  assert.equal(tx.ok, false);
  assert.deepEqual(tx.diagnostics.map(row => row.code), [
    'terminal-ending-prohibited', 'external-writes-prohibited',
  ]);
  assert.deepEqual(host.nativeCalls, []);
});

test('pregnancy contracts reject partial or unknown state inventories', () => {
  const host = fixture();
  assert.equal(adapter.createTransaction(host, {
    kind: 'pregnancy-event', nativeTrigger: 'Birth Event', terminal: false,
    statePaths: [], externalWrites: [],
  }).diagnostics[0].code, 'pregnancy-state-inventory-empty');
  assert.equal(adapter.createTransaction(host, {
    kind: 'pregnancy-event', nativeTrigger: 'Birth Event', terminal: false,
    statePaths: ['saveMetadata'], externalWrites: [],
  }).diagnostics[0].code, 'pregnancy-state-path-unapproved');
});

test('apply is one-shot and snapshots are insulated from host mutation', () => {
  const host = fixture();
  const tx = adapter.createTransaction(host, {
    kind: 'pregnancy-event', nativeTrigger: 'Birth Event', terminal: false,
    statePaths: ['pregnancyStats'], externalWrites: [],
  });
  host.state.pregnancyStats.weeks = 1;
  assert.equal(tx.snapshot.pregnancyStats.weeks, 39);
  tx.apply();
  assert.throws(() => tx.apply(), /already-applied/);
});
