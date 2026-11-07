const test = require('node:test');
const assert = require('node:assert/strict');
const runtimeApi = require('../scripts/CE_StoryRuntime.js');
const tab = require('../scripts/CE_StoryEventsTab.js');
const adapterApi = require('../scripts/CE_StoryAdapter_W2MathsProject.js');

function fixture(changes = {}) {
  const V = { mathsproject: 'ongoing', mathschance: 0, mathsstim: 0, mathsinfo: 0,
    mathslibraryknown: 0, mathslibrarystudent: 0, exposed: 0, location: 'school', outside: 0, bus: 'schoollibrary', ...changes };
  let follows = 0;
  const adapter = { getV: () => V, time: () => ({ schoolDay: true, schoolState: 'morning' }), followPassageLink: passage => { follows += 1; return passage; } };
  return { V, adapter, follows: () => follows };
}

test('Wave 2 capture and assertions pass for a native Maths Project state', () => {
  const f = fixture();
  const state = adapterApi.capture(f.adapter);
  assert.equal(adapterApi.resolvePlan(state).ok, true);
  const assertions = adapterApi.conditionAssertions(f.adapter);
  const read = path => ({ value: ({ V: f.V })[path.split('.')[0]]?.[path.split('.')[1]] });
  assert.equal(assertions.every(item => item.test({ read })), true);
});

test('Wave 2 follows the library project link, then the native Work on solution link', () => {
  const f = fixture();
  const plan = adapterApi.runtimePlan(adapterApi.resolvePlan(adapterApi.capture(f.adapter)), f.adapter);
  assert.equal(plan.entryPassage, 'School Library');
  assert.equal(plan.storyStart, 'Maths Project Work');
  assert.equal(plan.onPassageDisplay({ passage: 'Maths Project', applyTriggerAction: (paths, action) => action() }), 'Maths Project Work');
  assert.equal(f.follows(), 1);
  assert.equal(plan.verify({ passage: 'Maths Project Work' }), true);
});

test('Wave 2 trigger uses one native source link and keeps runtime writes empty', () => {
  const f = fixture();
  let passed;
  const context = { applyTriggerAction(paths, action) { passed = paths; return action(); } };
  adapterApi.runSourceLink(f.adapter, context);
  assert.deepEqual(passed, adapterApi.TRIGGER_PATHS);
  assert.equal(f.follows(), 1);
  const plan = adapterApi.runtimePlan(adapterApi.resolvePlan(adapterApi.capture(f.adapter)), f.adapter);
  assert.deepEqual(plan.writes, []);
  assert.deepEqual(plan.allowedPaths, []);
});

test('Story facade launches Maths Project Work through native library and work links', () => {
  const variables = {
    mathsproject: 'ongoing', mathschance: 8, mathsstim: 1, mathsinfo: 0,
    mathslibraryknown: 0, mathslibrarystudent: 0, exposed: 0, location: 'home',
    outside: 1, bus: 'town', phase: 3, schoolstate: 'morning',
  };
  const passageHandlers = new Map();
  const followed = [];
  const played = [];
  const root = {
    setup: {},
    StartConfig: { version: '0.5.13.8' },
    Time: { schoolDay: true },
    Story: { has: title => ['School Library', 'Maths Project', 'Maths Project Work'].includes(title) },
    Engine: { play: title => { played.push(title); } },
    State: { variables },
    document: { querySelectorAll: () => [
      { getAttribute: () => 'Maths Project', click: () => followed.push('Maths Project') },
      { getAttribute: () => 'Maths Project Work', click: () => followed.push('Maths Project Work') },
    ] },
    jQuery: () => ({ on: (event, handler) => passageHandlers.set(event, handler), off: event => passageHandlers.delete(event) }),
  };
  const adapter = adapterApi.browserAdapter(root);
  const runtime = runtimeApi.createRuntime({
    roots: { V: () => variables, T: () => root.State.temporary || {} },
    gameVersion: () => root.StartConfig.version,
    passageExists: title => root.Story.has(title),
    play: title => { played.push(title); },
    passageTitle: value => value,
    on: (event, handler) => passageHandlers.set(event, handler),
    off: (event, handler) => { if (passageHandlers.get(event) === handler) passageHandlers.delete(event); },
  });
  root.setup.CEStoryPlannerW2MathsProject = require('../scripts/CE_StoryPlanner_W2MathsProject.js');
  root.setup.CEStoryPlanner = require('../scripts/CE_StoryPlanner.js');
  root.setup.CEStoryRuntime = runtime;
  root.setup.CEStoryVersionPolicy = require('../scripts/CE_StoryVersionPolicy.js');
  root.setup.CEStoryW2MathsProject = adapterApi.createBrowserFacade(root);
  const facade = tab.createBrowserFacade(root);
  const result = facade.launch(adapterApi.EVENT_ID);
  assert.equal(result.ok, true);
  assert.deepEqual(played, ['School Library']);
  passageHandlers.get(':passageinit')?.('School Library');
  variables.location = 'school';
  variables.outside = 0;
  variables.bus = 'schoollibrary';
  passageHandlers.get(':passagestart')?.('School Library');
  passageHandlers.get(':passagedisplay')?.('School Library');
  passageHandlers.get(':passageinit')?.('Maths Project');
  passageHandlers.get(':passagestart')?.('Maths Project');
  passageHandlers.get(':passagedisplay')?.('Maths Project');
  passageHandlers.get(':passageinit')?.('Maths Project Work');
  passageHandlers.get(':passagestart')?.('Maths Project Work');
  passageHandlers.get(':passagedisplay')?.('Maths Project Work');
  assert.deepEqual(followed, ['Maths Project', 'Maths Project Work']);
  assert.equal(runtime.getLastResult().status, 'committed');
  assert.equal(passageHandlers.size, 0);
  assert.deepEqual(variables, {
    mathsproject: 'ongoing', mathschance: 8, mathsstim: 1, mathsinfo: 0,
    mathslibraryknown: 0, mathslibrarystudent: 0, exposed: 0, location: 'school',
    outside: 0, bus: 'schoollibrary', phase: 3, schoolstate: 'morning',
  });
});

test('Wave 2 launch refuses unresolved task or source conditions', () => {
  const f = fixture({ mathsproject: 'complete' });
  const result = adapterApi.launch({ adapter: f.adapter, runtime: { begin: () => ({ ok: true }) } });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'conditions-unresolved');
  assert.equal(f.follows(), 0);
});
