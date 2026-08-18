/** D1 Heel Lesson typed condition plan for DoL 0.5.10.12. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => {
        if (target.setup && Object.isExtensible(target.setup)) target.setup.CEStoryPlannerD1HeelLesson = api;
        return api;
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const EVENT_ID = "dol-0.5.10.12:dance-studio:heel-lesson";
    const GAME_VERSION = "0.5.10.12";
    const ENTRY_PASSAGE = "Dance Studio";
    const STORY_START = "Heel Lesson";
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
                condition: { kind: "in-set", left: { path: "Host.Time.weekDay" }, right: { value: [3, 5] } },
                remedy: { kind: "unsupported", code: "transactional-weekday-adapter-required" },
            },
            {
                id: "footwear",
                condition: { kind: "includes", left: { path: "Host.Worn.feet.type" }, right: { value: ["heels"] } },
                remedy: { kind: "unsupported", code: "clothing-adapter-required" },
            },
            {
                id: "money",
                condition: { kind: "gte", left: { path: "V.money" }, right: { value: 1200 } },
                remedy: { kind: "set-boundary", path: "V.money", value: { value: 1200 } },
            },
            {
                id: "exposure",
                condition: { kind: "lt", left: { path: "V.exposed" }, right: { value: 1 } },
                remedy: { kind: "unsupported", code: "clothing-adapter-required" },
            },
        ];
    }

    function snapshotFor(state) {
        return {
            "Host.Time.weekDay": state.weekDay,
            "Host.Worn.feet.type": state.feetType,
            "V.exposed": state.exposed,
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
            sourceEffects: Object.freeze({ phase: 0, charge: 1200, minutes: 30 }),
            allowedPaths: REMEDY_PATHS,
        };
    }

    return { EVENT_ID, GAME_VERSION, ENTRY_PASSAGE, STORY_START, requirements, snapshotFor, plan };
});
