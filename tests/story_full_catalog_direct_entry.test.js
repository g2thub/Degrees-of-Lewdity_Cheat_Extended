const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const load = file => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));

const registry = load('story-events.json');
const schema = require('../scripts/CE_StoryRecipeSchema.js');
const adapter = require('../scripts/CE_StoryDirectEntryAdapter.js');
const tab = require('../scripts/CE_StoryEventsTab.js');

function link(target) {
  return {
    clicks: 0,
    getAttribute(name) { return name === 'data-passage' ? target : null; },
    click() { this.clicks += 1; },
  };
}

function rootFor(event, options = {}) {
  const played = [];
  const existing = new Set(options.passages || [event.storyStart]);
  const version = Object.prototype.hasOwnProperty.call(options, 'version')
    ? options.version
    : event.gameVersion;
  return {
    root: {
      StartConfig: { version },
      Story: { has: title => existing.has(title) },
      Engine: { play: title => { played.push(title); return true; } },
      setup: {},
    },
    played,
  };
}

test('formal story catalog contains Schema v2 0.5.13.8 curated events, 7 forms, and 9 legacy L2 adapters', () => {
  assert.equal(registry.schemaVersion, 2);
  assert.equal(registry.gameVersion, '0.5.13.8');
  assert.ok(registry.events.length >= 1000 && registry.events.length <= 2000);
  assert.equal(new Set(registry.events.map(event => event.eventId)).size, registry.events.length);
  const validated = schema.validateCatalog(registry.events);
  assert.equal(validated.valid, true, JSON.stringify(validated.errors.slice(0, 5)));
  assert.equal(new Set(registry.events.map(event => event.interactionForm)).size, 7);
  const l2Count = registry.events.filter(event => event.playabilityTier === 'L2').length;
  assert.ok(l2Count >= 9);
  assert.equal(registry.events.filter(event => event.playabilityTier === 'L1').length, registry.events.length - l2Count);
});

test('direct-entry adapter enters passage trigger storyStart for passage catalog events', () => {
  const passageEvents = registry.events.filter(event => event.trigger?.kind === 'passage' && event.storyStart);
  assert.ok(passageEvents.length > 500);
  for (const event of passageEvents) {
    const { root, played } = rootFor(event);
    const eventAdapter = adapter.createEventAdapter(root, event);
    const inspected = eventAdapter.inspect();
    assert.equal(inspected.ok, true, event.eventId);
    assert.deepEqual(inspected.writes, [], event.eventId);
    const result = eventAdapter.launch();
    assert.equal(result.ok, true, event.eventId);
    assert.deepEqual(played, [event.storyStart], event.eventId);
  }
});

test('direct-entry ignores host version values', () => {
  const event = registry.events[0];
  for (const version of ['0.5.10.13', '0.5.10.11', '0.5.11.0', 'other', null]) {
    const value = rootFor(event, { version });
    const inspected = adapter.createEventAdapter(value.root, event).inspect();
    assert.equal(inspected.ok, true, version);
    assert.deepEqual(inspected.diagnostics, [], version);
    assert.equal(adapter.createEventAdapter(value.root, event).launch().ok, true, version);
    assert.deepEqual(value.played, [event.storyStart], version);
  }
});

test('direct-entry still fails closed for a missing passage', () => {
  const event = registry.events[0];
  const missing = rootFor(event, { passages: [] });
  assert.equal(adapter.createEventAdapter(missing.root, event).launch().reason, 'conditions-unresolved');
  assert.deepEqual(missing.played, []);
});

test('direct-entry rejects catalog provenance outside the audited baseline', () => {
  const event = { ...registry.events[0], gameVersion: '0.5.10.13' };
  const value = rootFor(event, { version: '0.5.10.13' });
  const inspected = adapter.createEventAdapter(value.root, event).inspect();
  assert.equal(inspected.ok, false);
  assert.equal(inspected.diagnostics.some(item => item.code === 'unsupported-catalog-version'), true);
  assert.equal(adapter.createEventAdapter(value.root, event).launch().reason, 'conditions-unresolved');
  assert.deepEqual(value.played, []);
});

test('direct-entry resolves Story and Engine from the SugarCube namespace', () => {
  const event = registry.events.find(item => item.trigger?.kind === 'passage' && item.storyStart);
  assert.ok(event);
  const played = [];
  const root = {
    StartConfig: { version: event.gameVersion },
    SugarCube: {
      Story: { has: title => title === event.storyStart },
      Engine: { play: title => { played.push(title); return true; } },
    },
  };
  assert.equal(root.Story, undefined);
  const eventAdapter = adapter.createEventAdapter(root, event);
  assert.equal(eventAdapter.inspect().ok, true);
  assert.equal(eventAdapter.launch().ok, true);
  assert.deepEqual(played, [event.storyStart]);
});

test('R2 and R3 require explicit confirmation in live mode in the Story tab', () => {
  const versionPolicy = require('../scripts/CE_StoryVersionPolicy.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
  const r2Event = registry.events.find(event => event.riskLevel === 'R2' && event.trigger?.kind === 'passage');
  const r3Event = registry.events.find(event => event.riskLevel === 'R3' && event.trigger?.kind === 'passage');
  assert.ok(r2Event && r3Event);

  for (const event of [r2Event, r3Event]) {
    const { root, played } = rootFor(event);
    root.State = { variables: { location: 'town', timeStamp: 36000 }, temporary: {} };
    root.V = root.State.variables;
    root.T = root.State.temporary;
    root.setup = {
      CEStoryVersionPolicy: versionPolicy,
      CEStoryRecipeSchema: schema,
      CEStoryDirectEntry: adapter,
    };
    const sandbox = sandboxMod.createSandbox(root);
    root.setup.CEStorySandbox = sandbox;
    root.setup.CEStoryRecipeRunner = runnerMod.createRunner(root, { sandbox });

    root.confirm = () => false;
    const facade = tab.createBrowserFacade(root);
    const declined = facade.launch(event.eventId, { mode: 'live' });
    assert.equal(declined.ok, false, event.eventId);
    assert.equal(declined.reason, 'confirmation-required', event.eventId);
    assert.deepEqual(played, [], event.eventId);

    root.confirm = () => true;
    const accepted = facade.launch(event.eventId, { mode: 'live' });
    assert.equal(accepted.ok, true, event.eventId);
    assert.deepEqual(played, [event.storyStart], event.eventId);
  }
});
