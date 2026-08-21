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
    const MIN_SUPPORTED_VERSION = BASELINE_VERSION;
    const MAX_EXCLUSIVE_VERSION = "0.5.11.0";
    const SUPPORTED_RANGE = Object.freeze({
        minInclusive: MIN_SUPPORTED_VERSION,
        maxExclusive: MAX_EXCLUSIVE_VERSION,
        label: ">=0.5.10.12 <0.5.11.0",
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
        return typeof value === "string" && value === BASELINE_VERSION;
    }

    function assessment(status, actual, code, supported) {
        return Object.freeze({
            supported,
            status,
            code,
            expected: BASELINE_VERSION,
            actual: actual == null ? null : String(actual),
            range: SUPPORTED_RANGE,
        });
    }

    function assessHostVersion(actual, catalogVersion = BASELINE_VERSION) {
        if (!validateCatalogVersion(catalogVersion)) {
            return assessment("unsupported-catalog", actual, "unsupported-catalog-version", false);
        }
        if (actual == null || (typeof actual === "string" && actual.trim() === "")) {
            return assessment("unavailable", actual, "game-version-unavailable", false);
        }
        const parsed = parseGameVersion(actual);
        if (!parsed) return assessment("invalid", actual, "game-version-invalid", false);
        if (compareGameVersions(parsed, MIN_SUPPORTED_VERSION) < 0) {
            return assessment("too-old", actual, "game-version-too-old", false);
        }
        if (compareGameVersions(parsed, MAX_EXCLUSIVE_VERSION) >= 0) {
            return assessment("outside-range", actual, "game-version-outside-supported-range", false);
        }
        if (compareGameVersions(parsed, BASELINE_VERSION) === 0) {
            return assessment("exact", actual, null, true);
        }
        return assessment("compatible-forward", actual, null, true);
    }

    function isHostVersionSupported(actual, catalogVersion = BASELINE_VERSION) {
        return assessHostVersion(actual, catalogVersion).supported;
    }

    return {
        BASELINE_VERSION,
        SUPPORTED_RANGE,
        parseGameVersion,
        compareGameVersions,
        validateCatalogVersion,
        assessHostVersion,
        isHostVersionSupported,
    };
});
