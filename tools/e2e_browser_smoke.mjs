#!/usr/bin/env node
/** Real-browser Playwright E2E verifier for Cheat Extended on DoL 0.5.13.8 + MapleBirch 5.6.3. */

import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import readline from "node:readline";
import process from "node:process";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);
const LOCAL_NON_NETWORK_PROTOCOLS = new Set(["data:", "about:", "file:"]);
const LOOPBACK_NETWORK_PROTOCOLS = new Set(["http:", "https:", "ws:", "wss:"]);

export const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);
export const TINY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>';

/** Allow only local loopback HTTP/HTTPS/WS URLs and non-network local schemes. */
export function isAllowedNetworkUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (LOCAL_NON_NETWORK_PROTOCOLS.has(parsed.protocol)) {
    return true;
  }
  if (parsed.protocol === "blob:") {
    return parsed.origin === "null" || isAllowedNetworkUrl(parsed.origin);
  }
  if (LOOPBACK_NETWORK_PROTOCOLS.has(parsed.protocol)) {
    return LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase());
  }
  return false;
}

/**
 * Enforce outbound network isolation on a Playwright BrowserContext while
 * fulfilling local /img/* placeholders on originUrl.
 */
export async function installNetworkIsolation(
  context,
  { originUrl, tinyPng = TINY_PNG, tinySvg = TINY_SVG, blockedRequests = [] } = {},
) {
  let normalizedOrigin = null;
  if (originUrl) {
    try {
      normalizedOrigin = new URL(originUrl).origin;
    } catch {
      normalizedOrigin = null;
    }
  }

  await context.route("**/*", route => {
    const req = route.request();
    const reqUrl = req.url();
    if (!isAllowedNetworkUrl(reqUrl)) {
      blockedRequests.push({
        url: reqUrl,
        method: typeof req.method === "function" ? req.method() : "GET",
        resourceType: typeof req.resourceType === "function" ? req.resourceType() : "other",
      });
      return route.abort("blockedbyclient");
    }

    if (normalizedOrigin) {
      try {
        const parsed = new URL(reqUrl);
        if (parsed.origin === normalizedOrigin && parsed.pathname.startsWith("/img/")) {
          const isSvg = parsed.pathname.toLowerCase().endsWith(".svg");
          return route.fulfill({
            status: 200,
            contentType: isSvg ? "image/svg+xml" : "image/png",
            body: isSvg ? tinySvg : tinyPng,
          });
        }
      } catch {
        // Already validated by isAllowedNetworkUrl; fall through to continue.
      }
    }

    return route.continue();
  });

  if (typeof context.routeWebSocket === "function") {
    await context.routeWebSocket("**/*", wsRoute => {
      const wsUrl = wsRoute.url();
      if (!isAllowedNetworkUrl(wsUrl)) {
        blockedRequests.push({
          url: wsUrl,
          method: "WS",
          resourceType: "websocket",
        });
        return wsRoute.close();
      }
      return wsRoute.connectToServer();
    });
  }

  return { blockedRequests };
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) {
      throw new Error(`Unexpected positional argument: ${token}`);
    }
    const key = token.slice(2);
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for --${key}`);
    }
    args[key] = value;
    i += 1;
  }
  for (const required of ["host-html", "maplebirch-zip", "ce-root", "output-dir"]) {
    if (!args[required]) {
      throw new Error(`Missing required argument --${required}`);
    }
  }
  return args;
}

function isIgnorableAssetConsoleError(text) {
  // Static image/audio assets are intentionally unserved by runtime_baseline_harness.py.
  return (
    text.includes("ERR_FILE_NOT_FOUND") ||
    text.includes("status of 404") ||
    text.includes("Failed to load resource: the server responded with a status of 404") ||
    text.includes("drawImage") ||
    (text.includes("Error during effect '") && text.includes("CanvasRenderingContext2D")) ||
    text.includes("favicon.ico")
  );
}

function isBlockingConsoleError(text) {
  if (isIgnorableAssetConsoleError(text)) return false;
  return (
    /cheat extended|maplebirch|ModLoader|dependency|Unhandled|uncaught|Story initialization|ReferenceError|TypeError|SyntaxError/i.test(
      text,
    )
  );
}

async function startHarnessServer({ hostHtml, maplebirchZip, ceRoot }) {
  const harnessPath = path.resolve(ceRoot, "tools", "runtime_baseline_harness.py");
  const child = spawn(
    "python3",
    [
      harnessPath,
      "--host-html",
      path.resolve(hostHtml),
      "--maplebirch-zip",
      path.resolve(maplebirchZip),
      "--ce-root",
      path.resolve(ceRoot),
      "--bind",
      "127.0.0.1",
      "--port",
      "0",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );

  const stderrLines = [];
  const rlErr = readline.createInterface({ input: child.stderr });
  rlErr.on("line", line => stderrLines.push(line));

  const ready = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`Timed out waiting for runtime_baseline_harness.py ready\nStderr:\n${stderrLines.join("\n")}`));
    }, 30000);

    const rlOut = readline.createInterface({ input: child.stdout });
    rlOut.on("line", line => {
      try {
        const parsed = JSON.parse(line);
        if (parsed.event === "runtime-baseline-harness-ready") {
          clearTimeout(timeout);
          resolve(parsed);
        }
      } catch {
        // Ignore non-JSON lines.
      }
    });

    child.once("exit", code => {
      clearTimeout(timeout);
      reject(new Error(`Harness exited early with code ${code}\nStderr:\n${stderrLines.join("\n")}`));
    });
  });

  const stop = () =>
    new Promise(resolve => {
      if (child.exitCode !== null) {
        resolve();
        return;
      }
      child.once("exit", () => resolve());
      child.kill("SIGTERM");
      setTimeout(() => {
        if (child.exitCode === null) child.kill("SIGKILL");
      }, 3000);
    });

  return { ready, stop, stderrLines };
}

function assertCondition(condition, message, failures) {
  if (!condition) failures.push(message);
  return Boolean(condition);
}

function formatSummaryMarkdown(report) {
  const lines = [
    "## Cloud Browser E2E Verification (`DoL 0.5.13.8` + `MapleBirch` + `Cheat Extended`)",
    "",
    `- **Overall**: ${report.passed ? "PASSED" : "FAILED"}`,
    `- **Game Version**: \`${report.boot?.gameVersion || "unknown"}\``,
    `- **ModLoader Version**: \`${report.boot?.modLoaderVersion || "unknown"}\``,
    `- **Loaded Mods**: ${report.boot?.modCount ?? 0} (\`cheat extended\` ${report.boot?.ceVersion || "?"}, \`maplebirch\` ${report.boot?.maplebirchVersion || "?"})`,
    `- **Catalog Live Target Audit**: ${report.catalogAudit?.total ?? 0} total, **${report.catalogAudit?.missingCount ?? "?"}** missing targets`,
    `- **Page Errors / Blocking Console Errors**: ${report.console?.pageErrorCount ?? 0} / ${report.console?.blockingErrorCount ?? 0}`,
    `- **Blocked Outbound Requests**: ${report.network?.blockedCount ?? 0}`,
    "",
    "| Check | Result | Detail |",
    "| --- | --- | --- |",
  ];
  for (const check of report.checks) {
    lines.push(`| ${check.name} | ${check.passed ? "PASS" : "FAIL"} | ${check.detail} |`);
  }
  if (report.failures.length > 0) {
    lines.push("", "### Failures", ...report.failures.map(f => `- ${f}`));
  }
  return lines.join("\n") + "\n";
}

async function run() {
  const args = parseArgs(process.argv.slice(2));
  const outputDir = path.resolve(args["output-dir"]);
  fs.mkdirSync(outputDir, { recursive: true });

  const nodePathDirs = (process.env.NODE_PATH || "")
    .split(path.delimiter)
    .filter(Boolean);
  const { chromium } = require(
    require.resolve("playwright", { paths: [process.cwd(), ...nodePathDirs] }),
  );
  const { ready, stop, stderrLines } = await startHarnessServer({
    hostHtml: args["host-html"],
    maplebirchZip: args["maplebirch-zip"],
    ceRoot: args["ce-root"],
  });

  const consoleLogs = [];
  const pageErrors = [];
  const dialogs = [];
  const blockedRequests = [];
  const failures = [];
  const checks = [];
  const report = {
    schemaVersion: 1,
    harness: {
      url: ready.url,
      ce: ready.ce,
      expectedRuntimeModCount: ready.expectedRuntimeModCount,
    },
    boot: null,
    catalogAudit: null,
    uiCheck: null,
    playthroughs: {},
    console: null,
    network: {
      blockedCount: 0,
      blockedRequests,
    },
    checks,
    failures,
    passed: false,
  };

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.addInitScript(() => {
      try {
        window.localStorage.setItem("verifiedAge", "true");
      } catch {
        // Ignore storage restrictions before origin load.
      }
    });
    const page = await context.newPage();

    const originUrl = new URL(ready.url).origin;
    await installNetworkIsolation(context, {
      originUrl,
      tinyPng: TINY_PNG,
      tinySvg: TINY_SVG,
      blockedRequests,
    });

    page.on("console", msg => {
      const entry = `[${msg.type()}] ${msg.text()}`;
      consoleLogs.push(entry);
    });
    page.on("pageerror", err => {
      pageErrors.push(err.stack || err.message || String(err));
    });
    page.on("dialog", async dialog => {
      dialogs.push({ type: dialog.type(), message: dialog.message() });
      await dialog.accept();
    });

    await page.goto(ready.url, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => Boolean(window.CE_RUNTIME_BASELINE_RESULT), null, { timeout: 90000 });

    const baselineResult = await page.evaluate(() => {
      const result = window.CE_RUNTIME_BASELINE_RESULT;
      const setup = window.setup || {};
      const expectedApis = [
        "CEStoryVersionPolicy",
        "CEStoryRecipeSchema",
        "CEStoryCatalog",
        "CEStorySandbox",
        "CEStoryPoolPin",
        "CEStoryWidgetTrigger",
        "CEStoryChastityOverride",
        "CEStoryRecipeRunner",
        "CEStoryEvents",
        "CEStoryDirectEntry",
        "CEStoryRuntime",
      ];
      const mountedApis = expectedApis.filter(name => Boolean(setup[name]));
      const missingApis = expectedApis.filter(name => !setup[name]);
      const mods = Array.isArray(result?.mods) ? result.mods : [];
      const ceMod = mods.find(m => m.name === "cheat extended");
      const mbMod = mods.find(m => m.name === "maplebirch");
      return {
        status: result?.status,
        error: result?.error || null,
        storyReadyObserved: Boolean(result?.storyReadyObserved),
        modLoadCompleted: Boolean(result?.modLoadCompleted),
        gameVersion: result?.gameVersion || null,
        modLoaderVersion: result?.modLoaderVersion || null,
        passageCount: result?.story?.passageCount ?? 0,
        modCount: mods.length,
        modLoadEvidence: result?.modLoadEvidence || null,
        ceVersion: ceMod?.version || null,
        maplebirchVersion: mbMod?.version || null,
        mountedApis,
        missingApis,
      };
    });

    await page.screenshot({ path: path.join(outputDir, "01-boot-title.png") });
    report.boot = baselineResult;

    // Dismiss first-time MapleBirch notice overlay if displayed
    await page.evaluate(() => {
      const dialog = document.getElementById("ui-dialog-body");
      if (dialog && (dialog.textContent || "").toLowerCase().includes("maplebirch")) {
        const cb = dialog.querySelector('input[type="checkbox"]');
        if (cb && !cb.checked) cb.click();
        const btn = Array.from(dialog.querySelectorAll("button"))
          .find(b => (b.textContent || "").toLowerCase().includes("understand"));
        if (btn) btn.click();
      }
    });
    await page.waitForTimeout(200);

    const bootOk =
      assertCondition(baselineResult.status === "ok", `Boot capture error: ${JSON.stringify(baselineResult.error)}`, failures) &&
      assertCondition(baselineResult.storyReadyObserved, "storyready was not observed", failures) &&
      assertCondition(baselineResult.modLoadCompleted, `ModLoad incomplete: ${JSON.stringify(baselineResult.modLoadEvidence)}`, failures) &&
      assertCondition(baselineResult.gameVersion === "0.5.13.8", `Expected gameVersion 0.5.13.8, got ${baselineResult.gameVersion}`, failures) &&
      assertCondition(Boolean(baselineResult.ceVersion), "cheat extended mod missing from loaded mods", failures) &&
      assertCondition(Boolean(baselineResult.maplebirchVersion), "maplebirch mod missing from loaded mods", failures) &&
      assertCondition(baselineResult.missingApis.length === 0, `Missing setup APIs: ${baselineResult.missingApis.join(", ")}`, failures);
    checks.push({
      name: "1. Boot & Runtime Baseline",
      passed: bootOk,
      detail: `gameVersion=${baselineResult.gameVersion}, mods=${baselineResult.modCount}, passages=${baselineResult.passageCount}`,
    });

    // Check 2: Audit all 1,979 catalog entries against live SugarCube Story & Macro APIs
    const catalogAudit = await page.evaluate(() => {
      const sc = window.SugarCube || {};
      const story = sc.Story || window.Story;
      const macro = sc.Macro || window.Macro;
      const events = window.setup?.CEStoryCatalog?.EVENTS || [];
      const missing = [];
      const countsByKind = {};
      for (const event of events) {
        const trigger = event.trigger || {};
        const kind = trigger.kind || "unknown";
        countsByKind[kind] = (countsByKind[kind] || 0) + 1;
        if (kind === "passage") {
          const target = trigger.passage || trigger.target || trigger.storyStart || trigger.entryPassage;
          if (!story?.has?.(target)) {
            missing.push({ eventId: event.eventId, kind, target });
          }
        } else if (kind === "pool-pin") {
          const poolPassage = trigger.poolPassage || trigger.entryPassage;
          const poolWidget = trigger.poolWidget || trigger.poolName || trigger.pool;
          const hasPassage = Boolean(poolPassage && story?.has?.(poolPassage));
          const hasMacro = Boolean(poolWidget && (macro?.has?.(poolWidget) || macro?.get?.(poolWidget) || story?.has?.(poolWidget)));
          if (!hasPassage && !hasMacro) {
            missing.push({ eventId: event.eventId, kind, target: poolPassage || poolWidget });
          }
        } else if (kind === "widget") {
          const widgetName = trigger.widget || trigger.widgetName || trigger.target;
          if (!macro?.has?.(widgetName) && !macro?.get?.(widgetName)) {
            missing.push({ eventId: event.eventId, kind, target: widgetName });
          }
        } else if (kind === "chain") {
          const entryPassage = trigger.entryPassage || event.entryPassage;
          const storyStart = trigger.storyStart || event.storyStart;
          if (!story?.has?.(entryPassage) || !story?.has?.(storyStart)) {
            missing.push({ eventId: event.eventId, kind, target: `${entryPassage} -> ${storyStart}` });
          }
        }
      }
      return {
        total: events.length,
        countsByKind,
        missingCount: missing.length,
        missingSample: missing.slice(0, 20),
      };
    });
    report.catalogAudit = catalogAudit;
    const auditOk =
      assertCondition(catalogAudit.total >= 1900, `Expected >=1900 catalog events, got ${catalogAudit.total}`, failures) &&
      assertCondition(catalogAudit.missingCount === 0, `Catalog live target audit found ${catalogAudit.missingCount} missing targets: ${JSON.stringify(catalogAudit.missingSample)}`, failures);
    checks.push({
      name: "2. Live Catalog Target Audit",
      passed: auditOk,
      detail: `${catalogAudit.total} events verified (${JSON.stringify(catalogAudit.countsByKind)}), missing=${catalogAudit.missingCount}`,
    });

    // Check 3: Initialize real DoL player state & test CE Story Events Tab 7-form lazy UI
    await page.evaluate(() => {
      const sc = window.SugarCube || {};
      const state = sc.State || window.State;
      const engine = sc.Engine || window.Engine;
      const story = sc.Story || window.Story;
      if (state.passage === "Start") {
        if (story.has("Start2")) engine.play("Start2");
      }
    });
    await page.waitForFunction(
      () => {
        const v = (window.SugarCube?.State || window.State)?.variables;
        return Boolean(v?.player && v?.worn && v?.NPCName);
      },
      null,
      { timeout: 15000 },
    );
    await page.evaluate(() => {
      const sc = window.SugarCube || {};
      const engine = sc.Engine || window.Engine;
      const story = sc.Story || window.Story;
      if (story.has("Bedroom")) engine.play("Bedroom");
    });
    await page.waitForTimeout(300);

    // Open CE overlay and switch to 剧情事件 tab
    await page.evaluate(() => {
      window.CEiconClicked();
    });
    await page.waitForSelector('#cheat_extended_options button[data-tab-id="storyEvents"]', { timeout: 10000 });
    await page.waitForFunction(
      () => Boolean(document.querySelector("#cheat_extended_options button.CEtabSelected")),
      null,
      { timeout: 10000 },
    );
    const uiCheck = await page.evaluate(() => {
      const tabButtons = Array.from(document.querySelectorAll('#cheat_extended_options button, .CEbuttonBar button, button[data-tab-id="storyEvents"]'));
      const storyTabBtn =
        tabButtons.find(btn => btn.dataset?.tabId === "storyEvents")
        || tabButtons.find(btn => btn.textContent?.includes("剧情事件"));
      if (!storyTabBtn) {
        return { ok: false, reason: "storyEvents tab button not found" };
      }
      storyTabBtn.click();
      const root = document.querySelector(".CE-story-events");
      const formTabs = Array.from(document.querySelectorAll(".CE-story-form-tab"));
      const chastityBtn = document.querySelector(".CE-story-chastity-filter");
      if (chastityBtn) chastityBtn.click();
      const tierFilter = document.querySelector(".CE-story-tier-filter");
      if (tierFilter) {
        tierFilter.value = "L2";
        tierFilter.dispatchEvent(new Event("change"));
      }
      const collapsedForm = document.querySelector("details.CE-story-form:not([open]) > summary.CE-story-form-summary");
      if (collapsedForm) collapsedForm.click();
      const collapsedGroup = document.querySelector("details.CE-story-group:not([open]) > summary.CE-story-group-summary");
      if (collapsedGroup) collapsedGroup.click();
      const l2Badges = document.querySelectorAll(".CE-story-tier-L2").length;
      const verificationBadges = document.querySelectorAll(".CE-story-verification-badge").length;
      const formSummary = document.querySelector(".CE-story-summary")?.textContent || "";
      return {
        ok: Boolean(root) && formTabs.length >= 8 && l2Badges > 0 && verificationBadges > 0,
        formTabCount: formTabs.length,
        chastityFilterPresent: Boolean(chastityBtn),
        l2Badges,
        verificationBadges,
        formSummary,
      };
    });
    await page.screenshot({ path: path.join(outputDir, "02-story-events-tab.png") });
    report.uiCheck = uiCheck;
    const uiOk = assertCondition(uiCheck.ok, `Story Events Tab UI check failed: ${JSON.stringify(uiCheck)}`, failures);
    checks.push({
      name: "3. Story Events 7-Form Lazy UI",
      passed: uiOk,
      detail: `formTabs=${uiCheck.formTabCount}, l2Badges=${uiCheck.l2Badges}, verificationBadges=${uiCheck.verificationBadges}`,
    });

    // Close overlay before scene playthrough screenshots & checks
    await page.evaluate(() => {
      if (typeof window.closeOverlay === "function") {
        window.closeOverlay();
      } else {
        const overlay = document.getElementById("customOverlay");
        if (overlay) overlay.classList.add("hidden");
        const closeBtn = document.querySelector("#customOverlayClose, .closeButton");
        if (closeBtn) closeBtn.click();
      }
    });

    // Check 4: Live browser playthroughs via CEStoryRecipeRunner & CEStorySandbox
    // 4a. Chastity L2 passage in 沙盒试玩
    const chastityPlay = await page.evaluate(() => {
      const runner = window.setup.CEStoryRecipeRunner;
      const sandbox = window.setup.CEStorySandbox;
      const catalog = window.setup.CEStoryCatalog.EVENTS;
      const state = (window.SugarCube?.State || window.State);
      const recipe = catalog.find(e => e.eventId === "dol-0.5.13.8:chastity:passage:gwylan-chastity-removal-gold-3")
        || catalog.find(e => e.eventId.startsWith("dol-0.5.13.8:chastity:passage:") && e.playabilityTier === "L2");
      const beforePassage = state.passage;
      const beforeGenitals = JSON.parse(JSON.stringify(state.variables.worn.genitals));
      const res = runner.launch(recipe, { mode: "sandbox" });
      const activeDuring = sandbox.isActive();
      const barVisible = Boolean(document.getElementById("CE-story-sandbox-bar"));
      const hasChastityDuring = typeof window.playerChastity === "function"
        ? Boolean(window.playerChastity())
        : Boolean(state.variables.worn?.genitals?.type?.includes("chastity"));
      const domErrorsDuring = Array.from(document.querySelectorAll("#passages .error, #passages .error-view"))
        .map(el => el.textContent);
      return {
        eventId: recipe?.eventId,
        launchOk: Boolean(res?.ok),
        launchRes: res,
        activeDuring,
        barVisible,
        hasChastityDuring,
        domErrorsDuring,
        beforePassage,
        beforeGenitalsName: beforeGenitals?.name,
      };
    });
    await page.screenshot({ path: path.join(outputDir, "03-sandbox-chastity.png") });
    const chastityRestore = await page.evaluate(beforePassage => {
      const sandbox = window.setup.CEStorySandbox;
      const state = (window.SugarCube?.State || window.State);
      const exitRes = sandbox.exit();
      return {
        exitOk: Boolean(exitRes?.ok),
        activeAfter: sandbox.isActive(),
        restoredPassage: state.passage === beforePassage,
        currentPassage: state.passage,
        restoredGenitalsName: state.variables.worn?.genitals?.name,
      };
    }, chastityPlay.beforePassage);
    report.playthroughs.chastity = { ...chastityPlay, ...chastityRestore };
    const chastityOk =
      assertCondition(
        chastityPlay.launchOk && chastityPlay.activeDuring && chastityPlay.barVisible && chastityPlay.hasChastityDuring &&
          chastityPlay.domErrorsDuring.length === 0 && chastityRestore.exitOk && !chastityRestore.activeAfter &&
          chastityRestore.restoredGenitalsName === chastityPlay.beforeGenitalsName,
        `Chastity L2 sandbox check failed: ${JSON.stringify(report.playthroughs.chastity)}`,
        failures,
      );
    checks.push({
      name: "4a. Chastity L2 Sandbox & Auto-Equip",
      passed: chastityOk,
      detail: `${chastityPlay.eventId}, chastityDuring=${chastityPlay.hasChastityDuring}, restored=${chastityRestore.restoredGenitalsName}`,
    });

    // 4b. Fishing L2 passage & pool-pin in 沙盒试玩
    const fishingPlay = await page.evaluate(() => {
      const runner = window.setup.CEStoryRecipeRunner;
      const sandbox = window.setup.CEStorySandbox;
      const catalog = window.setup.CEStoryCatalog.EVENTS;
      const state = (window.SugarCube?.State || window.State);
      const spotRecipe = catalog.find(e => e.groupId === "occupation:fishing" && e.trigger?.kind === "passage" && e.playabilityTier === "L2");
      const spotRes = runner.launch(spotRecipe, { mode: "sandbox" });
      const spotErrors = Array.from(document.querySelectorAll("#passages .error, #passages .error-view")).map(el => el.textContent);
      const exit1 = sandbox.exit();

      const poolRecipe = catalog.find(e => e.groupId === "occupation:fishing" && e.trigger?.kind === "pool-pin" && e.playabilityTier === "L2");
      const poolRes = poolRecipe ? runner.launch(poolRecipe, { mode: "sandbox" }) : { ok: false, reason: "missing-fishing-pool-pin" };
      const poolErrors = Array.from(document.querySelectorAll("#passages .error, #passages .error-view")).map(el => el.textContent);
      const exit2 = sandbox.isActive() ? sandbox.exit() : { ok: true };
      return {
        spotId: spotRecipe?.eventId,
        spotOk: Boolean(spotRes?.ok) && spotErrors.length === 0 && Boolean(exit1?.ok),
        poolId: poolRecipe?.eventId,
        poolOk: Boolean(poolRes?.ok) && poolErrors.length === 0 && Boolean(exit2?.ok),
        poolRes,
        spotErrors,
        poolErrors,
        activeAfter: sandbox.isActive(),
        handheldRestored: state.variables.worn?.handheld?.name,
      };
    });
    report.playthroughs.fishing = fishingPlay;
    const fishingOk = assertCondition(
      fishingPlay.spotOk && fishingPlay.poolOk && !fishingPlay.activeAfter,
      `Fishing L2 sandbox check failed: ${JSON.stringify(fishingPlay)}`,
      failures,
    );
    checks.push({
      name: "4b. Fishing L2 Spot + Pool-Pin",
      passed: fishingOk,
      detail: `spot=${fishingPlay.spotId}, pool=${fishingPlay.poolId}`,
    });

    // 4c. Captivity / Hopeless Cycle L2 (allowCommit: false + exit safety)
    const captivityPlay = await page.evaluate(() => {
      const runner = window.setup.CEStoryRecipeRunner;
      const sandbox = window.setup.CEStorySandbox;
      const catalog = window.setup.CEStoryCatalog.EVENTS;
      const state = (window.SugarCube?.State || window.State);
      const beforePassage = state.passage;
      const recipe = catalog.find(e => e.interactionForm === "captivity-ending" && e.playabilityTier === "L2" && e.trigger?.passage?.includes("Hopeless Cycle"))
        || catalog.find(e => e.interactionForm === "captivity-ending" && e.playabilityTier === "L2");
      const res = runner.launch(recipe);
      const barCommitBtn = document.querySelector("#CE-story-sandbox-bar .CE-story-sandbox-commit");
      const stateInfo = sandbox.getState();
      const blockedCommit = sandbox.commit({ confirmed: true });
      const domErrors = Array.from(document.querySelectorAll("#passages .error, #passages .error-view")).map(el => el.textContent);
      return {
        eventId: recipe?.eventId,
        launchOk: Boolean(res?.ok),
        allowCommitState: stateInfo?.allowCommit,
        commitBtnDisabled: Boolean(barCommitBtn?.disabled),
        blockedCommitReason: blockedCommit?.reason,
        blockedCommitOk: blockedCommit?.ok,
        domErrors,
        beforePassage,
      };
    });
    await page.screenshot({ path: path.join(outputDir, "04-sandbox-captivity.png") });
    const captivityExit = await page.evaluate(beforePassage => {
      const sandbox = window.setup.CEStorySandbox;
      const state = (window.SugarCube?.State || window.State);
      const exitRes = sandbox.exit();
      return {
        exitOk: Boolean(exitRes?.ok),
        activeAfter: sandbox.isActive(),
        restoredPassage: state.passage === beforePassage,
      };
    }, captivityPlay.beforePassage);
    report.playthroughs.captivity = { ...captivityPlay, ...captivityExit };
    const captivityOk = assertCondition(
      captivityPlay.launchOk && captivityPlay.allowCommitState === false && captivityPlay.commitBtnDisabled &&
        captivityPlay.blockedCommitOk === false && captivityPlay.domErrors.length === 0 &&
        captivityExit.exitOk && !captivityExit.activeAfter,
      `Captivity/Hopeless Cycle check failed: ${JSON.stringify(report.playthroughs.captivity)}`,
      failures,
    );
    checks.push({
      name: "4c. Captivity / Ending L2 allowCommit Guard",
      passed: captivityOk,
      detail: `${captivityPlay.eventId}, allowCommit=${captivityPlay.allowCommitState}, commitBtnDisabled=${captivityPlay.commitBtnDisabled}`,
    });

    // 4d. Widget L2 + 4e. Fail-Closed Pool-Pin + 4f. Live R2/R3 confirmation summary
    const advancedChecks = await page.evaluate(() => {
      const runner = window.setup.CEStoryRecipeRunner;
      const sandbox = window.setup.CEStorySandbox;
      const catalog = window.setup.CEStoryCatalog.EVENTS;
      const state = (window.SugarCube?.State || window.State);

      const widgetRecipe = catalog.find(e => e.trigger?.kind === "widget" && e.playabilityTier === "L2");
      const widgetRes = widgetRecipe ? runner.launch(widgetRecipe, { mode: "sandbox" }) : { ok: false };
      const widgetErrors = Array.from(document.querySelectorAll("#passages .error, #passages .error-view")).map(el => el.textContent);
      const widgetExit = sandbox.isActive() ? sandbox.exit() : { ok: true };

      const validPoolRecipe =
        catalog.find(e => e.groupId === "occupation:fishing" && e.trigger?.kind === "pool-pin" && e.playabilityTier === "L2")
        || catalog.find(e => e.trigger?.kind === "pool-pin" && (e.trigger?.pool || e.trigger?.poolPassage));
      const bogusRecipe = validPoolRecipe
        ? {
            ...JSON.parse(JSON.stringify(validPoolRecipe)),
            eventId: "e2e:bogus-pool-pin",
            trigger: { ...validPoolRecipe.trigger, pinId: "__nonexistent_e2e_pin_id__", poolEventId: "__nonexistent_e2e_pin_id__" },
          }
        : null;
      const moneyBefore = state.variables.money;
      const bogusRes = bogusRecipe ? runner.launch(bogusRecipe, { mode: "sandbox" }) : { ok: true };
      const sandboxAfterBogus = sandbox.isActive();

      const r2Recipe = catalog.find(e => e.riskLevel === "R2" && e.setup && Object.keys(e.setup).length > 0);
      let confirmContext = null;
      const liveRes = r2Recipe
        ? runner.launch(r2Recipe, {
            mode: "live",
            confirmRisk: (_recipe, ctx) => {
              confirmContext = ctx || null;
              return false;
            },
          })
        : null;

      let nativePromptText = "";
      const origConfirm = window.confirm;
      window.confirm = msg => {
        nativePromptText = String(msg || "");
        return false;
      };
      let nativeLiveRes = null;
      try {
        if (r2Recipe) nativeLiveRes = runner.launch(r2Recipe, { mode: "live" });
      } finally {
        window.confirm = origConfirm;
      }

      return {
        widgetId: widgetRecipe?.eventId,
        widgetOk: Boolean(widgetRes?.ok) && widgetErrors.length === 0 && Boolean(widgetExit?.ok) && !sandbox.isActive(),
        bogusFailClosed: bogusRes?.ok === false && bogusRes?.detailReason === "pool-pin-target-absent" && !sandboxAfterBogus && state.variables.money === moneyBefore,
        bogusDetailReason: bogusRes?.detailReason,
        liveConfirmationOk:
          liveRes?.reason === "confirmation-required" &&
          Array.isArray(confirmContext?.writes) &&
          confirmContext.writes.length > 0 &&
          Boolean(confirmContext?.summary) &&
          nativeLiveRes?.reason === "confirmation-required" &&
          nativePromptText.includes("准备修改"),
        promptCaptured: nativePromptText,
      };
    });
    report.playthroughs.advanced = advancedChecks;
    const advOk = assertCondition(
      advancedChecks.widgetOk && advancedChecks.bogusFailClosed && advancedChecks.liveConfirmationOk,
      `Advanced checks failed: ${JSON.stringify(advancedChecks)}`,
      failures,
    );
    checks.push({
      name: "4d-f. Widget L2 / Fail-Closed / R2 Write Summary",
      passed: advOk,
      detail: `widget=${advancedChecks.widgetId}, bogusReason=${advancedChecks.bogusDetailReason}, livePromptHasWrites=${advancedChecks.liveConfirmationOk}`,
    });

    // Check 5: Console & PageError gate
    const consoleErrorLines = consoleLogs.filter(line => line.startsWith("[error]") && !isIgnorableAssetConsoleError(line));
    const blockingErrors = consoleErrorLines.filter(isBlockingConsoleError);
    report.console = {
      totalLines: consoleLogs.length,
      pageErrorCount: pageErrors.length,
      pageErrors,
      nonAssetErrorCount: consoleErrorLines.length,
      blockingErrorCount: blockingErrors.length,
      blockingErrors,
      dialogs,
    };
    const consoleOk = assertCondition(
      pageErrors.length === 0 && blockingErrors.length === 0,
      `Browser errors detected: pageErrors=${JSON.stringify(pageErrors)}, blocking=${JSON.stringify(blockingErrors)}`,
      failures,
    );
    checks.push({
      name: "5. Console & PageError Gate",
      passed: consoleOk,
      detail: `pageErrors=${pageErrors.length}, blockingConsoleErrors=${blockingErrors.length}, dialogs=${dialogs.length}`,
    });

    // Check 6: Outbound Network Isolation gate
    report.network = {
      blockedCount: blockedRequests.length,
      blockedRequests,
    };
    const networkOk = assertCondition(
      blockedRequests.length === 0,
      `Unexpected non-loopback outbound requests attempted & aborted: ${JSON.stringify(blockedRequests.slice(0, 20))}`,
      failures,
    );
    checks.push({
      name: "6. Outbound Network Isolation Gate",
      passed: networkOk,
      detail: `blockedOutbound=${blockedRequests.length}`,
    });

    report.passed = failures.length === 0;
  } catch (err) {
    failures.push(`Unhandled E2E runner error: ${err?.stack || err?.message || String(err)}`);
    report.passed = false;
  } finally {
    report.network.blockedCount = blockedRequests.length;
    if (browser) await browser.close();
    await stop();
    fs.writeFileSync(path.join(outputDir, "console.log"), consoleLogs.join("\n") + "\n", "utf8");
    fs.writeFileSync(path.join(outputDir, "harness-stderr.log"), stderrLines.join("\n") + "\n", "utf8");
    fs.writeFileSync(path.join(outputDir, "e2e-report.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
  }

  const summaryMd = formatSummaryMarkdown(report);
  process.stdout.write(summaryMd);
  if (args["summary-file"]) {
    fs.appendFileSync(args["summary-file"], summaryMd, "utf8");
  }

  return report.passed ? 0 : 1;
}

function isDirectExecution() {
  if (!process.argv[1]) return false;
  const selfPath = fileURLToPath(import.meta.url);
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(selfPath);
  } catch {
    return path.resolve(process.argv[1]) === path.resolve(selfPath);
  }
}

if (isDirectExecution()) {
  run()
    .then(code => process.exit(code))
    .catch(err => {
      console.error(err?.stack || err);
      process.exit(1);
    });
}
