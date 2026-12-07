/** CE story launcher runtime: guarded state writes and one-shot lifecycle transactions. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        let installed = false;
        const mount = () => {
            if (installed) return true;
            const setup = target.setup;
            if (!setup || (typeof setup !== "object" && typeof setup !== "function")) return false;
            if (!Object.isExtensible(setup)) return false;
            setup.CEStoryRuntime = pluginApi.createRuntime(pluginApi.browserEnvironment(target));
            installed = true;
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const namespace = ".CEStoryRuntimeRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const LIFECYCLE_EVENTS = Object.freeze([":passageinit", ":passagestart", ":passagedisplay"]);
    const DEFAULT_RECOVERY_POLICY = "history-first";
    const RECOVERY_POLICIES = Object.freeze([DEFAULT_RECOVERY_POLICY]);
    const FORBIDDEN_SEGMENTS = new Set(["__proto__", "prototype", "constructor"]);
    const PATH_PATTERN = /^(V|T)(?:\.(?:[A-Za-z_$][A-Za-z0-9_$]*|[0-9]+))+$/;
    const nodeVersionPolicy = typeof require === "function"
        ? require("./CE_StoryVersionPolicy.js")
        : null;

    function resolveVersionPolicy(env) {
        const supplied = typeof env?.versionPolicy === "function" ? env.versionPolicy() : env?.versionPolicy;
        return supplied
            || (typeof window !== "undefined" ? window.setup?.CEStoryVersionPolicy : null)
            || nodeVersionPolicy;
    }

    function isWindowLike(value) {
        if (!value || typeof value !== "object") return false;
        try {
            if (typeof window !== "undefined" && value === window) return true;
            if (typeof globalThis !== "undefined" && value === globalThis) return true;
            return value.window === value && typeof value.document === "object";
        } catch {
            return false;
        }
    }

    function isDomNode(value) {
        if (!value || typeof value !== "object") return false;
        try {
            if (typeof Node !== "undefined" && value instanceof Node) return true;
            return typeof value.nodeType === "number"
                && typeof value.nodeName === "string"
                && typeof value.cloneNode === "function";
        } catch {
            return false;
        }
    }

    function isJQueryObject(value) {
        if (!value || typeof value !== "object") return false;
        try {
            return typeof value.jquery === "string"
                && typeof value.clone === "function"
                && typeof value.length === "number";
        } catch {
            return false;
        }
    }

    function isNonCloneableHostObject(value) {
        if (!value || typeof value !== "object") return false;
        try {
            if (isWindowLike(value)) return true;
            if ((typeof Document !== "undefined" && value instanceof Document) || (isDomNode(value) && value.nodeType === 9)) {
                return true;
            }
            if (typeof Event !== "undefined" && value instanceof Event) return true;
            if (value instanceof Error) return true;
            if (typeof Promise !== "undefined" && value instanceof Promise) return true;
            if (typeof WeakMap !== "undefined" && value instanceof WeakMap) return true;
            if (typeof WeakSet !== "undefined" && value instanceof WeakSet) return true;
            return false;
        } catch {
            return true;
        }
    }

    function cloneValue(value, seen = new Map()) {
        if (value === null || typeof value !== "object") return value;
        if (seen.has(value)) return seen.get(value);
        if (isNonCloneableHostObject(value)) return value;
        if (isJQueryObject(value)) {
            for (let i = 0; i < value.length; i += 1) {
                if (isNonCloneableHostObject(value[i]) || value[i]?.isConnected === true) return value;
            }
            try {
                const cloned = value.clone();
                if (cloned && typeof cloned === "object" && isJQueryObject(cloned) && cloned.length === value.length) {
                    seen.set(value, cloned);
                    return cloned;
                }
            } catch {
                // Keep original jQuery wrapper if cloning fails.
            }
            return value;
        }
        if (isDomNode(value)) {
            if (value.isConnected === true) return value;
            try {
                const cloned = value.cloneNode(true);
                seen.set(value, cloned);
                return cloned;
            } catch {
                return value;
            }
        }
        if (value instanceof Date) return new Date(value.getTime());
        const copy = Array.isArray(value) ? [] : {};
        seen.set(value, copy);
        for (const key of Object.keys(value)) copy[key] = cloneValue(value[key], seen);
        return copy;
    }

    function freezeValue(value, seen = new Set()) {
        if (value === null || typeof value !== "object" || seen.has(value)) return value;
        if (isNonCloneableHostObject(value) || isDomNode(value) || isJQueryObject(value)) return value;
        seen.add(value);
        Object.keys(value).forEach(key => freezeValue(value[key], seen));
        return Object.freeze(value);
    }

    function equalValue(left, right, seen = new Map()) {
        if (Object.is(left, right)) return true;
        if (!left || !right || typeof left !== "object" || typeof right !== "object") return false;
        if (
            isNonCloneableHostObject(left) || isNonCloneableHostObject(right)
            || isDomNode(left) || isDomNode(right)
            || isJQueryObject(left) || isJQueryObject(right)
        ) {
            return Object.is(left, right);
        }
        if (left instanceof Date || right instanceof Date) {
            return left instanceof Date && right instanceof Date && left.getTime() === right.getTime();
        }
        if (Array.isArray(left) !== Array.isArray(right)) return false;
        let rights = seen.get(left);
        if (rights?.has(right)) return true;
        if (!rights) {
            rights = new Set();
            seen.set(left, rights);
        }
        rights.add(right);
        const leftKeys = Object.keys(left);
        const rightKeys = Object.keys(right);
        if (leftKeys.length !== rightKeys.length) return false;
        return leftKeys.every(key => Object.prototype.hasOwnProperty.call(right, key)
            && equalValue(left[key], right[key], seen));
    }

    function parsePath(path) {
        if (typeof path !== "string" || !PATH_PATTERN.test(path)) {
            throw new Error(`invalid state path: ${String(path)}`);
        }
        const parts = path.split(".");
        if (parts.some(part => FORBIDDEN_SEGMENTS.has(part))) {
            throw new Error(`unsafe state path: ${path}`);
        }
        return parts;
    }

    function rootValue(roots, name) {
        const source = roots[name];
        return typeof source === "function" ? source() : source;
    }

    function locate(roots, path) {
        const parts = parsePath(path);
        let parent = rootValue(roots, parts[0]);
        if (parent === null || (typeof parent !== "object" && typeof parent !== "function")) {
            return { exists: false, parent: null, key: parts.at(-1) };
        }
        for (let index = 1; index < parts.length - 1; index += 1) {
            const key = parts[index];
            if (!Object.prototype.hasOwnProperty.call(parent, key)) {
                return { exists: false, parent: null, key: parts.at(-1) };
            }
            parent = parent[key];
            if (parent === null || (typeof parent !== "object" && typeof parent !== "function")) {
                return { exists: false, parent: null, key: parts.at(-1) };
            }
        }
        const key = parts.at(-1);
        return { parent, key, exists: Object.prototype.hasOwnProperty.call(parent, key) };
    }

    function validateWrites(writes, allowedPaths) {
        if (!Array.isArray(writes) || !Array.isArray(allowedPaths)) {
            throw new Error("writes and allowedPaths must be arrays");
        }
        const allowed = new Set();
        for (const path of allowedPaths) {
            parsePath(path);
            if (allowed.has(path)) throw new Error(`duplicate allowed path: ${path}`);
            allowed.add(path);
        }
        const paths = [];
        for (const write of writes) {
            if (!write || typeof write !== "object" || Array.isArray(write)) {
                throw new Error("each write must be an object");
            }
            if (!Object.prototype.hasOwnProperty.call(write, "value")) {
                throw new Error(`write requires value: ${String(write.path)}`);
            }
            parsePath(write.path);
            if (!allowed.has(write.path)) throw new Error(`write is not allowlisted: ${write.path}`);
            if (paths.includes(write.path)) throw new Error(`duplicate write path: ${write.path}`);
            if (paths.some(path => path.startsWith(write.path + ".") || write.path.startsWith(path + "."))) {
                throw new Error(`conflicting write path: ${write.path}`);
            }
            paths.push(write.path);
            cloneValue(write.value);
        }
    }

    function createStateAdapter(roots) {
        if (!roots || !("V" in roots) || !("T" in roots)) {
            throw new Error("state roots V and T are required");
        }

        function read(path) {
            const location = locate(roots, path);
            if (!location.parent || !location.exists) return { exists: false, value: undefined };
            return { exists: true, value: cloneValue(location.parent[location.key]) };
        }

        function restore(receipt, options = {}) {
            const conditional = options.conditional === true;
            const errors = [];
            const conflicts = [];
            for (const item of [...(receipt || [])].reverse()) {
                try {
                    const current = read(item.path);
                    if (conditional) {
                        const alreadyRestored = current.exists === item.existed
                            && (!current.exists || equalValue(current.value, item.previousValue));
                        if (alreadyRestored) continue;
                        const stillApplied = item.provisional === true
                            || (current.exists === item.appliedExists
                                && (!current.exists || equalValue(current.value, item.appliedValue)));
                        if (!stillApplied) {
                            conflicts.push(item.path);
                            continue;
                        }
                    }
                    if (typeof item.restore === "function") {
                        item.restore(
                            { exists: item.existed, value: cloneValue(item.previousValue) },
                            current
                        );
                        continue;
                    }
                    const location = locate(roots, item.path);
                    if (!location.parent) throw new Error(`state parent no longer exists: ${item.path}`);
                    if (item.existed) location.parent[location.key] = cloneValue(item.previousValue);
                    else if (!delete location.parent[location.key]) throw new Error(`could not delete: ${item.path}`);
                } catch (error) {
                    errors.push({ path: item.path, error: String(error?.message || error) });
                }
            }
            return { ok: errors.length === 0 && conflicts.length === 0, errors, conflicts };
        }

        function apply(writes, allowedPaths) {
            validateWrites(writes, allowedPaths);
            const receipt = [];
            try {
                for (const write of writes) {
                    const current = read(write.path);
                    if (current.exists && equalValue(current.value, write.value)) continue;
                    const location = locate(roots, write.path);
                    if (!location.parent) throw new Error(`state parent does not exist: ${write.path}`);
                    const appliedValue = cloneValue(write.value);
                    receipt.push({
                        path: write.path,
                        existed: current.exists,
                        previousValue: current.value,
                        appliedExists: true,
                        appliedValue: cloneValue(appliedValue),
                    });
                    location.parent[location.key] = appliedValue;
                }
                return receipt;
            } catch (error) {
                const rollback = restore(receipt);
                error.rollback = rollback;
                throw error;
            }
        }

        return Object.freeze({ read, apply, restore, validateWrites });
    }

    function normalizeAssertion(assertion, index) {
        if (typeof assertion === "function") return Object.freeze({ id: `assertion-${index}`, test: assertion });
        if (!assertion || typeof assertion !== "object" || typeof assertion.test !== "function") {
            throw new Error(`invalid assertion at index ${index}`);
        }
        return Object.freeze({ id: String(assertion.id || `assertion-${index}`), test: assertion.test });
    }

    function normalizePlan(plan) {
        if (!plan || typeof plan !== "object" || Array.isArray(plan)) throw new Error("plan must be an object");
        for (const field of ["eventId", "gameVersion", "entryPassage", "storyStart"]) {
            if (typeof plan[field] !== "string" || !plan[field].trim()) throw new Error(`plan requires ${field}`);
        }
        validateWrites(plan.writes, plan.allowedPaths);
        if (plan.onPassageStart != null && typeof plan.onPassageStart !== "function") {
            throw new Error("onPassageStart must be a function");
        }
        if (plan.onEntryDisplay != null && typeof plan.onEntryDisplay !== "function") {
            throw new Error("onEntryDisplay must be a function");
        }
        if (plan.onPassageDisplay != null && typeof plan.onPassageDisplay !== "function") {
            throw new Error("onPassageDisplay must be a function");
        }
        if (plan.beforeNavigation != null && typeof plan.beforeNavigation !== "function") {
            throw new Error("beforeNavigation must be a function");
        }
        const triggerAllowedPaths = plan.triggerAllowedPaths || [];
        validateWrites([], triggerAllowedPaths);
        const triggerPassages = plan.triggerPassages || [plan.entryPassage];
        if (!Array.isArray(triggerPassages) || triggerPassages.some(passage => typeof passage !== "string" || !passage.trim())) {
            throw new Error("triggerPassages must be an array of passage titles");
        }
        if (plan.timeoutMs != null && (!Number.isInteger(plan.timeoutMs) || plan.timeoutMs < 0)) {
            throw new Error("timeoutMs must be a non-negative integer");
        }
        if (plan.verify != null && typeof plan.verify !== "function") throw new Error("verify must be a function");
        // MVP is history-first: CE owns preparation/navigation cleanup; once the
        // target commits, Back/Debug Back is the host's recovery path.
        const recoveryPolicy = plan.recoveryPolicy == null
            ? DEFAULT_RECOVERY_POLICY
            : plan.recoveryPolicy;
        if (!RECOVERY_POLICIES.includes(recoveryPolicy)) {
            throw new Error(`unsupported recovery policy: ${String(recoveryPolicy)}`);
        }
        const normalized = {
            eventId: plan.eventId,
            gameVersion: plan.gameVersion,
            entryPassage: plan.entryPassage,
            storyStart: plan.storyStart,
            recoveryPolicy,
            allowedPaths: Object.freeze([...plan.allowedPaths]),
            triggerAllowedPaths: Object.freeze([...triggerAllowedPaths]),
            triggerPassages: Object.freeze([...triggerPassages]),
            writes: Object.freeze(plan.writes.map(write => Object.freeze({
                path: write.path,
                value: freezeValue(cloneValue(write.value)),
            }))),
            assertions: Object.freeze((plan.assertions || []).map(normalizeAssertion)),
            onPassageStart: plan.onPassageStart || null,
            onEntryDisplay: plan.onEntryDisplay || null,
            onPassageDisplay: plan.onPassageDisplay || null,
            beforeNavigation: plan.beforeNavigation || null,
            verify: plan.verify || null,
            timeoutMs: plan.timeoutMs == null ? null : plan.timeoutMs,
        };
        return Object.freeze(normalized);
    }

    function passed(result) {
        if (result === false) return false;
        if (Array.isArray(result)) return result.length === 0;
        if (result && typeof result === "object" && Object.prototype.hasOwnProperty.call(result, "ok")) {
            return result.ok === true;
        }
        return true;
    }

    function createRuntime(environment) {
        const env = environment || {};
        const state = createStateAdapter(env.roots || { V: () => ({}), T: () => ({}) });
        let pending = null;
        let lastResult = null;
        let nextToken = 1;

        function publicPending() {
            if (!pending) return null;
            return freezeValue({
                token: pending.token,
                eventId: pending.plan.eventId,
                status: pending.status,
                entryPassage: pending.plan.entryPassage,
                storyStart: pending.plan.storyStart,
                recoveryPolicy: pending.plan.recoveryPolicy,
                appliedPaths: pending.receipt.map(item => item.path),
            });
        }

        function removeHooks(transaction) {
            const errors = [];
            if (!transaction?.handlers) return errors;
            const handlers = transaction.handlers;
            transaction.handlers = null;
            if (typeof env.off !== "function") {
                return [{ event: null, error: "lifecycle event cleanup adapter is unavailable" }];
            }
            for (const [event, handler] of Object.entries(handlers)) {
                try {
                    env.off(event, handler);
                } catch (error) {
                    errors.push({ event, error: String(error?.message || error) });
                }
            }
            return errors;
        }

        function finish(result, options = {}) {
            const transaction = pending;
            let rollback = null;
            const compensationErrors = [];
            if (transaction && options.rollback) {
                for (const compensation of [...transaction.compensations].reverse()) {
                    try {
                        compensation();
                    } catch (error) {
                        compensationErrors.push(String(error?.message || error));
                    }
                }
            }
            if (transaction && options.rollback && transaction.receipt.length) {
                rollback = state.restore(transaction.receipt, { conditional: true });
            }
            if (transaction?.timeoutHandle != null && typeof env.clearTimer === "function") {
                try {
                    env.clearTimer(transaction.timeoutHandle);
                } catch (error) {
                    compensationErrors.push(`watchdog cleanup: ${String(error?.message || error)}`);
                }
            }
            const cleanupErrors = removeHooks(transaction);
            pending = null;
            lastResult = freezeValue({
                ...result,
                recoveryPolicy: transaction?.plan.recoveryPolicy || result.recoveryPolicy || DEFAULT_RECOVERY_POLICY,
                rollback,
                compensationErrors,
                cleanupErrors,
            });
            if (transaction) transaction.terminalResult = lastResult;
            if (typeof env.log === "function") {
                try {
                    env.log(lastResult);
                } catch (_) { /* diagnostics must not retain a completed transaction */ }
            }
            return lastResult;
        }

        function context(transaction, phase, passage) {
            return Object.freeze({
                token: transaction.token,
                eventId: transaction.plan.eventId,
                recoveryPolicy: transaction.plan.recoveryPolicy,
                phase,
                passage,
                read: state.read,
                registerCompensation: handler => {
                    if (typeof handler !== "function") throw new Error("compensation must be a function");
                    transaction.compensations.push(handler);
                },
                applyTriggerAction: (paths, action, restorers = {}) => {
                    if (phase !== ":passagedisplay" || !transaction.plan.triggerPassages.includes(passage)) {
                        throw new Error("trigger actions are only allowed during declared passage displays");
                    }
                    if (typeof action !== "function") throw new Error("trigger action must be a function");
                    const requested = Array.isArray(paths) ? paths : [];
                    state.validateWrites(
                        requested.map(path => ({ path, value: null })),
                        transaction.plan.triggerAllowedPaths
                    );
                    const provisional = requested.map(path => {
                        const before = state.read(path);
                        return {
                            path,
                            existed: before.exists,
                            previousValue: before.value,
                            appliedExists: before.exists,
                            appliedValue: before.value,
                            provisional: true,
                            restore: restorers[path],
                        };
                    });
                    transaction.receipt.push(...provisional);
                    const result = action();
                    if (pending && pending.token === transaction.token) {
                        for (const item of provisional) {
                            const after = state.read(item.path);
                            item.appliedExists = after.exists;
                            item.appliedValue = after.value;
                            item.provisional = false;
                        }
                        transaction.receipt = transaction.receipt.filter(item => !provisional.includes(item)
                            || item.existed !== item.appliedExists
                            || (item.existed && !equalValue(item.previousValue, item.appliedValue)));
                    }
                    return result;
                },
            });
        }

        function runAssertions(transaction, phase, passage) {
            const failures = [];
            for (const assertion of transaction.plan.assertions) {
                try {
                    const result = assertion.test(context(transaction, phase, passage));
                    if (result && typeof result.then === "function") throw new Error("async assertions are not supported");
                    if (!passed(result)) failures.push({ id: assertion.id, result: cloneValue(result) });
                } catch (error) {
                    failures.push({ id: assertion.id, error: String(error?.message || error) });
                }
            }
            return failures;
        }

        function handle(token, phase, passage) {
            if (!pending || pending.token !== token) return { ok: false, reason: "stale-transaction" };
            const transaction = pending;
            try {
                if (phase === ":passageinit") {
                    if (passage !== transaction.plan.entryPassage || transaction.status !== "pending-navigation") {
                        return { ok: true, status: "ignored" };
                    }
                    transaction.status = "applying";
                    transaction.receipt = state.apply(transaction.plan.writes, transaction.plan.allowedPaths);
                    const failures = runAssertions(transaction, phase, passage);
                    if (failures.length) {
                        return finish({ ok: false, reason: "post-apply-validation", failures }, { rollback: true });
                    }
                    transaction.status = "prepared";
                    return { ok: true, status: "prepared" };
                }
                if (phase === ":passagestart") {
                    if (passage !== transaction.plan.entryPassage || transaction.status !== "prepared") {
                        return { ok: true, status: "ignored" };
                    }
                    if (transaction.plan.onPassageStart) {
                        const result = transaction.plan.onPassageStart(context(transaction, phase, passage));
                        if (result && typeof result.then === "function") throw new Error("async lifecycle callbacks are not supported");
                        if (!passed(result)) {
                            return finish({ ok: false, reason: "entry-trigger-rejected" }, { rollback: true });
                        }
                    }
                    transaction.status = "started";
                    return { ok: true, status: "started" };
                }
                if (phase === ":passagedisplay") {
                    if (transaction.plan.onPassageDisplay && transaction.plan.triggerPassages.includes(passage)) {
                        const result = transaction.plan.onPassageDisplay(context(transaction, phase, passage));
                        if (result && typeof result.then === "function") {
                            throw new Error("async lifecycle callbacks are not supported");
                        }
                        if (!passed(result)) {
                            return finish({ ok: false, reason: "passage-display-trigger-rejected", passage }, { rollback: true });
                        }
                        if (!pending || pending.token !== transaction.token) return lastResult;
                    }
                    if (passage === transaction.plan.entryPassage
                        && passage !== transaction.plan.storyStart
                        && transaction.status === "started"
                        && transaction.plan.onEntryDisplay) {
                        transaction.status = "triggering";
                        const result = transaction.plan.onEntryDisplay(context(transaction, phase, passage));
                        if (result && typeof result.then === "function") {
                            throw new Error("async lifecycle callbacks are not supported");
                        }
                        if (!passed(result)) {
                            return finish({ ok: false, reason: "entry-display-trigger-rejected" }, { rollback: true });
                        }
                        if (!pending || pending.token !== transaction.token) return lastResult;
                        transaction.status = "triggered";
                        return { ok: true, status: "triggered" };
                    }
                    if (passage !== transaction.plan.storyStart
                        || !["prepared", "started", "triggering", "triggered"].includes(transaction.status)) {
                        return { ok: true, status: "ignored" };
                    }
                    if (transaction.plan.verify) {
                        const result = transaction.plan.verify(context(transaction, phase, passage));
                        if (result && typeof result.then === "function") throw new Error("async lifecycle callbacks are not supported");
                        if (!passed(result)) {
                            return finish({ ok: false, reason: "story-start-validation" }, { rollback: true });
                        }
                    }
                    return finish({ ok: true, status: "committed", eventId: transaction.plan.eventId });
                }
                return { ok: false, reason: "unknown-lifecycle-phase" };
            } catch (error) {
                return finish({
                    ok: false,
                    reason: "lifecycle-error",
                    error: String(error?.message || error),
                    applyRollback: error?.rollback || null,
                }, { rollback: true });
            }
        }

        function installHooks(transaction) {
            if (typeof env.on !== "function" || typeof env.off !== "function") {
                throw new Error("lifecycle event adapter is unavailable");
            }
            transaction.handlers = {};
            for (const event of LIFECYCLE_EVENTS) {
                const handler = payload => handle(
                    transaction.token,
                    event,
                    typeof env.passageTitle === "function" ? env.passageTitle(payload) : payload
                );
                transaction.handlers[event] = handler;
                env.on(event, handler);
            }
        }

        function installWatchdog(transaction) {
            const timeoutMs = transaction.plan.timeoutMs == null ? env.launchTimeoutMs : transaction.plan.timeoutMs;
            if (timeoutMs == null || timeoutMs === 0) return;
            if (!Number.isInteger(timeoutMs) || timeoutMs < 1) throw new Error("invalid launch watchdog timeout");
            if (typeof env.setTimer !== "function" || typeof env.clearTimer !== "function") {
                throw new Error("launch watchdog adapter is unavailable");
            }
            transaction.timeoutHandle = env.setTimer(() => {
                if (pending?.token === transaction.token) finish({
                    ok: false,
                    reason: "launch-timeout",
                    timeoutMs,
                    status: transaction.status,
                }, { rollback: true });
            }, timeoutMs);
        }

        function begin(input) {
            if (pending) return { ok: false, reason: "transaction-pending", pending: publicPending() };
            let plan;
            try {
                plan = normalizePlan(input);
                const actualVersion = typeof env.gameVersion === "function" ? env.gameVersion() : null;
                const policy = resolveVersionPolicy(env);
                if (!policy || typeof policy.assessHostVersion !== "function") {
                    throw new Error("story version policy is unavailable");
                }
                if (!policy.validateCatalogVersion(plan.gameVersion)) {
                    throw new Error(`unsupported catalog version: ${plan.gameVersion}`);
                }
                const versionAssessment = policy.assessHostVersion(actualVersion, plan.gameVersion);
                if (!versionAssessment.supported) {
                    throw new Error(`unsupported game version: expected ${versionAssessment.range.label}, got ${actualVersion || "unknown"} (${versionAssessment.code})`);
                }
                if (typeof env.passageExists !== "function" || !env.passageExists(plan.entryPassage)) {
                    throw new Error(`entry passage does not exist: ${plan.entryPassage}`);
                }
                if (!env.passageExists(plan.storyStart)) {
                    throw new Error(`story start does not exist: ${plan.storyStart}`);
                }
            } catch (error) {
                lastResult = freezeValue({ ok: false, reason: "invalid-plan", error: String(error?.message || error) });
                return lastResult;
            }
            const transaction = {
                token: nextToken++,
                plan,
                status: "pending-navigation",
                receipt: [],
                compensations: [],
                handlers: null,
                timeoutHandle: null,
                terminalResult: null,
            };
            pending = transaction;
            try {
                installHooks(transaction);
                installWatchdog(transaction);
                if (transaction.plan.beforeNavigation) {
                    const result = transaction.plan.beforeNavigation(context(transaction, "before-navigation", null));
                    if (result && typeof result.then === "function") throw new Error("async navigation callbacks are not supported");
                    if (!passed(result)) return finish({ ok: false, reason: "pre-navigation-rejected" }, { rollback: true });
                }
                if (typeof env.play !== "function") throw new Error("navigation adapter is unavailable");
                const navigationResult = env.play(plan.entryPassage);
                if (transaction.terminalResult) {
                    if (transaction.terminalResult.ok === false) {
                        return transaction.terminalResult;
                    }
                    return {
                        ok: true,
                        token: transaction.token,
                        recoveryPolicy: transaction.plan.recoveryPolicy,
                        status: transaction.terminalResult.status,
                    };
                }
                if (!passed(navigationResult)) {
                    throw new Error("navigation adapter rejected entry passage");
                }
                if (!pending || pending.token !== transaction.token) {
                    return lastResult?.ok === false
                        ? lastResult
                        : { ok: false, reason: "transaction-terminated" };
                }
                return {
                    ok: true,
                    token: transaction.token,
                    recoveryPolicy: transaction.plan.recoveryPolicy,
                };
            } catch (error) {
                if (transaction.terminalResult && transaction.terminalResult.ok === false) {
                    return transaction.terminalResult;
                }
                return finish({ ok: false, reason: "navigation-error", error: String(error?.message || error) }, { rollback: true });
            }
        }

        function rollback(reason = "manual-rollback") {
            if (!pending) return { ok: true, status: "no-pending-transaction" };
            return finish({ ok: false, reason }, { rollback: true });
        }

        function cancel(reason = "cancelled") {
            return rollback(reason);
        }

        return Object.freeze({
            DEFAULT_RECOVERY_POLICY,
            RECOVERY_POLICIES,
            read: state.read,
            begin,
            cancel,
            rollback,
            getPending: publicPending,
            getLastResult: () => lastResult,
        });
    }

    function browserEnvironment(root) {
        const namespace = ".CEStoryRuntime";
        return {
            roots: {
                V: () => root.State?.variables || root.V || {},
                T: () => root.State?.temporary || root.T || {},
            },
            gameVersion: () => root.StartConfig?.version || null,
            versionPolicy: () => root.setup?.CEStoryVersionPolicy || null,
            passageExists: name => {
                const story = root.SugarCube?.Story || root.Story;
                return typeof story?.has === "function" && story.has(name);
            },
            play: name => {
                const engine = root.Engine || root.SugarCube?.Engine;
                if (!engine || typeof engine.play !== "function") throw new Error("Engine.play is unavailable");
                engine.play(name);
            },
            passageTitle: event => event?.passage?.title || event?.passage?.name || event?.title || root.State?.passage,
            on: (event, handler) => root.jQuery(root.document).on(event + namespace, handler),
            off: (event, handler) => root.jQuery(root.document).off(event + namespace, handler),
            launchTimeoutMs: 15000,
            setTimer: (handler, delay) => root.setTimeout(handler, delay),
            clearTimer: handle => root.clearTimeout(handle),
            log: result => root.console?.info("[Cheat Extended][StoryRuntime]", result),
        };
    }

    return {
        DEFAULT_RECOVERY_POLICY,
        RECOVERY_POLICIES,
        LIFECYCLE_EVENTS,
        cloneValue,
        freezeValue,
        equalValue,
        parsePath,
        validateWrites,
        createStateAdapter,
        createRuntime,
        browserEnvironment,
        resolveVersionPolicy,
    };
});
