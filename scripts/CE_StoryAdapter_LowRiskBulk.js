/** Generic no-write adapter for approved Wave 3 low-risk native source links. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        const mount = () => {
            if (!target.setup || !Object.isExtensible(target.setup)) return false;
            target.setup.CEStoryLowRiskBulk = pluginApi.createBrowserFacade(target, target.setup.CEStoryLowRiskBulkContracts || []);
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return;
        const namespace = ".CEStoryLowRiskBulkRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";
    const GAME_VERSION = "0.5.10.12";

    function normalizeContract(input) {
        if (!input || input.promotion?.status !== "integration-ready" || !input.eventId || !input.entryPassage || !input.storyStart) {
            throw new Error("low-risk bulk contract is not integration-ready");
        }
        if (input.remedyContract?.writes?.length || input.remedyContract?.allowedPaths?.length) {
            throw new Error("low-risk bulk adapter accepts no state writes");
        }
        return input;
    }

    function runtimePlan(input, adapter) {
        const contract = normalizeContract(input);
        if (!adapter || typeof adapter.followPassageLink !== "function") throw new Error("native source-link adapter is unavailable");
        return { eventId: contract.eventId, gameVersion: GAME_VERSION, entryPassage: contract.entryPassage, storyStart: contract.storyStart,
            allowedPaths: [], triggerAllowedPaths: [], writes: [], assertions: [],
            onEntryDisplay: () => adapter.followPassageLink(contract.storyStart), verify: context => context.passage === contract.storyStart };
    }

    function launch(input, options) {
        if (!options?.runtime || typeof options.runtime.begin !== "function") return { ok: false, reason: "runtime-adapter-unavailable" };
        try { return options.runtime.begin(runtimePlan(input, options.adapter)); }
        catch (error) { return { ok: false, reason: "invalid-low-risk-bulk-contract", error: String(error?.message || error) }; }
    }

    function browserAdapter(root) {
        return { followPassageLink: passage => {
            const nodes = root.document?.querySelectorAll?.("#passages .passage:last-child a[data-passage]") || [];
            const links = [...nodes].filter(node => node.getAttribute("data-passage") === passage);
            if (links.length !== 1 || typeof links[0].click !== "function") throw new Error(`expected exactly one native source link for ${passage}; found ${links.length}`);
            links[0].click(); return true;
        }};
    }

    function createBrowserFacade(root, contracts) {
        const byId = new Map((contracts || []).map(row => [row.eventId, normalizeContract(row)]));
        const adapter = browserAdapter(root);
        return Object.freeze({ eventIds: () => [...byId.keys()], inspect: eventId => byId.get(eventId) || null,
            launch: eventId => { const contract = byId.get(eventId); return contract ? launch(contract, { adapter, runtime: root.setup?.CEStoryRuntime }) : { ok: false, reason: "unknown-low-risk-bulk-event" }; } });
    }
    return { GAME_VERSION, normalizeContract, runtimePlan, launch, browserAdapter, createBrowserFacade };
});
