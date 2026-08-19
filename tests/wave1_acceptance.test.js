const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const catalog = require('../scripts/CE_StoryCatalog.js');
const tab = require('../scripts/CE_StoryEventsTab.js');

function load(relativePath) {
    return JSON.parse(fs.readFileSync(path.join(ROOT, relativePath), 'utf8'));
}

test('Current denominator and node status counts match the active progress plan', () => {
    const seriesCatalog = load('data/story-series-catalog-0.5.10.12.json');
    const worklist = load('data/story-node-worklist-0.5.10.12.json');
    const statuses = worklist.nodes.reduce((counts, node) => {
        counts[node.adaptationStatus] = (counts[node.adaptationStatus] || 0) + 1;
        return counts;
    }, {});

    assert.equal(seriesCatalog.series.length, 99);
    assert.equal(worklist.nodes.length, 453);
    assert.deepEqual(statuses, { candidate: 316, 'source-adapted': 132, verified: 5 });
    assert.equal(worklist.nodes.filter(node => node.adaptationStatus === 'verified').length, 5);
});

test('runtime catalog contains the full 453-node worklist while retaining five mature nodes', () => {
    const registry = load('story-events.json');
    assert.deepEqual(registry.events, catalog.EVENTS);
    assert.equal(registry.events.length, 453);
    assert.equal(registry.events.filter(event => event.adaptationStatus === 'verified').length, 5);
    assert.equal(registry.events.filter(event => event.adaptationStatus === 'source-adapted').length, 132);
    assert.equal(new Set(registry.events.map(event => event.eventId)).size, 453);
});

test('formal Wave 1 UI enables only verified events', () => {
    const definitions = catalog.EVENTS.map(definition => ({ definition }));
    const filtered = tab.filterItems(definitions, { status: 'verified' });
    assert.equal(filtered.length, 5);
    assert.equal(definitions.filter(item => item.definition.adaptationStatus === 'source-adapted').every(item => tab.inspectEvent(item.definition, {
        gameVersion: item.definition.gameVersion,
        adapterFor: () => ({
            inspect: () => ({ ok: true, diagnostics: [] }),
            launch: () => ({ ok: true }),
        }),
    }).canLaunch === false), true);
});
