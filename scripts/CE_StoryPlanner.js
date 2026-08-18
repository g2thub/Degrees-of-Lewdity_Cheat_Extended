/** Pure typed-condition planner for auditable story launcher state changes. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        const mount = () => {
            if (!target.setup || !Object.isExtensible(target.setup)) return false;
            target.setup.CEStoryPlanner = pluginApi;
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return;
        const namespace = ".CEStoryPlannerRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const CONDITION_KINDS = Object.freeze(["gte", "lt", "equals", "in-set", "includes"]);
    const REMEDY_KINDS = Object.freeze(["set-boundary", "set-below", "unsupported"]);

    function operandValue(operand, snapshot) {
        if (!operand || typeof operand !== "object" || Array.isArray(operand)) {
            return { ok: false, reason: "invalid-operand" };
        }
        if (Object.prototype.hasOwnProperty.call(operand, "value")) {
            return { ok: true, value: operand.value };
        }
        if (typeof operand.path !== "string" || !operand.path) {
            return { ok: false, reason: "invalid-operand" };
        }
        if (!Object.prototype.hasOwnProperty.call(snapshot, operand.path)) {
            return { ok: false, reason: "missing-state", path: operand.path };
        }
        return { ok: true, value: snapshot[operand.path] };
    }

    function evaluate(condition, snapshot) {
        if (!condition || !CONDITION_KINDS.includes(condition.kind)) {
            return { ok: false, satisfied: false, reason: "unsupported-condition" };
        }
        const left = operandValue(condition.left, snapshot);
        const right = operandValue(condition.right, snapshot);
        if (!left.ok) return { ok: false, satisfied: false, ...left };
        if (!right.ok) return { ok: false, satisfied: false, ...right };
        if (["gte", "lt"].includes(condition.kind)
            && (!Number.isFinite(left.value) || !Number.isFinite(right.value))) {
            return { ok: false, satisfied: false, reason: "invalid-number" };
        }
        if (["in-set", "includes"].includes(condition.kind) && !Array.isArray(right.value)) {
            return { ok: false, satisfied: false, reason: "invalid-set" };
        }
        let satisfied = false;
        if (condition.kind === "gte") satisfied = left.value >= right.value;
        if (condition.kind === "lt") satisfied = left.value < right.value;
        if (condition.kind === "equals") satisfied = Object.is(left.value, right.value);
        if (condition.kind === "in-set") satisfied = right.value.includes(left.value);
        if (condition.kind === "includes") {
            if (typeof left.value === "string") satisfied = right.value.some(value => left.value.includes(value));
            else if (Array.isArray(left.value)) satisfied = right.value.some(value => left.value.includes(value));
            else return { ok: false, satisfied: false, reason: "invalid-collection" };
        }
        return { ok: true, satisfied, actual: left.value, expected: right.value };
    }

    function remedyValue(remedy, snapshot) {
        if (remedy.kind === "set-boundary") return operandValue(remedy.value, snapshot);
        if (remedy.kind === "set-below") {
            const upper = operandValue(remedy.upper, snapshot);
            if (!upper.ok) return upper;
            const step = remedy.step == null ? 1 : Number(remedy.step);
            if (!Number.isFinite(upper.value) || !Number.isFinite(step) || step <= 0) {
                return { ok: false, reason: "invalid-boundary" };
            }
            return { ok: true, value: upper.value - step };
        }
        return { ok: false, reason: "unsupported-remedy" };
    }

    function diagnostic(requirement, code, detail = {}) {
        return { requirementId: requirement.id, code, ...detail };
    }

    function planMinimumChanges(input) {
        const requirements = Array.isArray(input?.requirements) ? input.requirements : [];
        const snapshot = input?.snapshot && typeof input.snapshot === "object" ? input.snapshot : {};
        const allowedPaths = new Set(Array.isArray(input?.allowedPaths) ? input.allowedPaths : []);
        const diagnostics = [];
        const evaluations = [];
        const writesByPath = new Map();
        const sorted = [...requirements].sort((a, b) => String(a?.id).localeCompare(String(b?.id)));

        for (const requirement of sorted) {
            if (!requirement || typeof requirement.id !== "string" || !requirement.id) {
                diagnostics.push({ requirementId: null, code: "invalid-requirement" });
                continue;
            }
            const result = evaluate(requirement.condition, snapshot);
            evaluations.push({ id: requirement.id, ...result });
            if (!result.ok) {
                diagnostics.push(diagnostic(requirement, result.reason, result.path ? { path: result.path } : {}));
                continue;
            }
            if (result.satisfied) continue;

            const remedy = requirement.remedy;
            if (!remedy || !REMEDY_KINDS.includes(remedy.kind)) {
                diagnostics.push(diagnostic(requirement, "unsupported-remedy"));
                continue;
            }
            if (remedy.kind === "unsupported") {
                diagnostics.push(diagnostic(requirement, remedy.code || "unsupported-remedy", {
                    message: remedy.message || "No approved automatic remedy is available.",
                    ...(remedy.suggestion ? { suggestion: remedy.suggestion } : {}),
                }));
                continue;
            }
            if (typeof remedy.path !== "string" || !allowedPaths.has(remedy.path)) {
                diagnostics.push(diagnostic(requirement, "path-not-allowlisted", { path: remedy?.path || null }));
                continue;
            }
            const target = remedyValue(remedy, snapshot);
            if (!target.ok) {
                diagnostics.push(diagnostic(requirement, target.reason, target.path ? { path: target.path } : {}));
                continue;
            }
            if (Object.is(snapshot[remedy.path], target.value)) continue;
            const simulated = { ...snapshot, [remedy.path]: target.value };
            const recheck = evaluate(requirement.condition, simulated);
            if (!recheck.ok || !recheck.satisfied) {
                diagnostics.push(diagnostic(requirement, "remedy-does-not-satisfy", { path: remedy.path }));
                continue;
            }
            const previous = writesByPath.get(remedy.path);
            if (previous && !Object.is(previous.value, target.value)) {
                diagnostics.push(diagnostic(requirement, "conflicting-remedy", { path: remedy.path }));
                continue;
            }
            writesByPath.set(remedy.path, { path: remedy.path, value: target.value, requirementId: requirement.id });
        }

        const writes = [...writesByPath.values()].sort((a, b) => a.path.localeCompare(b.path));
        const simulated = { ...snapshot };
        writes.forEach(write => { simulated[write.path] = write.value; });
        const recheck = sorted.filter(requirement => requirement?.id).map(requirement => ({
            id: requirement.id,
            ...evaluate(requirement.condition, simulated),
        }));
        for (const result of recheck) {
            if (result.ok && result.satisfied) continue;
            if (diagnostics.some(item => item.requirementId === result.id)) continue;
            diagnostics.push({ requirementId: result.id, code: "remedy-does-not-satisfy" });
        }
        return {
            ok: diagnostics.length === 0,
            writes,
            diagnostics,
            evaluations,
            recheck,
            unmet: evaluations.filter(item => item.ok && !item.satisfied).map(item => item.id),
        };
    }

    return { CONDITION_KINDS, REMEDY_KINDS, operandValue, evaluate, planMinimumChanges };
});
