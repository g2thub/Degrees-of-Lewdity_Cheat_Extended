#!/usr/bin/env node
/** Sharded real-browser E2E verifier covering all 778 DoL 0.5.13.8 Deep Gameplay Yanling Presets (D01..D12B). */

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
import { RAW_ERROR_TEXT_RE, selectShardItems } from "./e2e_story_teleport_all.mjs";

const require = createRequire(import.meta.url);

export const REBOOT_EVERY_RUNS = 80;
export const DEFAULT_DEEP_STEPS = 3;
export const NON_NAV_LINK_TEXT_RE = /^(?:random name|save|load|settings|options|restart)$/i;
export const CANONICAL_DOMAIN_IDS = Object.freeze([
  "D01",
  "D02",
  "D03",
  "D04",
  "D05",
  "D06",
  "D07",
  "D08",
  "D09",
  "D10",
  "D11",
  "D12A",
  "D12B",
]);

const CANONICAL_DOMAIN_SET = new Set(CANONICAL_DOMAIN_IDS);

export { RAW_ERROR_TEXT_RE, selectShardItems };

function parseBoolFlag(rawValue, defaultValue) {
  if (rawValue === undefined) return defaultValue;
  const normalized = String(rawValue).trim().toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "yes") return true;
  if (normalized === "false" || normalized === "0" || normalized === "no") return false;
  throw new Error(`Invalid boolean flag value: ${rawValue}`);
}

export function parseDomainFilter(rawDomain) {
  if (rawDomain === undefined || rawDomain === null || String(rawDomain).trim() === "") {
    return null;
  }
  const tokens = String(rawDomain)
    .split(",")
    .map(tok => tok.trim().toUpperCase())
    .filter(Boolean);
  if (tokens.length === 0) return null;
  const expanded = [];
  for (const tok of tokens) {
    if (tok === "D12") {
      expanded.push("D12A", "D12B");
      continue;
    }
    if (!CANONICAL_DOMAIN_SET.has(tok)) {
      throw new Error(
        `Invalid --domain "${tok}". Expected one of: ${CANONICAL_DOMAIN_IDS.join(", ")} (or D12).`,
      );
    }
    expanded.push(tok);
  }
  return Array.from(new Set(expanded));
}

export function filterPresetsByDomain(presets, domains) {
  if (!Array.isArray(presets)) {
    throw new TypeError("presets must be an array");
  }
  if (!Array.isArray(domains) || domains.length === 0) {
    return [...presets];
  }
  const allow = new Set(domains.map(d => String(d || "").trim().toUpperCase()));
  return presets.filter(p => allow.has(String(p?.domainId || "").trim().toUpperCase()));
}

export function parseArgs(argv) {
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
  const domains = parseDomainFilter(args.domain);
  const deepSteps = args["deep-steps"] !== undefined
    ? Number.parseInt(args["deep-steps"], 10)
    : DEFAULT_DEEP_STEPS;
  if (!Number.isInteger(deepSteps) || deepSteps < 1) {
    throw new Error(`Invalid --deep-steps: ${args["deep-steps"]} (expected integer >= 1)`);
  }
  return {
    hostHtml: args["host-html"],
    maplebirchZip: args["maplebirch-zip"],
    ceRoot: args["ce-root"],
    outputDir: args["output-dir"],
    summaryFile: args["summary-file"] || null,
    shardIndex,
    shardCount,
    domains,
    includeStarters: parseBoolFlag(args["include-starters"], false),
    deepSteps,
  };
}

function deepCandidateClickKey(candidate = {}) {
  const tag = String(candidate.tag || "").toUpperCase();
  const text = String(candidate.text || "").trim();
  const dataPassage = String(candidate.dataPassage || "").trim();
  if (!text && !dataPassage) {
    return `${tag}|#${candidate.index ?? ""}`;
  }
  return `${tag}|${text}|${dataPassage}`;
}

export function isUsableDeepLinkCandidate(candidate) {
  if (!candidate || typeof candidate !== "object") return false;
  if (candidate.disabled || candidate.hidden || candidate.isNoNumberify) return false;
  const text = String(candidate.text || "").trim();
  const dataPassage = String(candidate.dataPassage || "").trim();
  if (NON_NAV_LINK_TEXT_RE.test(text)) return false;
  if (!text && !dataPassage && !candidate.inNextContainer) return false;
  return true;
}

export function pickNextDeepStepLink(candidates = [], context = {}) {
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const currentPassage = typeof context.currentPassage === "string" ? context.currentPassage : "";
  const visitedPassages = context.visitedPassages instanceof Set
    ? context.visitedPassages
    : new Set(Array.isArray(context.visitedPassages) ? context.visitedPassages : []);
  const clickedKeys = context.clickedKeys instanceof Set
    ? context.clickedKeys
    : new Set(Array.isArray(context.clickedKeys) ? context.clickedKeys : []);

  const usable = candidates.filter(isUsableDeepLinkCandidate);
  if (usable.length === 0) return null;

  const notClicked = c => !clickedKeys.has(deepCandidateClickKey(c));
  const isDiffPassage = c => typeof c.dataPassage === "string" && c.dataPassage.trim() !== "" && c.dataPassage.trim() !== currentPassage;

  // 1. Prefer unvisited links whose data-passage differs from currentPassage
  const unvisitedDiff = usable.filter(c => isDiffPassage(c) && !visitedPassages.has(c.dataPassage.trim()));
  if (unvisitedDiff.length > 0) {
    return unvisitedDiff.find(notClicked) || unvisitedDiff[0];
  }

  // 2. Otherwise any link whose data-passage differs from currentPassage
  const anyDiff = usable.filter(isDiffPassage);
  if (anyDiff.length > 0) {
    return anyDiff.find(notClicked) || anyDiff[0];
  }

  // 3. Fall back to first usable interactive link (preferring unclicked links first)
  return usable.find(notClicked) || usable[0];
}

export function formatPresetProgressLine({
  shardIndex = 0,
  completed = 0,
  total = 0,
  passed = 0,
  failed = 0,
  deepStepsCompleted = 0,
  postMutationChecksPassed = 0,
} = {}) {
  return `[shard ${shardIndex}] ${completed}/${total} (pass=${passed}, fail=${failed}, deepSteps=${deepStepsCompleted}, postMutationOk=${postMutationChecksPassed})`;
}

export function formatPresetFailureLog(shardIndex, result = {}) {
  const domErrors = [
    ...(Array.isArray(result.domErrors) ? result.domErrors : []),
    ...(Array.isArray(result.postMutationDomErrors) ? result.postMutationDomErrors : []),
  ];
  const dolErrorsLog = [
    ...(Array.isArray(result.dolErrorsLog) ? result.dolErrorsLog : []),
    ...(Array.isArray(result.postMutationDolErrorsLog) ? result.postMutationDolErrorsLog : []),
  ];
  const deepStepErrors = Array.isArray(result.deepStepErrors) ? result.deepStepErrors : [];
  const execError = result.execError
    || result.readError
    || result.evalReason
    || result.stepsExecError
    || result.watcherRenderError
    || result.postMutationReExecError
    || null;
  const passage = result.currentPassage || result.postMutationPassage || null;
  const reasons = Array.isArray(result.reasons) ? result.reasons : [];
  return `[shard ${shardIndex}] FAIL ${result.presetId || "unknown"} (${result.domainId || "UNKNOWN"} ${result.kind || "unknown"}/${result.executionKind || "instant"}): reasons=${JSON.stringify(reasons)} passage=${JSON.stringify(passage)} execError=${JSON.stringify(execError)} domErrors=${JSON.stringify(domErrors)} dolErrorsLog=${JSON.stringify(dolErrorsLog)} deepStepErrors=${JSON.stringify(deepStepErrors)}`;
}

function evaluatePostMutationProbe(probe, reasons) {
  if (probe.postMutationPassageOk !== true) {
    reasons.push(`post-mutation-passage-failed:${probe.postMutationPassage || "none"}`);
  }
  if (Array.isArray(probe.postMutationDomErrors) && probe.postMutationDomErrors.length > 0) {
    reasons.push("post-mutation-dom-error");
  }
  if (Array.isArray(probe.postMutationDolErrorsLog) && probe.postMutationDolErrorsLog.length > 0) {
    reasons.push("post-mutation-dol-errors-log");
  }
  if (probe.postMutationEndEventError) {
    reasons.push("post-mutation-endeventerror");
  }
  if (probe.postMutationHasRawErrorText) {
    reasons.push("post-mutation-raw-error-text");
  }
  if (Array.isArray(probe.postMutationPageErrors) && probe.postMutationPageErrors.length > 0) {
    reasons.push("post-mutation-pageerror");
  }
  if (Array.isArray(probe.postMutationBlockingConsoleErrors) && probe.postMutationBlockingConsoleErrors.length > 0) {
    reasons.push("post-mutation-blocking-console-error");
  }
  if (Array.isArray(probe.postMutationHttpErrors) && probe.postMutationHttpErrors.length > 0) {
    reasons.push("post-mutation-http-error");
  }
  if (Array.isArray(probe.postMutationRequestFailures) && probe.postMutationRequestFailures.length > 0) {
    reasons.push("post-mutation-request-failed");
  }
}

function isPostMutationProbePassed(row) {
  if (!row || row.postMutationPassageOk !== true) return false;
  if (Array.isArray(row.postMutationDomErrors) && row.postMutationDomErrors.length > 0) return false;
  if (Array.isArray(row.postMutationDolErrorsLog) && row.postMutationDolErrorsLog.length > 0) return false;
  if (row.postMutationEndEventError) return false;
  if (row.postMutationHasRawErrorText) return false;
  if (Array.isArray(row.postMutationPageErrors) && row.postMutationPageErrors.length > 0) return false;
  if (Array.isArray(row.postMutationBlockingConsoleErrors) && row.postMutationBlockingConsoleErrors.length > 0) return false;
  if (Array.isArray(row.postMutationHttpErrors) && row.postMutationHttpErrors.length > 0) return false;
  if (Array.isArray(row.postMutationRequestFailures) && row.postMutationRequestFailures.length > 0) return false;
  return true;
}

/**
 * Strictly evaluate a single Yanling preset browser probe result across all 4 preset shapes:
 * - action (instant + undo + post-mutation passage & time-tick survival)
 * - action (scene-jump + deep multi-step interactive playthrough + sandbox exit)
 * - watcher (readMetric + real DOM render via CEYanlingUI.renderSidebar + 0 injected <img>)
 * - guard (sandbox auto-pause + steps exec/undo + post-mutation passage & time-tick survival)
 */
export function evaluatePresetProbeResult(probe = {}) {
  const reasons = [];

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

  const kind = String(probe.kind || "");
  const executionKind = String(probe.executionKind || "instant");

  if (kind === "watcher") {
    if (probe.readOk !== true) {
      reasons.push(`watcher-read-failed:${probe.readError || "unknown"}`);
    }
    if (typeof probe.display !== "string" || probe.display.trim().length === 0) {
      reasons.push("watcher-empty-display");
    }
    if (probe.watcherRenderOk !== true) {
      reasons.push(`watcher-render-failed:${probe.watcherRenderError || "unknown"}`);
    }
    if (typeof probe.watcherRenderedValue !== "string" || probe.watcherRenderedValue.trim().length === 0) {
      reasons.push("watcher-rendered-empty");
    }
    if (Number(probe.watcherInjectedImgCount || 0) > 0) {
      reasons.push("watcher-injected-img");
    }
  } else if (kind === "guard") {
    if (probe.canRegister !== true) {
      reasons.push("guard-cannot-register");
    }
    if (probe.evalOk !== true) {
      reasons.push(`guard-eval-failed:${probe.evalReason || "unknown"}`);
    }
    if (probe.sandboxAutoPaused !== true) {
      reasons.push("guard-sandbox-not-auto-paused");
    }
    if (Number(probe.sandboxFiredCount || 0) > 0) {
      reasons.push("guard-fired-inside-sandbox");
    }
    if (probe.stepsExecOk !== undefined && probe.stepsExecOk !== null && probe.stepsExecOk !== true) {
      reasons.push(`guard-steps-exec-failed:${probe.stepsExecError || "unknown"}`);
    }
    if (probe.stepsUndoOk !== undefined && probe.stepsUndoOk !== null && probe.stepsUndoOk !== true) {
      reasons.push("guard-steps-undo-failed");
    }
    evaluatePostMutationProbe(probe, reasons);
  } else if (kind === "action" && executionKind === "instant") {
    if (probe.execOk !== true) {
      reasons.push(`instant-exec-failed:${probe.execError || "unknown"}`);
    }
    if (!(Number(probe.changesCount || 0) > 0)) {
      reasons.push("instant-no-change-summary");
    }
    if (probe.isOverlayAction) {
      if (probe.overlayOpened !== true) {
        reasons.push("instant-overlay-did-not-open");
      }
      if (probe.overlayClosedAfter === false) {
        reasons.push("instant-overlay-did-not-close");
      }
    } else {
      if (probe.undoable !== true) {
        reasons.push("instant-not-undoable");
      }
      if (probe.undoOk !== true) {
        reasons.push(`instant-undo-failed:${probe.undoError || "unknown"}`);
      }
    }
    evaluatePostMutationProbe(probe, reasons);
  } else if (kind === "action" && executionKind === "scene-jump") {
    if (probe.execOk !== true) {
      reasons.push(`scene-jump-exec-failed:${probe.execError || "unknown"}`);
    }
    if (probe.passageEmpty === true) {
      reasons.push("empty-passage");
    }
    if (probe.targetReached !== true) {
      reasons.push(`scene-jump-target-not-reached:${probe.currentPassage || "none"}`);
    }
    if (probe.pendingRuntimeAfter === true) {
      reasons.push("pending-runtime-not-settled");
    }
    if (!(Number(probe.initialLinkCount || 0) >= 1)) {
      reasons.push("scene-jump-zero-initial-links");
    }
    if (!(Number(probe.deepStepsCompleted || 0) >= 1)) {
      reasons.push("scene-jump-zero-deep-steps");
    }
    if (Array.isArray(probe.deepStepErrors) && probe.deepStepErrors.length > 0) {
      reasons.push("scene-jump-deep-step-error");
    }
    if (probe.sandboxActivated === true) {
      if (probe.sandboxExitOk !== true) {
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
  } else {
    reasons.push(`unknown-preset-kind:${kind}/${executionKind}`);
  }

  return {
    ok: reasons.length === 0,
    reasons,
  };
}

function classifyPresetBucket(row) {
  if (row?.kind === "watcher") return "watcher";
  if (row?.kind === "guard") return "guard";
  if (row?.kind === "action" && row?.executionKind === "scene-jump") return "actionSceneJump";
  return "actionInstant";
}

export function summarizePresetShardReport({
  shardIndex = 0,
  shardCount = 1,
  domains = null,
  totalCatalogPresets = 0,
  boot = null,
  results = [],
  blockedRequests = [],
} = {}) {
  const byKind = {
    actionInstant: { total: 0, passed: 0, failed: 0 },
    actionSceneJump: { total: 0, passed: 0, failed: 0 },
    watcher: { total: 0, passed: 0, failed: 0 },
    guard: { total: 0, passed: 0, failed: 0 },
  };
  const byDomain = {};
  const failures = [];
  let passedCount = 0;
  let deepStepsCompleted = 0;
  let postMutationChecksTotal = 0;
  let postMutationChecksPassed = 0;

  for (const row of results) {
    const bucket = classifyPresetBucket(row);
    byKind[bucket].total += 1;
    const domId = String(row?.domainId || "UNKNOWN");
    if (!byDomain[domId]) {
      byDomain[domId] = { total: 0, passed: 0, failed: 0 };
    }
    byDomain[domId].total += 1;

    deepStepsCompleted += Number(row?.deepStepsCompleted || 0);
    if (bucket === "actionInstant" || bucket === "guard" || row?.postMutationPassageOk !== undefined) {
      postMutationChecksTotal += 1;
      if (isPostMutationProbePassed(row)) {
        postMutationChecksPassed += 1;
      }
    }

    if (row?.ok === true) {
      passedCount += 1;
      byKind[bucket].passed += 1;
      byDomain[domId].passed += 1;
    } else {
      byKind[bucket].failed += 1;
      byDomain[domId].failed += 1;
      failures.push({
        presetId: row?.presetId || "unknown",
        domainId: domId,
        kind: row?.kind || "unknown",
        executionKind: row?.executionKind || "instant",
        reasons: Array.isArray(row?.reasons) ? row.reasons : ["unknown-failure"],
        execError: row?.execError
          || row?.readError
          || row?.evalReason
          || row?.stepsExecError
          || row?.watcherRenderError
          || row?.postMutationReExecError
          || null,
        currentPassage: row?.currentPassage || row?.postMutationPassage || null,
        domErrors: row?.domErrors || [],
        dolErrorsLog: row?.dolErrorsLog || [],
        pageErrors: row?.pageErrors || [],
        postMutationPassage: row?.postMutationPassage || null,
        postMutationDomErrors: row?.postMutationDomErrors || [],
        postMutationDolErrorsLog: row?.postMutationDolErrorsLog || [],
        initialLinkCount: row?.initialLinkCount ?? null,
        deepStepsCompleted: row?.deepStepsCompleted ?? 0,
        visitedPassages: row?.visitedPassages || [],
        deepStepErrors: row?.deepStepErrors || [],
      });
    }
  }

  const total = results.length;
  const failed = total - passedCount;
  const counts = {
    total,
    passed: passedCount,
    failed,
    deepStepsCompleted,
    postMutationChecksPassed,
    postMutationChecksTotal,
    byKind,
    byDomain,
  };
  const passed = total > 0 && failed === 0 && blockedRequests.length === 0;

  return {
    schemaVersion: 2,
    shardIndex,
    shardCount,
    domains,
    totalCatalogPresets,
    boot,
    counts,
    failures,
    results,
    blockedRequests,
    passed,
  };
}

export function formatPresetShardMarkdown(report) {
  const c = report.counts;
  const k = c.byKind;
  const lines = [
    `## Yanling Deep Presets Full E2E — Shard ${report.shardIndex}/${report.shardCount}`,
    "",
    `- **Result**: ${report.passed ? "PASSED" : "FAILED"} (${c.passed}/${c.total} passed, ${c.failed} failed, blockedOutbound=${report.blockedRequests?.length ?? 0})`,
    `- **Catalog Total**: ${report.totalCatalogPresets ?? 0}${Array.isArray(report.domains) && report.domains.length > 0 ? ` (domain filter: ${report.domains.join(",")})` : ""}`,
    `- **Deep Interactive Steps Completed**: ${c.deepStepsCompleted ?? 0}`,
    `- **Post-Mutation Survival Checks Passed**: ${c.postMutationChecksPassed ?? 0}/${c.postMutationChecksTotal ?? 0}`,
    `- **Action (Instant + Undo + Post-Mutation)**: ${k.actionInstant.passed}/${k.actionInstant.total} passed (${k.actionInstant.failed} failed)`,
    `- **Action (Scene-Jump + Deep Playthrough)**: ${k.actionSceneJump.passed}/${k.actionSceneJump.total} passed (${k.actionSceneJump.failed} failed)`,
    `- **State Watcher (Read + DOM Render)**: ${k.watcher.passed}/${k.watcher.total} passed (${k.watcher.failed} failed)`,
    `- **Auto-Guard (Sandbox + Post-Mutation)**: ${k.guard.passed}/${k.guard.total} passed (${k.guard.failed} failed)`,
  ];
  if (Array.isArray(report.failures) && report.failures.length > 0) {
    lines.push("", "### Failures (first 30)");
    for (const f of report.failures.slice(0, 30)) {
      lines.push(
        `- \`${f.presetId}\` (${f.domainId}, ${f.kind}/${f.executionKind}): ${f.reasons.join(", ")}${f.execError ? ` — ${f.execError}` : ""}`,
      );
    }
  }
  return lines.join("\n") + "\n";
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
  await page.evaluate(
    () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

async function bootFreshSession(browser, readyUrl, blockedRequests) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => {
    try {
      window.localStorage.setItem("verifiedAge", "true");
      window.localStorage.removeItem("CE_Yanling_v1");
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
    try {
      window.setup?.CEYanlingStore?.resetAll?.();
      window.setup?.CEYanlingRuntime?.clearUndo?.();
    } catch {
      // Ignore cleanup failures before baseline capture.
    }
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
        const wardrobe = window.setup?.CEPortableWardrobe;
        if (wardrobe?.active && typeof wardrobe.close === "function") {
          try { wardrobe.close(); } catch {}
        }
        if (typeof sandbox?.isActive === "function" && sandbox.isActive()) {
          sandbox.exit({ navigate: false });
        }
        if (typeof runtime?.getPending === "function" && runtime.getPending() && typeof runtime.cancel === "function") {
          runtime.cancel("yanling-preset-e2e-reset");
        }
        if (typeof window.closeOverlay === "function") {
          try { window.closeOverlay(); } catch {}
        }
        const overlay = document.getElementById("customOverlay");
        if (overlay && !overlay.classList.contains("hidden")) {
          overlay.classList.add("hidden");
        }
        try {
          window.setup?.CEYanlingRuntime?.clearUndo?.();
        } catch {}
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
      // Fall through to full browser context reboot when restore fails.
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
        "#passages .error, #passages .error-view, #passages .error-source, #error-reporter .error-view, #customOverlay .error, #customOverlay .error-view, #customOverlay .error-source, #story-caption .error, #story-caption .error-view, #story-caption .error-source",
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

    const storyCaption = document.getElementById("story-caption");
    const sidebarOk = Boolean(
      storyCaption
        && String(storyCaption.textContent || "").trim().length > 0
        && storyCaption.querySelectorAll(".error, .error-view, .error-source").length === 0,
    );

    const EXCLUDE_ANCESTORS = "#exportWarning, #customOverlayContainer, #debugOverlay, #CE-story-sandbox-bar, .hidden, .no-numberify, #ui-bar, #ui-dialog";
    const NON_NAV_RE = /^(?:random name|save|load|settings|options|restart)$/i;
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
      const text = tag === "INPUT"
        ? String(el.value || "").trim()
        : String(el.innerText ?? el.textContent ?? "").trim();
      if (NON_NAV_RE.test(text)) continue;
      const dataPassage = String(el.getAttribute("data-passage") || "").trim();
      const inNextContainer = Boolean(el.closest("#next"));
      if (!text && !dataPassage && !inNextContainer) continue;
      seenEls.add(el);
      const index = visibleEls.length;
      visibleEls.push(el);
      candidates.push({
        index,
        tag,
        text: text.slice(0, 120),
        dataPassage,
        inNextContainer,
        isInternalLink: el.classList.contains("link-internal") || el.classList.contains("macro-link") || Boolean(dataPassage),
        isNoNumberify: Boolean(el.closest(".no-numberify")),
      });
    }
    window.__ceYanlingDeepClickables = visibleEls;

    return {
      currentPassage: state?.passage || null,
      sandboxActive: Boolean(sandbox?.isActive?.()),
      pendingRuntime: Boolean(runtime?.getPending?.()),
      domErrors,
      dolErrorsLog,
      endEventError: vars.endeventerror ?? null,
      passageText,
      sidebarOk,
      linkCount: visibleEls.length,
      candidates,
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
    passageSnippet: raw.passageText.slice(0, 280),
  };
}

/**
 * Phase 2 deep verification for instant actions and guards:
 * Re-execute mutation cleanly -> advance 15 minutes (<<pass 15>> / Time.pass) -> navigate to "Bedroom"
 * -> wait idle + 2 rAFs -> assert clean Bedroom render, usable links, clean sidebar, and 0 errors.
 */
async function runPostMutationSurvivalCheck(session, { presetId, mode = "instant" }) {
  resetCollectors(session.collectors);

  const reExecInfo = await session.page.evaluate(({ targetPresetId, execMode }) => {
    const sc = window.SugarCube || {};
    const state = sc.State || window.State;
    const engine = sc.Engine || window.Engine;
    const wikifier = sc.Wikifier || window.Wikifier;
    const macroApi = sc.Macro || window.Macro;
    if (Array.isArray(window.Errors?.log)) window.Errors.log.length = 0;
    if (state?.variables) delete state.variables.endeventerror;

    const presetsApi = window.setup?.CEYanlingPresets;
    const runtime = window.setup?.CEYanlingRuntime;
    const store = window.setup?.CEYanlingStore;
    const presetObj = presetsApi?.getById?.(targetPresetId);
    if (!presetObj) {
      return { reExecOk: false, reExecError: "preset-not-found", passFragmentErrors: [] };
    }

    const passFragmentErrors = [];
    try {
      let res;
      if (execMode === "guard") {
        const stepAction = {
          id: `${presetObj.id}__guard_post_mutation_probe`,
          name: presetObj.title,
          kind: "action",
          steps: presetObj.steps,
        };
        res = runtime.executeAction(stepAction, { host: window });
      } else {
        res = presetsApi.executeOrEnablePreset(presetObj, { host: window, runtime, store });
        const isOverlayAction = Array.isArray(presetObj.steps)
          && presetObj.steps.some(s => s?.blockId === "item_open_wardrobe");
        if (isOverlayAction) {
          const wardrobe = window.setup?.CEPortableWardrobe;
          if (wardrobe?.active && typeof wardrobe.close === "function") {
            try { wardrobe.close(); } catch {}
          } else if (typeof window.closeOverlay === "function") {
            try { window.closeOverlay(); } catch {}
          }
          const overlay = document.getElementById("customOverlay");
          if (overlay) {
            overlay.classList.add("hidden");
            overlay.parentElement?.classList?.add("hidden");
          }
        }
      }

      if (!res?.ok) {
        return { reExecOk: false, reExecError: res?.error || "re-exec-failed", passFragmentErrors };
      }

      // Advance 15 minutes via native <<pass 15>> (or guarded Time.pass fallback)
      if (typeof wikifier?.wikifyEval === "function" && (typeof macroApi?.has !== "function" || macroApi.has("pass"))) {
        const frag = wikifier.wikifyEval("<<pass 15>>");
        if (frag && typeof frag.querySelectorAll === "function") {
          for (const el of frag.querySelectorAll(".error, .error-view, .error-source")) {
            const txt = String(el.textContent || "").trim();
            if (txt) passFragmentErrors.push(txt);
          }
        }
      } else if (typeof window.Time?.pass === "function") {
        window.Time.pass(15);
      } else if (typeof window.Time?.set === "function" && Number.isFinite(Number(state?.variables?.timeStamp))) {
        window.Time.set(Number(state.variables.timeStamp) + 15 * 60);
      }

      engine.play("Bedroom");
      return { reExecOk: true, reExecError: null, passFragmentErrors };
    } catch (err) {
      return {
        reExecOk: false,
        reExecError: err?.stack || err?.message || String(err),
        passFragmentErrors,
      };
    }
  }, { targetPresetId: presetId, execMode: mode });

  await waitForEngineIdle(session.page, 5000);
  await waitTwoRafs(session.page);

  const postDom = await readDomRuntimeProbe(session.page);
  const postNet = snapshotCollectorErrors(session.collectors);
  const postMutationDomErrors = [
    ...(Array.isArray(reExecInfo.passFragmentErrors) ? reExecInfo.passFragmentErrors : []),
    ...postDom.domErrors,
  ];
  const postMutationPassageOk = Boolean(
    reExecInfo.reExecOk
      && postDom.currentPassage === "Bedroom"
      && !postDom.passageEmpty
      && postDom.linkCount >= 1
      && postDom.sidebarOk,
  );

  return {
    postMutationReExecError: reExecInfo.reExecError || null,
    postMutationPassage: postDom.currentPassage,
    postMutationPassageOk,
    postMutationLinkCount: postDom.linkCount,
    postMutationSidebarOk: postDom.sidebarOk,
    postMutationDomErrors,
    postMutationDolErrorsLog: postDom.dolErrorsLog,
    postMutationEndEventError: postDom.endEventError,
    postMutationHasRawErrorText: postDom.hasRawErrorText,
    postMutationRawErrorTextMatch: postDom.rawErrorTextMatch,
    postMutationPageErrors: postNet.pageErrors,
    postMutationBlockingConsoleErrors: postNet.blockingConsoleErrors,
    postMutationHttpErrors: postNet.httpErrors,
    postMutationRequestFailures: postNet.requestFailures,
  };
}

async function probeWatcherPreset(session, preset) {
  resetCollectors(session.collectors);
  const evalRes = await session.page.evaluate(presetId => {
    if (Array.isArray(window.Errors?.log)) window.Errors.log.length = 0;
    const presetsApi = window.setup?.CEYanlingPresets;
    const registry = window.setup?.CEYanlingRegistry;
    const store = window.setup?.CEYanlingStore;
    const ui = window.setup?.CEYanlingUI;
    const presetObj = presetsApi?.getById?.(presetId);
    if (!presetObj) {
      return {
        readOk: false,
        display: "",
        readError: "preset-not-found",
        watcherRenderOk: false,
        watcherRenderedValue: "",
        watcherInjectedImgCount: 0,
        watcherRenderError: "preset-not-found",
      };
    }

    let readOk = false;
    let missing = false;
    let display = "";
    let readError = null;
    try {
      const reading = registry.readMetric(presetObj.metric, window);
      readOk = Boolean(reading && reading.ok === true);
      missing = Boolean(reading?.missing);
      display = String(reading?.display ?? "");
      readError = reading?.error || null;
    } catch (err) {
      readOk = false;
      readError = err?.stack || err?.message || String(err);
    }

    // Also render watcher inside a real DOM container via CEYanlingUI.renderSidebar
    let watcherRenderOk = false;
    let watcherRenderedValue = "";
    let watcherInjectedImgCount = 0;
    let watcherRenderError = null;
    let renderDomErrors = [];
    let createdId = null;
    try {
      const payload = presetsApi.toYanlingPayload(presetObj, { pinned: true, enabled: true });
      const created = store.create(payload);
      if (!created?.ok || !created?.item?.id) {
        watcherRenderError = Array.isArray(created?.errors) ? created.errors.join("; ") : "watcher-pin-create-failed";
      } else {
        createdId = created.item.id;
        const probeContainer = document.createElement("div");
        const rendered = ui?.renderSidebar?.(probeContainer, window);
        const row = probeContainer.querySelector(`.CE-yanling-watcher-row[data-yanling-id="${createdId}"]`)
          || probeContainer.querySelector(".CE-yanling-watcher-row");
        const valEl = row?.querySelector(".CE-yanling-watcher-value");
        watcherRenderedValue = String(valEl?.textContent || "").trim();
        watcherInjectedImgCount = probeContainer.querySelectorAll("img").length;
        renderDomErrors = Array.from(probeContainer.querySelectorAll(".error, .error-view, .error-source"))
          .map(el => String(el.textContent || "").trim())
          .filter(Boolean);
        watcherRenderOk = Boolean(
          rendered !== false
            && watcherRenderedValue.length > 0
            && watcherInjectedImgCount === 0
            && renderDomErrors.length === 0,
        );
        if (!watcherRenderOk && !watcherRenderError) {
          watcherRenderError = renderDomErrors.length > 0
            ? renderDomErrors.join("; ")
            : (watcherInjectedImgCount > 0 ? "injected-img" : "empty-watcher-value");
        }
      }
    } catch (err) {
      watcherRenderOk = false;
      watcherRenderError = err?.stack || err?.message || String(err);
    } finally {
      if (createdId) {
        try { store.remove(createdId); } catch {}
      }
    }

    return {
      readOk,
      missing,
      display,
      readError,
      watcherRenderOk,
      watcherRenderedValue,
      watcherInjectedImgCount,
      watcherRenderError,
      renderDomErrors,
    };
  }, preset.id);

  const domProbe = await readDomRuntimeProbe(session.page);
  const net = snapshotCollectorErrors(session.collectors);
  const probe = {
    presetId: preset.id,
    domainId: preset.domainId,
    kind: "watcher",
    executionKind: "instant",
    ...evalRes,
    domErrors: [...(evalRes.renderDomErrors || []), ...domProbe.domErrors],
    dolErrorsLog: domProbe.dolErrorsLog,
    endEventError: domProbe.endEventError,
    hasRawErrorText: false,
    ...net,
  };
  const verdict = evaluatePresetProbeResult(probe);
  return { ...probe, ok: verdict.ok, reasons: verdict.reasons };
}

async function probeInstantActionPreset(session, browser, readyUrl, blockedRequests, preset) {
  session.runsOnPage += 1;
  resetCollectors(session.collectors);

  // Phase 1: Execute preset + verify changes + Undo (or overlay open/close)
  const execInfo = await session.page.evaluate(presetId => {
    if (Array.isArray(window.Errors?.log)) window.Errors.log.length = 0;
    const state = window.SugarCube?.State || window.State;
    if (state?.variables) delete state.variables.endeventerror;

    const presetsApi = window.setup.CEYanlingPresets;
    const runtime = window.setup.CEYanlingRuntime;
    const store = window.setup.CEYanlingStore;
    const presetObj = presetsApi.getById(presetId);
    if (!presetObj) {
      return { execOk: false, execError: "preset-not-found", changesCount: 0, undoable: false, undoOk: false };
    }

    const isOverlayAction = Array.isArray(presetObj.steps)
      && presetObj.steps.some(s => s?.blockId === "item_open_wardrobe");

    try {
      const res = presetsApi.executeOrEnablePreset(presetObj, { host: window, runtime, store });
      let overlayOpened = false;
      let overlayClosedAfter = true;
      let undoOk = null;
      let undoError = null;
      let restoredCount = 0;

      if (isOverlayAction) {
        const wardrobe = window.setup?.CEPortableWardrobe;
        const overlay = document.getElementById("customOverlay");
        overlayOpened = Boolean(
          wardrobe?.active
            || (overlay && !overlay.classList.contains("hidden") && overlay.getAttribute("data-overlay") === "CEportableWardrobe"),
        );
        if (wardrobe?.active && typeof wardrobe.close === "function") {
          wardrobe.close();
        } else if (typeof window.closeOverlay === "function") {
          window.closeOverlay();
        }
        overlayClosedAfter = !window.setup?.CEPortableWardrobe?.active;
      } else if (res?.ok && res?.undoable) {
        const uRes = runtime.undoLastAction(window);
        undoOk = Boolean(uRes?.ok);
        undoError = uRes?.error || null;
        restoredCount = Number(uRes?.restoredCount || 0);
      } else if (res?.ok) {
        undoOk = false;
      }

      return {
        execOk: Boolean(res?.ok),
        execError: res?.error || null,
        changesCount: Array.isArray(res?.changes) ? res.changes.length : 0,
        undoable: Boolean(res?.undoable),
        undoOk,
        undoError,
        restoredCount,
        isOverlayAction,
        overlayOpened,
        overlayClosedAfter,
      };
    } catch (err) {
      return {
        execOk: false,
        execError: err?.stack || err?.message || String(err),
        changesCount: 0,
        undoable: false,
        undoOk: false,
        isOverlayAction,
      };
    }
  }, preset.id);

  await waitTwoRafs(session.page);
  const domProbe = await readDomRuntimeProbe(session.page);
  const net = snapshotCollectorErrors(session.collectors);

  // Phase 2: Post-Mutation Real Passage & Time-Tick Survival (re-execute -> <<pass 15>> -> Bedroom)
  const postMutation = await runPostMutationSurvivalCheck(session, {
    presetId: preset.id,
    mode: "instant",
  });

  const probe = {
    presetId: preset.id,
    domainId: preset.domainId,
    kind: "action",
    executionKind: "instant",
    ...execInfo,
    domErrors: domProbe.domErrors,
    dolErrorsLog: domProbe.dolErrorsLog,
    endEventError: domProbe.endEventError,
    hasRawErrorText: domProbe.hasRawErrorText,
    ...net,
    ...postMutation,
  };
  const verdict = evaluatePresetProbeResult(probe);

  // Always restore clean Bedroom snapshot after Phase 2 mutation + time tick so next preset starts spotless
  const hasPageError = net.pageErrors.length > 0 || postMutation.postMutationPageErrors.length > 0;
  const nextSession = await restoreCleanBedroom(
    session,
    browser,
    readyUrl,
    blockedRequests,
    hasPageError || !verdict.ok,
  );

  return {
    session: nextSession,
    result: { ...probe, ok: verdict.ok, reasons: verdict.reasons },
  };
}

async function probeSceneJumpPreset(sessionState, browser, readyUrl, blockedRequests, preset, deepSteps = DEFAULT_DEEP_STEPS) {
  let session = await restoreCleanBedroom(sessionState, browser, readyUrl, blockedRequests, false);
  session.runsOnPage += 1;
  resetCollectors(session.collectors);

  const execInfo = await session.page.evaluate(presetId => {
    if (Array.isArray(window.Errors?.log)) window.Errors.log.length = 0;
    const state = window.SugarCube?.State || window.State;
    if (state?.variables) delete state.variables.endeventerror;

    const presetsApi = window.setup.CEYanlingPresets;
    const runtime = window.setup.CEYanlingRuntime;
    const store = window.setup.CEYanlingStore;
    const presetObj = presetsApi.getById(presetId);
    if (!presetObj) {
      return { execOk: false, execError: "preset-not-found" };
    }

    let expectedPassage = null;
    let expectedEventId = null;
    for (const s of presetObj.steps || []) {
      if (s?.blockId === "play_scene_passage") {
        expectedPassage = s.params?.passage || s.params?.poolPin?.passage || null;
      } else if (s?.blockId === "teleport_safe_location") {
        expectedPassage = s.params?.passage || "Bedroom";
      } else if (s?.blockId === "trigger_event_entry") {
        expectedEventId = s.params?.eventId || null;
      }
    }

    try {
      const res = presetsApi.executeOrEnablePreset(presetObj, {
        host: window,
        runtime,
        store,
        confirmed: true,
      });
      const jumpedStep = Array.isArray(res?.stepResults)
        ? res.stepResults.find(sr => sr && (sr.jumpedTo || sr.eventId))
        : null;
      return {
        execOk: Boolean(res?.ok),
        execError: res?.error || null,
        jumpedTo: jumpedStep?.jumpedTo || null,
        expectedPassage,
        expectedEventId,
      };
    } catch (err) {
      return {
        execOk: false,
        execError: err?.stack || err?.message || String(err),
        jumpedTo: null,
        expectedPassage,
        expectedEventId,
      };
    }
  }, preset.id);

  await waitForEngineIdle(session.page, 8000);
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
    // Evaluated strictly via pendingRuntimeAfter below.
  }
  await waitTwoRafs(session.page);

  const domProbe = await readDomRuntimeProbe(session.page);
  const net = snapshotCollectorErrors(session.collectors);

  let targetReached = false;
  if (execInfo.execOk) {
    if (execInfo.expectedPassage === "Bedroom") {
      targetReached = domProbe.currentPassage === "Bedroom";
    } else if (execInfo.expectedEventId) {
      targetReached = Boolean(
        domProbe.sandboxActive
          || execInfo.jumpedTo
          || (domProbe.currentPassage && domProbe.currentPassage !== "Bedroom"),
      );
    } else if (execInfo.expectedPassage) {
      targetReached = Boolean(
        domProbe.currentPassage === execInfo.expectedPassage
          || (domProbe.currentPassage && domProbe.currentPassage !== "Bedroom"),
      );
    } else {
      targetReached = Boolean(domProbe.currentPassage);
    }
  }

  // Deep Multi-Step Interactive Playthrough (up to deepSteps consecutive real clicks inside jumped scene)
  const initialLinkCount = domProbe.linkCount;
  const visitedPassages = domProbe.currentPassage ? [domProbe.currentPassage] : [];
  const visitedSet = new Set(visitedPassages);
  const clickedKeys = new Set();
  let deepStepsCompleted = 0;
  const deepStepErrors = [];
  let curDom = domProbe;
  let hadStepPageError = false;

  if (execInfo.execOk && !domProbe.passageEmpty && initialLinkCount >= 1) {
    for (let stepIdx = 1; stepIdx <= deepSteps; stepIdx += 1) {
      const chosen = pickNextDeepStepLink(curDom.candidates, {
        currentPassage: curDom.currentPassage,
        visitedPassages: visitedSet,
        clickedKeys,
      });
      if (!chosen) {
        if (stepIdx > 1 && curDom.linkCount === 0) {
          deepStepErrors.push({
            step: stepIdx,
            fromPassage: curDom.currentPassage,
            currentPassage: curDom.currentPassage,
            reasons: ["step-zero-links"],
          });
        }
        break;
      }

      clickedKeys.add(deepCandidateClickKey(chosen));
      const fromPassage = curDom.currentPassage;
      resetCollectors(session.collectors);

      let clickRes;
      try {
        clickRes = await session.page.evaluate(index => {
          const sc = window.SugarCube || {};
          const state = sc.State || window.State;
          if (Array.isArray(window.Errors?.log)) window.Errors.log.length = 0;
          if (state?.variables) delete state.variables.endeventerror;
          const els = window.__ceYanlingDeepClickables;
          const target = Array.isArray(els) ? els[index] : null;
          if (!target || !target.isConnected) {
            return { clicked: false, reason: "stale-or-missing-element" };
          }
          target.click();
          return { clicked: true, reason: null };
        }, chosen.index);
      } catch (err) {
        clickRes = { clicked: false, reason: err?.message || String(err) };
      }

      if (clickRes.clicked) {
        await waitForEngineIdle(session.page, 8000);
        await waitTwoRafs(session.page);
      }

      const stepDom = await readDomRuntimeProbe(session.page);
      const stepNet = snapshotCollectorErrors(session.collectors);
      if (stepDom.currentPassage) {
        visitedPassages.push(stepDom.currentPassage);
        visitedSet.add(stepDom.currentPassage);
      }
      if (stepNet.pageErrors.length > 0) {
        hadStepPageError = true;
      }

      const stepReasons = [];
      if (!clickRes.clicked) stepReasons.push(`step-click-failed:${clickRes.reason || "unknown"}`);
      if (stepDom.passageEmpty) stepReasons.push("step-empty-passage");
      if (stepDom.domErrors.length > 0) stepReasons.push("step-dom-error");
      if (stepDom.dolErrorsLog.length > 0) stepReasons.push("step-dol-errors-log");
      if (stepDom.endEventError) stepReasons.push("step-endeventerror");
      if (stepDom.hasRawErrorText) stepReasons.push("step-raw-error-text");
      if (stepNet.pageErrors.length > 0) stepReasons.push("step-pageerror");
      if (stepNet.blockingConsoleErrors.length > 0) stepReasons.push("step-blocking-console-error");
      if (stepNet.httpErrors.length > 0) stepReasons.push("step-http-error");
      if (stepNet.requestFailures.length > 0) stepReasons.push("step-request-failed");

      if (stepReasons.length > 0) {
        deepStepErrors.push({
          step: stepIdx,
          fromPassage,
          clickedText: chosen.text,
          clickedDataPassage: chosen.dataPassage || null,
          currentPassage: stepDom.currentPassage,
          reasons: stepReasons,
          domErrors: stepDom.domErrors,
          dolErrorsLog: stepDom.dolErrorsLog,
          endEventError: stepDom.endEventError,
          hasRawErrorText: stepDom.hasRawErrorText,
          rawErrorTextMatch: stepDom.rawErrorTextMatch,
          pageErrors: stepNet.pageErrors,
          blockingConsoleErrors: stepNet.blockingConsoleErrors,
        });
        break;
      }

      deepStepsCompleted += 1;
      curDom = stepDom;
    }
  }

  // If sandbox was activated, exit sandbox AFTER completing the multi-step playthrough
  const sandboxActivated = Boolean(domProbe.sandboxActive || curDom.sandboxActive);
  let exitProbe = {
    sandboxActivated,
    sandboxExitOk: null,
    sandboxActiveAfterExit: null,
    restoredPassage: null,
    exitDomErrors: [],
    exitDolErrorsLog: [],
    exitPageErrors: [],
    exitBlockingConsoleErrors: [],
  };

  if (sandboxActivated) {
    resetCollectors(session.collectors);
    let exitRes = { ok: false };
    try {
      exitRes = await session.page.evaluate(() => {
        if (Array.isArray(window.Errors?.log)) window.Errors.log.length = 0;
        const sandbox = window.setup?.CEStorySandbox;
        if (!sandbox?.isActive?.()) return { ok: true };
        const res = sandbox.exit();
        return { ok: Boolean(res?.ok) };
      });
      await waitForEngineIdle(session.page, 5000);
      await waitTwoRafs(session.page);
    } catch {
      exitRes = { ok: false };
    }
    const afterExitDom = await readDomRuntimeProbe(session.page);
    const exitNet = snapshotCollectorErrors(session.collectors);
    exitProbe = {
      sandboxActivated: true,
      sandboxExitOk: exitRes.ok,
      sandboxActiveAfterExit: afterExitDom.sandboxActive,
      restoredPassage: afterExitDom.currentPassage,
      exitDomErrors: afterExitDom.domErrors,
      exitDolErrorsLog: afterExitDom.dolErrorsLog,
      exitPageErrors: exitNet.pageErrors,
      exitBlockingConsoleErrors: exitNet.blockingConsoleErrors,
    };
  }

  const probe = {
    presetId: preset.id,
    domainId: preset.domainId,
    kind: "action",
    executionKind: "scene-jump",
    execOk: execInfo.execOk,
    execError: execInfo.execError,
    targetPassage: execInfo.expectedPassage || execInfo.jumpedTo || null,
    currentPassage: domProbe.currentPassage,
    targetReached,
    passageEmpty: domProbe.passageEmpty,
    pendingRuntimeAfter: domProbe.pendingRuntime,
    initialLinkCount,
    deepStepsCompleted,
    visitedPassages,
    deepStepErrors,
    domErrors: domProbe.domErrors,
    dolErrorsLog: domProbe.dolErrorsLog,
    endEventError: domProbe.endEventError,
    hasRawErrorText: domProbe.hasRawErrorText,
    rawErrorTextMatch: domProbe.rawErrorTextMatch,
    passageSnippet: domProbe.passageSnippet,
    ...net,
    ...exitProbe,
  };
  const verdict = evaluatePresetProbeResult(probe);

  session = await restoreCleanBedroom(
    session,
    browser,
    readyUrl,
    blockedRequests,
    net.pageErrors.length > 0 || hadStepPageError || !verdict.ok,
  );

  return {
    session,
    result: { ...probe, ok: verdict.ok, reasons: verdict.reasons },
  };
}

async function probeGuardPresetsBatch(sessionState, browser, readyUrl, blockedRequests, guardPresets, onResult = null) {
  if (!Array.isArray(guardPresets) || guardPresets.length === 0) {
    return { session: sessionState, results: [] };
  }

  let session = await restoreCleanBedroom(sessionState, browser, readyUrl, blockedRequests, false);
  const results = [];

  // Step 1: Enter real Scene Sandbox once to verify ALL shard guards auto-pause with 0 mutations
  resetCollectors(session.collectors);
  const sandboxGuardAudit = await session.page.evaluate(guardIds => {
    if (Array.isArray(window.Errors?.log)) window.Errors.log.length = 0;
    const runner = window.setup.CEStoryRecipeRunner;
    const sandbox = window.setup.CEStorySandbox;
    const catalog = window.setup.CEStoryCatalog.EVENTS || [];
    const presetsApi = window.setup.CEYanlingPresets;
    const runtime = window.setup.CEYanlingRuntime;

    const sbRecipe = catalog.find(
      e => e.eventId === "dol-0.5.13.8:chastity:passage:gwylan-chastity-removal-gold-3",
    ) || catalog.find(e => e.trigger?.kind === "passage" && e.playabilityTier === "L2");

    const launchRes = sbRecipe ? runner.launch(sbRecipe, { mode: "sandbox" }) : { ok: false };
    const activeDuring = Boolean(sandbox?.isActive?.());
    const perGuard = {};
    for (const gid of guardIds) {
      const presetObj = presetsApi.getById(gid);
      if (!presetObj) {
        perGuard[gid] = { sandboxAutoPaused: false, sandboxFiredCount: 0 };
        continue;
      }
      const runRes = runtime.runGuards("passage", { host: window, rules: [presetObj] });
      perGuard[gid] = {
        sandboxAutoPaused: Boolean(activeDuring && runRes?.ok && runRes?.skipped === true && runRes?.reason === "sandbox_paused"),
        sandboxFiredCount: Array.isArray(runRes?.fired) ? runRes.fired.length : 0,
      };
    }
    const exitRes = activeDuring ? sandbox.exit() : { ok: false };
    return {
      launchOk: Boolean(launchRes?.ok),
      activeDuring,
      exitOk: Boolean(exitRes?.ok),
      perGuard,
    };
  }, guardPresets.map(g => g.id));
  await waitForEngineIdle(session.page, 5000);
  await waitTwoRafs(session.page);
  const sbNet = snapshotCollectorErrors(session.collectors);

  session = await restoreCleanBedroom(session, browser, readyUrl, blockedRequests, sbNet.pageErrors.length > 0);

  // Step 2: Evaluate each guard condition, execute steps + Undo, AND verify post-mutation Bedroom + 15-min tick survival
  for (const preset of guardPresets) {
    session.runsOnPage += 1;
    resetCollectors(session.collectors);

    const evalInfo = await session.page.evaluate(presetId => {
      if (Array.isArray(window.Errors?.log)) window.Errors.log.length = 0;
      const presetsApi = window.setup.CEYanlingPresets;
      const runtime = window.setup.CEYanlingRuntime;
      const presetObj = presetsApi.getById(presetId);
      if (!presetObj) {
        return {
          canRegister: false,
          evalOk: false,
          evalReason: "preset-not-found",
          stepsExecOk: false,
          stepsUndoOk: false,
        };
      }
      try {
        const canRegister = Boolean(runtime.canRegisterGuard(presetObj, window));
        const evalRes = runtime.evaluateGuard(presetObj, window);
        const stepAction = {
          id: `${presetObj.id}__guard_step_probe`,
          name: presetObj.title,
          kind: "action",
          steps: presetObj.steps,
        };
        const execRes = runtime.executeAction(stepAction, { host: window });
        let stepsUndoOk = null;
        if (execRes?.ok && execRes?.undoable) {
          const uRes = runtime.undoLastAction(window);
          stepsUndoOk = Boolean(uRes?.ok);
        } else if (execRes?.ok) {
          stepsUndoOk = true;
        } else {
          stepsUndoOk = false;
        }
        return {
          canRegister,
          evalOk: Boolean(evalRes?.ok),
          evalReason: evalRes?.reason || null,
          matchedOnBaseline: Boolean(evalRes?.matched),
          stepsExecOk: Boolean(execRes?.ok),
          stepsExecError: execRes?.error || null,
          stepsUndoOk,
        };
      } catch (err) {
        return {
          canRegister: false,
          evalOk: false,
          evalReason: err?.stack || err?.message || String(err),
          stepsExecOk: false,
          stepsUndoOk: false,
        };
      }
    }, preset.id);

    const domProbe = await readDomRuntimeProbe(session.page);
    const net = snapshotCollectorErrors(session.collectors);
    const sbInfo = sandboxGuardAudit.perGuard[preset.id] || {
      sandboxAutoPaused: false,
      sandboxFiredCount: 0,
    };

    // Phase 2: Re-execute guard declarative steps + 15-min tick + Bedroom navigation survival
    const postMutation = await runPostMutationSurvivalCheck(session, {
      presetId: preset.id,
      mode: "guard",
    });

    const probe = {
      presetId: preset.id,
      domainId: preset.domainId,
      kind: "guard",
      executionKind: "instant",
      ...evalInfo,
      sandboxAutoPaused: sbInfo.sandboxAutoPaused && sandboxGuardAudit.exitOk,
      sandboxFiredCount: sbInfo.sandboxFiredCount,
      domErrors: domProbe.domErrors,
      dolErrorsLog: domProbe.dolErrorsLog,
      endEventError: domProbe.endEventError,
      hasRawErrorText: false,
      pageErrors: [...sbNet.pageErrors, ...net.pageErrors],
      blockingConsoleErrors: [...sbNet.blockingConsoleErrors, ...net.blockingConsoleErrors],
      httpErrors: [...sbNet.httpErrors, ...net.httpErrors],
      requestFailures: [...sbNet.requestFailures, ...net.requestFailures],
      ...postMutation,
    };
    const verdict = evaluatePresetProbeResult(probe);
    const row = { ...probe, ok: verdict.ok, reasons: verdict.reasons };
    results.push(row);
    if (typeof onResult === "function") onResult(row);

    const hasPageError = net.pageErrors.length > 0 || postMutation.postMutationPageErrors.length > 0;
    session = await restoreCleanBedroom(
      session,
      browser,
      readyUrl,
      blockedRequests,
      hasPageError || !verdict.ok,
    );
  }

  return { session, results };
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

  try {
    browser = await chromium.launch({ headless: true });
    let session = await bootFreshSession(browser, ready.url, blockedRequests);

    const allRuntimePresets = await session.page.evaluate(includeStarters => {
      const list = window.setup?.CEYanlingPresets?.getAll?.() || [];
      return includeStarters ? list : list.filter(p => !p.isStarter);
    }, args.includeStarters);

    const domainFiltered = filterPresetsByDomain(allRuntimePresets, args.domains);
    const shardPresets = selectShardItems(domainFiltered, args.shardIndex, args.shardCount);

    const watchers = shardPresets.filter(p => p.kind === "watcher");
    const instantActions = shardPresets.filter(p => p.kind === "action" && p.executionKind !== "scene-jump");
    const guards = shardPresets.filter(p => p.kind === "guard");
    const sceneJumps = shardPresets.filter(p => p.kind === "action" && p.executionKind === "scene-jump");

    const results = [];
    const totalShardPresets = shardPresets.length;
    let passedSoFar = 0;
    let failedSoFar = 0;
    let deepStepsSoFar = 0;
    let postMutationOkSoFar = 0;

    const recordResult = row => {
      results.push(row);
      if (row.ok) {
        passedSoFar += 1;
      } else {
        failedSoFar += 1;
        process.stderr.write(`${formatPresetFailureLog(args.shardIndex, row)}\n`);
      }
      deepStepsSoFar += Number(row.deepStepsCompleted || 0);
      if (isPostMutationProbePassed(row)) {
        postMutationOkSoFar += 1;
      }
      if (results.length % 10 === 0 || results.length === totalShardPresets) {
        process.stderr.write(
          `${formatPresetProgressLine({
            shardIndex: args.shardIndex,
            completed: results.length,
            total: totalShardPresets,
            passed: passedSoFar,
            failed: failedSoFar,
            deepStepsCompleted: deepStepsSoFar,
            postMutationChecksPassed: postMutationOkSoFar,
          })}\n`,
        );
      }
    };

    for (const preset of watchers) {
      recordResult(await probeWatcherPreset(session, preset));
    }

    for (const preset of instantActions) {
      const out = await probeInstantActionPreset(session, browser, ready.url, blockedRequests, preset);
      session = out.session;
      recordResult(out.result);
    }

    const guardBatch = await probeGuardPresetsBatch(session, browser, ready.url, blockedRequests, guards, recordResult);
    session = guardBatch.session;

    for (const preset of sceneJumps) {
      const out = await probeSceneJumpPreset(session, browser, ready.url, blockedRequests, preset, args.deepSteps);
      session = out.session;
      recordResult(out.result);
    }

    report = summarizePresetShardReport({
      shardIndex: args.shardIndex,
      shardCount: args.shardCount,
      domains: args.domains,
      totalCatalogPresets: domainFiltered.length,
      boot: session.bootResult,
      results,
      blockedRequests,
    });

    try {
      await session.context.close();
    } catch {
      // Ignore already closed contexts.
    }
  } finally {
    if (browser) await browser.close();
    await stop();
  }

  const reportPath = path.join(outputDir, `yanling-presets-e2e-shard-${args.shardIndex}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n", "utf8");

  const summaryMd = formatPresetShardMarkdown(report);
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
