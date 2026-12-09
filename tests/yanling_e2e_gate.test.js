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
  assert.equal(runner.REBOOT_EVERY_RUNS, 80);

  // CLI argument parsing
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
  assert.equal(parsed.includeStarters, false);
  assert.equal(parsed.summaryFile, "/tmp/summary.md");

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

test("Slice 2b: evaluatePresetProbeResult enforces strict gates across instant action, scene-jump, watcher, and guard presets", async () => {
  const { evaluatePresetProbeResult, summarizePresetShardReport, formatPresetShardMarkdown } = await import(PRESET_RUNNER_URL);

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

  // 1. Instant action preset (normal undoable)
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
  };
  assert.deepEqual(evaluatePresetProbeResult(goodInstant), { ok: true, reasons: [] });

  assert.equal(evaluatePresetProbeResult({ ...goodInstant, execOk: false, execError: "bad step" }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodInstant, undoOk: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodInstant, undoable: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodInstant, pageErrors: ["TypeError: boom"] }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodInstant, domErrors: ["Error: <<set>>"] }).ok, false);

  // 1b. Overlay-only instant action (e.g. item_open_wardrobe)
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
  };
  assert.deepEqual(evaluatePresetProbeResult(goodOverlayInstant), { ok: true, reasons: [] });
  assert.equal(evaluatePresetProbeResult({ ...goodOverlayInstant, overlayOpened: false }).ok, false);

  // 2. Scene-jump action preset (live & sandbox)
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
    ...baseCleanErrors,
  };
  assert.deepEqual(evaluatePresetProbeResult(goodSceneJump), { ok: true, reasons: [] });

  assert.equal(evaluatePresetProbeResult({ ...goodSceneJump, passageEmpty: true }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodSceneJump, targetReached: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodSceneJump, hasRawErrorText: true }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodSceneJump, dolErrorsLog: ["Runtime err"] }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodSceneJump, endEventError: "Missing event" }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodSceneJump, pendingRuntimeAfter: true }).ok, false);

  // Scene-jump via trigger_event_entry in sandbox mode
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

  // 3. Watcher preset
  const goodWatcher = {
    presetId: "yl_d01_watch_body_temperature",
    domainId: "D01",
    kind: "watcher",
    executionKind: "instant",
    readOk: true,
    display: "37.0°C",
    ...baseCleanErrors,
  };
  assert.deepEqual(evaluatePresetProbeResult(goodWatcher), { ok: true, reasons: [] });
  assert.equal(evaluatePresetProbeResult({ ...goodWatcher, readOk: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodWatcher, display: "" }).ok, false);

  // 4. Guard preset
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
  };
  assert.deepEqual(evaluatePresetProbeResult(goodGuard), { ok: true, reasons: [] });
  assert.equal(evaluatePresetProbeResult({ ...goodGuard, canRegister: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodGuard, evalOk: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodGuard, sandboxAutoPaused: false }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodGuard, sandboxFiredCount: 1 }).ok, false);
  assert.equal(evaluatePresetProbeResult({ ...goodGuard, stepsExecOk: false }).ok, false);

  // 5. Summary & Markdown aggregation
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
  assert.equal(summaryPass.counts.byKind.actionInstant.passed, 1);
  assert.equal(summaryPass.counts.byKind.actionSceneJump.passed, 1);
  assert.equal(summaryPass.counts.byKind.watcher.passed, 1);
  assert.equal(summaryPass.counts.byKind.guard.passed, 1);
  assert.equal(summaryPass.counts.byDomain.D01.total, 3);
  assert.equal(summaryPass.counts.byDomain.D05.total, 1);

  const md = formatPresetShardMarkdown(summaryPass);
  assert.match(md, /Yanling Deep Presets Full E2E/);
  assert.match(md, /PASSED/);

  const summaryFail = summarizePresetShardReport({
    shardIndex: 0,
    shardCount: 8,
    totalCatalogPresets: 778,
    results: [
      { ...goodInstant, ok: true, reasons: [] },
      { ...goodSceneJump, ok: false, reasons: ["dom-error"] },
    ],
    blockedRequests: [],
  });
  assert.equal(summaryFail.passed, false);
  assert.equal(summaryFail.counts.failed, 1);
  assert.equal(summaryFail.failures.length, 1);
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

  // Cloud Shell /tmp & non-interactive nvm requirements
  assert.match(shText, /CE_E2E_TMP_ROOT:-?\/tmp\/ce-yanling-cloudshell/);
  assert.match(shText, /PLAYWRIGHT_BROWSERS_PATH=/);
  assert.match(shText, /\/usr\/local\/nvm\/nvm\.sh/);
  assert.match(shText, /sha256sum\s+-c\s+-/);
  assert.match(shText, /--proto\s+'=https'/);
  assert.match(shText, /--proto-redir\s+'=https'/);
  assert.match(shText, /--tlsv1\.2/);
  assert.equal(/\bgit\s+clone\b/.test(shText), false, "must use commit-pinned git fetch, never git clone");
  assert.match(shText, /git\s+-C\s+"\$REPO_ROOT"\s+status\s+--porcelain/);
  assert.match(shText, /e2e_browser_smoke\.mjs/);
  assert.match(shText, /e2e_yanling_presets_all\.mjs/);

  for (const flag of ["--smoke-only", "--presets-only", "--shard-index", "--shard-count", "--domain", "--keep-cache"]) {
    assert.equal(shText.includes(flag), true, `run_yanling_e2e_cloudshell.sh missing CLI flag ${flag}`);
  }

  // Fast argument-validation smoke checks (no Playwright/network/compile executed)
  const helpOut = childProcess.execFileSync("bash", [CLOUDSHELL_SCRIPT_PATH, "--help"], { encoding: "utf8" });
  assert.match(helpOut, /--smoke-only/);
  assert.match(helpOut, /--presets-only/);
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
