const test = require('node:test');
const assert = require('node:assert/strict');

const storyRuntime = require('../scripts/CE_StoryRuntime.js');

function harness(overrides = {}) {
  const V = { money: 100, nested: { stage: 2 } };
  const T = {};
  const active = new Map();
  const installed = [];
  const played = [];
  const env = {
    roots: { V: () => V, T: () => T },
    gameVersion: () => '0.5.10.12',
    passageExists: name => ['Entry', 'Story Start'].includes(name),
    play: name => { played.push(name); },
    passageTitle: value => value,
    on(event, handler) {
      active.set(event, handler);
      installed.push([event, handler]);
    },
    off(event, handler) {
      if (active.get(event) === handler) active.delete(event);
    },
    ...overrides,
  };
  const runtime = storyRuntime.createRuntime(env);
  const emit = (event, passage) => active.get(event)?.(passage);
  const plan = (changes = {}) => ({
    eventId: 'fixture:event',
    gameVersion: '0.5.10.12',
    entryPassage: 'Entry',
    storyStart: 'Story Start',
    allowedPaths: ['V.money', 'V.nested.stage', 'T.phase'],
    writes: [
      { path: 'V.money', value: 120 },
      { path: 'V.nested.stage', value: 3 },
      { path: 'T.phase', value: 0 },
    ],
    assertions: [({ read }) => read('V.money').value === 120],
    ...changes,
  });
  return { V, T, active, installed, played, runtime, emit, plan };
}

test('invalid plans fail before navigation, hooks, or state changes', () => {
  for (const changes of [
    { gameVersion: '0.5.10.11' },
    { gameVersion: '0.5.10.13' },
    { entryPassage: 'Missing' },
    { storyStart: 'Missing' },
    { allowedPaths: ['V.money'], writes: [{ path: 'V.nested.stage', value: 4 }] },
    { allowedPaths: ['V.money'], writes: [{ path: 'V.money' }] },
  ]) {
    const value = harness();
    const before = structuredClone(value.V);
    const result = value.runtime.begin(value.plan(changes));
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'invalid-plan');
    assert.deepEqual(value.V, before);
    assert.deepEqual(value.played, []);
    assert.equal(value.active.size, 0);
    assert.equal(value.runtime.getPending(), null);
  }
});

test('runtime ignores the host version for audited plans', () => {
  for (const hostVersion of ['0.5.10.12', '0.5.10.11', '0.5.11.0', 'bad', '', null, undefined]) {
    const value = harness({ gameVersion: () => hostVersion });
    const result = value.runtime.begin(value.plan());
    assert.equal(result.ok, true, hostVersion);
    assert.deepEqual(value.played, ['Entry'], hostVersion);
    assert.equal(value.runtime.getPending().eventId, 'fixture:event', hostVersion);
    assert.deepEqual(value.V, { money: 100, nested: { stage: 2 } }, hostVersion);
    value.runtime.cancel('matrix-cleanup');
  }
});

test('cancel before passageinit is a zero-write terminal operation', () => {
  const value = harness();
  const before = structuredClone(value.V);
  value.runtime.begin(value.plan());

  const result = value.runtime.cancel('user-cancelled');

  assert.equal(result.reason, 'user-cancelled');
  assert.equal(result.rollback, null);
  assert.deepEqual(value.V, before);
  assert.equal(value.active.size, 0);
  assert.equal(value.runtime.getPending(), null);
});

test('wrong and repeated lifecycle events cannot apply a transaction twice', () => {
  const value = harness();
  value.runtime.begin(value.plan());
  assert.equal(value.emit(':passagestart', 'Entry').status, 'ignored');
  assert.equal(value.emit(':passageinit', 'Other').status, 'ignored');

  assert.equal(value.emit(':passageinit', 'Entry').status, 'prepared');
  value.V.money = 121;
  assert.equal(value.emit(':passageinit', 'Entry').status, 'ignored');
  assert.equal(value.V.money, 121);
  assert.equal(value.emit(':passagedisplay', 'Other').status, 'ignored');
  assert.equal(value.emit(':passagestart', 'Entry').status, 'started');
  assert.equal(value.emit(':passagestart', 'Entry').status, 'ignored');
  assert.equal(value.emit(':passagedisplay', 'Story Start').status, 'committed');
  assert.equal(value.active.size, 0);
});

test('rejected entry callback and thrown story verification rollback and clean hooks', () => {
  for (const changes of [
    { onPassageStart: () => false },
    { verify: () => { throw new Error('render failed'); } },
  ]) {
    const value = harness();
    value.runtime.begin(value.plan(changes));
    value.emit(':passageinit', 'Entry');
    const result = changes.onPassageStart
      ? value.emit(':passagestart', 'Entry')
      : value.emit(':passagedisplay', 'Story Start');

    assert.equal(result.ok, false);
    assert.equal(value.V.money, 100);
    assert.equal(value.V.nested.stage, 2);
    assert.equal(Object.hasOwn(value.T, 'phase'), false);
    assert.equal(value.active.size, 0);
    assert.equal(value.runtime.getPending(), null);
  }
});

test('a chained passage display callback reaches the final native story before commit', () => {
  const value = harness({ passageExists: name => ['Entry', 'Intermediate', 'Story Start'].includes(name) });
  const displayed = [];
  value.runtime.begin(value.plan({
    triggerPassages: ['Entry', 'Intermediate'],
    onPassageDisplay: ({ passage }) => {
      displayed.push(passage);
      if (passage === 'Intermediate') return true;
      return passage === 'Entry' || passage === 'Story Start';
    },
  }));
  value.emit(':passageinit', 'Entry');
  value.emit(':passagestart', 'Entry');
  assert.equal(value.emit(':passagedisplay', 'Intermediate').status, 'ignored');
  assert.equal(value.runtime.getPending().eventId, 'fixture:event');
  assert.equal(value.emit(':passagedisplay', 'Story Start').status, 'committed');
  assert.deepEqual(displayed, ['Intermediate']);
  assert.equal(value.active.size, 0);
});

test('a rejected chained passage callback rolls back and removes lifecycle hooks', () => {
  const value = harness();
  value.runtime.begin(value.plan({ triggerPassages: ['Story Start'], onPassageDisplay: () => false }));
  value.emit(':passageinit', 'Entry');
  value.emit(':passagestart', 'Entry');
  const result = value.emit(':passagedisplay', 'Story Start');
  assert.equal(result.reason, 'passage-display-trigger-rejected');
  assert.equal(value.V.money, 100);
  assert.equal(value.active.size, 0);
  assert.equal(value.runtime.getPending(), null);
});

test('a setter failure in the middle of apply rolls back earlier writes atomically', () => {
  const value = harness();
  Object.defineProperty(value.V.nested, 'stage', {
    configurable: true,
    enumerable: true,
    get: () => 2,
    set: () => { throw new Error('host setter rejected write'); },
  });
  value.runtime.begin(value.plan());

  const result = value.emit(':passageinit', 'Entry');

  assert.equal(result.ok, false);
  assert.equal(result.reason, 'lifecycle-error');
  assert.equal(value.V.money, 100);
  assert.equal(Object.hasOwn(value.T, 'phase'), false);
  assert.equal(value.active.size, 0);
  assert.equal(value.runtime.getPending(), null);
  assert.equal(result.applyRollback.ok, false);
  assert.equal(result.applyRollback.errors[0].path, 'V.nested.stage');
});

test('removed handlers from an old transaction are harmless after a new begin', () => {
  const value = harness();
  value.runtime.begin(value.plan());
  const staleInit = value.installed.find(([event]) => event === ':passageinit')[1];
  value.runtime.cancel();
  value.runtime.begin(value.plan({ eventId: 'fixture:second' }));

  assert.equal(staleInit('Entry').reason, 'stale-transaction');
  assert.equal(value.runtime.getPending().eventId, 'fixture:second');
  assert.equal(value.V.money, 100);
  assert.equal(value.emit(':passageinit', 'Entry').status, 'prepared');
  assert.equal(value.V.money, 120);
});

test('hook cleanup errors cannot leave a completed transaction stuck pending', () => {
  let offCalls = 0;
  const value = harness({
    off() {
      offCalls += 1;
      if (offCalls === 1) throw new Error('event adapter cleanup failed');
    },
  });
  value.runtime.begin(value.plan());

  assert.doesNotThrow(() => value.runtime.cancel('cleanup-test'));
  assert.equal(value.runtime.getPending(), null);
  const result = value.runtime.getLastResult();
  assert.equal(result.reason, 'cleanup-test');
  assert.deepEqual(result.cleanupErrors, [
    { event: ':passageinit', error: 'event adapter cleanup failed' },
  ]);
});
