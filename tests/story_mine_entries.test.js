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
  h.root.setup.CEStoryDirectEntry = require('../scripts/CE_StoryDirectEntryAdapter.js');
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
