/** Canonical, machine-readable story launcher catalog for the supported host. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, catalogApi) {
        if (!target.setup || !Object.isExtensible(target.setup)) return false;
        target.setup.CEStoryCatalog = catalogApi;
        return true;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const SCHEMA_VERSION = 1;
    const EVENTS = Object.freeze([Object.freeze({
        eventId: "dol-0.5.10.12:dance-studio:dancing-lesson",
        seriesId: "dol-0.5.10.12:dance-studio:courses",
        seriesTitle: "Dance Studio Courses",
        seriesTitleZhCN: "舞蹈工作室课程",
        title: "Dancing Lesson",
        titleZhCN: "舞蹈课程",
        gameVersion: "0.5.10.12",
        entryPassage: "Dance Studio",
        storyStart: "Dancing Lesson",
        riskLevel: "R1",
        adaptationStatus: "source-adapted",
        adapterKey: "CEStoryB1DancingLesson",
        requirements: Object.freeze([
            Object.freeze({ id: "stress", action: "set-below" }),
            Object.freeze({ id: "arousal-guard", action: "set-below" }),
            Object.freeze({ id: "money", action: "set-boundary" }),
            Object.freeze({ id: "exposure", action: "native-clothing-transaction" }),
            Object.freeze({ id: "opening-hours", action: "native-time-transaction" }),
        ]),
    }), Object.freeze({
        eventId: "dol-0.5.10.12:dance-studio:heel-lesson",
        seriesId: "dol-0.5.10.12:dance-studio:courses",
        seriesTitle: "Dance Studio Courses",
        seriesTitleZhCN: "舞蹈工作室课程",
        title: "Heel Lesson",
        titleZhCN: "高跟鞋课程",
        gameVersion: "0.5.10.12",
        entryPassage: "Dance Studio",
        storyStart: "Heel Lesson",
        riskLevel: "R1",
        adaptationStatus: "source-adapted",
        adapterKey: "CEStoryD1HeelLesson",
        requirements: Object.freeze([
            Object.freeze({ id: "weekday", action: "native-weekday-transaction" }),
            Object.freeze({ id: "footwear", action: "native-clothing-transaction" }),
            Object.freeze({ id: "money", action: "set-boundary" }),
            Object.freeze({ id: "exposure", action: "native-clothing-transaction" }),
        ]),
    }), Object.freeze({
        eventId: "dol-0.5.10.12:dance-studio:yoga-class",
        seriesId: "dol-0.5.10.12:dance-studio:courses",
        seriesTitle: "Dance Studio Courses",
        seriesTitleZhCN: "舞蹈工作室课程",
        title: "Yoga Classes Change Room",
        titleZhCN: "瑜伽课程更衣室",
        gameVersion: "0.5.10.12",
        entryPassage: "Dance Studio",
        storyStart: "Yoga Classes Change Room",
        riskLevel: "R1",
        adaptationStatus: "source-adapted",
        adapterKey: "CEStoryB2YogaClass",
        requirements: Object.freeze([
            Object.freeze({ id: "weekday", action: "native-weekday-transaction" }),
            Object.freeze({ id: "money", action: "set-boundary" }),
        ]),
    }), Object.freeze({
        eventId: "dol-0.5.10.12:soup-kitchen:maths-help",
        seriesId: "dol-0.5.10.12:river-soup-kitchen-and-maths-project",
        seriesTitle: "River Soup Kitchen and Maths Project",
        seriesTitleZhCN: "River 汤厨房与数学项目",
        title: "Soup Kitchen Maths",
        titleZhCN: "汤厨房数学辅导",
        gameVersion: "0.5.10.12",
        entryPassage: "Soup Kitchen",
        storyStart: "Soup Kitchen Maths",
        riskLevel: "R1",
        adaptationStatus: "source-adapted",
        adapterKey: "CEStoryC1SoupKitchenMaths",
        requirements: Object.freeze([
            Object.freeze({ id: "maths-project-active", action: "preserve-task-stage" }),
            Object.freeze({ id: "not-already-helped", action: "preserve-completion-state" }),
            Object.freeze({ id: "river-exists", action: "preserve-npc-existence" }),
            Object.freeze({ id: "river-love", action: "native-relationship-transaction" }),
            Object.freeze({ id: "source-initialized", action: "preserve-source-introduction" }),
            Object.freeze({ id: "source-open", action: "preserve-source-hours" }),
        ]),
    }), Object.freeze({
        eventId: "dol-0.5.10.12:robin:hug-cuddle",
        seriesId: "dol-0.5.10.12:robin:core-relationship-and-orphanage",
        seriesTitle: "Robin Hug and Cuddle",
        seriesTitleZhCN: "Robin 拥抱与依偎",
        title: "Robin Hug Cuddle",
        titleZhCN: "与 Robin 拥抱依偎",
        gameVersion: "0.5.10.12",
        entryPassage: "Robin's Room Entrance",
        storyStart: "Robin Hug Cuddle",
        riskLevel: "R2",
        adaptationStatus: "source-adapted",
        adapterKey: "CEStoryC2RobinHugCuddle",
        requirements: Object.freeze([
            Object.freeze({ id: "player-trauma", action: "set-boundary" }),
            Object.freeze({ id: "robin-exists", action: "preserve-npc-existence" }),
            Object.freeze({ id: "robin-initialized", action: "preserve-source-introduction" }),
            Object.freeze({ id: "robin-love", action: "native-relationship-transaction" }),
            Object.freeze({ id: "robin-trauma", action: "native-relationship-transaction" }),
            Object.freeze({ id: "robin-hurt", action: "native-relationship-transaction" }),
            Object.freeze({ id: "debt-route", action: "preserve-route-state" }),
            Object.freeze({ id: "missing-route", action: "preserve-route-state" }),
            Object.freeze({ id: "room-location", action: "preserve-npc-schedule" }),
            Object.freeze({ id: "source-priority", action: "preserve-priority-branch" }),
            Object.freeze({ id: "not-already-hugging", action: "preserve-session-state" }),
        ]),
    }), Object.freeze({
        eventId: "dol-0.5.10.12:market:stall-rent",
        seriesId: "dol-0.5.10.12:market-stall-work-and-rent",
        seriesTitle: "Market stall work and rent",
        seriesTitleZhCN: "市场摊位工作与租赁",
        title: "Stall Rent",
        titleZhCN: "租用市场摊位",
        gameVersion: "0.5.10.12",
        entryPassage: "Connudatus Street",
        storyStart: "Stall Rent",
        riskLevel: "R1",
        adaptationStatus: "source-adapted",
        adapterKey: "CEStoryD2StallRent",
        requirements: Object.freeze([
            Object.freeze({ id: "dawn", action: "native-time-transaction" }),
            Object.freeze({ id: "not-already-rented", action: "preserve-task-stage" }),
            Object.freeze({ id: "exposure", action: "native-clothing-transaction" }),
            Object.freeze({ id: "not-gagged", action: "preserve-restraint-state" }),
            Object.freeze({ id: "arms-not-both-bound", action: "preserve-restraint-state" }),
            Object.freeze({ id: "money", action: "set-boundary" }),
            Object.freeze({ id: "sale-sample", action: "preserve-inventory" }),
            Object.freeze({ id: "source-priority-clear", action: "preserve-priority-branch" }),
        ]),
    })]);

    function counts(events = EVENTS) {
        const result = { total: events.length, candidate: 0, cataloged: 0, "condition-planned": 0,
            "direct-safe": 0, "source-adapted": 0, verified: 0 };
        for (const event of events) {
            if (Object.prototype.hasOwnProperty.call(result, event.adaptationStatus)) result[event.adaptationStatus] += 1;
        }
        return Object.freeze(result);
    }

    function enabledEvents(events = EVENTS) {
        return events.filter(event => event.adaptationStatus === "verified");
    }

    function seriesProgress(events = EVENTS) {
        const groups = new Map();
        for (const event of events) {
            const current = groups.get(event.seriesId) || {
                seriesId: event.seriesId, title: event.seriesTitle, titleZhCN: event.seriesTitleZhCN,
                total: 0, verified: 0, adapted: 0,
            };
            current.total += 1;
            if (event.adaptationStatus === "verified") current.verified += 1;
            if (["source-adapted", "verified"].includes(event.adaptationStatus)) current.adapted += 1;
            groups.set(event.seriesId, current);
        }
        return [...groups.values()].map(Object.freeze);
    }

    function validate(events = EVENTS) {
        const errors = [];
        const ids = new Set();
        const statuses = new Set(["candidate", "cataloged", "condition-planned", "direct-safe", "source-adapted", "verified"]);
        for (const event of events) {
            if (!event || typeof event !== "object") { errors.push("event must be an object"); continue; }
            if (!event.eventId || ids.has(event.eventId)) errors.push(`duplicate or missing eventId: ${event.eventId || "<unknown>"}`);
            ids.add(event.eventId);
            for (const field of ["seriesId", "seriesTitle", "title", "gameVersion", "entryPassage", "storyStart", "riskLevel", "adaptationStatus", "adapterKey"]) {
                if (typeof event[field] !== "string" || !event[field].trim()) errors.push(`${event.eventId || "<unknown>"} requires ${field}`);
            }
            if (!["R0", "R1", "R2", "R3"].includes(event.riskLevel)) errors.push(`${event.eventId} has invalid riskLevel`);
            if (!statuses.has(event.adaptationStatus)) errors.push(`${event.eventId} has invalid adaptationStatus`);
            if (!Array.isArray(event.requirements)) errors.push(`${event.eventId} requires requirements[]`);
        }
        return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors) });
    }

    // The UMD wrapper attaches register() after factory creation.
    return { SCHEMA_VERSION, EVENTS, counts, enabledEvents, seriesProgress, validate };
});
