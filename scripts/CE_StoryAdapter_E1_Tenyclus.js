/** E1 Tenyclus arcade route adapter; high-risk overlays remain explicit hard gates. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => { if (target.setup && Object.isExtensible(target.setup)) target.setup.CEStoryE1Tenyclus = api.createBrowserFacade(target); return api; };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";
    const plannerApi = typeof require === "function" ? require("./CE_StoryPlanner_E1_Tenyclus.js") : null;
    const EVENT_ID = "dol-0.5.10.12:arcade:tenyclus";
    const GAME_VERSION = "0.5.10.12";
    const ENTRY_PASSAGE = "Arcade";
    const STORY_START = "Arcade Tenyclus Intro";
    const TRIGGER_PATHS = Object.freeze(["V.tenyclusPlayCount", "V.daily.tenyclusPlayed", "V.money", "V.exposed"]);
    function getPlanner(explicit) { if (explicit) return explicit; if (plannerApi) return plannerApi; throw new Error("CEStoryPlannerE1Tenyclus is unavailable"); }
    function capture(adapter) {
        const V = adapter.getV() || {};
        return { dayState: adapter.dayState(), teensPresent: adapter.teensPresent(), hallucinations: V.hallucinations, tenyclusPlayed: V.daily?.tenyclusPlayed === 1, playCount: V.tenyclusPlayCount == null ? 0 : V.tenyclusPlayCount, money: V.money, exposed: V.exposed, kidnappingSafe: adapter.kidnappingSafe(), combatSafe: adapter.combatSafe(), captivitySafe: adapter.captivitySafe() };
    }
    function conditionAssertions(adapter) {
        const planner = getPlanner();
        return planner.requirements().map(req => ({
            id: req.id,
            test: () => {
                const snapshot = planner.snapshotFor(capture(adapter));
                const result = planner.evaluate(req.condition, snapshot);
                return result.ok && result.satisfied;
            },
        }));
    }
    function resolvePlan(state, options = {}) { return getPlanner(options.planner).plan(state, { planner: options.corePlanner }); }
    function launch() { return { ok: false, reason: "high-risk-overlay-cleanup-pending" }; }
    function browserAdapter(root) {
        const getV = () => root.State?.variables || root.V || {};
        return { getV, dayState: () => root.Time?.dayState, teensPresent: () => getV().arcadeteenspresent === 1, kidnappingSafe: () => false, combatSafe: () => false, captivitySafe: () => false };
    }
    function createBrowserFacade(root) { const adapter = browserAdapter(root); return Object.freeze({ inspect: () => resolvePlan(capture(adapter), { planner: root.setup?.CEStoryPlannerE1Tenyclus, corePlanner: root.setup?.CEStoryPlanner }), launch: () => launch({ adapter, runtime: root.setup?.CEStoryRuntime }) }); }
    return { EVENT_ID, GAME_VERSION, ENTRY_PASSAGE, STORY_START, TRIGGER_PATHS, capture, conditionAssertions, resolvePlan, launch, browserAdapter, createBrowserFacade };
});
