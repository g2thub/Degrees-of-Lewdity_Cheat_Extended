"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT = path.resolve(__dirname, "..");
const CI_WORKFLOW_PATH = path.join(ROOT, ".github", "workflows", "ci.yml");
const E2E_WORKFLOW_PATH = path.join(ROOT, ".github", "workflows", "e2e-browser.yml");
const SMOKE_PATH = path.join(ROOT, "tools", "e2e_browser_smoke.mjs");
const SMOKE_URL = pathToFileURL(SMOKE_PATH).href;
const PRESET_RUNNER_PATH = path.join(ROOT, "tools", "e2e_yanling_presets_all.mjs");
const PRESET_RUNNER_URL = pathToFileURL(PRESET_RUNNER_PATH).href;
const CLOUDSHELL_SCRIPT_PATH = path.join(ROOT, "tools", "run_yanling_e2e_cloudshell.sh");

test("Slice 1: ci.yml enforces node tools/audit_yanling_5source.js --strict gate", () => {
  const ciYaml = fs.readFileSync(CI_WORKFLOW_PATH, "utf8");
  assert.match(
    ciYaml,
    /run:\s*node tools\/audit_yanling_5source\.js --strict\b/,
    "ci.yml must execute node tools/audit_yanling_5source.js --strict",
  );
});

test("Slice 2a: e2e_yanling_presets_all.mjs passes node --check, parses CLI args, and partitions all 778 domain presets across 8 shards with zero loss", async () => {
  childProcess.execFileSync(process.execPath, ["--check", PRESET_RUNNER_PATH], { stdio: "pipe" });
  const runner = await import(PRESET_RUNNER_URL);

  assert.equal(typeof runner.parseArgs, "function");
  assert.equal(typeof runner.selectShardItems, "function");
  assert.equal(typeof runner.filterPresetsByDomain, "function");
  assert.equal(typeof runner.evaluatePresetProbeResult, "function");
  assert.equal(typeof runner.summarizePresetShardReport, "function");
  assert.equal(typeof runner.formatPresetShardMarkdown, "function");
  assert.equal(typeof runner.pickNextDeepStepLink, "function");
  assert.equal(typeof runner.formatPresetProgressLine, "function");
  assert.equal(typeof runner.formatPresetFailureLog, "function");
  assert.equal(runner.REBOOT_EVERY_RUNS, 80);
  assert.equal(runner.DEFAULT_DEEP_STEPS, 3);

  // CLI argument parsing (including default & custom --deep-steps)
  const parsed = runner.parseArgs([
    "--host-html", "/tmp/host.html",
    "--maplebirch-zip", "/tmp/mb.zip",
    "--ce-root", ROOT,
    "--output-dir", "/tmp/out",
    "--shard-index", "3",
    "--shard-count", "8",
    "--domain", "D05,D12B",
    "--summary-file", "/tmp/summary.md",
  ]);
  assert.equal(parsed.shardIndex, 3);
  assert.equal(parsed.shardCount, 8);
  assert.deepEqual(parsed.domains, ["D05", "D12B"]);
  assert.equal(parsed.includeStarters, true);
  assert.equal(parsed.summaryFile, "/tmp/summary.md");
  assert.equal(parsed.deepSteps, 3);

  const parsedNoStarters = runner.parseArgs([
    "--host-html", "/tmp/host.html",
    "--maplebirch-zip", "/tmp/mb.zip",
    "--ce-root", ROOT,
    "--output-dir", "/tmp/out",
    "--no-starters",
  ]);
  assert.equal(parsedNoStarters.includeStarters, false);

  const parsedExcludeStarters = runner.parseArgs([
    "--host-html", "/tmp/host.html",
    "--maplebirch-zip", "/tmp/mb.zip",
    "--ce-root", ROOT,
    "--output-dir", "/tmp/out",
    "--exclude-starters",
  ]);
  assert.equal(parsedExcludeStarters.includeStarters, false);

  const parsedCustomSteps = runner.parseArgs([
    "--host-html", "/tmp/host.html",
    "--maplebirch-zip", "/tmp/mb.zip",
    "--ce-root", ROOT,
    "--output-dir", "/tmp/out",
    "--deep-steps", "5",
  ]);
  assert.equal(parsedCustomSteps.deepSteps, 5);

  assert.throws(
    () => runner.parseArgs([
      "--host-html", "/tmp/h.html", "--maplebirch-zip", "/tmp/m.zip", "--ce-root", ROOT, "--output-dir", "/tmp/o",
      "--deep-steps", "0",
    ]),
    /Invalid --deep-steps/,
  );

  // Deep interactive link filtering excludes non-nav / Save / Load / Settings / Options / Restart / Random Name / .no-numberify
  // and prefers links whose dataPassage differs from currentPassage, falling back to first usable interactive link
  const pickedDiff = runner.pickNextDeepStepLink(
    [
      { index: 0, text: "Random Name", dataPassage: "Lake Ruin Box" },
      { index: 1, text: "Save", dataPassage: "Save" },
      { index: 2, text: "Load", dataPassage: "Load" },
      { index: 3, text: "Settings", dataPassage: "Settings" },
      { index: 4, text: "Options", dataPassage: "Options" },
      { index: 5, text: "Restart", dataPassage: "Start" },
      { index: 6, text: "Toggle Outfit", dataPassage: "Wardrobe", isNoNumberify: true },
      { index: 7, text: "Inspect again", dataPassage: "Lake Ruin Box" },
      { index: 8, text: "Open chest", dataPassage: "Lake Ruin Box Open" },
    ],
    { currentPassage: "Lake Ruin Box", visitedPassages: new Set(["Lake Ruin Box"]), clickedKeys: new Set() },
  );
  assert.equal(pickedDiff?.index, 8);

  const pickedFallback = runner.pickNextDeepStepLink(
    [
      { index: 0, text: "Settings", dataPassage: "Settings" },
      { index: 1, text: "Continue", dataPassage: "" },
    ],
    { currentPassage: "Lake Ruin Box", visitedPassages: new Set(["Lake Ruin Box"]), clickedKeys: new Set() },
  );
  assert.equal(pickedFallback?.index, 1);

  assert.equal(
    runner.pickNextDeepStepLink(
      [
        { index: 0, text: "Random Name", dataPassage: "" },
        { index: 1, text: "Restart", dataPassage: "Start" },
        { index: 2, text: "Hidden", dataPassage: "Next", hidden: true },
        { index: 3, text: "Disabled", dataPassage: "Next", disabled: true },
      ],
      { currentPassage: "Scene" },
    ),
    null,
  );

  assert.throws(
    () => runner.parseArgs(["--host-html", "/tmp/h.html", "--maplebirch-zip", "/tmp/m.zip", "--ce-root", ROOT]),
    /Missing required argument --output-dir/,
  );
  assert.throws(
    () => runner.parseArgs([
      "--host-html", "/tmp/h.html", "--maplebirch-zip", "/tmp/m.zip", "--ce-root", ROOT, "--output-dir", "/tmp/o",
      "--shard-index", "8", "--shard-count", "8",
    ]),
    /Invalid --shard-index/,
  );
  assert.throws(
    () => runner.parseArgs([
      "--host-html", "/tmp/h.html", "--maplebirch-zip", "/tmp/m.zip", "--ce-root", ROOT, "--output-dir", "/tmp/o",
      "--domain", "D99",
    ]),
    /Invalid --domain/,
  );

  // Real 778 domain presets partition across 8 shards with zero overlap or omission
  const presetsApi = require(path.join(ROOT, "scripts", "CE_YanlingPresets.js"));
  presetsApi.resetToStarters();
  presetsApi.loadRegisteredDomainsFromDisk({ scriptsDir: path.join(ROOT, "scripts") });
  const allDomainPresets = presetsApi.getAll().filter(p => !p.isStarter);
  assert.equal(allDomainPresets.length, 778);

  const collected = [];
  for (let shard = 0; shard < 8; shard += 1) {
    const part = runner.selectShardItems(allDomainPresets, shard, 8);
    assert.ok(part.length >= 97 && part.length <= 98, `shard ${shard} unexpected size ${part.length}`);
    collected.push(...part);
  }
  assert.equal(collected.length, 778);
  assert.equal(new Set(collected.map(p => p.id)).size, 778);

  // Domain filtering works for single & multi-domain specs
  const d05Only = runner.filterPresetsByDomain(allDomainPresets, ["D05"]);
  assert.ok(d05Only.length > 0);
  assert.equal(d05Only.every(p => p.domainId === "D05"), true);

  const d05And12B = runner.filterPresetsByDomain(allDomainPresets, ["D05", "D12B"]);
  assert.equal(d05And12B.every(p => p.domainId === "D05" || p.domainId === "D12B"), true);
  assert.ok(d05And12B.length > d05Only.length);
});

test("Slice 2b: evaluatePresetProbeResult enforces strict deep gates across instant action, scene-jump, watcher, and guard presets", async () => {
  const {
    evaluatePresetProbeResult,
    summarizePresetShardReport,
    formatPresetShardMarkdown,
    formatPresetProgressLine,
    formatPresetFailureLog,
  } = await import(PRESET_RUNNER_URL);

  const baseCleanErrors = {
    pageErrors: [],
    blockingConsoleErrors: [],
    httpErrors: [],
    requestFailures: [],
    domErrors: [],
    dolErrorsLog: [],
    endEventError: null,
    hasRawErrorText: false,
  };

  const baseCleanPostMutation = {
    postMutationPassage: "Bedroom",
    postMutationPassageOk: true,
    postMutationLinkCount: 5,
    postMutationSidebarOk: true,
    postMutationDomErrors: [],
    postMutationDolErrorsLog: [],
    postMutationEndEventError: null,
    postMutationHasRawErrorText: false,
    postMutationPageErrors: [],
    postMutationBlockingConsoleErrors: [],
    postMutationHttpErrors: [],
    postMutationRequestFailures: [],
  };

  // 1. Instant action preset (Phase 1 execute+undo + Phase 2 post-mutation passage & time-tick survival)
  const goodInstant = {
    presetId: "yl_d01_full_emergency_recovery",
    domainId: "D01",
    kind: "action",
    executionKind: "instant",
    execOk: true,
    changesCount: 3,
    undoable: true,
    undoOk: true,
    restoredCount: 10,
    ...baseCleanErrors,
    ...baseCleanPostMutation,
  };
  assert.deepEqual(evaluatePresetProbeResult(goodInstant), { ok: true, reasons: [] });

  assert.equal(evaluatePresetProbeResult({ ...goodInstant, execOk: false, execError: "bad step" }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodInstant, undoOk: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodInstant, undoable: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodInstant, pageErrors: ["TypeError: boom"] }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodInstant, domErrors: ["Error: <<set>>"] }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodInstant, postMutationPassageOk: false, postMutationPassage: "Hospital" }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodInstant, postMutationDomErrors: ["Error: <<pass>>"] }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodInstant, postMutationDolErrorsLog: ["Uncaught error"] }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodInstant, postMutationEndEventError: "bad-end" }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodInstant, postMutationHasRawErrorText: true }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodInstant, postMutationPageErrors: ["ReferenceError: x"] }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodInstant, postMutationBlockingConsoleErrors: ["[error] boom"] }).ok, false);

  // 1b. Overlay-only instant action (e.g. item_open_wardrobe) + post-mutation survival
  const goodOverlayInstant = {
    presetId: "yl_d03_wardrobe_open_portable",
    domainId: "D03",
    kind: "action",
    executionKind: "instant",
    execOk: true,
    changesCount: 1,
    isOverlayAction: true,
    overlayOpened: true,
    overlayClosedAfter: true,
    undoable: false,
    undoOk: null,
    ...baseCleanErrors,
    ...baseCleanPostMutation,
  };
  assert.deepEqual(evaluatePresetProbeResult(goodOverlayInstant), { ok: true, reasons: [] });
  assert.equal(evaluatePresetProbeResult({ ...goodOverlayInstant, overlayOpened: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodOverlayInstant, postMutationPassageOk: false }).ok, false);

  // 2. Scene-jump action preset (deep multi-step interactive playthrough: initialLinkCount, deepStepsCompleted, deepStepErrors)
  const goodSceneJump = {
    presetId: "yl_d05_lake_ruin_gold_chastity_box",
    domainId: "D05",
    kind: "action",
    executionKind: "scene-jump",
    execOk: true,
    targetPassage: "Lake Ruin Box",
    currentPassage: "Lake Ruin Box",
    targetReached: true,
    passageEmpty: false,
    pendingRuntimeAfter: false,
    sandboxActivated: false,
    initialLinkCount: 3,
    deepStepsCompleted: 3,
    visitedPassages: ["Lake Ruin Box", "Lake Ruin Box Open", "Lake Ruin", "Lake Underwater"],
    deepStepErrors: [],
    ...baseCleanErrors,
  };
  assert.deepEqual(evaluatePresetProbeResult(goodSceneJump), { ok: true, reasons: [] });

  assert.equal(evaluatePresetProbeResult({ ...goodSceneJump, passageEmpty: true }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodSceneJump, targetReached: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodSceneJump, hasRawErrorText: true }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodSceneJump, dolErrorsLog: ["Runtime err"] }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodSceneJump, endEventError: "Missing event" }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodSceneJump, pendingRuntimeAfter: true }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodSceneJump, initialLinkCount: 0 }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodSceneJump, deepStepsCompleted: 0 }).ok, false);
  assert.equal(
    evaluatePresetProbeResult({
      ...goodSceneJump,
      deepStepErrors: [{ step: 2, passage: "Lake Ruin", reasons: ["dom-error"], domErrors: ["Error: <<link>>"] }],
    }).ok,
    false,
  );

  // Scene-jump via trigger_event_entry in sandbox mode (deep playthrough + clean sandbox exit)
  const goodSandboxJump = {
    ...goodSceneJump,
    presetId: "yl_d02_trigger_street_exhibition_show",
    sandboxActivated: true,
    sandboxExitOk: true,
    sandboxActiveAfterExit: false,
    restoredPassage: "Bedroom",
    exitDomErrors: [],
    exitDolErrorsLog: [],
    exitPageErrors: [],
    exitBlockingConsoleErrors: [],
  };
  assert.deepEqual(evaluatePresetProbeResult(goodSandboxJump), { ok: true, reasons: [] });
  assert.equal(evaluatePresetProbeResult({ ...goodSandboxJump, sandboxExitOk: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodSandboxJump, sandboxActiveAfterExit: true }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodSandboxJump, restoredPassage: "Beach" }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodSandboxJump, deepStepsCompleted: 0 }).ok, false);

  // 3. Watcher preset (readMetric + real DOM render via CEYanlingUI.renderSidebar + 0 injected <img>)
  const goodWatcher = {
    presetId: "yl_d01_watch_body_temperature",
    domainId: "D01",
    kind: "watcher",
    executionKind: "instant",
    readOk: true,
    display: "37.0°C",
    watcherRenderOk: true,
    watcherRenderedValue: "37.0°C",
    watcherInjectedImgCount: 0,
    ...baseCleanErrors,
  };
  assert.deepEqual(evaluatePresetProbeResult(goodWatcher), { ok: true, reasons: [] });
  assert.equal(evaluatePresetProbeResult({ ...goodWatcher, readOk: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodWatcher, display: "" }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodWatcher, watcherRenderOk: false, watcherRenderError: "empty" }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodWatcher, watcherRenderedValue: "" }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodWatcher, watcherInjectedImgCount: 1 }).ok, false);

  // 4. Guard preset (sandbox auto-pause + steps exec/undo + post-mutation passage & time-tick survival)
  const goodGuard = {
    presetId: "yl_d01_guard_stress_trauma_passout",
    domainId: "D01",
    kind: "guard",
    executionKind: "instant",
    canRegister: true,
    evalOk: true,
    sandboxAutoPaused: true,
    sandboxFiredCount: 0,
    stepsExecOk: true,
    stepsUndoOk: true,
    ...baseCleanErrors,
    ...baseCleanPostMutation,
  };
  assert.deepEqual(evaluatePresetProbeResult(goodGuard), { ok: true, reasons: [] });
  assert.equal(evaluatePresetProbeResult({ ...goodGuard, canRegister: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodGuard, evalOk: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodGuard, sandboxAutoPaused: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodGuard, sandboxFiredCount: 1 }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodGuard, stepsExecOk: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodGuard, postMutationPassageOk: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodGuard, postMutationDomErrors: ["Error: <<pass>>"] }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodGuard, postMutationDolErrorsLog: ["err"] }).ok, false);

  // 5. Summary, Markdown aggregation & streaming stderr diagnostics
  const summaryPass = summarizePresetShardReport({
    shardIndex: 0,
    shardCount: 8,
    totalCatalogPresets: 778,
    results: [
      { ...goodInstant, ok: true, reasons: [] },
      { ...goodSceneJump, ok: true, reasons: [] },
      { ...goodWatcher, ok: true, reasons: [] },
      { ...goodGuard, ok: true, reasons: [] },
    ],
    blockedRequests: [],
  });
  assert.equal(summaryPass.passed, true);
  assert.equal(summaryPass.counts.total, 4);
  assert.equal(summaryPass.counts.passed, 4);
  assert.equal(summaryPass.counts.failed, 0);
  assert.equal(summaryPass.counts.deepStepsCompleted, 3);
  assert.equal(summaryPass.counts.postMutationChecksPassed, 2);
  assert.equal(summaryPass.counts.postMutationChecksTotal, 2);
  assert.equal(summaryPass.counts.byKind.actionInstant.passed, 1);
  assert.equal(summaryPass.counts.byKind.actionSceneJump.passed, 1);
  assert.equal(summaryPass.counts.byKind.watcher.passed, 1);
  assert.equal(summaryPass.counts.byKind.guard.passed, 1);
  assert.equal(summaryPass.counts.byDomain.D01.total, 3);
  assert.equal(summaryPass.counts.byDomain.D05.total, 1);

  const md = formatPresetShardMarkdown(summaryPass);
  assert.match(md, /Yanling Deep Presets Full E2E/);
  assert.match(md, /PASSED/);
  assert.match(md, /Deep Interactive Steps Completed.*3/);
  assert.match(md, /Post-Mutation.*2\/2/);

  const progressLine = formatPresetProgressLine({
    shardIndex: 2,
    completed: 20,
    total: 195,
    passed: 20,
    failed: 0,
    deepStepsCompleted: 18,
    postMutationChecksPassed: 12,
  });
  assert.match(progressLine, /\[shard 2\] 20\/195 \(pass=20, fail=0, deepSteps=18/);

  const failRow = {
    ...goodSceneJump,
    ok: false,
    reasons: ["scene-jump-deep-step-error"],
    deepStepErrors: [{ step: 2, passage: "Lake Ruin", reasons: ["dom-error"] }],
  };
  const failLog = formatPresetFailureLog(2, failRow);
  assert.match(failLog, /\[shard 2\] FAIL yl_d05_lake_ruin_gold_chastity_box/);
  assert.match(failLog, /scene-jump-deep-step-error/);
  assert.match(failLog, /Lake Ruin Box/);
  assert.match(failLog, /deepStepErrors=/);

  const summaryFail = summarizePresetShardReport({
    shardIndex: 0,
    shardCount: 8,
    totalCatalogPresets: 778,
    results: [
      { ...goodInstant, ok: true, reasons: [] },
      failRow,
    ],
    blockedRequests: [],
  });
  assert.equal(summaryFail.passed, false);
  assert.equal(summaryFail.counts.failed, 1);
  assert.equal(summaryFail.failures.length, 1);
  assert.equal(summaryFail.failures[0].deepStepErrors.length, 1);
});

test("Slice 3: e2e_browser_smoke.mjs exports runYanlingInteractiveChecks and evaluateYanlingInteractiveGates covering all 6 Yanling flows", async () => {
  const smoke = await import(SMOKE_URL);
  assert.equal(typeof smoke.runYanlingInteractiveChecks, "function");
  assert.equal(typeof smoke.evaluateYanlingInteractiveGates, "function");

  const validEvidence = {
    menuAndSwitches: {
      ok: true,
      hasYanlingTab: true,
      hasTraitGuardTab: true,
      hasLegacyQuickYanlingTab: false,
      legacyDetailsCount: 0,
      checkboxCount: 5,
      allFiveToggledOn: true,
      allFiveRestoredOff: true,
      domErrorCount: 0,
    },
    onboardingAndPresets: {
      ok: true,
      heroVisible: true,
      hasActionStarter: true,
      hasWatcherStarter: true,
      hasGuardStarter: true,
      tryActionMutated: true,
      pinnedFromHero: true,
      presetDomainButtonCount: 13,
      presetDomainTotalCount: 778,
      watcherAndGuardPinned: true,
    },
    builderAndUndo: {
      ok: true,
      stepCount: 3,
      hasInstantBadge: true,
      savedCardFound: true,
      feedbackOk: true,
      mutatedState: true,
      undoButtonPresent: true,
      restoredExactState: true,
      undoClearedAfter: true,
    },
    sidebarLightView: {
      ok: true,
      sidebarRootPresent: true,
      watcherRendered: true,
      actionButtonWithBadge: true,
      guardCapsuleActive: true,
      manageButtonPresent: true,
      sidebarClickMutated: true,
      watcherRefreshed: true,
    },
    autoGuardLifecycle: {
      ok: true,
      passageGuardFired: true,
      sandboxEntered: true,
      sandboxGuardStatePaused: true,
      sidebarCapsuleSandboxPaused: true,
      zeroMutationInSandbox: true,
      sandboxExited: true,
      postSandboxResumedAndFired: true,
    },
    shareAndCode: {
      ok: true,
      manageBtnOpenedYanlingTab: true,
      advancedInitiallyCollapsed: true,
      codeCardCreatedWithRiskBadge: true,
      exportedPrefixValid: true,
      previewCodeUncheckedByDefault: true,
      previewHasHighRiskWarning: true,
      previewShowsExpandedSource: true,
      suffixImportPreservedBoth: true,
      codeNotDuplicatedWhenUnchecked: true,
      jsExecOk: true,
      sugarcubeExecOk: true,
      badScriptHandledGracefully: true,
      xssBlockedAndZeroInjectedImg: true,
    },
  };

  assert.deepEqual(smoke.evaluateYanlingInteractiveGates(validEvidence), { passed: true, reasons: [] });

  // Each of the 6 pillars fails closed on regressions
  assert.equal(
    smoke.evaluateYanlingInteractiveGates({
      ...validEvidence,
      menuAndSwitches: { ...validEvidence.menuAndSwitches, hasLegacyQuickYanlingTab: true },
    }).passed,
    false,
  );
  assert.equal(
    smoke.evaluateYanlingInteractiveGates({
      ...validEvidence,
      onboardingAndPresets: { ...validEvidence.onboardingAndPresets, heroVisible: false },
    }).passed,
    false,
  );
  assert.equal(
    smoke.evaluateYanlingInteractiveGates({
      ...validEvidence,
      builderAndUndo: { ...validEvidence.builderAndUndo, restoredExactState: false },
    }).passed,
    false,
  );
  assert.equal(
    smoke.evaluateYanlingInteractiveGates({
      ...validEvidence,
      sidebarLightView: { ...validEvidence.sidebarLightView, watcherRefreshed: false },
    }).passed,
    false,
  );
  assert.equal(
    smoke.evaluateYanlingInteractiveGates({
      ...validEvidence,
      autoGuardLifecycle: { ...validEvidence.autoGuardLifecycle, zeroMutationInSandbox: false },
    }).passed,
    false,
  );
  assert.equal(
    smoke.evaluateYanlingInteractiveGates({
      ...validEvidence,
      shareAndCode: { ...validEvidence.shareAndCode, previewCodeUncheckedByDefault: false },
    }).passed,
    false,
  );
  assert.equal(
    smoke.evaluateYanlingInteractiveGates({
      ...validEvidence,
      shareAndCode: { ...validEvidence.shareAndCode, xssBlockedAndZeroInjectedImg: false },
    }).passed,
    false,
  );

  // Source wiring check for exact live DOM selectors
  const smokeSrc = fs.readFileSync(SMOKE_PATH, "utf8");
  for (const needle of [
    'data-tab-id="yanling"',
    'data-tab-id="traitGuardSwitches"',
    "quickYanling",
    "CE-yanling-panel-root",
    "CE-yanling-sidebar-root",
    'data-role="onboarding-hero"',
    'data-action="undo"',
    'data-role="sidebar-guard-capsule"',
    'data-role="share-import-preview"',
    'data-role="advanced-mode"',
    "runYanlingInteractiveChecks(",
  ]) {
    assert.equal(smokeSrc.includes(needle), true, `e2e_browser_smoke.mjs missing expected Yanling selector/hook: ${needle}`);
  }

  // Behavioral test: Check 4k closes stale Dialog, resets stale currentOverlay & hidden classes,
  // ensures Bedroom BEFORE calling window.CEiconClicked(), and throws detailed DOM snapshot on timeout.
  const eventsLog = [];
  const makeClassList = initial => {
    const set = new Set(initial);
    return {
      add: cls => set.add(cls),
      remove: cls => set.delete(cls),
      contains: cls => set.has(cls),
      toString: () => Array.from(set).join(" "),
    };
  };
  const parentCls = makeClassList(["overlay-wrap"]);
  const overlayCls = makeClassList(["open-stale"]);
  const overlayParent = {
    classList: parentCls,
    get className() { return parentCls.toString(); },
  };
  const overlayEl = {
    classList: overlayCls,
    parentElement: overlayParent,
    attrs: { "data-overlay": "CEcheatMenu" },
    get className() { return overlayCls.toString(); },
    getAttribute(k) { return this.attrs[k] ?? null; },
    removeAttribute(k) { delete this.attrs[k]; },
  };
  const titleEl = { innerHTML: '<div id="cheat_extended_options">stale-title</div>' };
  const optsEl = {
    querySelectorAll: () => [
      { dataset: { tabId: "quickTab" }, textContent: "左側快捷", className: "" },
    ],
  };

  let dialogOpen = true;
  const mockState = {
    passage: "Clothing Shop",
    temporary: { currentOverlay: "CEcheatMenu" },
    variables: {},
  };
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  try {
    globalThis.document = {
      getElementById(id) {
        if (id === "customOverlay") return overlayEl;
        if (id === "customOverlayTitle") return titleEl;
        if (id === "cheat_extended_options") return optsEl;
        return null;
      },
    };
    globalThis.window = {
      SugarCube: {
        State: mockState,
        Story: { has: name => name === "Bedroom" },
        Engine: {
          isIdle: () => true,
          play: name => {
            eventsLog.push(`Engine.play:${name}`);
            mockState.passage = name;
          },
        },
        Dialog: {
          isOpen: () => dialogOpen,
          close: () => {
            eventsLog.push("Dialog.close");
            dialogOpen = false;
          },
        },
      },
      State: mockState,
      T: mockState.temporary,
      localStorage: { removeItem: () => {} },
      setup: {
        CEYanlingStore: { reload: () => {} },
        CEYanlingRuntime: { clearUndo: () => {} },
      },
      closeOverlay: () => {
        eventsLog.push("closeOverlay");
      },
      CEiconClicked: () => {
        eventsLog.push(
          `CEiconClicked:passage=${mockState.passage}:dialogOpen=${dialogOpen}:currentOverlay=${String(mockState.temporary.currentOverlay)}:overlayHidden=${overlayCls.contains("hidden")}:parentHidden=${parentCls.contains("hidden")}`,
        );
      },
    };

    const mockPage = {
      async evaluate(fn, arg) {
        return fn(arg);
      },
      async waitForFunction(fn) {
        assert.equal(Boolean(fn()), true);
      },
      async waitForSelector(selector) {
        if (selector.includes('data-tab-id="yanling"')) {
          throw new Error("Timeout 10000ms exceeded");
        }
      },
    };

    await assert.rejects(
      () =>
        smoke.runYanlingInteractiveChecks(mockPage, {
          waitForEngineIdle: async () => {},
          waitTwoRafs: async () => { eventsLog.push("twoRafs"); },
        }),
      err => {
        const msg = String(err?.message || err);
        assert.match(msg, /currentOverlay/);
        assert.match(msg, /overlayClassName/);
        assert.match(msg, /parentClassName/);
        assert.match(msg, /customOverlayTitleHtml/);
        assert.match(msg, /stale-title/);
        assert.match(msg, /quickTab/);
        return true;
      },
    );

    const iconCall = eventsLog.find(e => e.startsWith("CEiconClicked:"));
    assert.ok(iconCall, `expected CEiconClicked call, log=${JSON.stringify(eventsLog)}`);
    assert.equal(
      iconCall,
      "CEiconClicked:passage=Bedroom:dialogOpen=false:currentOverlay=undefined:overlayHidden=true:parentHidden=true",
    );
    assert.ok(eventsLog.includes("Dialog.close"));
    assert.ok(eventsLog.includes("closeOverlay"));
    assert.ok(eventsLog.includes("Engine.play:Bedroom"));
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
  }
});

test("Slice 4a: run_yanling_e2e_cloudshell.sh is executable, LF-only, bash -n clean, pinned to e2e-browser.yml, and /tmp-isolated", () => {
  assert.equal(fs.existsSync(CLOUDSHELL_SCRIPT_PATH), true, "tools/run_yanling_e2e_cloudshell.sh must exist");
  const stat = fs.statSync(CLOUDSHELL_SCRIPT_PATH);
  assert.ok((stat.mode & 0o111) !== 0, "tools/run_yanling_e2e_cloudshell.sh must be executable (+x)");

  const rawBuf = fs.readFileSync(CLOUDSHELL_SCRIPT_PATH);
  assert.equal(rawBuf.includes("\r\n"), false, "tools/run_yanling_e2e_cloudshell.sh must use LF line endings");

  childProcess.execFileSync("bash", ["-n", CLOUDSHELL_SCRIPT_PATH], { stdio: "pipe" });

  const shText = rawBuf.toString("utf8");
  const e2eYaml = fs.readFileSync(E2E_WORKFLOW_PATH, "utf8");

  // Extract env pins from e2e-browser.yml and assert exact parity in Cloud Shell script
  const envMatch = e2eYaml.match(/^env:\r?\n((?:  [A-Z0-9_]+:.*\r?\n)+)/m);
  assert.ok(envMatch, "e2e-browser.yml must declare top-level env block");
  const wfEnv = {};
  for (const line of envMatch[1].split(/\r?\n/)) {
    const m = line.match(/^\s{2}([A-Z0-9_]+):\s*(.+?)\s*$/);
    if (m) wfEnv[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }

  for (const pinKey of [
    "DOL_SOURCE_REPO",
    "DOL_VERSION",
    "DOL_COMMIT",
    "DONOR_MODLOADER_ZIP_URL",
    "DONOR_MODLOADER_ZIP_SHA256",
    "DEFAULT_MAPLEBIRCH_ZIP_URL",
    "DEFAULT_MAPLEBIRCH_ZIP_SHA256",
    "PLAYWRIGHT_VERSION",
  ]) {
    assert.ok(wfEnv[pinKey], `workflow missing env.${pinKey}`);
    assert.equal(
      shText.includes(wfEnv[pinKey]),
      true,
      `run_yanling_e2e_cloudshell.sh must pin exact ${pinKey}=${wfEnv[pinKey]}`,
    );
  }

  // Cloud Shell /tmp, Playwright download resilience & non-interactive nvm requirements
  assert.match(shText, /CE_E2E_TMP_ROOT:-?\/tmp\/ce-yanling-cloudshell/);
  assert.match(shText, /PLAYWRIGHT_BROWSERS_PATH=/);
  assert.match(shText, /export\s+PLAYWRIGHT_DOWNLOAD_CONNECTION_TIMEOUT=120000\b/);
  assert.match(shText, /\/usr\/local\/nvm\/nvm\.sh/);
  assert.match(shText, /sha256sum\s+-c\s+-/);
  assert.match(shText, /--proto\s+'=https'/);
  assert.match(shText, /--proto-redir\s+'=https'/);
  assert.match(shText, /--tlsv1\.2/);
  assert.equal(/\bgit\s+clone\b/.test(shText), false, "must use commit-pinned git fetch, never git clone");
  assert.match(shText, /git\s+-C\s+"\$REPO_ROOT"\s+status\s+--porcelain/);
  assert.match(shText, /e2e_browser_smoke\.mjs/);
  assert.match(shText, /e2e_yanling_presets_all\.mjs/);

  for (const flag of ["--smoke-only", "--presets-only", "--shard-index", "--shard-count", "--domain", "--deep-steps", "--keep-cache"]) {
    assert.equal(shText.includes(flag), true, `run_yanling_e2e_cloudshell.sh missing CLI flag ${flag}`);
  }

  // Fast argument-validation smoke checks (no Playwright/network/compile executed)
  const helpOut = childProcess.execFileSync("bash", [CLOUDSHELL_SCRIPT_PATH, "--help"], { encoding: "utf8" });
  assert.match(helpOut, /--smoke-only/);
  assert.match(helpOut, /--presets-only/);
  assert.match(helpOut, /--deep-steps/);
  assert.match(helpOut, /--keep-cache/);

  const conflictRes = childProcess.spawnSync(
    "bash",
    [CLOUDSHELL_SCRIPT_PATH, "--smoke-only", "--presets-only"],
    { encoding: "utf8" },
  );
  assert.notEqual(conflictRes.status, 0, "--smoke-only + --presets-only must fail closed");

  const repoPollutionRes = childProcess.spawnSync(
    "bash",
    [CLOUDSHELL_SCRIPT_PATH, "--smoke-only"],
    {
      encoding: "utf8",
      env: { ...process.env, CE_E2E_TMP_ROOT: path.join(ROOT, "forbidden-inside-repo") },
    },
  );
  assert.notEqual(repoPollutionRes.status, 0, "CE_E2E_TMP_ROOT inside repo must be rejected fail-closed");
});

test("Slice 4b: e2e-browser.yml triggers on Yanling data/scripts and runs 8-shard yanling-presets-full-e2e job", () => {
  const yamlText = fs.readFileSync(E2E_WORKFLOW_PATH, "utf8");

  const onBlockMatch = yamlText.match(/^on:\r?\n([\s\S]*?)^\S/m);
  assert.ok(onBlockMatch, "e2e-browser.yml must declare on: block");
  const pathsMatch = onBlockMatch[1].match(/^\s{4}paths:\r?\n((?:\s{6}-\s+.*\r?\n)+)/m);
  assert.ok(pathsMatch, "e2e-browser.yml must declare pull_request.paths");
  const pathsList = pathsMatch[1]
    .split(/\r?\n/)
    .map(l => l.trim().replace(/^-\s*/, "").replace(/^['"]|['"]$/g, ""))
    .filter(Boolean);

  for (const requiredPath of [
    "data/yanling/0.5.13.8/**",
    "tools/e2e_yanling_presets_all.mjs",
    "tools/run_yanling_e2e_cloudshell.sh",
  ]) {
    assert.equal(pathsList.includes(requiredPath), true, `e2e-browser.yml pull_request.paths missing ${requiredPath}`);
  }

  assert.match(yamlText, /^\s{2}yanling-presets-full-e2e:\s*$/m, "e2e-browser.yml missing yanling-presets-full-e2e job");
  const jobIdx = yamlText.search(/^\s{2}yanling-presets-full-e2e:\s*$/m);
  const jobBlock = yamlText.slice(jobIdx);
  assert.match(jobBlock, /needs:\s*\[cloud-e2e\]/);
  assert.match(jobBlock, /shard:\s*\[0,\s*1,\s*2,\s*3,\s*4,\s*5,\s*6,\s*7\]/);
  assert.match(jobBlock, /tools\/e2e_yanling_presets_all\.mjs/);
  assert.match(jobBlock, /--shard-count\s+8\b/);
  assert.match(jobBlock, /path:\s*\/tmp\/ce-e2e-host-cache/);
});
