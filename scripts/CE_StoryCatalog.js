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
    })]);

    function counts(events = EVENTS) {
        const result = { total: events.length, candidate: 0, cataloged: 0, "condition-planned": 0,
            "direct-safe": 0, "source-adapted": 0, verified: 0 };
        for (const event of events) {
            if (Object.prototype.hasOwnProperty.call(result, event.adaptationStatus)) result[event.adaptationStatus] += 1;
        }
        return Object.freeze(result);
    }

    // The UMD wrapper attaches register() after factory creation.
    return { SCHEMA_VERSION, EVENTS, counts };
});
