/** Wave 2 Maths Project typed condition plan for DoL 0.5.10.12. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => {
        if (target.setup && Object.isExtensible(target.setup)) target.setup.CEStoryPlannerW2MathsProject = api;
        return api;
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const EVENT_ID = "dol-0.5.10.12:school-project:maths";
    const GAME_VERSION = "0.5.10.12";
    const ENTRY_PASSAGE = "School Library";
    const STORY_START = "Maths Project";
    const REMEDY_PATHS = Object.freeze([]);

    function getPlanner(explicit) {
        if (explicit) return explicit;
        if (typeof require === "function") return require("./CE_StoryPlanner.js");
        if (typeof window !== "undefined" && window.setup?.CEStoryPlanner) return window.setup.CEStoryPlanner;
        throw new Error("CEStoryPlanner is unavailable");
    }

    function requirements() {
        return [
            { id: "maths-project-active", condition: { kind: "equals", left: { path: "V.mathsproject" }, right: { value: "ongoing" } }, remedy: { kind: "unsupported", code: "task-stage-not-eligible" } },
            { id: "maths-chance-initialized", condition: { kind: "gte", left: { path: "V.mathschance" }, right: { value: 0 } }, remedy: { kind: "unsupported", code: "task-stage-not-initialized" } },
            { id: "maths-stim-initialized", condition: { kind: "gte", left: { path: "V.mathsstim" }, right: { value: 0 } }, remedy: { kind: "unsupported", code: "task-stage-not-initialized" } },
            { id: "maths-info-initialized", condition: { kind: "gte", left: { path: "V.mathsinfo" }, right: { value: 0 } }, remedy: { kind: "unsupported", code: "task-stage-not-initialized" } },
            { id: "library-not-known", condition: { kind: "equals", left: { path: "V.mathslibraryknown" }, right: { value: 0 } }, remedy: { kind: "unsupported", code: "source-session-already-seen" } },
            { id: "library-student-not-active", condition: { kind: "equals", left: { path: "V.mathslibrarystudent" }, right: { value: 0 } }, remedy: { kind: "unsupported", code: "source-session-active" } },
            { id: "school-day", condition: { kind: "equals", left: { path: "Host.Time.schoolDay" }, right: { value: true } }, remedy: { kind: "unsupported", code: "school-hours-not-eligible" } },
            { id: "school-state", condition: { kind: "in-set", left: { path: "Host.Time.schoolState" }, right: { value: ["morning", "afternoon", "lunch"] } }, remedy: { kind: "unsupported", code: "school-hours-not-eligible" } },
            { id: "not-exposed", condition: { kind: "lt", left: { path: "V.exposed" }, right: { value: 1 } }, remedy: { kind: "unsupported", code: "clothing-adapter-required" } },
            { id: "school-location", condition: { kind: "equals", left: { path: "V.location" }, right: { value: "school" } }, remedy: { kind: "unsupported", code: "location-selector-required" } },
        ];
    }

    function snapshotFor(state) {
        return {
            "V.mathsproject": state.mathsproject,
            "V.mathschance": state.mathschance,
            "V.mathsstim": state.mathsstim,
            "V.mathsinfo": state.mathsinfo,
            "V.mathslibraryknown": state.mathsLibraryKnown,
            "V.mathslibrarystudent": state.mathsLibraryStudent,
            "Host.Time.schoolDay": state.schoolDay,
            "Host.Time.schoolState": state.schoolState,
            "V.exposed": state.exposed,
            "V.location": state.location,
        };
    }

    function plan(state, options = {}) {
        const result = getPlanner(options.planner).planMinimumChanges({ requirements: requirements(), snapshot: snapshotFor(state), allowedPaths: REMEDY_PATHS });
        return { ...result, eventId: EVENT_ID, gameVersion: GAME_VERSION, entryPassage: ENTRY_PASSAGE, storyStart: STORY_START, triggerStrategy: "source-link", allowedPaths: REMEDY_PATHS };
    }

    return { EVENT_ID, GAME_VERSION, ENTRY_PASSAGE, STORY_START, REMEDY_PATHS, requirements, snapshotFor, plan };
});
