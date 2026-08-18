/** E1 Tenyclus arcade route typed condition plan for DoL 0.5.10.12. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => {
        if (target.setup && Object.isExtensible(target.setup)) target.setup.CEStoryPlannerE1Tenyclus = api;
        return api;
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const EVENT_ID = "dol-0.5.10.12:arcade:tenyclus";
    const GAME_VERSION = "0.5.10.12";
    const ENTRY_PASSAGE = "Arcade";
    const STORY_START = "Arcade Tenyclus Intro";
    const REMEDY_PATHS = Object.freeze([]);

    function getPlanner(explicit) {
        if (explicit) return explicit;
        if (typeof require === "function") return require("./CE_StoryPlanner.js");
        if (typeof window !== "undefined" && window.setup?.CEStoryPlanner) return window.setup.CEStoryPlanner;
        throw new Error("CEStoryPlanner is unavailable");
    }

    function requirements() {
        return [
            { id: "arcade-day-window", condition: { kind: "in-set", left: { path: "Host.Time.dayState" }, right: { value: ["day", "dusk"] } }, remedy: { kind: "unsupported", code: "arcade-day-window-required" } },
            { id: "arcade-teens-present", condition: { kind: "equals", left: { path: "Host.Arcade.teensPresent" }, right: { value: true } }, remedy: { kind: "unsupported", code: "arcade-teens-presence-required" } },
            { id: "hallucinations", condition: { kind: "gte", left: { path: "V.hallucinations" }, right: { value: 1 } }, remedy: { kind: "unsupported", code: "hallucination-route-required" } },
            { id: "not-played-today", condition: { kind: "equals", left: { path: "V.daily.tenyclusPlayed" }, right: { value: false } }, remedy: { kind: "unsupported", code: "tenyclus-daily-lock-active" } },
            { id: "play-count", condition: { kind: "lt", left: { path: "V.tenyclusPlayCount" }, right: { value: 7 } }, remedy: { kind: "unsupported", code: "tenyclus-play-count-exhausted" } },
            { id: "money", condition: { kind: "gte", left: { path: "V.money" }, right: { value: 500 } }, remedy: { kind: "unsupported", code: "tenyclus-entry-fare-required" } },
            { id: "covered", condition: { kind: "lt", left: { path: "V.exposed" }, right: { value: 1 } }, remedy: { kind: "unsupported", code: "clothing-adapter-required" } },
            { id: "kidnapping-safe", condition: { kind: "equals", left: { path: "Host.Tenyclus.kidnappingSafe" }, right: { value: true } }, remedy: { kind: "unsupported", code: "kidnapping-overlay-cleanup-pending" } },
            { id: "combat-safe", condition: { kind: "equals", left: { path: "Host.Tenyclus.combatSafe" }, right: { value: true } }, remedy: { kind: "unsupported", code: "combat-overlay-cleanup-pending" } },
            { id: "captivity-safe", condition: { kind: "equals", left: { path: "Host.Tenyclus.captivitySafe" }, right: { value: true } }, remedy: { kind: "unsupported", code: "captivity-overlay-cleanup-pending" } },
        ];
    }

    function snapshotFor(state) {
        return {
            "Host.Time.dayState": state.dayState,
            "Host.Arcade.teensPresent": state.teensPresent,
            "V.hallucinations": state.hallucinations,
            "V.daily.tenyclusPlayed": state.tenyclusPlayed,
            "V.tenyclusPlayCount": state.playCount,
            "V.money": state.money,
            "V.exposed": state.exposed,
            "Host.Tenyclus.kidnappingSafe": state.kidnappingSafe,
            "Host.Tenyclus.combatSafe": state.combatSafe,
            "Host.Tenyclus.captivitySafe": state.captivitySafe,
        };
    }

    function plan(state, options = {}) {
        const result = getPlanner(options.planner).planMinimumChanges({ requirements: requirements(), snapshot: snapshotFor(state), allowedPaths: REMEDY_PATHS });
        return { ...result, eventId: EVENT_ID, gameVersion: GAME_VERSION, entryPassage: ENTRY_PASSAGE, storyStart: STORY_START, triggerStrategy: "source-entry-planned", allowedPaths: REMEDY_PATHS };
    }

    return { EVENT_ID, GAME_VERSION, ENTRY_PASSAGE, STORY_START, REMEDY_PATHS, requirements, snapshotFor, plan, evaluate: (...args) => getPlanner().evaluate(...args) };
});
