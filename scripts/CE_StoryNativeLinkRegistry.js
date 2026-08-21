/** Unified event-level facade for zero-write native source-link contracts. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        let installed = false;
        const mount = () => {
            if (!target.setup || !Object.isExtensible(target.setup)) return false;
            const facade = pluginApi.createBrowserFacadeFromRegistries(target, [
                {
                    registryId: "wave3a",
                    registry: target.setup.CEStoryWave3AContractRegistry,
                },
                {
                    registryId: "low-risk-bulk",
                    registry: target.setup.CEStoryLowRiskBulkContractRegistry,
                },
            ]);
            target.setup.CEStoryNativeLinkRegistry = facade;
            target.setup.CEStoryNativeLinkContractRegistry = pluginApi;
            installed = true;
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const namespace = ".CEStoryNativeLinkRegistryRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
        return installed;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const GAME_VERSION = "0.5.10.12";
    const SHA256 = /^[a-f0-9]{64}$/i;
    const LINK_RULE = "launch only when exactly one visible native link targets storyStart";
    const RISK_LEVELS = new Set(["R0", "R1", "R2", "R3"]);
    const nodeVersionPolicy = typeof require === "function"
        ? require("./CE_StoryVersionPolicy.js")
        : null;

    function versionPolicy(root) {
        return root?.setup?.CEStoryVersionPolicy
            || (typeof window !== "undefined" ? window.setup?.CEStoryVersionPolicy : null)
            || nodeVersionPolicy;
    }
    // Backward-compatible alias for callers of the short-lived 2026-08-20 API.
    function isVersionCompatible(eventVersion, gameVersion) {
        return versionPolicy()?.isHostVersionSupported?.(gameVersion, eventVersion) === true;
    }

    function clone(value, seen = new Map()) {
        if (value === null || typeof value !== "object") return value;
        if (seen.has(value)) return seen.get(value);
        const copy = Array.isArray(value) ? [] : {};
        seen.set(value, copy);
        Object.keys(value).forEach(key => { copy[key] = clone(value[key], seen); });
        return copy;
    }

    function freeze(value, seen = new Set()) {
        if (!value || typeof value !== "object" || seen.has(value)) return value;
        seen.add(value);
        Object.values(value).forEach(child => freeze(child, seen));
        return Object.freeze(value);
    }

    function requiredString(value, field) {
        if (typeof value !== "string" || !value.trim()) throw new Error(`native-link contract requires ${field}`);
        return value;
    }

    function contractsFromRegistry(registry, registryId = "native-link") {
        if (!registry || typeof registry !== "object" || Array.isArray(registry)) {
            throw new Error(`${registryId} contract registry must be an object`);
        }
        const policy = versionPolicy();
        if (!policy || typeof policy.validateCatalogVersion !== "function") {
            throw new Error("story version policy is unavailable");
        }
        if (!policy.validateCatalogVersion(registry.gameVersion)) {
            throw new Error(`unsupported ${registryId} registry game version: ${registry.gameVersion ?? "missing"}`);
        }
        if (!Array.isArray(registry.contracts)) {
            throw new Error(`${registryId} contract registry requires contracts`);
        }
        return registry.contracts.map(contract => {
            if (!contract || typeof contract !== "object" || Array.isArray(contract)
                || Object.prototype.hasOwnProperty.call(contract, "gameVersion")) return contract;
            return { ...contract, gameVersion: registry.gameVersion };
        });
    }

    function normalizeContract(input) {
        if (!input || typeof input !== "object" || Array.isArray(input)) {
            throw new Error("native-link contract must be an object");
        }
        requiredString(input.eventId, "eventId");
        requiredString(input.entryPassage, "entryPassage");
        requiredString(input.storyStart, "storyStart");
        const policy = versionPolicy();
        if (!policy || typeof policy.validateCatalogVersion !== "function") {
            throw new Error("story version policy is unavailable");
        }
        if (!policy.validateCatalogVersion(input.gameVersion)) {
            throw new Error(`unsupported native-link game version: ${input.gameVersion}`);
        }
        if (!RISK_LEVELS.has(input.riskLevel)) throw new Error(`invalid native-link risk level: ${input.eventId}`);
        if (input.promotion?.status !== "integration-ready") {
            throw new Error(`native-link contract is not integration-ready: ${input.eventId}`);
        }
        if (input.promotion?.verified === true) {
            throw new Error(`native-link contract cannot claim verified: ${input.eventId}`);
        }

        const fingerprints = input.sourceFingerprints;
        if (!Array.isArray(fingerprints) || fingerprints.length !== 2
            || fingerprints.some(value => typeof value !== "string" || !SHA256.test(value))) {
            throw new Error(`native-link contract requires SHA-256 sourceFingerprints: ${input.eventId}`);
        }

        const condition = input.conditionContract;
        if (!condition || condition.mode !== "native-link-presence"
            || condition.rule !== LINK_RULE || condition.failure !== "fail-closed-without-state-write") {
            throw new Error(`native-link condition contract is incomplete: ${input.eventId}`);
        }

        const remedy = input.remedyContract || {};
        if (remedy.mode !== "already-satisfied-only"
            || !Array.isArray(remedy.allowedPaths) || remedy.allowedPaths.length
            || !Array.isArray(remedy.writes) || remedy.writes.length
            || remedy.inventedState !== false) {
            throw new Error(`native-link contract permits state writes: ${input.eventId}`);
        }

        const rollback = input.rollbackContract || {};
        if (rollback.adapterWrites !== 0 || !Array.isArray(rollback.cleanup)
            || !rollback.cleanup.includes("remove-runtime-lifecycle-hooks")
            || !rollback.cleanup.includes("clear-launch-watchdog")) {
            throw new Error(`native-link rollback contract is incomplete: ${input.eventId}`);
        }

        const evidence = input.sourceLinkEvidence;
        if (evidence != null) {
            const sourceHash = typeof evidence.sourceSha256 === "string" ? evidence.sourceSha256 : "";
            const targetHash = typeof evidence.targetSha256 === "string" ? evidence.targetSha256 : "";
            const fingerprintSet = new Set(fingerprints.map(value => value.toLowerCase()));
            if (typeof evidence !== "object" || Array.isArray(evidence)
                || typeof evidence.hostRef !== "string" || !evidence.hostRef.trim()
                || !SHA256.test(sourceHash)
                || !SHA256.test(targetHash)
                || evidence.count !== 1 || evidence.target !== input.storyStart
                || !fingerprintSet.has(sourceHash.toLowerCase())
                || !fingerprintSet.has(targetHash.toLowerCase())) {
                throw new Error(`native-link source-link evidence is incomplete: ${input.eventId}`);
            }
        }

        const normalized = clone(input);
        normalized.gameVersion = GAME_VERSION;
        normalized.adapterKind = "native-link";
        normalized.verificationProfile = "native-link";
        normalized.evidenceMode = evidence == null ? "fingerprint-pair" : "structured-link";
        normalized.sourceFingerprints = [...fingerprints];
        return freeze(normalized);
    }

    function visible(node, root) {
        if (!node) return false;
        if (node.hidden === true || node.getAttribute?.("hidden") != null
            || node.getAttribute?.("aria-hidden") === "true") return false;
        const getStyle = root?.getComputedStyle;
        if (typeof getStyle === "function") {
            const style = getStyle.call(root, node);
            if (style && (style.display === "none" || style.visibility === "hidden" || style.opacity === "0")) return false;
        }
        return true;
    }

    function browserAdapter(root) {
        function findVisibleLinks(passage) {
            const nodes = root.document?.querySelectorAll?.("#passages .passage:last-child a[data-passage]") || [];
            return [...nodes].filter(node => node.getAttribute?.("data-passage") === passage && visible(node, root));
        }
        return Object.freeze({
            visibleLinks: findVisibleLinks,
            followPassageLink: passage => {
                const links = findVisibleLinks(passage);
                if (links.length !== 1 || typeof links[0].click !== "function") {
                    throw new Error(`expected exactly one visible native source link for ${passage}; found ${links.length}`);
                }
                links[0].click();
                return true;
            },
        });
    }

    function currentPassage(root) {
        return root.State?.passage || root.State?.variables?.passage || root.V?.passage || null;
    }

    function createRuntimePlan(contract, adapter) {
        return {
            eventId: contract.eventId,
            gameVersion: contract.gameVersion,
            entryPassage: contract.entryPassage,
            storyStart: contract.storyStart,
            evidenceMode: contract.evidenceMode,
            allowedPaths: [],
            triggerAllowedPaths: [],
            writes: [],
            assertions: [],
            onEntryDisplay: () => adapter.followPassageLink(contract.storyStart),
            verify: context => context.passage === contract.storyStart,
        };
    }

    function createEventAdapter(root, contract) {
        const adapter = browserAdapter(root);
        const inspect = () => {
            const diagnostics = [];
            const actualVersion = root.StartConfig?.version || null;
            const policy = versionPolicy(root);
            let versionAssessment = null;
            if (!policy || typeof policy.assessHostVersion !== "function") {
                diagnostics.push({ code: "version-policy-unavailable" });
            } else {
                versionAssessment = policy.assessHostVersion(actualVersion, contract.gameVersion);
                if (!versionAssessment.supported) {
                    diagnostics.push({
                        code: "game-version-mismatch",
                        reason: versionAssessment.code,
                        expected: contract.gameVersion,
                        actual: actualVersion,
                        supportedRange: versionAssessment.range,
                    });
                }
            }
            const story = root.SugarCube?.Story || root.Story;
            if (typeof story?.has !== "function") {
                diagnostics.push({ code: "passage-api-unavailable" });
            } else {
                if (!story.has(contract.entryPassage)) diagnostics.push({ code: "entry-passage-unavailable", passage: contract.entryPassage });
                if (!story.has(contract.storyStart)) diagnostics.push({ code: "story-start-unavailable", passage: contract.storyStart });
            }
            if (!root.setup?.CEStoryRuntime || typeof root.setup.CEStoryRuntime.begin !== "function") {
                diagnostics.push({ code: "runtime-adapter-unavailable" });
            }
            const passage = currentPassage(root);
            if (passage === contract.entryPassage) {
                const count = adapter.visibleLinks(contract.storyStart).length;
                if (count !== 1) diagnostics.push({ code: "native-link-not-unique", expected: 1, actual: count });
            }
            return freeze({
                ok: diagnostics.length === 0,
                eventId: contract.eventId,
                gameVersion: contract.gameVersion,
                entryPassage: contract.entryPassage,
                storyStart: contract.storyStart,
                verificationProfile: "native-link",
                evidenceMode: contract.evidenceMode,
                writes: [],
                allowedPaths: [],
                diagnostics,
                versionAssessment,
                contract,
            });
        };
        const launch = () => {
            const plan = inspect();
            if (!plan.ok) return { ok: false, reason: "conditions-unresolved", plan };
            try {
                return root.setup.CEStoryRuntime.begin(createRuntimePlan(contract, adapter));
            } catch (error) {
                return { ok: false, reason: "native-link-launch-error", error: String(error?.message || error), plan };
            }
        };
        return Object.freeze({ inspect, launch });
    }

    function createBrowserFacade(root, inputs = [], initialErrors = []) {
        const byId = new Map();
        const errors = initialErrors.map(error => ({ ...error }));
        for (const input of inputs || []) {
            let contract;
            try { contract = normalizeContract(input); }
            catch (error) {
                const eventId = typeof input?.eventId === "string" && input.eventId.trim()
                    ? input.eventId : null;
                const message = String(error?.message || error);
                errors.push({
                    eventId,
                    code: "invalid-native-link-contract",
                    error: message,
                    reason: message,
                });
                continue;
            }
            if (byId.has(contract.eventId)) {
                errors.push({
                    eventId: contract.eventId,
                    code: "duplicate-native-link-contract",
                    error: "duplicate native-link contract",
                    reason: "duplicate native-link contract",
                });
                continue;
            }
            byId.set(contract.eventId, { contract, adapter: createEventAdapter(root, contract) });
        }
        const adapterFor = eventId => byId.get(eventId)?.adapter || null;
        return Object.freeze({
            eventIds: () => [...byId.keys()],
            contracts: () => [...byId.values()].map(row => row.contract),
            errors: () => errors.map(error => ({ ...error })),
            rejectedEventIds: () => [...new Set(errors.map(error => error.eventId).filter(Boolean))],
            adapterFor,
            inspect: eventId => adapterFor(eventId)?.inspect() || null,
            launch: eventId => adapterFor(eventId)?.launch() || { ok: false, reason: "unknown-native-link-event" },
        });
    }

    function createBrowserFacadeFromRegistries(root, sources = []) {
        const inputs = [];
        const errors = [];
        for (const source of sources || []) {
            const registryId = typeof source?.registryId === "string" && source.registryId.trim()
                ? source.registryId : "native-link";
            try {
                inputs.push(...contractsFromRegistry(source?.registry, registryId));
            } catch (error) {
                const message = String(error?.message || error);
                errors.push({
                    eventId: null,
                    registryId,
                    code: "invalid-native-link-registry",
                    error: message,
                    reason: message,
                });
            }
        }
        return createBrowserFacade(root, inputs, errors);
    }

    return {
        GAME_VERSION,
        LINK_RULE,
        isVersionCompatible,
        versionPolicy,
        contractsFromRegistry,
        normalizeContract,
        browserAdapter,
        createRuntimePlan,
        createEventAdapter,
        createBrowserFacade,
        createBrowserFacadeFromRegistries,
    };
});
