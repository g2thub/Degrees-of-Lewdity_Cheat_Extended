const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const load = file => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));

const registry = load('story-events.json');
const worklist = load('data/story-node-worklist-0.5.10.12.json');
const series = load('data/story-series-catalog-0.5.10.12.json');
const adapter = require('../scripts/CE_StoryDirectEntryAdapter.js');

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

test('formal story catalog contains every major and minor worklist node', () => {
  assert.equal(registry.events.length, 453);
  assert.equal(new Set(registry.events.map(event => event.eventId)).size, 453);
  assert.deepEqual(new Set(registry.events.map(event => event.eventId)), new Set(worklist.nodes.map(node => node.eventId)));
  assert.deepEqual(new Set(registry.events.map(event => event.seriesId)), new Set(series.series.map(item => item.seriesKey)));
  assert.equal(registry.events.every(event => ['major', 'minor'].includes(event.importance)), true);
  assert.equal(registry.events.every(event => ['CEStoryDirectEntry', 'CEStoryB1DancingLesson', 'CEStoryD1HeelLesson', 'CEStoryB2YogaClass', 'CEStoryC1SoupKitchenMaths', 'CEStoryD2StallRent', 'CEStoryC2RobinHugCuddle'].includes(event.adapterKey)), true);
  assert.equal(registry.events.every(event => ['candidate', 'source-adapted', 'verified'].includes(event.adaptationStatus)), true);
  assert.equal(registry.events.filter(event => event.directEntry).length, 448);
});

test('direct-entry adapter enters storyStart for every catalog event', () => {
  for (const event of registry.events) {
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

test('direct-entry launches on supported forward host revisions', () => {
  const event = registry.events[0];
  for (const version of ['0.5.10.13', '0.5.10.99', ' v0.5.10.13 ']) {
    const value = rootFor(event, { version });
    const inspected = adapter.createEventAdapter(value.root, event).inspect();
    assert.equal(inspected.ok, true, version);
    assert.deepEqual(inspected.diagnostics, [], version);
    assert.equal(adapter.createEventAdapter(value.root, event).launch().ok, true, version);
    assert.deepEqual(value.played, [event.storyStart], version);
  }
});

test('direct-entry fails closed for missing passage or unsupported host version', () => {
  const event = registry.events[0];
  const missing = rootFor(event, { passages: [] });
  assert.equal(adapter.createEventAdapter(missing.root, event).launch().reason, 'conditions-unresolved');
  assert.deepEqual(missing.played, []);
  const cases = [
    ['0.5.10.11', 'game-version-too-old'],
    ['0.5.11.0', 'game-version-outside-supported-range'],
    ['other', 'game-version-invalid'],
    [null, 'game-version-unavailable'],
  ];
  for (const [version, reason] of cases) {
    const wrong = rootFor(event, { version });
    const inspected = adapter.createEventAdapter(wrong.root, event).inspect();
    const diagnostic = inspected.diagnostics.find(item => item.code === 'game-version-mismatch');
    assert.equal(inspected.ok, false, String(version));
    assert.equal(diagnostic.reason, reason, String(version));
    assert.equal(adapter.createEventAdapter(wrong.root, event).launch().reason, 'conditions-unresolved');
    assert.deepEqual(wrong.played, []);
  }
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
  const event = registry.events.find(item => item.directEntry);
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

test('R2 and R3 still require explicit confirmation in the Story tab', () => {
  const risky = registry.events.filter(event => ['R2', 'R3'].includes(event.riskLevel));
  assert.ok(risky.length > 0);
  for (const event of risky) assert.equal(event.requiresConfirmation, true, event.eventId);
  for (const event of registry.events.filter(event => ['R0', 'R1'].includes(event.riskLevel))) {
    assert.equal(event.requiresConfirmation, false, event.eventId);
  }
});
