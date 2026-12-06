const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const childProcess = require("node:child_process");

const ROOT = path.join(__dirname, "..");
const EVIDENCE = path.join(ROOT, "data/story/0.5.10.12/g3-wave1-contract-evidence.json");
const WORKLIST = path.join(ROOT, "data/story-node-worklist-0.5.10.12.json");
const CONTRACT_TESTS = [
  "tests/story_planner_b1.test.js",
  "tests/story_adapter_d1.test.js",
  "tests/story_adapter_b2_yoga.test.js",
  "tests/story_adapter_c1.test.js",
  "tests/story_l2_town_love_interests.test.js",
  "tests/story_adapter_d2.test.js",
];
const RETIRED_CONTRACT_REPLACEMENTS = new Map([
  ["tests/story_adapter_c2.test.js", "tests/story_l2_town_love_interests.test.js"],
]);

test("G3 Wave 1 uses unit/contract evidence and explicitly cancels browser E2E", () => {
  const packet = JSON.parse(fs.readFileSync(EVIDENCE, "utf8"));
  assert.equal(packet.evidenceKind, "unit-contract");
  assert.equal(packet.e2ePolicy, "cancelled");
  assert.match(packet.promotionPolicy, /unit\/contract evidence is the required promotion evidence/);
  assert.equal(packet.nodes.length, 6);
  const worklist = JSON.parse(fs.readFileSync(WORKLIST, "utf8"));
  const included = new Map(worklist.nodes
    .map((node) => [node.eventId, node]));
  for (const node of packet.nodes) {
    assert.ok(included.has(node.eventId));
    assert.equal(node.status, "source-adapted");
    assert.equal(node.passed, true);
    assert.equal(node.blockers.includes("real-host-E2E-not-run"), false);
    const activeTest = RETIRED_CONTRACT_REPLACEMENTS.get(node.contractTest) || node.contractTest;
    assert.ok(fs.existsSync(path.join(ROOT, activeTest)), activeTest);
  }
});

test("G3 Wave 1 adapter contracts are reproducible without browser E2E", () => {
  const result = childProcess.spawnSync(process.execPath, ["--test", ...CONTRACT_TESTS], {
    cwd: ROOT,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
});
