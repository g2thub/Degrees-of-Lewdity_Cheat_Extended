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
  "tests/story_adapter_c2.test.js",
  "tests/story_adapter_d2.test.js",
];

test("G3 Wave 1 contract evidence is explicit and never claims exact-host verification", () => {
  const packet = JSON.parse(fs.readFileSync(EVIDENCE, "utf8"));
  assert.equal(packet.evidenceKind, "host-like-contract");
  assert.equal(packet.exactHost, false);
  assert.equal(packet.nodes.length, 6);
  const worklist = JSON.parse(fs.readFileSync(WORKLIST, "utf8"));
  const sourceAdapted = new Map(worklist.nodes.filter((node) => node.adaptationStatus === "source-adapted")
    .map((node) => [node.eventId, node]));
  for (const node of packet.nodes) {
    assert.equal(sourceAdapted.get(node.eventId)?.verified, false);
    assert.equal(node.status, "source-adapted");
    assert.equal(node.passed, true);
    assert.ok(node.blockers.includes("real-host-E2E-not-run"));
    assert.ok(fs.existsSync(path.join(ROOT, node.contractTest)));
  }
});

test("G3 Wave 1 host-like adapter contracts and pre-E2E checks are reproducible", () => {
  const result = childProcess.spawnSync(process.execPath, ["--test", "tests/pre_e2e_checks.test.js", ...CONTRACT_TESTS], {
    cwd: ROOT,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
});
