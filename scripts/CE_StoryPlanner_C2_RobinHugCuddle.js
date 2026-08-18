/** C2 Robin Hug/Cuddle typed condition plan for DoL 0.5.10.12. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => {
        if (target.setup && Object.isExtensible(target.setup)) target.setup.CEStoryPlannerC2RobinHugCuddle = api;
        return api;
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const EVENT_ID = "dol-0.5.10.12:robin:hug-cuddle";
    const GAME_VERSION = "0.5.10.12";
    const ENTRY_PASSAGE = "Robin's Room Entrance";
    const INTERMEDIATE_PASSAGE = "Robin Hug";
    const STORY_START = "Robin Hug Cuddle";
    const REMEDY_PATHS = Object.freeze(["V.trauma"]);

    function getPlanner(explicit) {
        if (explicit) return explicit;
        if (typeof require === "function") return require("./CE_StoryPlanner.js");
        if (typeof window !== "undefined" && window.setup?.CEStoryPlanner) return window.setup.CEStoryPlanner;
        throw new Error("CEStoryPlanner is unavailable");
    }

    function requirements() {
        return [
            {
                id: "player-trauma",
                condition: { kind: "gte", left: { path: "V.trauma" }, right: { value: 1000 } },
                remedy: { kind: "set-boundary", path: "V.trauma", value: { value: 1000 } },
            },
            {
                id: "robin-exists",
                condition: { kind: "equals", left: { path: "Host.Robin.exists" }, right: { value: true } },
                remedy: { kind: "unsupported", code: "named-npc-unavailable" },
            },
            {
                id: "robin-initialized",
                condition: { kind: "equals", left: { path: "Host.Robin.initialized" }, right: { value: true } },
                remedy: { kind: "unsupported", code: "robin-introduction-required" },
            },
            {
                id: "robin-love",
                condition: { kind: "gte", left: { path: "Host.Robin.love" }, right: { value: 49 } },
                remedy: { kind: "unsupported", code: "relationship-transaction-required" },
            },
            {
                id: "robin-trauma",
                condition: { kind: "lt", left: { path: "Host.Robin.trauma" }, right: { value: 80 } },
                remedy: { kind: "unsupported", code: "relationship-transaction-required" },
            },
            {
                id: "robin-hurt",
                condition: { kind: "equals", left: { path: "Host.Robin.hurt" }, right: { value: 0 } },
                remedy: { kind: "unsupported", code: "relationship-transaction-required" },
            },
            {
                id: "debt-route",
                condition: { kind: "equals", left: { path: "Host.Robin.debtRouteSafe" }, right: { value: true } },
                remedy: { kind: "unsupported", code: "robin-debt-route-not-eligible" },
            },
            {
                id: "missing-route",
                condition: { kind: "equals", left: { path: "Host.Robin.missingRouteSafe" }, right: { value: true } },
                remedy: { kind: "unsupported", code: "robin-missing-route-not-eligible" },
            },
            {
                id: "room-location",
                condition: { kind: "equals", left: { path: "Host.Robin.location" }, right: { value: "orphanage" } },
                remedy: { kind: "unsupported", code: "robin-room-schedule-not-eligible" },
            },
            {
                id: "source-priority",
                condition: { kind: "equals", left: { path: "Host.Robin.sourcePrioritySafe" }, right: { value: true } },
                remedy: { kind: "unsupported", code: "robin-source-priority-branch-active" },
            },
            {
                id: "not-already-hugging",
                condition: { kind: "equals", left: { path: "Host.Robin.hugAvailable" }, right: { value: true } },
                remedy: { kind: "unsupported", code: "robin-hug-session-already-active" },
            },
        ];
    }

    function snapshotFor(state) {
        return {
            "V.trauma": state.playerTrauma,
            "Host.Robin.exists": state.robinExists,
            "Host.Robin.initialized": state.robinInitialized,
            "Host.Robin.love": state.robinLove,
            "Host.Robin.trauma": state.robinTrauma,
            "Host.Robin.hurt": state.robinHurt,
            "Host.Robin.debtRouteSafe": state.debtRouteSafe,
            "Host.Robin.missingRouteSafe": state.missingRouteSafe,
            "Host.Robin.location": state.robinLocation,
            "Host.Robin.sourcePrioritySafe": state.sourcePrioritySafe,
            "Host.Robin.hugAvailable": state.hugAvailable,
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
            intermediatePassage: INTERMEDIATE_PASSAGE,
            storyStart: STORY_START,
            triggerStrategy: "native-source-link-chain",
            allowedPaths: REMEDY_PATHS,
        };
    }

    return {
        EVENT_ID, GAME_VERSION, ENTRY_PASSAGE, INTERMEDIATE_PASSAGE, STORY_START,
        REMEDY_PATHS, requirements, snapshotFor, plan,
    };
});
