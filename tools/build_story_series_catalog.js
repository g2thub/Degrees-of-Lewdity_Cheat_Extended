#!/usr/bin/env node
/* Build the machine-readable series inventory from the reviewed Markdown source. */
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const sourcePath = path.join(root, 'docs', 'STORY_SERIES_CATALOG_0.5.10.12.md');
const outputPath = path.join(root, 'data', 'story-series-catalog-0.5.10.12.json');
const source = fs.readFileSync(sourcePath, 'utf8');
const rows = [];
let category = null;
let inTable = false;

function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

for (const line of source.split(/\r?\n/)) {
  const heading = line.match(/^##\s+(.+?)\s*$/);
  if (heading) { category = heading[1].trim(); inTable = false; continue; }
  if (!category || !line.trim().startsWith('|')) continue;
  const cells = line.split('|').slice(1, -1).map(cell => cell.trim());
  if (cells.length !== 3) continue;
  if (cells[0] === 'Series' || /^-+$/.test(cells[0])) { inTable = true; continue; }
  if (!inTable || !['cataloged', 'candidate', 'excluded'].includes(cells[2])) continue;
  const key = slug(cells[0]);
  rows.push({
    seriesKey: `dol-0.5.10.12:${key}`,
    title: cells[0],
    sourceArea: cells[1],
    status: cells[2],
    category,
    nodes: [],
  });
}

const duplicate = rows.filter((row, index) => rows.findIndex(other => other.seriesKey === row.seriesKey) !== index);
if (duplicate.length) throw new Error(`duplicate series keys: ${duplicate.map(row => row.seriesKey).join(', ')}`);
const payload = {
  schemaVersion: 1,
  gameVersion: '0.5.10.12',
  sourceDocument: 'docs/STORY_SERIES_CATALOG_0.5.10.12.md',
  sourceType: 'series-inventory-not-launchable-node-catalog',
  series: rows,
};
fs.writeFileSync(outputPath, `${JSON.stringify(payload, null, 2)}\n`);
console.log(JSON.stringify({ output: path.relative(root, outputPath), series: rows.length }));
