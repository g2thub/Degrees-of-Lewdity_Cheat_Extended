/** D2 Market Stall Rent source-entry adapter for DoL 0.5.10.12. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        const mount = () => {
            if (!target.setup || !Object.isExtensible(target.setup)) return false;
            target.setup.CEStoryD2StallRent = pluginApi.createBrowserFacade(target);
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return;
        const namespace = ".CEStoryD2Register";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const plannerApi = typeof require === "function" ? require("./CE_StoryPlanner_D2_StallRent.js") : null;
    const EVENT_ID = "dol-0.5.10.12:market:stall-rent";
    const GAME_VERSION = "0.5.10.12";
    const ENTRY_PASSAGE = "Connudatus Street";
    const STORY_START = "Stall Rent";
    const REMEDY_PATHS = Object.freeze(["V.money"]);
    const TRIGGER_PATHS = Object.freeze(["V.money", "V.daily.stallRented", "V.stall_money", "V.stall_stats", "V.daily.stall_lewdity"]);

    function getPlanner(explicit) {
        if (explicit) return explicit;
        if (plannerApi) return plannerApi;
        if (typeof window !== "undefined" && window.setup?.CEStoryPlannerD2StallRent) {
            return window.setup.CEStoryPlannerD2StallRent;
        }
        throw new Error("CEStoryPlannerD2StallRent is unavailable");
    }

    function capture(adapter) {
        const V = adapter.getV();
        return {
            dayState: adapter.dayState(),
            stallRented: V?.daily?.stallRented,
            exposed: V?.exposed,
            gagged: adapter.gagged(),
            armsBothBound: adapter.armsBothBound(),
            money: V?.money,
            hasFoodstuff: adapter.hasFoodstuff(),
            sourcePriorityClear: adapter.sourcePriorityClear(),
        };
    }

    function conditionAssertions(adapter) {
        return [
            { id: "dawn", test: () => adapter.dayState() === "dawn" },
            { id: "not-already-rented", test: ({ read }) => read("V.daily.stallRented").value !== 1 },
            { id: "exposure", test: ({ read }) => Number(read("V.exposed").value) < 1 },
            { id: "not-gagged", test: () => adapter.gagged() === false },
            { id: "arms-not-both-bound", test: () => adapter.armsBothBound() === false },
            { id: "money", test: ({ read }) => Number(read("V.money").value) >= 1500 },
            { id: "sale-sample", test: () => adapter.hasFoodstuff() === true },
            { id: "source-priority-clear", test: () => adapter.sourcePriorityClear() === true },
        ];
    }

    function nextDawnTarget(time) {
        if (!time || !["year", "month", "day", "hour", "minute"].every(key => Number.isInteger(time[key]))) {
            return { ok: false, code: "invalid-host-time" };
        }
        if (time.hour >= 6 && time.hour < 9) return { ok: true, changed: false, target: { ...time, second: time.second ?? 0 } };
        const date = new Date(Date.UTC(time.year, time.month - 1, time.day, time.hour, time.minute, time.second ?? 0));
        if (time.hour >= 9) date.setUTCDate(date.getUTCDate() + 1);
        date.setUTCHours(6, 0, 0, 0);
        return {
            ok: true,
            changed: true,
            target: {
                year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate(),
                hour: 6, minute: 0, second: 0,
            },
        };
    }

    function createDawnTransaction(host) {
        const snapshot = typeof host?.readTime === "function" ? host.readTime() : null;
        const target = nextDawnTarget(snapshot);
        if (!target.ok) return { ok: false, diagnostics: [{ code: target.code }] };
        if (!target.changed) return { ok: true, changed: false, snapshot, target: target.target, writes: [] };
        if (typeof host.travelAbsolute !== "function") {
            return { ok: false, diagnostics: [{ code: "native-time-api-unavailable" }] };
        }
        if (typeof host.restoreAbsolute !== "function") {
            return { ok: false, diagnostics: [{ code: "native-time-compensation-unavailable" }] };
        }
        return {
            ok: true, changed: true, snapshot, target: target.target, writes: [],
            apply: () => host.travelAbsolute(target.target),
            compensate: () => host.restoreAbsolute(snapshot),
        };
    }

    function moneyRestorer(adapter) {
        return (before, current) => {
            if (!before.exists || !current.exists || !Number.isFinite(before.value) || !Number.isFinite(current.value)) {
                throw new Error("cannot restore D2 money state");
            }
            const difference = before.value - current.value;
            if (difference) adapter.chargeMoney(difference, "marketStallRollback");
        };
    }

    function runSourceLink(adapter, context) {
        if (typeof context?.applyTriggerAction !== "function") {
            throw new Error("controlled trigger action interface is unavailable");
        }
        return context.applyTriggerAction(
            TRIGGER_PATHS,
            () => adapter.followPassageLink(STORY_START),
            { "V.money": moneyRestorer(adapter) }
        );
    }

    function resolvePlan(state, options = {}) {
        let result = getPlanner(options.planner).plan(state, { planner: options.corePlanner });
        const resolve = (requirementId, method, property, fallbackCode) => {
            const diagnostic = result.diagnostics?.find(item => item.requirementId === requirementId);
            if (!diagnostic || typeof method !== "function") return;
            const transaction = method();
            if (!transaction?.ok) {
                const native = Array.isArray(transaction?.diagnostics)
                    ? transaction.diagnostics.map(item => ({ requirementId, ...item }))
                    : [{ requirementId, code: fallbackCode }];
                result = { ...result, ok: false, diagnostics: result.diagnostics.flatMap(item => item === diagnostic ? native : [item]) };
                return;
            }
            const diagnostics = result.diagnostics.filter(item => item !== diagnostic);
            result = { ...result, [property]: transaction, diagnostics, ok: diagnostics.length === 0 };
        };
        resolve("dawn", options.timeTransaction, "timeTransaction", "native-time-adapter-unavailable");
        resolve("exposure", options.clothingTransaction, "clothingTransaction", "native-clothing-adapter-unavailable");
        const inventoryDiagnostic = result.diagnostics?.find(item => item.requirementId === "sale-sample");
        if (typeof options.inventoryTransaction === "function") {
            const transaction = options.inventoryTransaction();
            if (!transaction?.ok) {
                const native = Array.isArray(transaction?.diagnostics)
                    ? transaction.diagnostics.map(item => ({ requirementId: "sale-sample", ...item }))
                    : [{ requirementId: "sale-sample", code: "native-inventory-adapter-unavailable" }];
                const diagnostics = inventoryDiagnostic
                    ? result.diagnostics.flatMap(item => item === inventoryDiagnostic ? native : [item])
                    : [...result.diagnostics, ...native];
                result = { ...result, diagnostics, ok: false };
            } else {
                const diagnostics = inventoryDiagnostic
                    ? result.diagnostics.filter(item => item !== inventoryDiagnostic)
                    : result.diagnostics;
                result = { ...result, inventoryTransaction: transaction, diagnostics, ok: diagnostics.length === 0 };
            }
        }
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
                for (const [label, transaction] of [["time", planned.timeTransaction], ["clothing", planned.clothingTransaction], ["inventory", planned.inventoryTransaction]]) {
                    if (!transaction || (!transaction.changed && !transaction.readOnly)) continue;
                    if (typeof transaction.apply !== "function" || typeof transaction.compensate !== "function") {
                        throw new Error(`D2 ${label} transaction is not reversible`);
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

    function launch(options) {
        const adapter = options.adapter;
        const runtime = options.runtime;
        if (!adapter || !runtime || typeof runtime.begin !== "function") {
            return { ok: false, reason: "runtime-adapter-unavailable" };
        }
        const planned = resolvePlan(capture(adapter), {
            planner: options.planner,
            corePlanner: options.corePlanner,
            timeTransaction: typeof adapter.timeTransaction === "function" ? () => adapter.timeTransaction() : null,
            clothingTransaction: typeof adapter.clothingTransaction === "function" ? () => adapter.clothingTransaction() : null,
            inventoryTransaction: typeof adapter.inventoryTransaction === "function" ? () => adapter.inventoryTransaction() : null,
        });
        if (!planned.ok) return { ok: false, reason: "conditions-unresolved", plan: planned };
        return runtime.begin(runtimePlan(planned, adapter));
    }

    function browserAdapter(root) {
        const getV = () => root.State?.variables || root.V;
        const timeApi = () => root.setup?.CEStoryTimeAdapter;
        const timeHost = () => timeApi()?.browserHost?.(root);
        const clothingApi = () => root.setup?.CEStoryClothingAdapter;
        const inventoryApi = () => root.setup?.CEStoryInventoryAdapter;
        const gagged = () => {
            const type = getV()?.worn?.face?.type;
            if (typeof type === "string" || Array.isArray(type)) return type.includes("gag");
            return null;
        };
        return {
            getV,
            dayState: () => root.Time?.dayState,
            gagged,
            armsBothBound: () => typeof root.pcAreArmsBound === "function" ? root.pcAreArmsBound("both") === true : null,
            hasFoodstuff: () => Object.values(getV()?.foodstuff || {}).some(item => Number(item?.amount) >= 1),
            sourcePriorityClear: () => {
                const V = getV() || {};
                const possessed = !!V.possessed;
                const passout = Number(V.stress) >= Number(V.stressmax) && !possessed;
                const escort = V.bartend_info === 1 && !possessed;
                const attack = !!V.per_npc?.bartend && !possessed;
                const rivalry = V.brothel_rivalry === undefined && Number(root.C?.npc?.Darryl?.love) >= 10 && !possessed;
                const forcedDanger = !!V.eventforced && V.eventskip === 0;
                return !(passout || escort || attack || rivalry || forcedDanger);
            },
            timeTransaction: () => createDawnTransaction(timeHost()),
            clothingTransaction: () => clothingApi()?.createTransaction?.(clothingApi()?.browserHost?.(root), { ensureCovered: true })
                || { ok: false, diagnostics: [{ code: "native-clothing-adapter-unavailable" }] },
            inventoryTransaction: () => inventoryApi()?.createStallSampleTransaction?.(inventoryApi()?.browserHost?.(root))
                || { ok: false, diagnostics: [{ code: "native-inventory-adapter-unavailable" }] },
            chargeMoney: (amount, source) => {
                if (typeof root.money !== "function") throw new Error("host money API is unavailable");
                root.money(amount, source);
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
                planner: root.setup?.CEStoryPlannerD2StallRent,
                corePlanner: root.setup?.CEStoryPlanner,
                timeTransaction: () => adapter.timeTransaction(),
                clothingTransaction: () => adapter.clothingTransaction(),
                inventoryTransaction: () => adapter.inventoryTransaction(),
            }),
            launch: () => launch({
                adapter,
                runtime: root.setup?.CEStoryRuntime,
                planner: root.setup?.CEStoryPlannerD2StallRent,
                corePlanner: root.setup?.CEStoryPlanner,
            }),
        });
    }

    return {
        EVENT_ID, GAME_VERSION, ENTRY_PASSAGE, STORY_START, REMEDY_PATHS, TRIGGER_PATHS,
        capture, conditionAssertions, nextDawnTarget, createDawnTransaction, moneyRestorer,
        runSourceLink, resolvePlan, runtimePlan, launch, browserAdapter, createBrowserFacade,
    };
});
