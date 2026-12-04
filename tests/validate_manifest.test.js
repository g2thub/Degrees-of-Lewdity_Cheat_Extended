/*
 * Static validation for the CE release tree.
 *
 * Run with: node --test tests/validate_manifest.test.js
 *
 * This intentionally uses only Node built-ins so it can run before installing
 * any development dependencies. A future story registry may be placed at
 * `story-events.json` (or supplied with CE_STORY_REGISTRY); its shape is
 * documented by validateStoryRegistry().
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const BOOT_PATH = path.join(ROOT, 'boot.json');

function readBoot() {
  assert.doesNotThrow(() => JSON.parse(fs.readFileSync(BOOT_PATH, 'utf8')),
    'boot.json must contain valid JSON');
  return JSON.parse(fs.readFileSync(BOOT_PATH, 'utf8'));
}

function collectManifestPaths(boot) {
  const paths = [];
  for (const key of ['styleFileList', 'scriptFileList', 'tweeFileList', 'imgFileList',
    'scriptFileList_inject_early', 'additionFile']) {
    for (const item of boot[key] || []) if (typeof item === 'string') paths.push(item);
  }
  for (const addon of boot.addonPlugin || []) {
    const params = addon && addon.params;
    const values = [];
    const visit = value => {
      if (!value || typeof value !== 'object') return;
      if (typeof value.replaceFile === 'string') values.push(value.replaceFile);
      for (const child of Object.values(value)) visit(child);
    };
    visit(params);
    paths.push(...values);
  }
  return [...new Set(paths)];
}

function assertSafeRelativeManifestPath(item) {
  assert.equal(path.isAbsolute(item), false, `manifest path must be relative: ${item}`);
  const resolved = path.resolve(ROOT, item);
  assert.equal(resolved === ROOT || resolved.startsWith(`${ROOT}${path.sep}`), true,
    `manifest path escapes CE repository: ${item}`);
}

function tweePassageNames(file) {
  return fs.readFileSync(file, 'utf8').split(/\r?\n/)
    .map(line => line.match(/^::\s*(.*?)\s*(?:\[.*\])?\s*$/))
    .filter(Boolean)
    .map(match => match[1].trim())
    .filter(Boolean);
}

function validateStoryRegistry(registry) {
  const events = Array.isArray(registry) ? registry : registry && registry.events;
  assert.ok(Array.isArray(events), 'story registry must be an array or {events: []}');
  if (!Array.isArray(registry) && registry && registry.schemaVersion === 2) {
    const recipeSchema = require('../scripts/CE_StoryRecipeSchema.js');
    const result = recipeSchema.validateCatalog(events);
    assert.equal(result.valid, true, `schema v2 validation failed: ${result.errors.slice(0, 5).join('; ')}`);
    assert.equal(typeof registry.gameVersion, 'string', 'schema v2 registry requires gameVersion');
    return;
  }
  const ids = new Set();
  for (const event of events) {
    assert.ok(event && typeof event === 'object' && !Array.isArray(event),
      'each story event must be an object');
    for (const field of ['eventId', 'title', 'gameVersion', 'entryPassage']) {
      assert.equal(typeof event[field], 'string', `event ${event.eventId || '<unknown>'} requires ${field}`);
      assert.ok(event[field].trim(), `event ${event.eventId || '<unknown>'} has empty ${field}`);
    }
    assert.equal(ids.has(event.eventId), false, `duplicate story eventId: ${event.eventId}`);
    ids.add(event.eventId);
    assert.ok(Array.isArray(event.requirements), `event ${event.eventId} requires requirements[]`);
    assert.ok(['R0', 'R1', 'R2', 'R3'].includes(event.riskLevel),
      `event ${event.eventId} requires riskLevel R0-R3`);
    for (const requirement of event.requirements) {
      assert.ok(requirement && typeof requirement === 'object',
        `event ${event.eventId} has invalid requirement`);
      assert.equal(typeof requirement.id, 'string', `event ${event.eventId} requirement needs id`);
      assert.equal(typeof requirement.action, 'string',
        `event ${event.eventId} requirement ${requirement.id} needs action`);
    }
  }
}

test('boot.json is valid and declares existing resources', () => {
  const boot = readBoot();
  assert.equal(typeof boot.name, 'string');
  assert.equal(typeof boot.version, 'string');
  const missing = [];
  for (const item of collectManifestPaths(boot)) {
    assertSafeRelativeManifestPath(item);
    if (!fs.existsSync(path.join(ROOT, item))) missing.push(item);
  }
  assert.deepEqual(missing, [], `manifest resources missing: ${missing.join(', ')}`);
});

test('all CE JavaScript files pass syntax compilation', () => {
  const files = [];
  for (const dir of ['scriptEarly', 'scripts']) {
    const root = path.join(ROOT, dir);
    const walk = current => {
      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        const full = path.join(current, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.isFile() && full.endsWith('.js')) files.push(full);
      }
    };
    walk(root);
  }
  for (const file of files) {
    assert.doesNotThrow(() => new vm.Script(fs.readFileSync(file, 'utf8'), { filename: file }), file);
  }
});

test('CE Twee passage names are unique', () => {
  const seen = new Map();
  for (const name of fs.readdirSync(path.join(ROOT, 'game')).filter(name => name.endsWith('.twee'))) {
    const file = path.join(ROOT, 'game', name);
    for (const passage of tweePassageNames(file)) {
      const previous = seen.get(passage);
      assert.equal(previous, undefined, `duplicate passage "${passage}" in ${previous} and ${name}`);
      seen.set(passage, name);
    }
  }
});

test('story event registry satisfies its contract when present', () => {
  const candidate = process.env.CE_STORY_REGISTRY || path.join(ROOT, 'story-events.json');
  if (!fs.existsSync(candidate)) {
    console.warn(`[known-warning] story registry not present yet: ${candidate}`);
    return;
  }
  assert.doesNotThrow(() => validateStoryRegistry(JSON.parse(fs.readFileSync(candidate, 'utf8'))));
});

test('machine series inventory is present and remains separate from launchable nodes', () => {
  const candidate = path.join(ROOT, 'data', 'story-series-catalog-0.5.10.12.json');
  assert.equal(fs.existsSync(candidate), true);
  const catalog = JSON.parse(fs.readFileSync(candidate, 'utf8'));
  assert.equal(catalog.sourceType, 'series-inventory-not-launchable-node-catalog');
  assert.equal(catalog.series.length, 99);
  assert.equal(catalog.series.every(item => item.nodes.length === 0), true);
});

test('node partition worklist is explicit and does not imply verification', () => {
  const candidate = path.join(ROOT, 'data', 'story-node-worklist-0.5.10.12.json');
  assert.equal(fs.existsSync(candidate), true);
  const worklist = JSON.parse(fs.readFileSync(candidate, 'utf8'));
  assert.equal(worklist.sourceType, 'partition-review-worklist');
  const profilePath = path.join(ROOT, 'data', 'story', '0.5.10.12', 'mvp-release-profile.json');
  const profile = fs.existsSync(profilePath)
    ? JSON.parse(fs.readFileSync(profilePath, 'utf8'))
    : { enabledEventIds: [] };
  const enabled = new Set(profile.enabledEventIds || []);
  assert.equal(worklist.nodes.every(node => node.partitionStatus === 'partitioned'), true);
  assert.equal(worklist.nodes.every(node => node.verified === enabled.has(node.eventId)), true,
    'only explicitly enabled MVP IDs may be verified in the worklist');
});

module.exports = { collectManifestPaths, validateStoryRegistry, tweePassageNames };
