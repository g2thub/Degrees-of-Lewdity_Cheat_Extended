/** Wave 2 Maths Project source-entry adapter for DoL 0.5.10.12. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
    function register(target, pluginApi) {
        const mount = () => {
            if (!target.setup || !Object.isExtensible(target.setup)) return false;
            target.setup.CEStoryW2MathsProject = pluginApi.createBrowserFacade(target);
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return;
        const namespace = ".CEStoryW2MathsProjectRegister";
        const retry = () => { if (mount()) target.jQuery(target.document).off(":storyready" + namespace, retry); };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";
    const plannerApi = typeof require === "function" ? require("./CE_StoryPlanner_W2MathsProject.js") : null;
    const EVENT_ID = "dol-0.5.10.12:school-project:maths";
    const GAME_VERSION = "0.5.10.12";
    const ENTRY_PASSAGE = "School Library";
    const STORY_START = "Maths Project";
    const WORK_PASSAGE = "Maths Project Work";
    const REMEDY_PATHS = Object.freeze([]);
    const TRIGGER_PATHS = Object.freeze(["V.location", "V.outside", "V.bus", "V.phase"]);
    function getPlanner(explicit) { if (explicit) return explicit; if (plannerApi) return plannerApi; if (typeof window !== "undefined" && window.setup?.CEStoryPlannerW2MathsProject) return window.setup.CEStoryPlannerW2MathsProject; throw new Error("CEStoryPlannerW2MathsProject is unavailable"); }
    function capture(adapter) {
        const V = adapter.getV();
        const time = adapter.time();
        return { mathsproject: V?.mathsproject, mathschance: V?.mathschance, mathsstim: V?.mathsstim, mathsinfo: V?.mathsinfo, mathsLibraryKnown: V?.mathslibraryknown, mathsLibraryStudent: V?.mathslibrarystudent, schoolDay: time?.schoolDay, schoolState: time?.schoolState, exposed: V?.exposed, location: V?.location };
    }
    function conditionAssertions(adapter) {
        return [
            { id: "maths-project-active", test: ({ read }) => read("V.mathsproject").value === "ongoing" },
            { id: "maths-chance-initialized", test: ({ read }) => Number.isFinite(read("V.mathschance").value) && read("V.mathschance").value >= 0 },
            { id: "maths-stim-initialized", test: ({ read }) => Number.isFinite(read("V.mathsstim").value) && read("V.mathsstim").value >= 0 },
            { id: "maths-info-initialized", test: ({ read }) => Number.isFinite(read("V.mathsinfo").value) && read("V.mathsinfo").value >= 0 },
            { id: "library-not-known", test: ({ read }) => read("V.mathslibraryknown").value !== 1 },
            { id: "library-student-not-active", test: ({ read }) => read("V.mathslibrarystudent").value !== 1 },
            { id: "school-day", test: () => adapter.time()?.schoolDay === true },
            { id: "school-state", test: () => ["morning", "afternoon", "lunch"].includes(adapter.time()?.schoolState) },
            { id: "not-exposed", test: ({ read }) => Number(read("V.exposed").value) <= 0 },
        ];
    }
    function runSourceLink(adapter, context) {
        if (typeof context?.applyTriggerAction !== "function") throw new Error("controlled trigger action interface is unavailable");
        return context.applyTriggerAction(TRIGGER_PATHS, () => adapter.followPassageLink(STORY_START));
    }
    function runWorkLink(adapter, context) {
        if (typeof context?.applyTriggerAction !== "function") throw new Error("controlled trigger action interface is unavailable");
        return context.applyTriggerAction([], () => adapter.followPassageLink(WORK_PASSAGE));
    }
    function runtimePlan(planned, adapter) {
        if (!planned?.ok) throw new Error("cannot create a runtime plan with unresolved conditions");
        return {
            eventId: EVENT_ID,
            gameVersion: GAME_VERSION,
            entryPassage: ENTRY_PASSAGE,
            storyStart: WORK_PASSAGE,
            allowedPaths: [...REMEDY_PATHS],
            triggerAllowedPaths: [...TRIGGER_PATHS],
            triggerPassages: [ENTRY_PASSAGE, STORY_START],
            writes: [],
            assertions: conditionAssertions(adapter),
            onEntryDisplay: context => runSourceLink(adapter, context),
            onPassageDisplay: context => context.passage === STORY_START ? runWorkLink(adapter, context) : true,
            verify: context => context.passage === WORK_PASSAGE,
        };
    }
    function resolvePlan(state, options = {}) { const result = getPlanner(options.planner).plan(state, { planner: options.corePlanner }); return result; }
    function launch(options) { const adapter = options.adapter; const runtime = options.runtime; if (!adapter || !runtime || typeof runtime.begin !== "function") return { ok: false, reason: "runtime-adapter-unavailable" }; const planned = resolvePlan(capture(adapter), { planner: options.planner, corePlanner: options.corePlanner }); if (!planned.ok) return { ok: false, reason: "conditions-unresolved", plan: planned }; return runtime.begin(runtimePlan(planned, adapter)); }
    function browserAdapter(root) { return { getV: () => root.State?.variables || root.V, time: () => { const t = root.Time; return { schoolDay: !!t?.schoolDay, schoolState: (root.State?.variables || root.V)?.schoolstate }; }, followPassageLink: passage => { const nodes = root.document?.querySelectorAll?.("#passages .passage:last-child a[data-passage]") || []; const links = [...nodes].filter(node => node.getAttribute("data-passage") === passage); if (links.length !== 1 || typeof links[0].click !== "function") throw new Error(`expected exactly one source link for ${passage}; found ${links.length}`); links[0].click(); return true; } }; }
    function createBrowserFacade(root) { const adapter = browserAdapter(root); return Object.freeze({ inspect: () => resolvePlan(capture(adapter), { planner: root.setup?.CEStoryPlannerW2MathsProject, corePlanner: root.setup?.CEStoryPlanner }), launch: () => launch({ adapter, runtime: root.setup?.CEStoryRuntime, planner: root.setup?.CEStoryPlannerW2MathsProject, corePlanner: root.setup?.CEStoryPlanner }) }); }
    return { EVENT_ID, GAME_VERSION, ENTRY_PASSAGE, STORY_START, WORK_PASSAGE, REMEDY_PATHS, TRIGGER_PATHS, capture, conditionAssertions, runSourceLink, runWorkLink, runtimePlan, resolvePlan, launch, browserAdapter, createBrowserFacade };
});
