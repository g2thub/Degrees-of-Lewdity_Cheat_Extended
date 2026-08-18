/** Fail-closed transactions for pregnancy, endings, and persistent writes. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => {
        if (target.setup && Object.isExtensible(target.setup)) {
            target.setup.CEStoryHighRiskAdapter = api;
        }
        return api;
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const KINDS = Object.freeze(["narrative-ending", "pregnancy-event"]);
    const PREGNANCY_PATHS = Object.freeze(new Set([
        "pregnancyStats", "children", "babyCount", "pregnancy",
        "sexStats", "birthHistory", "fertilityCycle",
    ]));

    function clone(value) {
        if (value === undefined || value === null || typeof value !== "object") return value;
        if (typeof structuredClone === "function") return structuredClone(value);
        return JSON.parse(JSON.stringify(value));
    }

    function diagnostics(host, contract) {
        const errors = [];
        if (!contract || typeof contract !== "object") return [{ code: "high-risk-contract-required" }];
        if (!KINDS.includes(contract.kind)) errors.push({ code: "unsupported-high-risk-kind" });
        if (contract.terminal === true) errors.push({ code: "terminal-ending-prohibited" });
        if (!Array.isArray(contract.externalWrites)) errors.push({ code: "external-write-inventory-required" });
        else if (contract.externalWrites.length) errors.push({ code: "external-writes-prohibited", paths: [...contract.externalWrites] });
        if (!Array.isArray(contract.statePaths)) errors.push({ code: "state-path-inventory-required" });
        else {
            const invalid = contract.statePaths.filter(path => typeof path !== "string" || !path);
            if (invalid.length) errors.push({ code: "invalid-state-path" });
            if (new Set(contract.statePaths).size !== contract.statePaths.length) errors.push({ code: "duplicate-state-path" });
            if (contract.kind === "narrative-ending" && contract.statePaths.length) {
                errors.push({ code: "narrative-ending-must-be-read-only" });
            }
            if (contract.kind === "pregnancy-event") {
                const unknown = contract.statePaths.filter(path => !PREGNANCY_PATHS.has(path));
                if (!contract.statePaths.length) errors.push({ code: "pregnancy-state-inventory-empty" });
                if (unknown.length) errors.push({ code: "pregnancy-state-path-unapproved", paths: unknown });
            }
        }
        for (const method of ["readState", "writeState", "runWithExternalWritesBlocked", "executeNative"]) {
            if (typeof host?.[method] !== "function") errors.push({ code: "host-api-unavailable", method });
        }
        return errors;
    }

    function createTransaction(host, contract) {
        const errors = diagnostics(host, contract);
        if (errors.length) return Object.freeze({ ok: false, diagnostics: errors });

        const snapshot = Object.freeze(Object.fromEntries(
            contract.statePaths.map(path => [path, clone(host.readState(path))])
        ));
        let applied = false;
        let compensated = false;

        function apply() {
            if (applied) throw new Error("high-risk-transaction-already-applied");
            applied = true;
            return host.runWithExternalWritesBlocked(() => host.executeNative(contract.nativeTrigger));
        }

        function compensate() {
            if (!applied || compensated) return false;
            for (const path of [...contract.statePaths].reverse()) {
                host.writeState(path, clone(snapshot[path]));
            }
            compensated = true;
            return true;
        }

        return Object.freeze({
            ok: true,
            changed: contract.statePaths.length > 0,
            kind: contract.kind,
            writes: Object.freeze([...contract.statePaths]),
            externalWrites: Object.freeze([]),
            snapshot,
            apply,
            compensate,
        });
    }

    return { KINDS, PREGNANCY_PATHS, diagnostics, createTransaction };
});
