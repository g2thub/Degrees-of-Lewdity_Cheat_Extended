/** C1 Soup Kitchen Maths typed condition plan for DoL 0.5.10.12. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => {
        if (target.setup && Object.isExtensible(target.setup)) target.setup.CEStoryPlannerC1SoupKitchenMaths = api;
        return api;
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const EVENT_ID = "dol-0.5.10.12:soup-kitchen:maths-help";
    const GAME_VERSION = "0.5.10.12";
    const ENTRY_PASSAGE = "Soup Kitchen";
    const STORY_START = "Soup Kitchen Maths";
    const REMEDY_PATHS = Object.freeze([]);

    function getPlanner(explicit) {
        if (explicit) return explicit;
        if (typeof require === "function") return require("./CE_StoryPlanner.js");
        if (typeof window !== "undefined" && window.setup?.CEStoryPlanner) return window.setup.CEStoryPlanner;
        throw new Error("CEStoryPlanner is unavailable");
    }

    function requirements() {
        return [
            {
                id: "maths-project-active",
                condition: { kind: "equals", left: { path: "V.mathsproject" }, right: { value: "ongoing" } },
                remedy: { kind: "unsupported", code: "task-stage-not-eligible" },
            },
            {
                id: "maths-project-days-initialized",
                condition: { kind: "gte", left: { path: "V.mathsprojectdays" }, right: { value: 0 } },
                remedy: { kind: "unsupported", code: "task-stage-not-initialized" },
            },
            {
                id: "maths-chance-initialized",
                condition: { kind: "gte", left: { path: "V.mathschance" }, right: { value: 0 } },
                remedy: { kind: "unsupported", code: "task-stage-not-initialized" },
            },
            {
                id: "not-already-helped",
                condition: { kind: "equals", left: { path: "Host.River.helpAvailable" }, right: { value: true } },
                remedy: { kind: "unsupported", code: "event-already-completed" },
            },
            {
                id: "river-exists",
                condition: { kind: "equals", left: { path: "Host.River.exists" }, right: { value: true } },
                remedy: { kind: "unsupported", code: "named-npc-unavailable" },
            },
            {
                id: "river-love",
                condition: { kind: "gte", left: { path: "Host.River.love" }, right: { value: 30 } },
                remedy: { kind: "unsupported", code: "relationship-transaction-required" },
            },
            {
                id: "source-initialized",
                condition: { kind: "equals", left: { path: "V.soup_kitchen_init" }, right: { value: 1 } },
                remedy: { kind: "unsupported", code: "source-introduction-required" },
            },
            {
                id: "source-open",
                condition: { kind: "equals", left: { path: "Host.SoupKitchen.open" }, right: { value: true } },
                remedy: { kind: "unsupported", code: "source-hours-not-eligible" },
            },
        ];
    }

    function snapshotFor(state) {
        return {
            "V.mathsproject": state.mathsproject,
            "V.mathsprojectdays": state.mathsprojectdays,
            "V.mathschance": state.mathschance,
            "Host.River.helpAvailable": state.riverHelp !== 1,
            "Host.River.exists": state.riverExists,
            "Host.River.love": state.riverLove,
            "V.soup_kitchen_init": state.soupKitchenInit,
            "Host.SoupKitchen.open": state.sourceOpen,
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
            allowedPaths: REMEDY_PATHS,
        };
    }

    return { EVENT_ID, GAME_VERSION, ENTRY_PASSAGE, STORY_START, REMEDY_PATHS, requirements, snapshotFor, plan };
});
