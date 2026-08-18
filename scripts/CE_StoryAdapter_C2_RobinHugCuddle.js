/** C2 Robin Hug/Cuddle native source-link-chain adapter for DoL 0.5.10.12. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        const mount = () => {
            if (!target.setup || !Object.isExtensible(target.setup)) return false;
            target.setup.CEStoryC2RobinHugCuddle = pluginApi.createBrowserFacade(target);
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return;
        const namespace = ".CEStoryC2Register";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const plannerApi = typeof require === "function" ? require("./CE_StoryPlanner_C2_RobinHugCuddle.js") : null;
    const EVENT_ID = "dol-0.5.10.12:robin:hug-cuddle";
    const GAME_VERSION = "0.5.10.12";
    const ENTRY_PASSAGE = "Robin's Room Entrance";
    const INTERMEDIATE_PASSAGE = "Robin Hug";
    const STORY_START = "Robin Hug Cuddle";
    const REMEDY_PATHS = Object.freeze(["V.trauma"]);
    const TRIGGER_PATHS = Object.freeze(["V.trauma", "V.stress", "V.robinhugging"]);
    const RELATIONSHIP_REQUIREMENTS = new Set(["robin-love", "robin-trauma", "robin-hurt"]);
    const TEMPORARY_CONTEXT = Object.freeze({
        sourcePassage: "Widgets Robin",
        sourcePid: "13816",
        widgets: Object.freeze(["robinoptions", "robinhug"]),
        arguments: Object.freeze([]),
        temporaryVariables: Object.freeze(["_robin"]),
        lifecycle: "robinoptions recomputes _robin from statusCheck('Robin') for the current passage",
        adapterPolicy: "native-links-only-no-temporary-writes",
    });

    function getPlanner(explicit) {
        if (explicit) return explicit;
        if (plannerApi) return plannerApi;
        if (typeof window !== "undefined" && window.setup?.CEStoryPlannerC2RobinHugCuddle) {
            return window.setup.CEStoryPlannerC2RobinHugCuddle;
        }
        throw new Error("CEStoryPlannerC2RobinHugCuddle is unavailable");
    }

    function debtRouteSafe(V) {
        return !(Number(V?.robindebt) >= Number(V?.robindebtlimit)
            && V?.robindebtintro !== 1 && V?.robinpaid !== 1);
    }

    function sourcePrioritySafe(adapter, robin) {
        const V = adapter.getV();
        const effectiveLove = Math.max(Number(robin?.love), 49);
        const effectiveTrauma = Math.min(Number(robin?.trauma), 79);
        const time = adapter.time();
        const dailyRobin = V?.daily?.robin || {};
        if (["dungeon", "dungeonRobin", "asylum"].includes(V?.robinReunionScene)) return false;
        if (Number(V?.robin_injured) >= 1) return false;
        if (V?.robinpaid === 1 && V?.robinPayout === 0 && Number(V?.robinmoney) >= 20
            && effectiveLove >= 80 && effectiveTrauma <= 20) return false;
        if (V?.halloween === 1 && !V?.halloween_robin) return false;
        if (robin?.comforted === 0) return false;
        if (effectiveTrauma >= 10 && effectiveTrauma < 40 && V?.robinthank !== 1) return false;
        if (effectiveTrauma < 10 && V?.robinconsoleintro !== 1) return false;
        if (effectiveTrauma < 10 && V?.robinconsole === 1 && V?.robinpaid !== 1
            && Number(V?.robindebt) >= Number(V?.robindebtlimit) - 1 && V?.robinconsolelost !== 1) return false;
        if (time?.hour === 17 && effectiveTrauma <= 60 && dailyRobin.studycompany !== 1 && time?.schoolTerm) return false;
        if (V?.robinbaileyhelp === 1) return false;
        if (V?.halloween === 1 && time?.monthDay === 31 && time?.hour >= 16 && time?.hour < 19) return false;
        if (V?.robin_photo_stage === 1 && !dailyRobin.photo && Number(V?.rng) >= 86) return false;
        return true;
    }

    function capture(adapter) {
        const V = adapter.getV();
        const robin = adapter.robin();
        return {
            playerTrauma: V?.trauma,
            robinExists: !!robin,
            robinInitialized: robin?.init === 1,
            robinLove: robin?.love,
            robinTrauma: robin?.trauma,
            robinHurt: V?.robin?.timer?.hurt,
            debtRouteSafe: debtRouteSafe(V),
            missingRouteSafe: V?.robinmissing === 0,
            robinLocation: adapter.robinLocation(),
            sourcePrioritySafe: !!robin && sourcePrioritySafe(adapter, robin),
            hugAvailable: V?.robinhugging !== 1,
        };
    }

    function conditionAssertions(adapter) {
        return [
            { id: "player-trauma", test: ({ read }) => Number(read("V.trauma").value) >= 1000 },
            { id: "robin-exists", test: () => !!adapter.robin() },
            { id: "robin-initialized", test: () => adapter.robin()?.init === 1 },
            { id: "robin-love", test: () => Number(adapter.robin()?.love) >= 49 },
            { id: "robin-trauma", test: () => Number(adapter.robin()?.trauma) < 80 },
            { id: "robin-hurt", test: () => adapter.getV()?.robin?.timer?.hurt === 0 },
            { id: "debt-route", test: () => debtRouteSafe(adapter.getV()) },
            { id: "missing-route", test: () => adapter.getV()?.robinmissing === 0 },
            { id: "room-location", test: () => adapter.robinLocation() === "orphanage" },
            { id: "source-priority", test: () => sourcePrioritySafe(adapter, adapter.robin()) },
            { id: "not-already-hugging", test: () => adapter.getV()?.robinhugging !== 1 },
        ];
    }

    function resolvePlan(state, options = {}) {
        let result = getPlanner(options.planner).plan(state, { planner: options.corePlanner });
        const diagnostics = result.diagnostics?.filter(item => RELATIONSHIP_REQUIREMENTS.has(item.requirementId)
            && item.code === "relationship-transaction-required") || [];
        if (!diagnostics.length || typeof options.relationshipTransaction !== "function") return result;
        const transaction = options.relationshipTransaction();
        if (!transaction?.ok) {
            const native = Array.isArray(transaction?.diagnostics)
                ? transaction.diagnostics.map(item => ({ requirementId: diagnostics[0].requirementId, ...item }))
                : [{ requirementId: diagnostics[0].requirementId, code: "native-relationship-adapter-unavailable" }];
            return { ...result, ok: false, diagnostics: result.diagnostics.filter(item => !diagnostics.includes(item)).concat(native) };
        }
        result = {
            ...result,
            relationshipTransaction: transaction,
            diagnostics: result.diagnostics.filter(item => !diagnostics.includes(item)),
        };
        return { ...result, ok: result.diagnostics.length === 0 };
    }

    function runSourceChain(adapter, context) {
        if (typeof context?.applyTriggerAction !== "function") {
            throw new Error("controlled trigger action interface is unavailable");
        }
        adapter.armIntermediateLink(INTERMEDIATE_PASSAGE, STORY_START);
        return context.applyTriggerAction(TRIGGER_PATHS, () => adapter.followPassageLink(INTERMEDIATE_PASSAGE));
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
                const relationship = planned.relationshipTransaction;
                if (relationship?.changed) {
                    if (typeof relationship.apply !== "function" || typeof relationship.compensate !== "function") {
                        throw new Error("C2 relationship transaction is not reversible");
                    }
                    relationship.apply();
                    context.registerCompensation(relationship.compensate);
                }
                const compensateSource = adapter.sourceCompensate();
                if (typeof compensateSource !== "function") throw new Error("C2 source compensation is unavailable");
                context.registerCompensation(compensateSource);
                if (typeof adapter.disarmIntermediateLink === "function") {
                    context.registerCompensation(adapter.disarmIntermediateLink);
                }
                return true;
            },
            onEntryDisplay: context => runSourceChain(adapter, context),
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
            relationshipTransaction: typeof adapter.relationshipTransaction === "function"
                ? () => adapter.relationshipTransaction() : null,
        });
        if (!planned.ok) return { ok: false, reason: "conditions-unresolved", plan: planned };
        return runtime.begin(runtimePlan(planned, adapter));
    }

    function browserAdapter(root) {
        const getV = () => root.State?.variables || root.V;
        const robin = () => root.C?.npc?.Robin;
        const followPassageLink = passage => {
            const nodes = root.document?.querySelectorAll?.("#passages .passage:last-child a[data-passage]") || [];
            const links = [...nodes].filter(node => node.getAttribute("data-passage") === passage);
            if (links.length !== 1 || typeof links[0].click !== "function") {
                throw new Error(`expected exactly one source link for ${passage}; found ${links.length}`);
            }
            links[0].click();
            return true;
        };
        return {
            getV,
            robin,
            time: () => ({
                hour: root.Time?.hour,
                monthDay: root.Time?.monthDay,
                schoolTerm: root.Time?.schoolTerm,
            }),
            robinLocation: () => typeof root.getRobinLocation === "function" ? root.getRobinLocation() : undefined,
            relationshipTransaction: () => {
                const target = robin();
                const V = getV();
                const timer = V?.robin?.timer;
                if (!target || !Number.isFinite(target.love) || !Number.isFinite(target.trauma)
                    || !timer || !Number.isFinite(timer.hurt)) {
                    return { ok: false, diagnostics: [{ code: "named-npc-state-unavailable" }] };
                }
                const before = { love: target.love, trauma: target.trauma, hurt: timer.hurt };
                const after = {
                    love: Math.max(before.love, 49),
                    trauma: Math.min(before.trauma, 79),
                    hurt: 0,
                };
                const changed = before.love !== after.love || before.trauma !== after.trauma || before.hurt !== after.hurt;
                return {
                    ok: true,
                    changed,
                    apply() { Object.assign(target, { love: after.love, trauma: after.trauma }); timer.hurt = after.hurt; },
                    compensate() { Object.assign(target, { love: before.love, trauma: before.trauma }); timer.hurt = before.hurt; },
                };
            },
            sourceCompensate: () => {
                const V = getV();
                const target = robin();
                const before = {
                    trauma: V?.trauma,
                    stress: V?.stress,
                    huggingExists: Object.prototype.hasOwnProperty.call(V || {}, "robinhugging"),
                    hugging: V?.robinhugging,
                    love: target?.love,
                };
                const timeHost = root.setup?.CEStoryTimeAdapter?.browserHost?.(root);
                const absolute = timeHost?.readTime?.();
                if (!V || !target || !absolute || typeof timeHost?.restoreAbsolute !== "function") {
                    throw new Error("native C2 source compensation unavailable");
                }
                return () => {
                    V.trauma = before.trauma;
                    V.stress = before.stress;
                    if (before.huggingExists) V.robinhugging = before.hugging;
                    else delete V.robinhugging;
                    target.love = before.love;
                    timeHost.restoreAbsolute(absolute);
                };
            },
            armIntermediateLink: (intermediate, target) => {
                if (typeof root.jQuery !== "function" || !root.document) throw new Error("C2 lifecycle adapter unavailable");
                const namespace = ".CEStoryC2Chain";
                const handler = event => {
                    const title = event?.passage?.title || event?.passage?.name || root.State?.passage;
                    if (title !== intermediate) return;
                    root.jQuery(root.document).off(":passagedisplay" + namespace, handler);
                    try { followPassageLink(target); }
                    catch (_) { root.setup?.CEStoryRuntime?.cancel?.("c2-intermediate-link-unavailable"); }
                };
                root.jQuery(root.document).off(":passagedisplay" + namespace).on(":passagedisplay" + namespace, handler);
            },
            disarmIntermediateLink: () => {
                if (typeof root.jQuery === "function" && root.document) {
                    root.jQuery(root.document).off(":passagedisplay.CEStoryC2Chain");
                }
            },
            followPassageLink,
        };
    }

    function createBrowserFacade(root) {
        const adapter = browserAdapter(root);
        return Object.freeze({
            inspect: () => resolvePlan(capture(adapter), {
                planner: root.setup?.CEStoryPlannerC2RobinHugCuddle,
                corePlanner: root.setup?.CEStoryPlanner,
                relationshipTransaction: () => adapter.relationshipTransaction(),
            }),
            launch: () => launch({
                adapter,
                runtime: root.setup?.CEStoryRuntime,
                planner: root.setup?.CEStoryPlannerC2RobinHugCuddle,
                corePlanner: root.setup?.CEStoryPlanner,
            }),
        });
    }

    return {
        EVENT_ID, GAME_VERSION, ENTRY_PASSAGE, INTERMEDIATE_PASSAGE, STORY_START,
        REMEDY_PATHS, TRIGGER_PATHS, TEMPORARY_CONTEXT, debtRouteSafe, sourcePrioritySafe, capture,
        conditionAssertions, resolvePlan, runSourceChain, runtimePlan, launch,
        browserAdapter, createBrowserFacade,
    };
});
