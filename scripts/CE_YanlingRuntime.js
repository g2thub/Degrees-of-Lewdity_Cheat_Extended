/**
 * Safe execution engine, lightweight variable snapshotter, change-summary builder,
 * and single-step Undo runtime for declarative Action Yanling (动作言灵).
 */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        let installed = false;
        let instance = null;
        const mount = () => {
            if (!target.setup || (typeof target.setup !== "object" && typeof target.setup !== "function")) return false;
            if (!Object.isExtensible(target.setup)) return false;
            instance ||= pluginApi.createRuntime({ host: target });
            target.setup.CEYanlingRuntime = Object.assign(instance, {
                createRuntime: pluginApi.createRuntime,
                compareValues: pluginApi.compareValues,
                cloneValue: pluginApi.cloneValue,
                readDotPath: pluginApi.readDotPath,
                restoreDotPath: pluginApi.restoreDotPath,
            });
            instance.installGuardHooks(target);
            installed = true;
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const ns = ".CEYanlingRuntimeRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + ns, retry);
        };
        target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const FORBIDDEN_SEGMENTS = new Set([
        "__proto__",
        "constructor",
        "prototype",
        "__defineGetter__",
        "__defineSetter__",
        "__lookupGetter__",
        "__lookupSetter__",
    ]);
    const VALID_GUARD_OPS = new Set([">", ">=", "<", "<=", "=", "!="]);
    const GUARD_OP_ALIASES = Object.freeze({
        "==": "=",
        "===": "=",
        "≠": "!=",
        "!==": "!=",
        "<>": "!=",
        "≥": ">=",
        "≤": "<=",
    });

    function normalizeOp(rawOp, schema) {
        if (schema && typeof schema.normalizeConditionOperator === "function") {
            return schema.normalizeConditionOperator(rawOp);
        }
        if (typeof rawOp !== "string") return "";
        const trimmed = rawOp.trim();
        if (!trimmed) return "";
        const mapped = Object.prototype.hasOwnProperty.call(GUARD_OP_ALIASES, trimmed)
            ? GUARD_OP_ALIASES[trimmed]
            : trimmed;
        return VALID_GUARD_OPS.has(mapped) ? mapped : "";
    }

    function toComparableNumber(val) {
        if (typeof val === "number") return Number.isFinite(val) ? val : null;
        if (typeof val === "boolean") return val ? 1 : 0;
        if (typeof val === "string") {
            const trimmed = val.trim();
            if (!trimmed) return null;
            const num = Number(trimmed);
            return Number.isFinite(num) ? num : null;
        }
        return null;
    }

    function compareValues(actual, rawOp, expected, schema) {
        const op = normalizeOp(rawOp, schema);
        if (!op) return false;
        if (actual === undefined || actual === null || expected === undefined || expected === null) {
            return false;
        }
        const aNum = toComparableNumber(actual);
        const eNum = toComparableNumber(expected);
        if (aNum !== null && eNum !== null) {
            if (op === ">") return aNum > eNum;
            if (op === ">=") return aNum >= eNum;
            if (op === "<") return aNum < eNum;
            if (op === "<=") return aNum <= eNum;
            if (op === "=") return aNum === eNum;
            if (op === "!=") return aNum !== eNum;
            return false;
        }
        // If one side is numeric and the other is a non-numeric string, only equality/inequality apply safely
        const aStr = String(actual).trim();
        const eStr = String(expected).trim();
        if (op === "=") return aStr === eStr;
        if (op === "!=") return aStr !== eStr;
        if (aNum !== null || eNum !== null) return false;
        if (op === ">") return aStr > eStr;
        if (op === ">=") return aStr >= eStr;
        if (op === "<") return aStr < eStr;
        if (op === "<=") return aStr <= eStr;
        return false;
    }

    function extractConditionMetric(cond, schema) {
        if (schema && typeof schema.extractConditionMetricRef === "function") {
            return schema.extractConditionMetricRef(cond);
        }
        if (!cond || typeof cond !== "object") return { metricId: "", params: {} };
        if (cond.metric && typeof cond.metric === "object") {
            return {
                metricId: typeof cond.metric.metricId === "string" ? cond.metric.metricId.trim() : "",
                params: cond.metric.params && typeof cond.metric.params === "object" ? cond.metric.params : {},
            };
        }
        return {
            metricId: typeof cond.metricId === "string" ? cond.metricId.trim() : "",
            params: cond.params && typeof cond.params === "object" ? cond.params : {},
        };
    }

    function getHostState(host) {
        if (!host || typeof host !== "object") return null;
        return host.SugarCube?.State || host.State || null;
    }

    function getHostVars(host) {
        if (!host || typeof host !== "object") return null;
        const stateObj = getHostState(host);
        if (stateObj && typeof stateObj.variables === "object" && stateObj.variables !== null) {
            return stateObj.variables;
        }
        if (host.V && typeof host.V === "object") {
            return host.V;
        }
        return null;
    }

    function cloneValue(value, seen) {
        if (value === null || value === undefined) return value;
        const type = typeof value;
        if (type !== "object") return value;
        const map = seen || new WeakMap();
        if (map.has(value)) return map.get(value);
        if (value instanceof Date) return new Date(value.getTime());
        if (Array.isArray(value)) {
            const arr = [];
            map.set(value, arr);
            for (let i = 0; i < value.length; i++) {
                arr[i] = cloneValue(value[i], map);
            }
            return arr;
        }
        const out = {};
        map.set(value, out);
        for (const key of Object.keys(value)) {
            out[key] = cloneValue(value[key], map);
        }
        return out;
    }

    function parseVSegments(dotPath) {
        if (typeof dotPath !== "string" || !dotPath.startsWith("V.")) return null;
        const segs = dotPath.slice(2).split(".").filter(Boolean);
        if (segs.length === 0) return null;
        if (segs.some(seg => FORBIDDEN_SEGMENTS.has(seg))) return null;
        return segs;
    }

    function readDotPath(host, dotPath) {
        const V = getHostVars(host);
        const segs = parseVSegments(dotPath);
        if (!V || !segs) {
            return { ok: false, existed: false, value: undefined, missingAt: 0 };
        }
        let cur = V;
        for (let i = 0; i < segs.length - 1; i++) {
            const seg = segs[i];
            if (cur === null || cur === undefined || typeof cur !== "object" || !Object.prototype.hasOwnProperty.call(cur, seg)) {
                return { ok: true, existed: false, value: undefined, missingAt: i };
            }
            cur = cur[seg];
        }
        const leaf = segs[segs.length - 1];
        if (cur === null || cur === undefined || typeof cur !== "object" || !Object.prototype.hasOwnProperty.call(cur, leaf)) {
            return { ok: true, existed: false, value: undefined, missingAt: segs.length - 1 };
        }
        return { ok: true, existed: true, value: cloneValue(cur[leaf]), missingAt: -1 };
    }

    function restoreDotPath(host, dotPath, snapshot) {
        const V = getHostVars(host);
        const segs = parseVSegments(dotPath);
        if (!V || !segs || !snapshot) return false;

        if (!snapshot.existed) {
            const deleteIndex = typeof snapshot.missingAt === "number" && snapshot.missingAt >= 0
                ? snapshot.missingAt
                : segs.length - 1;
            let cur = V;
            for (let i = 0; i < deleteIndex; i++) {
                const seg = segs[i];
                if (!cur || typeof cur !== "object" || !Object.prototype.hasOwnProperty.call(cur, seg)) {
                    return true;
                }
                cur = cur[seg];
            }
            if (cur && typeof cur === "object") {
                delete cur[segs[deleteIndex]];
            }
            return true;
        }

        let cur = V;
        for (let i = 0; i < segs.length - 1; i++) {
            const seg = segs[i];
            if (!cur[seg] || typeof cur[seg] !== "object") {
                cur[seg] = /^\d+$/.test(segs[i + 1]) ? [] : {};
            }
            cur = cur[seg];
        }
        cur[segs[segs.length - 1]] = cloneValue(snapshot.value);
        return true;
    }

    function createRuntime(options = {}) {
        const defaultHost = options.host || (typeof window !== "undefined" ? window : globalThis);
        let undoBuffer = null;
        let lastResult = null;
        const listeners = new Set();

        // Auto-Guard scheduler state
        let passageTurnId = 0;
        const firedInPassage = new Set();
        let guardRunInFlight = false;
        let lastGuardFired = null;
        let dailyHookRegistered = false;
        const registeredDailyHosts = new WeakSet();

        function resolveHost(overrideHost) {
            return overrideHost || defaultHost;
        }

        function resolveSchema(host) {
            return options.schema || host?.setup?.CEYanlingSchema || null;
        }

        function resolveRegistry(host) {
            return options.registry || host?.setup?.CEYanlingRegistry || null;
        }

        function resolveCodeRunner(host) {
            return options.codeRunner || host?.setup?.CEYanlingCodeRunner || null;
        }

        function resolveStore(host, overrideStore) {
            return overrideStore || options.store || host?.setup?.CEYanlingStore || null;
        }

        function isSandboxActive(host) {
            return Boolean(host?.setup?.CEStorySandbox?.isActive?.());
        }

        function canRegisterGuard(item, overrideHost) {
            const host = resolveHost(overrideHost);
            const schema = resolveSchema(host);
            const registry = resolveRegistry(host);
            const codeRunner = resolveCodeRunner(host);
            if (!item || typeof item !== "object" || item.kind !== "guard") return false;
            if (item.source !== undefined || item.codeMode !== undefined || item.highRisk === true) return false;
            if (schema && typeof schema.canUseInAutoGuard === "function" && !schema.canUseInAutoGuard(item, registry)) {
                return false;
            }
            if (codeRunner && typeof codeRunner.canUseInAutoGuard === "function" && !codeRunner.canUseInAutoGuard(item)) {
                return false;
            }
            if (schema && typeof schema.validateYanling === "function") {
                const check = schema.validateYanling(item, registry);
                if (!check.ok) return false;
            }
            return true;
        }

        function evaluateCondition(cond, overrideHost) {
            const host = resolveHost(overrideHost);
            const schema = resolveSchema(host);
            const registry = resolveRegistry(host);
            const op = normalizeOp(cond?.op, schema);
            const metricRef = extractConditionMetric(cond, schema);
            if (!cond || typeof cond !== "object" || !metricRef.metricId || !op) {
                return {
                    ok: false,
                    matched: false,
                    missing: true,
                    metricId: metricRef.metricId,
                    op,
                    actual: undefined,
                    display: "—",
                    expected: cond?.value,
                    error: "条件配置无效",
                };
            }
            if (!registry || typeof registry.readMetric !== "function") {
                return {
                    ok: false,
                    matched: false,
                    missing: true,
                    metricId: metricRef.metricId,
                    op,
                    actual: undefined,
                    display: "—",
                    expected: cond.value,
                    error: "可读指标注册表未就绪",
                };
            }
            let reading = null;
            try {
                reading = registry.readMetric(metricRef, host);
            } catch (err) {
                return {
                    ok: false,
                    matched: false,
                    missing: true,
                    metricId: metricRef.metricId,
                    op,
                    actual: undefined,
                    display: "—",
                    expected: cond.value,
                    error: String(err?.message || err || "指标读取异常"),
                };
            }
            if (!reading || reading.ok === false || reading.missing) {
                const out = {
                    ok: Boolean(reading && reading.ok !== false),
                    matched: false,
                    missing: true,
                    metricId: metricRef.metricId,
                    op,
                    actual: undefined,
                    display: reading?.display ?? "—",
                    expected: cond.value,
                };
                if (reading?.error) out.error = reading.error;
                return out;
            }
            const matched = compareValues(reading.value, op, cond.value, schema);
            return {
                ok: true,
                matched,
                missing: false,
                metricId: metricRef.metricId,
                op,
                actual: reading.value,
                display: reading.display,
                expected: cond.value,
            };
        }

        function evaluateGuard(rule, overrideHost) {
            const host = resolveHost(overrideHost);
            const logic = rule?.logic === "or" ? "or" : "and";
            if (!canRegisterGuard(rule, host)) {
                return {
                    ok: false,
                    matched: false,
                    logic,
                    conditionResults: [],
                    reason: "invalid_or_forbidden_guard",
                };
            }
            const conditions = Array.isArray(rule.conditions) ? rule.conditions : [];
            if (conditions.length === 0) {
                return {
                    ok: true,
                    matched: false,
                    logic,
                    conditionResults: [],
                };
            }
            const conditionResults = conditions.map(c => evaluateCondition(c, host));
            const matched = logic === "or"
                ? conditionResults.some(r => r.matched)
                : conditionResults.every(r => r.matched);
            return {
                ok: true,
                matched,
                logic,
                conditionResults,
            };
        }

        function resetPassageGuardState() {
            if (guardRunInFlight) return false;
            passageTurnId += 1;
            firedInPassage.clear();
            return true;
        }

        function executeGuardSteps(rule, host, registry, schema) {
            const steps = Array.isArray(rule.steps) ? rule.steps : [];
            const changes = [];
            const stepResults = [];
            let failedError = null;
            for (let i = 0; i < steps.length; i++) {
                const step = steps[i];
                if (schema && typeof schema.isForbiddenCodeStep === "function" && schema.isForbiddenCodeStep(step)) {
                    failedError = `自动守护步骤 ${i + 1} 禁止包含高级代码`;
                    stepResults.push({ stepIndex: i, blockId: step?.blockId || "", ok: false, error: failedError });
                    break;
                }
                const block = registry.getActionBlock(step?.blockId);
                if (!block) {
                    failedError = `步骤 ${i + 1} 引用了未注册积木：${String(step?.blockId || "")}`;
                    stepResults.push({ stepIndex: i, blockId: step?.blockId || "", ok: false, error: failedError });
                    break;
                }
                if (block.executionKind === "scene-jump" || (typeof block.isSceneJump === "function" && block.isSceneJump(step))) {
                    failedError = `步骤 ${i + 1} 包含场景跳转，自动守护已拦截`;
                    stepResults.push({ stepIndex: i, blockId: step.blockId, ok: false, error: failedError });
                    break;
                }
                try {
                    const stepRes = block.execute(step, host) || { ok: true, changes: [] };
                    stepResults.push({ stepIndex: i, blockId: step.blockId, ...stepRes });
                    if (Array.isArray(stepRes.changes)) {
                        for (const c of stepRes.changes) {
                            if (c) changes.push(String(c));
                        }
                    }
                    if (stepRes.ok === false) {
                        failedError = stepRes.error || `步骤 ${i + 1} 执行失败`;
                        break;
                    }
                } catch (err) {
                    failedError = `步骤 ${i + 1} 异常：${String(err?.message || err || "未知错误")}`;
                    stepResults.push({ stepIndex: i, blockId: step.blockId, ok: false, error: failedError });
                    break;
                }
            }
            const changeText = changes.length > 0 ? changes.join("；") : "已完成执行";
            return {
                ok: !failedError,
                id: rule.id || "",
                name: rule.name || "未命名自动守护",
                changes,
                stepResults,
                error: failedError,
                summary: failedError
                    ? `自动守护「${rule.name || "未命名"}」中断：${failedError}`
                    : `自动守护「${rule.name || "未命名"}」已触发：${changeText}`,
            };
        }

        function runGuards(trigger, opts = {}) {
            const normalizedTrigger = trigger === "day" ? "day" : (trigger === "passage" ? "passage" : "");
            const host = resolveHost(opts.host);
            const store = resolveStore(host, opts.store);
            const schema = resolveSchema(host);
            const registry = resolveRegistry(host);
            const now = Date.now();

            if (!normalizedTrigger) {
                return {
                    ok: false,
                    trigger: String(trigger || ""),
                    skipped: true,
                    reason: "invalid_trigger",
                    evaluated: 0,
                    fired: [],
                    rejected: [],
                    skippedDedup: [],
                    timestamp: now,
                };
            }

            // Re-entrancy protection: prevent nested synchronous recursion
            if (guardRunInFlight) {
                return {
                    ok: true,
                    trigger: normalizedTrigger,
                    skipped: true,
                    reason: "reentrant",
                    evaluated: 0,
                    fired: [],
                    rejected: [],
                    skippedDedup: [],
                    timestamp: now,
                };
            }

            // Priority #1: Synchronous Scene Sandbox auto-pause (zero mutations)
            if (isSandboxActive(host)) {
                return {
                    ok: true,
                    trigger: normalizedTrigger,
                    skipped: true,
                    reason: "sandbox_paused",
                    evaluated: 0,
                    fired: [],
                    rejected: [],
                    skippedDedup: [],
                    timestamp: now,
                };
            }

            // Priority #2: Global master pause switch
            if (store && typeof store.isGlobalGuardPaused === "function" && store.isGlobalGuardPaused()) {
                return {
                    ok: true,
                    trigger: normalizedTrigger,
                    skipped: true,
                    reason: "global_paused",
                    evaluated: 0,
                    fired: [],
                    rejected: [],
                    skippedDedup: [],
                    timestamp: now,
                };
            }

            if (!registry || typeof registry.getActionBlock !== "function") {
                return {
                    ok: false,
                    trigger: normalizedTrigger,
                    skipped: true,
                    reason: "registry_unavailable",
                    evaluated: 0,
                    fired: [],
                    rejected: [],
                    skippedDedup: [],
                    timestamp: now,
                };
            }

            const candidates = Array.isArray(opts.rules)
                ? opts.rules
                : (store && typeof store.list === "function" ? store.list() : []);

            const fired = [];
            const rejected = [];
            const skippedDedup = [];
            let evaluated = 0;

            guardRunInFlight = true;
            try {
                for (const item of candidates) {
                    if (!item || typeof item !== "object") continue;
                    if (item.kind !== "guard") {
                        if (item.kind === "code" && Array.isArray(opts.rules)) {
                            rejected.push({ id: item.id || "", name: item.name || "", reason: "code_forbidden" });
                        }
                        continue;
                    }
                    if (!canRegisterGuard(item, host)) {
                        rejected.push({ id: item.id || "", name: item.name || "", reason: "invalid_or_forbidden_guard" });
                        continue;
                    }
                    if (item.enabled === false) continue;
                    const ruleTrigger = item.trigger === "day" ? "day" : "passage";
                    if (ruleTrigger !== normalizedTrigger) continue;

                    const ruleKey = item.id || `${item.name}:${ruleTrigger}`;
                    if (normalizedTrigger === "passage" && firedInPassage.has(ruleKey)) {
                        skippedDedup.push(ruleKey);
                        continue;
                    }

                    evaluated += 1;
                    const evalRes = evaluateGuard(item, host);
                    if (!evalRes.ok || !evalRes.matched) continue;

                    // Record dedup token BEFORE executing steps so any re-entrant event cannot double-fire
                    if (normalizedTrigger === "passage") {
                        firedInPassage.add(ruleKey);
                    }

                    const execRes = executeGuardSteps(item, host, registry, schema);
                    fired.push(execRes);
                }
            } finally {
                guardRunInFlight = false;
            }

            const runResult = {
                ok: true,
                trigger: normalizedTrigger,
                skipped: false,
                reason: null,
                passageTurnId,
                evaluated,
                fired,
                rejected,
                skippedDedup,
                timestamp: now,
            };

            if (fired.length > 0) {
                lastGuardFired = {
                    timestamp: now,
                    trigger: normalizedTrigger,
                    firedCount: fired.length,
                    fired: fired.map(f => ({
                        id: f.id,
                        name: f.name,
                        ok: f.ok,
                        changes: f.changes.slice(),
                        summary: f.summary,
                    })),
                };
                // Notify subscribers (without setting ev.result so manual Action feedback & Undo remain untouched!)
                notify({ type: "guard-run", trigger: normalizedTrigger, fired: lastGuardFired.fired, guardResult: runResult });
            }

            return runResult;
        }

        function getGuardStatus(overrideHost, overrideStore) {
            const host = resolveHost(overrideHost);
            const store = resolveStore(host, overrideStore);
            const sandboxPaused = isSandboxActive(host);
            const globalPaused = Boolean(store && typeof store.isGlobalGuardPaused === "function" && store.isGlobalGuardPaused());
            const guards = store && typeof store.list === "function"
                ? store.list({ kind: "guard" })
                : [];
            const total = guards.length;
            const enabled = guards.filter(g => g.enabled !== false).length;
            const active = (sandboxPaused || globalPaused) ? 0 : enabled;

            let state = "idle";
            if (sandboxPaused) state = "sandbox_paused";
            else if (globalPaused) state = "global_paused";
            else if (enabled > 0) state = "active";

            return {
                total,
                enabled,
                active,
                globalPaused,
                sandboxPaused,
                state,
                lastFired: lastGuardFired ? cloneValue(lastGuardFired) : null,
            };
        }

        function installGuardHooks(overrideHost, overrideStore) {
            const host = resolveHost(overrideHost);
            let passageInstalled = false;
            let dailyInstalled = false;

            if (host && host.document && typeof host.jQuery === "function") {
                const ns = ".CEYanlingAutoGuard";
                host.jQuery(host.document)
                    .off(":passagedisplay" + ns)
                    .on(":passagedisplay" + ns, () => {
                        if (guardRunInFlight) return;
                        passageTurnId += 1;
                        firedInPassage.clear();
                        runGuards("passage", { host, store: overrideStore });
                    });
                passageInstalled = true;
            }

            if (host && typeof host.registerCE_genericTimeEvent === "function") {
                const alreadyRegistered = (typeof host === "object" && registeredDailyHosts.has(host)) || dailyHookRegistered;
                if (!alreadyRegistered) {
                    host.registerCE_genericTimeEvent("onDay", "CE_言灵自动守护每日检查", () => {
                        runGuards("day", { host, store: overrideStore });
                    });
                    dailyHookRegistered = true;
                    if (typeof host === "object") registeredDailyHosts.add(host);
                    dailyInstalled = true;
                }
            }

            return {
                passageInstalled,
                dailyInstalled,
                dailyRegistered: dailyHookRegistered,
            };
        }

        function uninstallGuardHooks(overrideHost) {
            const host = resolveHost(overrideHost);
            if (host && host.document && typeof host.jQuery === "function") {
                host.jQuery(host.document).off(":passagedisplay.CEYanlingAutoGuard");
                return true;
            }
            return false;
        }

        function executeCode(rawItem, execOpts = {}) {
            const host = resolveHost(execOpts.host);
            const codeRunner = resolveCodeRunner(host);
            if (!codeRunner || typeof codeRunner.executeCodeYanling !== "function") {
                const errRes = {
                    ok: false,
                    kind: "code",
                    undoable: false,
                    highRisk: true,
                    actionId: rawItem?.id || "",
                    actionName: rawItem?.name || "未命名代码言灵",
                    error: "高级代码言灵执行器未就绪",
                    summary: "执行失败：高级代码言灵执行器未就绪",
                    timestamp: Date.now(),
                };
                lastResult = errRes;
                notify({ type: "execute-code", result: errRes });
                return errRes;
            }
            const res = codeRunner.executeCodeYanling(rawItem, host, execOpts);
            if (res.ok) {
                undoBuffer = null;
            }
            lastResult = res;
            notify({ type: "execute-code", result: res });
            return res;
        }

        function notify(eventPayload) {
            for (const fn of Array.from(listeners)) {
                try {
                    fn(eventPayload);
                } catch (_) { /* ignore listener error */ }
            }
        }

        function subscribe(fn) {
            if (typeof fn !== "function") return () => {};
            listeners.add(fn);
            return () => listeners.delete(fn);
        }

        function captureTarget(descriptor, host, capturedMap) {
            if (typeof descriptor === "string") {
                if (!descriptor || capturedMap.has(descriptor)) return;
                const snap = readDotPath(host, descriptor);
                if (!snap.ok) return;
                capturedMap.set(descriptor, {
                    key: descriptor,
                    kind: "dot-path",
                    snapshot: snap,
                });
                return;
            }
            if (descriptor && typeof descriptor === "object" && typeof descriptor.key === "string" && !capturedMap.has(descriptor.key)) {
                if (typeof descriptor.read !== "function" || typeof descriptor.restore !== "function") return;
                const res = descriptor.read(host);
                capturedMap.set(descriptor.key, {
                    key: descriptor.key,
                    kind: "custom",
                    existed: Boolean(res?.existed),
                    value: cloneValue(res?.value),
                    restore: descriptor.restore,
                });
            }
        }

        function restoreCapturedEntries(entries, targetHost) {
            let restoredCount = 0;
            for (let idx = entries.length - 1; idx >= 0; idx--) {
                const entry = entries[idx];
                if (entry.kind === "dot-path") {
                    if (restoreDotPath(targetHost, entry.key, entry.snapshot)) {
                        restoredCount += 1;
                    }
                } else if (entry.kind === "custom" && typeof entry.restore === "function") {
                    entry.restore(targetHost, entry.existed, cloneValue(entry.value));
                    restoredCount += 1;
                }
            }
            return restoredCount;
        }

        function executeAction(rawItem, execOpts = {}) {
            const host = resolveHost(execOpts.host);
            const schema = resolveSchema(host);
            const registry = resolveRegistry(host);
            const V = getHostVars(host);

            if (!registry || typeof registry.getActionBlock !== "function") {
                const errRes = {
                    ok: false,
                    executionKind: "instant",
                    undoable: false,
                    actionId: rawItem?.id || "",
                    actionName: rawItem?.name || "未命名言灵",
                    changes: [],
                    stepResults: [],
                    error: "言灵积木注册表未就绪",
                    summary: "执行失败：言灵积木注册表未就绪",
                    timestamp: Date.now(),
                };
                lastResult = errRes;
                notify({ type: "execute", result: errRes });
                return errRes;
            }

            let item = rawItem;
            if (schema && typeof schema.validateYanling === "function") {
                const check = schema.validateYanling(rawItem, registry);
                if (!check.ok) {
                    const errMsg = check.errors.join("；");
                    const errRes = {
                        ok: false,
                        executionKind: "instant",
                        undoable: false,
                        actionId: rawItem?.id || "",
                        actionName: rawItem?.name || "未命名言灵",
                        changes: [],
                        stepResults: [],
                        error: errMsg,
                        summary: `执行失败：${errMsg}`,
                        timestamp: Date.now(),
                    };
                    lastResult = errRes;
                    notify({ type: "execute", result: errRes });
                    return errRes;
                }
                item = check.item;
            }

            if (!item || (item.kind && item.kind !== "action" && item.kind !== "guard")) {
                const errRes = {
                    ok: false,
                    executionKind: "instant",
                    undoable: false,
                    actionId: item?.id || "",
                    actionName: item?.name || "未命名言灵",
                    changes: [],
                    stepResults: [],
                    error: "当前执行器仅支持声明式动作言灵",
                    summary: "执行失败：当前执行器仅支持声明式动作言灵",
                    timestamp: Date.now(),
                };
                lastResult = errRes;
                notify({ type: "execute", result: errRes });
                return errRes;
            }

            const steps = Array.isArray(item.steps) ? item.steps : [];
            if (steps.length === 0) {
                const errRes = {
                    ok: false,
                    executionKind: "instant",
                    undoable: false,
                    actionId: item.id || "",
                    actionName: item.name || "未命名言灵",
                    changes: [],
                    stepResults: [],
                    error: "动作言灵没有可执行的步骤",
                    summary: "执行失败：动作言灵没有可执行的步骤",
                    timestamp: Date.now(),
                };
                lastResult = errRes;
                notify({ type: "execute", result: errRes });
                return errRes;
            }

            const isSceneJump = schema && typeof schema.isSceneJump === "function"
                ? schema.isSceneJump(item, registry)
                : steps.some(s => registry.getActionBlock(s.blockId)?.executionKind === "scene-jump");
            const executionKind = isSceneJump ? "scene-jump" : "instant";

            // Scene-jump guardrail during combat or active Scene Sandbox (never calls native window.confirm)
            const inCombat = V?.combat === true || Number(V?.combat) === 1;
            const inSandbox = Boolean(host?.setup?.CEStorySandbox?.isActive?.());
            if (isSceneJump && (inCombat || inSandbox) && execOpts.confirmed !== true) {
                const confirmReason = inCombat && inSandbox
                    ? "combat_and_sandbox"
                    : (inCombat ? "combat" : "sandbox");
                const contextLabel = inCombat && inSandbox
                    ? "战斗且沙盒试玩状态"
                    : (inCombat ? "战斗状态" : "沙盒试玩状态");
                const confirmMessage = `当前处于${contextLabel}，触发「${item.name}」将发生场景跳转，可能导致状态切换且无法单步撤销，是否继续？`;

                if (typeof execOpts.confirmSceneJump === "function") {
                    const confirmed = execOpts.confirmSceneJump({
                        item,
                        prompt: confirmMessage,
                        confirmMessage,
                        confirmReason,
                        inCombat,
                        inSandbox,
                    }) === true;
                    if (!confirmed) {
                        const cancelRes = {
                            ok: false,
                            cancelled: true,
                            needsConfirmation: true,
                            confirmReason,
                            confirmMessage,
                            inCombat,
                            inSandbox,
                            executionKind,
                            undoable: false,
                            actionId: item.id || "",
                            actionName: item.name || "未命名言灵",
                            changes: [],
                            stepResults: [],
                            summary: `已取消执行「${item.name}」（${contextLabel}）`,
                            timestamp: Date.now(),
                        };
                        lastResult = cancelRes;
                        notify({ type: "cancel", result: cancelRes });
                        return cancelRes;
                    }
                } else {
                    return {
                        ok: false,
                        cancelled: false,
                        needsConfirmation: true,
                        confirmReason,
                        confirmMessage,
                        inCombat,
                        inSandbox,
                        executionKind,
                        undoable: false,
                        actionId: item.id || "",
                        actionName: item.name || "未命名言灵",
                        changes: [],
                        stepResults: [],
                        summary: confirmMessage,
                        timestamp: Date.now(),
                    };
                }
            }

            // Capture lightweight pre-execution snapshots for instant actions (and unconfirmed scene-jumps for rollback on needsConfirmation)
            const capturedMap = new Map();
            if (!isSceneJump || execOpts.confirmed !== true) {
                for (const step of steps) {
                    const block = registry.getActionBlock(step.blockId);
                    if (block && typeof block.capturePaths === "function") {
                        const descriptors = block.capturePaths(step, host) || [];
                        for (const desc of descriptors) {
                            captureTarget(desc, host, capturedMap);
                        }
                    }
                }
            }

            // Execute steps strictly in order
            const allChanges = [];
            const stepResults = [];
            let failedError = null;
            let stepExecOpts = { confirmed: execOpts.confirmed === true };
            for (let i = 0; i < steps.length; i++) {
                const step = steps[i];
                const block = registry.getActionBlock(step.blockId);
                if (!block) {
                    failedError = `步骤 ${i + 1} 引用了未注册积木：${step.blockId}`;
                    stepResults.push({ stepIndex: i, blockId: step.blockId, ok: false, error: failedError });
                    break;
                }
                try {
                    let stepRes = block.execute(step, host, stepExecOpts) || { ok: true, changes: [] };
                    if (stepRes.ok === false && stepRes.needsConfirmation === true && stepExecOpts.confirmed !== true) {
                        const confirmReason = stepRes.confirmReason || "live_risk";
                        const confirmMessage = stepRes.confirmMessage || `触发「${item.name}」的就地事件需要二次确认，是否继续？`;
                        if (typeof execOpts.confirmSceneJump === "function") {
                            const confirmed = execOpts.confirmSceneJump({
                                item,
                                prompt: confirmMessage,
                                confirmMessage,
                                confirmReason,
                                inCombat,
                                inSandbox,
                            }) === true;
                            if (confirmed) {
                                stepExecOpts = { confirmed: true };
                                stepRes = block.execute(step, host, stepExecOpts) || { ok: true, changes: [] };
                            } else {
                                restoreCapturedEntries(Array.from(capturedMap.values()), host);
                                const cancelRes = {
                                    ok: false,
                                    cancelled: true,
                                    needsConfirmation: true,
                                    confirmReason,
                                    confirmMessage,
                                    inCombat,
                                    inSandbox,
                                    executionKind,
                                    undoable: false,
                                    actionId: item.id || "",
                                    actionName: item.name || "未命名言灵",
                                    changes: [],
                                    stepResults: stepResults.concat([{ stepIndex: i, blockId: step.blockId, ...stepRes }]),
                                    summary: `已取消执行「${item.name}」`,
                                    timestamp: Date.now(),
                                };
                                lastResult = cancelRes;
                                notify({ type: "cancel", result: cancelRes });
                                return cancelRes;
                            }
                        } else {
                            restoreCapturedEntries(Array.from(capturedMap.values()), host);
                            return {
                                ok: false,
                                cancelled: false,
                                needsConfirmation: true,
                                confirmReason,
                                confirmMessage,
                                inCombat,
                                inSandbox,
                                executionKind,
                                undoable: false,
                                actionId: item.id || "",
                                actionName: item.name || "未命名言灵",
                                changes: [],
                                stepResults: stepResults.concat([{ stepIndex: i, blockId: step.blockId, ...stepRes }]),
                                summary: confirmMessage,
                                timestamp: Date.now(),
                            };
                        }
                    }
                    stepResults.push({ stepIndex: i, blockId: step.blockId, ...stepRes });
                    if (Array.isArray(stepRes.changes)) {
                        for (const c of stepRes.changes) {
                            if (c) allChanges.push(String(c));
                        }
                    }
                    if (stepRes.ok === false) {
                        failedError = stepRes.error || `步骤 ${i + 1} 执行失败`;
                        break;
                    }
                } catch (err) {
                    failedError = `步骤 ${i + 1} 异常：${String(err?.message || err || "未知错误")}`;
                    stepResults.push({ stepIndex: i, blockId: step.blockId, ok: false, error: failedError });
                    break;
                }
            }

            const now = Date.now();
            if (failedError) {
                const failRes = {
                    ok: false,
                    executionKind,
                    undoable: !isSceneJump && capturedMap.size > 0,
                    actionId: item.id || "",
                    actionName: item.name || "未命名言灵",
                    changes: allChanges,
                    stepResults,
                    error: failedError,
                    summary: `执行「${item.name}」中断：${failedError}`,
                    timestamp: now,
                };
                if (!isSceneJump && capturedMap.size > 0) {
                    undoBuffer = {
                        actionId: item.id || "",
                        actionName: item.name || "未命名言灵",
                        timestamp: now,
                        entries: Array.from(capturedMap.values()),
                    };
                }
                lastResult = failRes;
                notify({ type: "execute", result: failRes });
                return failRes;
            }

            let undoable = false;
            let summary = "";
            const changeText = allChanges.length > 0 ? allChanges.join("；") : "已完成执行";

            if (isSceneJump) {
                undoBuffer = null;
                undoable = false;
                summary = `已执行「${item.name}」：${changeText}（场景已跳转，无法使用单步撤销，如需恢复请读档或使用浏览器回退）`;
            } else {
                const entries = Array.from(capturedMap.values());
                if (entries.length > 0) {
                    undoBuffer = {
                        actionId: item.id || "",
                        actionName: item.name || "未命名言灵",
                        timestamp: now,
                        entries,
                    };
                    undoable = true;
                } else {
                    undoBuffer = null;
                    undoable = false;
                }
                summary = `已执行「${item.name}」：${changeText}`;
            }

            const okRes = {
                ok: true,
                executionKind,
                undoable,
                actionId: item.id || "",
                actionName: item.name || "未命名言灵",
                changes: allChanges,
                stepResults,
                summary,
                timestamp: now,
            };
            lastResult = okRes;
            notify({ type: "execute", result: okRes });
            return okRes;
        }

        function canUndo() {
            return Boolean(undoBuffer && Array.isArray(undoBuffer.entries) && undoBuffer.entries.length > 0);
        }

        function getUndoMeta() {
            if (!canUndo()) return null;
            return {
                actionId: undoBuffer.actionId,
                actionName: undoBuffer.actionName,
                timestamp: undoBuffer.timestamp,
                entryCount: undoBuffer.entries.length,
            };
        }

        function clearUndo() {
            undoBuffer = null;
            notify({ type: "clear-undo" });
        }

        function undoLastAction(overrideHost) {
            const host = resolveHost(overrideHost);
            if (!canUndo()) {
                return {
                    ok: false,
                    restoredCount: 0,
                    error: "当前没有可撤销的言灵操作",
                    summary: "当前没有可撤销的言灵操作",
                    timestamp: Date.now(),
                };
            }
            const record = undoBuffer;
            const restoredCount = restoreCapturedEntries(record.entries, host);
            undoBuffer = null;
            const undoRes = {
                ok: true,
                undone: true,
                undoable: false,
                actionId: record.actionId,
                actionName: record.actionName,
                restoredCount,
                summary: `已撤销「${record.actionName}」：已恢复 ${restoredCount} 项状态`,
                timestamp: Date.now(),
            };
            lastResult = undoRes;
            notify({ type: "undo", result: undoRes });
            return undoRes;
        }

        function getLastResult() {
            return lastResult ? Object.assign({}, lastResult) : null;
        }

        return {
            executeAction,
            executeCode,
            canRegisterGuard,
            compareValues,
            evaluateCondition,
            evaluateGuard,
            runGuards,
            getGuardStatus,
            resetPassageGuardState,
            installGuardHooks,
            uninstallGuardHooks,
            canUndo,
            getUndoMeta,
            clearUndo,
            undoLastAction,
            getLastResult,
            subscribe,
        };
    }

    return {
        createRuntime,
        compareValues,
        cloneValue,
        readDotPath,
        restoreDotPath,
    };
});
