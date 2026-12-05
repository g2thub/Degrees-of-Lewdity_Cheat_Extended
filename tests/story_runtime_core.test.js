const test = require('node:test');
const assert = require('node:assert/strict');

const storyRuntime = require('../scripts/CE_StoryRuntime.js');
const versionPolicy = require('../scripts/CE_StoryVersionPolicy.js');

function fixture(options = {}) {
  const V = { money: 100, nested: { stage: 2 }, unchanged: ['a'] };
  const T = {};
  const handlers = new Map();
  const played = [];
  const env = {
    roots: { V: () => V, T: () => T },
    gameVersion: () => '0.5.10.12',
    passageExists: name => ['Entry', 'Start'].includes(name),
    play: name => { played.push(name); },
    passageTitle: value => value,
    on(event, handler) { handlers.set(event, handler); },
    off(event, handler) { if (handlers.get(event) === handler) handlers.delete(event); },
    ...options,
  };
  const runtime = storyRuntime.createRuntime(env);
  const emit = (event, passage) => handlers.get(event)?.(passage);
  const plan = {
    eventId: 'test:event',
    gameVersion: '0.5.10.12',
    entryPassage: 'Entry',
    storyStart: 'Start',
    allowedPaths: ['V.money', 'V.nested.stage', 'T.phase'],
    writes: [
      { path: 'V.money', value: 120 },
      { path: 'V.nested.stage', value: 3 },
      { path: 'T.phase', value: 0 },
    ],
    onPassageStart: () => true,
    verify: () => true,
  };
  return { V, T, handlers, played, runtime, emit, plan };
}

test('begin registers pending and hooks before lifecycle writes', () => {
  const value = fixture();
  const before = structuredClone(value.V);

  const begin = value.runtime.begin(value.plan);
  assert.equal(begin.ok, true);
  assert.equal(begin.recoveryPolicy, 'history-first');
  assert.deepEqual(value.V, before);
  assert.equal(value.played[0], 'Entry');
  assert.deepEqual([...value.handlers.keys()].sort(), [...storyRuntime.LIFECYCLE_EVENTS].sort());
  assert.equal(value.runtime.getPending().recoveryPolicy, 'history-first');

  value.emit(':passageinit', 'Other');
  assert.deepEqual(value.V, before);
  value.emit(':passageinit', 'Entry');
  assert.equal(value.V.money, 120);
  assert.equal(value.T.phase, 0);
});

test('recovery policy defaults to history-first and is preserved on terminal results', () => {
  const value = fixture();
  value.runtime.begin(value.plan);
  value.emit(':passageinit', 'Entry');

  const result = value.runtime.cancel('history-first-cancel');

  assert.equal(result.recoveryPolicy, 'history-first');
  assert.equal(value.runtime.getPending(), null);
  assert.equal(value.handlers.size, 0);
});

test('unsupported recovery policy fails before navigation or hook installation', () => {
  const value = fixture();

  const result = value.runtime.begin({ ...value.plan, recoveryPolicy: 'full-compensation' });

  assert.equal(result.ok, false);
  assert.equal(result.reason, 'invalid-plan');
  assert.match(result.error, /unsupported recovery policy/);
  assert.deepEqual(value.played, []);
  assert.equal(value.handlers.size, 0);
  assert.equal(value.runtime.getPending(), null);
});

test('allowlist preflight rejects unsafe, duplicate and parent-child writes atomically', () => {
  const value = fixture();
  const cases = [
    { allowedPaths: ['V.money'], writes: [{ path: 'V.nested.stage', value: 4 }] },
    { allowedPaths: ['V.money'], writes: [{ path: 'V.__proto__.x', value: 1 }] },
    { allowedPaths: ['V.money'], writes: [{ path: 'V.money', value: 1 }, { path: 'V.money', value: 2 }] },
    {
      allowedPaths: ['V.nested', 'V.nested.stage'],
      writes: [{ path: 'V.nested', value: {} }, { path: 'V.nested.stage', value: 4 }],
    },
  ];
  for (const changes of cases) {
    const plan = { ...value.plan, ...changes };
    assert.equal(value.runtime.begin(plan).ok, false);
    assert.equal(value.V.money, 100);
    assert.equal(value.runtime.getPending(), null);
  }
});

test('post-apply assertion failure restores values and removes new paths', () => {
  const value = fixture();
  value.plan.assertions = [
    ({ read }) => read('V.money').value === 999,
    () => ['still-missing'],
  ];
  value.runtime.begin(value.plan);

  value.emit(':passageinit', 'Entry');

  assert.equal(value.V.money, 100);
  assert.equal(value.V.nested.stage, 2);
  assert.equal(Object.hasOwn(value.T, 'phase'), false);
  assert.equal(value.runtime.getPending(), null);
  assert.equal(value.handlers.size, 0);
  assert.equal(value.runtime.getLastResult().reason, 'post-apply-validation');
});

test('successful display commits writes and one-shot hooks are cleaned', () => {
  const value = fixture();
  value.runtime.begin(value.plan);
  value.emit(':passageinit', 'Entry');
  value.emit(':passagestart', 'Entry');
  value.emit(':passagedisplay', 'Start');

  assert.equal(value.V.money, 120);
  assert.equal(value.runtime.getPending(), null);
  assert.equal(value.handlers.size, 0);
  assert.equal(value.runtime.getLastResult().status, 'committed');
  assert.equal(value.runtime.getLastResult().recoveryPolicy, 'history-first');
  assert.equal(value.runtime.rollback().status, 'no-pending-transaction');
  assert.equal(value.V.money, 120);
});

test('conditional rollback preserves host changes after apply', () => {
  const value = fixture();
  value.runtime.begin(value.plan);
  value.emit(':passageinit', 'Entry');
  value.V.money = 777;

  const result = value.runtime.rollback('test-failure');

  assert.equal(value.V.money, 777);
  assert.deepEqual(result.rollback.conflicts, ['V.money']);
  assert.equal(value.V.nested.stage, 2);
  assert.equal(Object.hasOwn(value.T, 'phase'), false);
  assert.equal(value.handlers.size, 0);
});

test('pending and reads do not expose mutable runtime state', () => {
  const value = fixture();
  value.runtime.begin(value.plan);
  const pending = value.runtime.getPending();
  value.plan.writes[0].value = 999;
  assert.throws(() => { pending.appliedPaths.push('V.other'); }, TypeError);

  value.emit(':passageinit', 'Entry');
  assert.equal(value.V.money, 120);
  const read = value.runtime.read('V.unchanged');
  read.value.push('b');
  assert.deepEqual(value.V.unchanged, ['a']);
  assert.deepEqual(value.runtime.read('V.missing'), { exists: false, value: undefined });
});

test('navigation failure and second begin cannot leak or replace transactions', () => {
  const failed = fixture({ play: () => { throw new Error('navigation failed'); } });
  assert.equal(failed.runtime.begin(failed.plan).reason, 'navigation-error');
  assert.equal(failed.runtime.getPending(), null);
  assert.equal(failed.handlers.size, 0);

  const active = fixture();
  const first = active.runtime.begin(active.plan);
  const second = active.runtime.begin({ ...active.plan, eventId: 'other' });
  assert.equal(first.ok, true);
  assert.equal(second.reason, 'transaction-pending');
  assert.equal(active.runtime.getPending().eventId, 'test:event');
});

test('an explicit navigation rejection compensates pre-navigation work and clears hooks', () => {
  let compensated = 0;
  const value = fixture({ play: () => false });
  value.plan.beforeNavigation = context => {
    context.registerCompensation(() => { compensated += 1; });
    return true;
  };

  const result = value.runtime.begin(value.plan);

  assert.equal(result.ok, false);
  assert.equal(result.reason, 'navigation-error');
  assert.match(result.error, /navigation adapter rejected/);
  assert.equal(result.recoveryPolicy, 'history-first');
  assert.equal(compensated, 1);
  assert.equal(value.runtime.getPending(), null);
  assert.equal(value.handlers.size, 0);
});

test('a pre-navigation rejection compensates and clears pending lifecycle state', () => {
  let compensated = 0;
  const value = fixture();
  value.plan.beforeNavigation = context => {
    assert.equal(context.recoveryPolicy, 'history-first');
    context.registerCompensation(() => { compensated += 1; });
    return false;
  };

  const result = value.runtime.begin(value.plan);

  assert.equal(result.reason, 'pre-navigation-rejected');
  assert.equal(result.recoveryPolicy, 'history-first');
  assert.equal(compensated, 1);
  assert.deepEqual(value.played, []);
  assert.equal(value.runtime.getPending(), null);
  assert.equal(value.handlers.size, 0);
});

test('a stale lifecycle callback cannot retain or cancel a newer transaction', () => {
  const value = fixture();
  value.runtime.begin(value.plan);
  const staleInit = value.handlers.get(':passageinit');
  value.runtime.cancel('superseded');

  assert.equal(value.runtime.getPending(), null);
  assert.equal(value.handlers.size, 0);
  assert.equal(staleInit('Entry').reason, 'stale-transaction');
  assert.equal(value.runtime.getPending(), null);
  assert.equal(value.handlers.size, 0);

  value.runtime.begin({ ...value.plan, eventId: 'test:new-event' });
  const current = value.runtime.getPending();
  assert.equal(staleInit('Entry').reason, 'stale-transaction');
  assert.equal(value.runtime.getPending().token, current.token);
  assert.equal(value.handlers.size, storyRuntime.LIFECYCLE_EVENTS.length);
  value.runtime.cancel('test-cleanup');
  assert.equal(value.runtime.getPending(), null);
  assert.equal(value.handlers.size, 0);
});

test('launch watchdog rolls back a stalled transaction and clears its hooks', () => {
  const timers = [];
  const cleared = [];
  const value = fixture({
    launchTimeoutMs: 500,
    setTimer(handler, delay) { timers.push({ handler, delay }); return timers.length; },
    clearTimer(handle) { cleared.push(handle); },
  });
  value.runtime.begin(value.plan);
  value.emit(':passageinit', 'Entry');
  assert.equal(value.V.money, 120);
  assert.equal(timers.length, 1);
  assert.equal(timers[0].delay, 500);

  timers[0].handler();

  assert.equal(value.V.money, 100);
  assert.equal(value.runtime.getPending(), null);
  assert.equal(value.handlers.size, 0);
  assert.deepEqual(cleared, [1]);
  assert.equal(value.runtime.getLastResult().reason, 'launch-timeout');
});

test('a completed transaction clears its watchdog before it can fire', () => {
  const timers = [];
  const cleared = [];
  const value = fixture({
    launchTimeoutMs: 500,
    setTimer(handler) { timers.push(handler); return 8; },
    clearTimer(handle) { cleared.push(handle); },
  });
  value.runtime.begin(value.plan);
  value.emit(':passageinit', 'Entry');
  value.emit(':passagestart', 'Entry');
  value.emit(':passagedisplay', 'Start');
  assert.deepEqual(cleared, [8]);
  timers[0]();
  assert.equal(value.runtime.getLastResult().status, 'committed');
  assert.equal(value.V.money, 120);
});

test('pre-navigation compensation runs when navigation fails', () => {
  const value = fixture({ play: () => { throw new Error('navigation failed'); } });
  let applied = 0;
  let compensated = 0;
  value.plan.beforeNavigation = context => {
    applied += 1;
    context.registerCompensation(() => { compensated += 1; });
    return true;
  };
  const result = value.runtime.begin(value.plan);
  assert.equal(result.reason, 'navigation-error');
  assert.equal(applied, 1);
  assert.equal(compensated, 1);
  assert.equal(value.runtime.getPending(), null);
});

test('no-op writes are omitted from rollback receipt', () => {
  const value = fixture();
  value.plan.writes = [{ path: 'V.money', value: 100 }];
  value.plan.allowedPaths = ['V.money'];
  value.runtime.begin(value.plan);
  value.emit(':passageinit', 'Entry');

  assert.deepEqual(value.runtime.getPending().appliedPaths, []);
  assert.equal(value.runtime.cancel().rollback, null);
});

test('mid-apply setter failure restores prior writes and always clears hooks', () => {
  const value = fixture();
  Object.defineProperty(value.V.nested, 'stage', {
    configurable: true,
    enumerable: true,
    get: () => 2,
    set: () => { throw new Error('blocked setter'); },
  });
  value.runtime.begin(value.plan);

  value.emit(':passageinit', 'Entry');

  assert.equal(value.V.money, 100);
  assert.equal(value.runtime.getPending(), null);
  assert.equal(value.handlers.size, 0);
  assert.equal(value.runtime.getLastResult().reason, 'lifecycle-error');
});

test('rollback continues after one restore setter fails and reports diagnostics', () => {
  const value = fixture();
  value.runtime.begin(value.plan);
  value.emit(':passageinit', 'Entry');
  Object.defineProperty(value.V, 'money', {
    configurable: true,
    enumerable: true,
    get: () => 120,
    set: () => { throw new Error('restore blocked'); },
  });

  const result = value.runtime.rollback('forced');

  assert.equal(result.rollback.ok, false);
  assert.equal(result.rollback.errors[0].path, 'V.money');
  assert.equal(value.V.nested.stage, 2);
  assert.equal(Object.hasOwn(value.T, 'phase'), false);
  assert.equal(value.runtime.getPending(), null);
  assert.equal(value.handlers.size, 0);
});

test('entry display callback can synchronously navigate and commit the target', () => {
  const value = fixture();
  value.plan.onEntryDisplay = () => {
    value.emit(':passageinit', 'Start');
    value.emit(':passagestart', 'Start');
    value.emit(':passagedisplay', 'Start');
    return true;
  };
  value.runtime.begin(value.plan);
  value.emit(':passageinit', 'Entry');
  value.emit(':passagestart', 'Entry');

  const result = value.emit(':passagedisplay', 'Entry');

  assert.equal(result.status, 'committed');
  assert.equal(value.runtime.getPending(), null);
  assert.equal(value.handlers.size, 0);
});

test('trigger restorer failures are diagnosed while ordinary receipt rollback continues', () => {
  const value = fixture();
  value.plan.triggerAllowedPaths = ['V.money'];
  value.plan.onEntryDisplay = context => context.applyTriggerAction(
    ['V.money'],
    () => { value.V.money = 80; },
    { 'V.money': () => { throw new Error('money API rollback failed'); } }
  );
  value.runtime.begin(value.plan);
  value.emit(':passageinit', 'Entry');
  value.emit(':passagestart', 'Entry');
  value.emit(':passagedisplay', 'Entry');

  const result = value.runtime.cancel('forced-trigger-rollback');

  assert.equal(result.rollback.ok, false);
  assert.deepEqual(result.rollback.errors, [
    { path: 'V.money', error: 'money API rollback failed' },
  ]);
  assert.deepEqual(result.rollback.conflicts, ['V.money']);
  assert.equal(value.V.nested.stage, 2);
  assert.equal(Object.hasOwn(value.T, 'phase'), false);
  assert.equal(value.runtime.getPending(), null);
});

test('browser environment resolves Story and Engine from the SugarCube namespace', () => {
  const played = [];
  const root = {
    StartConfig: { version: '0.5.10.13' },
    setup: { CEStoryVersionPolicy: versionPolicy },
    State: { variables: {}, temporary: {}, passage: 'Entry' },
    SugarCube: {
      Story: { has: name => ['Entry', 'Start'].includes(name) },
      Engine: { play: name => { played.push(name); } },
    },
  };
  const env = storyRuntime.browserEnvironment(root);

  assert.equal(env.versionPolicy(), versionPolicy);
  assert.equal(env.passageExists('Entry'), true);
  assert.equal(env.passageExists('Missing'), false);
  env.play('Start');
  assert.deepEqual(played, ['Start']);
});

test('begin propagates failure when synchronous play triggers lifecycle validation failure and rollback', () => {
  const cases = [
    {
      name: 'post-apply assertion failure during synchronous :passageinit',
      mutatePlan: plan => { plan.assertions = [() => false]; },
      expectedReason: 'post-apply-validation',
      playLifecycle: emit => {
        emit(':passageinit', 'Entry');
      },
    },
    {
      name: 'onPassageStart rejection during synchronous navigation',
      mutatePlan: plan => { plan.onPassageStart = () => false; },
      expectedReason: 'entry-trigger-rejected',
      playLifecycle: emit => {
        emit(':passageinit', 'Entry');
        emit(':passagestart', 'Entry');
      },
    },
    {
      name: 'story-start verify failure during synchronous navigation to storyStart',
      mutatePlan: plan => {
        plan.verify = () => false;
        plan.onEntryDisplay = () => {
          return true;
        };
      },
      expectedReason: 'story-start-validation',
      playLifecycle: emit => {
        emit(':passageinit', 'Entry');
        emit(':passagestart', 'Entry');
        emit(':passagedisplay', 'Entry');
        emit(':passageinit', 'Start');
        emit(':passagestart', 'Start');
        emit(':passagedisplay', 'Start');
      },
    },
  ];

  for (const scenario of cases) {
    let compensated = 0;
    let runtime;
    const handlers = new Map();
    const emit = (event, passage) => handlers.get(event)?.(passage);
    const V = { money: 100, nested: { stage: 2 }, unchanged: ['a'] };
    const T = {};
    runtime = storyRuntime.createRuntime({
      roots: { V: () => V, T: () => T },
      gameVersion: () => '0.5.10.12',
      passageExists: name => ['Entry', 'Start'].includes(name),
      play() {
        scenario.playLifecycle(emit);
      },
      passageTitle: value => value,
      on(event, handler) { handlers.set(event, handler); },
      off(event, handler) { if (handlers.get(event) === handler) handlers.delete(event); },
    });

    const plan = {
      eventId: 'test:sync-rollback',
      gameVersion: '0.5.10.12',
      entryPassage: 'Entry',
      storyStart: 'Start',
      allowedPaths: ['V.money', 'V.nested.stage', 'T.phase'],
      writes: [
        { path: 'V.money', value: 120 },
        { path: 'V.nested.stage', value: 3 },
        { path: 'T.phase', value: 0 },
      ],
      beforeNavigation: ctx => {
        ctx.registerCompensation(() => { compensated += 1; });
        return true;
      },
      onPassageStart: () => true,
      verify: () => true,
    };
    scenario.mutatePlan(plan);

    const result = runtime.begin(plan);

    assert.equal(result.ok, false, scenario.name);
    assert.equal(result.reason, scenario.expectedReason, scenario.name);
    assert.equal(result.recoveryPolicy, 'history-first', scenario.name);
    assert.equal(compensated, 1, scenario.name);
    assert.equal(V.money, 100, scenario.name);
    assert.equal(V.nested.stage, 2, scenario.name);
    assert.equal(Object.hasOwn(T, 'phase'), false, scenario.name);
    assert.equal(runtime.getPending(), null, scenario.name);
    assert.equal(handlers.size, 0, scenario.name);
    assert.deepEqual(result, runtime.getLastResult(), scenario.name);
  }
});

test('begin preserves synchronous commit status when play finishes all phases cleanly', () => {
  const handlers = new Map();
  const emit = (event, passage) => handlers.get(event)?.(passage);
  const V = { money: 100, nested: { stage: 2 } };
  const T = {};
  const runtime = storyRuntime.createRuntime({
    roots: { V: () => V, T: () => T },
    gameVersion: () => '0.5.10.12',
    passageExists: name => ['Entry', 'Start'].includes(name),
    play() {
      emit(':passageinit', 'Entry');
      emit(':passagestart', 'Entry');
      emit(':passagedisplay', 'Start');
    },
    passageTitle: value => value,
    on(event, handler) { handlers.set(event, handler); },
    off(event, handler) { if (handlers.get(event) === handler) handlers.delete(event); },
  });

  const result = runtime.begin({
    eventId: 'test:sync-commit',
    gameVersion: '0.5.10.12',
    entryPassage: 'Entry',
    storyStart: 'Start',
    allowedPaths: ['V.money', 'V.nested.stage', 'T.phase'],
    writes: [
      { path: 'V.money', value: 120 },
      { path: 'V.nested.stage', value: 3 },
      { path: 'T.phase', value: 0 },
    ],
    onPassageStart: () => true,
    verify: () => true,
  });

  assert.equal(result.ok, true);
  assert.equal(result.status, 'committed');
  assert.equal(V.money, 120);
  assert.equal(runtime.getPending(), null);
  assert.equal(handlers.size, 0);
});
