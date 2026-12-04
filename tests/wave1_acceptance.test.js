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

test('runtime catalog contains the curated 0.5.13.8 Schema v2 catalog while preserving legacy L2 nodes', () => {
    const registry = load('story-events.json');
    assert.equal(registry.schemaVersion, 2);
    assert.equal(registry.gameVersion, '0.5.13.8');
    assert.deepEqual(registry.events, catalog.EVENTS);
    assert.ok(registry.events.length >= 1000 && registry.events.length <= 2000);
    assert.equal(registry.events.filter(event => event.playabilityTier === 'L2').length, 9);
    assert.equal(registry.events.filter(event => event.adaptationStatus === 'verified').length, 5);
    assert.equal(new Set(registry.events.map(event => event.interactionForm)).size, 7);
    assert.equal(new Set(registry.events.map(event => event.eventId)).size, registry.events.length);
});

test('legacy unverified v1 definitions stay gated while Schema v2 catalog entries remain enabled', () => {
    const legacyV1Unverified = {
        eventId: 'dol-0.5.10.12:test:v1-unverified',
        title: 'Legacy Unverified',
        gameVersion: '0.5.10.12',
        entryPassage: 'Town Street',
        storyStart: 'Town Street',
        riskLevel: 'R1',
        adaptationStatus: 'source-adapted',
        adapterKey: 'CEStoryDirectEntry',
        requirements: [],
    };
    const inspectedV1 = tab.inspectEvent(legacyV1Unverified, {
        gameVersion: '0.5.10.12',
        adapterFor: () => ({
            inspect: () => ({ ok: true, diagnostics: [] }),
            launch: () => ({ ok: true }),
        }),
    });
    assert.equal(inspectedV1.canLaunch, false);
    assert.equal(inspectedV1.diagnostics.at(-1).code, 'event-not-verified');

    const v2Sample = catalog.EVENTS.find(event => event.playabilityTier === 'L1');
    assert.ok(v2Sample);
    assert.equal(catalog.enabledEvents(catalog.EVENTS).includes(v2Sample), true);
});
