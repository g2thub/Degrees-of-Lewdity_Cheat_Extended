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

export function auditCatalogTargets({ events = [], story, macro, setup } = {}) {
  const missing = [];
  const countsByKind = {};
  for (const event of events) {
    const trigger = event?.trigger || {};
    const kind = trigger.kind || "unknown";
    countsByKind[kind] = (countsByKind[kind] || 0) + 1;
    if (kind === "passage") {
      const target = trigger.passage || trigger.target || trigger.storyStart || trigger.entryPassage;
      if (!story?.has?.(target)) {
        missing.push({ eventId: event?.eventId, kind, reason: "missing-passage", target });
      }
    } else if (kind === "pool-pin") {
      const poolPassage = trigger.poolPassage || trigger.entryPassage;
      const poolWidget = trigger.poolWidget || trigger.poolName || trigger.pool;
      const hasPassage = Boolean(poolPassage && story?.has?.(poolPassage));
      const hasMacro = Boolean(poolWidget && (macro?.has?.(poolWidget) || macro?.get?.(poolWidget) || story?.has?.(poolWidget)));
      if (!hasPassage && !hasMacro) {
        missing.push({ eventId: event?.eventId, kind, reason: "missing-pool-target", target: poolPassage || poolWidget });
      }
    } else if (kind === "widget") {
      const widgetName = trigger.widget || trigger.widgetName || trigger.target;
      if (!macro?.has?.(widgetName) && !macro?.get?.(widgetName)) {
        missing.push({ eventId: event?.eventId, kind, reason: "missing-widget", target: widgetName });
      }
    } else if (kind === "chain") {
      const entryPassage = trigger.entryPassage || event?.entryPassage;
      const storyStart = trigger.storyStart || event?.storyStart;
      if (!story?.has?.(entryPassage) || !story?.has?.(storyStart)) {
        missing.push({
          eventId: event?.eventId,
          kind,
          reason: "missing-chain-passage",
          target: `${entryPassage} -> ${storyStart}`,
        });
      }
      const adapterKey = typeof (trigger.adapterKey || event?.adapterKey) === "string"
        ? (trigger.adapterKey || event?.adapterKey).trim()
        : "";
      const mounted = adapterKey ? setup?.[adapterKey] : null;
      const resolved = mounted && typeof mounted.adapterFor === "function"
        ? mounted.adapterFor(event?.eventId)
        : mounted;
      if (!resolved || typeof resolved.inspect !== "function" || typeof resolved.launch !== "function") {
        missing.push({
          eventId: event?.eventId,
          kind,
          reason: "missing-chain-adapter",
          target: adapterKey || "<missing-adapterKey>",
        });
      }
    } else {
      missing.push({
        eventId: event?.eventId,
        kind,
        reason: "unknown-trigger-kind",
        target: String(kind),
      });
    }
  }
  return {
    total: events.length,
    countsByKind,
    missingCount: missing.length,
    missingSample: missing.slice(0, 20),
  };
}

export function evaluateSandboxIsolation(evidence = {}) {
  const reasons = [];
  const sameValue = (a, b) => (
    typeof a === "object" && a !== null && typeof b === "object" && b !== null
      ? JSON.stringify(a) === JSON.stringify(b)
      : a === b
  );
  if (!evidence.exitOk) reasons.push("sandbox exit() did not succeed");
  if (evidence.activeAfter !== false) reasons.push("sandbox remained active after exit");
  if (!evidence.beforePassage || evidence.afterPassage !== evidence.beforePassage) {
    reasons.push(`restoredPassage mismatch: expected ${evidence.beforePassage}, got ${evidence.afterPassage}`);
  }
  const beforeHist = Array.isArray(evidence.beforeHistoryTitles) ? evidence.beforeHistoryTitles : null;
  const afterHist = Array.isArray(evidence.afterHistoryTitles) ? evidence.afterHistoryTitles : null;
  if (!beforeHist || !afterHist || JSON.stringify(beforeHist) !== JSON.stringify(afterHist)) {
    reasons.push(`history mismatch: before=${JSON.stringify(beforeHist)}, after=${JSON.stringify(afterHist)}`);
  }
  if (
    evidence.sandboxPassage &&
    evidence.sandboxPassage !== evidence.beforePassage &&
    Array.isArray(afterHist) &&
    afterHist.includes(evidence.sandboxPassage)
  ) {
    reasons.push(`sandbox passage ${evidence.sandboxPassage} remained in State.history`);
  }
  if (evidence.beforeActiveIndex != null && evidence.afterActiveIndex !== evidence.beforeActiveIndex) {
    reasons.push(`activeIndex mismatch: before=${evidence.beforeActiveIndex}, after=${evidence.afterActiveIndex}`);
  }
  if (evidence.beforeTurns != null && evidence.afterTurns !== evidence.beforeTurns) {
    reasons.push(`turns mismatch: before=${evidence.beforeTurns}, after=${evidence.afterTurns}`);
  }
  if (evidence.beforeExpiredLength != null && evidence.afterExpiredLength !== evidence.beforeExpiredLength) {
    reasons.push(`expired length mismatch: before=${evidence.beforeExpiredLength}, after=${evidence.afterExpiredLength}`);
  }
  if (evidence.forwardBlockedAfter !== true) {
    reasons.push("Engine.forward() was not blocked after sandbox exit");
  }
  const expectedPrevPassage =
    evidence.beforeActiveIndex > 0 && Array.isArray(beforeHist)
      ? beforeHist[evidence.beforeActiveIndex - 1]
      : evidence.beforePassage;
  const backEscaped =
    Boolean(evidence.sandboxPassage && evidence.sandboxPassage !== evidence.beforePassage && evidence.backPassageAfter === evidence.sandboxPassage) ||
    (evidence.beforeActiveIndex === 0 && evidence.backMovedAfter === true) ||
    (evidence.beforeActiveIndex > 0 && evidence.backMovedAfter === true && expectedPrevPassage && evidence.backPassageAfter !== expectedPrevPassage);
  if (backEscaped) {
    reasons.push(`back navigation escaped to ${evidence.backPassageAfter} (moved=${evidence.backMovedAfter})`);
  }
  if (evidence.configAutosaveDuring !== false) {
    reasons.push(`autosave Config.saves.autosave not disabled during sandbox: ${evidence.configAutosaveDuring}`);
  }
  if (evidence.configIsAllowedAutosaveDuring !== undefined && evidence.configIsAllowedAutosaveDuring !== false) {
    reasons.push("Config.saves.isAllowed('autosave') returned true during sandbox");
  }
  if (evidence.saveApiFrozen) {
    if (evidence.configIsAllowedAutosaveDuring !== false) {
      reasons.push("frozen Save API requires Config.saves.isAllowed('autosave') === false during sandbox");
    }
    if (evidence.autosaveSaveResultDuring !== false) {
      reasons.push(`frozen Save API requires Save.autosave.save() === false during sandbox: ${evidence.autosaveSaveResultDuring}`);
    }
  } else if (evidence.saveOkDuring !== undefined && evidence.saveOkDuring !== false) {
    reasons.push("Save.ok() returned true during sandbox");
  }
  if (evidence.saveAutosaveFrozen) {
    if (evidence.configAutosaveDuring !== false || evidence.configIsAllowedAutosaveDuring !== false) {
      reasons.push("frozen Save.autosave requires Config.saves.autosave === false and Config.saves.isAllowed('autosave') === false during sandbox");
    }
  } else if (evidence.saveAutosaveOkDuring !== undefined && evidence.saveAutosaveOkDuring !== false) {
    reasons.push("Save.autosave.ok() returned true during sandbox");
  }
  if (evidence.autosaveSaveResultDuring !== undefined && evidence.autosaveSaveResultDuring !== false) {
    reasons.push(`autosave save() was not blocked during sandbox: ${evidence.autosaveSaveResultDuring}`);
  }
  if (!(evidence.saveWarningCountDuring >= 1)) {
    reasons.push(`autosave block warning was not recorded during sandbox: count=${evidence.saveWarningCountDuring}`);
  }
  if (
    !sameValue(evidence.beforeConfigAutosave, evidence.afterConfigAutosave) ||
    evidence.beforeConfigIsAllowed !== evidence.afterConfigIsAllowed ||
    evidence.beforeAutosaveOk !== evidence.afterAutosaveOk ||
    evidence.beforeSaveOk !== evidence.afterSaveOk
  ) {
    reasons.push("save/autosave settings were not restored after sandbox exit");
  }
  return {
    passed: reasons.length === 0,
    reasons,
  };
}

export function evaluateAdditionalSmokeGates({
  outsideCheck,
  panelsCheck,
  badgeTransitions,
  clothingShopBlock,
  cheatsStepperRoundTrip,
} = {}) {
  const reasons = [];

  if (!outsideCheck?.topLevelOk || !outsideCheck?.locationNestedOk) {
    reasons.push(`outside recipe condition check failed: ${JSON.stringify(outsideCheck)}`);
  }

  const cr = panelsCheck?.combatRestraint;
  if (!cr?.ok || !(cr?.checkboxCount >= 18) || !cr?.simulateJsonOk || cr?.errorCount !== 0) {
    reasons.push(`CE_combatRestraint panel failed: ${JSON.stringify(cr)}`);
  }

  const vc = panelsCheck?.voidCreate;
  if (!vc?.ok || !(vc?.typeOptionCount >= 1) || !(vc?.foodItemCount >= 1) || vc?.errorCount !== 0) {
    reasons.push(`CE_inventory_helper foodstuff panel failed: ${JSON.stringify(vc)}`);
  }

  const pr = panelsCheck?.pcRepair;
  if (!pr?.ok || !(pr?.durabilityRowCount >= 1) || pr?.errorCount !== 0) {
    reasons.push(`CE_autoRepairClothes durability table failed: ${JSON.stringify(pr)}`);
  }

  if (!Array.isArray(badgeTransitions) || badgeTransitions.length < 3) {
    reasons.push(`expected >= 3 badge transition samples, got ${badgeTransitions?.length ?? 0}`);
  } else {
    for (const sample of badgeTransitions) {
      if (sample?.count !== 1 || !String(sample?.text || "").trim()) {
        reasons.push(`version badge singleton invariant failed at ${sample?.stage}: ${JSON.stringify(sample)}`);
      }
    }
  }

  const shop = clothingShopBlock;
  if (
    !shop?.storyHasShop ||
    !shop?.atShopBeforeOpen ||
    shop?.wardrobeActiveAfterOpen !== false ||
    shop?.overlayOpened !== false ||
    !shop?.stayedInShop ||
    !shop?.wardrobeLocationUnchanged
  ) {
    reasons.push(`Clothing Shop portable-wardrobe block failed: ${JSON.stringify(shop)}`);
  }

  if (cheatsStepperRoundTrip !== undefined) {
    const cs = cheatsStepperRoundTrip;
    if (
      !cs?.ok ||
      !(cs?.initial?.stepperCount > 0) ||
      !(cs?.afterSandbox?.stepperCount > 0) ||
      !cs?.afterSandbox?.clickedStepperButton ||
      cs?.afterSandbox?.hasIllegalInvocation ||
      (cs?.afterSandbox?.overlayErrors?.length ?? 0) > 0 ||
      cs?.afterLiveRollback?.hasIllegalInvocation ||
      (cs?.afterLiveRollback?.overlayErrors?.length ?? 0) > 0 ||
      !(cs?.birthStepsCompleted >= 4)
    ) {
      reasons.push(`Vanilla cheats <<numberStepper>> round-trip failed: ${JSON.stringify(cs)}`);
    }
  }

  return {
    passed: reasons.length === 0,
    reasons,
    panelsCheck,
    outsideCheck,
    badgeTransitions,
    clothingShopBlock,
    cheatsStepperRoundTrip,
  };
}

export function evaluateYanlingInteractiveGates(evidence = {}) {
  const reasons = [];

  const ms = evidence.menuAndSwitches;
  if (
    !ms?.ok ||
    !ms?.hasYanlingTab ||
    !ms?.hasTraitGuardTab ||
    ms?.hasLegacyQuickYanlingTab !== false ||
    ms?.legacyDetailsCount !== 0 ||
    ms?.checkboxCount !== 5 ||
    !ms?.allFiveToggledOn ||
    !ms?.allFiveRestoredOff ||
    ms?.domErrorCount !== 0
  ) {
    reasons.push(`Yanling menu consolidation / 5 switches gate failed: ${JSON.stringify(ms)}`);
  }

  const ob = evidence.onboardingAndPresets;
  if (
    !ob?.ok ||
    !ob?.heroVisible ||
    !ob?.hasActionStarter ||
    !ob?.hasWatcherStarter ||
    !ob?.hasGuardStarter ||
    !ob?.tryActionMutated ||
    !ob?.pinnedFromHero ||
    !(ob?.presetDomainButtonCount >= 13) ||
    !(ob?.presetDomainTotalCount >= 778) ||
    !ob?.watcherAndGuardPinned
  ) {
    reasons.push(`Yanling onboarding hero / preset library gate failed: ${JSON.stringify(ob)}`);
  }

  const bu = evidence.builderAndUndo;
  if (
    !bu?.ok ||
    !(bu?.stepCount >= 3) ||
    !bu?.hasInstantBadge ||
    !bu?.savedCardFound ||
    !bu?.feedbackOk ||
    !bu?.mutatedState ||
    !bu?.undoButtonPresent ||
    !bu?.restoredExactState ||
    !bu?.undoClearedAfter
  ) {
    reasons.push(`Yanling multi-step block builder / Undo gate failed: ${JSON.stringify(bu)}`);
  }

  const sb = evidence.sidebarLightView;
  if (
    !sb?.ok ||
    !sb?.sidebarRootPresent ||
    !sb?.watcherRendered ||
    !sb?.actionButtonWithBadge ||
    !sb?.guardCapsuleActive ||
    !sb?.manageButtonPresent ||
    !sb?.sidebarClickMutated ||
    !sb?.watcherRefreshed
  ) {
    reasons.push(`Yanling sidebar light view gate failed: ${JSON.stringify(sb)}`);
  }

  const ag = evidence.autoGuardLifecycle;
  if (
    !ag?.ok ||
    !ag?.passageGuardFired ||
    !ag?.sandboxEntered ||
    !ag?.sandboxGuardStatePaused ||
    !ag?.sidebarCapsuleSandboxPaused ||
    !ag?.zeroMutationInSandbox ||
    !ag?.sandboxExited ||
    !ag?.postSandboxResumedAndFired
  ) {
    reasons.push(`Yanling Auto-Guard + Scene Sandbox lifecycle gate failed: ${JSON.stringify(ag)}`);
  }

  const sc = evidence.shareAndCode;
  if (
    !sc?.ok ||
    !sc?.manageBtnOpenedYanlingTab ||
    !sc?.advancedInitiallyCollapsed ||
    !sc?.codeCardCreatedWithRiskBadge ||
    !sc?.exportedPrefixValid ||
    !sc?.previewCodeUncheckedByDefault ||
    !sc?.previewHasHighRiskWarning ||
    !sc?.previewShowsExpandedSource ||
    !sc?.suffixImportPreservedBoth ||
    !sc?.codeNotDuplicatedWhenUnchecked ||
    !sc?.jsExecOk ||
    !sc?.sugarcubeExecOk ||
    !sc?.badScriptHandledGracefully ||
    !sc?.xssBlockedAndZeroInjectedImg
  ) {
    reasons.push(`Yanling share-code / isolated Code Yanling / XSS gate failed: ${JSON.stringify(sc)}`);
  }

  return {
    passed: reasons.length === 0,
    reasons,
  };
}

export async function runYanlingInteractiveChecks(
  page,
  { outputDir = null, waitForEngineIdle, waitTwoRafs } = {},
) {
  const idle = typeof waitForEngineIdle === "function"
    ? waitForEngineIdle
    : async () => {
        await page.waitForFunction(
          () => {
            const eng = window.SugarCube?.Engine || window.Engine;
            return typeof eng?.isIdle !== "function" || eng.isIdle();
          },
          null,
          { timeout: 5000 },
        );
      };
  const twoRafs = typeof waitTwoRafs === "function"
    ? waitTwoRafs
    : async () => {
        await page.evaluate(
          () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))),
        );
      };

  // Reset any stale Dialog / overlay state from Check 4j and ensure current passage is "Bedroom"
  const prepState = await page.evaluate(() => {
    const sc = window.SugarCube || {};
    const state = sc.State || window.State;
    const engine = sc.Engine || window.Engine;
    const story = sc.Story || window.Story;
    const dialog = sc.Dialog || window.Dialog;

    if (dialog?.isOpen?.()) {
      try { dialog.close(); } catch {}
    }
    if (typeof window.closeOverlay === "function") {
      try { window.closeOverlay(); } catch {}
    }
    if (state?.temporary) {
      delete state.temporary.currentOverlay;
    }
    if (window.T && typeof window.T === "object") {
      delete window.T.currentOverlay;
    }
    const overlay = document.getElementById("customOverlay");
    if (overlay) {
      overlay.classList.add("hidden");
      overlay.removeAttribute("data-overlay");
      overlay.parentElement?.classList?.add("hidden");
    }

    const needBedroom = state?.passage !== "Bedroom" && Boolean(story?.has?.("Bedroom"));
    if (needBedroom) {
      engine.play("Bedroom");
    }
    return { needBedroom, passageBefore: state?.passage || null };
  });

  if (prepState.needBedroom) {
    await page.waitForFunction(
      () => (window.SugarCube?.State || window.State)?.passage === "Bedroom",
      null,
      { timeout: 10000 },
    );
  }
  await idle();
  await twoRafs();

  // Start clean in Bedroom with empty localStorage["CE_Yanling_v1"] and guaranteed-clean overlay state
  await page.evaluate(() => {
    const sc = window.SugarCube || {};
    const state = sc.State || window.State;
    const dialog = sc.Dialog || window.Dialog;

    if (dialog?.isOpen?.()) {
      try { dialog.close(); } catch {}
    }
    if (typeof window.closeOverlay === "function") {
      try { window.closeOverlay(); } catch {}
    }
    if (state?.temporary) {
      delete state.temporary.currentOverlay;
    }
    if (window.T && typeof window.T === "object") {
      delete window.T.currentOverlay;
    }
    const overlay = document.getElementById("customOverlay");
    if (overlay) {
      overlay.classList.add("hidden");
      overlay.removeAttribute("data-overlay");
      overlay.parentElement?.classList?.add("hidden");
    }

    try {
      window.localStorage.removeItem("CE_Yanling_v1");
    } catch {}
    window.setup?.CEYanlingStore?.reload?.();
    window.setup?.CEYanlingRuntime?.clearUndo?.();
    const vars = state?.variables;
    if (vars) {
      vars.CE_nectarKeeperEnabled = false;
      vars.swich_extraStatusRestore = false;
      vars.CE_VarHook_enable = false;
      vars.CE_noAngelBanishLoss = false;
      vars.CE_lockOxygenEnabled = false;
      vars.swich_yanling = 0;
      vars.CE_Toggle = 0;
    }
    window.CEiconClicked();
  });
  await twoRafs();

  try {
    await page.waitForSelector('#cheat_extended_options button[data-tab-id="yanling"]', {
      state: "visible",
      timeout: 10000,
    });
  } catch (waitErr) {
    const domSnap = await page.evaluate(() => {
      const sc = window.SugarCube || {};
      const state = sc.State || window.State;
      const dialog = sc.Dialog || window.Dialog;
      const overlay = document.getElementById("customOverlay");
      const titleEl = document.getElementById("customOverlayTitle");
      const optsEl = document.getElementById("cheat_extended_options");
      const tabButtons = optsEl
        ? Array.from(optsEl.querySelectorAll("button")).map(b => ({
            tabId: b.dataset?.tabId || b.getAttribute?.("data-tab-id") || null,
            text: String(b.textContent || "").trim(),
            className: b.className || "",
          }))
        : [];
      return {
        passage: state?.passage || null,
        dialogOpen: Boolean(dialog?.isOpen?.()),
        currentOverlay: state?.temporary?.currentOverlay ?? window.T?.currentOverlay ?? null,
        overlayClassName: overlay ? overlay.className : null,
        overlayDataOverlay: overlay ? overlay.getAttribute("data-overlay") : null,
        parentClassName: overlay?.parentElement ? overlay.parentElement.className : null,
        customOverlayTitleHtml: titleEl ? String(titleEl.innerHTML || "").slice(0, 1200) : null,
        tabButtons,
      };
    });
    throw new Error(
      `Check 4k failed waiting for visible #cheat_extended_options button[data-tab-id="yanling"]: ${waitErr?.message || waitErr}\nDOM snapshot: ${JSON.stringify(domSnap)}`,
    );
  }
  await page.waitForFunction(
    () => Boolean(document.querySelector("#cheat_extended_options button.CEtabSelected")),
    null,
    { timeout: 10000 },
  );
  await twoRafs();

  // (a) Menu consolidation & independent「特质与守护开关」tab (all 5 permanent switches)
  const tabAudit = await page.evaluate(() => {
    const yanlingBtn = document.querySelector('#cheat_extended_options button[data-tab-id="yanling"]');
    const traitBtn = document.querySelector('#cheat_extended_options button[data-tab-id="traitGuardSwitches"]');
    const legacyBtn = document.querySelector('#cheat_extended_options button[data-tab-id="quickYanling"]');
    return {
      hasYanlingTab: Boolean(yanlingBtn && (yanlingBtn.textContent || "").includes("言灵")),
      hasTraitGuardTab: Boolean(traitBtn && (traitBtn.textContent || "").includes("特质与守护开关")),
      hasLegacyQuickYanlingTab: Boolean(legacyBtn),
    };
  });

  await page.evaluate(() => {
    const btn = document.querySelector('#cheat_extended_options button[data-tab-id="traitGuardSwitches"]');
    btn?.scrollIntoView?.({ inline: "center", block: "nearest" });
  });
  await page.click('#cheat_extended_options button[data-tab-id="traitGuardSwitches"]');
  await page.waitForFunction(
    () => {
      const div = document.getElementById("CE_settingsDiv");
      return Boolean(div && (div.textContent || "").includes("特质与守护开关") && div.querySelectorAll('input[type="checkbox"]').length === 5);
    },
    null,
    { timeout: 10000 },
  );
  const switchesRes = await page.evaluate(() => {
    const div = document.getElementById("CE_settingsDiv");
    const vars = (window.SugarCube?.State || window.State)?.variables || {};
    const text = String(div?.textContent || "");
    const legacyDetailsCount = div ? div.querySelectorAll("details").length : -1;
    const hasLegacyQuickLinks = text.includes("金贞操带") || text.includes("长獠牙");
    const checkboxes = div ? Array.from(div.querySelectorAll('input[type="checkbox"]')) : [];
    const expectedVars = [
      "CE_nectarKeeperEnabled",
      "swich_extraStatusRestore",
      "CE_VarHook_enable",
      "CE_noAngelBanishLoss",
      "CE_lockOxygenEnabled",
    ];
    for (const cb of checkboxes) {
      if (!cb.checked) cb.click();
    }
    const onValues = Object.fromEntries(expectedVars.map(k => [k, vars[k] === true]));
    const allFiveToggledOn = expectedVars.every(k => vars[k] === true);
    for (const cb of checkboxes) {
      if (cb.checked) cb.click();
    }
    const offValues = Object.fromEntries(expectedVars.map(k => [k, vars[k] === false]));
    const allFiveRestoredOff = expectedVars.every(k => vars[k] === false);
    const domErrorCount = div ? div.querySelectorAll(".error, .error-view").length : 1;
    return {
      legacyDetailsCount,
      hasLegacyQuickLinks,
      checkboxCount: checkboxes.length,
      onValues,
      allFiveToggledOn,
      offValues,
      allFiveRestoredOff,
      domErrorCount,
    };
  });
  const menuAndSwitches = {
    ...tabAudit,
    ...switchesRes,
    ok: Boolean(
      tabAudit.hasYanlingTab &&
        tabAudit.hasTraitGuardTab &&
        !tabAudit.hasLegacyQuickYanlingTab &&
        switchesRes.legacyDetailsCount === 0 &&
        !switchesRes.hasLegacyQuickLinks &&
        switchesRes.checkboxCount === 5 &&
        switchesRes.allFiveToggledOn &&
        switchesRes.allFiveRestoredOff &&
        switchesRes.domErrorCount === 0,
    ),
  };

  // (b) Empty-state onboarding hero & Preset Library (Try + Pin Action / Watcher / Guard)
  await page.evaluate(() => {
    const btn = document.querySelector('#cheat_extended_options button[data-tab-id="yanling"]');
    btn?.scrollIntoView?.({ inline: "center", block: "nearest" });
  });
  await page.click('#cheat_extended_options button[data-tab-id="yanling"]');
  await page.waitForSelector('#CE-yanling-panel-root [data-role="onboarding-hero"]', { timeout: 10000 });
  const onboardingAndPresets = await page.evaluate(() => {
    const root = document.getElementById("CE-yanling-panel-root");
    const vars = (window.SugarCube?.State || window.State)?.variables;
    const store = window.setup?.CEYanlingStore;
    const presetsApi = window.setup?.CEYanlingPresets;
    const hero = root?.querySelector('[data-role="onboarding-hero"]');
    const hasActionStarter = Boolean(hero?.querySelector('[data-starter-id="starter_d01_full_emergency_prep"]'));
    const hasWatcherStarter = Boolean(hero?.querySelector('[data-starter-id="starter_d01_watcher_core_stress"]'));
    const hasGuardStarter = Boolean(hero?.querySelector('[data-starter-id="starter_d01_guard_pain_wet_rescue"]'));

    vars.pain = 75;
    vars.stress = 2500;
    vars.upperwet = 120;
    const tryActionBtn = hero?.querySelector('[data-action="onboarding-try"][data-preset-id="starter_d01_full_emergency_prep"]');
    if (tryActionBtn) tryActionBtn.click();
    const tryActionMutated = vars.pain === 0 && vars.stress === 0 && vars.upperwet === 0;

    // Re-query from live DOM since onboarding-try refreshes the panel
    const pinActionBtn = root?.querySelector('[data-role="onboarding-hero"] [data-action="onboarding-pin"][data-preset-id="starter_d01_full_emergency_prep"]');
    if (pinActionBtn) pinActionBtn.click();
    const pinnedFromHero = Boolean(store?.list?.().some(it => it.sourcePresetId === "starter_d01_full_emergency_prep" && it.pinned));

    // Switch to Preset Library view and pin recommended Watcher & enable Guard
    const presetsNavBtn = root?.querySelector('button[data-view="presets"]');
    if (presetsNavBtn) presetsNavBtn.click();
    const domainButtons = root
      ? Array.from(root.querySelectorAll('.CE-yanling-preset-domain-btn[data-domain-id]:not([data-domain-id="all"])'))
      : [];
    const presetDomainTotalCount = presetsApi ? presetsApi.getAll().filter(p => !p.isStarter).length : 0;

    const pinWatcherBtn = root?.querySelector('[data-action="preset-pin"][data-preset-id="starter_d01_watcher_core_stress"]');
    if (pinWatcherBtn) pinWatcherBtn.click();
    const pinGuardBtn = root?.querySelector('[data-action="preset-pin"][data-preset-id="starter_d01_guard_pain_wet_rescue"]');
    if (pinGuardBtn) pinGuardBtn.click();

    const listAfter = store?.list?.() || [];
    const watcherAndGuardPinned = Boolean(
      listAfter.some(it => it.kind === "watcher" && it.pinned && it.sourcePresetId === "starter_d01_watcher_core_stress") &&
        listAfter.some(it => it.kind === "guard" && it.enabled !== false && it.sourcePresetId === "starter_d01_guard_pain_wet_rescue"),
    );

    const mineNavBtn = root?.querySelector('button[data-view="mine"]');
    if (mineNavBtn) mineNavBtn.click();

    return {
      ok: Boolean(
        hero &&
          hasActionStarter &&
          hasWatcherStarter &&
          hasGuardStarter &&
          tryActionMutated &&
          pinnedFromHero &&
          domainButtons.length === 13 &&
          presetDomainTotalCount >= 778 &&
          watcherAndGuardPinned,
      ),
      heroVisible: Boolean(hero),
      hasActionStarter,
      hasWatcherStarter,
      hasGuardStarter,
      tryActionMutated,
      pinnedFromHero,
      presetDomainButtonCount: domainButtons.length,
      presetDomainTotalCount,
      watcherAndGuardPinned,
    };
  });

  // (c) Visual multi-step Block Builder + Execute + Feedback Toast + Exact Undo
  const builderAndUndo = await page.evaluate(() => {
    const root = document.getElementById("CE-yanling-panel-root");
    const vars = (window.SugarCube?.State || window.State)?.variables;
    const runtime = window.setup?.CEYanlingRuntime;

    const newActionBtn = root?.querySelector('button[data-action="new-action"]');
    if (newActionBtn) newActionBtn.click();

    const nameInput = root?.querySelector('input[data-field="name"]');
    if (nameInput) {
      nameInput.value = "E2E战前连招";
      nameInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
    const pinCb = root?.querySelector('input[data-field="pinned"]');
    if (pinCb) {
      pinCb.checked = true;
      pinCb.dispatchEvent(new Event("change", { bubbles: true }));
    }
    for (const blockId of ["core_full_recovery", "clothing_dry_all", "item_refill_spray"]) {
      const addBtn = root?.querySelector(`button[data-action="add-step"][data-block-id="${blockId}"]`);
      if (addBtn) addBtn.click();
    }

    const stepCount = root ? root.querySelectorAll(".CE-yanling-step-card").length : 0;
    const hasInstantBadge = Boolean(root?.querySelector('.CE-yanling-summary-preview [data-badge="instant"]'));

    const saveBtn = root?.querySelector('button[data-action="save-builder"]');
    if (saveBtn) saveBtn.click();

    const cards = root ? Array.from(root.querySelectorAll(".CE-yanling-card")) : [];
    const comboCard = cards.find(c => (c.querySelector(".CE-yanling-card-title")?.textContent || "").trim() === "E2E战前连招");

    vars.pain = 65;
    vars.stress = 3200;
    vars.upperwet = 140;
    vars.spray = 0;
    vars.spraymax = 3;

    const execBtn = comboCard?.querySelector('button[data-action="execute"]');
    if (execBtn) execBtn.click();

    const feedbackOk = Boolean(root?.querySelector(".CE-yanling-feedback-ok"));
    const mutatedState = vars.pain === 0 && vars.stress === 0 && vars.upperwet === 0 && vars.spray >= 3;
    const undoBtn = root?.querySelector('button[data-action="undo"]');
    const undoButtonPresent = Boolean(undoBtn);
    if (undoBtn) undoBtn.click();

    const restoredExactState = vars.pain === 65 && vars.stress === 3200 && vars.upperwet === 140 && vars.spray === 0;
    const undoClearedAfter = !runtime?.canUndo?.();

    return {
      ok: Boolean(
        stepCount === 3 &&
          hasInstantBadge &&
          comboCard &&
          feedbackOk &&
          mutatedState &&
          undoButtonPresent &&
          restoredExactState &&
          undoClearedAfter,
      ),
      stepCount,
      hasInstantBadge,
      savedCardFound: Boolean(comboCard),
      feedbackOk,
      mutatedState,
      undoButtonPresent,
      restoredExactState,
      undoClearedAfter,
    };
  });

  if (outputDir) {
    await page.screenshot({ path: path.join(outputDir, "05-yanling-workbench.png") });
  }

  // (d) Sidebar Light View ($swich_yanling = 1, #CE_Toggle open)
  await page.evaluate(() => {
    const vars = (window.SugarCube?.State || window.State)?.variables;
    const div = document.getElementById("CE_settingsDiv");
    if (vars && vars.swich_yanling !== 1 && div) {
      const toggleBtn = Array.from(div.querySelectorAll("button")).find(b => (b.textContent || "").includes("侧边栏言灵开关"));
      if (toggleBtn) toggleBtn.click();
    }
    if (typeof window.closeOverlay === "function") {
      window.closeOverlay();
    } else {
      const overlay = document.getElementById("customOverlay");
      if (overlay) overlay.classList.add("hidden");
    }
    if (vars && !vars.CE_Toggle) {
      const ceToggleBtn = document.querySelector("#CE_Toggle button");
      if (ceToggleBtn) ceToggleBtn.click();
    }
  });
  await page.waitForSelector("#CE-yanling-sidebar-root", { state: "attached", timeout: 10000 });
  await twoRafs();

  const sidebarLightView = await page.evaluate(() => {
    const sbRoot = document.getElementById("CE-yanling-sidebar-root");
    const vars = (window.SugarCube?.State || window.State)?.variables || {};
    const watcherBeforeText = sbRoot?.querySelector('.CE-yanling-watcher-row[data-metric-id="stress"] .CE-yanling-watcher-value')?.textContent?.trim() || "";
    const watcherRendered = watcherBeforeText.includes("3200");

    const actionBtns = sbRoot ? Array.from(sbRoot.querySelectorAll(".CE-yanling-sidebar-btn")) : [];
    const comboBtn = actionBtns.find(b => (b.querySelector(".CE-yanling-sidebar-btn-label")?.textContent || "").trim() === "E2E战前连招");
    const actionButtonWithBadge = Boolean(comboBtn && comboBtn.querySelector('[data-badge="instant"]'));

    const capsule = sbRoot?.querySelector('[data-role="sidebar-guard-capsule"]');
    const guardCapsuleActive = capsule?.getAttribute("data-guard-state") === "active";

    const manageBtn = document.querySelector(".CE-yanling-sidebar .CE-yanling-sidebar-actions button");
    const manageButtonPresent = Boolean(manageBtn && (manageBtn.textContent || "").includes("管理言灵"));

    if (comboBtn) comboBtn.click();
    const sidebarClickMutated = vars.stress === 0 && vars.pain === 0 && vars.upperwet === 0;
    const watcherAfterText = sbRoot?.querySelector('.CE-yanling-watcher-row[data-metric-id="stress"] .CE-yanling-watcher-value')?.textContent?.trim() || "";
    const watcherRefreshed = watcherAfterText !== watcherBeforeText && watcherAfterText.includes("0") && !watcherAfterText.includes("3200");

    return {
      ok: Boolean(
        sbRoot &&
          watcherRendered &&
          actionButtonWithBadge &&
          guardCapsuleActive &&
          manageButtonPresent &&
          sidebarClickMutated &&
          watcherRefreshed,
      ),
      sidebarRootPresent: Boolean(sbRoot),
      watcherBeforeText,
      watcherAfterText,
      watcherRendered,
      actionButtonWithBadge,
      guardCapsuleActive,
      manageButtonPresent,
      sidebarClickMutated,
      watcherRefreshed,
    };
  });

  // (e) Auto-Guard lifecycle: real passage navigation, Scene Sandbox auto-pause, post-sandbox auto-resume
  await page.evaluate(() => {
    const sc = window.SugarCube || {};
    const vars = (sc.State || window.State)?.variables;
    const engine = sc.Engine || window.Engine;
    vars.pain = 95;
    vars.upperwet = 150;
    engine.play("Bedroom");
  });
  await idle();
  await twoRafs();

  const guardStep1 = await page.evaluate(() => {
    const vars = (window.SugarCube?.State || window.State)?.variables;
    const status = window.setup?.CEYanlingRuntime?.getGuardStatus?.();
    return {
      passageGuardFired: vars.pain === 0 && vars.upperwet === 0 && Boolean(status?.lastFired?.firedCount >= 1),
      painAfter: vars.pain,
      wetAfter: vars.upperwet,
    };
  });

  // Enter Scene Sandbox and verify Auto-Guard auto-pauses with zero mutations
  const guardStep2 = await page.evaluate(() => {
    const runner = window.setup.CEStoryRecipeRunner;
    const sandbox = window.setup.CEStorySandbox;
    const catalog = window.setup.CEStoryCatalog.EVENTS || [];
    const recipe = catalog.find(
      e => e.eventId === "dol-0.5.13.8:chastity:passage:gwylan-chastity-removal-gold-3",
    ) || catalog.find(e => e.trigger?.kind === "passage" && e.playabilityTier === "L2");
    const launchRes = recipe ? runner.launch(recipe, { mode: "sandbox" }) : { ok: false };
    return { launchOk: Boolean(launchRes?.ok), sandboxEntered: Boolean(sandbox?.isActive?.()) };
  });
  await idle();
  await twoRafs();

  const guardStep3 = await page.evaluate(() => {
    const sc = window.SugarCube || {};
    const vars = (sc.State || window.State)?.variables;
    const runtime = window.setup?.CEYanlingRuntime;
    const status = runtime?.getGuardStatus?.();
    const capsule = document.querySelector('#CE-yanling-sidebar-root [data-role="sidebar-guard-capsule"]');
    const sidebarCapsuleSandboxPaused = capsule
      ? capsule.getAttribute("data-guard-state") === "sandbox_paused"
      : status?.state === "sandbox_paused";

    vars.pain = 95;
    vars.upperwet = 150;
    if (typeof window.jQuery === "function") {
      window.jQuery(document).trigger(":passagedisplay");
    }
    const directRun = runtime?.runGuards?.("passage", { host: window });
    const zeroMutationInSandbox =
      vars.pain === 95 &&
      vars.upperwet === 150 &&
      directRun?.skipped === true &&
      directRun?.reason === "sandbox_paused";

    const exitRes = window.setup?.CEStorySandbox?.exit?.();
    return {
      sandboxGuardStatePaused: status?.state === "sandbox_paused",
      sidebarCapsuleSandboxPaused,
      zeroMutationInSandbox,
      sandboxExited: Boolean(exitRes?.ok && !window.setup?.CEStorySandbox?.isActive?.()),
    };
  });
  await idle();
  await twoRafs();

  // Verify Auto-Guard auto-resumes after exiting Scene Sandbox
  await page.evaluate(() => {
    const sc = window.SugarCube || {};
    const vars = (sc.State || window.State)?.variables;
    const engine = sc.Engine || window.Engine;
    vars.pain = 90;
    vars.upperwet = 130;
    engine.play("Bedroom");
  });
  await idle();
  await twoRafs();

  const guardStep4 = await page.evaluate(() => {
    const vars = (window.SugarCube?.State || window.State)?.variables;
    const status = window.setup?.CEYanlingRuntime?.getGuardStatus?.();
    return {
      postSandboxResumedAndFired: status?.state === "active" && vars.pain === 0 && vars.upperwet === 0,
      statusAfterExit: status?.state || null,
    };
  });

  const autoGuardLifecycle = {
    ...guardStep1,
    ...guardStep2,
    ...guardStep3,
    ...guardStep4,
    ok: Boolean(
      guardStep1.passageGuardFired &&
        guardStep2.sandboxEntered &&
        guardStep3.sandboxGuardStatePaused &&
        guardStep3.sidebarCapsuleSandboxPaused &&
        guardStep3.zeroMutationInSandbox &&
        guardStep3.sandboxExited &&
        guardStep4.postSandboxResumedAndFired,
    ),
  };

  // (f) Sidebar「管理言灵」-> Collapsed Advanced Mode Code Yanling -> Share-Code Round-Trip -> Isolated Execution + XSS
  await page.evaluate(() => {
    const manageBtn = document.querySelector(".CE-yanling-sidebar .CE-yanling-sidebar-actions button");
    if (manageBtn) manageBtn.click();
    else {
      const vars = (window.SugarCube?.State || window.State)?.variables;
      if (vars) vars.CE_LastTab = "yanling";
      window.CEiconClicked();
    }
  });
  await page.waitForSelector("#CE-yanling-panel-root .CE-yanling-workbench", { timeout: 10000 });
  await page.waitForFunction(
    () => Boolean(document.querySelector('#cheat_extended_options button[data-tab-id="yanling"].CEtabSelected')),
    null,
    { timeout: 10000 },
  );
  await twoRafs();

  const shareAndCode = await page.evaluate(() => {
    const root = document.getElementById("CE-yanling-panel-root");
    const vars = (window.SugarCube?.State || window.State)?.variables;
    const store = window.setup?.CEYanlingStore;
    const runtime = window.setup?.CEYanlingRuntime;

    const manageBtnOpenedYanlingTab = Boolean(
      root && document.querySelector('#cheat_extended_options button[data-tab-id="yanling"].CEtabSelected'),
    );

    const advWrap = root?.querySelector('[data-role="advanced-mode"]');
    const advancedInitiallyCollapsed = advWrap?.getAttribute("data-expanded") === "false";
    const advToggle = advWrap?.querySelector('button[data-action="toggle-advanced"]');
    if (advToggle) advToggle.click();

    const codeName = root?.querySelector('input[data-field="code-name"]');
    const codeMode = root?.querySelector('select[data-field="code-mode"]');
    const codeSrc = root?.querySelector('textarea[data-field="code-source"]');
    if (codeName) {
      codeName.value = "E2E测试代码言灵";
      codeName.dispatchEvent(new Event("input", { bubbles: true }));
    }
    if (codeMode) {
      codeMode.value = "js";
      codeMode.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (codeSrc) {
      codeSrc.value = "V.__ceYanlingE2eCodeFlag = 42;";
      codeSrc.dispatchEvent(new Event("input", { bubbles: true }));
    }
    const saveCodeBtn = root?.querySelector('button[data-action="save-code"]');
    if (saveCodeBtn) saveCodeBtn.click();

    const codeCard = root?.querySelector('.CE-yanling-card[data-yanling-kind="code"]');
    const codeCardCreatedWithRiskBadge = Boolean(codeCard && codeCard.querySelector('[data-badge="high-risk"]'));

    // Export bundle & parse preview in「导入 / 导出」
    const shareNavBtn = root?.querySelector('button[data-view="share"]');
    if (shareNavBtn) shareNavBtn.click();

    const exportAllBtn = root?.querySelector('button[data-action="share-export-all"]');
    if (exportAllBtn) exportAllBtn.click();
    const exportedCode = root?.querySelector('textarea[data-role="share-export-output"]')?.value || "";
    const exportedPrefixValid = exportedCode.startsWith("CEYL1:");

    const importInput = root?.querySelector('textarea[data-role="share-import-input"]');
    if (importInput) {
      importInput.value = exportedCode;
      importInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
    const parseBtn = root?.querySelector('button[data-action="share-parse-preview"]');
    if (parseBtn) parseBtn.click();

    const previewBox = root?.querySelector('[data-role="share-import-preview"]');
    const highRiskRow = previewBox?.querySelector('.CE-yanling-share-preview-item[data-high-risk="true"]');
    const highRiskCb = highRiskRow?.querySelector('input[data-action="share-toggle-import-item"]');
    const previewCodeUncheckedByDefault = Boolean(highRiskRow && highRiskCb && highRiskCb.checked === false);
    const previewHasHighRiskWarning = Boolean(highRiskRow?.querySelector(".CE-yanling-share-high-risk-warning"));
    const previewShowsExpandedSource = Boolean(
      (highRiskRow?.querySelector('pre[data-role="share-source-code"]')?.textContent || "").includes("V.__ceYanlingE2eCodeFlag = 42;"),
    );

    const codeCountBefore = (store?.list?.({ kind: "code" }) || []).length;
    const confirmImportBtn = previewBox?.querySelector('button[data-action="share-confirm-import"]');
    if (confirmImportBtn) confirmImportBtn.click();

    const allAfterImport = store?.list?.() || [];
    const codeCountAfter = allAfterImport.filter(it => it.kind === "code").length;
    const suffixImportPreservedBoth = Boolean(
      allAfterImport.some(it => it.name === "E2E战前连招") &&
        allAfterImport.some(it => it.name === "E2E战前连招 (导入)"),
    );
    const codeNotDuplicatedWhenUnchecked = codeCountAfter === codeCountBefore;

    // Switch back to mine view and test isolated JS, classic SugarCube compat, bad script & XSS
    const mineNavBtn = root?.querySelector('button[data-view="mine"]');
    if (mineNavBtn) mineNavBtn.click();
    delete vars.__ceYanlingE2eCodeFlag;
    const liveCodeExecBtn = root?.querySelector('.CE-yanling-card[data-yanling-kind="code"] button[data-action="execute"]');
    if (liveCodeExecBtn) liveCodeExecBtn.click();
    const jsExecOk = vars.__ceYanlingE2eCodeFlag === 42;

    vars.pain = 55;
    const scRes = runtime.executeCode(
      {
        id: "e2e_sc_compat",
        name: "E2E SugarCube 兼容",
        kind: "code",
        codeMode: "sugarcube",
        source: "[[止痛|$passage][$pain = 0]]",
        highRisk: true,
      },
      { host: window },
    );
    const sugarcubeExecOk = Boolean(scRes?.ok === true && vars.pain === 0);

    const badRuntimeRes = runtime.executeCode(
      {
        id: "e2e_bad_js",
        name: "E2E 异常脚本",
        kind: "code",
        codeMode: "js",
        source: "throw new Error('intentional-yanling-e2e-error');",
        highRisk: true,
      },
      { host: window },
    );
    const badSyntaxRes = runtime.executeCode(
      {
        id: "e2e_bad_syntax",
        name: "E2E 语法错误脚本",
        kind: "code",
        codeMode: "js",
        source: "function broken( {{{",
        highRisk: true,
      },
      { host: window },
    );
    const badScriptHandledGracefully = Boolean(
      badRuntimeRes?.ok === false &&
        badSyntaxRes?.ok === false &&
        String(badRuntimeRes?.summary || "").includes("intentional-yanling-e2e-error"),
    );

    delete window.__ceYanlingXssFired;
    const xssPayload = '<img src=x onerror="window.__ceYanlingXssFired=1">';
    store.create({
      name: xssPayload,
      kind: "action",
      pinned: true,
      steps: [{ blockId: "clothing_dry_all", params: {} }],
    });
    window.setup?.CEYanlingUI?.refreshAll?.(window);
    const xssScRes = runtime.executeCode(
      {
        id: "e2e_xss_sc",
        name: "E2E XSS 拦截",
        kind: "code",
        codeMode: "sugarcube",
        source: xssPayload,
        highRisk: true,
      },
      { host: window },
    );
    const injectedImgs = document.querySelectorAll("#CE-yanling-panel-root img, #CE-yanling-sidebar-root img").length;
    const xssBlockedAndZeroInjectedImg = Boolean(
      window.__ceYanlingXssFired === undefined &&
        xssScRes?.ok === false &&
        xssScRes?.errorType === "security" &&
        injectedImgs === 0,
    );

    return {
      ok: Boolean(
        manageBtnOpenedYanlingTab &&
          advancedInitiallyCollapsed &&
          codeCardCreatedWithRiskBadge &&
          exportedPrefixValid &&
          previewCodeUncheckedByDefault &&
          previewHasHighRiskWarning &&
          previewShowsExpandedSource &&
          suffixImportPreservedBoth &&
          codeNotDuplicatedWhenUnchecked &&
          jsExecOk &&
          sugarcubeExecOk &&
          badScriptHandledGracefully &&
          xssBlockedAndZeroInjectedImg,
      ),
      manageBtnOpenedYanlingTab,
      advancedInitiallyCollapsed,
      codeCardCreatedWithRiskBadge,
      exportedPrefixValid,
      previewCodeUncheckedByDefault,
      previewHasHighRiskWarning,
      previewShowsExpandedSource,
      suffixImportPreservedBoth,
      codeNotDuplicatedWhenUnchecked,
      jsExecOk,
      sugarcubeExecOk,
      badScriptHandledGracefully,
      xssBlockedAndZeroInjectedImg,
    };
  });

  // Final cleanup so host state stays spotless
  await page.evaluate(() => {
    const vars = (window.SugarCube?.State || window.State)?.variables;
    if (vars) {
      delete vars.__ceYanlingE2eCodeFlag;
      vars.swich_yanling = 0;
      vars.CE_Toggle = 0;
    }
    window.setup?.CEYanlingStore?.resetAll?.();
    try {
      window.localStorage.removeItem("CE_Yanling_v1");
    } catch {}
    window.setup?.CEYanlingRuntime?.clearUndo?.();
    if (typeof window.closeOverlay === "function") {
      try { window.closeOverlay(); } catch {}
    } else {
      const overlay = document.getElementById("customOverlay");
      if (overlay) overlay.classList.add("hidden");
    }
  });
  await idle();
  await twoRafs();

  const evidence = {
    menuAndSwitches,
    onboardingAndPresets,
    builderAndUndo,
    sidebarLightView,
    autoGuardLifecycle,
    shareAndCode,
  };
  const gate = evaluateYanlingInteractiveGates(evidence);
  return {
    ...evidence,
    passed: gate.passed,
    reasons: gate.reasons,
  };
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

const IGNORABLE_HOST_OPTIONAL_RE = /^\/?(?:style\.css|usettings\.js)$/i;
const IGNORABLE_ASSET_DIR_RE = /^\/?(?:img|images|audio|sfx|music|sound|sounds)\//i;
const IGNORABLE_ASSET_EXT_RE = /\.(?:png|svg|gif|jpe?g|webp|ico|bmp|avif|mp3|ogg|wav|m4a|flac|opus|aac|webm)$/i;
const NON_ASSET_EXT_RE = /\.(?:js|mjs|cjs|json|css|html?|twee|zip|txt|md)$/i;

/** Allow 404 exemptions strictly for intentionally unserved static image/audio/icon assets and DoL optional user overrides. */
export function isIgnorableAssetUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
  let pathname = rawUrl.trim();
  try {
    pathname = new URL(pathname, "http://127.0.0.1").pathname;
  } catch {
    pathname = pathname.split(/[?#]/)[0];
  }
  if (!pathname) return false;
  if (IGNORABLE_HOST_OPTIONAL_RE.test(pathname)) return true;
  if (NON_ASSET_EXT_RE.test(pathname)) return false;
  if (/(?:^|\/)favicon\.ico$/i.test(pathname)) return true;
  if (IGNORABLE_ASSET_EXT_RE.test(pathname)) return true;
  return IGNORABLE_ASSET_DIR_RE.test(pathname);
}

function extractUrlTokens(text) {
  if (typeof text !== "string" || !text) return [];
  const matches = text.match(/(?:https?:\/\/|file:\/\/|\/)[^\s"'<>)]+/g) || [];
  return matches.map(token => token.replace(/[.,;:!?]+$/, ""));
}

export function isIgnorableAssetConsoleError(text, url = "") {
  if (typeof text !== "string" || !text) return false;
  if (
    text.includes("drawImage") ||
    (text.includes("Error during effect '") && text.includes("CanvasRenderingContext2D"))
  ) {
    return true;
  }
  const isMissingResource =
    text.includes("ERR_FILE_NOT_FOUND") ||
    text.includes("status of 404") ||
    /\b404\b/.test(text);
  if (!isMissingResource) return false;
  if (url) return isIgnorableAssetUrl(url);
  return extractUrlTokens(text).some(token => isIgnorableAssetUrl(token));
}

export function isBlockingConsoleError(text, url = "") {
  if (isIgnorableAssetConsoleError(text, url)) return false;
  return (
    /cheat extended|maplebirch|ModLoader|dependency|Unhandled|uncaught|Story initialization|ReferenceError|TypeError|SyntaxError|status of (?:4\d\d|5\d\d)|Failed to load resource|ERR_FILE_NOT_FOUND|net::ERR_/i.test(
      String(text || ""),
    )
  );
}

export async function startHarnessServer({ hostHtml, maplebirchZip, ceRoot }) {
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
  const consoleErrorEntries = [];
  const httpErrors = [];
  const requestFailures = [];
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
    panelsCheck: null,
    badgeTransitions: [],
    playthroughs: {},
    clothingShopBlock: null,
    yanlingInteractive: null,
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
      const locUrl = typeof msg.location === "function" ? msg.location()?.url || "" : "";
      const text = msg.text();
      const entry = locUrl ? `[${msg.type()}] ${text} (${locUrl})` : `[${msg.type()}] ${text}`;
      consoleLogs.push(entry);
      if (msg.type() === "error") {
        consoleErrorEntries.push({ text, url: locUrl, entry });
      }
    });
    page.on("response", response => {
      const status = response.status();
      const url = response.url();
      if (status >= 400 && !isIgnorableAssetUrl(url)) {
        httpErrors.push({ status, url });
      }
    });
    page.on("requestfailed", req => {
      const url = req.url();
      if (isAllowedNetworkUrl(url) && !isIgnorableAssetUrl(url)) {
        requestFailures.push({ url, errorText: req.failure()?.errorText || "failed" });
      }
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
        "CEStoryRuntime",
        "CEYanlingSchema",
        "CEYanlingRegistry",
        "CEYanlingCodeRunner",
        "CEYanlingRuntime",
        "CEYanlingStore",
        "CEYanlingShare",
        "CEYanlingPresets",
        "CEYanlingUI",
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

    // Check 2: Audit all catalog entries against live SugarCube Story, Macro, and mounted chain adapters
    await page.addScriptTag({
      content: `window.__ceAuditCatalogTargets = ${auditCatalogTargets.toString()};`,
    });
    const catalogAudit = await page.evaluate(() => {
      const sc = window.SugarCube || {};
      const story = sc.Story || window.Story;
      const macro = sc.Macro || window.Macro;
      const setup = window.setup || {};
      const events = setup?.CEStoryCatalog?.EVENTS || [];
      return window.__ceAuditCatalogTargets({ events, story, macro, setup });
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

    const waitForEngineIdle = async () => {
      await page.waitForFunction(
        () => {
          const eng = window.SugarCube?.Engine || window.Engine;
          return typeof eng?.isIdle !== "function" || eng.isIdle();
        },
        null,
        { timeout: 5000 },
      );
    };

    const waitTwoRafs = async () => {
      await page.evaluate(
        () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
    };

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
    await waitForEngineIdle();
    await page.evaluate(() => {
      const sc = window.SugarCube || {};
      const engine = sc.Engine || window.Engine;
      const story = sc.Story || window.Story;
      if (story.has("Bedroom")) engine.play("Bedroom");
    });
    await page.waitForFunction(
      () => (window.SugarCube?.State || window.State)?.passage === "Bedroom",
      null,
      { timeout: 15000 },
    );
    await waitForEngineIdle();
    await page.waitForSelector("#CE-cheatExtended-version", { timeout: 10000 });
    await page.waitForTimeout(150);

    const badgeTransitions = report.badgeTransitions;
    const recordVersionBadge = async stage => {
      const sample = await page.evaluate(stageName => {
        const nodes = Array.from(document.querySelectorAll("#CE-cheatExtended-version"));
        return {
          stage: stageName,
          count: nodes.length,
          text: nodes[0]?.textContent?.trim() || "",
        };
      }, stage);
      badgeTransitions.push(sample);
      return sample;
    };
    await recordVersionBadge("bedroom-init");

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

    // Check 3b: Repaired UI Panels (CE_combatRestraint, CE_inventory_helper foodstuff list, CE_autoRepairClothes durability table)
    const panelsCheck = {};
    await page.click('#cheat_extended_options button[data-tab-id="combatRestraint"]');
    await page.waitForSelector("#CE_settingsDiv #CE_combatRestraintResult", { state: "attached", timeout: 10000 });
    panelsCheck.combatRestraint = await page.evaluate(() => {
      const div = document.getElementById("CE_settingsDiv");
      const checkboxes = div ? div.querySelectorAll('input[type="checkbox"]').length : 0;
      const simBtn = div
        ? Array.from(div.querySelectorAll("button")).find(b => (b.textContent || "").includes("Simulate"))
        : null;
      if (simBtn) simBtn.click();
      const preText = div?.querySelector("#CE_combatRestraintResult pre")?.textContent || "";
      let simulateJsonOk = false;
      try {
        const parsed = JSON.parse(preText);
        simulateJsonOk = Boolean(parsed && typeof parsed === "object");
      } catch {
        simulateJsonOk = false;
      }
      const errorCount = div ? div.querySelectorAll(".error, .error-view").length : 1;
      return {
        ok: Boolean(div) && checkboxes >= 18 && simulateJsonOk && errorCount === 0,
        checkboxCount: checkboxes,
        simulateJsonOk,
        errorCount,
      };
    });

    await page.click('#cheat_extended_options button[data-tab-id="voidCreate"]');
    await page.waitForSelector("#CE_settingsDiv #item_grid", { state: "attached", timeout: 10000 });
    panelsCheck.voidCreate = await page.evaluate(() => {
      const div = document.getElementById("CE_settingsDiv");
      const selects = div ? Array.from(div.querySelectorAll("select")) : [];
      const typeSelect = selects[0] || null;
      const typeOptionCount = typeSelect ? typeSelect.querySelectorAll("option").length : 0;
      const foodItemCount = div ? div.querySelectorAll("#item_grid .plant_item").length : 0;
      const errorCount = div ? div.querySelectorAll(".error, .error-view").length : 1;
      return {
        ok: Boolean(div) && typeOptionCount >= 1 && foodItemCount >= 1 && errorCount === 0,
        typeOptionCount,
        foodItemCount,
        errorCount,
      };
    });

    await page.click('#cheat_extended_options button[data-tab-id="pcRepair"]');
    await page.waitForSelector("#CE_settingsDiv table.dol-table", { state: "attached", timeout: 10000 });
    panelsCheck.pcRepair = await page.evaluate(() => {
      const div = document.getElementById("CE_settingsDiv");
      const rows = div ? Array.from(div.querySelectorAll("table.dol-table tbody tr")) : [];
      const hasPercentCells = rows.some(tr => (tr.textContent || "").includes("%"));
      const errorCount = div ? div.querySelectorAll(".error, .error-view").length : 1;
      return {
        ok: Boolean(div) && rows.length >= 1 && hasPercentCells && errorCount === 0,
        durabilityRowCount: rows.length,
        hasPercentCells,
        errorCount,
      };
    });

    report.panelsCheck = panelsCheck;
    const panelsOk = assertCondition(
      panelsCheck.combatRestraint.ok && panelsCheck.voidCreate.ok && panelsCheck.pcRepair.ok,
      `Repaired UI panels check failed: ${JSON.stringify(panelsCheck)}`,
      failures,
    );
    checks.push({
      name: "3b. Repaired UI Panels (Restraint / VoidCreate / AutoRepair)",
      passed: panelsOk,
      detail: `restraintCheckboxes=${panelsCheck.combatRestraint.checkboxCount}, foodItems=${panelsCheck.voidCreate.foodItemCount}, repairRows=${panelsCheck.pcRepair.durabilityRowCount}`,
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
    async function runSandboxedIsolationCycle(recipeKind, screenshotName) {
      const enter = await page.evaluate(selector => {
        const runner = window.setup.CEStoryRecipeRunner;
        const sandbox = window.setup.CEStorySandbox;
        const catalog = window.setup.CEStoryCatalog.EVENTS;
        const sc = window.SugarCube || {};
        const state = sc.State || window.State;
        const save = sc.Save || window.Save;
        const config = sc.Config || window.Config;
        const recipe =
          selector.kind === "chastity"
            ? catalog.find(e => e.eventId === "dol-0.5.13.8:chastity:passage:gwylan-chastity-removal-gold-3") ||
              catalog.find(e => e.eventId.startsWith("dol-0.5.13.8:chastity:passage:") && e.playabilityTier === "L2")
            : selector.kind === "captivity"
              ? catalog.find(
                  e => e.interactionForm === "captivity-ending" && e.playabilityTier === "L2" && e.trigger?.passage?.includes("Hopeless Cycle"),
                ) ||
                catalog.find(e => e.interactionForm === "captivity-ending" && e.playabilityTier === "L2")
              : null;

        const beforePassage = state.passage;
        const beforeGenitals = JSON.parse(JSON.stringify(state.variables.worn.genitals));
        const beforeHistoryTitles = Array.isArray(state.history) ? state.history.map(m => m?.title) : [];
        const beforeActiveIndex = Number.isInteger(state.activeIndex)
          ? state.activeIndex
          : (Number.isInteger(state.activeIdx) ? state.activeIdx : null);
        const beforeTurns = Number.isFinite(state.turns) ? state.turns : null;
        const beforeExpiredLength = Array.isArray(state.expired) ? state.expired.length : null;
        const beforeConfigAutosave = config?.saves ? config.saves.autosave : undefined;
        const beforeConfigIsAllowed = typeof config?.saves?.isAllowed === "function"
          ? config.saves.isAllowed("autosave")
          : undefined;
        const saveApiFrozen = Boolean(save && Object.isFrozen(save));
        const saveAutosaveFrozen = Boolean(save?.autosave && Object.isFrozen(save.autosave));
        const beforeAutosaveOk = typeof save?.autosave?.ok === "function" ? save.autosave.ok() : undefined;
        const beforeSaveOk = typeof save?.ok === "function" ? save.ok() : undefined;

        const res = runner.launch(recipe, selector.kind === "chastity" ? { mode: "sandbox" } : undefined);
        const sandboxPassage = state.passage;
        const activeDuring = sandbox.isActive();
        const barVisible = Boolean(document.getElementById("CE-story-sandbox-bar"));
        const domErrorsDuring = Array.from(document.querySelectorAll("#passages .error, #passages .error-view"))
          .map(el => el.textContent);

        const hasChastityDuring = typeof window.playerChastity === "function"
          ? Boolean(window.playerChastity())
          : Boolean(state.variables.worn?.genitals?.type?.includes("chastity"));

        const barCommitBtn = document.querySelector("#CE-story-sandbox-bar .CE-story-sandbox-commit");
        const stateInfo = sandbox.getState();
        const blockedCommit = selector.kind === "captivity" ? sandbox.commit({ confirmed: true }) : null;

        const configAutosaveDuring = config?.saves ? config.saves.autosave : undefined;
        const configIsAllowedAutosaveDuring = typeof config?.saves?.isAllowed === "function"
          ? config.saves.isAllowed("autosave")
          : undefined;
        const saveOkDuring = typeof save?.ok === "function" ? save.ok() : undefined;
        const saveAutosaveOkDuring = typeof save?.autosave?.ok === "function" ? save.autosave.ok() : undefined;
        let autosaveSaveResultDuring;
        if (typeof save?.autosave?.save === "function") {
          autosaveSaveResultDuring = save.autosave.save();
        } else {
          sandbox.validateSaveAttempt({ source: "autosave" });
          autosaveSaveResultDuring = false;
        }
        if ((sandbox.getState()?.saveWarningCount ?? 0) === 0) {
          sandbox.validateSaveAttempt({ source: "autosave" });
        }
        const saveWarningCountDuring = sandbox.getState()?.saveWarningCount ?? 0;

        return {
          eventId: recipe?.eventId,
          launchOk: Boolean(res?.ok),
          launchRes: res,
          activeDuring,
          barVisible,
          hasChastityDuring,
          domErrorsDuring,
          allowCommitState: stateInfo?.allowCommit,
          commitBtnDisabled: Boolean(barCommitBtn?.disabled),
          blockedCommitReason: blockedCommit?.reason,
          blockedCommitOk: blockedCommit?.ok,
          beforePassage,
          sandboxPassage,
          beforeGenitalsName: beforeGenitals?.name,
          beforeHistoryTitles,
          beforeActiveIndex,
          beforeTurns,
          beforeExpiredLength,
          beforeConfigAutosave,
          beforeConfigIsAllowed,
          saveApiFrozen,
          saveAutosaveFrozen,
          beforeAutosaveOk,
          beforeSaveOk,
          configAutosaveDuring,
          configIsAllowedAutosaveDuring,
          saveOkDuring,
          saveAutosaveOkDuring,
          autosaveSaveResultDuring,
          saveWarningCountDuring,
        };
      }, { kind: recipeKind });

      await waitForEngineIdle();
      await page.screenshot({ path: path.join(outputDir, screenshotName) });

      const afterExit = await page.evaluate(() => {
        const sandbox = window.setup.CEStorySandbox;
        const sc = window.SugarCube || {};
        const state = sc.State || window.State;
        const engine = sc.Engine || window.Engine;
        const save = sc.Save || window.Save;
        const config = sc.Config || window.Config;
        const exitRes = sandbox.exit();
        return {
          exitOk: Boolean(exitRes?.ok),
          activeAfter: sandbox.isActive(),
          afterPassage: state.passage,
          restoredGenitalsName: state.variables.worn?.genitals?.name,
          afterHistoryTitles: Array.isArray(state.history) ? state.history.map(m => m?.title) : [],
          afterActiveIndex: Number.isInteger(state.activeIndex)
            ? state.activeIndex
            : (Number.isInteger(state.activeIdx) ? state.activeIdx : null),
          afterTurns: Number.isFinite(state.turns) ? state.turns : null,
          afterExpiredLength: Array.isArray(state.expired) ? state.expired.length : null,
          afterConfigAutosave: config?.saves ? config.saves.autosave : undefined,
          afterConfigIsAllowed: typeof config?.saves?.isAllowed === "function"
            ? config.saves.isAllowed("autosave")
            : undefined,
          afterAutosaveOk: typeof save?.autosave?.ok === "function" ? save.autosave.ok() : undefined,
          afterSaveOk: typeof save?.ok === "function" ? save.ok() : undefined,
          forwardBlockedAfter: typeof engine?.forward === "function" ? engine.forward() === false : true,
        };
      });

      await waitForEngineIdle();
      const backNav = await page.evaluate(() => {
        const sc = window.SugarCube || {};
        const state = sc.State || window.State;
        const engine = sc.Engine || window.Engine;
        const backMovedAfter = typeof engine?.backward === "function" ? engine.backward() : false;
        return {
          backMovedAfter: Boolean(backMovedAfter),
          backPassageAfter: state.passage,
        };
      });
      if (backNav.backMovedAfter) {
        await waitForEngineIdle();
        await page.evaluate(expectedPassage => {
          const sc = window.SugarCube || {};
          const engine = sc.Engine || window.Engine;
          const state = sc.State || window.State;
          if (typeof engine?.forward === "function") engine.forward();
          if (state.passage !== expectedPassage && sc.Story?.has?.(expectedPassage)) {
            engine.play(expectedPassage);
          }
        }, enter.beforePassage);
        await waitForEngineIdle();
      }

      const evidence = {
        ...enter,
        ...afterExit,
        ...backNav,
        restoredPassage: afterExit.afterPassage === enter.beforePassage,
      };
      evidence.isolation = evaluateSandboxIsolation(evidence);
      return evidence;
    }

    // 4a. Chastity L2 passage in 沙盒试玩
    const chastityEvidence = await runSandboxedIsolationCycle("chastity", "03-sandbox-chastity.png");
    report.playthroughs.chastity = chastityEvidence;
    const chastityOk = assertCondition(
      chastityEvidence.launchOk &&
        chastityEvidence.activeDuring &&
        chastityEvidence.barVisible &&
        chastityEvidence.hasChastityDuring &&
        chastityEvidence.domErrorsDuring.length === 0 &&
        chastityEvidence.restoredPassage &&
        chastityEvidence.restoredGenitalsName === chastityEvidence.beforeGenitalsName &&
        chastityEvidence.isolation.passed,
      `Chastity L2 sandbox check failed: ${JSON.stringify(chastityEvidence)}`,
      failures,
    );
    checks.push({
      name: "4a. Chastity L2 Sandbox & Auto-Equip",
      passed: chastityOk,
      detail: `${chastityEvidence.eventId}, restoredPassage=${chastityEvidence.restoredPassage}, chastityDuring=${chastityEvidence.hasChastityDuring}, restored=${chastityEvidence.restoredGenitalsName}, isolation=${chastityEvidence.isolation.passed}`,
    });

    // 4b. Fishing L2 passage & pool-pin in 沙盒试玩
    const fishingPlay = await page.evaluate(() => {
      const runner = window.setup.CEStoryRecipeRunner;
      const sandbox = window.setup.CEStorySandbox;
      const catalog = window.setup.CEStoryCatalog.EVENTS;
      const state = (window.SugarCube?.State || window.State);
      const beforePassage1 = state.passage;
      const spotRecipe = catalog.find(e => e.groupId === "occupation:fishing" && e.trigger?.kind === "passage" && e.playabilityTier === "L2");
      const spotRes = runner.launch(spotRecipe, { mode: "sandbox" });
      const spotErrors = Array.from(document.querySelectorAll("#passages .error, #passages .error-view")).map(el => el.textContent);
      const exit1 = sandbox.exit();
      const spotRestoredPassage = state.passage === beforePassage1;

      const beforePassage2 = state.passage;
      const poolRecipe = catalog.find(e => e.groupId === "occupation:fishing" && e.trigger?.kind === "pool-pin" && e.playabilityTier === "L2");
      const poolRes = poolRecipe ? runner.launch(poolRecipe, { mode: "sandbox" }) : { ok: false, reason: "missing-fishing-pool-pin" };
      const poolErrors = Array.from(document.querySelectorAll("#passages .error, #passages .error-view")).map(el => el.textContent);
      const exit2 = sandbox.isActive() ? sandbox.exit() : { ok: true };
      const poolRestoredPassage = state.passage === beforePassage2;
      return {
        spotId: spotRecipe?.eventId,
        spotRestoredPassage,
        spotOk: Boolean(spotRes?.ok) && spotErrors.length === 0 && Boolean(exit1?.ok) && spotRestoredPassage,
        poolId: poolRecipe?.eventId,
        poolRestoredPassage,
        poolOk: Boolean(poolRes?.ok) && poolErrors.length === 0 && Boolean(exit2?.ok) && poolRestoredPassage,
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
      detail: `spot=${fishingPlay.spotId}, pool=${fishingPlay.poolId}, restored=${fishingPlay.spotRestoredPassage && fishingPlay.poolRestoredPassage}`,
    });

    // 4c. Captivity / Hopeless Cycle L2 (allowCommit: false + exit safety + history/autosave)
    const captivityEvidence = await runSandboxedIsolationCycle("captivity", "04-sandbox-captivity.png");
    report.playthroughs.captivity = captivityEvidence;
    const captivityOk = assertCondition(
      captivityEvidence.launchOk &&
        captivityEvidence.allowCommitState === false &&
        captivityEvidence.commitBtnDisabled &&
        captivityEvidence.blockedCommitOk === false &&
        captivityEvidence.domErrorsDuring.length === 0 &&
        captivityEvidence.restoredPassage &&
        captivityEvidence.isolation.passed,
      `Captivity/Hopeless Cycle check failed: ${JSON.stringify(captivityEvidence)}`,
      failures,
    );
    checks.push({
      name: "4c. Captivity / Ending L2 allowCommit Guard",
      passed: captivityOk,
      detail: `${captivityEvidence.eventId}, restoredPassage=${captivityEvidence.restoredPassage}, allowCommit=${captivityEvidence.allowCommitState}, commitBtnDisabled=${captivityEvidence.commitBtnDisabled}, isolation=${captivityEvidence.isolation.passed}`,
    });

    // 4d. Widget L2 + 4e. Fail-Closed Pool-Pin + 4f. Live R2/R3 confirmation summary
    const advancedChecks = await page.evaluate(() => {
      const runner = window.setup.CEStoryRecipeRunner;
      const sandbox = window.setup.CEStorySandbox;
      const catalog = window.setup.CEStoryCatalog.EVENTS;
      const state = (window.SugarCube?.State || window.State);

      const beforeWidgetPassage = state.passage;
      const widgetRecipe = catalog.find(e => e.trigger?.kind === "widget" && e.playabilityTier === "L2");
      const widgetRes = widgetRecipe ? runner.launch(widgetRecipe, { mode: "sandbox" }) : { ok: false };
      const widgetErrors = Array.from(document.querySelectorAll("#passages .error, #passages .error-view")).map(el => el.textContent);
      const widgetExit = sandbox.isActive() ? sandbox.exit() : { ok: true };
      const widgetRestoredPassage = state.passage === beforeWidgetPassage;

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
        widgetRestoredPassage,
        widgetOk: Boolean(widgetRes?.ok) && widgetErrors.length === 0 && Boolean(widgetExit?.ok) && widgetRestoredPassage && !sandbox.isActive(),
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

    await recordVersionBadge("after-sandbox-cycles");

    await waitForEngineIdle();

    // 4g. Outside recipe condition (top-level setup.outside & nested setup.location.outside)
    const outsideCheck = await page.evaluate(() => {
      const runner = window.setup.CEStoryRecipeRunner;
      const sandbox = window.setup.CEStorySandbox;
      const catalog = window.setup.CEStoryCatalog.EVENTS;
      const state = window.SugarCube?.State || window.State;

      function runOutsideProbe(recipe) {
        if (!recipe) return { ok: false, reason: "recipe-not-found" };
        const beforePassage = state.passage;
        const beforeOutside = state.variables.outside;
        const inspectRes = runner.inspect(recipe, { mode: "sandbox" });
        const inspectHasOutside = Boolean(inspectRes?.writes?.some(w => w.path === "V.outside" && w.value === 1));
        const launchRes = runner.launch(recipe, { mode: "sandbox" });
        const duringOutside = state.variables.outside;
        const appliedWrites = Array.isArray(launchRes?.writes) ? launchRes.writes : launchRes?.appliedWrites;
        const appliedHasOutside = Boolean(appliedWrites?.some(w => w.path === "V.outside" && w.value === 1));
        const domErrors = Array.from(document.querySelectorAll("#passages .error, #passages .error-view")).map(el => el.textContent);
        const exitRes = sandbox.isActive() ? sandbox.exit() : { ok: false };
        const afterPassage = state.passage;
        const afterOutside = state.variables.outside;
        return {
          eventId: recipe.eventId,
          ok:
            inspectHasOutside &&
            Boolean(launchRes?.ok) &&
            appliedHasOutside &&
            duringOutside === 1 &&
            domErrors.length === 0 &&
            Boolean(exitRes?.ok) &&
            afterPassage === beforePassage &&
            afterOutside === beforeOutside &&
            !sandbox.isActive(),
          inspectHasOutside,
          appliedHasOutside,
          beforeOutside,
          duringOutside,
          afterOutside,
          restoredPassage: afterPassage === beforePassage,
          domErrors,
        };
      }

      const topLevelRecipe =
        catalog.find(e => e.eventId === "dol-0.5.13.8:passage:farm-work") ||
        catalog.find(e => e.setup?.outside === 1 && e.playabilityTier === "L2" && e.trigger?.kind === "passage");
      const locationNestedRecipe =
        catalog.find(e => e.eventId === "dol-0.5.13.8:passage:fishing-moor-hawk-hunt") ||
        catalog.find(e => e.setup?.location?.outside === 1 && e.playabilityTier === "L2" && e.trigger?.kind === "passage");

      const topLevel = runOutsideProbe(topLevelRecipe);
      const locationNested = runOutsideProbe(locationNestedRecipe);
      return {
        topLevel,
        locationNested,
        topLevelOk: Boolean(topLevel.ok),
        locationNestedOk: Boolean(locationNested.ok),
      };
    });
    report.playthroughs.outside = outsideCheck;
    const outsideOk = assertCondition(
      outsideCheck.topLevelOk && outsideCheck.locationNestedOk,
      `Outside recipe condition check failed: ${JSON.stringify(outsideCheck)}`,
      failures,
    );
    checks.push({
      name: "4g. Outside Recipe Condition Effect & Restore",
      passed: outsideOk,
      detail: `topLevel=${outsideCheck.topLevel?.eventId}(${outsideCheck.topLevelOk}), nested=${outsideCheck.locationNested?.eventId}(${outsideCheck.locationNestedOk})`,
    });

    // 4h & 4i. Clothing Shop portable-wardrobe blocking + singleton #CE-cheatExtended-version badge across transitions
    await waitForEngineIdle();
    const shopEntered = await page.evaluate(() => {
      const sc = window.SugarCube || {};
      const story = sc.Story || window.Story;
      const engine = sc.Engine || window.Engine;
      const state = sc.State || window.State;
      const hasShop = Boolean(story?.has?.("Clothing Shop"));
      if (hasShop) engine.play("Clothing Shop");
      return { hasShop, passageAfterPlay: state.passage };
    });
    if (shopEntered.hasShop) {
      await page.waitForFunction(
        () => (window.SugarCube?.State || window.State)?.passage === "Clothing Shop",
        null,
        { timeout: 10000 },
      );
      await waitForEngineIdle();
    }
    await recordVersionBadge("clothing-shop");

    const shopPrep = await page.evaluate(() => {
      const state = window.SugarCube?.State || window.State;
      const wardrobeLocationBefore = state.variables.wardrobe_location;
      const atShopBeforeOpen = state.passage === "Clothing Shop";
      window.__cePwProbe = { settled: false, error: null, wardrobeLocationBefore };
      Promise.resolve(window.setup?.CEPortableWardrobe?.open({ entry: "ce" })).then(
        () => {
          window.__cePwProbe.settled = true;
        },
        err => {
          window.__cePwProbe.error = String(err?.message || err);
          window.__cePwProbe.settled = true;
        },
      );
      return { atShopBeforeOpen, wardrobeLocationBefore };
    });

    let swalModalText = "";
    try {
      await page.waitForFunction(
        () => Boolean(document.querySelector(".swal2-confirm")) || Boolean(window.__cePwProbe?.settled),
        null,
        { timeout: 3000 },
      );
      const hasSwalConfirm = await page.evaluate(() => {
        const confirmBtn = document.querySelector(".swal2-confirm");
        if (!confirmBtn) return null;
        const title = document.querySelector(".swal2-title")?.textContent || "";
        const body = document.querySelector(".swal2-html-container")?.textContent || "";
        return `${title}: ${body}`;
      });
      if (hasSwalConfirm !== null) {
        swalModalText = hasSwalConfirm;
        await page.click(".swal2-confirm");
      }
      await page.waitForFunction(() => Boolean(window.__cePwProbe?.settled), null, { timeout: 5000 });
    } catch {
      // Handled via assertions below if probe did not settle cleanly.
    }

    const clothingShopBlock = await page.evaluate(
      ({ hasShop, atShopBeforeOpen, wardrobeLocationBefore, modalText }) => {
        const state = window.SugarCube?.State || window.State;
        const overlay = document.getElementById("customOverlay");
        const overlayOpened = Boolean(
          overlay &&
            !overlay.classList.contains("hidden") &&
            overlay.getAttribute("data-overlay") === "CEportableWardrobe",
        );
        return {
          storyHasShop: hasShop,
          atShopBeforeOpen,
          wardrobeActiveAfterOpen: Boolean(window.setup?.CEPortableWardrobe?.active),
          overlayOpened,
          stayedInShop: state.passage === "Clothing Shop",
          wardrobeLocationUnchanged: state.variables.wardrobe_location === wardrobeLocationBefore,
          probeSettled: Boolean(window.__cePwProbe?.settled),
          probeError: window.__cePwProbe?.error || null,
          swalModalText: modalText,
        };
      },
      {
        hasShop: shopEntered.hasShop,
        atShopBeforeOpen: shopPrep.atShopBeforeOpen,
        wardrobeLocationBefore: shopPrep.wardrobeLocationBefore,
        modalText: swalModalText,
      },
    );
    report.clothingShopBlock = clothingShopBlock;

    await waitForEngineIdle();
    await page.evaluate(() => {
      const sc = window.SugarCube || {};
      const story = sc.Story || window.Story;
      const engine = sc.Engine || window.Engine;
      if (story?.has?.("Bedroom")) engine.play("Bedroom");
    });
    await page.waitForFunction(
      () => (window.SugarCube?.State || window.State)?.passage === "Bedroom",
      null,
      { timeout: 10000 },
    );
    await waitForEngineIdle();
    await recordVersionBadge("return-bedroom");

    // 4j. Vanilla Cheats Overlay <<numberStepper>> Round-Trip After Sandbox & Rollback
    async function probeVanillaCheatsStepper() {
      await page.evaluate(() => {
        if (Array.isArray(window.Errors?.log)) window.Errors.log.length = 0;
        const wikifier = window.SugarCube?.Wikifier || window.Wikifier;
        wikifier.wikifyEval('<<overlayReplace "cheats">>');
      });
      await waitTwoRafs();
      const res = await page.evaluate(() => {
        const sc = window.SugarCube || {};
        const state = sc.State || window.State;
        const overlay = document.getElementById("customOverlay");
        const steppers = overlay ? overlay.querySelectorAll(".numberStepperContainer") : [];
        const firstBtn = overlay ? overlay.querySelector(".numberStepperContainer button.numberStepper") : null;
        let clickError = null;
        if (firstBtn) {
          try {
            firstBtn.click();
          } catch (err) {
            clickError = err?.stack || err?.message || String(err);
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
        const hasIllegalInvocation = /Illegal invocation|cannot execute macro <<numberStepper>>/i.test(overlayText)
          || overlayErrors.some(e => /Illegal invocation|numberStepper/i.test(e))
          || dolErrorsLog.some(e => /Illegal invocation|numberStepper/i.test(e));
        const hasStepperCache = Boolean(state?.temporary?.stepperStaticElements?.goToMin?.jquery);
        if (typeof window.closeOverlay === "function") {
          try { window.closeOverlay(); } catch {}
        } else if (overlay) {
          overlay.classList.add("hidden");
        }
        return {
          stepperCount: steppers.length,
          clickedStepperButton: Boolean(firstBtn) && !clickError,
          clickError,
          overlayErrors,
          dolErrorsLog,
          hasIllegalInvocation,
          hasStepperCache,
        };
      });
      await waitTwoRafs();
      return res;
    }

    const cheatsInitial = await probeVanillaCheatsStepper();
    const birthRun = await page.evaluate(() => {
      const runner = window.setup.CEStoryRecipeRunner;
      const events = window.setup.CEStoryCatalog.EVENTS;
      const recipe = events.find(e => e.eventId === "dol-0.5.13.8:passage:pregnancy-birth-prison");
      if (!recipe) return { launchOk: false, reason: "missing-birth-recipe" };
      const res = runner.launch(recipe, { mode: "sandbox" });
      return { launchOk: Boolean(res?.ok), reason: res?.reason || null };
    });
    await waitForEngineIdle();
    await waitTwoRafs();

    let birthStepsCompleted = 0;
    const birthStepErrors = [];
    const birthVisited = [];
    if (birthRun.launchOk) {
      for (let s = 1; s <= 10; s += 1) {
        const curState = await page.evaluate(() => {
          const state = window.SugarCube?.State || window.State;
          const errNodes = Array.from(document.querySelectorAll("#passages .error, #passages .error-view"));
          const container = document.querySelector("#passages .passage") || document.querySelector("#passages");
          const links = Array.from((container || document).querySelectorAll("a.link-internal, a.macro-link, a[data-passage]"))
            .filter(el => !el.closest("#exportWarning, #customOverlayContainer, #debugOverlay, #CE-story-sandbox-bar, .hidden"))
            .filter(el => !el.closest(".no-numberify") && !/^random name$/i.test((el.textContent || "").trim()));
          const nextEl = links.find(el => el.hasAttribute("data-passage") && el.getAttribute("data-passage") !== state.passage)
            || links[0]
            || null;
          const passage = state?.passage || null;
          const text = String(container?.innerText ?? container?.textContent ?? "");
          const errors = errNodes.map(el => String(el.textContent || "").trim()).filter(Boolean);
          const hasNoLinksErr = /has no usable links|Error Pregnancy Object not found/i.test(text);
          if (errors.length === 0 && !hasNoLinksErr && nextEl) {
            const target = nextEl.getAttribute("data-passage") || (nextEl.textContent || "").trim();
            nextEl.click();
            return { ok: true, passage, clicked: target, endReached: false };
          }
          return { ok: errors.length === 0 && !hasNoLinksErr, passage, errors, hasNoLinksErr, endReached: true };
        });
        birthVisited.push(curState.passage);
        if (!curState.ok) {
          birthStepErrors.push(curState);
          break;
        }
        if (curState.endReached) break;
        birthStepsCompleted += 1;
        await waitForEngineIdle();
        await waitTwoRafs();
        if (curState.clicked === "Prison Cell") break;
      }
      await page.evaluate(() => {
        if (window.setup.CEStorySandbox.isActive()) window.setup.CEStorySandbox.exit();
      });
      await waitForEngineIdle();
      await waitTwoRafs();
    }
    const cheatsAfterSandbox = await probeVanillaCheatsStepper();

    // Trigger a fail-closed Live rollback and re-open <<cheats>>
    await page.evaluate(() => {
      const runner = window.setup.CEStoryRecipeRunner;
      const events = window.setup.CEStoryCatalog.EVENTS;
      const commented = events.find(e => e.sourceCommentedOut === true);
      if (commented) {
        try {
          runner.launch(commented, { mode: "live", confirmRisk: () => true, confirmChastityEquip: () => true });
        } catch {}
      }
    });
    await waitForEngineIdle();
    await waitTwoRafs();
    const cheatsAfterLiveRollback = await probeVanillaCheatsStepper();

    const cheatsStepperRoundTrip = {
      ok: Boolean(
        cheatsInitial.stepperCount > 0 &&
          cheatsInitial.hasStepperCache &&
          !cheatsInitial.hasIllegalInvocation &&
          cheatsInitial.overlayErrors.length === 0 &&
          birthRun.launchOk &&
          birthStepsCompleted >= 4 &&
          birthStepErrors.length === 0 &&
          cheatsAfterSandbox.stepperCount > 0 &&
          cheatsAfterSandbox.clickedStepperButton &&
          !cheatsAfterSandbox.hasIllegalInvocation &&
          cheatsAfterSandbox.overlayErrors.length === 0 &&
          cheatsAfterSandbox.dolErrorsLog.length === 0 &&
          cheatsAfterLiveRollback.stepperCount > 0 &&
          !cheatsAfterLiveRollback.hasIllegalInvocation &&
          cheatsAfterLiveRollback.overlayErrors.length === 0 &&
          cheatsAfterLiveRollback.dolErrorsLog.length === 0,
      ),
      initial: cheatsInitial,
      birthLaunchOk: birthRun.launchOk,
      birthStepsCompleted,
      birthVisited,
      birthStepErrors,
      afterSandbox: cheatsAfterSandbox,
      afterLiveRollback: cheatsAfterLiveRollback,
    };
    report.playthroughs.cheatsStepperRoundTrip = cheatsStepperRoundTrip;

    const additionalGates = evaluateAdditionalSmokeGates({
      outsideCheck,
      panelsCheck,
      badgeTransitions,
      clothingShopBlock,
      cheatsStepperRoundTrip,
    });

    const cheatsOk = assertCondition(
      cheatsStepperRoundTrip.ok,
      `Vanilla <<cheats>> <<numberStepper>> round-trip check failed: ${JSON.stringify(cheatsStepperRoundTrip)}`,
      failures,
    );
    checks.push({
      name: "4j. Vanilla Cheats <<numberStepper>> Round-Trip & Prison Birth Playthrough",
      passed: cheatsOk,
      detail: `initialSteppers=${cheatsInitial.stepperCount}, birthSteps=${birthStepsCompleted}, afterSandbox=${cheatsAfterSandbox.stepperCount} (illegal=${cheatsAfterSandbox.hasIllegalInvocation}), afterRollback=${cheatsAfterLiveRollback.stepperCount}`,
    });

    const shopBlockOk = assertCondition(
      clothingShopBlock.storyHasShop &&
        clothingShopBlock.atShopBeforeOpen &&
        clothingShopBlock.probeSettled &&
        !clothingShopBlock.probeError &&
        clothingShopBlock.wardrobeActiveAfterOpen === false &&
        clothingShopBlock.overlayOpened === false &&
        clothingShopBlock.stayedInShop &&
        clothingShopBlock.wardrobeLocationUnchanged,
      `Clothing Shop portable-wardrobe blocking failed: ${JSON.stringify(clothingShopBlock)}`,
      failures,
    );
    checks.push({
      name: "4h. Clothing Shop Portable-Wardrobe Block",
      passed: shopBlockOk,
      detail: `stayedInShop=${clothingShopBlock.stayedInShop}, active=${clothingShopBlock.wardrobeActiveAfterOpen}, overlayOpened=${clothingShopBlock.overlayOpened}`,
    });

    const badgeSingletonOk = assertCondition(
      badgeTransitions.length >= 4 &&
        badgeTransitions.every(sample => sample.count === 1 && sample.text.length > 0) &&
        additionalGates.passed,
      `Version badge singleton or additional smoke gate failed: ${JSON.stringify({ badgeTransitions, reasons: additionalGates.reasons })}`,
      failures,
    );
    checks.push({
      name: "4i. Singleton #CE-cheatExtended-version Badge Across Transitions",
      passed: badgeSingletonOk,
      detail: badgeTransitions.map(s => `${s.stage}:${s.count}`).join(", "),
    });

    // 4k. Full Interactive Yanling E2E (Menu consolidation, 5 Switches, Onboarding, Builder+Undo, Sidebar, Auto-Guard+Sandbox, Share+Code+XSS)
    const yanlingInteractive = await runYanlingInteractiveChecks(page, {
      outputDir,
      waitForEngineIdle,
      waitTwoRafs,
    });
    report.yanlingInteractive = yanlingInteractive;
    const yanlingOk = assertCondition(
      yanlingInteractive.passed,
      `Yanling interactive E2E gate failed: ${JSON.stringify(yanlingInteractive.reasons)}`,
      failures,
    );
    checks.push({
      name: "4k. Yanling Unified Workbench, Sidebar, Auto-Guard & 5 Switches",
      passed: yanlingOk,
      detail: `switches=${yanlingInteractive.menuAndSwitches?.checkboxCount}, presets=${yanlingInteractive.onboardingAndPresets?.presetDomainTotalCount}, builderUndo=${yanlingInteractive.builderAndUndo?.restoredExactState}, sidebarRefresh=${yanlingInteractive.sidebarLightView?.watcherRefreshed}, guardSandboxPause=${yanlingInteractive.autoGuardLifecycle?.zeroMutationInSandbox}, shareCodeXss=${yanlingInteractive.shareAndCode?.xssBlockedAndZeroInjectedImg}`,
    });

    // Check 5: Console, HTTP Error & PageError gate
    const nonAssetErrors = consoleErrorEntries.filter(item => !isIgnorableAssetConsoleError(item.text, item.url));
    const blockingErrors = nonAssetErrors
      .filter(item => isBlockingConsoleError(item.text, item.url))
      .map(item => item.entry);
    report.console = {
      totalLines: consoleLogs.length,
      pageErrorCount: pageErrors.length,
      pageErrors,
      nonAssetErrorCount: nonAssetErrors.length,
      blockingErrorCount: blockingErrors.length,
      blockingErrors,
      httpErrorCount: httpErrors.length,
      httpErrors,
      requestFailureCount: requestFailures.length,
      requestFailures,
      dialogs,
    };
    const consoleOk = assertCondition(
      pageErrors.length === 0 &&
        blockingErrors.length === 0 &&
        httpErrors.length === 0 &&
        requestFailures.length === 0,
      `Browser errors detected: pageErrors=${JSON.stringify(pageErrors)}, blocking=${JSON.stringify(blockingErrors)}, httpErrors=${JSON.stringify(httpErrors)}, requestFailures=${JSON.stringify(requestFailures)}`,
      failures,
    );
    checks.push({
      name: "5. Console & PageError Gate",
      passed: consoleOk,
      detail: `pageErrors=${pageErrors.length}, blockingConsoleErrors=${blockingErrors.length}, httpErrors=${httpErrors.length}, requestFailures=${requestFailures.length}, dialogs=${dialogs.length}`,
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
