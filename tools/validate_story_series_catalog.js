#!/usr/bin/env node
/* Validate generated series inventory without assigning story nodes or triggers. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const file = path.join(root, 'data', 'story-series-catalog-0.5.10.12.json');
const value = JSON.parse(fs.readFileSync(file, 'utf8'));
if (value.schemaVersion !== 1 || value.gameVersion !== '0.5.10.12') throw new Error('invalid catalog header');
if (!Array.isArray(value.series) || value.series.length !== 99) throw new Error(`expected 99 series, got ${value.series?.length}`);
const ids = new Set();
for (const series of value.series) {
  for (const field of ['seriesKey', 'title', 'sourceArea', 'status', 'category']) {
    if (typeof series[field] !== 'string' || !series[field].trim()) throw new Error(`missing ${field}`);
  }
  if (ids.has(series.seriesKey)) throw new Error(`duplicate ${series.seriesKey}`);
  ids.add(series.seriesKey);
  if (!Array.isArray(series.nodes) || series.nodes.length !== 0) throw new Error(`series nodes must remain unreviewed: ${series.seriesKey}`);
}
console.log(JSON.stringify({ series: value.series.length, cataloged: value.series.filter(item => item.status === 'cataloged').length, candidate: value.series.filter(item => item.status === 'candidate').length }));
