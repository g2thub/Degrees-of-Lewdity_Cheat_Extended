const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const seriesCatalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'story-series-catalog-0.5.10.12.json'), 'utf8'));
const worklist = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'story-node-worklist-0.5.10.12.json'), 'utf8'));

test('node worklist references known series and keeps verification explicit', () => {
  const series = new Set(seriesCatalog.series.map(item => item.seriesKey));
  assert.equal(worklist.nodes.length, 1);
  assert.equal(new Set(worklist.nodes.map(item => item.eventId)).size, worklist.nodes.length);
  for (const node of worklist.nodes) {
    assert.equal(series.has(node.seriesKey), true, node.seriesKey);
    assert.equal(node.partitionStatus, 'partitioned');
    assert.equal(node.verified, false);
    assert.ok(Array.isArray(node.sourceRefs) && node.sourceRefs.length > 0);
    assert.ok(Array.isArray(node.blockers) && node.blockers.length > 0);
    assert.ok(node.owner && node.nextAction);
  }
});
