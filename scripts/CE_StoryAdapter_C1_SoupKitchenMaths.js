/** C1 Soup Kitchen Maths source-entry adapter for DoL 0.5.10.12. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        const mount = () => {
            if (!target.setup || !Object.isExtensible(target.setup)) return false;
            target.setup.CEStoryC1SoupKitchenMaths = pluginApi.createBrowserFacade(target);
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return;
        const namespace = ".CEStoryC1Register";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const plannerApi = typeof require === "function" ? require("./CE_StoryPlanner_C1_SoupKitchenMaths.js") : null;
    const EVENT_ID = "dol-0.5.10.12:soup-kitchen:maths-help";
    const GAME_VERSION = "0.5.10.12";
    const ENTRY_PASSAGE = "Soup Kitchen";
    const STORY_START = "Soup Kitchen Maths";
    const REMEDY_PATHS = Object.freeze([]);
    const TRIGGER_PATHS = Object.freeze(["V.molestavoid", "V.phase", "V.phase2", "V.phaselast"]);

    function getPlanner(explicit) {
        if (explicit) return explicit;
        if (plannerApi) return plannerApi;
        if (typeof window !== "undefined" && window.setup?.CEStoryPlannerC1SoupKitchenMaths) {
            return window.setup.CEStoryPlannerC1SoupKitchenMaths;
        }
        throw new Error("CEStoryPlannerC1SoupKitchenMaths is unavailable");
    }

    function capture(adapter) {
        const V = adapter.getV();
        const river = adapter.river();
        return {
            mathsproject: V?.mathsproject,
            mathsprojectdays: V?.mathsprojectdays,
            mathschance: V?.mathschance,
            riverHelp: V?.river_help,
            riverExists: !!river,
            riverLove: river?.love,
            soupKitchenInit: V?.soup_kitchen_init,
            sourceOpen: adapter.sourceOpen(),
        };
    }

    function conditionAssertions(adapter) {
        return [
            { id: "maths-project-active", test: ({ read }) => read("V.mathsproject").value === "ongoing" },
            { id: "maths-project-days-initialized", test: ({ read }) => Number.isFinite(read("V.mathsprojectdays").value) && read("V.mathsprojectdays").value >= 0 },
            { id: "maths-chance-initialized", test: ({ read }) => Number.isFinite(read("V.mathschance").value) && read("V.mathschance").value >= 0 },
            { id: "not-already-helped", test: ({ read }) => read("V.river_help").value !== 1 },
            { id: "river-exists", test: () => !!adapter.river() },
            { id: "river-love", test: () => Number(adapter.river()?.love) >= 30 },
            { id: "source-initialized", test: ({ read }) => read("V.soup_kitchen_init").value === 1 },
            { id: "source-open", test: () => adapter.sourceOpen() === true },
        ];
    }

    function runSourceLink(adapter, context) {
        if (typeof context?.applyTriggerAction !== "function") {
            throw new Error("controlled trigger action interface is unavailable");
        }
        return context.applyTriggerAction(TRIGGER_PATHS, () => adapter.followPassageLink(STORY_START));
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
            writes: [],
            assertions: conditionAssertions(adapter),
            beforeNavigation: context => {
                const transaction = planned.relationshipTransaction;
                if (!transaction?.changed) return true;
                if (typeof transaction.apply !== "function" || typeof transaction.compensate !== "function") {
                    throw new Error("C1 relationship transaction is not reversible");
                }
                transaction.apply();
                context.registerCompensation(transaction.compensate);
                return true;
            },
            onEntryDisplay: context => runSourceLink(adapter, context),
            verify: context => context.passage === STORY_START,
        };
    }

    function resolvePlan(state, options = {}) {
        let result = getPlanner(options.planner).plan(state, { planner: options.corePlanner });
        const diagnostic = result.diagnostics?.find(item => item.requirementId === "river-love"
            && item.code === "relationship-transaction-required");
        if (!diagnostic || typeof options.relationshipTransaction !== "function") return result;
        const transaction = options.relationshipTransaction();
        if (!transaction?.ok) {
            const native = Array.isArray(transaction?.diagnostics)
                ? transaction.diagnostics.map(item => ({ requirementId: "river-love", ...item }))
                : [{ requirementId: "river-love", code: "native-relationship-adapter-unavailable" }];
            return { ...result, ok: false, diagnostics: result.diagnostics.flatMap(item => item === diagnostic ? native : [item]) };
        }
        result = {
            ...result,
            relationshipTransaction: transaction,
            diagnostics: result.diagnostics.filter(item => item !== diagnostic),
        };
        return { ...result, ok: result.diagnostics.length === 0 };
    }

    function launch(options) {
        const adapter = options.adapter;
        const runtime = options.runtime;
        if (!adapter || !runtime || typeof runtime.begin !== "function") {
            return { ok: false, reason: "runtime-adapter-unavailable" };
        }
        const planned = resolvePlan(capture(adapter), {
            planner: options.planner,
            corePlanner: options.corePlanner,
            relationshipTransaction: typeof adapter.relationshipTransaction === "function"
                ? () => adapter.relationshipTransaction() : null,
        });
        if (!planned.ok) return { ok: false, reason: "conditions-unresolved", plan: planned };
        return runtime.begin(runtimePlan(planned, adapter));
    }

    function browserAdapter(root) {
        const getV = () => root.State?.variables || root.V;
        const river = () => root.C?.npc?.River;
        return {
            getV,
            river,
            sourceOpen: () => Number(root.Time?.hour) < 21,
            relationshipTransaction: () => {
                const target = river();
                if (!target || !Number.isFinite(target.love)) {
                    return { ok: false, diagnostics: [{ code: "named-npc-unavailable" }] };
                }
                const before = target.love;
                const changed = before < 30;
                return {
                    ok: true,
                    changed,
                    apply() { if (changed) target.love = 30; },
                    compensate() { if (changed && target.love === 30) target.love = before; },
                };
            },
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
        return Object.freeze({
            inspect: () => resolvePlan(capture(adapter), {
                planner: root.setup?.CEStoryPlannerC1SoupKitchenMaths,
                corePlanner: root.setup?.CEStoryPlanner,
                relationshipTransaction: () => adapter.relationshipTransaction(),
            }),
            launch: () => launch({
                adapter,
                runtime: root.setup?.CEStoryRuntime,
                planner: root.setup?.CEStoryPlannerC1SoupKitchenMaths,
                corePlanner: root.setup?.CEStoryPlanner,
            }),
        });
    }

    return {
        EVENT_ID, GAME_VERSION, ENTRY_PASSAGE, STORY_START, REMEDY_PATHS, TRIGGER_PATHS,
        capture, conditionAssertions, runSourceLink, runtimePlan, resolvePlan, launch,
        browserAdapter, createBrowserFacade,
    };
});
