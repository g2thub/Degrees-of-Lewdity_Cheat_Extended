/** B2 Yoga Classes Change Room source-entry adapter for DoL 0.5.10.12. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        const mount = () => {
            if (!target.setup || !Object.isExtensible(target.setup)) return false;
            target.setup.CEStoryB2YogaClass = pluginApi.createBrowserFacade(target);
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return;
        const namespace = ".CEStoryB2Register";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const plannerApi = typeof require === "function" ? require("./CE_StoryPlanner_B2_YogaClass.js") : null;
    const EVENT_ID = "dol-0.5.10.12:dance-studio:yoga-class";
    const GAME_VERSION = "0.5.10.12";
    const ENTRY_PASSAGE = "Dance Studio";
    const STORY_START = "Yoga Classes Change Room";
    const REMEDY_PATHS = Object.freeze(["V.money"]);
    const TRIGGER_PATHS = Object.freeze([]);

    function getPlanner(explicit) {
        if (explicit) return explicit;
        if (plannerApi) return plannerApi;
        if (typeof window !== "undefined" && window.setup?.CEStoryPlannerB2YogaClass) {
            return window.setup.CEStoryPlannerB2YogaClass;
        }
        throw new Error("CEStoryPlannerB2YogaClass is unavailable");
    }

    function capture(adapter) {
        const V = adapter.getV();
        return { weekDay: adapter.absoluteTime?.()?.weekDay, money: V?.money };
    }

    function conditionAssertions(adapter) {
        return [
            { id: "weekday", test: () => [2, 4, 6].includes(adapter.absoluteTime?.()?.weekDay) },
            { id: "money", test: ({ read }) => read("V.money").value >= 2200 },
        ];
    }

    function resolvePlan(state, options = {}) {
        let result = getPlanner(options.planner).plan(state, { planner: options.corePlanner });
        const weekday = (result.diagnostics || []).filter(item => item.requirementId === "weekday");
        if (!weekday.length || typeof options.timeTransaction !== "function") return result;
        const transaction = options.timeTransaction();
        if (!transaction?.ok) {
            const nativeDiagnostics = Array.isArray(transaction?.diagnostics)
                ? transaction.diagnostics.map(item => ({ requirementId: "weekday", ...item }))
                : [{ requirementId: "weekday", code: "native-time-adapter-unavailable" }];
            return {
                ...result,
                ok: false,
                diagnostics: (result.diagnostics || []).filter(item => !weekday.includes(item)).concat(nativeDiagnostics),
            };
        }
        const diagnostics = (result.diagnostics || []).filter(item => !weekday.includes(item));
        result = { ...result, timeTransaction: transaction, diagnostics, ok: diagnostics.length === 0 };
        return result;
    }

    function runtimePlan(planned, adapter) {
        if (!planned?.ok) throw new Error("cannot create a runtime plan with unresolved conditions");
        return {
            eventId: EVENT_ID,
            gameVersion: GAME_VERSION,
            entryPassage: ENTRY_PASSAGE,
            storyStart: STORY_START,
            allowedPaths: [...REMEDY_PATHS],
            triggerAllowedPaths: [...TRIGGER_PATHS],
            writes: planned.writes.map(({ path, value }) => ({ path, value })),
            assertions: conditionAssertions(adapter),
            beforeNavigation: context => {
                const transaction = planned.timeTransaction;
                if (!transaction?.changed) return true;
                if (typeof transaction.apply !== "function" || typeof transaction.compensate !== "function") {
                    throw new Error("B2 time transaction is not reversible");
                }
                transaction.apply();
                context.registerCompensation(transaction.compensate);
                return true;
            },
            onEntryDisplay: () => adapter.followPassageLink(STORY_START),
            verify: context => context.passage === STORY_START,
        };
    }

    function launch(options) {
        const adapter = options.adapter;
        const runtime = options.runtime;
        if (!adapter || !runtime || typeof runtime.begin !== "function") {
            return { ok: false, reason: "runtime-adapter-unavailable" };
        }
        const result = resolvePlan(capture(adapter), {
            planner: options.planner,
            corePlanner: options.corePlanner,
            timeTransaction: typeof adapter.timeTransaction === "function" ? () => adapter.timeTransaction() : null,
        });
        if (!result.ok) return { ok: false, reason: "conditions-unresolved", plan: result };
        return runtime.begin(runtimePlan(result, adapter));
    }

    function browserAdapter(root) {
        const timeApi = () => root.setup?.CEStoryTimeAdapter;
        const timeHost = () => timeApi()?.browserHost(root);
        return {
            getV: () => root.State?.variables || root.V,
            absoluteTime: () => timeHost()?.readTime?.(),
            timeTransaction: () => timeApi()?.createWeekdayTransaction?.(timeHost(), [2, 4, 6])
                || { ok: false, diagnostics: [{ code: "native-time-adapter-unavailable" }] },
            followPassageLink: passage => {
                const nodes = root.document?.querySelectorAll?.("#passages .passage:last-child a[data-passage]") || [];
                const links = [...nodes].filter(node => node.getAttribute("data-passage") === passage);
                if (links.length !== 1 || typeof links[0].click !== "function") {
                    throw new Error(`expected exactly one source link for ${passage}; found ${links.length}`);
                }
                links[0].click();
                return true;
            },
        };
    }

    function createBrowserFacade(root) {
        const adapter = browserAdapter(root);
        const planner = () => root.setup?.CEStoryPlannerB2YogaClass;
        const corePlanner = () => root.setup?.CEStoryPlanner;
        return Object.freeze({
            inspect: () => resolvePlan(capture(adapter), {
                planner: planner(), corePlanner: corePlanner(), timeTransaction: () => adapter.timeTransaction(),
            }),
            launch: () => launch({ adapter, runtime: root.setup?.CEStoryRuntime, planner: planner(), corePlanner: corePlanner() }),
        });
    }

    return {
        EVENT_ID, GAME_VERSION, ENTRY_PASSAGE, STORY_START, REMEDY_PATHS, TRIGGER_PATHS,
        capture, conditionAssertions, resolvePlan, runtimePlan, launch, browserAdapter, createBrowserFacade,
    };
});
