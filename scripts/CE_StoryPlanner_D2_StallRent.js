/** D2 Market Stall Rent typed condition plan for DoL 0.5.10.12. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => {
        if (target.setup && Object.isExtensible(target.setup)) target.setup.CEStoryPlannerD2StallRent = api;
        return api;
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const EVENT_ID = "dol-0.5.10.12:market:stall-rent";
    const GAME_VERSION = "0.5.10.12";
    const ENTRY_PASSAGE = "Connudatus Street";
    const STORY_START = "Stall Rent";
    const REMEDY_PATHS = Object.freeze(["V.money"]);

    function getPlanner(explicit) {
        if (explicit) return explicit;
        if (typeof require === "function") return require("./CE_StoryPlanner.js");
        if (typeof window !== "undefined" && window.setup?.CEStoryPlanner) return window.setup.CEStoryPlanner;
        throw new Error("CEStoryPlanner is unavailable");
    }

    function requirements() {
        return [
            {
                id: "dawn",
                condition: { kind: "equals", left: { path: "Host.Time.dayState" }, right: { value: "dawn" } },
                remedy: { kind: "unsupported", code: "transactional-dawn-adapter-required" },
            },
            {
                id: "not-already-rented",
                condition: { kind: "equals", left: { path: "Host.Stall.available" }, right: { value: true } },
                remedy: { kind: "unsupported", code: "event-already-completed" },
            },
            {
                id: "exposure",
                condition: { kind: "lt", left: { path: "V.exposed" }, right: { value: 1 } },
                remedy: { kind: "unsupported", code: "clothing-adapter-required" },
            },
            {
                id: "not-gagged",
                condition: { kind: "equals", left: { path: "Host.Restraints.gagged" }, right: { value: false } },
                remedy: { kind: "unsupported", code: "gag-removal-required" },
            },
            {
                id: "arms-not-both-bound",
                condition: { kind: "equals", left: { path: "Host.Restraints.armsBothBound" }, right: { value: false } },
                remedy: { kind: "unsupported", code: "arm-restraint-removal-required" },
            },
            {
                id: "money",
                condition: { kind: "gte", left: { path: "V.money" }, right: { value: 1500 } },
                remedy: { kind: "set-boundary", path: "V.money", value: { value: 1500 } },
            },
            {
                id: "sale-sample",
                condition: { kind: "equals", left: { path: "Host.Foodstuff.sampleAvailable" }, right: { value: true } },
                remedy: { kind: "unsupported", code: "inventory-adapter-required" },
            },
            {
                id: "source-priority-clear",
                condition: { kind: "equals", left: { path: "Host.Source.priorityClear" }, right: { value: true } },
                remedy: { kind: "unsupported", code: "natural-source-preempted" },
            },
        ];
    }

    function snapshotFor(state) {
        return {
            "Host.Time.dayState": state.dayState,
            "Host.Stall.available": state.stallRented !== 1,
            "V.exposed": state.exposed,
            "Host.Restraints.gagged": state.gagged,
            "Host.Restraints.armsBothBound": state.armsBothBound,
            "V.money": state.money,
            "Host.Foodstuff.sampleAvailable": state.hasFoodstuff,
            "Host.Source.priorityClear": state.sourcePriorityClear,
        };
    }

    function plan(state, options = {}) {
        const result = getPlanner(options.planner).planMinimumChanges({
            requirements: requirements(),
            snapshot: snapshotFor(state),
            allowedPaths: REMEDY_PATHS,
        });
        return {
            ...result,
            eventId: EVENT_ID,
            gameVersion: GAME_VERSION,
            entryPassage: ENTRY_PASSAGE,
            storyStart: STORY_START,
            triggerStrategy: "source-link",
            sourceEffects: Object.freeze({ charge: 1500, stallRented: 1, stallMoney: 0, stallStatsInitialization: true }),
            sourceTimeMinutes: 0,
            allowedPaths: REMEDY_PATHS,
        };
    }

    return { EVENT_ID, GAME_VERSION, ENTRY_PASSAGE, STORY_START, REMEDY_PATHS, requirements, snapshotFor, plan };
});
