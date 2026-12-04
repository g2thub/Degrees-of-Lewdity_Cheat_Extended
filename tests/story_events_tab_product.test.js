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

test('story tab filters by query, status, risk and favorite/recent views', () => {
  const items = [item(0), item(1), item(2)];
  assert.deepEqual(tab.filterItems(items, { query: '事件 1' }).map(x => x.definition.eventId), ['event-1']);
  assert.deepEqual(tab.filterItems(items, { status: 'verified' }).map(x => x.definition.eventId), ['event-1']);
  assert.deepEqual(tab.filterItems(items, { risk: 'R2' }).map(x => x.definition.eventId), ['event-2']);
  const importanceItems = [item(0, { importance: 'minor' }), item(1, { importance: 'major' })];
  assert.deepEqual(tab.filterItems(importanceItems, { importance: 'major' }).map(x => x.definition.eventId), ['event-1']);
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

test('series progress is derived from the filtered catalog items', () => {
  const group = tab.groupBySeries([item(0), item(2), item(1)]).find(x => x.seriesId === 'series-0');
  assert.deepEqual(tab.seriesProgress(group), { total: 2, verified: 0, adapted: 2 });
});

test('R2 launch requires explicit confirmation', () => {
  const definition = tab.EVENT_DEFINITIONS.find(event => event.riskLevel === 'R2');
  const adapter = { inspect: () => ({ ok: true, diagnostics: [], writes: [] }), launch: () => ({ ok: true }) };
  const base = { gameVersion: definition.gameVersion, adapterFor: () => adapter, allowUnverifiedForTesting: true };
  assert.equal(tab.launchEvent(definition.eventId, base).reason, 'confirmation-required');
  assert.equal(tab.launchEvent(definition.eventId, { ...base, confirmRisk: () => false }).reason, 'confirmation-required');
  assert.equal(tab.launchEvent(definition.eventId, { ...base, confirmRisk: () => true }).ok, true);
});

test('catalog contract validates identifiers and status fields', () => {
  const result = catalog.validate(catalog.EVENTS);
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
  assert.equal(catalog.enabledEvents(catalog.EVENTS).every(event => ['L1', 'L2'].includes(event.playabilityTier)), true);
  assert.equal(catalog.enabledEvents(catalog.EVENTS).length, catalog.EVENTS.length);
});

test('tab exposes only verified items to an enablement layer', () => {
  const items = [item(0), item(1), item(2)];
  assert.deepEqual(tab.enabledItems(items).map(x => x.definition.eventId), ['event-1']);
  const progress = catalog.interactionFormProgress(catalog.EVENTS);
  assert.equal(progress.length, 7);
  assert.equal(progress.reduce((sum, row) => sum + row.total, 0), catalog.EVENTS.length);
});
