/** B1 Dancing Lesson typed plan and source-entry adapter for DoL 0.5.10.12. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        const mount = () => {
            if (!target.setup || !Object.isExtensible(target.setup)) return false;
            target.setup.CEStoryB1DancingLesson = pluginApi.createBrowserFacade(target);
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return;
        const namespace = ".CEStoryB1Register";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const EVENT_ID = "dol-0.5.10.12:dance-studio:dancing-lesson";
    const GAME_VERSION = "0.5.10.12";
    const ENTRY_PASSAGE = "Dance Studio";
    const STORY_START = "Dancing Lesson";
    const REMEDY_PATHS = Object.freeze(["V.arousal", "V.money", "V.stress"]);
    const TRIGGER_PATHS = Object.freeze(["V.danceStudio.stage", "V.money", "V.phase"]);

    function getPlanner(explicit) {
        if (explicit) return explicit;
        if (typeof require === "function") return require("./CE_StoryPlanner.js");
        if (typeof window !== "undefined" && window.setup?.CEStoryPlanner) return window.setup.CEStoryPlanner;
        throw new Error("CEStoryPlanner is unavailable");
    }

    function nextOpeningTarget(hour, minute) {
        if (!Number.isInteger(hour) || hour < 0 || hour > 23
            || !Number.isInteger(minute) || minute < 0 || minute > 59) return null;
        if (hour >= 7 && hour <= 20) return null;
        return Object.freeze({ dayOffset: hour < 7 ? 0 : 1, hour: 7, minute: 0 });
    }

    function requirementsFor(state) {
        const timeTarget = nextOpeningTarget(state.hour, state.minute);
        return [
            {
                id: "arousal-guard",
                condition: { kind: "lt", left: { path: "V.arousal" }, right: { path: "V.arousalmax" } },
                remedy: { kind: "set-below", path: "V.arousal", upper: { path: "V.arousalmax" }, step: 1 },
            },
            {
                id: "exposure",
                condition: { kind: "lt", left: { path: "V.exposed" }, right: { value: 1 } },
                remedy: {
                    kind: "unsupported",
                    code: "clothing-adapter-required",
                    message: "Exposure is derived and cannot be written directly.",
                },
            },
            {
                id: "money",
                condition: { kind: "gte", left: { path: "V.money" }, right: { value: 1200 } },
                remedy: { kind: "set-boundary", path: "V.money", value: { value: 1200 } },
            },
            {
                id: "opening-hours",
                condition: { kind: "equals", left: { path: "Host.Time.openingHours" }, right: { value: true } },
                remedy: {
                    kind: "unsupported",
                    code: "transactional-time-adapter-required",
                    message: "Time changes require a separately audited transactional Time adapter.",
                    ...(timeTarget ? { suggestion: timeTarget } : {}),
                },
            },
            {
                id: "stress",
                condition: { kind: "lt", left: { path: "V.stress" }, right: { path: "V.stressmax" } },
                remedy: { kind: "set-below", path: "V.stress", upper: { path: "V.stressmax" }, step: 1 },
            },
        ];
    }

    function snapshotFor(state) {
        return {
            "Host.Time.openingHours": state.openingHours,
            "V.arousal": state.arousal,
            "V.arousalmax": state.arousalmax,
            "V.exposed": state.exposed,
            "V.money": state.money,
            "V.stress": state.stress,
            "V.stressmax": state.stressmax,
        };
    }

    function routeConflict(state) {
        return Number(state.danceskill) >= 800
            && state.danceStudio?.intro === true
            && state.danceStudio?.jobOffered !== true;
    }

    function plan(state, options = {}) {
        const planner = getPlanner(options.planner);
        const result = planner.planMinimumChanges({
            requirements: requirementsFor(state),
            snapshot: snapshotFor(state),
            allowedPaths: REMEDY_PATHS,
        });
        return {
            ...result,
            eventId: EVENT_ID,
            gameVersion: GAME_VERSION,
            entryPassage: ENTRY_PASSAGE,
            storyStart: STORY_START,
            triggerStrategy: routeConflict(state) ? "custom-source-equivalent" : "source-link",
            allowedPaths: REMEDY_PATHS,
        };
    }

    function conditionAssertions(adapter) {
        return [
            { id: "stress", test: ({ read }) => read("V.stress").value < read("V.stressmax").value },
            { id: "arousal-guard", test: ({ read }) => read("V.arousal").value < read("V.arousalmax").value },
            { id: "money", test: ({ read }) => read("V.money").value >= 1200 },
            { id: "exposure", test: ({ read }) => read("V.exposed").value < 1 },
            { id: "opening-hours", test: () => adapter.openingHours() === true },
        ];
    }

    function triggerSnapshot(V) {
        return {
            phase: { exists: Object.prototype.hasOwnProperty.call(V, "phase"), value: V.phase },
            money: V.money,
            stage: {
                exists: Object.prototype.hasOwnProperty.call(V.danceStudio, "stage"),
                value: V.danceStudio.stage,
            },
        };
    }

    function restoreTrigger(adapter, before) {
        const V = adapter.getV();
        if (V.danceStudio.stage === 0) {
            if (before.stage.exists) V.danceStudio.stage = before.stage.value;
            else delete V.danceStudio.stage;
        }
        if (typeof V.money === "number" && V.money < before.money) {
            adapter.chargeMoney(before.money - V.money, "danceStudioLessonsRollback");
        }
        if (V.phase === 0) {
            if (before.phase.exists) V.phase = before.phase.value;
            else delete V.phase;
        }
    }

    function moneyRestorer(adapter) {
        return (before, current) => {
            if (!before.exists || !current.exists
                || !Number.isFinite(before.value) || !Number.isFinite(current.value)) {
                throw new Error("cannot restore B1 money state");
            }
            const difference = before.value - current.value;
            if (difference) adapter.chargeMoney(difference, "danceStudioLessonsRollback");
        };
    }

    function runCustomBootstrap(adapter, context) {
        const V = adapter.getV();
        if (!V?.danceStudio || typeof V.money !== "number") throw new Error("B1 trigger state is unavailable");
        if (typeof context?.applyTriggerAction !== "function") {
            throw new Error("controlled trigger action interface is unavailable");
        }
        context.applyTriggerAction(TRIGGER_PATHS, () => {
            V.phase = 0;
            adapter.chargeMoney(-1200, "danceStudioLessons");
            V.danceStudio.stage = 0;
        }, { "V.money": moneyRestorer(adapter) });
        adapter.play(STORY_START);
        return true;
    }

    function runSourceLink(adapter, context) {
        const V = adapter.getV();
        if (!V?.danceStudio || typeof V.money !== "number") throw new Error("B1 trigger state is unavailable");
        if (typeof context?.applyTriggerAction !== "function") {
            throw new Error("controlled trigger action interface is unavailable");
        }
        return context.applyTriggerAction(
            TRIGGER_PATHS,
            () => adapter.followPassageLink(STORY_START),
            { "V.money": moneyRestorer(adapter) }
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
                for (const [label, transaction] of [
                    ["time", planned.timeTransaction],
                    ["clothing", planned.clothingTransaction],
                ]) {
                    if (!transaction?.changed) continue;
                    if (typeof transaction.apply !== "function" || typeof transaction.compensate !== "function") {
                        throw new Error(`B1 ${label} transaction is not reversible`);
                    }
                    transaction.apply();
                    context.registerCompensation(transaction.compensate);
                }
                return true;
            },
            onEntryDisplay: context => planned.triggerStrategy === "custom-source-equivalent"
                ? runCustomBootstrap(adapter, context)
                : runSourceLink(adapter, context),
            verify: context => context.passage === STORY_START,
        };
    }

    function browserAdapter(root) {
        return {
            getV: () => root.State?.variables || root.V,
            openingHours: () => root.Time?.openingHours?.() === true,
            time: () => ({ hour: root.Time?.hour, minute: root.Time?.minute }),
            timeTransaction: () => {
                const api = root.setup?.CEStoryTimeAdapter;
                if (!api || typeof api.createTransaction !== "function") {
                    return { ok: false, diagnostics: [{ code: "native-time-adapter-unavailable" }] };
                }
                return api.createTransaction(api.browserHost(root));
            },
            clothingTransaction: () => {
                const api = root.setup?.CEStoryClothingAdapter;
                if (!api || typeof api.createTransaction !== "function") {
                    return { ok: false, diagnostics: [{ code: "native-clothing-adapter-unavailable" }] };
                }
                return api.createTransaction(api.browserHost(root));
            },
            chargeMoney: (amount, source) => {
                if (typeof root.money !== "function") throw new Error("host money API is unavailable");
                root.money(amount, source);
            },
            play: passage => {
                const engine = root.Engine || root.SugarCube?.Engine;
                if (!engine || typeof engine.play !== "function") throw new Error("Engine.play is unavailable");
                engine.play(passage);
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

    function capture(adapter) {
        const V = adapter.getV();
        const time = adapter.time();
        return {
            stress: V?.stress,
            stressmax: V?.stressmax,
            arousal: V?.arousal,
            arousalmax: V?.arousalmax,
            exposed: V?.exposed,
            money: V?.money,
            danceskill: V?.danceskill,
            danceStudio: V?.danceStudio,
            openingHours: adapter.openingHours(),
            hour: time?.hour,
            minute: time?.minute,
        };
    }

    function resolvePlan(state, options = {}) {
        let result = plan(state, { planner: options.planner });
        const resolve = (requirementId, expectedCode, method, property) => {
            const diagnostic = result.diagnostics?.find(item =>
                item.requirementId === requirementId && item.code === expectedCode);
            if (!diagnostic || typeof method !== "function") return;
            const transaction = method();
            if (!transaction?.ok) {
                const nativeDiagnostics = Array.isArray(transaction?.diagnostics)
                    ? transaction.diagnostics.map(item => ({ requirementId, ...item }))
                    : [{
                        requirementId,
                        code: property === "timeTransaction"
                            ? "native-time-adapter-unavailable"
                            : "native-clothing-adapter-unavailable",
                    }];
                result = {
                    ...result,
                    diagnostics: result.diagnostics.flatMap(item => item === diagnostic ? nativeDiagnostics : [item]),
                };
                return;
            }
            result = {
                ...result,
                diagnostics: result.diagnostics.filter(item => item !== diagnostic),
                [property]: transaction,
            };
        };
        resolve("opening-hours", "transactional-time-adapter-required",
            options.timeTransaction, "timeTransaction");
        resolve("exposure", "clothing-adapter-required",
            options.clothingTransaction, "clothingTransaction");
        return {
            ...result,
            ok: result.diagnostics.length === 0,
        };
    }

    function launch(options) {
        const adapter = options.adapter;
        const runtime = options.runtime;
        if (!adapter || !runtime || typeof runtime.begin !== "function") {
            return { ok: false, reason: "runtime-adapter-unavailable" };
        }
        const planned = resolvePlan(capture(adapter), {
            planner: options.planner,
            timeTransaction: typeof adapter.timeTransaction === "function" ? () => adapter.timeTransaction() : null,
            clothingTransaction: typeof adapter.clothingTransaction === "function" ? () => adapter.clothingTransaction() : null,
        });
        if (!planned.ok) return { ok: false, reason: "conditions-unresolved", plan: planned };
        return runtime.begin(runtimePlan(planned, adapter));
    }

    function createBrowserFacade(root) {
        const adapter = browserAdapter(root);
        return Object.freeze({
            inspect: () => resolvePlan(capture(adapter), {
                planner: root.setup?.CEStoryPlanner,
                timeTransaction: () => adapter.timeTransaction(),
                clothingTransaction: () => adapter.clothingTransaction(),
            }),
            launch: () => launch({ runtime: root.setup?.CEStoryRuntime, adapter, planner: root.setup?.CEStoryPlanner }),
        });
    }

    return {
        EVENT_ID,
        GAME_VERSION,
        ENTRY_PASSAGE,
        STORY_START,
        REMEDY_PATHS,
        TRIGGER_PATHS,
        nextOpeningTarget,
        requirementsFor,
        snapshotFor,
        routeConflict,
        plan,
        conditionAssertions,
        triggerSnapshot,
        restoreTrigger,
        moneyRestorer,
        runCustomBootstrap,
        runSourceLink,
        runtimePlan,
        browserAdapter,
        capture,
        resolvePlan,
        launch,
        createBrowserFacade,
    };
});
