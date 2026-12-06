const test = require("node:test");
const assert = require("node:assert/strict");
const childProcess = require("node:child_process");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT = path.resolve(__dirname, "..");
const RUNNER_PATH = path.join(ROOT, "tools", "e2e_story_teleport_all.mjs");
const MERGER_PATH = path.join(ROOT, "tools", "merge_story_e2e_reports.mjs");
const RUNNER_URL = pathToFileURL(RUNNER_PATH).href;
const MERGER_URL = pathToFileURL(MERGER_PATH).href;

test("e2e_story_teleport_all.mjs and merge_story_e2e_reports.mjs pass node --check", () => {
  childProcess.execFileSync(process.execPath, ["--check", RUNNER_PATH], { stdio: "pipe" });
  childProcess.execFileSync(process.execPath, ["--check", MERGER_PATH], { stdio: "pipe" });
});

test("selectShardItems partitions items across all shards with zero overlap or loss", async () => {
  const { selectShardItems } = await import(RUNNER_URL);
  const items = Array.from({ length: 1979 }, (_, idx) => ({ id: idx }));
  const shardCount = 8;
  const collected = [];
  for (let shard = 0; shard < shardCount; shard += 1) {
    collected.push(...selectShardItems(items, shard, shardCount));
  }
  assert.equal(collected.length, 1979);
  const uniqueIds = new Set(collected.map(x => x.id));
  assert.equal(uniqueIds.size, 1979);

  assert.throws(() => selectShardItems(items, -1, 8), RangeError);
  assert.throws(() => selectShardItems(items, 8, 8), RangeError);
  assert.throws(() => selectShardItems(items, 0, 0), RangeError);
});

test("evaluateTeleportProbe enforces strict sandbox, live, chain, DOM, Errors.log, and empty-passage gates", async () => {
  const { evaluateTeleportProbe } = await import(RUNNER_URL);

  const validSandbox = {
    mode: "sandbox",
    triggerKind: "passage",
    launchOk: true,
    sandboxActiveDuring: true,
    exitOk: true,
    sandboxActiveAfterExit: false,
    restoredPassage: "Bedroom",
    currentPassage: "Beach",
    domErrors: [],
    dolErrorsLog: [],
    endEventError: null,
    hasRawErrorText: false,
    passageEmpty: false,
    linkCount: 3,
    pendingRuntimeAfter: false,
    pageErrors: [],
    blockingConsoleErrors: [],
    httpErrors: [],
    requestFailures: [],
    exitDomErrors: [],
    exitDolErrorsLog: [],
    exitPageErrors: [],
    exitBlockingConsoleErrors: [],
  };
  assert.deepEqual(evaluateTeleportProbe(validSandbox, { mode: "sandbox" }), { ok: true, reasons: [] });

  assert.equal(evaluateTeleportProbe({ ...validSandbox, domErrors: ["Error: <<if>> bad"] }, { mode: "sandbox" }).ok, false);
  assert.equal(evaluateTeleportProbe({ ...validSandbox, dolErrorsLog: ["Cannot read x"] }, { mode: "sandbox" }).ok, false);
  assert.equal(evaluateTeleportProbe({ ...validSandbox, endEventError: "Missing NPC" }, { mode: "sandbox" }).ok, false);
  assert.equal(evaluateTeleportProbe({ ...validSandbox, hasRawErrorText: true }, { mode: "sandbox" }).ok, false);
  assert.equal(evaluateTeleportProbe({ ...validSandbox, passageEmpty: true }, { mode: "sandbox" }).ok, false);
  assert.equal(evaluateTeleportProbe({ ...validSandbox, linkCount: 0 }, { mode: "sandbox" }).ok, false);
  assert.equal(evaluateTeleportProbe({ ...validSandbox, pendingRuntimeAfter: true }, { mode: "sandbox" }).ok, false);
  assert.equal(evaluateTeleportProbe({ ...validSandbox, restoredPassage: "Beach" }, { mode: "sandbox" }).ok, false);
  assert.equal(evaluateTeleportProbe({ ...validSandbox, sandboxActiveAfterExit: true }, { mode: "sandbox" }).ok, false);
  assert.equal(evaluateTeleportProbe({ ...validSandbox, exitDomErrors: ["exit err"] }, { mode: "sandbox" }).ok, false);

  const chainStuck = {
    ...validSandbox,
    mode: "live",
    triggerKind: "chain",
    currentPassage: "Bedroom",
  };
  const chainRes = evaluateTeleportProbe(chainStuck, { mode: "live" });
  assert.equal(chainRes.ok, false);
  assert.equal(chainRes.reasons.includes("chain-stayed-in-bedroom"), true);

  const chainGood = evaluateTeleportProbe(
    { ...chainStuck, currentPassage: "Dancing Lesson" },
    { mode: "live", expectedChainPassages: ["Dancing Lesson"] },
  );
  assert.equal(chainGood.ok, true);

  const uiBlocked = evaluateTeleportProbe(
    { ...validSandbox, overlayVisibleAfter: true, requireOverlayClosed: true },
    { mode: "sandbox" },
  );
  assert.equal(uiBlocked.ok, false);
  assert.equal(uiBlocked.reasons.includes("overlay-remained-open"), true);
});

test("extractWidgetBlockFromPassageText extracts exact widget blocks across quote styles", async () => {
  const { extractWidgetBlockFromPassageText } = await import(RUNNER_URL);
  const twee = [
    ":: Widgets Street [widget]",
    "<<widget \"eventsstreet\">>",
    "  <<if $rng gte 50>>street<</if>>",
    "<</widget>>",
    "",
    "<<widget 'other_widget'>>",
    "  <span>ok</span>",
    "<</widget>>",
  ].join("\n");

  const block1 = extractWidgetBlockFromPassageText(twee, "eventsstreet");
  assert.match(block1, /^<<widget "eventsstreet">>/);
  assert.match(block1, /<<\/widget>>$/);
  assert.equal(block1.includes("other_widget"), false);

  const block2 = extractWidgetBlockFromPassageText(twee, "other_widget");
  assert.match(block2, /^<<widget 'other_widget'>>/);
  assert.equal(extractWidgetBlockFromPassageText(twee, "missing_widget"), null);
});

test("mergeShardReports validates shard completeness and aggregates failures", async () => {
  const { mergeShardReports } = await import(MERGER_URL);
  const shard0 = {
    shardIndex: 0,
    shardCount: 2,
    storyEvents: [
      {
        eventId: "e1",
        playabilityTier: "L2",
        triggerKind: "passage",
        interactionForm: "named-npc",
        groupId: "npc:a",
        defaultMode: "live",
        riskLevel: "R1",
        poolContainer: null,
        pinId: null,
        runs: {
          sandbox: { ok: true, reasons: [], domErrors: [], dolErrorsLog: [], pageErrors: [], blockingConsoleErrors: [] },
          live: { ok: true, reasons: [], domErrors: [], dolErrorsLog: [], pageErrors: [], blockingConsoleErrors: [] },
        },
      },
    ],
    mapTeleport: { included: true, destinations: [{ ok: true, dest: "Park" }], specialHomes: [] },
    uiLaunch: { included: true, cases: [] },
    blockedRequests: [],
  };
  const shard1 = {
    shardIndex: 1,
    shardCount: 2,
    storyEvents: [
      {
        eventId: "e2",
        playabilityTier: "L1",
        triggerKind: "pool-pin",
        interactionForm: "random-encounter",
        groupId: "encounter:street",
        defaultMode: "live",
        riskLevel: "R1",
        poolContainer: "eventsstreet",
        pinId: "street_1",
        runs: {
          sandbox: {
            ok: false,
            reasons: ["launch-failed:pool-pin-target-absent"],
            detailReason: "pool-pin-target-absent",
            diagnostics: [{ code: "pool-pin-target-absent", availablePoolIds: ["street_2"] }],
            domErrors: [],
            dolErrorsLog: [],
            pageErrors: [],
            blockingConsoleErrors: [],
          },
          live: {
            ok: false,
            reasons: ["dom-error"],
            domErrors: ["Error: <<if>> line 12"],
            dolErrorsLog: [],
            pageErrors: [],
            blockingConsoleErrors: [],
          },
        },
      },
    ],
    mapTeleport: { included: false, destinations: [], specialHomes: [] },
    uiLaunch: { included: false, cases: [] },
    blockedRequests: [],
  };

  assert.throws(() => mergeShardReports([shard0], [], { expectedUniqueEvents: 2 }), /Missing shard reports: 1/);

  const merged = mergeShardReports([shard0, shard1], [{ eventsstreet: { kind: "widget", passageTitle: "Widgets Street", source: "x" } }], {
    expectedUniqueEvents: 2,
  });
  assert.equal(merged.report.passed, false);
  assert.equal(merged.report.counts.uniqueEvents, 2);
  assert.equal(merged.report.counts.sandboxPassed, 1);
  assert.equal(merged.report.counts.sandboxFailed, 1);
  assert.equal(merged.report.counts.livePassed, 1);
  assert.equal(merged.report.counts.liveFailed, 1);
  assert.equal(merged.report.groupedPoolContainers[0].container, "eventsstreet");
  assert.equal(merged.report.groupedPoolContainers[0].failedRuns, 2);
  assert.equal(Boolean(merged.mergedSources.eventsstreet), true);
});

test("evaluateTeleportProbe enforces fail-closed rollback contract when sourceCommentedOut is true", async () => {
  const { evaluateTeleportProbe } = await import(RUNNER_URL);

  const baseRollbackProbe = {
    mode: "sandbox",
    triggerKind: "pool-pin",
    launchOk: false,
    detailReason: "pool-pin-target-absent",
    diag: "pool-pin-target-absent",
    sandboxActiveDuring: false,
    exitOk: true,
    sandboxActiveAfterExit: false,
    restoredPassage: "Bedroom",
    currentPassage: "Bedroom",
    genitalsName: "naked",
    domErrors: [],
    dolErrorsLog: [],
    endEventError: null,
    hasRawErrorText: false,
    passageEmpty: false,
    linkCount: 0,
    pendingRuntimeAfter: false,
    pageErrors: [],
    blockingConsoleErrors: [],
    httpErrors: [],
    requestFailures: [],
    exitDomErrors: [],
    exitDolErrorsLog: [],
    exitPageErrors: [],
    exitBlockingConsoleErrors: [],
  };

  assert.deepEqual(evaluateTeleportProbe(baseRollbackProbe, { mode: "sandbox", sourceCommentedOut: true }), {
    ok: true,
    reasons: [],
  });

  const unexpectedLaunch = evaluateTeleportProbe(
    { ...baseRollbackProbe, launchOk: true },
    { mode: "sandbox", sourceCommentedOut: true },
  );
  assert.equal(unexpectedLaunch.ok, false);

  const wrongReason = evaluateTeleportProbe(
    { ...baseRollbackProbe, detailReason: "passage-missing", diag: "passage-missing" },
    { mode: "sandbox", sourceCommentedOut: true },
  );
  assert.equal(wrongReason.ok, false);

  const leakedSandbox = evaluateTeleportProbe(
    { ...baseRollbackProbe, sandboxActiveDuring: true },
    { mode: "sandbox", sourceCommentedOut: true },
  );
  assert.equal(leakedSandbox.ok, false);

  const wrongPassage = evaluateTeleportProbe(
    { ...baseRollbackProbe, currentPassage: "School Pool Entrance" },
    { mode: "sandbox", sourceCommentedOut: true },
  );
  assert.equal(wrongPassage.ok, false);

  const leakedChastity = evaluateTeleportProbe(
    { ...baseRollbackProbe, genitalsName: "chastity belt" },
    { mode: "sandbox", sourceCommentedOut: true },
  );
  assert.equal(leakedChastity.ok, false);

  const withDomError = evaluateTeleportProbe(
    { ...baseRollbackProbe, domErrors: ["Error: broken"] },
    { mode: "sandbox", sourceCommentedOut: true },
  );
  assert.equal(withDomError.ok, false);
  assert.equal(withDomError.reasons.includes("dom-error"), true);
});
