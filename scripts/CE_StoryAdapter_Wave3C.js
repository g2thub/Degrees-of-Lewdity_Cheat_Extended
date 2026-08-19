/** Generic no-write R2 adapter for Wave 3C unique native-link contracts. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        const mount = () => {
            if (!target.setup || !Object.isExtensible(target.setup)) return false;
            const contracts = target.setup.CEStoryWave3CContracts || [];
            target.setup.CEStoryWave3C = pluginApi.createFacade(target, contracts);
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return;
        const namespace = ".CEStoryWave3CRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const GAME_VERSION = "0.5.10.12";
    const SHA256 = /^[a-f0-9]{64}$/i;
    const REQUIRED_CLEANUP = [
        "remove-runtime-lifecycle-hooks",
        "clear-launch-watchdog",
        "clear-pending-transaction",
    ];

    /**
     * Check if two game versions are compatible.
     * Allows build number differences (0.5.10.X) but blocks major/minor/patch changes.
     */
    function isVersionCompatible(eventVersion, gameVersion) {
        if (eventVersion === gameVersion) return true;
        if (!eventVersion || !gameVersion) return false;

        const eventParts = String(eventVersion).split('.');
        const gameParts = String(gameVersion).split('.');

        // Must have at least 3 parts (major.minor.patch)
        if (eventParts.length < 3 || gameParts.length < 3) return false;

        // Compare major.minor.patch (indices 0, 1, 2)
        // Allow build number (index 3) to differ
        for (let i = 0; i < 3; i++) {
            if (eventParts[i] !== gameParts[i]) return false;
        }

        return true;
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

    function visible(node, root) {
        if (!node) return false;
        if (node.hidden === true || node.getAttribute?.("hidden") != null
            || node.getAttribute?.("aria-hidden") === "true") return false;
        const getStyle = root?.getComputedStyle;
        if (typeof getStyle === "function") {
            const style = getStyle.call(root, node);
            if (style && (style.display === "none" || style.visibility === "hidden" || style.opacity === "0")) {
                return false;
            }
        }
        return true;
    }

    function normalizeContract(input) {
        if (!input || typeof input !== "object" || Array.isArray(input)) {
            throw new Error("Wave 3C contract must be an object");
        }
        if (typeof input.eventId !== "string" || !input.eventId.trim()) throw new Error("Wave 3C contract requires eventId");
        if (typeof input.entryPassage !== "string" || !input.entryPassage.trim()) {
            throw new Error(`Wave 3C contract requires entryPassage: ${input.eventId}`);
        }
        if (typeof input.storyStart !== "string" || !input.storyStart.trim()) {
            throw new Error(`Wave 3C contract requires storyStart: ${input.eventId}`);
        }
        if (input.riskLevel !== "R2") throw new Error(`Wave 3C contract is not R2: ${input.eventId}`);
        if (input.promotion?.verified === true) throw new Error(`Wave 3C contract cannot claim verified: ${input.eventId}`);
        const fingerprints = input.sourceFingerprints;
        if (!Array.isArray(fingerprints) || fingerprints.length !== 2
            || fingerprints.some(value => typeof value !== "string" || !SHA256.test(value))) {
            throw new Error(`Wave 3C contract requires SHA-256 sourceFingerprints: ${input.eventId}`);
        }
        const confirmation = input.confirmation || {};
        if (confirmation.required !== true || confirmation.failClosedWithoutAccept !== true) {
            throw new Error(`Wave 3C confirmation gate is incomplete: ${input.eventId}`);
        }
        const remedy = input.remedyContract || {};
        if ((remedy.writes && remedy.writes.length) || (remedy.allowedPaths && remedy.allowedPaths.length)
            || remedy.inventedState !== false) {
            throw new Error(`Wave 3C contract permits state writes: ${input.eventId}`);
        }
        const rollback = input.rollbackContract || {};
        const cleanup = rollback.cleanup || [];
        if (rollback.adapterWrites !== 0 || !REQUIRED_CLEANUP.every(item => cleanup.includes(item))) {
            throw new Error(`Wave 3C rollback contract is incomplete: ${input.eventId}`);
        }
        const native = input.nativeLink || {};
        const held = input.promotion?.status === "held"
            || native.observed !== true
            || native.count !== 1;
        const normalized = clone(input);
        normalized.gameVersion = GAME_VERSION;
        normalized.adapterKind = "wave3c-r2-native-link";
        normalized.verificationProfile = "typed-remedy";
        normalized.held = held;
        normalized.sourceFingerprints = [...fingerprints];
        return freeze(normalized);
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

    function inspect(contract, state, host) {
        const diagnostics = [];
        if (contract.held) diagnostics.push({ code: "native-link-ambiguous", eventId: contract.eventId });
        if (host?.gameVersion && !isVersionCompatible(GAME_VERSION, host.gameVersion)) {
            diagnostics.push({ code: "game-version-mismatch", expected: GAME_VERSION, actual: host.gameVersion });
        }
        if (host?.passageExists) {
            if (!host.passageExists(contract.entryPassage)) {
                diagnostics.push({ code: "entry-passage-unavailable", passage: contract.entryPassage });
            }
            if (!host.passageExists(contract.storyStart)) {
                diagnostics.push({ code: "story-start-unavailable", passage: contract.storyStart });
            }
        }
        if (host?.visibleLinkCount != null && host.visibleLinkCount !== 1 && !contract.held) {
            diagnostics.push({ code: "native-link-not-unique", expected: 1, actual: host.visibleLinkCount });
        }
        return freeze({
            ok: diagnostics.length === 0,
            eventId: contract.eventId,
            riskLevel: "R2",
            writes: [],
            allowedPaths: [],
            confirmationRequired: true,
            diagnostics,
            contract,
            statePresent: state != null,
        });
    }

    function runtimePlan(contract, adapter) {
        return {
            eventId: contract.eventId,
            gameVersion: GAME_VERSION,
            entryPassage: contract.entryPassage,
            storyStart: contract.storyStart,
            recoveryPolicy: "history-first",
            allowedPaths: [],
            triggerAllowedPaths: [],
            writes: [],
            assertions: [],
            onEntryDisplay: () => adapter.followPassageLink(contract.storyStart),
            verify: context => context.passage === contract.storyStart,
        };
    }

    function confirmAndLaunch(contract, options = {}) {
        if (options.accepted !== true) {
            return { ok: false, reason: "r2-confirmation-required", writes: [] };
        }
        if (contract.held) {
            return { ok: false, reason: "native-link-ambiguous", writes: [] };
        }
        if (!options.runtime || typeof options.runtime.begin !== "function") {
            return { ok: false, reason: "runtime-adapter-unavailable", writes: [] };
        }
        const adapter = options.adapter || (options.root ? browserAdapter(options.root) : null);
        if (!adapter || typeof adapter.followPassageLink !== "function") {
            return { ok: false, reason: "native-link-adapter-unavailable", writes: [] };
        }
        try {
            const began = options.runtime.begin(runtimePlan(contract, adapter));
            if (began && began.ok === false) return began;
            return began;
        } catch (error) {
            if (typeof options.runtime.cancel === "function") {
                try { options.runtime.cancel("wave3c-launch-error"); } catch (_) { /* fail closed */ }
            }
            return { ok: false, reason: "native-link-launch-error", error: String(error?.message || error), writes: [] };
        }
    }

    function createFacade(root, inputs = []) {
        const byId = new Map();
        const errors = [];
        for (const input of inputs || []) {
            let contract;
            try { contract = normalizeContract(input); }
            catch (error) {
                errors.push({ eventId: input?.eventId || null, error: String(error?.message || error) });
                continue;
            }
            if (byId.has(contract.eventId)) {
                errors.push({ eventId: contract.eventId, error: "duplicate Wave 3C contract" });
                continue;
            }
            byId.set(contract.eventId, contract);
        }
        const adapter = browserAdapter(root);
        return Object.freeze({
            GAME_VERSION,
            eventIds: () => [...byId.keys()],
            contracts: () => [...byId.values()],
            errors: () => errors.map(row => ({ ...row })),
            node: eventId => byId.get(eventId) || null,
            inspect: (eventId, state, host) => {
                const contract = byId.get(eventId);
                if (!contract) return { ok: false, reason: "unknown-wave3c-event", diagnostics: [{ code: "unknown-wave3c-event" }] };
                const liveHost = host || {
                    gameVersion: root.StartConfig?.version,
                    passageExists: name => root.Story?.has?.(name) === true,
                    visibleLinkCount: adapter.visibleLinks(contract.storyStart).length,
                };
                return inspect(contract, state, liveHost);
            },
            confirmAndLaunch: (eventId, options = {}) => {
                const contract = byId.get(eventId);
                if (!contract) return { ok: false, reason: "unknown-wave3c-event", writes: [] };
                return confirmAndLaunch(contract, {
                    ...options,
                    root: options.root || root,
                    adapter: options.adapter || adapter,
                    runtime: options.runtime || root.setup?.CEStoryRuntime,
                });
            },
        });
    }

    return {
        GAME_VERSION,
        REQUIRED_CLEANUP,
        isVersionCompatible,
        normalizeContract,
        inspect,
        runtimePlan,
        confirmAndLaunch,
        browserAdapter,
        createFacade,
    };
});
