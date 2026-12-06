/** Shared provenance and runtime host-version policy for the Story Launcher. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        let installed = false;
        const mount = () => {
            const setup = target.setup;
            if (!setup || (typeof setup !== "object" && typeof setup !== "function")) return false;
            if (!Object.isExtensible(setup)) return false;
            setup.CEStoryVersionPolicy = pluginApi;
            installed = true;
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const namespace = ".CEStoryVersionPolicyRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const BASELINE_VERSION = "0.5.10.12";
    const PHASE1_BASELINE_VERSION = "0.5.13.8";
    const SUPPORTED_CATALOG_VERSIONS = Object.freeze([BASELINE_VERSION, PHASE1_BASELINE_VERSION]);
    const SUPPORTED_RANGE = Object.freeze({
        enforced: false,
        minInclusive: null,
        maxExclusive: null,
        label: "host version ignored",
    });
    const VERSION_PATTERN = /^[vV]?(\d+)\.(\d+)\.(\d+)\.(\d+)$/;

    function parseGameVersion(value) {
        if (typeof value !== "string") return null;
        const raw = value.trim();
        const match = VERSION_PATTERN.exec(raw);
        if (!match) return null;
        const parts = match.slice(1).map(Number);
        if (!parts.every(Number.isSafeInteger)) return null;
        return Object.freeze({
            raw,
            normalized: parts.join("."),
            parts: Object.freeze(parts),
        });
    }

    function parsedVersion(value) {
        if (value && typeof value === "object" && Array.isArray(value.parts)
            && value.parts.length === 4 && value.parts.every(Number.isSafeInteger)) {
            return value;
        }
        return parseGameVersion(value);
    }

    function compareGameVersions(left, right) {
        const a = parsedVersion(left);
        const b = parsedVersion(right);
        if (!a || !b) throw new TypeError("compareGameVersions requires valid four-part game versions");
        for (let index = 0; index < 4; index += 1) {
            if (a.parts[index] < b.parts[index]) return -1;
            if (a.parts[index] > b.parts[index]) return 1;
        }
        return 0;
    }

    function validateCatalogVersion(value) {
        return typeof value === "string" && SUPPORTED_CATALOG_VERSIONS.includes(value);
    }

    function assessment(status, actual, code, supported, expected = BASELINE_VERSION) {
        return Object.freeze({
            supported,
            status,
            code,
            expected,
            actual: actual == null ? null : String(actual),
            range: SUPPORTED_RANGE,
        });
    }

    function assessHostVersion(actual, catalogVersion = BASELINE_VERSION) {
        if (!validateCatalogVersion(catalogVersion)) {
            return assessment("unsupported-catalog", actual, "unsupported-catalog-version", false, BASELINE_VERSION);
        }
        const parsed = parseGameVersion(actual);
        if (parsed && compareGameVersions(parsed, catalogVersion) === 0) {
            return assessment("exact", actual, null, true, catalogVersion);
        }
        return assessment("ignored", actual, null, true, catalogVersion);
    }

    function isHostVersionSupported(actual, catalogVersion = BASELINE_VERSION) {
        return assessHostVersion(actual, catalogVersion).supported;
    }

    function isObject(value) {
        return Boolean(value) && typeof value === "object" && !Array.isArray(value);
    }

    function assessFacadeDependencies(host) {
        const setup = host?.setup || null;
        const deps = host?.dependencies || null;
        const checks = [
            ["versionPolicy", "setup.CEStoryVersionPolicy", Boolean(setup?.CEStoryVersionPolicy || deps?.versionPolicy)],
            ["recipeSchema", "setup.CEStoryRecipeSchema", Boolean(setup?.CEStoryRecipeSchema || deps?.recipeSchema)],
            ["catalog", "setup.CEStoryCatalog", Boolean(setup?.CEStoryCatalog || deps?.catalog)],
            ["runtime", "setup.CEStoryRuntime", Boolean(setup?.CEStoryRuntime || deps?.runtime)],
            ["sandbox", "setup.CEStorySandbox", Boolean(setup?.CEStorySandbox || deps?.sandbox)],
            ["poolPin", "setup.CEStoryPoolPin", Boolean(setup?.CEStoryPoolPin || deps?.poolPin)],
            ["widgetTrigger", "setup.CEStoryWidgetTrigger", Boolean(setup?.CEStoryWidgetTrigger || deps?.widgetTrigger)],
            ["chastityOverride", "setup.CEStoryChastityOverride", Boolean(setup?.CEStoryChastityOverride || deps?.chastityOverride)],
            ["recipeRunner", "setup.CEStoryRecipeRunner", Boolean(setup?.CEStoryRecipeRunner || deps?.recipeRunner)],
            ["storyEvents", "setup.CEStoryEvents", Boolean(setup?.CEStoryEvents || deps?.storyEvents)],
            ["tabManager", "CE_TabManager.register", typeof host?.CE_TabManager?.register === "function"],
            ["document", "document", Boolean(host?.document)],
        ];
        const capabilities = {};
        const missing = [];
        for (const [key, label, present] of checks) {
            capabilities[key] = present;
            if (!present) missing.push(label);
        }
        return {
            ready: missing.length === 0,
            missing: Object.freeze(missing),
            capabilities: Object.freeze(capabilities),
        };
    }

    function assessHostCapabilities(host) {
        const story = host?.SugarCube?.Story || host?.Story || null;
        const engine = host?.SugarCube?.Engine || host?.Engine || null;
        const state = host?.SugarCube?.State || host?.State || null;
        const macro = host?.SugarCube?.Macro || host?.Macro || null;
        const wikifier = host?.SugarCube?.Wikifier || host?.Wikifier || null;

        const requiredChecks = [
            ["storyHas", "Story.has", typeof story?.has === "function"],
            ["storyGet", "Story.get", typeof story?.get === "function"],
            ["enginePlay", "Engine.play", typeof engine?.play === "function"],
            ["stateVariables", "State.variables", isObject(state?.variables)],
            ["stateTemporary", "State.temporary", isObject(state?.temporary)],
            ["wikifier", "Wikifier", typeof wikifier === "function" || typeof wikifier?.wikifyEval === "function"],
        ];

        const capabilities = {};
        const missing = [];
        for (const [key, label, present] of requiredChecks) {
            capabilities[key] = present;
            if (!present) missing.push(label);
        }

        const hasPoolOverrideVar = isObject(state?.variables)
            && Object.prototype.hasOwnProperty.call(state.variables, "eventPoolOverride");
        const hasRuneventpool = typeof macro?.has === "function" && macro.has("runeventpool") === true;
        const eventPoolOverride = Boolean(
            hasPoolOverrideVar
            || hasRuneventpool
            || host?.eventPoolOverride === true
            || host?.capabilities?.eventPoolOverride === true
        );
        capabilities.eventPoolOverride = eventPoolOverride;
        const optionalMissing = eventPoolOverride ? [] : ["eventPoolOverride"];

        const facade = assessFacadeDependencies(host);
        capabilities.facade = facade.capabilities;

        const ok = missing.length === 0;
        return Object.freeze({
            ok,
            supported: ok,
            ready: ok && facade.ready,
            facadeReady: facade.ready,
            capabilities: Object.freeze(capabilities),
            missing: Object.freeze(missing),
            optionalMissing: Object.freeze(optionalMissing),
            facadeMissing: facade.missing,
        });
    }

    return {
        BASELINE_VERSION,
        PHASE1_BASELINE_VERSION,
        SUPPORTED_CATALOG_VERSIONS,
        SUPPORTED_RANGE,
        parseGameVersion,
        compareGameVersions,
        validateCatalogVersion,
        assessHostVersion,
        isHostVersionSupported,
        assessHostCapabilities,
    };
});
