const test = require('node:test');
const assert = require('node:assert/strict');
const tab = require('../scripts/CE_StoryEventsTab.js');
const catalog = require('../scripts/CE_StoryCatalog.js');

const item = (index, overrides = {}) => ({
  definition: {
    eventId: `event-${index}`, seriesId: `series-${index % 2}`,
    seriesTitle: `Series ${index % 2}`, seriesTitleZhCN: `系列 ${index % 2}`,
    title: `Event ${index}`, titleZhCN: `事件 ${index}`, entryPassage: 'Entry', storyStart: 'Start',
    adaptationStatus: index % 2 ? 'verified' : 'source-adapted', riskLevel: index === 2 ? 'R2' : 'R1', ...overrides,
  }, canLaunch: true, diagnostics: [],
});

test('story tab filters by query, playabilityTier, risk, mode and favorite/recent views while ignoring deprecated status/importance', () => {
  const items = [item(0, { playabilityTier: 'L1', defaultMode: 'sandbox' }), item(1, { playabilityTier: 'L2', defaultMode: 'live' }), item(2, { playabilityTier: 'L1', defaultMode: 'sandbox' })];
  assert.deepEqual(tab.filterItems(items, { query: '事件 1' }).map(x => x.definition.eventId), ['event-1']);
  assert.deepEqual(tab.filterItems(items, { playabilityTier: 'L2' }).map(x => x.definition.eventId), ['event-1']);
  assert.deepEqual(tab.filterItems(items, { mode: 'live' }).map(x => x.definition.eventId), ['event-1']);
  assert.deepEqual(tab.filterItems(items, { risk: 'R2' }).map(x => x.definition.eventId), ['event-2']);
  assert.deepEqual(tab.filterItems(items, { status: 'verified', importance: 'major' }).map(x => x.definition.eventId), ['event-0', 'event-1', 'event-2']);
  assert.deepEqual(tab.filterItems(items, { view: 'favorites', favorites: ['event-2'] }).map(x => x.definition.eventId), ['event-2']);
  assert.deepEqual(tab.filterItems(items, { view: 'recent', recent: ['event-2', 'event-0'] }).map(x => x.definition.eventId), ['event-2', 'event-0']);
});

test('favorites and recent state are bounded and deduplicated', () => {
  const favorite = tab.toggleFavorite({ favorites: ['event-1'] }, 'event-1');
  assert.deepEqual(favorite.favorites, []);
  assert.deepEqual(tab.toggleFavorite(favorite, 'event-2').favorites, ['event-2']);
  const recent = tab.recordRecent({ recent: ['event-2', 'event-1'] }, 'event-1');
  assert.deepEqual(recent.recent, ['event-1', 'event-2']);
});

test('deprecated v1 progress and filter helpers are removed in favor of v2 interaction-form/tier helpers', () => {
  assert.equal(tab.seriesProgress, undefined);
  assert.equal(tab.enabledItems, undefined);
  assert.equal(catalog.seriesProgress, undefined);
  const groupProgress = catalog.groupProgress(catalog.EVENTS);
  assert.ok(Array.isArray(groupProgress) && groupProgress.length > 0);
});

test('R2 launch requires explicit confirmation', () => {
  const definition = tab.EVENT_DEFINITIONS.find(event => event.riskLevel === 'R2');
  const adapter = { inspect: () => ({ ok: true, diagnostics: [], writes: [] }), launch: () => ({ ok: true }) };
  const base = { gameVersion: definition.gameVersion, adapterFor: () => adapter, allowUnverifiedForTesting: true };
  assert.equal(tab.launchEvent(definition.eventId, base).reason, 'confirmation-required');
  assert.equal(tab.launchEvent(definition.eventId, { ...base, confirmRisk: () => false }).reason, 'confirmation-required');
  assert.equal(tab.launchEvent(definition.eventId, { ...base, confirmRisk: () => true }).ok, true);
});

test('catalog contract validates identifiers and v2 fields without deprecated maturity counts', () => {
  const result = catalog.validate(catalog.EVENTS);
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
  assert.equal(catalog.enabledEvents(catalog.EVENTS).every(event => ['L1', 'L2'].includes(event.playabilityTier)), true);
  assert.equal(catalog.enabledEvents(catalog.EVENTS).length, catalog.EVENTS.length);
  assert.deepEqual(Object.keys(catalog.counts()).sort(), ['L1', 'L2', 'chastity', 'live', 'sandbox', 'total']);
});

test('catalog exposes 7 interaction forms summing to all entries', () => {
  const progress = catalog.interactionFormProgress(catalog.EVENTS);
  assert.equal(progress.length, 7);
  assert.equal(progress.reduce((sum, row) => sum + row.total, 0), catalog.EVENTS.length);
});
