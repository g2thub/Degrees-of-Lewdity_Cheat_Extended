const test = require('node:test');
const assert = require('node:assert/strict');
const mine = require('../scripts/CE_StoryMineAdapter.js');
const tab = require('../scripts/CE_StoryEventsTab.js');

const ids = {
  intro: 'dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines-intro',
  regular: 'dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines',
  escape: 'dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines-escape',
};

function host(variables = {}) {
  const played = [];
  const passages = new Set(['Mine Intro', 'Mine Intro 2', 'Mine Return', 'Mine', 'Mine Explore', 'Barb Street', 'Mine Escape', 'Mine Escape Maze']);
  const root = {
    setup: { CEStoryMineAdapter: mine },
    StartConfig: { version: '0.5.13.8' },
    Story: { has: title => passages.has(title) },
    Engine: { play: title => { played.push(title); } },
    State: { variables },
  };
  return { root, played, passages };
}

test('menu starts Mine Intro through its native initializer without changing the stable event ID', () => {
  const h = host();
  const event = tab.EVENT_DEFINITIONS.find(row => row.eventId === ids.intro);
  assert.equal(event.adapterKey, 'CEStoryMineAdapter');
  assert.equal(mine.createBrowserFacade(h.root).launch(ids.intro).ok, true);
  assert.deepEqual(h.played, ['Mine Intro']);
});

test('ordinary mine uses Mine Return and preserves existing mine progress', () => {
  const originalMine = { intro: 0, hope: 7, setup: { dust: 2 }, tunnel: {}, job: { current: 'mining' } };
  const h = host({ mine: originalMine });
  const facade = mine.createBrowserFacade(h.root);
  assert.equal(facade.inspect(ids.regular).ok, true);
  assert.equal(facade.launch(ids.regular).ok, true);
  assert.deepEqual(h.played, ['Mine Return']);
  assert.equal(h.root.State.variables.mine, originalMine);
});

test('mine entry fails clearly without the state required by the selected native passage', () => {
  const h = host();
  const facade = mine.createBrowserFacade(h.root);
  assert.equal(facade.launch(ids.regular).reason, 'conditions-unresolved');
  assert.equal(facade.inspect(ids.escape).diagnostics[0].code, 'mine-context-unavailable');
  assert.deepEqual(h.played, []);
});

test('escape launches only when mine context and maze continuation are available', () => {
  const h = host({ mine: { hope: 4, setup: { dust: 0 }, tunnel: {}, maze: null }, NPCList: {} });
  const facade = mine.createBrowserFacade(h.root);
  assert.equal(facade.launch(ids.escape).ok, true);
  assert.deepEqual(h.played, ['Mine Escape']);
  h.passages.delete('Mine Escape Maze');
  assert.equal(facade.inspect(ids.escape).diagnostics[0].code, 'mine-continuation-unavailable');
});

test('Story Tab risk confirmation can cancel mine escape without navigation or state mutation', () => {
  const mineState = { hope: 4, setup: { dust: 0 }, tunnel: {}, maze: null };
  const h = host({ mine: mineState, NPCList: {} });
  h.root.setup.CEStoryMineAdapter = mine.createBrowserFacade(h.root);
  h.root.confirm = () => false;
  const result = tab.createBrowserFacade(h.root).launch(ids.escape);
  assert.equal(result.reason, 'confirmation-required');
  assert.deepEqual(h.played, []);
  assert.equal(h.root.State.variables.mine, mineState);
});

test('missing target passage prevents navigation and reports the native passage name', () => {
  const h = host();
  h.passages.delete('Mine Intro');
  const result = mine.createBrowserFacade(h.root).inspect(ids.intro);
  assert.equal(result.diagnostics[0].code, 'story-start-unavailable');
  assert.equal(result.diagnostics[0].passage, 'Mine Intro');
});

test('Slice 1 (#58): legacy mine L2 recipes align Mine Return entryPassage, init outside-mine sandbox cleanly, and fail closed in live or missing-Engine mode', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const widgetMod = require('../scripts/CE_StoryWidgetTrigger.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
  const catalog = require('../scripts/CE_StoryCatalog.js');
  const registry = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'story-events.json'), 'utf8'));

  // 1) entryPassage alignment across schema, catalog, registry, and adapter
  assert.equal(schema.LEGACY_L2_ADAPTERS[ids.regular].entryPassage, 'Mine Return');
  assert.equal(schema.LEGACY_L2_ADAPTERS[ids.regular].storyStart, 'Mine');
  const regularCatalog = catalog.EVENTS.find(e => e.eventId === ids.regular);
  const regularRegistry = registry.events.find(e => e.eventId === ids.regular);
  assert.equal(regularCatalog.entryPassage, 'Mine Return');
  assert.equal(regularCatalog.trigger.entryPassage, 'Mine Return');
  assert.equal(regularCatalog.storyStart, 'Mine');
  assert.equal(regularCatalog.adaptationStatus, 'source-adapted');
  assert.equal(regularRegistry.entryPassage, 'Mine Return');
  assert.equal(regularRegistry.trigger.entryPassage, 'Mine Return');
  assert.equal(regularRegistry.adaptationStatus, 'source-adapted');
  assert.equal(catalog.EVENTS.some(e => e.adaptationStatus === 'candidate'), false);
  assert.equal(registry.events.some(e => e.adaptationStatus === 'candidate'), false);

  // 2) Direct adapter inspect fails closed when Engine.play is unavailable
  const noEngineHost = host();
  delete noEngineHost.root.Engine;
  const noEngineInspect = mine.createBrowserFacade(noEngineHost.root).inspect(ids.intro);
  assert.equal(noEngineInspect.ok, false);
  assert.equal(noEngineInspect.diagnostics.some(d => d.code === 'native-navigation-unavailable'), true);

  // 3) Outside-mine host (V.location = 'home', no V.mine, empty V.NPCList)
  const passages = new Set(['Bedroom', 'Mine Intro', 'Mine Intro 2', 'Mine Return', 'Mine', 'Mine Explore', 'Barb Street', 'Mine Escape', 'Mine Escape Maze']);
  const played = [];
  const state = {
    active: { title: 'Bedroom' },
    get passage() { return state.active.title; },
    variables: { passage: 'Bedroom', location: 'home', NPCList: [] },
    temporary: {},
  };
  const outsideRoot = {
    StartConfig: { version: '0.5.13.8' },
    Story: { has: title => passages.has(title) },
    Engine: {
      play: title => {
        played.push(title);
        state.active.title = title;
        state.variables.passage = title;
        return true;
      },
      show: () => true,
    },
    State: state,
    V: state.variables,
    T: state.temporary,
    setup: {
      CEStoryVersionPolicy: policy,
      CEStoryRecipeSchema: schema,
      CEStoryWidgetTrigger: widgetMod,
    },
  };
  outsideRoot.SugarCube = { Story: outsideRoot.Story, Engine: outsideRoot.Engine, State: state };
  outsideRoot.setup.CEStoryMineAdapter = mine.createBrowserFacade(outsideRoot);
  const sandbox = sandboxMod.createSandbox(outsideRoot);
  outsideRoot.setup.CEStorySandbox = sandbox;
  const runner = runnerMod.createRunner(outsideRoot, { sandbox });

  const beforeVars = sandboxMod.cloneValue(state.variables);
  for (const [eventId, expectedPassage] of [
    [ids.intro, 'Mine Intro'],
    [ids.regular, 'Mine Return'],
    [ids.escape, 'Mine Escape'],
  ]) {
    const recipe = catalog.EVENTS.find(e => e.eventId === eventId);
    const inspected = runner.inspect(recipe, { mode: 'sandbox' });
    assert.equal(inspected.ok, true, `${eventId}: ${JSON.stringify(inspected.diagnostics)}`);
    const launched = runner.launch(recipe, { mode: 'sandbox' });
    assert.equal(launched.ok, true, `${eventId}: ${JSON.stringify(launched)}`);
    assert.equal(played.at(-1), expectedPassage);
    assert.equal(state.variables.location, 'mines');
    assert.equal(mine.hasMineRuntimeState(outsideRoot), true);
    if (eventId === ids.escape) {
      assert.equal(mine.hasMineEscapeState(outsideRoot), true);
      assert.ok(Array.isArray(state.variables.NPCList) && state.variables.NPCList.length >= 6);
    }
    assert.equal(sandbox.exit().ok, true);
    assert.deepEqual(state.variables, beforeVars);
    assert.equal(state.active.title, 'Bedroom');
  }

  // 4) Live mode outside mines still fails closed with mine-context-unavailable
  for (const liveId of [ids.regular, ids.escape]) {
    const recipe = catalog.EVENTS.find(e => e.eventId === liveId);
    const liveInspect = runner.inspect(recipe, { mode: 'live' });
    assert.equal(liveInspect.ok, false);
    assert.equal(liveInspect.diagnostics.some(d => d.code === 'mine-context-unavailable'), true);
    assert.deepEqual(state.variables, beforeVars);
  }
});
