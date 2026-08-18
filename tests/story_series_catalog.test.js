const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'story-series-catalog-0.5.10.12.json'), 'utf8'));

test('machine series inventory preserves the frozen 99-series denominator', () => {
  assert.equal(catalog.schemaVersion, 1);
  assert.equal(catalog.gameVersion, '0.5.10.12');
  assert.equal(catalog.series.length, 99);
  assert.equal(new Set(catalog.series.map(item => item.seriesKey)).size, 99);
  assert.equal(catalog.series.filter(item => item.status === 'partitioned').length, 99);
  assert.equal(catalog.series.filter(item => item.status === 'cataloged').length, 0);
  assert.equal(catalog.series.every(item => Array.isArray(item.nodes) && item.nodes.length === 0), true);
});
