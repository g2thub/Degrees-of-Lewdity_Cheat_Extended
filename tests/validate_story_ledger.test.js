const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data', 'story', '0.5.10.12');
const LEDGER_PATH = path.join(DATA_DIR, 'review-ledger.json');
const SCHEMA_PATH = path.join(DATA_DIR, 'review-ledger.schema.json');
const QUEUE_PATH = path.join(DATA_DIR, 'source-entity-queue.json');
const QUEUE_SUMMARY_PATH = path.join(DATA_DIR, 'source-entity-queue.summary.json');
const REVIEW_BATCH_PATH = path.join(DATA_DIR, 'review-batch-001.json');

function readJson(file) {
  let value;
  assert.doesNotThrow(() => { value = JSON.parse(fs.readFileSync(file, 'utf8')); },
    `${path.relative(ROOT, file)} must contain valid JSON`);
  return value;
}

function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key =>
      `${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

test('story review ledger baseline is internally consistent', () => {
  const schema = readJson(SCHEMA_PATH);
  const ledger = readJson(LEDGER_PATH);

  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.equal(ledger.schemaVersion, 1);
  assert.equal(ledger.aggregationKeyVersion, 'host-entity-v1');
  assert.match(ledger.host.sha256, /^[0-9a-f]{64}$/);
  assert.match(ledger.extractorInput.sha256, /^[0-9a-f]{64}$/);

  const kindTotal = Object.values(ledger.sourceSummary.cluesByKind)
    .reduce((total, count) => total + count, 0);
  assert.equal(kindTotal, ledger.sourceSummary.clues,
    'cluesByKind must sum to sourceSummary.clues');

  assert.equal(ledger.reviewSlots.length, 20);
  const slotIds = ledger.reviewSlots.map(slot => slot.slotId);
  assert.equal(new Set(slotIds).size, slotIds.length, 'review slot IDs must be unique');
  const expectedSlotIds = [...'ABCDEFGHIJ'].flatMap(group => [`${group}1`, `${group}2`]);
  assert.deepEqual([...slotIds].sort(), expectedSlotIds,
    'review slots must contain exactly A1 through J2');

  const candidateKeys = ledger.records.map(record => record.candidateKey);
  assert.equal(new Set(candidateKeys).size, candidateKeys.length,
    'review record candidate keys must be unique');

  for (const record of ledger.records) {
    const entityKeys = new Set(record.sourceEntities.map(entity => entity.entityKey));
    assert.ok(record.candidateKey.startsWith(`${ledger.host.sha256.slice(0, 12)}:`),
      `${record.candidateKey} must be bound to the ledger host fingerprint`);
    assert.equal(entityKeys.size, record.sourceEntities.length,
      `${record.candidateKey} contains duplicate source entities`);
    for (const entity of record.sourceEntities) {
      assert.ok(entity.entityKey.startsWith(`${ledger.host.sha256.slice(0, 12)}:`),
        `${entity.entityKey} must be bound to the ledger host fingerprint`);
      if (entity.entityType === 'passage') {
        assert.ok(entity.passagePid, `${entity.entityKey} requires passagePid`);
        assert.match(entity.passageSha256, /^[0-9a-f]{64}$/,
          `${entity.entityKey} requires a passage fingerprint`);
      }
    }
    for (const evidence of record.sourceEvidence) {
      assert.ok(entityKeys.has(evidence.sourceEntityKey),
        `${record.candidateKey} evidence references unknown entity ${evidence.sourceEntityKey}`);
    }
    if (record.disposition === 'pending') {
      assert.ok(record.owner || record.blockers.length > 0,
        `${record.candidateKey} pending record requires an owner or blocker`);
    }
    if (record.reviewStage !== 'queued') {
      assert.ok(record.owner, `${record.candidateKey} ${record.reviewStage} record requires an owner`);
    }
    if (record.disposition === 'included') {
      assert.ok(record.eventId);
      assert.ok(record.catalogHandoff,
        `${record.candidateKey} included record requires catalogHandoff`);
    }
    if (['ready-for-catalog', 'closed'].includes(record.reviewStage)) {
      assert.ok(record.catalogHandoff,
        `${record.candidateKey} ${record.reviewStage} record requires catalogHandoff`);
    }
    if (record.disposition === 'merged') assert.ok(record.mergedInto);
    if (record.disposition === 'excluded') assert.ok(record.exclusion);
  }

  const recordsByKey = new Map(ledger.records.map(record => [record.candidateKey, record]));
  for (const slot of ledger.reviewSlots) {
    if (slot.status === 'unassigned') {
      assert.equal(slot.candidateKey, null);
      assert.equal(slot.eventId, null);
      continue;
    }
    if (slot.status === 'proposed' || slot.status === 'assigned') {
      assert.ok(slot.owner, `${slot.slotId} ${slot.status} slot requires an owner`);
      const record = recordsByKey.get(slot.candidateKey);
      assert.ok(record, `${slot.slotId} references unknown candidate ${slot.candidateKey}`);
      assert.equal(record.disposition, 'included');
      assert.equal(record.eventId, slot.eventId);
      assert.ok(['evidence-reviewed', 'ready-for-catalog', 'closed'].includes(record.reviewStage));
    }
  }
});

test('source entity queue and first review batch are auditable', () => {
  const queueRaw = fs.readFileSync(QUEUE_PATH);
  const queue = JSON.parse(queueRaw);
  const summary = readJson(QUEUE_SUMMARY_PATH);
  const batch = readJson(REVIEW_BATCH_PATH);

  assert.equal(summary.queueFileSha256, sha256(queueRaw));
  assert.equal(queue.queueDigest, sha256(stableJson(queue.entities)));
  assert.equal(summary.queueDigest, queue.queueDigest);
  assert.deepEqual(summary.summary, queue.summary);
  assert.equal(queue.entities.length, queue.summary.entityCount);

  const queueKeys = queue.entities.map(entity => entity.key);
  assert.equal(new Set(queueKeys).size, queueKeys.length, 'source entity keys must be unique');
  assert.ok(queue.entities.every(entity =>
    entity.disposition === 'pending' && Array.isArray(entity.blockers) && entity.blockers.length > 0),
  'every generated source entity must remain pending with a blocker');

  const queueKeySet = new Set(queueKeys);
  assert.equal(batch.items.length, batch.summary.reviewed);
  assert.equal(new Set(batch.items.map(item => item.candidateKey)).size, batch.items.length,
    'review batch candidate keys must be unique');
  for (const item of batch.items) {
    assert.ok(queueKeySet.has(item.candidateKey),
      `review batch references unknown queue entity ${item.candidateKey}`);
  }
  const dispositions = Object.groupBy(batch.items, item => item.disposition);
  assert.equal(dispositions.included?.length || 0, batch.summary.included);
  assert.equal(dispositions.merged?.length || 0, batch.summary.merged);
  assert.equal(dispositions.excluded?.length || 0, batch.summary.excluded);
  assert.equal(batch.items.filter(item => item.slotProposal).length, batch.summary.slotProposals);
});
