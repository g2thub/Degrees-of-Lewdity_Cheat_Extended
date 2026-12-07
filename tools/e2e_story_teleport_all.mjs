#!/usr/bin/env node
/** Sharded real-browser E2E verifier covering every Story Event, Full Map Teleport, and UI launch. */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import {
  TINY_PNG,
  TINY_SVG,
  installNetworkIsolation,
  isAllowedNetworkUrl,
  isBlockingConsoleError,
  isIgnorableAssetConsoleError,
  isIgnorableAssetUrl,
  startHarnessServer,
} from "./e2e_browser_smoke.mjs";

const require = createRequire(import.meta.url);
const REBOOT_EVERY_RUNS = 150;
export const MAX_PLAYTHROUGH_STEPS = 12;
export const MAX_COMBAT_TURNS = 3;
export const MAX_SAME_PASSAGE_CLICKS = 3;
export const RAW_ERROR_TEXT_RE = /Error:\s*<<|Error:\s*cannot execute macro|An error has occurred|\[object Object\]|has no usable links|Illegal invocation|Error (?:Pregnancy|Children) Objects? not found|Corrupted variables have been detected/i;

export const HUB_PASSAGES = new Set([
  "Bedroom", "Orphanage",
  "Domus Street", "Barb Street", "Connudatus Street", "Cliff Street", "Danube Street",
  "High Street", "Harvest Street", "Mer Street", "Nightingale Street", "Oxford Street",
  "Starfish Street", "Wolf Street", "Elk Street",
  "Park", "Beach", "Forest", "Moor", "Lake Shore", "Farmland", "Farm Work", "Farm Cottage",
  "School Hallways", "School Front Courtyard", "School Rear Courtyard",
  "Hospital front", "Police Station", "Prison Cell", "Prison Yard", "Asylum",
  "Strip Club", "Brothel", "Docks", "Underground Cell", "Wolf Cave", "Wolf Cave Clearing",
  "Bird Tower", "Island", "Eden Cabin", "Eden Clearing", "Pirate Deck", "Sewers",
  "Temple", "Forest Shop", "Forest Shop Entrance", "Shopping Centre",
  "Alleyways", "Commercial alleyways", "Industrial alleyways", "Residential alleyways",
  "Bus", "Bus Station", "Town", "Start", "Start2", "Sea", "Bog",
  "Farm Road 1", "Farm Road 2", "Farm Road 3", "Farm Road 4", "Farm Road 5", "Farm Road 6",
  "Lake Ruin", "Prison Block", "Mines",
]);

export function isHubPassage(title) {
  return typeof title === "string" && HUB_PASSAGES.has(title.trim());
}

export function isLiveEligibleRecipe(recipe) {
  return !(recipe?.trigger?.kind === "chain" && recipe?.defaultMode !== "live");
}

export function candidateClickKey(candidate = {}) {
  const tag = String(candidate.tag || "").toUpperCase();
  const text = String(candidate.text || "").trim();
  const dataPassage = String(candidate.dataPassage || "").trim();
  if (!text && !dataPassage) {
    return `${tag}|#${candidate.index ?? ""}`;
  }
  return `${tag}|${text}|${dataPassage}`;
}

export function pickNextActionLink(candidates = [], context = {}) {
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const currentPassage = typeof context.currentPassage === "string" ? context.currentPassage : "";
  const visitedPassages = context.visitedPassages instanceof Set
    ? context.visitedPassages
    : new Set(Array.isArray(context.visitedPassages) ? context.visitedPassages : []);
  const clickedKeys = context.clickedKeys instanceof Set
    ? context.clickedKeys
    : new Set(Array.isArray(context.clickedKeys) ? context.clickedKeys : []);
  const inCombat = Boolean(context.inCombat);

  const eligible = candidates.filter(c => {
    if (!c || c.disabled || c.hidden) return false;
    const text = String(c.text || "").trim();
    if (/^random name$/i.test(text)) return false;
    if (!text && !c.dataPassage && !c.inNextContainer) return false;
    return true;
  });
  if (eligible.length === 0) return null;

  const nonNoNumberify = eligible.filter(c => !c.isNoNumberify);
  const pool = nonNoNumberify.length > 0 ? nonNoNumberify : eligible;
  const isNextLike = c => c.inNextContainer === true || /^(next|continue|proceed|继续)/i.test(String(c.text || "").trim());
  const isPositiveJsAction = c => c.inNextContainer === true || /^(next|continue|proceed|ok|confirm|accept|yes|继续|确认)/i.test(String(c.text || "").trim());
  const notClicked = c => !clickedKeys.has(candidateClickKey(c));

  // Tier 1 (combat): advance combat round via #next / Continue
  if (inCombat) {
    const unclickedCombatNext = pool.find(c => notClicked(c) && isNextLike(c));
    if (unclickedCombatNext) return unclickedCombatNext;
    const anyCombatNext = pool.find(c => isNextLike(c));
    if (anyCombatNext) return anyCombatNext;
  }

  // Tier 2 (story progression): unvisited dataPassage !== currentPassage
  const unvisitedData = pool.filter(
    c => typeof c.dataPassage === "string" && c.dataPassage.trim() !== ""
      && c.dataPassage !== currentPassage
      && !visitedPassages.has(c.dataPassage),
  );
  if (unvisitedData.length > 0) {
    const nonHubUnvisited = unvisitedData.filter(c => !isHubPassage(c.dataPassage));
    const preferredBucket = nonHubUnvisited.length > 0 ? nonHubUnvisited : unvisitedData;
    return preferredBucket.find(isNextLike) || preferredBucket[0];
  }

  // Tier 3 (JS/macro navigation links without dataPassage)
  const jsPool = pool.filter(c => (!c.dataPassage || !String(c.dataPassage).trim()) && !c.isNoNumberify && notClicked(c));
  if (jsPool.length > 0) {
    return jsPool.find(isPositiveJsAction) || jsPool.find(c => c.isInternalLink) || jsPool[0];
  }

  // Tier 4 (fallback revisit/hub exit)
  const diffPassageUnclicked = pool.find(
    c => c.dataPassage && c.dataPassage !== currentPassage && notClicked(c),
  );
  if (diffPassageUnclicked) return diffPassageUnclicked;
  const diffPassageAny = pool.find(c => c.dataPassage && c.dataPassage !== currentPassage);
  if (diffPassageAny) return diffPassageAny;
  return pool.find(notClicked) || null;
}

/**
 * Partition an array deterministically across shards using modulo distribution.
 */
export function selectShardItems(items, shardIndex = 0, shardCount = 1) {
  if (!Array.isArray(items)) {
    throw new TypeError("items must be an array");
  }
  if (!Number.isInteger(shardCount) || shardCount < 1) {
    throw new RangeError(`shardCount must be an integer >= 1, got ${shardCount}`);
  }
  if (!Number.isInteger(shardIndex) || shardIndex < 0 || shardIndex >= shardCount) {
    throw new RangeError(`shardIndex must be within [0, ${shardCount - 1}], got ${shardIndex}`);
  }
  if (shardCount === 1) return [...items];
  return items.filter((_, idx) => idx % shardCount === shardIndex);
}

/**
 * Extract an exact <<widget "name">>...<</widget>> block from a widget passage's Twee text.
 */
export function extractWidgetBlockFromPassageText(passageText, widgetName) {
  if (typeof passageText !== "string" || typeof widgetName !== "string" || !widgetName.trim()) {
    return null;
  }
  const escaped = widgetName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const openRe = new RegExp(`<<widget\\s+(?:"${escaped}"|'${escaped}'|${escaped})(?:\\s+[^>]*)?>>`, "m");
  const openMatch = openRe.exec(passageText);
  if (!openMatch) return null;
  const closeIdx = passageText.indexOf("<</widget>>", openMatch.index + openMatch[0].length);
  if (closeIdx < 0) return passageText.slice(openMatch.index);
  return passageText.slice(openMatch.index, closeIdx + "<</widget>>".length);
}

/**
 * Strictly evaluate a browser teleport probe result and return `{ ok, reasons }`.
 */
export function evaluateTeleportProbe(probe = {}, options = {}) {
  const reasons = [];
  const mode = options.mode || probe.mode || "live";
  const expectedChainPassages = Array.isArray(options.expectedChainPassages)
    ? options.expectedChainPassages
    : null;

  if (Array.isArray(probe.pageErrors) && probe.pageErrors.length > 0) {
    reasons.push("pageerror");
  }
  if (Array.isArray(probe.blockingConsoleErrors) && probe.blockingConsoleErrors.length > 0) {
    reasons.push("blocking-console-error");
  }
  if (Array.isArray(probe.httpErrors) && probe.httpErrors.length > 0) {
    reasons.push("http-error");
  }
  if (Array.isArray(probe.requestFailures) && probe.requestFailures.length > 0) {
    reasons.push("request-failed");
  }
  if (Array.isArray(probe.domErrors) && probe.domErrors.length > 0) {
    reasons.push("dom-error");
  }
  if (Array.isArray(probe.dolErrorsLog) && probe.dolErrorsLog.length > 0) {
    reasons.push("dol-errors-log");
  }
  if (probe.endEventError) {
    reasons.push("endeventerror");
  }
  if (probe.hasRawErrorText) {
    reasons.push("raw-error-text");
  }
  if (probe.pendingRuntimeAfter) {
    reasons.push("pending-runtime-not-settled");
  }

  if (options.sourceCommentedOut === true) {
    if (probe.launchOk !== false) {
      reasons.push("commented-out-unexpected-launch-ok");
    }
    const code = probe.detailReason || probe.diagnostics?.[0]?.code || "unknown";
    if (code !== "pool-pin-target-absent") {
      reasons.push(`commented-out-unexpected-reason:${code}`);
    }
    if (probe.sandboxActiveDuring !== false) {
      reasons.push("commented-out-sandbox-not-rolled-back");
    }
    if (probe.currentPassage !== "Bedroom") {
      reasons.push(`commented-out-passage-drifted:${probe.currentPassage || "none"}`);
    }
    if (probe.genitalsName != null && probe.genitalsName !== "naked") {
      reasons.push("commented-out-chastity-not-rolled-back");
    }
    return {
      ok: reasons.length === 0,
      reasons,
    };
  }

  if (probe.launchOk !== true) {
    const detail = probe.detailReason
      || probe.launchReason
      || probe.diagnostics?.[0]?.code
      || "unknown";
    reasons.push(`launch-failed:${detail}`);
  }
  if (probe.passageEmpty) {
    reasons.push("empty-passage");
  }
  if (!(Number(probe.linkCount) > 0)) {
    reasons.push("zero-links");
  }

  if (probe.triggerKind === "chain") {
    if (!probe.currentPassage || probe.currentPassage === "Bedroom") {
      reasons.push("chain-stayed-in-bedroom");
    } else if (expectedChainPassages && expectedChainPassages.length > 0 && !expectedChainPassages.includes(probe.currentPassage)) {
      reasons.push(`chain-unexpected-passage:${probe.currentPassage}`);
    }
  }

  if (
    probe.expectedMovedFrom
    && probe.expectedDest
    && probe.expectedDest !== probe.expectedMovedFrom
    && probe.currentPassage === probe.expectedMovedFrom
  ) {
    reasons.push("teleport-did-not-move");
  }

  if (probe.requireOverlayClosed && probe.overlayVisibleAfter) {
    reasons.push("overlay-remained-open");
  }
  if (probe.uiButtonDisabled) {
    reasons.push("ui-launch-button-disabled");
  }
  if (Array.isArray(probe.uiLaunchErrors) && probe.uiLaunchErrors.length > 0) {
    reasons.push("ui-launch-error-banner");
  }

  if (Array.isArray(probe.multiStepReasons) && probe.multiStepReasons.length > 0) {
    for (const r of probe.multiStepReasons) {
      reasons.push(r);
    }
  }

  if (mode === "sandbox") {
    if (probe.sandboxActiveDuring !== true) {
      reasons.push("sandbox-not-active-during");
    } else {
      if (probe.exitOk !== true) {
        reasons.push("sandbox-exit-failed");
      }
      if (probe.sandboxActiveAfterExit !== false) {
        reasons.push("sandbox-active-after-exit");
      }
      if (probe.restoredPassage !== "Bedroom") {
        reasons.push(`sandbox-restored-passage-mismatch:${probe.restoredPassage || "none"}`);
      }
      if (Array.isArray(probe.exitDomErrors) && probe.exitDomErrors.length > 0) {
        reasons.push("sandbox-exit-dom-error");
      }
      if (Array.isArray(probe.exitDolErrorsLog) && probe.exitDolErrorsLog.length > 0) {
        reasons.push("sandbox-exit-dol-errors-log");
      }
      if (Array.isArray(probe.exitPageErrors) && probe.exitPageErrors.length > 0) {
        reasons.push("sandbox-exit-pageerror");
      }
      if (Array.isArray(probe.exitBlockingConsoleErrors) && probe.exitBlockingConsoleErrors.length > 0) {
        reasons.push("sandbox-exit-blocking-console-error");
      }
    }
  }

  return {
    ok: reasons.length === 0,
    reasons,
  };
}

function parseBoolFlag(rawValue, defaultValue) {
  if (rawValue === undefined) return defaultValue;
  const normalized = String(rawValue).trim().toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "yes") return true;
  if (normalized === "false" || normalized === "0" || normalized === "no") return false;
  throw new Error(`Invalid boolean flag value: ${rawValue}`);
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
  const shardIndex = args["shard-index"] !== undefined ? Number.parseInt(args["shard-index"], 10) : 0;
  const shardCount = args["shard-count"] !== undefined ? Number.parseInt(args["shard-count"], 10) : 1;
  if (!Number.isInteger(shardCount) || shardCount < 1) {
    throw new Error(`Invalid --shard-count: ${args["shard-count"]}`);
  }
  if (!Number.isInteger(shardIndex) || shardIndex < 0 || shardIndex >= shardCount) {
    throw new Error(`Invalid --shard-index: ${args["shard-index"]} (shardCount=${shardCount})`);
  }
  return {
    hostHtml: args["host-html"],
    maplebirchZip: args["maplebirch-zip"],
    ceRoot: args["ce-root"],
    outputDir: args["output-dir"],
    summaryFile: args["summary-file"] || null,
    shardIndex,
    shardCount,
    includeMapTeleport: parseBoolFlag(args["include-map-teleport"], shardIndex === 0),
    includeUiLaunch: parseBoolFlag(args["include-ui-launch"], shardIndex === 0),
  };
}

function createCollectors() {
  return {
    pageErrors: [],
    consoleErrorEntries: [],
    httpErrors: [],
    requestFailures: [],
    dialogs: [],
  };
}

function resetCollectors(collectors) {
  collectors.pageErrors.length = 0;
  collectors.consoleErrorEntries.length = 0;
  collectors.httpErrors.length = 0;
  collectors.requestFailures.length = 0;
  collectors.dialogs.length = 0;
}

function snapshotCollectorErrors(collectors) {
  const nonAssetErrors = collectors.consoleErrorEntries.filter(
    item => !isIgnorableAssetConsoleError(item.text, item.url),
  );
  const blockingConsoleErrors = nonAssetErrors
    .filter(item => isBlockingConsoleError(item.text, item.url))
    .map(item => item.entry);
  return {
    pageErrors: [...collectors.pageErrors],
    blockingConsoleErrors,
    httpErrors: [...collectors.httpErrors],
    requestFailures: [...collectors.requestFailures],
    dialogs: [...collectors.dialogs],
  };
}

async function waitForEngineIdle(page, timeout = 5000) {
  await page.waitForFunction(
    () => {
      const eng = window.SugarCube?.Engine || window.Engine;
      return typeof eng?.isIdle !== "function" || eng.isIdle();
    },
    null,
    { polling: "raf", timeout },
  );
}

async function waitTwoRafs(page) {
  await page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
}

async function bootFreshSession(browser, readyUrl, blockedRequests) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => {
    try {
      window.localStorage.setItem("verifiedAge", "true");
    } catch {
      // Ignore storage restrictions before origin load.
    }
  });
  const page = await context.newPage();
  const originUrl = new URL(readyUrl).origin;
  await installNetworkIsolation(context, {
    originUrl,
    tinyPng: TINY_PNG,
    tinySvg: TINY_SVG,
    blockedRequests,
  });

  const collectors = createCollectors();
  page.on("console", msg => {
    if (msg.type() !== "error") return;
    const locUrl = typeof msg.location === "function" ? msg.location()?.url || "" : "";
    const text = msg.text();
    const entry = locUrl ? `[error] ${text} (${locUrl})` : `[error] ${text}`;
    collectors.consoleErrorEntries.push({ text, url: locUrl, entry });
  });
  page.on("response", response => {
    const status = response.status();
    const url = response.url();
    if (status >= 400 && !isIgnorableAssetUrl(url)) {
      collectors.httpErrors.push({ status, url });
    }
  });
  page.on("requestfailed", req => {
    const url = req.url();
    if (isAllowedNetworkUrl(url) && !isIgnorableAssetUrl(url)) {
      collectors.requestFailures.push({ url, errorText: req.failure()?.errorText || "failed" });
    }
  });
  page.on("pageerror", err => {
    collectors.pageErrors.push(err.stack || err.message || String(err));
  });
  page.on("dialog", async dialog => {
    collectors.dialogs.push({ type: dialog.type(), message: dialog.message() });
    await dialog.accept();
  });

  await page.goto(readyUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => Boolean(window.CE_RUNTIME_BASELINE_RESULT), null, { timeout: 90000 });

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
  await waitForEngineIdle(page, 10000);

  await page.evaluate(() => {
    const sc = window.SugarCube || {};
    const state = sc.State || window.State;
    const engine = sc.Engine || window.Engine;
    const story = sc.Story || window.Story;
    if (state.passage === "Start" && story.has("Start2")) {
      engine.play("Start2");
    }
  });
  await page.waitForFunction(
    () => {
      const v = (window.SugarCube?.State || window.State)?.variables;
      return Boolean(v?.player && v?.worn && v?.NPCName);
    },
    null,
    { polling: "raf", timeout: 15000 },
  );
  await waitForEngineIdle(page, 10000);

  await page.evaluate(() => {
    const sc = window.SugarCube || {};
    const engine = sc.Engine || window.Engine;
    const story = sc.Story || window.Story;
    if (story.has("Bedroom")) engine.play("Bedroom");
  });
  await page.waitForFunction(
    () => (window.SugarCube?.State || window.State)?.passage === "Bedroom",
    null,
    { polling: "raf", timeout: 15000 },
  );
  await waitForEngineIdle(page, 10000);
  await waitTwoRafs(page);

  const bootResult = await page.evaluate(() => {
    const result = window.CE_RUNTIME_BASELINE_RESULT;
    window.__ceMasterSnap = window.setup.CEStorySandbox.helpers.captureStateSnapshot(window, {
      includeStorage: true,
    });
    const mods = Array.isArray(result?.mods) ? result.mods : [];
    const ceMod = mods.find(m => m.name === "cheat extended");
    const mbMod = mods.find(m => m.name === "maplebirch");
    return {
      status: result?.status || null,
      gameVersion: result?.gameVersion || null,
      modLoaderVersion: result?.modLoaderVersion || null,
      modCount: mods.length,
      ceVersion: ceMod?.version || null,
      maplebirchVersion: mbMod?.version || null,
    };
  });

  return {
    context,
    page,
    collectors,
    bootResult,
    runsOnPage: 0,
  };
}

async function restoreCleanBedroom(session, browser, readyUrl, blockedRequests, forceReboot = false) {
  if (!forceReboot && session.runsOnPage < REBOOT_EVERY_RUNS) {
    try {
      const resetRes = await session.page.evaluate(() => {
        const sc = window.SugarCube || {};
        const state = sc.State || window.State;
        const sandbox = window.setup?.CEStorySandbox;
        const runtime = window.setup?.CEStoryRuntime;
        if (typeof sandbox?.isActive === "function" && sandbox.isActive()) {
          sandbox.exit({ navigate: false });
        }
        if (typeof runtime?.getPending === "function" && runtime.getPending() && typeof runtime.cancel === "function") {
          runtime.cancel("e2e-reset");
        }
        if (typeof window.closeOverlay === "function") {
          try { window.closeOverlay(); } catch {}
        }
        const overlay = document.getElementById("customOverlay");
        if (overlay && !overlay.classList.contains("hidden")) {
          overlay.classList.add("hidden");
        }
        if (!window.__ceMasterSnap) {
          return { ok: false, reason: "missing-master-snap" };
        }
        const restored = sandbox.helpers.restoreStateSnapshot(window, window.__ceMasterSnap, {
          restoreStorage: true,
          navigate: true,
        });
        if (Array.isArray(window.Errors?.log)) {
          window.Errors.log.length = 0;
        }
        if (state?.variables) {
          delete state.variables.endeventerror;
        }
        return {
          ok: Boolean(restored?.ok),
          passage: state?.passage || null,
          sandboxActive: Boolean(sandbox?.isActive?.()),
          errorsLen: Array.isArray(window.Errors?.log) ? window.Errors.log.length : 0,
        };
      });
      await waitForEngineIdle(session.page, 5000);
      await waitTwoRafs(session.page);
      const settled = await session.page.evaluate(() => {
        const sc = window.SugarCube || {};
        const state = sc.State || window.State;
        const sandbox = window.setup?.CEStorySandbox;
        return {
          passage: state?.passage || null,
          sandboxActive: Boolean(sandbox?.isActive?.()),
        };
      });
      if (resetRes.ok && settled.passage === "Bedroom" && !settled.sandboxActive) {
        return session;
      }
    } catch {
      // Fall through to fresh session reboot when reset fails.
    }
  }

  try {
    await session.context.close();
  } catch {
    // Ignore already closed contexts.
  }
  return bootFreshSession(browser, readyUrl, blockedRequests);
}

async function readDomRuntimeProbe(page) {
  const raw = await page.evaluate(() => {
    const sc = window.SugarCube || {};
    const state = sc.State || window.State;
    const vars = state?.variables || window.V || {};
    const sandbox = window.setup?.CEStorySandbox;
    const runtime = window.setup?.CEStoryRuntime;
    const errNodes = Array.from(
      document.querySelectorAll(
        "#passages .error, #passages .error-view, #passages .error-source, #error-reporter .error-view, #customOverlay .error, #customOverlay .error-view, #customOverlay .error-source",
      ),
    );
    const domErrors = errNodes
      .map(el => String(el.textContent || "").trim())
      .filter(Boolean);
    const dolErrorsLog = Array.isArray(window.Errors?.log)
      ? window.Errors.log.map(item => {
          if (typeof item === "string") return item;
          if (item && typeof item === "object") {
            return String(item.message || item.error || JSON.stringify(item));
          }
          return String(item);
        })
      : [];
    const passageContainer = document.querySelector("#passages .passage") || document.querySelector("#passages");
    const passageText = String(passageContainer?.innerText ?? passageContainer?.textContent ?? "").trim();

    const EXCLUDE_ANCESTORS = "#exportWarning, #customOverlayContainer, #debugOverlay, #CE-story-sandbox-bar, #ui-bar, #ui-dialog, .hidden";
    const rawLinks = passageContainer
      ? Array.from(passageContainer.querySelectorAll('a, button, input[type="button"], input[type="submit"], .link-internal'))
      : [];
    const visibleEls = [];
    const candidates = [];
    const seenEls = new Set();
    for (const el of rawLinks) {
      if (!el || seenEls.has(el)) continue;
      if (el.closest(EXCLUDE_ANCESTORS)) continue;
      if (el.matches('a.link-external, [disabled], [aria-hidden="true"]') || el.disabled) continue;
      const tag = (el.tagName || "").toUpperCase();
      if (tag !== "A" && tag !== "BUTTON" && tag !== "INPUT") {
        if (!el.classList.contains("link-internal") || el.querySelector("a, button, input")) continue;
      }
      if (tag === "A") {
        const hasAction = el.hasAttribute("data-passage")
          || el.hasAttribute("href")
          || el.hasAttribute("onclick")
          || el.classList.contains("link-internal")
          || el.classList.contains("macro-link");
        if (!hasAction) continue;
      }
      let cur = el;
      let isVisible = true;
      while (cur && cur !== document.body) {
        if (cur.classList?.contains("hidden")) {
          isVisible = false;
          break;
        }
        const cs = window.getComputedStyle(cur);
        if (!cs || cs.display === "none" || cs.visibility === "hidden") {
          isVisible = false;
          break;
        }
        cur = cur.parentElement;
      }
      if (!isVisible) continue;
      seenEls.add(el);
      const index = visibleEls.length;
      visibleEls.push(el);
      const text = tag === "INPUT"
        ? String(el.value || "").trim()
        : String(el.innerText ?? el.textContent ?? "").trim();
      const dataPassage = String(el.getAttribute("data-passage") || "").trim();
      candidates.push({
        index,
        tag,
        text: text.slice(0, 120),
        dataPassage,
        inNextContainer: Boolean(el.closest("#next")),
        isInternalLink: el.classList.contains("link-internal") || el.classList.contains("macro-link") || Boolean(dataPassage),
        isNoNumberify: Boolean(el.closest(".no-numberify")),
      });
    }
    window.__ceLastStepClickables = visibleEls;

    const overlay = document.getElementById("customOverlay");
    const overlayVisible = Boolean(
      overlay
      && !overlay.classList.contains("hidden")
      && !overlay.parentElement?.classList?.contains("hidden")
      && window.getComputedStyle(overlay).display !== "none"
      && window.getComputedStyle(overlay).visibility !== "hidden"
      && (!overlay.parentElement || (
        window.getComputedStyle(overlay.parentElement).display !== "none"
        && window.getComputedStyle(overlay.parentElement).visibility !== "hidden"
      )),
    );
    return {
      currentPassage: state?.passage || null,
      genitalsName: vars?.worn?.genitals?.name ?? null,
      sandboxActive: Boolean(sandbox?.isActive?.()),
      pendingRuntime: Boolean(runtime?.getPending?.()),
      inCombat: vars?.combat === 1,
      hasUsableLinkFlag: Boolean(state?.temporary?.link),
      domErrors,
      dolErrorsLog,
      endEventError: vars.endeventerror ?? null,
      passageText,
      linkCount: visibleEls.length,
      candidates,
      overlayVisible,
    };
  });

  const rawErrMatch = RAW_ERROR_TEXT_RE.exec(raw.passageText);
  const rawErrorTextMatch = rawErrMatch
    ? raw.passageText.slice(
        Math.max(0, rawErrMatch.index - 80),
        Math.min(raw.passageText.length, rawErrMatch.index + rawErrMatch[0].length + 120),
      )
    : null;
  return {
    ...raw,
    passageEmpty: raw.passageText.length === 0,
    hasRawErrorText: Boolean(rawErrMatch),
    rawErrorTextMatch,
    passageSnippet: raw.passageText.slice(0, 350),
  };
}

function poolContainerLabel(recipe) {
  const trigger = recipe?.trigger || {};
  if (trigger.kind !== "pool-pin") return null;
  return trigger.poolPassage || trigger.poolWidget || trigger.pool || trigger.poolName || trigger.entryPassage || null;
}

function poolPinIdLabel(recipe) {
  const trigger = recipe?.trigger || {};
  if (trigger.kind !== "pool-pin") return null;
  return trigger.pinId || trigger.poolEventId || trigger.event || trigger.target || trigger.eventId || null;
}

async function runPlaythroughSteps(session, mode, step0Probe) {
  let curDom = step0Probe;
  const visitedPassages = new Set(curDom.currentPassage ? [curDom.currentPassage] : []);
  const clickedKeys = new Set();
  let combatTurnCount = curDom.inCombat ? 1 : 0;
  let samePassageClicks = 0;
  let stepsCompleted = 0;
  let stopReason = null;
  let failedStepIndex = null;
  let failedPassage = null;
  let failedFromPassage = null;
  let failedClickedLink = null;
  const multiStepReasons = [];
  const stepTrail = [
    {
      step: 0,
      passage: curDom.currentPassage,
      linkText: null,
      linkCount: curDom.linkCount,
      ok: true,
    },
  ];
  const mergedErrors = {
    domErrors: [],
    dolErrorsLog: [],
    pageErrors: [],
    blockingConsoleErrors: [],
    httpErrors: [],
    requestFailures: [],
    endEventError: null,
    hasRawErrorText: false,
    rawErrorTextMatch: null,
    passageSnippet: null,
  };

  for (let stepIdx = 1; stepIdx <= MAX_PLAYTHROUGH_STEPS; stepIdx += 1) {
    if (stepIdx > 1 && isHubPassage(curDom.currentPassage) && curDom.currentPassage !== step0Probe.currentPassage) {
      stopReason = "reached-hub";
      break;
    }
    if (curDom.inCombat && combatTurnCount >= MAX_COMBAT_TURNS) {
      stopReason = "combat-turns-verified";
      break;
    }

    const chosen = pickNextActionLink(curDom.candidates, {
      currentPassage: curDom.currentPassage,
      visitedPassages,
      inCombat: curDom.inCombat,
      clickedKeys,
    });
    if (!chosen) {
      stopReason = "no-more-links";
      break;
    }

    const fromPassage = curDom.currentPassage;
    resetCollectors(session.collectors);
    let clickRes;
    try {
      clickRes = await session.page.evaluate(index => {
        const sc = window.SugarCube || {};
        const state = sc.State || window.State;
        if (Array.isArray(window.Errors?.log)) window.Errors.log.length = 0;
        if (state?.variables) delete state.variables.endeventerror;
        const els = window.__ceLastStepClickables;
        const target = Array.isArray(els) ? els[index] : null;
        if (!target || !target.isConnected) {
          return { clicked: false, reason: "stale-or-missing-element" };
        }
        target.click();
        return { clicked: true };
      }, chosen.index);
    } catch (err) {
      clickRes = { clicked: false, reason: "eval-throw", error: err?.stack || err?.message || String(err) };
    }

    if (clickRes?.clicked) {
      try {
        await waitForEngineIdle(session.page, 5000);
      } catch {
        // Evaluated via pendingRuntime below.
      }
      await waitTwoRafs(session.page);
    }

    const stepNet = snapshotCollectorErrors(session.collectors);
    const stepDom = await readDomRuntimeProbe(session.page);
    stepsCompleted += 1;

    const rawStepReasons = [];
    if (!clickRes?.clicked) rawStepReasons.push(`step-click-failed:${clickRes?.reason || "unknown"}`);
    if (stepNet.pageErrors.length > 0) rawStepReasons.push("pageerror");
    if (stepNet.blockingConsoleErrors.length > 0) rawStepReasons.push("blocking-console-error");
    if (stepNet.httpErrors.length > 0) rawStepReasons.push("http-error");
    if (stepNet.requestFailures.length > 0) rawStepReasons.push("request-failed");
    if (stepDom.domErrors.length > 0) rawStepReasons.push("dom-error");
    if (stepDom.dolErrorsLog.length > 0) rawStepReasons.push("dol-errors-log");
    if (stepDom.endEventError) rawStepReasons.push("endeventerror");
    if (stepDom.hasRawErrorText) rawStepReasons.push("raw-error-text");
    if (stepDom.passageEmpty) rawStepReasons.push("empty-passage");
    if (!(Number(stepDom.linkCount) > 0)) rawStepReasons.push("zero-links");
    if (stepDom.pendingRuntime) rawStepReasons.push("pending-runtime-not-settled");
    if (mode === "sandbox" && stepDom.sandboxActive !== true) rawStepReasons.push("sandbox-lost-during-playthrough");

    if (rawStepReasons.length > 0) {
      stopReason = "step-error";
      failedStepIndex = stepIdx;
      failedPassage = stepDom.currentPassage;
      failedFromPassage = fromPassage;
      failedClickedLink = chosen.text || chosen.dataPassage || null;
      for (const r of rawStepReasons) {
        multiStepReasons.push(`step-${stepIdx}:${r}`);
      }
      mergedErrors.domErrors.push(...stepDom.domErrors);
      mergedErrors.dolErrorsLog.push(...stepDom.dolErrorsLog);
      mergedErrors.pageErrors.push(...stepNet.pageErrors);
      mergedErrors.blockingConsoleErrors.push(...stepNet.blockingConsoleErrors);
      mergedErrors.httpErrors.push(...stepNet.httpErrors);
      mergedErrors.requestFailures.push(...stepNet.requestFailures);
      if (stepDom.endEventError && !mergedErrors.endEventError) mergedErrors.endEventError = stepDom.endEventError;
      if (stepDom.hasRawErrorText) {
        mergedErrors.hasRawErrorText = true;
        mergedErrors.rawErrorTextMatch = stepDom.rawErrorTextMatch;
      }
      mergedErrors.passageSnippet = stepDom.passageSnippet;
      stepTrail.push({
        step: stepIdx,
        passage: stepDom.currentPassage,
        linkText: chosen.text || null,
        linkCount: stepDom.linkCount,
        ok: false,
        reasons: rawStepReasons,
      });
      curDom = stepDom;
      break;
    }

    stepTrail.push({
      step: stepIdx,
      passage: stepDom.currentPassage,
      linkText: chosen.text || null,
      linkCount: stepDom.linkCount,
      ok: true,
    });

    if (stepDom.currentPassage === fromPassage) {
      if (stepDom.inCombat) {
        combatTurnCount += 1;
        if (combatTurnCount >= MAX_COMBAT_TURNS) {
          stopReason = "combat-turns-verified";
          curDom = stepDom;
          break;
        }
      } else {
        samePassageClicks += 1;
        clickedKeys.add(candidateClickKey(chosen));
        if (samePassageClicks >= MAX_SAME_PASSAGE_CLICKS) {
          stopReason = "in-place-settled";
          curDom = stepDom;
          break;
        }
      }
    } else {
      samePassageClicks = 0;
      clickedKeys.clear();
      if (stepDom.inCombat) combatTurnCount += 1;
      if (visitedPassages.has(stepDom.currentPassage) && !stepDom.inCombat) {
        stopReason = "visited-cycle";
        curDom = stepDom;
        break;
      }
      if (isHubPassage(stepDom.currentPassage) && stepDom.currentPassage !== step0Probe.currentPassage) {
        stopReason = "reached-hub";
        curDom = stepDom;
        break;
      }
      if (stepDom.currentPassage) visitedPassages.add(stepDom.currentPassage);
    }
    curDom = stepDom;
  }

  if (!stopReason) {
    stopReason = "max-steps-reached";
  }

  return {
    stepsCompleted,
    stopReason,
    stepTrail,
    failedStepIndex,
    failedPassage,
    failedFromPassage,
    failedClickedLink,
    multiStepReasons,
    finalDomProbe: curDom,
    mergedErrors,
  };
}

async function runSingleStoryEvent(sessionState, browser, readyUrl, blockedRequests, recipe, mode) {
  let session = await restoreCleanBedroom(sessionState, browser, readyUrl, blockedRequests, false);
  session.runsOnPage += 1;
  resetCollectors(session.collectors);

  await session.page.evaluate(() => {
    const sc = window.SugarCube || {};
    const state = sc.State || window.State;
    if (Array.isArray(window.Errors?.log)) window.Errors.log.length = 0;
    if (state?.variables) delete state.variables.endeventerror;
  });

  let launchRes;
  try {
    launchRes = await session.page.evaluate(({ recipeObj, runMode }) => {
      const runner = window.setup.CEStoryRecipeRunner;
      try {
        const res = runner.launch(
          recipeObj,
          runMode === "sandbox"
            ? { mode: "sandbox" }
            : { mode: "live", confirmRisk: () => true, confirmChastityEquip: () => true },
        );
        return {
          ok: Boolean(res?.ok),
          reason: res?.reason || null,
          detailReason: res?.detailReason || null,
          error: res?.error || null,
          diagnostics: Array.isArray(res?.diagnostics)
            ? res.diagnostics
            : (res?.diagnostic ? [res.diagnostic] : []),
        };
      } catch (err) {
        return {
          ok: false,
          reason: "eval-throw",
          detailReason: "eval-throw",
          error: err?.stack || err?.message || String(err),
          diagnostics: [],
        };
      }
    }, { recipeObj: recipe, runMode: mode });
  } catch (err) {
    launchRes = {
      ok: false,
      reason: "eval-throw",
      detailReason: "eval-throw",
      error: err?.stack || err?.message || String(err),
      diagnostics: [],
    };
  }

  if (launchRes.reason !== "eval-throw") {
    try {
      await waitForEngineIdle(session.page, 5000);
    } catch {
      // Handled via probe checks and reboot below.
    }
    if (recipe.trigger?.kind === "chain" && launchRes.ok) {
      try {
        await session.page.waitForFunction(
          () => {
            const eng = window.SugarCube?.Engine || window.Engine;
            const rt = window.setup?.CEStoryRuntime;
            const idle = typeof eng?.isIdle !== "function" || eng.isIdle();
            const noPending = typeof rt?.getPending !== "function" || rt.getPending() == null;
            return idle && noPending;
          },
          null,
          { polling: "raf", timeout: 5000 },
        );
      } catch {
        // Handled via pendingRuntimeAfter check below.
      }
    }
    await waitTwoRafs(session.page);
  }

  const launchErrors = snapshotCollectorErrors(session.collectors);
  const domProbe = await readDomRuntimeProbe(session.page);

  const step0Clean = Boolean(
    !recipe.sourceCommentedOut
    && launchRes.ok
    && launchErrors.pageErrors.length === 0
    && launchErrors.blockingConsoleErrors.length === 0
    && launchErrors.httpErrors.length === 0
    && launchErrors.requestFailures.length === 0
    && domProbe.domErrors.length === 0
    && domProbe.dolErrorsLog.length === 0
    && !domProbe.endEventError
    && !domProbe.hasRawErrorText
    && !domProbe.passageEmpty
    && Number(domProbe.linkCount) > 0
    && !domProbe.pendingRuntime
    && (mode !== "sandbox" || domProbe.sandboxActive === true),
  );

  let walkthrough = {
    stepsCompleted: 0,
    stopReason: recipe.sourceCommentedOut
      ? "commented-out-rollback"
      : (step0Clean ? "not-run" : "step0-error"),
    stepTrail: [
      {
        step: 0,
        passage: domProbe.currentPassage,
        linkText: null,
        linkCount: domProbe.linkCount,
        ok: step0Clean,
      },
    ],
    failedStepIndex: step0Clean || recipe.sourceCommentedOut ? null : 0,
    failedPassage: step0Clean || recipe.sourceCommentedOut ? null : domProbe.currentPassage,
    failedFromPassage: null,
    failedClickedLink: null,
    multiStepReasons: [],
    finalDomProbe: domProbe,
    mergedErrors: {
      domErrors: [],
      dolErrorsLog: [],
      pageErrors: [],
      blockingConsoleErrors: [],
      httpErrors: [],
      requestFailures: [],
      endEventError: null,
      hasRawErrorText: false,
      rawErrorTextMatch: null,
      passageSnippet: null,
    },
  };

  if (step0Clean) {
    walkthrough = await runPlaythroughSteps(session, mode, domProbe);
  }

  let exitProbe = {
    exitOk: null,
    sandboxActiveAfterExit: null,
    restoredPassage: null,
    exitDomErrors: [],
    exitDolErrorsLog: [],
    exitPageErrors: [],
    exitBlockingConsoleErrors: [],
  };

  const sandboxStillActive = Boolean(walkthrough.finalDomProbe?.sandboxActive ?? domProbe.sandboxActive);
  if (mode === "sandbox" && sandboxStillActive) {
    resetCollectors(session.collectors);
    await session.page.evaluate(() => {
      if (Array.isArray(window.Errors?.log)) window.Errors.log.length = 0;
    });
    let exitResult;
    try {
      exitResult = await session.page.evaluate(() => {
        try {
          const res = window.setup.CEStorySandbox.exit();
          return { ok: Boolean(res?.ok) };
        } catch (err) {
          return { ok: false, error: err?.stack || err?.message || String(err) };
        }
      });
      await waitForEngineIdle(session.page, 5000);
    } catch {
      exitResult = exitResult || { ok: false };
    }
    await waitTwoRafs(session.page);
    const afterExitProbe = await readDomRuntimeProbe(session.page);
    const exitNet = snapshotCollectorErrors(session.collectors);
    exitProbe = {
      exitOk: exitResult.ok,
      sandboxActiveAfterExit: afterExitProbe.sandboxActive,
      restoredPassage: afterExitProbe.currentPassage,
      exitDomErrors: afterExitProbe.domErrors,
      exitDolErrorsLog: afterExitProbe.dolErrorsLog,
      exitPageErrors: exitNet.pageErrors,
      exitBlockingConsoleErrors: exitNet.blockingConsoleErrors,
    };
  }

  const combinedErrors = {
    pageErrors: [...launchErrors.pageErrors, ...walkthrough.mergedErrors.pageErrors],
    blockingConsoleErrors: [...launchErrors.blockingConsoleErrors, ...walkthrough.mergedErrors.blockingConsoleErrors],
    httpErrors: [...launchErrors.httpErrors, ...walkthrough.mergedErrors.httpErrors],
    requestFailures: [...launchErrors.requestFailures, ...walkthrough.mergedErrors.requestFailures],
    dialogs: launchErrors.dialogs,
  };

  const probe = {
    mode,
    triggerKind: recipe.trigger?.kind || "unknown",
    launchOk: launchRes.ok,
    launchReason: launchRes.reason,
    detailReason: launchRes.detailReason,
    launchError: launchRes.error,
    diagnostics: launchRes.diagnostics,
    sandboxActiveDuring: domProbe.sandboxActive,
    currentPassage: domProbe.currentPassage,
    genitalsName: domProbe.genitalsName ?? null,
    domErrors: [...domProbe.domErrors, ...walkthrough.mergedErrors.domErrors],
    dolErrorsLog: [...domProbe.dolErrorsLog, ...walkthrough.mergedErrors.dolErrorsLog],
    endEventError: domProbe.endEventError || walkthrough.mergedErrors.endEventError,
    hasRawErrorText: domProbe.hasRawErrorText || walkthrough.mergedErrors.hasRawErrorText,
    rawErrorTextMatch: walkthrough.mergedErrors.rawErrorTextMatch || domProbe.rawErrorTextMatch,
    passageEmpty: domProbe.passageEmpty,
    linkCount: domProbe.linkCount,
    pendingRuntimeAfter: domProbe.pendingRuntime,
    passageSnippet: walkthrough.mergedErrors.passageSnippet || domProbe.passageSnippet,
    stepsCompleted: walkthrough.stepsCompleted,
    stopReason: walkthrough.stopReason,
    stepTrail: walkthrough.stepTrail,
    failedStepIndex: walkthrough.failedStepIndex,
    failedPassage: walkthrough.failedPassage,
    failedFromPassage: walkthrough.failedFromPassage,
    failedClickedLink: walkthrough.failedClickedLink,
    multiStepReasons: walkthrough.multiStepReasons,
    ...combinedErrors,
    ...exitProbe,
  };

  const verdict = evaluateTeleportProbe(probe, {
    mode,
    sourceCommentedOut: Boolean(recipe.sourceCommentedOut),
  });
  const needsReboot =
    launchRes.reason === "eval-throw"
    || combinedErrors.pageErrors.length > 0
    || exitProbe.exitPageErrors.length > 0
    || (mode === "sandbox" && sandboxStillActive && (
      !exitProbe.exitOk || exitProbe.sandboxActiveAfterExit || exitProbe.restoredPassage !== "Bedroom"
    ));

  if (needsReboot || mode === "live") {
    session = await restoreCleanBedroom(session, browser, readyUrl, blockedRequests, needsReboot);
  }

  return {
    session,
    result: {
      ok: verdict.ok,
      reasons: verdict.reasons,
      ...probe,
    },
  };
}

async function runFullMapTeleportSuite(sessionState, browser, readyUrl, blockedRequests) {
  let session = await restoreCleanBedroom(sessionState, browser, readyUrl, blockedRequests, false);
  const destinations = await session.page.evaluate(() => {
    const cat = window.setup.CEFullMapTeleport.getCatalog() || {};
    const ordered = [];
    const seen = new Set();
    const pushDest = name => {
      const key = typeof name === "string" ? name.trim() : "";
      if (!key || seen.has(key)) return;
      seen.add(key);
      ordered.push(key);
    };
    for (const p of cat.majorAreas || []) pushDest(p);
    for (const row of cat.cheatsTeleport || []) pushDest(row?.passage);
    for (const p of cat.debugDestinations || []) pushDest(p);
    return ordered;
  });

  const destResults = [];
  for (const dest of destinations) {
    session = await restoreCleanBedroom(session, browser, readyUrl, blockedRequests, false);
    session.runsOnPage += 1;
    resetCollectors(session.collectors);

    let teleRes;
    try {
      teleRes = await session.page.evaluate(async target => {
        if (Array.isArray(window.Errors?.log)) window.Errors.log.length = 0;
        const state = window.SugarCube?.State || window.State;
        if (state?.variables) delete state.variables.endeventerror;
        try {
          return await window.setup.CEFullMapTeleport.teleportTo(target, { skipConfirmation: true });
        } catch (err) {
          return { ok: false, reason: "eval-throw", error: err?.stack || err?.message || String(err) };
        }
      }, dest);
    } catch (err) {
      teleRes = { ok: false, reason: "eval-throw", error: err?.stack || err?.message || String(err) };
    }

    if (teleRes?.reason !== "eval-throw") {
      try {
        await waitForEngineIdle(session.page, 5000);
      } catch {
        // Handled via reboot and probe checks below.
      }
      await waitTwoRafs(session.page);
    }
    const collectorsSnap = snapshotCollectorErrors(session.collectors);
    const domProbe = await readDomRuntimeProbe(session.page);

    const probe = {
      mode: "live",
      triggerKind: "map-teleport",
      dest,
      expectedMovedFrom: "Bedroom",
      expectedDest: dest,
      launchOk: Boolean(teleRes?.ok),
      launchReason: teleRes?.reason || null,
      detailReason: teleRes?.decision?.reason || null,
      launchError: teleRes?.error || null,
      currentPassage: domProbe.currentPassage,
      domErrors: domProbe.domErrors,
      dolErrorsLog: domProbe.dolErrorsLog,
      endEventError: domProbe.endEventError,
      hasRawErrorText: domProbe.hasRawErrorText,
      rawErrorTextMatch: domProbe.rawErrorTextMatch,
      passageEmpty: domProbe.passageEmpty,
      linkCount: domProbe.linkCount,
      pendingRuntimeAfter: domProbe.pendingRuntime,
      passageSnippet: domProbe.passageSnippet,
      ...collectorsSnap,
    };
    const verdict = evaluateTeleportProbe(probe, { mode: "live" });
    destResults.push({ ok: verdict.ok, reasons: verdict.reasons, ...probe });

    const needsReboot = teleRes?.reason === "eval-throw" || collectorsSnap.pageErrors.length > 0;
    session = await restoreCleanBedroom(session, browser, readyUrl, blockedRequests, needsReboot);
  }

  const specialHomeSpecs = [
    { home: "ivoryPrison", expectedPassage: "Lake Ruin Prison" },
    { home: "tentaclePlains", expectedPassage: "Tentacle Plains" },
  ];
  const specialHomeResults = [];
  for (const spec of specialHomeSpecs) {
    session = await restoreCleanBedroom(session, browser, readyUrl, blockedRequests, false);
    session.runsOnPage += 1;
    resetCollectors(session.collectors);

    let homeRes;
    try {
      homeRes = await session.page.evaluate(async homeKey => {
        if (Array.isArray(window.Errors?.log)) window.Errors.log.length = 0;
        const state = window.SugarCube?.State || window.State;
        if (state?.variables) delete state.variables.endeventerror;
        try {
          return await window.setup.CEFullMapTeleport.teleportHome(homeKey, { skipConfirmation: true });
        } catch (err) {
          return { ok: false, reason: "eval-throw", error: err?.stack || err?.message || String(err) };
        }
      }, spec.home);
    } catch (err) {
      homeRes = { ok: false, reason: "eval-throw", error: err?.stack || err?.message || String(err) };
    }

    if (homeRes?.reason !== "eval-throw") {
      try {
        await waitForEngineIdle(session.page, 5000);
      } catch {
        // Handled via reboot and probe checks below.
      }
      await waitTwoRafs(session.page);
    }
    const collectorsSnap = snapshotCollectorErrors(session.collectors);
    const domProbe = await readDomRuntimeProbe(session.page);

    const probe = {
      mode: "live",
      triggerKind: "special-home",
      home: spec.home,
      expectedMovedFrom: "Bedroom",
      expectedDest: spec.expectedPassage,
      launchOk: Boolean(homeRes?.ok),
      launchReason: homeRes?.reason || null,
      detailReason: homeRes?.decision?.reason || null,
      launchError: homeRes?.error || null,
      currentPassage: domProbe.currentPassage,
      domErrors: domProbe.domErrors,
      dolErrorsLog: domProbe.dolErrorsLog,
      endEventError: domProbe.endEventError,
      hasRawErrorText: domProbe.hasRawErrorText,
      rawErrorTextMatch: domProbe.rawErrorTextMatch,
      passageEmpty: domProbe.passageEmpty,
      linkCount: domProbe.linkCount,
      pendingRuntimeAfter: domProbe.pendingRuntime,
      passageSnippet: domProbe.passageSnippet,
      ...collectorsSnap,
    };
    const verdict = evaluateTeleportProbe(probe, { mode: "live" });
    if (verdict.ok && domProbe.currentPassage !== spec.expectedPassage) {
      verdict.ok = false;
      verdict.reasons.push(`special-home-passage-mismatch:${domProbe.currentPassage}`);
    }
    specialHomeResults.push({ ok: verdict.ok, reasons: verdict.reasons, ...probe });

    const needsReboot = homeRes?.reason === "eval-throw" || collectorsSnap.pageErrors.length > 0;
    session = await restoreCleanBedroom(session, browser, readyUrl, blockedRequests, needsReboot);
  }

  return {
    session,
    destinations: destResults,
    specialHomes: specialHomeResults,
  };
}

async function probeCheatsOverlayStepper(page, collectors) {
  resetCollectors(collectors);
  const openRes = await page.evaluate(() => {
    if (Array.isArray(window.Errors?.log)) window.Errors.log.length = 0;
    const sc = window.SugarCube || {};
    const state = sc.State || window.State;
    const wikifier = sc.Wikifier || window.Wikifier;
    let evalErr = null;
    try {
      if (typeof wikifier?.wikifyEval === "function") {
        wikifier.wikifyEval('<<overlayReplace "cheats">>');
      } else {
        evalErr = "Wikifier.wikifyEval unavailable";
      }
    } catch (err) {
      evalErr = err?.stack || err?.message || String(err);
    }
    return { evalErr, hasOverlay: Boolean(document.getElementById("customOverlay")) };
  });
  await waitTwoRafs(page);

  const inspectOpen = await page.evaluate(() => {
    const sc = window.SugarCube || {};
    const state = sc.State || window.State;
    const overlay = document.getElementById("customOverlay");
    const steppers = overlay ? overlay.querySelectorAll(".numberStepperContainer") : [];
    const firstBtn = overlay ? overlay.querySelector(".numberStepperContainer button.numberStepper") : null;
    let clickErr = null;
    if (firstBtn) {
      try {
        firstBtn.click();
      } catch (err) {
        clickErr = err?.stack || err?.message || String(err);
      }
    }
    const overlayErrors = overlay
      ? Array.from(overlay.querySelectorAll(".error, .error-view, .error-source"))
          .map(el => String(el.textContent || "").trim())
          .filter(Boolean)
      : [];
    const overlayText = String(overlay?.innerText ?? overlay?.textContent ?? "");
    const dolErrorsLog = Array.isArray(window.Errors?.log)
      ? window.Errors.log.map(item => (typeof item === "string" ? item : String(item?.message || item?.error || JSON.stringify(item))))
      : [];
    const hasStepperCache = Boolean(state?.temporary?.stepperStaticElements?.goToMin?.jquery);
    const hasIllegalInvocation = /Illegal invocation|cannot execute macro <<numberStepper>>/i.test(overlayText)
      || overlayErrors.some(e => /Illegal invocation|numberStepper/i.test(e))
      || dolErrorsLog.some(e => /Illegal invocation|numberStepper/i.test(e));
    if (typeof window.closeOverlay === "function") {
      try { window.closeOverlay(); } catch {}
    } else if (overlay) {
      overlay.classList.add("hidden");
    }
    return {
      stepperCount: steppers.length,
      clickedStepperButton: Boolean(firstBtn),
      clickErr,
      overlayErrors,
      dolErrorsLog,
      hasStepperCache,
      hasIllegalInvocation,
    };
  });
  await waitTwoRafs(page);
  const net = snapshotCollectorErrors(collectors);
  const ok = Boolean(
    !openRes.evalErr
    && !inspectOpen.clickErr
    && inspectOpen.stepperCount > 0
    && inspectOpen.clickedStepperButton
    && inspectOpen.hasStepperCache
    && !inspectOpen.hasIllegalInvocation
    && inspectOpen.overlayErrors.length === 0
    && inspectOpen.dolErrorsLog.length === 0
    && net.pageErrors.length === 0
    && net.blockingConsoleErrors.length === 0,
  );
  return {
    ok,
    evalErr: openRes.evalErr,
    ...inspectOpen,
    ...net,
  };
}

async function runUiClickThroughSuite(sessionState, browser, readyUrl, blockedRequests) {
  let session = await restoreCleanBedroom(sessionState, browser, readyUrl, blockedRequests, false);
  const selectedCases = await session.page.evaluate(() => {
    const events = window.setup.CEStoryCatalog.EVENTS || [];
    const pick = (label, pred) => {
      const found = events.find(pred);
      return found ? { label, eventId: found.eventId, triggerKind: found.trigger?.kind, defaultMode: found.defaultMode } : null;
    };
    return [
      pick("ui-passage", e => e.eventId === "dol-0.5.13.8:chastity:passage:gwylan-chastity-removal-gold-3")
        || pick("ui-passage", e => e.trigger?.kind === "passage" && e.playabilityTier === "L2"),
      pick("ui-pool-pin-passage", e => e.groupId === "occupation:fishing" && e.trigger?.kind === "pool-pin" && e.playabilityTier === "L2"),
      pick("ui-pool-pin-widget", e => e.trigger?.kind === "pool-pin" && (e.trigger?.pool === "eventsstreet" || e.trigger?.poolWidget === "eventsstreet")),
      pick("ui-widget", e => e.trigger?.kind === "widget" && e.playabilityTier === "L2"),
      pick("ui-chain", e => e.eventId === "dol-0.5.10.12:dance-studio:dancing-lesson")
        || pick("ui-chain", e => e.trigger?.kind === "chain"),
    ].filter(Boolean);
  });

  const cases = [];
  for (const item of selectedCases) {
    session = await restoreCleanBedroom(session, browser, readyUrl, blockedRequests, false);
    session.runsOnPage += 1;
    resetCollectors(session.collectors);

    await session.page.evaluate(() => {
      if (Array.isArray(window.Errors?.log)) window.Errors.log.length = 0;
      const state = window.SugarCube?.State || window.State;
      if (state?.variables) delete state.variables.endeventerror;
      window.CEiconClicked();
    });
    await session.page.waitForSelector('#cheat_extended_options button[data-tab-id="storyEvents"]', { timeout: 10000 });
    await session.page.waitForFunction(
      () => Boolean(document.querySelector("#cheat_extended_options button.CEtabSelected")),
      null,
      { timeout: 10000 },
    );
    await session.page.click('#cheat_extended_options button[data-tab-id="storyEvents"]');
    await session.page.waitForSelector(".CE-story-events .CE-story-search", { timeout: 10000 });

    const searchInput = session.page.locator(".CE-story-events .CE-story-search");
    await searchInput.fill(item.eventId);
    await searchInput.dispatchEvent("change");

    const launchBtnSelector = `.CE-story-event[data-event-id="${item.eventId}"] .CE-story-launch`;
    await session.page.waitForSelector(launchBtnSelector, { timeout: 10000 });

    const preClickState = await session.page.evaluate(selector => {
      const btn = document.querySelector(selector);
      const card = btn?.closest(".CE-story-event");
      const diagNodes = card ? Array.from(card.querySelectorAll(".CE-story-diagnostics li")) : [];
      return {
        disabled: Boolean(btn?.disabled),
        diagnosticsText: diagNodes.map(n => n.textContent.trim()).filter(Boolean),
      };
    }, launchBtnSelector);

    let uiLaunchErrors = [];
    let uiEvalError = null;
    if (!preClickState.disabled) {
      try {
        await session.page.click(launchBtnSelector);
        await waitForEngineIdle(session.page, 5000);
      } catch (err) {
        uiEvalError = err?.stack || err?.message || String(err);
      }
      if (item.triggerKind === "chain") {
        try {
          await session.page.waitForFunction(
            () => {
              const eng = window.SugarCube?.Engine || window.Engine;
              const rt = window.setup?.CEStoryRuntime;
              return (typeof eng?.isIdle !== "function" || eng.isIdle())
                && (typeof rt?.getPending !== "function" || rt.getPending() == null);
            },
            null,
            { polling: "raf", timeout: 5000 },
          );
        } catch {
          // Evaluated below via pendingRuntimeAfter.
        }
      }
      await waitTwoRafs(session.page);
      uiLaunchErrors = await session.page.evaluate(eventId => {
        const cardErrs = Array.from(
          document.querySelectorAll(`.CE-story-event[data-event-id="${eventId}"] .CE-story-launch-error`),
        ).map(el => el.textContent.trim()).filter(Boolean);
        const bannerErrs = Array.from(
          document.querySelectorAll(".CE-story-launch-status"),
        ).map(el => el.textContent.trim()).filter(Boolean);
        return [...cardErrs, ...bannerErrs];
      }, item.eventId);
    }

    const collectorsSnap = snapshotCollectorErrors(session.collectors);
    const domProbe = await readDomRuntimeProbe(session.page);

    let exitProbe = {
      exitOk: null,
      sandboxActiveAfterExit: null,
      restoredPassage: null,
      exitDomErrors: [],
      exitDolErrorsLog: [],
      exitPageErrors: [],
      exitBlockingConsoleErrors: [],
    };
    if (item.defaultMode === "sandbox" && domProbe.sandboxActive) {
      resetCollectors(session.collectors);
      let exitRes;
      try {
        exitRes = await session.page.evaluate(() => {
          const res = window.setup.CEStorySandbox.exit();
          return { ok: Boolean(res?.ok) };
        });
        await waitForEngineIdle(session.page, 5000);
      } catch {
        exitRes = exitRes || { ok: false };
      }
      await waitTwoRafs(session.page);
      const afterExit = await readDomRuntimeProbe(session.page);
      const exitNet = snapshotCollectorErrors(session.collectors);
      exitProbe = {
        exitOk: exitRes.ok,
        sandboxActiveAfterExit: afterExit.sandboxActive,
        restoredPassage: afterExit.currentPassage,
        exitDomErrors: afterExit.domErrors,
        exitDolErrorsLog: afterExit.dolErrorsLog,
        exitPageErrors: exitNet.pageErrors,
        exitBlockingConsoleErrors: exitNet.blockingConsoleErrors,
      };
    }

    const probe = {
      label: item.label,
      eventId: item.eventId,
      mode: item.defaultMode,
      triggerKind: item.triggerKind,
      launchOk: !preClickState.disabled && !uiEvalError && uiLaunchErrors.length === 0,
      launchReason: uiEvalError ? "eval-throw" : null,
      launchError: uiEvalError,
      uiButtonDisabled: preClickState.disabled,
      uiDiagnostics: preClickState.diagnosticsText,
      uiLaunchErrors,
      requireOverlayClosed: true,
      overlayVisibleAfter: domProbe.overlayVisible,
      sandboxActiveDuring: domProbe.sandboxActive,
      currentPassage: domProbe.currentPassage,
      domErrors: domProbe.domErrors,
      dolErrorsLog: domProbe.dolErrorsLog,
      endEventError: domProbe.endEventError,
      hasRawErrorText: domProbe.hasRawErrorText,
      rawErrorTextMatch: domProbe.rawErrorTextMatch,
      passageEmpty: domProbe.passageEmpty,
      linkCount: domProbe.linkCount,
      pendingRuntimeAfter: domProbe.pendingRuntime,
      passageSnippet: domProbe.passageSnippet,
      ...collectorsSnap,
      ...exitProbe,
    };
    const verdict = evaluateTeleportProbe(probe, { mode: item.defaultMode });
    cases.push({ ok: verdict.ok, reasons: verdict.reasons, ...probe });

    session = await restoreCleanBedroom(
      session,
      browser,
      readyUrl,
      blockedRequests,
      Boolean(uiEvalError) || collectorsSnap.pageErrors.length > 0,
    );
  }

  // Dedicated vanilla <<cheats>> <<numberStepper>> round-trip test:
  // open <<cheats>> -> launch Pregnancy Birth Prison in Sandbox & play through -> exit Sandbox
  // -> re-open <<cheats>> -> trigger fail-closed Live rollback -> re-open <<cheats>>.
  session = await restoreCleanBedroom(session, browser, readyUrl, blockedRequests, false);
  session.runsOnPage += 1;
  const cheatsCase = await (async () => {
    const initialCheats = await probeCheatsOverlayStepper(session.page, session.collectors);
    const { birthRecipe, rollbackRecipe } = await session.page.evaluate(() => {
      const events = window.setup?.CEStoryCatalog?.EVENTS || [];
      return {
        birthRecipe: events.find(e => e.eventId === "dol-0.5.13.8:passage:pregnancy-birth-prison") || null,
        rollbackRecipe: events.find(e => e.sourceCommentedOut === true) || null,
      };
    });

    resetCollectors(session.collectors);
    const launchBirth = birthRecipe
      ? await session.page.evaluate(recipeObj => {
          try {
            const res = window.setup.CEStoryRecipeRunner.launch(recipeObj, { mode: "sandbox" });
            return { ok: Boolean(res?.ok), reason: res?.reason || null };
          } catch (err) {
            return { ok: false, error: err?.stack || err?.message || String(err) };
          }
        }, birthRecipe)
      : { ok: false, reason: "missing-birth-recipe" };
    await waitForEngineIdle(session.page, 5000);
    await waitTwoRafs(session.page);
    const birthStep0Dom = await readDomRuntimeProbe(session.page);
    const birthWalk = launchBirth.ok && !birthStep0Dom.domErrors.length && !birthStep0Dom.hasRawErrorText && birthStep0Dom.linkCount > 0
      ? await runPlaythroughSteps(session, "sandbox", birthStep0Dom)
      : { stepsCompleted: 0, stopReason: "step0-failed", multiStepReasons: ["birth-step0-failed"], mergedErrors: { domErrors: birthStep0Dom.domErrors, dolErrorsLog: birthStep0Dom.dolErrorsLog, pageErrors: [], blockingConsoleErrors: [] } };

    resetCollectors(session.collectors);
    const sandboxExitRes = await session.page.evaluate(() => {
      try {
        const res = window.setup?.CEStorySandbox?.isActive?.() ? window.setup.CEStorySandbox.exit() : { ok: false };
        return { ok: Boolean(res?.ok), activeAfter: Boolean(window.setup?.CEStorySandbox?.isActive?.()) };
      } catch (err) {
        return { ok: false, error: err?.stack || err?.message || String(err) };
      }
    });
    await waitForEngineIdle(session.page, 5000);
    await waitTwoRafs(session.page);
    const afterSandboxCheats = await probeCheatsOverlayStepper(session.page, session.collectors);

    let afterLiveRollbackCheats = { ok: true, skipped: true };
    if (rollbackRecipe) {
      resetCollectors(session.collectors);
      await session.page.evaluate(recipeObj => {
        try {
          window.setup.CEStoryRecipeRunner.launch(recipeObj, {
            mode: "live",
            confirmRisk: () => true,
            confirmChastityEquip: () => true,
          });
        } catch {}
      }, rollbackRecipe);
      await waitForEngineIdle(session.page, 5000);
      await waitTwoRafs(session.page);
      afterLiveRollbackCheats = await probeCheatsOverlayStepper(session.page, session.collectors);
    }

    const ok = Boolean(
      initialCheats.ok
      && launchBirth.ok
      && birthWalk.multiStepReasons.length === 0
      && birthWalk.stepsCompleted >= 4
      && sandboxExitRes.ok
      && !sandboxExitRes.activeAfter
      && afterSandboxCheats.ok
      && afterLiveRollbackCheats.ok,
    );
    const reasons = [];
    if (!initialCheats.ok) reasons.push("cheats-initial-failed");
    if (!launchBirth.ok) reasons.push("cheats-birth-launch-failed");
    if (birthWalk.multiStepReasons.length > 0) reasons.push(...birthWalk.multiStepReasons);
    if (!(birthWalk.stepsCompleted >= 4)) reasons.push(`cheats-birth-steps-too-short:${birthWalk.stepsCompleted}`);
    if (!sandboxExitRes.ok || sandboxExitRes.activeAfter) reasons.push("cheats-sandbox-exit-failed");
    if (!afterSandboxCheats.ok) reasons.push("cheats-after-sandbox-failed");
    if (!afterLiveRollbackCheats.ok) reasons.push("cheats-after-live-rollback-failed");

    return {
      ok,
      reasons,
      label: "ui-cheats-stepper-roundtrip",
      eventId: birthRecipe?.eventId || "dol-0.5.13.8:passage:pregnancy-birth-prison",
      mode: "sandbox",
      triggerKind: "passage",
      launchOk: Boolean(launchBirth.ok),
      stepsCompleted: birthWalk.stepsCompleted,
      stopReason: birthWalk.stopReason,
      initialCheats,
      afterSandboxCheats,
      afterLiveRollbackCheats,
      domErrors: afterSandboxCheats.overlayErrors || [],
      dolErrorsLog: afterSandboxCheats.dolErrorsLog || [],
      pageErrors: afterSandboxCheats.pageErrors || [],
      blockingConsoleErrors: afterSandboxCheats.blockingConsoleErrors || [],
      uiButtonDisabled: false,
      overlayVisibleAfter: false,
      uiDiagnostics: [],
      uiLaunchErrors: reasons,
    };
  })();
  cases.push(cheatsCase);
  session = await restoreCleanBedroom(session, browser, readyUrl, blockedRequests, true);

  return { session, cases };
}

function collectFailingTargetNames(storyEventResults, mapTeleportResults, specialHomeResults, uiCases, recipeMap) {
  const targets = new Set();
  const add = val => {
    if (typeof val === "string" && val.trim()) targets.add(val.trim());
  };

  for (const row of storyEventResults) {
    const failedRuns = Object.values(row.runs || {}).filter(run => !run.ok);
    if (failedRuns.length === 0) continue;
    const recipe = recipeMap.get(row.eventId);
    const t = recipe?.trigger || {};
    add(t.passage);
    add(t.target);
    add(t.poolPassage);
    add(t.poolWidget);
    add(t.pool);
    add(t.poolName);
    add(t.widget);
    add(t.widgetName);
    add(t.containerPassage);
    add(t.followPassage);
    add(t.entryPassage);
    add(t.storyStart);
    add(recipe?.entryPassage);
    add(recipe?.storyStart);
    for (const run of failedRuns) {
      add(run.failedPassage);
      add(run.failedFromPassage);
      for (const st of run.stepTrail || []) {
        add(st?.passage);
      }
    }
  }
  for (const row of mapTeleportResults) {
    if (!row.ok) add(row.dest);
  }
  for (const row of specialHomeResults) {
    if (!row.ok) add(row.expectedDest);
  }
  for (const row of uiCases) {
    if (row.ok) continue;
    const recipe = recipeMap.get(row.eventId);
    const t = recipe?.trigger || {};
    add(t.passage);
    add(t.poolPassage);
    add(t.poolWidget);
    add(t.pool);
    add(t.widget);
    add(t.containerPassage);
    add(t.entryPassage);
    add(t.storyStart);
  }
  return [...targets].sort();
}

async function dumpFailingSources(page, targetNames) {
  if (!targetNames.length) return {};
  const rawLookup = await page.evaluate(names => {
    const story = window.SugarCube?.Story || window.Story;
    const widgetPassages = typeof story?.lookupWith === "function"
      ? story.lookupWith(p => Array.isArray(p?.tags) && p.tags.includes("widget"))
          .map(p => ({ title: p.title || p.name || "", text: String(p.text || "") }))
      : [];
    const passages = {};
    for (const name of names) {
      if (typeof story?.has === "function" && story.has(name)) {
        passages[name] = String(story.get(name)?.text || "");
      }
    }
    return { passages, widgetPassages };
  }, targetNames);

  const out = {};
  for (const name of targetNames) {
    if (Object.prototype.hasOwnProperty.call(rawLookup.passages, name)) {
      out[name] = {
        kind: "passage",
        passageTitle: name,
        source: rawLookup.passages[name],
      };
      continue;
    }
    let foundWidget = null;
    for (const wp of rawLookup.widgetPassages) {
      const block = extractWidgetBlockFromPassageText(wp.text, name);
      if (block) {
        foundWidget = { kind: "widget", passageTitle: wp.title, source: block };
        break;
      }
    }
    out[name] = foundWidget || { kind: "missing", passageTitle: null, source: null };
  }
  return out;
}

function formatShardMarkdown(report) {
  const c = report.counts;
  const lines = [
    `## Story Teleport Exhaustive E2E — Shard ${report.shardIndex}/${report.shardCount}`,
    "",
    `- **Passed**: ${report.passed ? "PASSED" : "FAILED"} (totalFailures=${c.totalFailures}, blockedOutbound=${report.blockedRequests.length})`,
    `- **Sandbox (all shard events)**: ${c.sandboxPassed}/${c.sandboxTotal} passed (${c.sandboxFailed} failed)`,
    `- **Live (all live-eligible shard events)**: ${c.livePassed}/${c.liveTotal} passed (${c.liveFailed} failed)`,
    `- **Total Playthrough Steps**: ${c.totalStepsExecuted ?? 0}`,
  ];
  if (report.mapTeleport.included) {
    lines.push(
      `- **Full Map Teleport**: ${c.mapTeleportPassed}/${c.mapTeleportTotal} passed (${c.mapTeleportFailed} failed)`,
      `- **Special Homes**: ${c.specialHomesPassed}/${c.specialHomesTotal} passed (${c.specialHomesFailed} failed)`,
    );
  }
  if (report.uiLaunch.included) {
    lines.push(`- **UI Click-Through**: ${c.uiLaunchPassed}/${c.uiLaunchTotal} passed (${c.uiLaunchFailed} failed)`);
  }
  return lines.join("\n") + "\n";
}

async function run() {
  const args = parseArgs(process.argv.slice(2));
  const outputDir = path.resolve(args.outputDir);
  fs.mkdirSync(outputDir, { recursive: true });

  const nodePathDirs = (process.env.NODE_PATH || "")
    .split(path.delimiter)
    .filter(Boolean);
  const { chromium } = require(
    require.resolve("playwright", { paths: [process.cwd(), ...nodePathDirs] }),
  );

  const { ready, stop } = await startHarnessServer({
    hostHtml: args.hostHtml,
    maplebirchZip: args.maplebirchZip,
    ceRoot: args.ceRoot,
  });

  const blockedRequests = [];
  let browser;
  let report;
  let failingSources = {};

  try {
    browser = await chromium.launch({ headless: true });
    let session = await bootFreshSession(browser, ready.url, blockedRequests);

    const allEvents = await session.page.evaluate(() => {
      return window.setup.CEStoryCatalog.EVENTS || [];
    });
    const shardEvents = selectShardItems(allEvents, args.shardIndex, args.shardCount);
    const recipeMap = new Map(shardEvents.map(ev => [ev.eventId, ev]));

    const storyEventResults = [];
    for (let idx = 0; idx < shardEvents.length; idx += 1) {
      const recipe = shardEvents[idx];
      const entryRecord = {
        eventId: recipe.eventId,
        playabilityTier: recipe.playabilityTier,
        triggerKind: recipe.trigger?.kind || "unknown",
        interactionForm: recipe.interactionForm,
        groupId: recipe.groupId,
        defaultMode: recipe.defaultMode,
        riskLevel: recipe.riskLevel,
        poolContainer: poolContainerLabel(recipe),
        pinId: poolPinIdLabel(recipe),
        runs: {},
      };

      const sbRun = await runSingleStoryEvent(
        session, browser, ready.url, blockedRequests, recipe, "sandbox",
      );
      session = sbRun.session;
      entryRecord.runs.sandbox = sbRun.result;

      if (isLiveEligibleRecipe(recipe)) {
        const liveRun = await runSingleStoryEvent(
          session, browser, ready.url, blockedRequests, recipe, "live",
        );
        session = liveRun.session;
        entryRecord.runs.live = liveRun.result;
      }

      storyEventResults.push(entryRecord);
    }

    let mapTeleportOut = { included: args.includeMapTeleport, destinations: [], specialHomes: [] };
    if (args.includeMapTeleport) {
      const mt = await runFullMapTeleportSuite(session, browser, ready.url, blockedRequests);
      session = mt.session;
      mapTeleportOut = {
        included: true,
        destinations: mt.destinations,
        specialHomes: mt.specialHomes,
      };
    }

    let uiLaunchOut = { included: args.includeUiLaunch, cases: [] };
    if (args.includeUiLaunch) {
      const ui = await runUiClickThroughSuite(session, browser, ready.url, blockedRequests);
      session = ui.session;
      uiLaunchOut = {
        included: true,
        cases: ui.cases,
      };
    }

    const failingTargets = collectFailingTargetNames(
      storyEventResults,
      mapTeleportOut.destinations,
      mapTeleportOut.specialHomes,
      uiLaunchOut.cases,
      recipeMap,
    );
    failingSources = await dumpFailingSources(session.page, failingTargets);

    const sandboxRuns = storyEventResults.map(r => r.runs.sandbox);
    const liveRuns = storyEventResults.map(r => r.runs.live).filter(Boolean);
    const sandboxPassed = sandboxRuns.filter(r => r.ok).length;
    const livePassed = liveRuns.filter(r => r.ok).length;
    const mapTeleportPassed = mapTeleportOut.destinations.filter(r => r.ok).length;
    const specialHomesPassed = mapTeleportOut.specialHomes.filter(r => r.ok).length;
    const uiLaunchPassed = uiLaunchOut.cases.filter(r => r.ok).length;
    const totalStepsExecuted = [...sandboxRuns, ...liveRuns].reduce(
      (acc, r) => acc + (Number.isFinite(r.stepsCompleted) ? r.stepsCompleted : 0),
      0,
    );

    const counts = {
      sandboxTotal: sandboxRuns.length,
      sandboxPassed,
      sandboxFailed: sandboxRuns.length - sandboxPassed,
      liveTotal: liveRuns.length,
      livePassed,
      liveFailed: liveRuns.length - livePassed,
      totalStepsExecuted,
      mapTeleportTotal: mapTeleportOut.destinations.length,
      mapTeleportPassed,
      mapTeleportFailed: mapTeleportOut.destinations.length - mapTeleportPassed,
      specialHomesTotal: mapTeleportOut.specialHomes.length,
      specialHomesPassed,
      specialHomesFailed: mapTeleportOut.specialHomes.length - specialHomesPassed,
      uiLaunchTotal: uiLaunchOut.cases.length,
      uiLaunchPassed,
      uiLaunchFailed: uiLaunchOut.cases.length - uiLaunchPassed,
    };
    counts.totalFailures =
      counts.sandboxFailed
      + counts.liveFailed
      + counts.mapTeleportFailed
      + counts.specialHomesFailed
      + counts.uiLaunchFailed;

    report = {
      schemaVersion: 1,
      shardIndex: args.shardIndex,
      shardCount: args.shardCount,
      catalogTotal: allEvents.length,
      shardEventsCount: shardEvents.length,
      boot: session.bootResult,
      storyEvents: storyEventResults,
      mapTeleport: mapTeleportOut,
      uiLaunch: uiLaunchOut,
      blockedRequests,
      counts,
      passed: counts.totalFailures === 0 && blockedRequests.length === 0,
    };

    try {
      await session.context.close();
    } catch {
      // Ignore close error on cleanup.
    }
  } finally {
    if (browser) await browser.close();
    await stop();
  }

  const reportPath = path.join(outputDir, `story-e2e-shard-${args.shardIndex}.json`);
  const sourcesPath = path.join(outputDir, `failing-sources-shard-${args.shardIndex}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n", "utf8");
  fs.writeFileSync(sourcesPath, JSON.stringify(failingSources, null, 2) + "\n", "utf8");

  const summaryMd = formatShardMarkdown(report);
  process.stdout.write(summaryMd);
  if (args.summaryFile) {
    fs.appendFileSync(args.summaryFile, summaryMd, "utf8");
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
