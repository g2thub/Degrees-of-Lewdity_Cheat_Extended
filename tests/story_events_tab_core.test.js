const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const tab = require('../scripts/CE_StoryEventsTab.js');
const b1 = require('../scripts/CE_StoryAdapter_B1_DancingLesson.js');

const GAME_VERSION = '0.5.10.12';

function dependencies(plan, calls = []) {
  return {
    gameVersion: GAME_VERSION,
    adapters: {
      CEStoryB1DancingLesson: {
        inspect() { calls.push('inspect'); return plan; },
        launch() { calls.push('launch'); return { ok: true, token: 1 }; },
      },
    },
  };
}

test('B1 registry metadata matches its adapter and shipped JSON registry', () => {
  const definition = tab.EVENT_DEFINITIONS[0];
  const registry = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'story-events.json'), 'utf8'));
  assert.equal(tab.EVENT_DEFINITIONS.length, 1);
  assert.equal(definition.eventId, b1.EVENT_ID);
  assert.equal(definition.gameVersion, b1.GAME_VERSION);
  assert.equal(definition.entryPassage, b1.ENTRY_PASSAGE);
  assert.equal(definition.storyStart, b1.STORY_START);
  assert.equal(definition.riskLevel, 'R1');
  assert.deepEqual(registry.events, tab.EVENT_DEFINITIONS);
});

test('unmet events remain listed with diagnostics and cannot launch', () => {
  const calls = [];
  const value = dependencies({
    ok: false,
    diagnostics: [{ requirementId: 'exposure', code: 'clothing-adapter-required' }],
  }, calls);
  const listed = tab.inspectAll(value);
  assert.equal(listed.length, 1);
  assert.equal(listed[0].canLaunch, false);
  assert.equal(listed[0].diagnostics[0].code, 'clothing-adapter-required');
  assert.equal(tab.launchEvent(listed[0].definition.eventId, value).reason, 'conditions-unresolved');
  assert.deepEqual(calls, ['inspect', 'inspect']);
});

test('source-adapted event remains disabled until real-host verification', () => {
  const calls = [];
  const value = dependencies({ ok: true, diagnostics: [], writes: [] }, calls);
  const result = tab.launchEvent(b1.EVENT_ID, value);
  assert.equal(result.reason, 'conditions-unresolved');
  assert.equal(result.inspected.diagnostics.at(-1).code, 'event-not-verified');
  assert.deepEqual(calls, ['inspect']);
});

test('verified definitions can launch after their condition plan is satisfied', () => {
  const calls = [];
  const definition = { ...tab.EVENT_DEFINITIONS[0], adaptationStatus: 'verified' };
  const inspected = tab.inspectEvent(definition, dependencies({ ok: true, diagnostics: [], writes: [] }, calls));
  assert.equal(inspected.canLaunch, true);
  assert.deepEqual(calls, ['inspect']);
});

test('version mismatch disables B1 without inspecting or launching it', () => {
  const calls = [];
  const value = dependencies({ ok: true }, calls);
  value.gameVersion = '0.5.10.13';
  const listed = tab.inspectAll(value);
  assert.equal(listed.length, 1);
  assert.equal(listed[0].canLaunch, false);
  assert.equal(listed[0].diagnostics[0].code, 'game-version-mismatch');
  assert.equal(tab.launchEvent(b1.EVENT_ID, value).reason, 'conditions-unresolved');
  assert.deepEqual(calls, []);
});

test('tab registration uses the existing manager and remains idempotent', () => {
  const registrations = [];
  const manager = {
    tabs: [],
    register(value) { registrations.push(value); this.tabs.push(value); },
  };
  const facade = { render() {} };
  assert.equal(tab.installTab({ CE_TabManager: manager }, facade), true);
  assert.equal(tab.installTab({ CE_TabManager: manager }, facade), true);
  assert.equal(registrations.length, 1);
  assert.equal(registrations[0].id, 'storyEvents');
  assert.equal(registrations[0].condition, undefined);
});
