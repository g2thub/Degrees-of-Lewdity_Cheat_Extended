const test = require("node:test");
const assert = require("node:assert/strict");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT = path.resolve(__dirname, "..");
const E2E_SMOKE_PATH = path.join(ROOT, "tools", "e2e_browser_smoke.mjs");
const E2E_SMOKE_URL = pathToFileURL(E2E_SMOKE_PATH).href;

test("Slice 1: tightened 404 filter tolerates only known static assets and rejects unexpected 404/HTTP errors", async () => {
  const smoke = await import(E2E_SMOKE_URL);
  assert.equal(typeof smoke.isIgnorableAssetUrl, "function");
  assert.equal(typeof smoke.isIgnorableAssetConsoleError, "function");
  assert.equal(typeof smoke.isBlockingConsoleError, "function");

  const allowedAssetCases = [
    [
      "Failed to load resource: the server responded with a status of 404 (File not found)",
      "http://127.0.0.1:45678/img/bg.png",
    ],
    [
      "Failed to load resource: the server responded with a status of 404 (File not found)",
      "http://127.0.0.1:45678/audio/bgm.ogg?v=1",
    ],
    [
      "Failed to load resource: the server responded with a status of 404 (File not found)",
      "http://127.0.0.1:45678/sfx/click.wav",
    ],
    [
      "Failed to load resource: the server responded with a status of 404 (File not found)",
      "http://127.0.0.1:45678/music/theme.mp3",
    ],
    [
      "Failed to load resource: the server responded with a status of 404 (File not found)",
      "http://127.0.0.1:45678/favicon.ico",
    ],
    [
      "GET http://127.0.0.1:45678/img/character/hair.svg net::ERR_FILE_NOT_FOUND",
      "",
    ],
    [
      "Error during effect 'drawImage' CanvasRenderingContext2D invalid state",
      "",
    ],
    [
      "Failed to load resource: the server responded with a status of 404 (Not Found)",
      "http://127.0.0.1:45678/style.css",
    ],
    [
      "Failed to load resource: the server responded with a status of 404 (Not Found)",
      "http://127.0.0.1:45678/usettings.js",
    ],
  ];

  for (const [text, url] of allowedAssetCases) {
    assert.equal(
      smoke.isIgnorableAssetConsoleError(text, url),
      true,
      `expected ignorable asset error: ${text} (${url})`,
    );
    assert.equal(
      smoke.isBlockingConsoleError(text, url),
      false,
      `expected non-blocking asset error: ${text} (${url})`,
    );
  }

  const forbiddenErrorCases = [
    [
      "Failed to load resource: the server responded with a status of 404 (File not found)",
      "http://127.0.0.1:45678/mods/cheat-extended.mod.zip",
    ],
    [
      "Failed to load resource: the server responded with a status of 404 (File not found)",
      "http://127.0.0.1:45678/modList.json",
    ],
    [
      "Failed to load resource: the server responded with a status of 404 (File not found)",
      "http://127.0.0.1:45678/scripts/CE_StoryCatalog.js",
    ],
    [
      "Failed to load resource: the server responded with a status of 404 (File not found)",
      "http://127.0.0.1:45678/css/CE_CSS.css",
    ],
    [
      "Failed to load resource: the server responded with a status of 404 (File not found)",
      "http://127.0.0.1:45678/app.js",
    ],
    [
      "Failed to load resource: the server responded with a status of 404 (File not found)",
      "http://127.0.0.1:45678/boot.json",
    ],
    [
      "Failed to load resource: the server responded with a status of 404 (File not found)",
      "",
    ],
    [
      "GET http://127.0.0.1:45678/story-events.json net::ERR_FILE_NOT_FOUND",
      "",
    ],
    [
      "Failed to load resource: the server responded with a status of 500 (Internal Server Error)",
      "http://127.0.0.1:45678/img/bg.png",
    ],
  ];

  for (const [text, url] of forbiddenErrorCases) {
    assert.equal(
      smoke.isIgnorableAssetConsoleError(text, url),
      false,
      `unexpected 404/500 must NOT be ignored: ${text} (${url})`,
    );
    assert.equal(
      smoke.isBlockingConsoleError(text, url),
      true,
      `unexpected 404/500 must block E2E: ${text} (${url})`,
    );
  }
});

test("Slice 2: live catalogAudit fails closed on unknown trigger.kind and verifies chain adapter mount/presence", async () => {
  const smoke = await import(E2E_SMOKE_URL);
  assert.equal(typeof smoke.auditCatalogTargets, "function");

  const { EVENTS } = require("../scripts/CE_StoryCatalog.js");
  const allPassages = new Set();
  const allMacros = new Set();
  for (const ev of EVENTS) {
    const t = ev.trigger || {};
    if (t.passage) allPassages.add(t.passage);
    if (t.target && t.kind === "passage") allPassages.add(t.target);
    if (t.entryPassage) allPassages.add(t.entryPassage);
    if (t.storyStart) allPassages.add(t.storyStart);
    if (t.poolPassage) allPassages.add(t.poolPassage);
    if (t.poolWidget) allMacros.add(t.poolWidget);
    if (t.poolName) allMacros.add(t.poolName);
    if (t.pool) allMacros.add(t.pool);
    if (t.widget) allMacros.add(t.widget);
    if (t.widgetName) allMacros.add(t.widgetName);
    if (t.target && t.kind === "widget") allMacros.add(t.target);
  }

  const fakeStory = { has: name => allPassages.has(name) };
  const fakeMacro = { has: name => allMacros.has(name), get: name => (allMacros.has(name) ? { handler() {} } : null) };
  const fullSetup = {
    CEStoryC1SoupKitchenMaths: { inspect() {}, launch() {} },
    CEStoryW2MathsProject: { inspect() {}, launch() {} },
    CEStoryB1DancingLesson: { inspect() {}, launch() {} },
    CEStoryD1HeelLesson: { inspect() {}, launch() {} },
    CEStoryB2YogaClass: { inspect() {}, launch() {} },
    CEStoryD2StallRent: { inspect() {}, launch() {} },
    CEStoryMineAdapter: {
      adapterFor(id) {
        return id.includes("mines") ? { inspect() {}, launch() {} } : null;
      },
    },
  };

  // 1. Real 1,979-event catalog passes when all passages, macros, and chain adapters are mounted
  const validAudit = smoke.auditCatalogTargets({
    events: EVENTS,
    story: fakeStory,
    macro: fakeMacro,
    setup: fullSetup,
  });
  assert.equal(validAudit.total, EVENTS.length);
  assert.equal(validAudit.missingCount, 0, JSON.stringify(validAudit.missingSample));

  // 2. Unknown trigger.kind fails closed
  const unknownKindAudit = smoke.auditCatalogTargets({
    events: [
      { eventId: "bad:unknown-kind", trigger: { kind: "teleport-magic", passage: "Bedroom" } },
      { eventId: "bad:missing-kind", trigger: {} },
    ],
    story: { has: () => true },
    macro: fakeMacro,
    setup: fullSetup,
  });
  assert.equal(unknownKindAudit.missingCount, 2);
  assert.equal(unknownKindAudit.missingSample[0].reason, "unknown-trigger-kind");
  assert.equal(unknownKindAudit.missingSample[1].reason, "unknown-trigger-kind");

  // 3. Chain event with missing adapter, broken facade, or adapterFor() -> null fails closed
  const brokenChainAudit = smoke.auditCatalogTargets({
    events: [
      {
        eventId: "chain:missing-key",
        adapterKey: "MissingAdapter",
        trigger: { kind: "chain", adapterKey: "MissingAdapter", entryPassage: "Dance Studio", storyStart: "Dancing Lesson" },
      },
      {
        eventId: "chain:incomplete-facade",
        adapterKey: "IncompleteAdapter",
        trigger: { kind: "chain", adapterKey: "IncompleteAdapter", entryPassage: "Dance Studio", storyStart: "Dancing Lesson" },
      },
      {
        eventId: "chain:mine-null",
        adapterKey: "CEStoryMineAdapter",
        trigger: { kind: "chain", adapterKey: "CEStoryMineAdapter", entryPassage: "Mine", storyStart: "Mine" },
      },
    ],
    story: { has: () => true },
    macro: fakeMacro,
    setup: {
      IncompleteAdapter: { inspect() {} },
      CEStoryMineAdapter: { adapterFor: () => null },
    },
  });
  assert.equal(brokenChainAudit.missingCount, 3);
  assert.deepEqual(
    brokenChainAudit.missingSample.map(m => m.eventId),
    ["chain:missing-key", "chain:incomplete-facade", "chain:mine-null"],
  );
});

test("Slice 3: sandbox isolation evaluator requires restoredPassage, history/back non-escape, and autosave blocking", async () => {
  const smoke = await import(E2E_SMOKE_URL);
  assert.equal(typeof smoke.evaluateSandboxIsolation, "function");

  const passingEvidence = {
    beforePassage: "Bedroom",
    sandboxPassage: "Gwylan Chastity Removal",
    afterPassage: "Bedroom",
    exitOk: true,
    activeAfter: false,
    beforeHistoryTitles: ["Bedroom"],
    afterHistoryTitles: ["Bedroom"],
    beforeActiveIndex: 0,
    afterActiveIndex: 0,
    beforeTurns: 2,
    afterTurns: 2,
    beforeExpiredLength: 1,
    afterExpiredLength: 1,
    forwardBlockedAfter: true,
    backMovedAfter: false,
    backPassageAfter: "Bedroom",
    configAutosaveDuring: false,
    configIsAllowedAutosaveDuring: false,
    saveOkDuring: false,
    saveAutosaveOkDuring: false,
    autosaveSaveResultDuring: false,
    saveWarningCountDuring: 1,
    beforeConfigAutosave: true,
    afterConfigAutosave: true,
    beforeAutosaveOk: true,
    afterAutosaveOk: true,
  };
  const ok = smoke.evaluateSandboxIsolation(passingEvidence);
  assert.equal(ok.passed, true, JSON.stringify(ok));

  // Fails when restoredPassage mismatches
  const badPassage = smoke.evaluateSandboxIsolation({ ...passingEvidence, afterPassage: "Gwylan Chastity Removal" });
  assert.equal(badPassage.passed, false);
  assert.ok(badPassage.reasons.some(r => r.includes("restoredPassage")));

  // Fails when back navigation escapes into sandbox turn
  const badBack = smoke.evaluateSandboxIsolation({
    ...passingEvidence,
    beforeHistoryTitles: ["Start2", "Bedroom"],
    afterHistoryTitles: ["Start2", "Bedroom"],
    beforeActiveIndex: 1,
    afterActiveIndex: 1,
    backMovedAfter: true,
    backPassageAfter: "Gwylan Chastity Removal",
  });
  assert.equal(badBack.passed, false);
  assert.ok(badBack.reasons.some(r => r.includes("back")));

  // Fails when forward navigation can re-enter sandbox
  const badForward = smoke.evaluateSandboxIsolation({ ...passingEvidence, forwardBlockedAfter: false });
  assert.equal(badForward.passed, false);

  // Fails when sandbox turn remains in history
  const badHistory = smoke.evaluateSandboxIsolation({
    ...passingEvidence,
    afterHistoryTitles: ["Bedroom", "Gwylan Chastity Removal"],
  });
  assert.equal(badHistory.passed, false);

  // Fails when autosave is not blocked while sandbox is active
  const badAutosave = smoke.evaluateSandboxIsolation({
    ...passingEvidence,
    autosaveSaveResultDuring: true,
    saveWarningCountDuring: 0,
  });
  assert.equal(badAutosave.passed, false);
  assert.ok(badAutosave.reasons.some(r => r.includes("autosave")));

  // Passes on SugarCube 2.36.1 frozen Save/Save.autosave when Config.saves gates block autosave
  const frozenPassing = smoke.evaluateSandboxIsolation({
    ...passingEvidence,
    saveApiFrozen: true,
    saveAutosaveFrozen: true,
    saveOkDuring: true,
    saveAutosaveOkDuring: true,
    beforeConfigIsAllowed: true,
    afterConfigIsAllowed: true,
    configAutosaveDuring: false,
    configIsAllowedAutosaveDuring: false,
    autosaveSaveResultDuring: false,
    saveWarningCountDuring: 1,
  });
  assert.equal(frozenPassing.passed, true, JSON.stringify(frozenPassing));

  // Fails on frozen Save API when isAllowed, autosave.save(), or restoration regresses
  const frozenMissingIsAllowed = smoke.evaluateSandboxIsolation({
    ...passingEvidence,
    saveApiFrozen: true,
    saveAutosaveFrozen: true,
    saveOkDuring: true,
    saveAutosaveOkDuring: true,
    configIsAllowedAutosaveDuring: undefined,
  });
  assert.equal(frozenMissingIsAllowed.passed, false);

  const frozenIsAllowedTrue = smoke.evaluateSandboxIsolation({
    ...passingEvidence,
    saveApiFrozen: true,
    saveAutosaveFrozen: true,
    saveOkDuring: true,
    saveAutosaveOkDuring: true,
    configIsAllowedAutosaveDuring: true,
  });
  assert.equal(frozenIsAllowedTrue.passed, false);

  const frozenSaveNotFalse = smoke.evaluateSandboxIsolation({
    ...passingEvidence,
    saveApiFrozen: true,
    saveAutosaveFrozen: true,
    saveOkDuring: true,
    saveAutosaveOkDuring: true,
    autosaveSaveResultDuring: undefined,
  });
  assert.equal(frozenSaveNotFalse.passed, false);

  const frozenIsAllowedNotRestored = smoke.evaluateSandboxIsolation({
    ...passingEvidence,
    saveApiFrozen: true,
    saveAutosaveFrozen: true,
    saveOkDuring: true,
    saveAutosaveOkDuring: true,
    beforeConfigIsAllowed: true,
    afterConfigIsAllowed: false,
  });
  assert.equal(frozenIsAllowedNotRestored.passed, false);

  // Non-frozen Save API still fails when Save.ok() or Save.autosave.ok() returns true
  const nonFrozenSaveOkTrue = smoke.evaluateSandboxIsolation({
    ...passingEvidence,
    saveApiFrozen: false,
    saveOkDuring: true,
  });
  assert.equal(nonFrozenSaveOkTrue.passed, false);
  assert.ok(nonFrozenSaveOkTrue.reasons.some(r => r.includes("Save.ok()")));

  const nonFrozenAutosaveOkTrue = smoke.evaluateSandboxIsolation({
    ...passingEvidence,
    saveAutosaveFrozen: false,
    saveAutosaveOkDuring: true,
  });
  assert.equal(nonFrozenAutosaveOkTrue.passed, false);
  assert.ok(nonFrozenAutosaveOkTrue.reasons.some(r => r.includes("Save.autosave.ok()")));
});

test("Slice 4: additional E2E gates validate outside condition, repaired UI panels, singleton version badge, Clothing Shop wardrobe block, and #55 manifest compatibility", async () => {
  const smoke = await import(E2E_SMOKE_URL);
  assert.equal(typeof smoke.evaluateAdditionalSmokeGates, "function");

  const validInput = {
    outsideCheck: {
      topLevelOk: true,
      locationNestedOk: true,
    },
    panelsCheck: {
      combatRestraint: { ok: true, checkboxCount: 18, simulateJsonOk: true, errorCount: 0 },
      voidCreate: { ok: true, typeOptionCount: 4, foodItemCount: 12, errorCount: 0 },
      pcRepair: { ok: true, durabilityRowCount: 3, errorCount: 0 },
    },
    badgeTransitions: [
      { stage: "bedroom-init", count: 1, text: "CE v1.22.8" },
      { stage: "after-sandbox-cycles", count: 1, text: "CE v1.22.8" },
      { stage: "clothing-shop", count: 1, text: "CE v1.22.8" },
      { stage: "return-bedroom", count: 1, text: "CE v1.22.8" },
    ],
    clothingShopBlock: {
      storyHasShop: true,
      atShopBeforeOpen: true,
      wardrobeActiveAfterOpen: false,
      overlayOpened: false,
      stayedInShop: true,
      wardrobeLocationUnchanged: true,
    },
  };
  const valid = smoke.evaluateAdditionalSmokeGates(validInput);
  assert.equal(valid.passed, true, JSON.stringify(valid));

  // Rejects failed outside condition
  assert.equal(
    smoke.evaluateAdditionalSmokeGates({
      ...validInput,
      outsideCheck: { topLevelOk: false, locationNestedOk: true },
    }).passed,
    false,
  );

  // Rejects duplicated #CE-cheatExtended-version badge across passage transitions
  const dupBadge = smoke.evaluateAdditionalSmokeGates({
    ...validInput,
    badgeTransitions: [
      { stage: "bedroom-init", count: 1, text: "CE v1.22.8" },
      { stage: "clothing-shop", count: 2, text: "CE v1.22.8" },
      { stage: "return-bedroom", count: 2, text: "CE v1.22.8" },
    ],
  });
  assert.equal(dupBadge.passed, false);

  // Rejects if Clothing Shop allowed portable wardrobe to open or teleport away
  const shopLeak = smoke.evaluateAdditionalSmokeGates({
    ...validInput,
    clothingShopBlock: {
      storyHasShop: true,
      atShopBeforeOpen: true,
      wardrobeActiveAfterOpen: true,
      overlayOpened: true,
      stayedInShop: false,
      wardrobeLocationUnchanged: false,
    },
  });
  assert.equal(shopLeak.passed, false);

  // Rejects empty durability table or missing voidCreate foodstuff list
  const brokenPanel = smoke.evaluateAdditionalSmokeGates({
    ...validInput,
    panelsCheck: {
      combatRestraint: { ok: true, checkboxCount: 18, simulateJsonOk: true, errorCount: 0 },
      voidCreate: { ok: true, typeOptionCount: 0, foodItemCount: 0, errorCount: 0 },
      pcRepair: { ok: true, durabilityRowCount: 0, errorCount: 0 },
    },
  });
  assert.equal(brokenPanel.passed, false);

  // Rejects broken cheats <<numberStepper>> round-trip when provided, accepts healthy one
  const goodWithCheats = smoke.evaluateAdditionalSmokeGates({
    ...validInput,
    cheatsStepperRoundTrip: {
      ok: true,
      birthStepsCompleted: 5,
      initial: { stepperCount: 20, hasStepperCache: true },
      afterSandbox: { stepperCount: 20, clickedStepperButton: true, hasIllegalInvocation: false, overlayErrors: [] },
      afterLiveRollback: { stepperCount: 20, hasIllegalInvocation: false, overlayErrors: [] },
    },
  });
  assert.equal(goodWithCheats.passed, true);

  const badCheats = smoke.evaluateAdditionalSmokeGates({
    ...validInput,
    cheatsStepperRoundTrip: {
      ok: false,
      birthStepsCompleted: 5,
      initial: { stepperCount: 20 },
      afterSandbox: { stepperCount: 0, clickedStepperButton: false, hasIllegalInvocation: true, overlayErrors: ["cannot execute macro <<numberStepper>>: Illegal invocation"] },
      afterLiveRollback: { stepperCount: 0, hasIllegalInvocation: true, overlayErrors: [] },
    },
  });
  assert.equal(badCheats.passed, false);
  assert.ok(badCheats.reasons.some(r => r.includes("<<numberStepper>>")));

  // Verify e2e_browser_smoke.mjs contains all real-browser checks and respects #55 slimmed manifest
  const smokeSource = fs.readFileSync(E2E_SMOKE_PATH, "utf8");
  assert.equal(smokeSource.includes("CEStoryDirectEntry"), false, "slimmed manifest removed CEStoryDirectEntry");
  assert.equal(smokeSource.includes("story-events.json"), false, "slimmed manifest removed story-events.json");
  assert.match(smokeSource, /combatRestraint/);
  assert.match(smokeSource, /voidCreate/);
  assert.match(smokeSource, /pcRepair/);
  assert.match(smokeSource, /CE-cheatExtended-version/);
  assert.match(smokeSource, /Clothing Shop/);
  assert.match(smokeSource, /CEPortableWardrobe/);
  assert.match(smokeSource, /outside/);
  assert.match(
    smokeSource,
    /waitForSelector\(["']#CE_settingsDiv #CE_combatRestraintResult["'],\s*\{\s*state:\s*["']attached["']/,
  );
  assert.match(
    smokeSource,
    /waitForSelector\(["']#CE_settingsDiv #item_grid["'],\s*\{\s*state:\s*["']attached["']/,
  );
  assert.match(
    smokeSource,
    /waitForSelector\(["']#CE_settingsDiv table\.dol-table["'],\s*\{\s*state:\s*["']attached["']/,
  );
});

test("Slice 5: e2e-browser.yml includes scriptEarly/addon-replace paths, push main trigger, and full host cache key", () => {
  const workflowPath = path.join(ROOT, ".github", "workflows", "e2e-browser.yml");
  const yamlText = fs.readFileSync(workflowPath, "utf8");

  // 1. push: branches: [main]
  const onBlockMatch = yamlText.match(/^on:\r?\n([\s\S]*?)^\S/m);
  assert.ok(onBlockMatch, "e2e-browser.yml must declare on: trigger block");
  const onBlock = onBlockMatch[1];
  assert.match(onBlock, /^\s{2}push:\s*\r?\n\s{4}branches:\s*\r?\n\s{6}-\s*main\b/m);

  // 2. pull_request.paths covers scriptEarly/** and addon-replace/** as well as scripts/game/css/boot/tools
  const pathsMatch = onBlock.match(/^\s{4}paths:\r?\n((?:\s{6}-\s+.*\r?\n)+)/m);
  assert.ok(pathsMatch, "pull_request must declare paths filter");
  const pathsList = pathsMatch[1]
    .split(/\r?\n/)
    .map(l => l.trim().replace(/^-\s*/, "").replace(/^['"]|['"]$/g, ""))
    .filter(Boolean);

  for (const requiredPath of [
    "scripts/**",
    "scriptEarly/**",
    "game/**",
    "css/**",
    "addon-replace/**",
    "boot.json",
    "tools/prepare_dol_0_5_13_8_host.py",
    "tools/extract_host_mod_inventory.py",
    "tools/e2e_browser_smoke.mjs",
    ".github/workflows/e2e-browser.yml",
  ]) {
    assert.equal(pathsList.includes(requiredPath), true, `pull_request.paths missing ${requiredPath}`);
  }

  // 3. Host cache key hashes prepare_dol_0_5_13_8_host.py, extract_host_mod_inventory.py, and e2e-browser.yml
  const cacheKeyMatch = yamlText.match(/^\s+key:\s*(.+)$/m);
  assert.ok(cacheKeyMatch, "cache step must declare key:");
  const cacheKey = cacheKeyMatch[1];
  assert.match(cacheKey, /hashFiles\(/);
  for (const dep of [
    "tools/prepare_dol_0_5_13_8_host.py",
    "tools/extract_host_mod_inventory.py",
    ".github/workflows/e2e-browser.yml",
  ]) {
    assert.equal(cacheKey.includes(dep), true, `host cache key missing ${dep}: ${cacheKey}`);
  }
});

test("Slice 6: ci.yml validates syntax of all tools/*.js and tools/*.mjs scripts with node --check", () => {
  const ciPath = path.join(ROOT, ".github", "workflows", "ci.yml");
  const yamlText = fs.readFileSync(ciPath, "utf8");

  assert.match(yamlText, /tools\/\*\.js/);
  assert.match(yamlText, /tools\/\*\.mjs/);
  assert.match(yamlText, /node --check/);

  // Extract the run block containing tools/*.js and validate its bash syntax + execution
  const lines = yamlText.split(/\r?\n/);
  const runIdx = lines.findIndex((line, idx) =>
    /^\s+run:\s*\|\s*$/.test(line) &&
    lines.slice(idx + 1, idx + 12).some(l => l.includes("tools/*.js")),
  );
  assert.notEqual(runIdx, -1, "ci.yml must define multiline run step for tools/*.js and tools/*.mjs node --check");

  const runIndent = lines[runIdx].match(/^(\s+)/)[1].length;
  const body = [];
  let blockIndent = null;
  for (let i = runIdx + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trim() === "") {
      body.push("");
      continue;
    }
    const indent = line.match(/^(\s*)/)[1].length;
    if (indent <= runIndent) break;
    if (blockIndent === null) blockIndent = indent;
    body.push(line.slice(blockIndent));
  }
  const script = body.join("\n") + "\n";
  childProcess.execFileSync("bash", ["-n", "-c", script], { stdio: "pipe" });
  childProcess.execFileSync("bash", ["-c", script], { cwd: ROOT, stdio: "pipe" });

  // Independently run node --check on every tools/*.js and tools/*.mjs file
  const toolsDir = path.join(ROOT, "tools");
  const toolJsFiles = fs
    .readdirSync(toolsDir)
    .filter(name => name.endsWith(".js") || name.endsWith(".mjs"))
    .sort()
    .map(name => path.join(toolsDir, name));

  assert.ok(toolJsFiles.length >= 6, `expected >=6 JS/MJS files in tools/, got ${toolJsFiles.length}`);
  assert.ok(toolJsFiles.some(f => f.endsWith(".mjs")), "must cover .mjs scripts in tools/");
  for (const file of toolJsFiles) {
    childProcess.execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
  }
});
