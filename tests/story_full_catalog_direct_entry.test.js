const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const load = file => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));

const registry = load('story-events.json');
const schema = require('../scripts/CE_StoryRecipeSchema.js');
const versionPolicy = require('../scripts/CE_StoryVersionPolicy.js');
const sandboxMod = require('../scripts/CE_StorySandbox.js');
const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
const tab = require('../scripts/CE_StoryEventsTab.js');

function rootFor(event, options = {}) {
  const played = [];
  const existing = new Set(options.passages || [event.trigger?.passage || event.storyStart]);
  const version = Object.prototype.hasOwnProperty.call(options, 'version')
    ? options.version
    : event.gameVersion;
  const state = {
    active: { title: 'Bedroom' },
    get passage() { return state.active.title; },
    variables: {
      passage: 'Bedroom',
      location: 'town',
      timeStamp: 36000,
      worn: { genitals: { name: 'naked', type: ['naked'] } },
      wardrobe: { genitals: [] },
      player: { penisExist: false, vaginaExist: true },
    },
    temporary: {},
  };
  const root = {
    StartConfig: { version },
    Story: { has: title => existing.has(title) },
    Engine: {
      play: title => {
        played.push(title);
        state.active.title = title;
        return true;
      },
    },
    State: state,
    V: state.variables,
    T: state.temporary,
    setup: {
      CEStoryVersionPolicy: versionPolicy,
      CEStoryRecipeSchema: schema,
    },
  };
  root.SugarCube = { Story: root.Story, Engine: root.Engine, State: state };
  const sandbox = sandboxMod.createSandbox(root);
  const runner = runnerMod.createRunner(root, { sandbox });
  root.setup.CEStorySandbox = sandbox;
  root.setup.CEStoryRecipeRunner = runner;
  return { root, runner, sandbox, played };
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

test('CEStoryRecipeRunner enters passage trigger targets directly without legacy CEStoryDirectEntry', () => {
  const passageEvents = registry.events.filter(event => event.trigger?.kind === 'passage' && event.trigger?.passage);
  assert.ok(passageEvents.length > 500);
  for (const event of passageEvents) {
    const { runner, played } = rootFor(event);
    const inspected = runner.inspect(event, { mode: 'live' });
    assert.equal(inspected.ok, true, event.eventId);
    const result = runner.launch(event, {
      mode: 'live',
      confirmRisk: () => true,
      confirmChastityEquip: () => true,
    });
    assert.equal(result.ok, true, event.eventId);
    assert.deepEqual(played, [event.trigger.passage], event.eventId);
  }
});

test('recipe runner ignores host version values for passage entries', () => {
  const event = registry.events.find(item => item.trigger?.kind === 'passage' && item.riskLevel === 'R0');
  assert.ok(event);
  for (const version of ['0.5.10.13', '0.5.10.11', '0.5.11.0', 'other', null]) {
    const value = rootFor(event, { version });
    const inspected = value.runner.inspect(event, { mode: 'live' });
    assert.equal(inspected.ok, true, String(version));
    assert.deepEqual(inspected.diagnostics, [], String(version));
    assert.equal(value.runner.launch(event, { mode: 'live', confirmChastityEquip: () => true }).ok, true, String(version));
    assert.deepEqual(value.played, [event.trigger.passage], String(version));
  }
});

test('recipe runner fails closed for a missing passage', () => {
  const event = registry.events.find(item => item.trigger?.kind === 'passage');
  assert.ok(event);
  const missing = rootFor(event, { passages: [] });
  const failed = missing.runner.launch(event, { mode: 'live', confirmRisk: () => true, confirmChastityEquip: () => true });
  assert.equal(failed.ok, false);
  assert.equal(failed.reason, 'inspect-failed');
  assert.equal(failed.diagnostics.some(d => d.code === 'story-start-unavailable'), true);
  assert.deepEqual(missing.played, []);
});

test('recipe runner resolves Story and Engine from the SugarCube namespace', () => {
  const event = registry.events.find(item => item.trigger?.kind === 'passage' && item.riskLevel === 'R0');
  assert.ok(event);
  const value = rootFor(event);
  delete value.root.Story;
  delete value.root.Engine;
  assert.equal(value.runner.inspect(event, { mode: 'live' }).ok, true);
  assert.equal(value.runner.launch(event, { mode: 'live', confirmChastityEquip: () => true }).ok, true);
  assert.deepEqual(value.played, [event.trigger.passage]);
});

test('R2 and R3 require explicit confirmation in live mode in the Story tab', () => {
  const r2Event = registry.events.find(event => event.riskLevel === 'R2' && event.trigger?.kind === 'passage');
  const r3Event = registry.events.find(event => event.riskLevel === 'R3' && event.trigger?.kind === 'passage');
  assert.ok(r2Event && r3Event);

  for (const event of [r2Event, r3Event]) {
    const { root, played } = rootFor(event);
    root.confirm = () => false;
    const facade = tab.createBrowserFacade(root);
    const declined = facade.launch(event.eventId, { mode: 'live' });
    assert.equal(declined.ok, false, event.eventId);
    assert.equal(declined.reason, 'confirmation-required', event.eventId);
    assert.deepEqual(played, [], event.eventId);

    root.confirm = () => true;
    const accepted = facade.launch(event.eventId, { mode: 'live' });
    assert.equal(accepted.ok, true, event.eventId);
    assert.deepEqual(played, [event.trigger.passage], event.eventId);
  }
});
