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
                cloneValue: pluginApi.cloneValue,
                readDotPath: pluginApi.readDotPath,
                restoreDotPath: pluginApi.restoreDotPath,
            });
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

    const FORBIDDEN_SEGMENTS = new Set(["__proto__", "constructor", "prototype"]);

    function getHostVars(host) {
        if (!host || typeof host !== "object") return null;
        if (host.State && typeof host.State.variables === "object" && host.State.variables !== null) {
            return host.State.variables;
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

        function canRegisterGuard(item, overrideHost) {
            const host = resolveHost(overrideHost);
            const schema = resolveSchema(host);
            const codeRunner = resolveCodeRunner(host);
            if (!item || typeof item !== "object" || item.kind !== "guard") return false;
            if (item.source !== undefined || item.codeMode !== undefined || item.highRisk === true) return false;
            if (schema && typeof schema.canUseInAutoGuard === "function" && !schema.canUseInAutoGuard(item)) {
                return false;
            }
            if (codeRunner && typeof codeRunner.canUseInAutoGuard === "function" && !codeRunner.canUseInAutoGuard(item)) {
                return false;
            }
            if (schema && typeof schema.validateYanling === "function") {
                const check = schema.validateYanling(item, resolveRegistry(host));
                if (!check.ok) return false;
            }
            return true;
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

            // Scene-jump guardrail during combat or active Scene Sandbox
            const inCombat = Number(V?.combat) === 1;
            const inSandbox = Boolean(host?.setup?.CEStorySandbox?.isActive?.());
            if (isSceneJump && (inCombat || inSandbox) && execOpts.confirmed !== true) {
                const contextLabel = inCombat && inSandbox
                    ? "战斗且沙盒试玩中"
                    : (inCombat ? "战斗中" : "沙盒试玩中");
                const promptText = `当前正处于${contextLabel}，执行「${item.name}」会触发场景跳转且无法单步撤销。确定继续吗？`;
                let confirmed = false;
                if (typeof execOpts.confirmSceneJump === "function") {
                    confirmed = execOpts.confirmSceneJump({ item, prompt: promptText, inCombat, inSandbox }) === true;
                } else if (typeof host?.confirm === "function") {
                    confirmed = host.confirm(promptText) === true;
                }
                if (!confirmed) {
                    const cancelRes = {
                        ok: false,
                        cancelled: true,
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
            }

            // Capture lightweight pre-execution snapshots for instant actions
            const capturedMap = new Map();
            if (!isSceneJump) {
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
            for (let i = 0; i < steps.length; i++) {
                const step = steps[i];
                const block = registry.getActionBlock(step.blockId);
                if (!block) {
                    failedError = `步骤 ${i + 1} 引用了未注册积木：${step.blockId}`;
                    stepResults.push({ stepIndex: i, blockId: step.blockId, ok: false, error: failedError });
                    break;
                }
                try {
                    const stepRes = block.execute(step, host) || { ok: true, changes: [] };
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
            let restoredCount = 0;
            for (let i = record.entries.length - 1; i >= 0; i--) {
                const entry = record.entries[i];
                if (entry.kind === "dot-path") {
                    if (restoreDotPath(host, entry.key, entry.snapshot)) {
                        restoredCount += 1;
                    }
                } else if (entry.kind === "custom" && typeof entry.restore === "function") {
                    entry.restore(host, entry.existed, cloneValue(entry.value));
                    restoredCount += 1;
                }
            }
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
        cloneValue,
        readDotPath,
        restoreDotPath,
    };
});
