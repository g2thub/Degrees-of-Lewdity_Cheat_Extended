const test = require('node:test');
const assert = require('node:assert/strict');

const runtimeApi = require('../scripts/CE_StoryRuntime.js');
const planner = require('../scripts/CE_StoryPlanner_C2_RobinHugCuddle.js');
const c2 = require('../scripts/CE_StoryAdapter_C2_RobinHugCuddle.js');

function fixture(changes = {}) {
  const V = {
    trauma: 1000,
    stress: 400,
    robinmissing: 0,
    robindebt: 0,
    robindebtlimit: 5,
    robindebtintro: 1,
    robinpaid: 0,
    robinhugging: 0,
    robin: { timer: { hurt: 0 } },
    daily: { robin: {} },
    ...changes,
  };
  const Robin = { init: 1, love: 49, trauma: 40 };
  const clock = { minute: 0 };
  let armed = null;
  let follows = 0;
  let restores = 0;
  let disarms = 0;
  const handlers = new Map();
  const adapter = {
    getV: () => V,
    robin: () => Robin,
    time: () => ({ hour: 14, monthDay: 12, schoolTerm: false }),
    robinLocation: () => 'orphanage',
    armIntermediateLink(intermediate, target) { armed = { intermediate, target }; },
    disarmIntermediateLink() { armed = null; disarms += 1; },
    followPassageLink(passage) {
      follows += 1;
      if (passage === 'Robin Hug') {
        V.trauma -= 1;
        V.stress -= 1;
        Robin.love += 1;
        clock.minute += 5;
      } else if (passage === 'Robin Hug Cuddle') {
        V.robinhugging = 1;
        V.trauma -= 1;
        V.stress -= 1;
        Robin.love += 1;
        clock.minute += 10;
      } else {
        throw new Error(`unexpected passage ${passage}`);
      }
      return true;
    },
    sourceCompensate() {
      const before = {
        trauma: V.trauma, stress: V.stress, hugging: V.robinhugging,
        love: Robin.love, minute: clock.minute,
      };
      return () => {
        Object.assign(V, { trauma: before.trauma, stress: before.stress, robinhugging: before.hugging });
        Robin.love = before.love;
        clock.minute = before.minute;
        restores += 1;
      };
    },
  };
  const runtime = runtimeApi.createRuntime({
    roots: { V: () => V, T: () => ({}) },
    gameVersion: () => '0.5.10.12',
    passageExists: passage => ["Robin's Room Entrance", 'Robin Hug', 'Robin Hug Cuddle'].includes(passage),
    play() {},
    passageTitle: value => value,
    on(event, handler) { handlers.set(event, handler); },
    off(event, handler) { if (handlers.get(event) === handler) handlers.delete(event); },
  });
  return {
    V, Robin, clock, adapter, runtime,
    follows: () => follows,
    restores: () => restores,
    disarms: () => disarms,
    emit: (event, passage) => handlers.get(event)?.(passage),
    triggerIntermediate() {
      assert.deepEqual(armed, { intermediate: 'Robin Hug', target: 'Robin Hug Cuddle' });
      adapter.followPassageLink(armed.target);
    },
  };
}

function eligibleState(changes = {}) {
  return {
    playerTrauma: 1000,
    robinExists: true,
    robinInitialized: true,
    robinLove: 49,
    robinTrauma: 40,
    robinHurt: 0,
    debtRouteSafe: true,
    missingRouteSafe: true,
    robinLocation: 'orphanage',
    sourcePrioritySafe: true,
    hugAvailable: true,
    ...changes,
  };
}

test('C2 planner applies only the audited player trauma boundary', () => {
  const result = planner.plan(eligibleState({ playerTrauma: 900 }));
  assert.equal(result.ok, true);
  assert.deepEqual(result.writes, [{ path: 'V.trauma', value: 1000, requirementId: 'player-trauma' }]);
  assert.equal(result.entryPassage, "Robin's Room Entrance");
  assert.equal(result.storyStart, 'Robin Hug Cuddle');
});

test('C2 preserves debt, missing, schedule and priority routes as blockers', () => {
  const result = c2.resolvePlan(eligibleState({
    debtRouteSafe: false,
    missingRouteSafe: false,
    robinLocation: 'school',
    sourcePrioritySafe: false,
  }));
  assert.equal(result.ok, false);
  assert.deepEqual(new Set(result.diagnostics.map(item => item.code)), new Set([
    'robin-debt-route-not-eligible',
    'robin-missing-route-not-eligible',
    'robin-room-schedule-not-eligible',
    'robin-source-priority-branch-active',
  ]));
});

test('C2 resolves love, trauma and hurt only through one reversible coherent transaction', () => {
  const transaction = { ok: true, changed: true, apply() {}, compensate() {} };
  const result = c2.resolvePlan(eligibleState({ robinLove: 10, robinTrauma: 95, robinHurt: 3 }), {
    relationshipTransaction: () => transaction,
  });
  assert.equal(result.ok, true);
  assert.equal(result.relationshipTransaction, transaction);
  assert.deepEqual(result.writes, []);
});

test('C2 follows Robin Hug then the native Cuddle link and commits only on Cuddle', () => {
  const value = fixture();
  assert.equal(c2.launch({ runtime: value.runtime, adapter: value.adapter }).ok, true);
  value.emit(':passageinit', "Robin's Room Entrance");
  value.emit(':passagestart', "Robin's Room Entrance");
  assert.equal(value.emit(':passagedisplay', "Robin's Room Entrance").status, 'triggered');
  assert.equal(value.follows(), 1);
  assert.equal(value.emit(':passagedisplay', 'Robin Hug').status, 'ignored');
  value.triggerIntermediate();
  assert.equal(value.V.robinhugging, 1);
  assert.equal(value.Robin.love, 51);
  assert.equal(value.clock.minute, 15);
  assert.equal(value.emit(':passagedisplay', 'Robin Hug Cuddle').status, 'committed');
  assert.equal(value.follows(), 2);
});

test('C2 rolls back player, NPC and time effects when Cuddle is not reached', () => {
  const value = fixture({ trauma: 900 });
  value.Robin.love = 10;
  value.Robin.trauma = 90;
  value.V.robin.timer.hurt = 2;
  const beforeV = structuredClone(value.V);
  const beforeRobin = structuredClone(value.Robin);
  value.adapter.relationshipTransaction = () => ({
    ok: true,
    changed: true,
    apply() { Object.assign(value.Robin, { love: 49, trauma: 79 }); value.V.robin.timer.hurt = 0; },
    compensate() { Object.assign(value.Robin, beforeRobin); value.V.robin.timer.hurt = beforeV.robin.timer.hurt; },
  });
  assert.equal(c2.launch({ runtime: value.runtime, adapter: value.adapter }).ok, true);
  value.emit(':passageinit', "Robin's Room Entrance");
  value.emit(':passagestart', "Robin's Room Entrance");
  value.emit(':passagedisplay', "Robin's Room Entrance");
  value.emit(':passagedisplay', 'Robin Hug');
  value.triggerIntermediate();
  value.runtime.cancel('target-not-reached');
  assert.deepEqual(value.V, beforeV);
  assert.deepEqual(value.Robin, beforeRobin);
  assert.equal(value.clock.minute, 0);
  assert.equal(value.restores(), 1);
  assert.equal(value.disarms(), 1);
});

test('C2 browser relationship transaction uses nearest boundaries and restores exact state', () => {
  const root = {
    V: { robin: { timer: { hurt: 4 } } },
    C: { npc: { Robin: { init: 1, love: 12, trauma: 95 } } },
  };
  const transaction = c2.browserAdapter(root).relationshipTransaction();
  assert.equal(transaction.ok, true);
  transaction.apply();
  assert.deepEqual(root.C.npc.Robin, { init: 1, love: 49, trauma: 79 });
  assert.equal(root.V.robin.timer.hurt, 0);
  transaction.compensate();
  assert.deepEqual(root.C.npc.Robin, { init: 1, love: 12, trauma: 95 });
  assert.equal(root.V.robin.timer.hurt, 4);
});

test('C2 planner and facade use distinct setup keys', () => {
  const root = { setup: {} };
  planner.register(root);
  c2.register(root);
  assert.equal(root.setup.CEStoryPlannerC2RobinHugCuddle, planner);
  assert.equal(typeof root.setup.CEStoryC2RobinHugCuddle.inspect, 'function');
  assert.equal(typeof root.setup.CEStoryC2RobinHugCuddle.launch, 'function');
});

test('C2 documents the audited Robin widget temporary-context lifecycle', () => {
  assert.deepEqual(c2.TEMPORARY_CONTEXT, {
    sourcePassage: 'Widgets Robin',
    sourcePid: '13816',
    widgets: ['robinoptions', 'robinhug'],
    arguments: [],
    temporaryVariables: ['_robin'],
    lifecycle: "robinoptions recomputes _robin from statusCheck('Robin') for the current passage",
    adapterPolicy: 'native-links-only-no-temporary-writes',
  });
  assert.equal(Object.isFrozen(c2.TEMPORARY_CONTEXT), true);
  assert.equal(Object.isFrozen(c2.TEMPORARY_CONTEXT.temporaryVariables), true);
});

test('C2 browser chain clicks native links without persisting SugarCube temporary variables', () => {
  let displayHandler;
  let selectedPassage = 'Robin Hug';
  const clicked = [];
  const temporaryWrites = [];
  const temporary = new Proxy({ _robin: { love: 49 } }, {
    set(target, property, value) {
      temporaryWrites.push([property, value]);
      target[property] = value;
      return true;
    },
    deleteProperty(target, property) {
      temporaryWrites.push(['delete', property]);
      return delete target[property];
    },
  });
  const link = passage => ({
    getAttribute: name => name === 'data-passage' ? passage : null,
    click() { clicked.push(passage); },
  });
  const root = {
    State: { variables: {}, temporary },
    document: {
      querySelectorAll() { return [link(selectedPassage)]; },
    },
    jQuery() {
      return {
        off() { return this; },
        on(event, handler) { displayHandler = handler; return this; },
      };
    },
  };
  const adapter = c2.browserAdapter(root);
  adapter.armIntermediateLink('Robin Hug', 'Robin Hug Cuddle');
  selectedPassage = 'Robin Hug Cuddle';
  displayHandler({ passage: { title: 'Robin Hug' } });
  assert.deepEqual(clicked, ['Robin Hug Cuddle']);
  assert.deepEqual(temporaryWrites, []);
  assert.deepEqual(root.State.temporary, { _robin: { love: 49 } });
});
