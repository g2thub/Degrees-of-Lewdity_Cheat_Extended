/** D1 Heel Lesson source-entry adapter for DoL 0.5.10.12. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        const mount = () => {
            if (!target.setup || !Object.isExtensible(target.setup)) return false;
            target.setup.CEStoryD1HeelLesson = pluginApi.createBrowserFacade(target);
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return;
        const namespace = ".CEStoryD1Register";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const plannerApi = typeof require === "function" ? require("./CE_StoryPlanner_D1_HeelLesson.js") : null;
    const EVENT_ID = "dol-0.5.10.12:dance-studio:heel-lesson";
    const GAME_VERSION = "0.5.10.12";
    const ENTRY_PASSAGE = "Dance Studio";
    const STORY_START = "Heel Lesson";
    const REMEDY_PATHS = Object.freeze(["V.money"]);
    const TRIGGER_PATHS = Object.freeze(["V.phase", "V.money"]);

    function getPlanner(explicit) {
        if (explicit) return explicit;
        if (plannerApi) return plannerApi;
        if (typeof window !== "undefined" && window.setup?.CEStoryPlannerD1HeelLesson) {
            return window.setup.CEStoryPlannerD1HeelLesson;
        }
        throw new Error("CEStoryPlannerD1HeelLesson is unavailable");
    }

    function capture(adapter) {
        const V = adapter.getV();
        const worn = typeof adapter.worn === "function" ? adapter.worn() : V?.worn;
        const time = typeof adapter.absoluteTime === "function" ? adapter.absoluteTime() : adapter.time?.();
        return {
            weekDay: time?.weekDay,
            feetType: worn?.feet?.type,
            exposed: typeof adapter.exposure === "function" ? adapter.exposure() : V?.exposed,
            money: V?.money,
        };
    }

    function conditionAssertions(adapter) {
        return [
            { id: "money", test: ({ read }) => read("V.money").value >= 1200 },
            { id: "weekday", test: () => [3, 5].includes(adapter.absoluteTime?.()?.weekDay) },
            { id: "footwear", test: () => String(adapter.worn?.().feet?.type || "").includes("heels") },
            { id: "exposure", test: () => Number(adapter.exposure?.()) < 1 },
        ];
    }

    function moneyRestorer(adapter) {
        return (before, current) => {
            if (!before.exists || !current.exists
                || !Number.isFinite(before.value) || !Number.isFinite(current.value)) {
                throw new Error("cannot restore D1 money state");
            }
            const difference = before.value - current.value;
            if (difference) adapter.chargeMoney(difference, "danceStudioLessonsRollback");
        };
    }

    function runSourceLink(adapter, context) {
        const V = adapter.getV();
        if (!V || typeof V.money !== "number") throw new Error("D1 trigger state is unavailable");
        if (typeof context?.applyTriggerAction !== "function") {
            throw new Error("controlled trigger action interface is unavailable");
        }
        if (typeof adapter.sourceTimeCompensate !== "function") {
            throw new Error("D1 source time compensation is unavailable");
        }
        context.registerCompensation(adapter.sourceTimeCompensate());
        return context.applyTriggerAction(
            TRIGGER_PATHS,
            () => adapter.followPassageLink(STORY_START),
            {
                "V.phase": (before, current) => {
                    if (!current.exists || current.value !== 0) return;
                    const target = before.exists ? before.value : undefined;
                    const state = adapter.getV();
                    if (target === undefined) delete state.phase;
                    else state.phase = target;
                },
                "V.money": moneyRestorer(adapter),
            }
        );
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
                for (const key of ["timeTransaction", "clothingTransaction"]) {
                    const transaction = planned[key];
                    if (!transaction?.changed) continue;
                    if (typeof transaction.apply !== "function" || typeof transaction.compensate !== "function") {
                        throw new Error(`D1 ${key} is not reversible`);
                    }
                    transaction.apply();
                    context.registerCompensation(transaction.compensate);
                }
                return true;
            },
            onEntryDisplay: context => runSourceLink(adapter, context),
            verify: context => context.passage === STORY_START,
        };
    }

    function resolvePlan(state, options = {}) {
        const planned = getPlanner(options.planner).plan(state, { planner: options.corePlanner });
        let result = planned;
        const resolve = (ids, method, property) => {
            const current = result.diagnostics || [];
            const diagnostics = current.filter(item => ids.includes(item.requirementId));
            if (!diagnostics.length || typeof method !== "function") return;
            const transaction = method();
            if (!transaction?.ok) {
                const fallbackCode = property === "timeTransaction"
                    ? "native-time-adapter-unavailable"
                    : "native-clothing-adapter-unavailable";
                const nativeDiagnostics = Array.isArray(transaction?.diagnostics)
                    ? transaction.diagnostics.map(item => ({ requirementId: diagnostics[0].requirementId, ...item }))
                    : [{ requirementId: diagnostics[0].requirementId, code: fallbackCode }];
                result = {
                    ...result,
                    diagnostics: current.flatMap(item => diagnostics.includes(item) ? [] : [item])
                        .concat(nativeDiagnostics),
                };
                return;
            }
            result = {
                ...result,
                diagnostics: current.filter(item => !diagnostics.includes(item)),
                [property]: transaction,
            };
        };
        resolve(["weekday"], options.timeTransaction, "timeTransaction");
        resolve(["footwear", "exposure"], options.clothingTransaction, "clothingTransaction");
        const remaining = result.diagnostics || [];
        return remaining.length ? { ...result, diagnostics: remaining, ok: false } : { ...result, diagnostics: [], ok: true };
    }

    function launch(options) {
        const adapter = options.adapter;
        const runtime = options.runtime;
        if (!adapter || !runtime || typeof runtime.begin !== "function") return { ok: false, reason: "runtime-adapter-unavailable" };
        const state = capture(adapter);
        const result = resolvePlan(state, {
            planner: options.planner,
            corePlanner: options.corePlanner,
            timeTransaction: typeof adapter.timeTransaction === "function" ? () => adapter.timeTransaction() : null,
            clothingTransaction: typeof adapter.clothingTransaction === "function" ? () => adapter.clothingTransaction() : null,
        });
        if (!result.ok) return { ok: false, reason: "conditions-unresolved", plan: result };
        return runtime.begin(runtimePlan(result, adapter));
    }

    function browserAdapter(root) {
        const timeApi = () => root.setup?.CEStoryTimeAdapter;
        const clothingApi = () => root.setup?.CEStoryClothingAdapter;
        const timeHost = () => timeApi()?.browserHost(root);
        return {
            getV: () => root.State?.variables || root.V,
            absoluteTime: () => timeHost()?.readTime?.(),
            time: () => timeHost()?.readTime?.(),
            worn: () => (root.State?.variables || root.V)?.worn,
            exposure: () => (root.State?.variables || root.V)?.exposed,
            timeTransaction: () => timeApi()?.createWeekdayTransaction?.(timeHost(), [3, 5])
                || { ok: false, diagnostics: [{ code: "native-time-adapter-unavailable" }] },
            clothingTransaction: () => clothingApi()?.createTransaction?.(
                clothingApi()?.browserHost?.(root),
                {
                    requiredItems: [{ id: "heels", slot: "feet", test: item => item?.type?.includes?.("heels") }],
                    ensureCovered: true,
                }
            )
                || { ok: false, diagnostics: [{ code: "native-clothing-adapter-unavailable" }] },
            sourceTimeCompensate: () => {
                const host = timeHost();
                const snapshot = host?.readTime?.();
                if (!snapshot || typeof host?.restoreAbsolute !== "function") throw new Error("native time compensation unavailable");
                return () => host.restoreAbsolute(snapshot);
            },
            chargeMoney: (amount, source) => {
                if (typeof root.money !== "function") throw new Error("host money API is unavailable");
                root.money(amount, source);
            },
            followPassageLink: passage => {
                const nodes = root.document?.querySelectorAll?.("#passages .passage:last-child a[data-passage]") || [];
                const links = [...nodes].filter(node => node.getAttribute("data-passage") === passage);
                if (links.length !== 1 || typeof links[0].click !== "function") throw new Error(`expected exactly one source link for ${passage}; found ${links.length}`);
                links[0].click();
                return true;
            },
        };
    }

    function createBrowserFacade(root) {
        const adapter = browserAdapter(root);
        const planner = () => root.setup?.CEStoryPlannerD1HeelLesson;
        const corePlanner = () => root.setup?.CEStoryPlanner;
        return Object.freeze({
            inspect: () => resolvePlan(capture(adapter), {
                planner: planner(),
                corePlanner: corePlanner(),
                timeTransaction: () => adapter.timeTransaction(),
                clothingTransaction: () => adapter.clothingTransaction(),
            }),
            launch: () => launch({
                adapter,
                runtime: root.setup?.CEStoryRuntime,
                planner: planner(),
                corePlanner: corePlanner(),
            }),
        });
    }

    return {
        EVENT_ID, GAME_VERSION, ENTRY_PASSAGE, STORY_START, REMEDY_PATHS, TRIGGER_PATHS,
        capture, conditionAssertions, moneyRestorer, runSourceLink, runtimePlan,
        resolvePlan, launch, browserAdapter, createBrowserFacade,
    };
});
