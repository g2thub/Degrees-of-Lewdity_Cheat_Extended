const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const seriesCatalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'story-series-catalog-0.5.10.12.json'), 'utf8'));
const worklist = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'story-node-worklist-0.5.10.12.json'), 'utf8'));

test('node worklist references known series and keeps verification explicit', () => {
  const series = new Set(seriesCatalog.series.map(item => item.seriesKey));
  assert.ok(worklist.nodes.length >= 3);
  assert.equal(new Set(worklist.nodes.map(item => item.eventId)).size, worklist.nodes.length);
  for (const node of worklist.nodes) {
    assert.equal(series.has(node.seriesKey), true, node.seriesKey);
    assert.equal(node.partitionStatus, 'partitioned');
    assert.equal(node.verified, false);
    assert.ok(Array.isArray(node.sourceRefs) && node.sourceRefs.length > 0);
    assert.ok(Array.isArray(node.blockers) && node.blockers.length > 0);
    assert.ok(node.owner && node.nextAction);
  }
  const d1 = worklist.nodes.find(node => node.eventId === 'dol-0.5.10.12:dance-studio:heel-lesson');
  assert.equal(d1.adaptationStatus, 'source-adapted');
  assert.equal(d1.triggerStrategy, 'source-link');
  assert.equal(d1.sourceRefs.some(ref => ref.includes('passage=Heel Lesson')), true);
  assert.equal(d1.blockers.includes('real-host-E2E-not-run'), true);
  const b2 = worklist.nodes.find(node => node.eventId === 'dol-0.5.10.12:dance-studio:yoga-class');
  assert.equal(b2.adaptationStatus, 'source-adapted');
  assert.equal(b2.triggerStrategy, 'source-link');
  assert.equal(b2.sourceRefs.some(ref => ref.includes('passage=Yoga Classes Change Room')), true);
  assert.equal(b2.blockers.includes('real-host-E2E-not-run'), true);
  const c1 = worklist.nodes.find(node => node.eventId === 'dol-0.5.10.12:soup-kitchen:maths-help');
  assert.equal(c1.adaptationStatus, 'source-adapted');
  assert.equal(c1.naturalSource, 'Soup Kitchen');
  assert.equal(c1.storyStart, 'Soup Kitchen Maths');
  assert.equal(c1.triggerStrategy, 'source-link');
  assert.equal(c1.sourceRefs.some(ref => ref.includes('soup-kitchen.twee:25')), true);
  assert.equal(c1.sourceRefs.some(ref => ref.includes('soup-kitchen.twee:148')), true);
  assert.equal(c1.blockers.includes('real-host-E2E-not-run'), true);
});
