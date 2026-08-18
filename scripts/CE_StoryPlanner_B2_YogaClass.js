/** B2 Yoga Classes Change Room typed condition plan for DoL 0.5.10.12. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => {
        if (target.setup && Object.isExtensible(target.setup)) target.setup.CEStoryPlannerB2YogaClass = api;
        return api;
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const EVENT_ID = "dol-0.5.10.12:dance-studio:yoga-class";
    const GAME_VERSION = "0.5.10.12";
    const ENTRY_PASSAGE = "Dance Studio";
    const STORY_START = "Yoga Classes Change Room";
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
                id: "weekday",
                condition: { kind: "in-set", left: { path: "Host.Time.weekDay" }, right: { value: [2, 4, 6] } },
                remedy: { kind: "unsupported", code: "transactional-weekday-adapter-required" },
            },
            {
                id: "money",
                condition: { kind: "gte", left: { path: "V.money" }, right: { value: 2200 } },
                remedy: { kind: "set-boundary", path: "V.money", value: { value: 2200 } },
            },
        ];
    }

    function snapshotFor(state) {
        return {
            "Host.Time.weekDay": state.weekDay,
            "V.money": state.money,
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
            sourceEffects: Object.freeze({}),
            nativeInitialization: "dancingclothes",
            allowedPaths: REMEDY_PATHS,
        };
    }

    return { EVENT_ID, GAME_VERSION, ENTRY_PASSAGE, STORY_START, requirements, snapshotFor, plan };
});
