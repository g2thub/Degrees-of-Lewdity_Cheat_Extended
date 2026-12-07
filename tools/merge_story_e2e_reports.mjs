#!/usr/bin/env node
/** Merge sharded Story Teleport E2E JSON reports and failing Twee sources into a unified summary. */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const EXPECTED_UNIQUE_EVENTS = 1979;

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
  if (!args["input-dir"] || !args["output-dir"]) {
    throw new Error("Usage: node tools/merge_story_e2e_reports.mjs --input-dir <dir> --output-dir <dir>");
  }
  return {
    inputDir: path.resolve(args["input-dir"]),
    outputDir: path.resolve(args["output-dir"]),
  };
}

function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (entry.isFile()) out.push(full);
  }
  return out.sort();
}

function normalizeErrorSignature(raw) {
  return String(raw || "")
    .replace(/\s+/g, " ")
    .replace(/\b\d+\b/g, "<N>")
    .trim()
    .slice(0, 220);
}

function incrementBucket(map, key, sampleItem) {
  if (!map.has(key)) {
    map.set(key, { key, count: 0, samples: [] });
  }
  const entry = map.get(key);
  entry.count += 1;
  if (sampleItem !== undefined && entry.samples.length < 5) {
    entry.samples.push(sampleItem);
  }
}

export function mergeShardReports(shardReports, sourceMaps = [], options = {}) {
  const expectedTotal = options.expectedUniqueEvents ?? EXPECTED_UNIQUE_EVENTS;
  if (!Array.isArray(shardReports) || shardReports.length === 0) {
    throw new Error("No story-e2e-shard-*.json files found");
  }

  const sortedShards = [...shardReports].sort((a, b) => a.shardIndex - b.shardIndex);
  const shardCount = sortedShards[0].shardCount;
  if (!Number.isInteger(shardCount) || shardCount < 1) {
    throw new Error(`Invalid shardCount in shard 0: ${shardCount}`);
  }
  const seenShardIndices = new Set(sortedShards.map(s => s.shardIndex));
  const missingShards = [];
  for (let i = 0; i < shardCount; i += 1) {
    if (!seenShardIndices.has(i)) missingShards.push(i);
  }
  if (missingShards.length > 0) {
    throw new Error(`Missing shard reports: ${missingShards.join(", ")} (expected ${shardCount} shards)`);
  }

  const eventsById = new Map();
  const mapDestinations = [];
  const specialHomes = [];
  const uiCases = [];
  const blockedRequests = [];

  for (const shard of sortedShards) {
    for (const ev of shard.storyEvents || []) {
      if (eventsById.has(ev.eventId)) {
        throw new Error(`Duplicate eventId across shards: ${ev.eventId}`);
      }
      eventsById.set(ev.eventId, ev);
    }
    if (shard.mapTeleport?.included) {
      mapDestinations.push(...(shard.mapTeleport.destinations || []));
      specialHomes.push(...(shard.mapTeleport.specialHomes || []));
    }
    if (shard.uiLaunch?.included) {
      uiCases.push(...(shard.uiLaunch.cases || []));
    }
    blockedRequests.push(...(shard.blockedRequests || []));
  }

  const uniqueEvents = [...eventsById.values()];
  if (expectedTotal != null && uniqueEvents.length !== expectedTotal) {
    throw new Error(`Expected ${expectedTotal} unique story events, got ${uniqueEvents.length}`);
  }

  const breakdownMap = new Map();
  const reasonMap = new Map();
  const poolContainerMap = new Map();
  const errorSignatureMap = new Map();
  const failingPassageMap = new Map();
  const failingChains = [];
  const failingWidgets = [];

  let sandboxTotal = 0;
  let sandboxPassed = 0;
  let liveTotal = 0;
  let livePassed = 0;
  let totalStepsExecuted = 0;
  let step0FailedRuns = 0;
  let multiStepFailedRuns = 0;

  for (const ev of uniqueEvents) {
    for (const [mode, run] of Object.entries(ev.runs || {})) {
      if (Number.isFinite(run.stepsCompleted)) {
        totalStepsExecuted += run.stepsCompleted;
      }
      if (mode === "sandbox") {
        sandboxTotal += 1;
        if (run.ok) sandboxPassed += 1;
      } else if (mode === "live") {
        liveTotal += 1;
        if (run.ok) livePassed += 1;
      }

      const bKey = `${ev.playabilityTier}|${ev.triggerKind}|${mode}`;
      if (!breakdownMap.has(bKey)) {
        breakdownMap.set(bKey, {
          tier: ev.playabilityTier,
          triggerKind: ev.triggerKind,
          mode,
          total: 0,
          passed: 0,
          failed: 0,
        });
      }
      const b = breakdownMap.get(bKey);
      b.total += 1;
      if (run.ok) b.passed += 1;
      else b.failed += 1;

      if (run.ok) continue;

      if (Number.isInteger(run.failedStepIndex) && run.failedStepIndex >= 1) {
        multiStepFailedRuns += 1;
      } else {
        step0FailedRuns += 1;
      }

      const primaryReason = (Array.isArray(run.reasons) && run.reasons[0])
        || run.detailReason
        || run.launchReason
        || run.diagnostics?.[0]?.code
        || "unknown";
      incrementBucket(reasonMap, `${mode}:${primaryReason}`, ev.eventId);

      for (const r of run.reasons || []) {
        if (r !== primaryReason) {
          incrementBucket(reasonMap, `${mode}:${r}`, ev.eventId);
        }
      }

      const failPassage = run.failedPassage || run.currentPassage || "<none>";
      const fpKey = `${failPassage}|${primaryReason}`;
      if (!failingPassageMap.has(fpKey)) {
        failingPassageMap.set(fpKey, {
          failedPassage: failPassage,
          primaryReason,
          count: 0,
          sampleEventIds: [],
          sampleFromPassage: run.failedFromPassage || null,
          sampleClickedLink: run.failedClickedLink || null,
        });
      }
      const fp = failingPassageMap.get(fpKey);
      fp.count += 1;
      if (fp.sampleEventIds.length < 5) {
        fp.sampleEventIds.push(`${ev.eventId} [${mode}:step${run.failedStepIndex ?? 0}]`);
      }

      if (ev.triggerKind === "pool-pin") {
        const container = ev.poolContainer || "<unknown>";
        if (!poolContainerMap.has(container)) {
          poolContainerMap.set(container, {
            container,
            failedRuns: 0,
            samplePinIds: [],
            sampleAvailablePoolIds: [],
            sampleReasons: [],
            sampleEventIds: [],
          });
        }
        const pc = poolContainerMap.get(container);
        pc.failedRuns += 1;
        if (ev.pinId && !pc.samplePinIds.includes(ev.pinId) && pc.samplePinIds.length < 10) {
          pc.samplePinIds.push(ev.pinId);
        }
        if (pc.sampleEventIds.length < 5) pc.sampleEventIds.push(ev.eventId);
        if (pc.sampleReasons.length < 5 && !pc.sampleReasons.includes(primaryReason)) {
          pc.sampleReasons.push(primaryReason);
        }
        const diagPool = (run.diagnostics || []).find(d => Array.isArray(d?.availablePoolIds))?.availablePoolIds;
        if (Array.isArray(diagPool) && pc.sampleAvailablePoolIds.length === 0) {
          pc.sampleAvailablePoolIds = diagPool.slice(0, 20);
        }
      }

      const rawErrors = [
        ...(run.domErrors || []).map(e => `domError: ${e}`),
        ...(run.dolErrorsLog || []).map(e => `dolErrorsLog: ${e}`),
        ...(run.pageErrors || []).map(e => `pageError: ${e}`),
        ...(run.blockingConsoleErrors || []).map(e => `consoleError: ${e}`),
        ...(run.exitDomErrors || []).map(e => `exitDomError: ${e}`),
        ...(run.exitDolErrorsLog || []).map(e => `exitDolErrorsLog: ${e}`),
        ...(run.exitPageErrors || []).map(e => `exitPageError: ${e}`),
      ];
      if (run.launchError) rawErrors.push(`launchError: ${run.launchError}`);
      if (run.endEventError) rawErrors.push(`endEventError: ${JSON.stringify(run.endEventError)}`);
      for (const rawErr of rawErrors) {
        incrementBucket(errorSignatureMap, normalizeErrorSignature(rawErr), `${ev.eventId} (${mode})`);
      }

      if (ev.triggerKind === "chain") {
        failingChains.push({
          eventId: ev.eventId,
          mode,
          reasons: run.reasons,
          currentPassage: run.currentPassage,
          failedStepIndex: run.failedStepIndex ?? null,
          failedPassage: run.failedPassage ?? null,
          failedFromPassage: run.failedFromPassage ?? null,
          failedClickedLink: run.failedClickedLink ?? null,
          stepsCompleted: run.stepsCompleted ?? 0,
          stopReason: run.stopReason ?? null,
          launchReason: run.launchReason,
          detailReason: run.detailReason,
          diagnostics: run.diagnostics,
          domErrors: run.domErrors,
          dolErrorsLog: run.dolErrorsLog,
          pageErrors: run.pageErrors,
        });
      } else if (ev.triggerKind === "widget") {
        failingWidgets.push({
          eventId: ev.eventId,
          mode,
          reasons: run.reasons,
          currentPassage: run.currentPassage,
          failedStepIndex: run.failedStepIndex ?? null,
          failedPassage: run.failedPassage ?? null,
          failedFromPassage: run.failedFromPassage ?? null,
          failedClickedLink: run.failedClickedLink ?? null,
          stepsCompleted: run.stepsCompleted ?? 0,
          stopReason: run.stopReason ?? null,
          launchReason: run.launchReason,
          detailReason: run.detailReason,
          diagnostics: run.diagnostics,
          domErrors: run.domErrors,
          dolErrorsLog: run.dolErrorsLog,
          pageErrors: run.pageErrors,
        });
      }
    }
  }

  const failingMapTeleports = mapDestinations.filter(d => !d.ok);
  const failingSpecialHomes = specialHomes.filter(h => !h.ok);
  const failingUiCases = uiCases.filter(u => !u.ok);

  const mergedSources = {};
  for (const srcMap of sourceMaps) {
    if (!srcMap || typeof srcMap !== "object") continue;
    for (const [key, val] of Object.entries(srcMap)) {
      if (!Object.prototype.hasOwnProperty.call(mergedSources, key)) {
        mergedSources[key] = val;
      }
    }
  }

  const counts = {
    uniqueEvents: uniqueEvents.length,
    sandboxTotal,
    sandboxPassed,
    sandboxFailed: sandboxTotal - sandboxPassed,
    liveTotal,
    livePassed,
    liveFailed: liveTotal - livePassed,
    totalStepsExecuted,
    step0FailedRuns,
    multiStepFailedRuns,
    mapTeleportTotal: mapDestinations.length,
    mapTeleportPassed: mapDestinations.length - failingMapTeleports.length,
    mapTeleportFailed: failingMapTeleports.length,
    specialHomesTotal: specialHomes.length,
    specialHomesPassed: specialHomes.length - failingSpecialHomes.length,
    specialHomesFailed: failingSpecialHomes.length,
    uiLaunchTotal: uiCases.length,
    uiLaunchPassed: uiCases.length - failingUiCases.length,
    uiLaunchFailed: failingUiCases.length,
    blockedOutboundCount: blockedRequests.length,
  };
  counts.totalFailures =
    counts.sandboxFailed
    + counts.liveFailed
    + counts.mapTeleportFailed
    + counts.specialHomesFailed
    + counts.uiLaunchFailed;

  const breakdown = [...breakdownMap.values()].sort((a, b) =>
    `${a.tier}|${a.triggerKind}|${a.mode}`.localeCompare(`${b.tier}|${b.triggerKind}|${b.mode}`),
  );
  const groupedReasons = [...reasonMap.values()].sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
  const groupedPoolContainers = [...poolContainerMap.values()].sort((a, b) => b.failedRuns - a.failedRuns || a.container.localeCompare(b.container));
  const topErrorSignatures = [...errorSignatureMap.values()].sort((a, b) => b.count - a.count || a.key.localeCompare(b.key)).slice(0, 40);
  const groupedFailingPassages = [...failingPassageMap.values()]
    .sort((a, b) => b.count - a.count || a.failedPassage.localeCompare(b.failedPassage))
    .slice(0, 40);

  return {
    report: {
      schemaVersion: 1,
      shardCount,
      counts,
      passed: counts.totalFailures === 0 && blockedRequests.length === 0,
      breakdown,
      groupedReasons,
      groupedFailingPassages,
      groupedPoolContainers,
      topErrorSignatures,
      failingChains,
      failingWidgets,
      failingMapTeleports,
      failingSpecialHomes,
      failingUiCases,
      events: uniqueEvents,
      mapDestinations,
      specialHomes,
      uiCases,
      blockedRequests,
    },
    mergedSources,
  };
}

export function formatMergedMarkdown(mergedReport) {
  const c = mergedReport.counts;
  const lines = [
    "# Merged Story Teleport & Full Map E2E Report",
    "",
    `- **Overall**: ${mergedReport.passed ? "PASSED" : "FAILED"} (totalFailures=${c.totalFailures}, blockedOutbound=${c.blockedOutboundCount})`,
    `- **Unique Story Events Tested**: ${c.uniqueEvents}`,
    `- **Sandbox Mode**: ${c.sandboxPassed}/${c.sandboxTotal} passed (${c.sandboxFailed} failed)`,
    `- **Live Mode (all live-eligible)**: ${c.livePassed}/${c.liveTotal} passed (${c.liveFailed} failed)`,
    `- **Deep Multi-Step Playthrough**: totalSteps=${c.totalStepsExecuted ?? 0}, step0Failed=${c.step0FailedRuns ?? 0}, multiStepFailed=${c.multiStepFailedRuns ?? 0}`,
    `- **Full Map Teleport**: ${c.mapTeleportPassed}/${c.mapTeleportTotal} passed (${c.mapTeleportFailed} failed)`,
    `- **Special Homes**: ${c.specialHomesPassed}/${c.specialHomesTotal} passed (${c.specialHomesFailed} failed)`,
    `- **UI Click-Through**: ${c.uiLaunchPassed}/${c.uiLaunchTotal} passed (${c.uiLaunchFailed} failed)`,
    "",
    "## Breakdown by (Tier, Trigger Kind, Mode)",
    "| Tier | Trigger Kind | Mode | Total | Passed | Failed |",
    "| --- | --- | --- | ---: | ---: | ---: |",
    ...mergedReport.breakdown.map(
      b => `| ${b.tier} | ${b.triggerKind} | ${b.mode} | ${b.total} | ${b.passed} | ${b.failed} |`,
    ),
    "",
    "## Failure Reasons (Grouped)",
    "| Reason | Count | Sample Event IDs |",
    "| --- | ---: | --- |",
    ...mergedReport.groupedReasons.map(
      r => `| \`${r.key}\` | ${r.count} | ${r.samples.join(", ")} |`,
    ),
    "",
    "## Top 40 Failing Passages (Step 0 & Multi-Step)",
    "| Passage | Primary Reason | Count | From Passage | Link Clicked | Sample Events |",
    "| --- | --- | ---: | --- | --- | --- |",
    ...(mergedReport.groupedFailingPassages || []).map(
      p => `| \`${p.failedPassage}\` | \`${p.primaryReason}\` | ${p.count} | ${p.sampleFromPassage ? `\`${p.sampleFromPassage}\`` : "-"} | ${p.sampleClickedLink ? `\`${p.sampleClickedLink}\`` : "-"} | ${p.sampleEventIds.join(", ")} |`,
    ),
    "",
    "## Pool-Pin Failures by Container",
    "| Pool Container | Failed Runs | Sample Reasons | Sample Pin IDs | Sample Available Pool IDs |",
    "| --- | ---: | --- | --- | --- |",
    ...mergedReport.groupedPoolContainers.map(
      p => `| \`${p.container}\` | ${p.failedRuns} | ${p.sampleReasons.join(", ")} | ${p.samplePinIds.slice(0, 5).join(", ")} | ${p.sampleAvailablePoolIds.slice(0, 8).join(", ")} |`,
    ),
    "",
    "## Top 40 Error Signatures (DOM / Errors.log / PageError)",
    "| Count | Signature | Sample Events |",
    "| ---: | --- | --- |",
    ...mergedReport.topErrorSignatures.map(
      e => `| ${e.count} | \`${e.key.replace(/\|/g, "\\|")}\` | ${e.samples.join(", ")} |`,
    ),
    "",
    `## Failing Chain Events (${mergedReport.failingChains.length})`,
    ...mergedReport.failingChains.map(
      x => `- \`${x.eventId}\` [${x.mode}]: reasons=${JSON.stringify(x.reasons)}, passage=${x.currentPassage}, failedStep=${x.failedStepIndex}, failedPassage=${x.failedPassage}, steps=${x.stepsCompleted}, diagnostics=${JSON.stringify(x.diagnostics)}`,
    ),
    "",
    `## Failing Widget Events (${mergedReport.failingWidgets.length})`,
    ...mergedReport.failingWidgets.map(
      x => `- \`${x.eventId}\` [${x.mode}]: reasons=${JSON.stringify(x.reasons)}, passage=${x.currentPassage}, failedStep=${x.failedStepIndex}, failedPassage=${x.failedPassage}, steps=${x.stepsCompleted}, diagnostics=${JSON.stringify(x.diagnostics)}`,
    ),
    "",
    `## Failing Full Map Teleports (${mergedReport.failingMapTeleports.length})`,
    ...mergedReport.failingMapTeleports.map(
      x => `- \`${x.dest}\`: reasons=${JSON.stringify(x.reasons)}, passage=${x.currentPassage}, domErrors=${JSON.stringify(x.domErrors)}, dolErrorsLog=${JSON.stringify(x.dolErrorsLog)}`,
    ),
    "",
    `## Failing Special Homes (${mergedReport.failingSpecialHomes.length})`,
    ...mergedReport.failingSpecialHomes.map(
      x => `- \`${x.home}\` (-> ${x.expectedDest}): reasons=${JSON.stringify(x.reasons)}, passage=${x.currentPassage}, domErrors=${JSON.stringify(x.domErrors)}`,
    ),
    "",
    `## Failing UI Click-Through Cases (${mergedReport.failingUiCases.length})`,
    ...mergedReport.failingUiCases.map(
      x => `- \`${x.label}\` (\`${x.eventId}\`): reasons=${JSON.stringify(x.reasons)}, disabled=${x.uiButtonDisabled}, overlayVisibleAfter=${x.overlayVisibleAfter}, uiDiagnostics=${JSON.stringify(x.uiDiagnostics)}, uiLaunchErrors=${JSON.stringify(x.uiLaunchErrors)}`,
    ),
    "",
  ];
  return lines.join("\n");
}

function main() {
  const { inputDir, outputDir } = parseArgs(process.argv.slice(2));
  const files = walkFiles(inputDir);
  const shardFiles = files.filter(f => /^story-e2e-shard-\d+\.json$/.test(path.basename(f)));
  const sourceFiles = files.filter(f => /^failing-sources-shard-\d+\.json$/.test(path.basename(f)));

  const shardReports = shardFiles.map(f => JSON.parse(fs.readFileSync(f, "utf8")));
  const sourceMaps = sourceFiles.map(f => JSON.parse(fs.readFileSync(f, "utf8")));
  const { report, mergedSources } = mergeShardReports(shardReports, sourceMaps);
  const summaryMd = formatMergedMarkdown(report);

  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(path.join(outputDir, "merged-report.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(outputDir, "merged-failing-sources.json"), JSON.stringify(mergedSources, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(outputDir, "merged-summary.md"), summaryMd, "utf8");
  process.stdout.write(summaryMd);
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
  main();
}
